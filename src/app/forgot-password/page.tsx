"use client";

import { createClient } from "@/lib/supabase/client";
import { ArrowRight, Mail } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

// Map raw Supabase errors to user-friendly copy. resetPasswordForEmail()
// succeeds regardless of whether the address has an account, so nothing here
// reveals whether an email exists in the system.
function friendlyResetError(error: {
  message: string;
  status?: number;
  code?: string;
}): string {
  if (
    error.status === 429 ||
    error.code === "over_request_rate_limit" ||
    error.code === "over_email_send_rate_limit"
  ) {
    return "You have requested too many codes recently. Please wait a minute and try again.";
  }
  if (/fetch|network|failed to fetch/i.test(error.message)) {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  return error.message;
}

export default function ForgotPasswordPage() {
  const supabase = createClient();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);

    // Sends Supabase's recovery email. Its 6-digit verification code is what
    // the user types next on /reset-password-otp; the link inside the same
    // email still points at /reset-password and remains a working fallback.
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo: `${window.location.origin}/reset-password` },
    );

    if (resetError) {
      setError(friendlyResetError(resetError));
      setLoading(false);
      return;
    }

    // Continue to the OTP verification step. The transition is generic - no
    // message here reveals whether the address has an account.
    router.push(
      `/reset-password-otp?mode=recovery&email=${encodeURIComponent(email.trim())}`,
    );
  }

  return <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-5"><div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-900/5 sm:p-10"><a href="/login" className="text-sm font-bold text-slate-500">← Back to sign in</a><h1 className="mt-12 text-3xl font-black tracking-tight">Reset your password.</h1><p className="mt-3 text-sm leading-6 text-slate-500">Enter the email address linked to your account and we will send you a verification code.</p><form onSubmit={handleSubmit} className="mt-8"><label className="text-sm font-bold">Email address<span className="relative mt-2 block"><Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-xl border border-slate-200 px-10 py-3 text-sm outline-none focus:border-blue-400" placeholder="you@example.com" /></span></label>{error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}<button type="submit" disabled={loading} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-blue-600 disabled:cursor-wait disabled:opacity-60">{loading ? "Sending..." : "Send verification code"} {!loading && <ArrowRight className="h-4 w-4" />}</button></form></div></main>;
}
