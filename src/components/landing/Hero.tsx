"use client";

import {
  ArrowRight,
  Camera,
  Check,
  ImagePlus,
  LoaderCircle,
  MapPin,
  Mic,
  MicOff,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type React from "react";
import { useState } from "react";
import GrievanceReview from "./GrievanceReview";
import { useSpeechToText } from "@/lib/useSpeechToText";

const examples = [
  "My pension hasn't arrived for three months.",
  "My PF withdrawal is delayed.",
  "My scholarship hasn't been credited.",
];

const journeySteps = [
  ["01", "Tell us what happened"],
  ["02", "AI understands your problem"],
  ["03", "Find the right path"],
  ["04", "Build your grievance"],
  ["05", "Submit & track"],
];

export default function Hero() {
  const [problem, setProblem] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [showLocationOption, setShowLocationOption] = useState(false);
  const [location, setLocation] = useState<string | null>(null);

  const { isListening, toggle: handleMicClick } = useSpeechToText((transcript) => {
    setProblem((current) => `${current}${current ? " " : ""}${transcript}`);
  });

  const activeStep = isSubmitted ? 4 : problem.trim().length > 80 ? 2 : problem.trim() ? 1 : 0;

  const handleExampleClick = (example: string) => {
    setProblem(example);
    setIsSubmitted(false);
  };

  const handleImageUpload = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    // Create a temporary browser preview.
    const previewUrl = URL.createObjectURL(file);

    setUploadedImage(previewUrl);
    setIsSubmitted(false);
  };

  const handleAddLocation = () => {
    setShowLocationOption(true);
  };

  const handleUseLocation = () => {
    // Frontend demo location.
    // Real geolocation will be connected later.
    setLocation("Sector 12, Noida, Uttar Pradesh");
  };

  const handleRemoveLocation = () => {
    setLocation(null);
    setShowLocationOption(false);
  };

  const handleSubmit = () => {
    if (problem.trim()) {
      window.location.href = "/grievance";
    }
  };

  return (
    <section className="relative isolate overflow-hidden bg-[radial-gradient(circle_at_8%_30%,#eff6ff,transparent_34%),linear-gradient(135deg,#ffffff_0%,#f8fbff_100%)]">
      <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-blue-100/40 blur-3xl" />

      <div className="relative mx-auto flex min-h-[calc(100vh-5rem)] max-w-7xl items-center px-5 py-12 sm:px-8 sm:py-16 lg:px-8 lg:py-20">
        <div className="grid w-full items-center gap-12 lg:grid-cols-[1.04fr_0.96fr] lg:gap-16">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50/80 px-3.5 py-2 text-blue-700 shadow-sm">
              <Sparkles className="h-4 w-4 text-blue-600" />
              <span className="text-xs font-semibold sm:text-sm">AI-assisted citizen grievance platform</span>
            </div>

            <h1 className="max-w-3xl text-[clamp(2.75rem,7vw,5.75rem)] font-bold leading-[0.98] tracking-[-0.04em] text-slate-950">
              Have a problem with a <span className="text-blue-600">government service?</span>
            </h1>

            <p className="mt-7 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Tell us what happened in your own words. We&apos;ll help you
              understand the right path, find the appropriate authority,
              and guide you through the process.
            </p>

            <div className="mt-9 max-w-2xl">
              <div className="rounded-[1.75rem] border border-slate-200/90 bg-white/90 p-3 shadow-[0_24px_70px_-28px_rgba(15,23,42,0.28)] backdrop-blur transition focus-within:border-blue-300 focus-within:shadow-[0_24px_80px_-25px_rgba(37,99,235,0.25)]">
                <div className="px-4 pt-3">
                  <div className="flex items-center justify-between">
                    <label htmlFor="grievance" className="text-sm font-bold text-slate-950">What went wrong?</label>
                    <span className="text-xs font-medium text-slate-400">{problem.length}/500</span>
                  </div>
                  <textarea
                    id="grievance"
                    value={problem}
                    onChange={(event) => {
                      setProblem(event.target.value);
                      setIsSubmitted(false);
                    }}
                    placeholder="Describe your problem in your own words..."
                    rows={3}
                    maxLength={500}
                    className="mt-3 min-h-28 w-full resize-none bg-transparent text-base leading-7 text-slate-900 outline-none placeholder:text-slate-400"
                  />

                  {/* Visual evidence */}
                  <div className="mt-4">
                    {!uploadedImage ? (
                      <label className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 transition hover:border-blue-300 hover:bg-blue-50/50">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200 transition group-hover:ring-blue-200">
                          <Camera className="h-5 w-5 text-slate-500 transition group-hover:text-blue-600" />
                        </div>

                        <div className="flex-1">
                          <p className="text-sm font-semibold text-slate-800">
                            Show us the problem
                          </p>

                          <p className="mt-0.5 text-xs text-slate-500">
                            Upload a photo of the issue
                          </p>
                        </div>

                        <ImagePlus className="h-5 w-5 text-slate-400 transition group-hover:text-blue-600" />

                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="hidden"
                        />
                      </label>
                    ) : (
                      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                        <div className="relative">
                          <img
                            src={uploadedImage}
                            alt="Uploaded evidence"
                            className="h-40 w-full object-cover"
                          />

                          <button
                            type="button"
                            onClick={() => setUploadedImage(null)}
                            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-md transition hover:bg-red-50 hover:text-red-600"
                            aria-label="Remove uploaded image"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between px-4 py-3">
                          <div>
                            <p className="text-sm font-semibold text-slate-800">
                              Evidence added
                            </p>

                            <p className="text-xs text-slate-500">
                              This image can support your grievance
                            </p>
                          </div>

                          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
                            Added
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Location */}
                  <div className="mt-3">
                    {!showLocationOption ? (
                      <button
                        type="button"
                        onClick={handleAddLocation}
                        className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-blue-200 hover:bg-blue-50/40"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                          <MapPin className="h-5 w-5 text-slate-500" />
                        </div>

                        <div className="flex-1">
                          <p className="text-sm font-semibold text-slate-800">
                            Is this problem tied to a location?
                          </p>

                          <p className="mt-0.5 text-xs text-slate-500">
                            Useful for roads, garbage, streetlights and public infrastructure
                          </p>
                        </div>

                        <ArrowRight className="h-4 w-4 text-slate-400" />
                      </button>
                    ) : location ? (
                      <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50/60 px-4 py-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white">
                          <MapPin className="h-5 w-5 text-blue-600" />
                        </div>

                        <div className="flex-1">
                          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                            Location added
                          </p>

                          <p className="mt-1 text-sm font-semibold text-slate-800">
                            {location}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handleRemoveLocation}
                          className="text-xs font-semibold text-slate-500 transition hover:text-red-600"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                        <div className="mb-3">
                          <p className="text-sm font-semibold text-slate-900">
                            Where is this happening?
                          </p>

                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            Adding a location can help identify the relevant area or authority.
                          </p>
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={handleUseLocation}
                            className="flex items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-600"
                          >
                            <MapPin className="h-4 w-4" />
                            Use my location
                          </button>

                          <button
                            type="button"
                            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50"
                          >
                            <Search className="h-4 w-4" />
                            Search location
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={handleRemoveLocation}
                          className="mt-3 w-full text-center text-xs font-medium text-slate-400 transition hover:text-slate-700"
                        >
                          Skip for now
                        </button>
                      </div>
                    )}
                  </div>

                </div>
                <div className="flex flex-col gap-3 border-t border-slate-100 px-3 pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleMicClick}
                      aria-pressed={isListening}
                      className={`group flex w-fit items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition ${isListening ? "bg-red-50 text-red-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}
                    >
                      <span className={`relative flex h-8 w-8 items-center justify-center rounded-full transition ${isListening ? "bg-red-100" : "bg-slate-100 group-hover:bg-blue-50"}`}>
                        {isListening && <span className="absolute inset-0 animate-ping rounded-full bg-red-200" />}
                        {isListening ? <MicOff className="relative h-4 w-4" /> : <Mic className="relative h-4 w-4" />}
                      </span>
                      {isListening ? "Listening..." : "Speak your grievance"}
                    </button>

                  </div>

                  <button type="button" disabled={!problem.trim()} onClick={handleSubmit} className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-slate-950/10 transition hover:-translate-y-0.5 hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto sm:rounded-full">
                    {isSubmitted ? "Problem understood" : "Understand my problem"}
                    {isSubmitted ? <Check className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Try an example</p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {examples.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => handleExampleClick(example)}
                      className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="relative">
            {!isSubmitted ? (
              <div className="rounded-[1.75rem] border border-slate-200 bg-white/75 p-5 shadow-[0_24px_70px_-35px_rgba(15,23,42,0.3)] backdrop-blur sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Your journey</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">From problem to resolution</h2>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                    <LoaderCircle className="h-5 w-5 animate-spin" />
                  </div>
                </div>

                <div className="relative mt-8 space-y-3">
                  <div className="absolute bottom-5 left-5 top-5 w-px bg-slate-200" />
                  <div className="absolute left-5 top-5 w-px bg-blue-500 transition-all duration-700" style={{ height: `${(activeStep / 4) * 100}%` }} />
                  {journeySteps.map(([number, title], index) => {
                    const isComplete = index < activeStep;
                    const isActive = index === activeStep;
                    return (
                      <div key={number} className="relative flex items-center gap-4">
                        <div className={`z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-all duration-500 ${isComplete ? "border-blue-600 bg-blue-600 text-white" : isActive ? "border-blue-600 bg-white text-blue-600 shadow-[0_0_0_5px_rgba(37,99,235,0.1)]" : "border-slate-200 bg-white text-slate-400"}`}>
                          {isComplete ? <Check className="h-4 w-4" /> : number}
                        </div>
                        <div className={`flex min-h-11 flex-1 items-center rounded-2xl border px-4 py-3 transition-all duration-500 ${isActive ? "border-blue-200 bg-blue-50/70 shadow-sm" : isComplete ? "border-blue-100 bg-white" : "border-slate-200 bg-white/70"}`}>
                          <p className={`text-sm font-semibold ${isActive ? "text-blue-900" : "text-slate-700"}`}>{title}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <GrievanceReview
                problem={problem}
                uploadedImage={uploadedImage}
                location={location}
                onEdit={() => {
                  setIsSubmitted(false);
                }}
                onContinue={() => {
                  window.location.href = "/grievance";
                }}
              />
            )}
          </div>

        </div>
      </div>
    </section>
  );
}