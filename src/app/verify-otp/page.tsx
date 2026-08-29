"use client";

import { ArrowRight, ShieldCheck } from "lucide-react";

export default function VerifyOtpPage() {
  return <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-5"><div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-900/5 sm:p-10"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-50"><ShieldCheck className="h-7 w-7 text-blue-600" /></div><p className="mt-7 text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Email verification</p><h1 className="mt-2 text-3xl font-black tracking-tight">Check your inbox</h1><p className="mt-3 text-sm leading-6 text-slate-500">This application uses Supabase email confirmation instead of phone OTP verification. Use the link in your confirmation email to finish signing up.</p><a href="/login" className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-blue-600">Continue to sign in <ArrowRight className="h-4 w-4" /></a></div></main>;
}
