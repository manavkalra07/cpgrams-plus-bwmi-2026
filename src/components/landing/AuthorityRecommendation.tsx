"use client";

import { ArrowRight, Building2, Check, Info, RotateCcw } from "lucide-react";
import type { AuthorityRoute } from "@/lib/grievances/routing";

type AuthorityRecommendationProps = {
  problem: string;
  route: AuthorityRoute;
  recommendations?: AuthorityRoute[];
  selectedAuthorityId?: string | null;
  onSelect?: (route: AuthorityRoute) => void;
  onBack: () => void;
  onContinue: () => void;
  showActions?: boolean;
};

export default function AuthorityRecommendation({
  problem,
  route,
  recommendations = [route],
  selectedAuthorityId,
  onSelect,
  onBack,
  onContinue,
  showActions = true,
}: AuthorityRecommendationProps) {
  return (
    <div className="rounded-[1.75rem] border border-blue-100 bg-white p-6 shadow-[0_24px_70px_-35px_rgba(15,23,42,0.3)] sm:p-8">
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50">
          <Building2 className="h-5 w-5 text-blue-600" />
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">
            Right path
          </p>

          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            Likely authorities
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Based on what you&apos;ve told us, these are the most relevant
            departments to start with.
          </p>
        </div>
      </div>

      <div className="mt-7 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Your problem
        </p>

        <p className="mt-2 text-sm font-medium leading-6 text-slate-800">
          {problem}
        </p>
      </div>

      <div className="mt-4 space-y-3">
        {recommendations.map((recommendation, index) => {
          const matchStrength =
            recommendation.confidence >= 0.8
              ? "Strong match"
              : recommendation.confidence >= 0.6
                ? "Moderate match"
                : "Possible match";

          const isSelected =
            selectedAuthorityId === recommendation.authorityId;

          return (
            <div
              key={recommendation.authorityId}
              className={`rounded-2xl border p-5 ${
                isSelected
                  ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-100"
                  : "border-blue-200 bg-blue-50/50"
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-blue-100">
                  <Building2 className="h-6 w-6 text-blue-600" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                    {recommendations.length > 1
                      ? `Option ${index + 1} of ${recommendations.length}`
                      : "Suggested authority"}
                  </p>

                  <h3 className="mt-1 text-lg font-bold text-slate-950">
                    {recommendation.authority}
                  </h3>

                  <p className="mt-1 text-sm font-medium text-slate-500">
                    {recommendation.category}
                  </p>

                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {recommendation.reason}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-3 rounded-xl bg-white px-4 py-3 ring-1 ring-blue-100 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Match strength
                  </p>

                  <p className="mt-1 text-sm font-bold text-slate-800">
                    {matchStrength}
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    {Math.round(recommendation.confidence * 100)}% confidence
                  </p>
                </div>

                {onSelect && (
                  <button
                    type="button"
                    onClick={() => onSelect(recommendation)}
                    className={`rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                      isSelected
                        ? "bg-blue-600 text-white"
                        : "bg-slate-950 text-white hover:bg-blue-600"
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <Check className="mr-2 inline h-4 w-4" />
                        Selected
                      </>
                    ) : (
                      "Use this authority"
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />

        <div>
          <p className="text-sm font-semibold text-slate-800">
            Why are we suggesting this?
          </p>

          <p className="mt-1 text-sm leading-6 text-slate-500">
            This is a rule-based suggestion from the information you provide.
            You can choose the option that best fits your situation.
          </p>
        </div>
      </div>

      {showActions && (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            Review again
          </button>

          <button
            type="button"
            onClick={onContinue}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-600"
          >
            Continue
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}