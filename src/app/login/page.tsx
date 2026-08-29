"use client";

import { createClient } from "@/lib/supabase/client";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { useState } from "react";

/* eslint-disable @next/next/no-html-link-for-pages */

export default function LoginPage() {
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    window.location.href = "/dashboard";
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef2f6] px-5 py-10">
      <div className="w-full max-w-lg rounded-[2rem] border border-slate-200 bg-white p-8 shadow-[0_24px_70px_-32px_rgba(15,23,42,0.3)] sm:p-12">
        <a href="/" className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-sm font-black text-white shadow-sm">
            C+
          </span>

          <span className="text-xl font-black tracking-tight text-slate-950">
            CPGRAMZ<span className="text-blue-600">+</span>
          </span>
        </a>

        <div className="mt-11">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
            Welcome back
          </p>

          <h1 className="mt-3 text-4xl font-black tracking-tight text-slate-950">
            Your grievances, in one place.
          </h1>

          <p className="mt-4 max-w-md text-base leading-7 text-slate-600">
            Sign in to track updates, respond to authorities, and keep moving
            forward.
          </p>
        </div>

        {error && (
          <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-9 space-y-5">
          <label className="block">
            <span className="text-sm font-bold text-slate-800">
              Email address
            </span>

            <span className="relative mt-2 block">
              <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />

              <input
                required
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-11 py-3.5 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </span>
          </label>

          <label className="block">
            <span className="text-sm font-bold text-slate-800">
              Password
            </span>

            <span className="relative mt-2 block">
              <LockKeyhole className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />

              <input
                required
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-slate-300 bg-white px-11 py-3.5 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </span>
          </label>

          <div className="flex justify-end">
            <a
              href="/forgot-password"
              className="text-sm font-bold text-blue-700 hover:text-blue-800"
            >
              Forgot password?
            </a>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-slate-950/10 transition hover:-translate-y-0.5 hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}

            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <p className="mt-9 text-center text-sm text-slate-600">
          New here?{" "}
          <a
            href="/signup"
            className="font-bold text-slate-950 hover:text-blue-700"
          >
            Create an account
          </a>
        </p>
      </div>
    </main>
  );
}