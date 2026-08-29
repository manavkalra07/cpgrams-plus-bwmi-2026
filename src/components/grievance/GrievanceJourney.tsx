"use client";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  LoaderCircle,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import AuthorityRecommendation from "@/components/landing/AuthorityRecommendation";
import { createClient } from "@/lib/supabase/client";
import { useSpeechToText } from "@/lib/useSpeechToText";
import {
  getRouteRecommendations,
  type AuthorityRoute,
} from "@/lib/grievances/routing";

const questions = [
  "When did this problem start?",
  "Which service, scheme, or office is this about?",
  "What outcome would resolve this for you?",
];

// The journey renders as six visible pages: the three question screens each
// count as their own page even though they share a single stage.
const TOTAL_PAGES = 6;

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

function formatFileSize(size: number) {
  return size < 1024 * 1024
    ? `${Math.ceil(size / 1024)} KB`
    : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function GrievanceJourney() {
  const [stage, setStage] = useState(0);
  const [question, setQuestion] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [submittedId, setSubmittedId] = useState("");
  const [selectedRoute, setSelectedRoute] = useState<AuthorityRoute | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceError, setEvidenceError] = useState("");
  const [evidenceWarning, setEvidenceWarning] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // "Back home" is authentication-aware: signed-in users return to their
  // dashboard, guests to the public landing page. It defaults to "/" until
  // the session check resolves, so a logged-out user is never sent to the
  // dashboard (and /dashboard itself is proxy-guarded as a second safety net).
  const [homeHref, setHomeHref] = useState("/");

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    void supabase.auth.getUser().then(({ data: { user } }) => {
      if (!cancelled) setHomeHref(user ? "/dashboard" : "/");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Shared speech-to-text (same hook the landing hero uses). Transcripts are
  // appended to the existing description so dictation never wipes typed text.
  const { isListening, isSupported, toggle: toggleListening } = useSpeechToText(
    (transcript) => {
      setDescription((current) =>
        `${current}${current ? " " : ""}${transcript}`,
      );
    },
  );

  // Visible page number (1-6) derived from the existing stage/question state:
  // stage 0 -> page 1, each question screen -> pages 2-4, draft -> page 5,
  // submit -> page 6.
  const currentPage =
    stage === 0
      ? 1
      : stage === 1
        ? question + 2
        : stage === 2
          ? 5
          : 6;

  const recommendations = getRouteRecommendations(`${description} ${answers.join(" ")}`);
  const route = selectedRoute ?? recommendations[0];

  const selectRoute = (nextRoute: AuthorityRoute) => {
    const nextAnswers = [...answers];
    nextAnswers[1] = `${nextRoute.authority} - ${nextRoute.category}`;
    setAnswers(nextAnswers);
    setSelectedRoute(nextRoute);
  };

  const handleEvidenceChange = (event: ChangeEvent<HTMLInputElement>) => {
    console.info("[file-upload] onChange fired");
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    console.info("[file-upload] file selected:", {
      name: file.name,
      type: file.type,
      size: file.size,
    });
    setEvidenceError("");
    if (!ALLOWED_TYPES.has(file.type)) {
      setEvidenceFile(null);
      setEvidenceError("Choose a PDF, JPEG, or PNG file.");
      event.currentTarget.value = "";
      return;
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      setEvidenceFile(null);
      setEvidenceError("Choose a file between 1 byte and 10 MB.");
      event.currentTarget.value = "";
      return;
    }
    setEvidenceFile(file);
  };

  const clearEvidenceFile = () => {
    setEvidenceFile(null);
    setEvidenceError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const uploadEvidence = async (grievanceId: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(
      `/api/grievances/${encodeURIComponent(grievanceId)}/evidence`,
      { method: "POST", body: formData },
    );
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    if (!response.ok) {
      throw new Error(payload.error ?? "Evidence could not be uploaded.");
    }
  };

  const next = () => {
    if (stage === 0 && !description.trim()) {
      return setError(
        "Please describe your grievance before continuing.",
      );
    }

    if (stage === 1 && !answers[question]?.trim()) {
      return setError(
        "Please answer this question before continuing.",
      );
    }

    setError("");

    if (stage === 1 && question < questions.length - 1) {
      setQuestion(question + 1);
    } else {
      setStage(stage + 1);
    }
  };

  const back = () => {
    setError("");
    if (stage === 0) return;
    // Step back one visible page at a time. Inside the questions stage this
    // returns to the previous question (still editable); answers, evidence
    // and every other value stay untouched in state.
    if (stage === 1) {
      if (question > 0) {
        setQuestion(question - 1);
        return;
      }
      setStage(0);
      return;
    }
    setStage(stage - 1);
  };

  const submitGrievance = async () => {
    setSubmitting(true);
    setError("");
    setEvidenceWarning("");

    try {
      const response = await fetch("/api/grievances", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          description: description.trim(),
          location: location.trim() || null,
          draft: answers.join("\n"),
          // The user's explicitly selected authority (or the strongest
          // recommendation when none was picked) — validated server-side.
          authorityId: route.authorityId,
        }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(
          payload.error ?? "Failed to submit grievance.",
        );
      }

      const newGrievanceId = String(payload.grievance?.grievance_id ?? "");

      // The grievance must exist before evidence can be uploaded, so the
      // selected file is sent right after creation via the grievance ID.
      if (evidenceFile && newGrievanceId) {
        try {
          await uploadEvidence(newGrievanceId, evidenceFile);
          if (fileInputRef.current) fileInputRef.current.value = "";
          setEvidenceFile(null);
        } catch (uploadFailure) {
          // The grievance was created; keep the success screen but tell the
          // user the evidence did not go through and how to attach it later.
          setEvidenceWarning(
            `Grievance ${newGrievanceId} was submitted, but the evidence upload failed: ${
              uploadFailure instanceof Error
                ? uploadFailure.message
                : "please try again."
            } You can attach the file from the grievance page on your dashboard.`,
          );
        }
      }

      setSubmittedId(newGrievanceId);
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Failed to submit grievance.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedId) {
    return (
      <Success
        grievanceId={submittedId}
        route={route}
        warning={evidenceWarning}
      />
    );
  }

  return (
    <main className="min-h-screen bg-[#f6f7f4] px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <Link
          href={homeHref}
          className="flex items-center gap-2 text-sm font-bold text-slate-500"
        >
          <ArrowLeft className="h-4 w-4" />
          Back home
        </Link>

        <div className="mt-12 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">
              Grievance journey
            </p>

            <h1 className="mt-2 text-3xl font-black tracking-tight">
              {stage === 0
                ? "Let's add the details."
                : stage === 1
                  ? "A few useful questions."
                  : stage === 2
                    ? "Your grievance draft."
                    : "Ready to submit."}
            </h1>
          </div>

          <span className="text-sm font-black text-slate-400">
            {currentPage}/{TOTAL_PAGES}
          </span>
        </div>

        <div className="mt-6 h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{
              width: `${(currentPage / TOTAL_PAGES) * 100}%`,
            }}
          />
        </div>

        <div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
          {/* Stage 1 */}
          {stage === 0 && (
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50">
                <Sparkles className="h-6 w-6 text-blue-600" />
              </div>

              <h2 className="mt-6 text-xl font-black">
                Tell us what happened.
              </h2>

              <div className="relative mt-5">
                <textarea
                  value={description}
                  onChange={(event) =>
                    setDescription(event.target.value)
                  }
                  maxLength={5000}
                  rows={5}
                  placeholder="Describe your grievance in your own words..."
                  aria-label="Describe your grievance in your own words"
                  className={`w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 pb-12 text-sm outline-none focus:border-blue-400 ${isListening ? "pr-14" : ""}`}
                />

                <button
                  type="button"
                  onClick={toggleListening}
                  aria-pressed={isListening}
                  aria-label={
                    isListening
                      ? "Stop voice input for your grievance description"
                      : "Start voice input for your grievance description"
                  }
                  title={
                    isListening
                      ? "Stop voice input"
                      : isSupported
                        ? "Dictate your grievance description"
                        : "Voice input is not supported in this browser"
                  }
                  disabled={!isSupported}
                  className={`group absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full transition ${
                    isListening
                      ? "bg-red-100 text-red-700"
                      : isSupported
                        ? "bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                        : "cursor-not-allowed bg-slate-100 text-slate-300"
                  }`}
                >
                  {isListening && (
                    <span className="absolute inset-0 animate-ping rounded-full bg-red-200" />
                  )}
                  {isListening ? (
                    <MicOff className="relative h-5 w-5" />
                  ) : (
                    <Mic className="relative h-5 w-5" />
                  )}
                </button>
              </div>

              {!isSupported && (
                <p className="mt-2 text-xs font-semibold text-slate-400">
                  Voice input is not supported in this browser. You can still
                  type your grievance.
                </p>
              )}

              <input
                value={location}
                onChange={(event) =>
                  setLocation(event.target.value)
                }
                maxLength={200}
                placeholder="Location (optional)"
                className="mt-3 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none focus:border-blue-400"
              />
            </div>
          )}

          {/* Stage 2 */}
          {stage === 1 && (
            <div>
              <button
                type="button"
                onClick={back}
                className="mb-4 flex items-center gap-1.5 text-sm font-bold text-slate-500 transition hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>

              <p className="text-sm font-bold text-slate-400">
                Question {question + 1} of {questions.length}
              </p>

              <h2 className="mt-3 text-xl font-black">
                {questions[question]}
              </h2>

              {question === 1 && (
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  You can describe it in your own words. For example:
                  scholarship, electricity connection, driving licence, or
                  water supply.
                </p>
              )}

              <textarea
                value={answers[question] ?? ""}
                onChange={(event) => {
                  const nextAnswers = [...answers];
                  nextAnswers[question] = event.target.value;
                  setAnswers(nextAnswers);
                }}
                rows={5}
                placeholder={question === 1
                  ? "Write in your own words... For example: scholarship, electricity connection, driving licence, water supply..."
                  : "Write in your own words..."}
                className="mt-6 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none focus:border-blue-400"
              />

              {question === 1 && (
                <div className="mt-6">
                  <AuthorityRecommendation
                    problem={description}
                    route={route}
                    recommendations={recommendations}
                    selectedAuthorityId={selectedRoute?.authorityId}
                    onSelect={selectRoute}
                    onBack={() => undefined}
                    onContinue={() => undefined}
                    showActions={false}
                  />
                </div>
              )}
            </div>
          )}

          {/* Stage 3 */}
          {stage === 2 && (
            <div>
              <FileText className="h-8 w-8 text-blue-600" />

              <h2 className="mt-5 text-xl font-black">
                Your grievance draft
              </h2>

              <button
                type="button"
                onClick={back}
                className="mt-3 flex items-center gap-1.5 text-sm font-bold text-slate-500 transition hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>

              <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-5 text-sm leading-7 text-slate-700">
                <p className="font-semibold">
                  {description}
                </p>

                {answers.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-blue-100 pt-4">
                    {answers.map((answer, index) => (
                      <p key={index}>
                        <span className="font-bold">
                          {questions[index]}:
                        </span>{" "}
                        {answer}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <input
                ref={fileInputRef}
                id="journey-evidence"
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                className="sr-only"
                onChange={handleEvidenceChange}
                disabled={submitting}
              />

              {evidenceFile ? (
                <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-4">
                  <div className="flex items-start gap-3">
                    <FileText className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {evidenceFile.name}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {evidenceFile.type} ·{" "}
                        {formatFileSize(evidenceFile.size)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={clearEvidenceFile}
                      disabled={submitting}
                      className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                      aria-label="Remove selected document"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <label
                      htmlFor="journey-evidence"
                      className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Change file
                    </label>

                    <p className="text-xs text-slate-500">
                      The file will be uploaded when you submit the grievance.
                    </p>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor="journey-evidence"
                  className="mt-5 flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-slate-300 p-4 text-sm font-bold text-slate-600 hover:border-blue-400 hover:bg-blue-50"
                >
                  <Upload className="h-5 w-5 text-blue-600" />
                  Add supporting document (PDF, JPEG, or PNG, up to 10 MB)
                </label>
              )}

              {evidenceError && (
                <p
                  role="alert"
                  className="mt-3 text-sm font-semibold text-red-700"
                >
                  {evidenceError}
                </p>
              )}
            </div>
          )}

          {/* Submit */}
          {stage === 3 && (
            <div>
              <Send className="h-8 w-8 text-blue-600" />

              <h2 className="mt-5 text-xl font-black">
                Submit this grievance?
              </h2>

              <button
                type="button"
                onClick={back}
                className="mt-3 flex items-center gap-1.5 text-sm font-bold text-slate-500 transition hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                Once submitted, you will receive a grievance
                ID and can track every update from your
                dashboard.
              </p>

              <div className="mt-5 rounded-2xl bg-slate-50 p-5 text-sm">
                <p>
                  <b>Grievance:</b>{" "}
                  {description}
                </p>

                <p className="mt-3">
                  <b>Location:</b>{" "}
                  {location || "Not provided"}
                </p>

                <p className="mt-3">
                  <b>Authority:</b>{" "}
                  {route.authority}
                </p>

                <p className="mt-3">
                  <b>Category:</b>{" "}
                  {route.category}
                </p>
              </div>
            </div>
          )}

          {error && (
            <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}

          <div className="mt-8 flex justify-end">
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                  stage === 3
                  ? void submitGrievance()
                  : next()
              }
              className="flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-blue-600 disabled:cursor-wait disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  {evidenceFile
                    ? "Submitting & uploading..."
                    : "Submitting..."}
                </>
              ) : (
                <>
                  {stage === 3 ? "Submit grievance" : "Continue"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

function Success({
  grievanceId,
  route,
  warning,
}: {
  grievanceId: string;
  route: AuthorityRoute;
  warning?: string;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-5">
      <div className="w-full max-w-lg rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-xl shadow-slate-900/5 sm:p-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
          <Check className="h-8 w-8 text-emerald-600" />
        </div>

        <p className="mt-7 text-xs font-bold uppercase tracking-[0.18em] text-emerald-600">
          Submitted successfully
        </p>

        <h1 className="mt-2 text-3xl font-black tracking-tight">
          Your grievance is on its way.
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          Keep this ID for future updates.
        </p>

        <p className="mt-6 rounded-2xl bg-slate-950 px-5 py-4 font-mono text-lg font-bold tracking-wider text-white">
          {grievanceId}
        </p>

        {warning && (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-amber-50 p-3 text-left text-sm font-semibold text-amber-700"
          >
            {warning}
          </p>
        )}

        {route && (
          <div className="mt-5 rounded-2xl bg-slate-50 p-5 text-left text-sm">
            <p>
              <span className="font-bold">
                Category:
              </span>{" "}
              {route.category}
            </p>

            <p className="mt-2">
              <span className="font-bold">
                Authority:
              </span>{" "}
              {route.authority}
            </p>
          </div>
        )}

        <Link
          href="/dashboard"
          className="mt-7 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white"
        >
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}