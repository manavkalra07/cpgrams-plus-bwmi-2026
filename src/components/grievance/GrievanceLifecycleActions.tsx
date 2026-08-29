"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  MessageSquareWarning,
  Mic,
  MicOff,
  Scale,
  Star,
} from "lucide-react";
import { useSpeechToText } from "@/lib/useSpeechToText";

type Feedback = {
  rating: number;
  outcome: string;
  comment: string | null;
};

type Appeal = {
  public_id: string;
  status: string;
  created_at: string;
};

const RESOLVED_STATUSES = new Set(["Resolved", "Closed"]);
const IN_PROGRESS_STATUSES = new Set([
  "Submitted",
  "Assigned",
  "Under Review",
  "In Progress",
  "Awaiting Information",
]);
const ACTIVE_APPEAL_STATUSES = new Set(["Submitted", "Under Review"]);

const OUTCOMES = [
  { value: "yes", label: "Yes, my issue was resolved" },
  { value: "partially", label: "Partially resolved" },
  { value: "no", label: "No, it was not resolved" },
];

function daysSince(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = new Date(value).getTime();
  if (Number.isNaN(parsed)) return null;
  return Math.max(0, Math.floor((Date.now() - parsed) / (24 * 60 * 60 * 1000)));
}

export default function GrievanceLifecycleActions({
  grievanceId,
  status,
  createdAt,
  onTimelineChanged,
}: {
  grievanceId: string;
  status: string;
  createdAt: string | undefined;
  onTimelineChanged: () => void;
}) {
  const isResolved = RESOLVED_STATUSES.has(status);
  const isInProgress = IN_PROGRESS_STATUSES.has(status);

  const [reminderLoading, setReminderLoading] = useState(false);
  const [reminderSent, setReminderSent] = useState(false);
  const [reminderError, setReminderError] = useState("");

  const [clarification, setClarification] = useState("");
  const [clarificationLoading, setClarificationLoading] = useState(false);
  const [clarificationError, setClarificationError] = useState("");
  const [clarificationSent, setClarificationSent] = useState(false);
  const clarificationVoice = useSpeechToText((transcript) =>
    setClarification(
      (current) => `${current}${current ? " " : ""}${transcript}`,
    ),
  );

  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [rating, setRating] = useState(0);
  const [outcome, setOutcome] = useState("");
  const [comment, setComment] = useState("");
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [feedbackSaved, setFeedbackSaved] = useState(false);
  const commentVoice = useSpeechToText((transcript) =>
    setComment((current) => `${current}${current ? " " : ""}${transcript}`),
  );

  const [activeAppeal, setActiveAppeal] = useState<Appeal | null>(null);
  const [showAppealForm, setShowAppealForm] = useState(false);
  const [appealReason, setAppealReason] = useState("");
  const [appealOutcome, setAppealOutcome] = useState("");
  const [appealLoading, setAppealLoading] = useState(false);
  const [appealError, setAppealError] = useState("");
  const reasonVoice = useSpeechToText((transcript) =>
    setAppealReason(
      (current) => `${current}${current ? " " : ""}${transcript}`,
    ),
  );

  // Load stored feedback/appeal state for resolved grievances so the UI
  // reflects what actually exists rather than assuming an empty state.
  useEffect(() => {
    if (!isResolved) return;
    let cancelled = false;

    const load = async () => {
      try {
        const feedbackResponse = await fetch(
          `/api/grievances/${encodeURIComponent(grievanceId)}/feedback`,
          { cache: "no-store" },
        );
        if (feedbackResponse.ok) {
          const payload = (await feedbackResponse.json()) as {
            feedback: Feedback | null;
          };
          if (!cancelled && payload.feedback) {
            setFeedback(payload.feedback);
            setRating(payload.feedback.rating);
            setOutcome(payload.feedback.outcome);
            setComment(payload.feedback.comment ?? "");
            setFeedbackSaved(true);
          }
        }

        const appealsResponse = await fetch(
          `/api/grievances/${encodeURIComponent(grievanceId)}/appeals`,
          { cache: "no-store" },
        );
        if (appealsResponse.ok) {
          const payload = (await appealsResponse.json()) as {
            appeals: Appeal[];
          };
          if (!cancelled) {
            const active = (payload.appeals ?? []).find((appeal) =>
              ACTIVE_APPEAL_STATUSES.has(appeal.status),
            );
            if (active) setActiveAppeal(active);
          }
        }
      } catch {
        // Non-fatal: forms simply render in their default state.
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [grievanceId, isResolved]);

  async function postJson(url: string, body: unknown) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => null)) as
      | { error?: string }
      | null;
    if (!response.ok) {
      throw new Error(
        payload?.error ?? "Something went wrong. Please try again.",
      );
    }
    return payload;
  }

  async function submitReminder() {
    if (reminderLoading) return;
    setReminderLoading(true);
    setReminderError("");
    try {
      await postJson(
        `/api/grievances/${encodeURIComponent(grievanceId)}/reminder`,
        {},
      );
      setReminderSent(true);
      onTimelineChanged();
    } catch (error) {
      setReminderError(
        error instanceof Error ? error.message : "Failed to send reminder.",
      );
    } finally {
      setReminderLoading(false);
    }
  }

  async function submitClarification() {
    if (clarificationLoading) return;
    const message = clarification.trim();
    if (!message) {
      setClarificationError("Please write your response before submitting.");
      return;
    }
    setClarificationLoading(true);
    setClarificationError("");
    try {
      await postJson(
        `/api/grievances/${encodeURIComponent(grievanceId)}/updates`,
        { status: "Citizen response", message },
      );
      setClarification("");
      setClarificationSent(true);
      onTimelineChanged();
    } catch (error) {
      setClarificationError(
        error instanceof Error ? error.message : "Failed to submit response.",
      );
    } finally {
      setClarificationLoading(false);
    }
  }

  async function submitFeedback() {
    if (feedbackLoading) return;
    if (rating < 1 || rating > 5) {
      setFeedbackError("Please choose a rating from 1 to 5 stars.");
      return;
    }
    if (!outcome) {
      setFeedbackError("Please tell us whether your issue was resolved.");
      return;
    }
    setFeedbackLoading(true);
    setFeedbackError("");
    try {
      await postJson(
        `/api/grievances/${encodeURIComponent(grievanceId)}/feedback`,
        { rating, outcome, comment: comment.trim() || null },
      );
      setFeedback({ rating, outcome, comment: comment.trim() || null });
      setFeedbackSaved(true);
      onTimelineChanged();
    } catch (error) {
      setFeedbackError(
        error instanceof Error ? error.message : "Failed to save feedback.",
      );
    } finally {
      setFeedbackLoading(false);
    }
  }

  async function submitAppeal() {
    if (appealLoading) return;
    if (appealReason.trim().length < 10) {
      setAppealError(
        "Please describe why you are dissatisfied (at least 10 characters).",
      );
      return;
    }
    if (appealOutcome.trim().length < 5) {
      setAppealError("Please describe the outcome you expect.");
      return;
    }
    setAppealLoading(true);
    setAppealError("");
    try {
      const payload = (await postJson(
        `/api/grievances/${encodeURIComponent(grievanceId)}/appeals`,
        { reason: appealReason.trim(), expectedOutcome: appealOutcome.trim() },
      )) as { appeal?: Appeal };
      if (payload?.appeal) setActiveAppeal(payload.appeal);
      setShowAppealForm(false);
      onTimelineChanged();
    } catch (error) {
      setAppealError(
        error instanceof Error ? error.message : "Failed to submit appeal.",
      );
    } finally {
      setAppealLoading(false);
    }
  }


  if (!isInProgress && !isResolved) return null;

  const pendingDays = daysSince(createdAt);

  return (
    <div className="space-y-5">
      {isInProgress && pendingDays !== null && pendingDays >= 3 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <BellRing className="h-4 w-4" aria-hidden="true" />
              </span>

              <div>
                <h3 className="text-sm font-black tracking-tight text-slate-950">
                  Still waiting?
                </h3>

                <p className="mt-1 max-w-md text-sm leading-6 text-slate-600">
                  This grievance has been open for {pendingDays}{" "}
                  {pendingDays === 1 ? "day" : "days"}. Send a reminder and it
                  will be recorded on the record for the handling authority.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={submitReminder}
              disabled={reminderLoading || reminderSent}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:border-blue-400 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {reminderLoading
                ? "Sending..."
                : reminderSent
                  ? "Reminder sent"
                  : "Send reminder"}
            </button>
          </div>

          {reminderError && (
            <p
              role="alert"
              className="mt-3 text-sm font-semibold text-red-600"
            >
              {reminderError}
            </p>
          )}

          {reminderSent && !reminderError && (
            <p
              role="status"
              className="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Reminder recorded. It now appears on the grievance timeline.
            </p>
          )}
        </section>
      )}

      {status === "Awaiting Information" && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />
            </span>

            <div>
              <h3 className="text-sm font-black tracking-tight text-slate-950">
                Additional information requested
              </h3>

              <p className="mt-1 max-w-lg text-sm leading-6 text-slate-600">
                The authority needs more information before it can continue
                processing this grievance. See the request on the timeline
                below, then respond here.
              </p>
            </div>
          </div>

          <label
            htmlFor="clarification-response"
            className="mt-4 block text-sm font-bold text-slate-800"
          >
            Your response
          </label>

          <div className="relative mt-2">
            <textarea
              id="clarification-response"
              rows={4}
              maxLength={2000}
              value={clarification}
              onChange={(event) => setClarification(event.target.value)}
              placeholder="Write your response, or use the microphone to dictate it..."
              className="w-full resize-y rounded-xl border border-slate-300 bg-white p-4 pb-12 text-sm leading-6 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />

            <MicButton
              isListening={clarificationVoice.isListening}
              isSupported={clarificationVoice.isSupported}
              onToggle={clarificationVoice.toggle}
              label="your clarification response"
            />
          </div>

          {clarificationError && (
            <p
              role="alert"
              className="mt-3 text-sm font-semibold text-red-600"
            >
              {clarificationError}
            </p>
          )}

          <button
            type="button"
            onClick={submitClarification}
            disabled={clarificationLoading}
            className="mt-4 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-slate-950/10 transition hover:-translate-y-0.5 hover:bg-blue-600 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0"
          >
            {clarificationLoading ? "Submitting..." : "Submit clarification"}
          </button>

          {clarificationSent && !clarificationError && (
            <p
              role="status"
              className="mt-3 flex items-center gap-2 text-sm font-semibold text-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Response submitted. The authority will continue processing your
              grievance.
            </p>
          )}
        </section>
      )}

      {isResolved && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>

            <div>
              <h3 className="text-sm font-black tracking-tight text-slate-950">
                How was the resolution?
              </h3>

              <p className="mt-1 max-w-lg text-sm leading-6 text-slate-600">
                {feedbackSaved
                  ? "Thank you — your feedback has been recorded for this grievance."
                  : "Your feedback helps us understand how well the authority handled your grievance."}
              </p>
            </div>
          </div>

          {!feedbackSaved && (
            <>
              <fieldset className="mt-5">
                <legend className="text-sm font-bold text-slate-800">
                  Rate your experience
                </legend>

                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRating(value)}
                      aria-label={`${value} ${value === 1 ? "star" : "stars"}`}
                      aria-pressed={rating === value}
                      className="rounded-md p-1 transition hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          value <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300"
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  ))}

                  {rating > 0 && (
                    <span className="ml-2 text-sm font-semibold text-slate-600">
                      {rating} of 5
                    </span>
                  )}
                </div>
              </fieldset>

              <fieldset className="mt-5">
                <legend className="text-sm font-bold text-slate-800">
                  Was your issue resolved?
                </legend>

                <div className="mt-2 space-y-2">
                  {OUTCOMES.map((option) => (
                    <label
                      key={option.value}
                      className="flex items-center gap-3 text-sm text-slate-700"
                    >
                      <input
                        type="radio"
                        name="feedback-outcome"
                        value={option.value}
                        checked={outcome === option.value}
                        onChange={() => setOutcome(option.value)}
                        className="h-4 w-4 shrink-0 accent-blue-600"
                      />

                      {option.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label
                htmlFor="feedback-comment"
                className="mt-5 block text-sm font-bold text-slate-800"
              >
                Tell us more{" "}
                <span className="font-medium text-slate-400">(optional)</span>
              </label>

              <div className="relative mt-2">
                <textarea
                  id="feedback-comment"
                  rows={3}
                  maxLength={1000}
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Share anything about how your grievance was handled..."
                  className="w-full resize-y rounded-xl border border-slate-300 bg-white p-4 pb-12 text-sm leading-6 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />

                <MicButton
                  isListening={commentVoice.isListening}
                  isSupported={commentVoice.isSupported}
                  onToggle={commentVoice.toggle}
                  label="your feedback"
                />
              </div>

              {feedbackError && (
                <p
                  role="alert"
                  className="mt-3 text-sm font-semibold text-red-600"
                >
                  {feedbackError}
                </p>
              )}

              <button
                type="button"
                onClick={submitFeedback}
                disabled={feedbackLoading}
                className="mt-4 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-slate-950/10 transition hover:-translate-y-0.5 hover:bg-blue-600 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {feedbackLoading ? "Submitting..." : "Submit feedback"}
              </button>
            </>
          )}
        </section>
      )}

      {isResolved && activeAppeal && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <Scale className="h-4 w-4" aria-hidden="true" />
            </span>

            <div className="min-w-0">
              <h3 className="text-sm font-black tracking-tight text-slate-950">
                Appeal {activeAppeal.public_id}
              </h3>

              <p className="mt-1 text-sm leading-6 text-slate-600">
                Status:{" "}
                <span className="font-bold text-slate-900">
                  {activeAppeal.status}
                </span>
                . Filed{" "}
                {new Date(activeAppeal.created_at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
                . You will see updates on the grievance timeline as the appeal
                progresses.
              </p>
            </div>
          </div>
        </section>
      )}

      {isResolved &&
        !activeAppeal &&
        !showAppealForm &&
        feedbackSaved && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                <Scale className="h-4 w-4" aria-hidden="true" />
              </span>

              <div className="flex-1">
                <h3 className="text-sm font-black tracking-tight text-slate-950">
                  Not satisfied with this resolution?
                </h3>

                <p className="mt-1 max-w-lg text-sm leading-6 text-slate-600">
                  If you disagree with how your grievance was resolved, you can
                  file an appeal. It will be reviewed separately from the
                  original grievance.
                </p>

                <button
                  type="button"
                  onClick={() => setShowAppealForm(true)}
                  className="mt-4 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:border-blue-400 hover:text-blue-700"
                >
                  Appeal this resolution
                </button>
              </div>
            </div>
          </section>
        )}

      {isResolved && showAppealForm && !activeAppeal && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <Scale className="h-4 w-4" aria-hidden="true" />
            </span>

            <div>
              <h3 className="text-sm font-black tracking-tight text-slate-950">
                Appeal this resolution
              </h3>

              <p className="mt-1 max-w-lg text-sm leading-6 text-slate-600">
                Tell us why you are dissatisfied and what outcome you expect.
              </p>
            </div>
          </div>

          <label
            htmlFor="appeal-reason"
            className="mt-5 block text-sm font-bold text-slate-800"
          >
            Why are you dissatisfied?
          </label>

          <div className="relative mt-2">
            <textarea
              id="appeal-reason"
              rows={4}
              maxLength={2000}
              value={appealReason}
              onChange={(event) => setAppealReason(event.target.value)}
              placeholder="Describe what went wrong with the resolution, or dictate it with the microphone..."
              className="w-full resize-y rounded-xl border border-slate-300 bg-white p-4 pb-12 text-sm leading-6 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
            />

            <MicButton
              isListening={reasonVoice.isListening}
              isSupported={reasonVoice.isSupported}
              onToggle={reasonVoice.toggle}
              label="your appeal reason"
            />
          </div>

          <label
            htmlFor="appeal-outcome"
            className="mt-5 block text-sm font-bold text-slate-800"
          >
            What outcome do you expect?
          </label>

          <input
            id="appeal-outcome"
            type="text"
            maxLength={200}
            value={appealOutcome}
            onChange={(event) => setAppealOutcome(event.target.value)}
            placeholder="e.g. The pending scholarship amount should be released"
            className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
          />

          {appealError && (
            <p role="alert" className="mt-3 text-sm font-semibold text-red-600">
              {appealError}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={submitAppeal}
              disabled={appealLoading}
              className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-slate-950/10 transition hover:-translate-y-0.5 hover:bg-blue-600 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {appealLoading ? "Submitting..." : "Submit appeal"}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAppealForm(false);
                setAppealError("");
              }}
              disabled={appealLoading}
              className="rounded-xl border border-slate-300 px-5 py-3 text-sm font-bold text-slate-800 transition hover:border-slate-400 disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        </section>
      )}




    </div>
  );
}

// Shared voice-input button for the lifecycle textareas. Mirrors the mic
// treatment used on the grievance journey and Hero: slate when idle, red
// with a ping ring while listening, disabled when unsupported.
function MicButton({
  isListening,
  isSupported,
  onToggle,
  label,
}: {
  isListening: boolean;
  isSupported: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={!isSupported}
      aria-label={
        isSupported
          ? isListening
            ? `Stop voice input for ${label}`
            : `Start voice input for ${label}`
          : "Voice input is not supported in this browser"
      }
      aria-pressed={isListening}
      title={
        isSupported
          ? isListening
            ? "Stop voice input"
            : "Speak your response"
          : "Voice input is not supported in this browser"
      }
      className={`absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full transition ${
        isListening
          ? "bg-red-600 text-white"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      {isListening ? (
        <MicOff className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Mic className="h-4 w-4" aria-hidden="true" />
      )}

      {isListening && (
        <span
          className="absolute inset-0 animate-ping rounded-full bg-red-500/40"
          aria-hidden="true"
        />
      )}
    </button>
  );
}

