"use client";

import { ArrowRight, Check, MapPin } from "lucide-react";

type GrievanceReviewProps = {
  problem: string;
  uploadedImage: string | null;
  location: string | null;
  onEdit: () => void;
  onContinue: () => void;
};

export default function GrievanceReview({
  problem,
  uploadedImage,
  location,
  onEdit,
  onContinue,
}: GrievanceReviewProps) {
  return (
    <div className="rounded-[1.75rem] border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-35px_rgba(15,23,42,0.3)] sm:p-8">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-green-50">
          <Check className="h-5 w-5 text-green-600" />
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-green-600">
            We&apos;ve understood
          </p>

          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
            Let&apos;s review your problem
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Check the information below before we find the right path.
          </p>
        </div>
      </div>

      {/* Problem */}
      <div className="mt-7 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Your problem
        </p>

        <p className="mt-2 text-sm font-medium leading-6 text-slate-800">
          {problem}
        </p>
      </div>

      {/* Evidence */}
      {uploadedImage && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3">
          <img
            src={uploadedImage}
            alt="Uploaded evidence"
            className="h-14 w-14 rounded-xl object-cover"
          />

          <div>
            <p className="text-sm font-semibold text-slate-800">
              Evidence attached
            </p>

            <p className="text-xs text-slate-500">
              1 image added
            </p>
          </div>

          <Check className="ml-auto h-4 w-4 text-green-600" />
        </div>
      )}

      {/* Location */}
      {location && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
            <MapPin className="h-4 w-4 text-blue-600" />
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Location
            </p>

            <p className="mt-1 text-sm font-semibold text-slate-800">
              {location}
            </p>
          </div>
        </div>
      )}

      {/* Next steps */}
      <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
          What happens next
        </p>

        <div className="mt-4 space-y-3">
          {[
            "Identify the right authority",
            "Ask only the information we need",
            "Prepare your grievance",
            "Submit & track",
          ].map((step, index) => (
            <div key={step} className="flex items-center gap-3">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-blue-600 ring-1 ring-blue-100">
                {index + 1}
              </div>

              <p className="text-sm font-medium text-slate-700">
                {step}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onEdit}
          className="flex-1 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Edit problem
        </button>

        <button
          type="button"
          onClick={onContinue}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-600"
        >
          Find the right path
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
