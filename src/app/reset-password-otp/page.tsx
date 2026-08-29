"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  KeyRound,
  LockKeyhole,
  RefreshCw,
} from "lucide-react";

type Mode = "reauth" | "recovery";
type Stage = "send" | "otp" | "password" | "done";

const RESEND_COOLDOWN_SECONDS = 60;

// Supabase generates the OTP values itself and emails different digit
// lengths depending on the auth flow. This project currently expects 8 digits
// for both flows (the Reset Password email and the Reauthentication email
// both deliver 8-digit codes).
// - recovery (forgot password): 8-digit recovery OTP
// - reauthentication (logged-in reset): 8-digit reauthentication OTP
// Named constants are used instead of magic numbers so the expected length
// follows the active flow and is easy to update in one place.
const RECOVERY_OTP_LENGTH = 8;
const REAUTH_OTP_LENGTH = 8;

// Basic format check for the recovery email passed through the URL. This is
// only a sanity gate - the authoritative validation happens in Supabase.
const RECOVERY_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Privacy: the forgot-password user has not proven ownership of the inbox yet,
// so only a masked address is displayed on the recovery screens.
function maskEmail(value: string): string {
  const [local, domain] = value.split("@");
  if (!local || !domain) return value;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}\u2022\u2022\u2022@${domain}`;
}

type AuthError = { message: string; status?: number; code?: string } | null;

// Map raw Supabase/GoTrue errors to user-friendly copy. GoTrue reports wrong,
// used and expired codes with slightly different messages; they all mean
// "request a fresh code", so they share one line. Raw error text is only
// shown when it is genuinely safe and useful (e.g. weak or reused passwords).
function friendlyAuthError(error: AuthError, fallback: string): string {
  if (!error) return fallback;
  if (
    error.status === 429 ||
    error.code === "over_request_rate_limit" ||
    error.code === "over_email_send_rate_limit"
  ) {
    return "You've requested too many codes. Please wait a minute and try again.";
  }
  if (/fetch|network|failed to fetch/i.test(error.message)) {
    return "We couldn't reach the server. Check your connection and try again.";
  }
  if (/session missing|no session/i.test(error.message)) {
    return "Your session is no longer valid. Please sign in again.";
  }
  if (/verify your email|email.*not confirmed/i.test(error.message)) {
    return "Your email is not confirmed yet. Please confirm your email before resetting your password.";
  }
  if (/nonce|reauthentication|reauthenticate/i.test(error.message)) {
    return "That verification code is invalid or has expired. Please request a new code.";
  }
  if (
    /token has expired or is invalid|invalid or expired|not valid|already used|already been used/i.test(
      error.message,
    )
  ) {
    return "That verification code is invalid or has expired. Please request a new code.";
  }
  return error.message;
}

export default function ResetPasswordOtpPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [mode, setMode] = useState<Mode>("reauth");
  const [stage, setStage] = useState<Stage>("send");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");

  const [checkingSession, setCheckingSession] = useState(true);
  const [sendingCode, setSendingCode] = useState(false);
  const [resending, setResending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState("");

  // Each flow has its own authoritative OTP length: recovery codes are 6
  // digits, reauthentication codes are 8 digits. Input handling, validation,
  // slots and the Verify gating all follow this value.
  const expectedOtpLength = mode === "recovery" ? RECOVERY_OTP_LENGTH : REAUTH_OTP_LENGTH;

  // Sends a fresh reauthentication code to the signed-in user. Used both for
  // the first send (right after the page loads) and for Resend code.
  async function sendReauthCode(): Promise<boolean> {
    setSendingCode(true);
    setError("");
    const { error: reauthError } = await supabase.auth.reauthenticate();
    setSendingCode(false);

    if (reauthError) {
      setError(
        friendlyAuthError(
          reauthError,
          "We couldn't send a verification code. Please try again.",
        ),
      );
      return false;
    }

    setStage("otp");
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
    return true;
  }

  // Recovery mode is driven entirely by the URL: /forgot-password sends the
  // code and redirects here with ?mode=recovery&email=..., so no session is
  // required or expected at that point. Without those params the page serves
  // the signed-in Dashboard reauthentication flow, which requires a session
  // and sends its own code via reauthenticate().
  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      const params = new URLSearchParams(window.location.search);

      // Forgot-password recovery: validate the query params. Anything missing
      // or malformed falls back to /forgot-password - we never let recovery
      // mode silently behave like the authenticated-user flow.
      if (params.get("mode") === "recovery") {
        const recoveryEmail = params.get("email")?.trim() ?? "";

        if (!RECOVERY_EMAIL_PATTERN.test(recoveryEmail)) {
          router.replace("/forgot-password");
          return;
        }

        if (cancelled) return;
        setMode("recovery");
        setEmail(recoveryEmail);
        setStage("otp");
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        setCheckingSession(false);
        return;
      }

      // Authenticated-user reset: an existing session is required.
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (!user?.email) {
        router.replace("/login");
        return;
      }

      setMode("reauth");
      setEmail(user.email);
      setCheckingSession(false);

      if (cancelled) return;
      await sendReauthCode();
    };

    void bootstrap();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stage !== "done") return;
    const timeout = window.setTimeout(
      () => router.replace(mode === "recovery" ? "/login" : "/dashboard"),
      2500,
    );
    return () => window.clearTimeout(timeout);
  }, [stage, mode, router]);

  useEffect(() => {
    if (resendCooldown === 0) return;
    const interval = window.setInterval(
      () => setResendCooldown((count) => (count > 0 ? count - 1 : 0)),
      1000,
    );
    return () => window.clearInterval(interval);
  }, [resendCooldown]);

  async function handleResendCode() {
    if (sendingCode || resending || resendCooldown > 0) return;

    setResending(true);
    setError("");

    if (mode === "recovery") {
      // Resend through the same Supabase recovery mechanism and email. GoTrue
      // mints a fresh code and invalidates the previous one.
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email,
        { redirectTo: `${window.location.origin}/reset-password` },
      );
      setResending(false);

      if (resetError) {
        setError(
          friendlyAuthError(
            resetError,
            "We couldn't send a new code. Please try again.",
          ),
        );
        return;
      }
    } else {
      const { error: reauthError } = await supabase.auth.reauthenticate();
      setResending(false);

      if (reauthError) {
        setError(
          friendlyAuthError(
            reauthError,
            "We couldn't send a new code. Please try again.",
          ),
        );
        return;
      }
    }

    setResendCooldown(RESEND_COOLDOWN_SECONDS);
  }

  async function handleVerifyOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verifying) return;

    // The code is stripped to digits on input, so this is purely a length
    // gate. A valid code is never truncated - it is rejected until it has
    // exactly the length Supabase sent for this flow.
    if (otp.length !== expectedOtpLength) {
      setError(`Please enter the ${expectedOtpLength}-digit code you received.`);
      return;
    }

    setVerifying(true);
    setError("");

    // Recovery only: the code is validated server-side by Supabase before the
    // user is allowed to set a new password. verifyOtp also establishes the
    // verified recovery session (fresh, so updateUser({ password }) needs no
    // nonce). Wrong, expired, reused or rate-limited codes stop here.
    if (mode === "recovery") {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: otp,
        type: "recovery",
      });

      if (verifyError) {
        setError(
          friendlyAuthError(
            verifyError,
            "We couldn't verify that code. Please try again.",
          ),
        );
        setOtp("");
        setVerifying(false);
        return;
      }
    }

    // Reauthentication: GoTrue has no standalone OTP-verify endpoint for this
    // flow, so the code is validated server-side as the `nonce` of the
    // password update and we enforce it there.
    setStage("password");
    setVerifying(false);
  }

  function validatePassword(): string | null {
    if (password.length < 6) {
      return "Password must be at least 6 characters.";
    }
    if (password !== confirmation) {
      return "Passwords do not match.";
    }
    return null;
  }

  async function handleUpdatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const validationError = validatePassword();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setSaving(true);

    const { error: updateError } =
      mode === "recovery"
        ? await supabase.auth.updateUser({ password })
        : await supabase.auth.updateUser({ password, nonce: otp });

    if (updateError) {
      // For reauthentication, a wrong/expired/reused code surfaces here
      // ("Nonce has expired or is invalid"). Never continue - send the user
      // back to the code step so they can request a fresh one.
      if (/nonce|reauthentication|reauthenticate/i.test(updateError.message)) {
        setError(
          "That verification code is invalid or has expired. Please request a new code.",
        );
        setOtp("");
        setStage("otp");
      } else {
        setError(
          friendlyAuthError(
            updateError,
            "We couldn't update your password. Please try again.",
          ),
        );
      }
      setSaving(false);
      return;
    }

    if (mode === "recovery") {
      // Leave no recovery session behind - the user returns to /login.
      await supabase.auth.signOut();
    }

    setStage("done");
    setSaving(false);
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-5">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-900/5 sm:p-10">
          <p className="text-center text-sm font-semibold text-slate-500">
            Checking your session...
          </p>
        </div>
      </main>
    );
  }

  const isRecovery = mode === "recovery";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f7f4] px-5">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-900/5 sm:p-10">
        <a
          href={isRecovery ? "/forgot-password" : "/login"}
          className="text-sm font-bold text-slate-500"
        >
          ← {isRecovery ? "Back to recover" : "Back to sign in"}
        </a>

        <h1 className="mt-12 text-3xl font-black tracking-tight">
          {stage === "otp" && isRecovery && "Verify your email"}
          {stage === "otp" && !isRecovery && "Verify your identity"}
          {stage === "password" && "Create a new password"}
          {stage === "done" && "Password updated successfully"}
          {stage === "send" && "Sending a verification code..."}
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-500">
          {stage === "otp" && (
            <>
              Enter the {expectedOtpLength}-digit verification code we sent to{" "}
              <span className="font-semibold text-slate-900">
                {maskEmail(email)}
              </span>
            </>
          )}
          {stage === "password" && "Use a new password for your CPGRAMS+ account."}
          {stage === "done" &&
            (isRecovery
              ? "Your password was updated successfully. Taking you back to sign in..."
              : "Your password has been updated.")}
          {stage === "send" && "This can take a few seconds."}
        </p>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700"
          >
            {error}
          </p>
        )}

        {stage === "otp" && (
          <form onSubmit={handleVerifyOtp} className="mt-8 space-y-4">
            <label className="block">
              <span className="text-sm font-bold">Verification code</span>
              <span className="relative mt-2 block">
                <KeyRound className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  pattern={`\\d{${expectedOtpLength}}`}
                  maxLength={expectedOtpLength}
                  value={otp}
                  aria-label={`${expectedOtpLength}-digit verification code`}
                  onChange={(event) =>
                    setOtp(
                      event.target.value.replace(/\D/g, "").slice(0, expectedOtpLength),
                    )
                  }
                  placeholder={"•".repeat(expectedOtpLength)}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.5em] outline-none focus:border-blue-400"
                />
              </span>
              <span className="mt-1.5 block text-xs font-semibold text-slate-400">
                {otp.length}/{expectedOtpLength} digits entered
              </span>
            </label>
            <button
              type="submit"
              disabled={verifying || otp.length !== expectedOtpLength}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {verifying ? "Verifying..." : "Verify code"}
              {!verifying && <ArrowRight className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleResendCode()}
              disabled={sendingCode || resending || resendCooldown > 0}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className="h-4 w-4" />{" "}
              {resending || sendingCode
                ? "Resending..."
                : resendCooldown > 0
                  ? `Resend code (${resendCooldown}s)`
                  : "Resend code"}
            </button>
            <p className="text-xs leading-5 text-slate-400">
              {isRecovery
                ? "This code can only be used once and expires after a short time."
                : "This code verifies it's really you before your password can be changed."}
            </p>
          </form>
        )}
{stage === "password" && (
          <form onSubmit={handleUpdatePassword} className="mt-8 space-y-4">
            <label className="block">
              <span className="text-sm font-bold">New password</span>
              <span className="relative mt-2 block">
                <LockKeyhole className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  required
                  type="password"
                  minLength={6}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-slate-200 px-10 py-3 text-sm outline-none focus:border-blue-400"
                />
              </span>
            </label>
            <label className="block">
              <span className="text-sm font-bold">Confirm new password</span>
              <input
                required
                type="password"
                minLength={6}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                placeholder="Re-enter your new password"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-400"
              />
            </label>
            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Updating..." : "Update password"}
              {!saving && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>
        )}

        {stage === "done" && (
          <div className="mt-8">
            <div className="flex items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm font-semibold text-emerald-800">
              <Check className="mr-2 h-5 w-5 text-emerald-600" />
              {isRecovery
                ? "Password updated successfully. Taking you back to sign in..."
                : "Password updated successfully. Returning you to your dashboard..."}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}