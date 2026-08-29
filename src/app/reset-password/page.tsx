"use client";

import { createClient } from "@/lib/supabase/client";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

// Fallback route reached when the user clicks the recovery link inside
// Supabase's Reset Password email (instead of typing the 6-digit OTP).
// It uses the recovery session Supabase creates before redirecting here.
export default function ResetPasswordPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const loadRecoverySession = async () => {
      const { data, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !data.session) {
        setError("This recovery link is invalid or has expired.");
      } else {
        setReady(true);
      }

      setLoading(false);
    };

    void loadRecoverySession();
  }, [supabase.auth]);

  useEffect(() => {
    if (!success) return;
    const timeout = window.setTimeout(() => router.replace("/login"), 2500);
    return () => window.clearTimeout(timeout);
  }, [success, router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    // Leave no recovery session behind - the user returns to /login.
    await supabase.auth.signOut();

    setSuccess(true);
    setSaving(false);
  }

  return <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-5"><div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-900/5 sm:p-10"><h1 className="text-3xl font-black tracking-tight">Set a new password.</h1><p className="mt-3 text-sm leading-6 text-slate-500">Use a new password for your CPGRAMZ+ account.</p>{loading ? <p className="mt-8 text-sm font-semibold text-slate-500">Checking recovery link...</p> : success ? <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm font-semibold text-emerald-800">Password updated successfully. Taking you back to sign in...</div> : ready ? <form onSubmit={handleSubmit} className="mt-8 space-y-4"><label className="block"><span className="text-sm font-bold">New password</span><span className="relative mt-2 block"><LockKeyhole className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input required type="password" minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-xl border border-slate-200 px-10 py-3 text-sm outline-none focus:border-blue-400" /></span></label><label className="block"><span className="text-sm font-bold">Confirm password</span><input required type="password" minLength={6} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-400" /></label>{error && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}<button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-blue-600 disabled:cursor-wait disabled:opacity-60">{saving ? "Updating..." : "Update password"} {!saving && <ArrowRight className="h-4 w-4" />}</button></form> : <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">{error}</div>}</div></main>;
}
