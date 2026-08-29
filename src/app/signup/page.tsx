"use client";

import { createClient } from "@/lib/supabase/client";

import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Phone,
  UserRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

// Consistent with the application's existing password rule (see
// /reset-password and /reset-password-otp, which both require 6 characters).
const MIN_PASSWORD_LENGTH = 6;

// Indian mobile numbers: optional +91/0 prefix, then 10 digits starting 6-9.
const MOBILE_PATTERN = /^(\+?91|0)?[6-9]\d{9}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = {
  name?: string;
  email?: string;
  mobile?: string;
  password?: string;
  confirmPassword?: string;
  terms?: string;
};

function validateName(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Please enter your full name.";
  if (trimmed.length < 2) return "Your name must be at least 2 characters.";
  if (!/[a-zA-Z]/.test(trimmed)) return "Please enter a valid name.";
  return undefined;
}

function validateEmail(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Please enter your email address.";
  if (!EMAIL_PATTERN.test(trimmed))
    return "Please enter a valid email address, e.g. you@example.com.";
  return undefined;
}

function validateMobile(value: string): string | undefined {
  const digits = value.replace(/[^\d+]/g, "");
  if (!digits) return "Please enter your mobile number.";
  if (!MOBILE_PATTERN.test(digits))
    return "Please enter a valid 10-digit Indian mobile number (e.g. 98765 43210).";
  return undefined;
}

function validatePassword(value: string): string | undefined {
  if (!value) return "Please create a password.";
  if (value.length < MIN_PASSWORD_LENGTH)
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  return undefined;
}

function validateConfirmPassword(
  password: string,
  confirmation: string,
): string | undefined {
  if (!confirmation) return "Please confirm your password.";
  if (confirmation !== password) return "Passwords do not match.";
  return undefined;
}

// Normalised to the E.164-style value stored alongside the other Supabase
// user metadata (the same place full_name already lives - no schema change).
function normalizeMobile(value: string): string {
  const digits = value.replace(/[^\d]/g, "");
  const lastTen = digits.slice(-10);
  return `+91${lastTen}`;
}

// Visual-only strength meter. Acceptance still uses the existing minimum
// length rule so signup stays consistent with the reset-password flows.
function passwordStrength(password: string): {
  label: string;
  percent: number;
  className: string;
} {
  if (!password) return { label: "", percent: 0, className: "bg-slate-200" };

  let score = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) score += 1;
  if (password.length >= 10) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1)
    return { label: "Weak password", percent: 33, className: "bg-red-500" };
  if (score === 2)
    return { label: "Fair password", percent: 66, className: "bg-amber-500" };
  return { label: "Strong password", percent: 100, className: "bg-emerald-500" };
}

// Maps Supabase auth failures to safe, useful copy without leaking internals.
function friendlySignupError(message: string): string {
  const normalized = message.toLowerCase();

  if (
    normalized.includes("already registered") ||
    normalized.includes("already exists")
  )
    return "An account with this email already exists. Try signing in instead, or reset your password if you've forgotten it.";
  if (
    normalized.includes("too many requests") ||
    normalized.includes("rate limit")
  )
    return "Too many attempts. Please wait a minute and try again.";
  if (normalized.includes("password") && normalized.includes("least"))
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (normalized.includes("signup") && normalized.includes("not allowed"))
    return "New registrations are currently unavailable. Please try again later.";
  if (normalized.includes("invalid") && normalized.includes("email"))
    return "Please enter a valid email address.";
  if (
    normalized.includes("failed to fetch") ||
    normalized.includes("network")
  )
    return "We couldn't reach the server. Check your connection and try again.";
  return "We couldn't create your account right now. Please try again in a moment.";
}

export default function SignupPage() {
  const router = useRouter();
  const supabase = createClient();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  // Auth-aware "Back home": the same one-shot session check the grievance
  // journey uses. Defaults to "/" so signed-out visitors never see a flicker.
  const [homeHref, setHomeHref] = useState("/");
  const [signedInNotice, setSignedInNotice] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getUser().then(({ data: { user } }) => {
      if (cancelled || !user) return;
      setHomeHref("/dashboard");
      setSignedInNotice(true);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const strength = useMemo(() => passwordStrength(password), [password]);

  function clearFieldError(field: keyof FieldErrors) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function validateAll(): FieldErrors {
    const errors: FieldErrors = {};

    const nameError = validateName(name);
    if (nameError) errors.name = nameError;

    const emailError = validateEmail(email);
    if (emailError) errors.email = emailError;

    const mobileError = validateMobile(mobile);
    if (mobileError) errors.mobile = mobileError;

    const passwordError = validatePassword(password);
    if (passwordError) errors.password = passwordError;

    const confirmError = validateConfirmPassword(password, confirmPassword);
    if (confirmError) errors.confirmPassword = confirmError;

    if (!agreedToTerms)
      errors.terms = "Please accept the Terms and Privacy Policy to continue.";

    return errors;
  }

  async function handleSignup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return; // Prevent duplicate submissions.

    setFormError("");
    const errors = validateAll();
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) return;

    setLoading(true);

    const { data, error: signupError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: name.trim(),
          phone: normalizeMobile(mobile),
        },
        emailRedirectTo: `${window.location.origin}/login`,
      },
    });

    if (signupError) {
      setFormError(friendlySignupError(signupError.message));
      setLoading(false);
      return;
    }

    // Supabase returns an existing user with an empty identities array when
    // someone signs up twice with email confirmation enabled.
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      setFormError(friendlySignupError("already registered"));
      setLoading(false);
      return;
    }

    if (data.session) {
      // Email confirmation is disabled for this project - the user is
      // already authenticated, exactly like a normal sign-in.
      router.replace("/dashboard");
      return;
    }

    // Email confirmation required: hand off to the existing verification page.
    router.push(`/verify-otp?email=${encodeURIComponent(email.trim())}`);
  }

  const inputClassName = (hasError: boolean) =>
    `w-full rounded-xl border bg-white py-3.5 pl-11 pr-11 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 ${
      hasError
        ? "border-red-400 focus:border-red-500 focus:ring-red-500/10"
        : "border-slate-300"
    }`;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#eef2f6] px-5 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_70px_-32px_rgba(15,23,42,0.3)] lg:grid-cols-[1.05fr_1fr]">
        {/* Brand / value panel - left column on desktop, top on mobile. */}
        <div className="border-b border-slate-100 bg-[#f6f7f4] p-8 sm:p-12 lg:border-b-0 lg:border-r">
          <a href={homeHref} className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-sm font-black text-white shadow-sm">
              C+
            </span>

            <span className="text-xl font-black tracking-tight text-slate-950">
              CPGRAMZ<span className="text-blue-600">+</span>
            </span>
          </a>

          <div className="mt-11">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
              Start with clarity
            </p>

            <h1 className="mt-3 text-4xl font-black tracking-tight text-slate-950">
              Create your citizen account.
            </h1>

            <p className="mt-4 max-w-md text-base leading-7 text-slate-600">
              One account to submit grievances, follow every update, and hear
              back from the right authority.
            </p>
          </div>

          <ul className="mt-9 space-y-4 text-sm leading-6 text-slate-600">
            <li className="flex items-start gap-3">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              Submit and track grievances in one dashboard.
            </li>

            <li className="flex items-start gap-3">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              Get notified when the responsible authority responds.
            </li>

            <li className="flex items-start gap-3">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              Your details stay private and are only used for your grievances.
            </li>
          </ul>
        </div>

        {/* Form column. */}
        <div className="p-8 sm:p-12">
          <a
            href={homeHref}
            className="text-sm font-bold text-slate-500 transition hover:text-slate-800"
          >
            &larr; Back home
          </a>

          {signedInNotice && (
            <div
              role="status"
              className="mt-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm font-semibold text-blue-800"
            >
              You&apos;re already signed in.{" "}
              <a href="/dashboard" className="underline">
                Go to your dashboard
              </a>{" "}
              or create a separate account after signing out.
            </div>
          )}

          <h2 className="mt-6 text-2xl font-black tracking-tight text-slate-950">
            Sign up
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            Fields marked with <span aria-hidden="true">*</span> are required.
          </p>

          {formError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSignup} noValidate className="mt-7 space-y-5">
            <div>
              <label
                htmlFor="signup-name"
                className="block text-sm font-bold text-slate-800"
              >
                Full name{" "}
                <span aria-hidden="true" className="text-red-500">*</span>
              </label>

              <span className="relative mt-2 block">
                <UserRound
                  className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />

                <input
                  id="signup-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    clearFieldError("name");
                  }}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={
                    fieldErrors.name ? "signup-name-error" : undefined
                  }
                  placeholder="Your full name"
                  className={inputClassName(Boolean(fieldErrors.name))}
                />
              </span>

              {fieldErrors.name && (
                <p
                  id="signup-name-error"
                  className="mt-2 text-sm font-semibold text-red-600"
                >
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="block text-sm font-bold text-slate-800"
              >
                Email address{" "}
                <span aria-hidden="true" className="text-red-500">*</span>
              </label>

              <span className="relative mt-2 block">
                <Mail
                  className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />

                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    clearFieldError("email");
                  }}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={
                    fieldErrors.email ? "signup-email-error" : undefined
                  }
                  placeholder="you@example.com"
                  className={inputClassName(Boolean(fieldErrors.email))}
                />
              </span>

              {fieldErrors.email && (
                <p
                  id="signup-email-error"
                  className="mt-2 text-sm font-semibold text-red-600"
                >
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-mobile"
                className="block text-sm font-bold text-slate-800"
              >
                Mobile number{" "}
                <span aria-hidden="true" className="text-red-500">*</span>
              </label>

              <span className="relative mt-2 block">
                <Phone
                  className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />

                <input
                  id="signup-mobile"
                  name="mobile"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={mobile}
                  onChange={(event) => {
                    setMobile(event.target.value);
                    clearFieldError("mobile");
                  }}
                  aria-invalid={Boolean(fieldErrors.mobile)}
                  aria-describedby={
                    fieldErrors.mobile
                      ? "signup-mobile-error"
                      : "signup-mobile-hint"
                  }
                  placeholder="98765 43210"
                  className={inputClassName(Boolean(fieldErrors.mobile))}
                />
              </span>

              {fieldErrors.mobile ? (
                <p
                  id="signup-mobile-error"
                  className="mt-2 text-sm font-semibold text-red-600"
                >
                  {fieldErrors.mobile}
                </p>
              ) : (
                <p
                  id="signup-mobile-hint"
                  className="mt-2 text-xs text-slate-500"
                >
                  Used only to contact you about your grievances.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="block text-sm font-bold text-slate-800"
              >
                Password{" "}
                <span aria-hidden="true" className="text-red-500">*</span>
              </label>

              <span className="relative mt-2 block">
                <LockKeyhole
                  className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />

                <input
                  id="signup-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    clearFieldError("password");
                  }}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password
                      ? "signup-password-error"
                      : "signup-password-strength"
                  }
                  placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                  className={inputClassName(Boolean(fieldErrors.password))}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  aria-pressed={showPassword}
                  className="absolute right-3 top-3 rounded-md p-1 text-slate-400 transition hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </span>

              <div
                id="signup-password-strength"
                className="mt-2"
                aria-live="polite"
              >
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
                  aria-hidden="true"
                >
                  <div
                    className={`h-full rounded-full transition-all ${strength.className}`}
                    style={{ width: `${strength.percent}%` }}
                  />
                </div>

                {strength.label && (
                  <p className="mt-1.5 text-xs font-semibold text-slate-500">
                    {strength.label}
                  </p>
                )}
              </div>

              {fieldErrors.password && (
                <p
                  id="signup-password-error"
                  className="mt-2 text-sm font-semibold text-red-600"
                >
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-confirm-password"
                className="block text-sm font-bold text-slate-800"
              >
                Confirm password{" "}
                <span aria-hidden="true" className="text-red-500">*</span>
              </label>

              <span className="relative mt-2 block">
                <LockKeyhole
                  className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />

                <input
                  id="signup-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    clearFieldError("confirmPassword");
                  }}
                  aria-invalid={Boolean(fieldErrors.confirmPassword)}
                  aria-describedby={
                    fieldErrors.confirmPassword
                      ? "signup-confirm-error"
                      : undefined
                  }
                  placeholder="Re-enter your password"
                  className={inputClassName(
                    Boolean(fieldErrors.confirmPassword),
                  )}
                />

                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((current) => !current)}
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirmed password"
                      : "Show confirmed password"
                  }
                  aria-pressed={showConfirmPassword}
                  className="absolute right-3 top-3 rounded-md p-1 text-slate-400 transition hover:text-slate-700"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </span>

              {fieldErrors.confirmPassword && (
                <p
                  id="signup-confirm-error"
                  className="mt-2 text-sm font-semibold text-red-600"
                >
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-terms"
                className="flex items-start gap-3 text-sm leading-6 text-slate-600"
              >
                <input
                  id="signup-terms"
                  name="terms"
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(event) => {
                    setAgreedToTerms(event.target.checked);
                    clearFieldError("terms");
                  }}
                  aria-invalid={Boolean(fieldErrors.terms)}
                  aria-describedby={
                    fieldErrors.terms ? "signup-terms-error" : undefined
                  }
                  className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 accent-blue-600"
                />

                <span>
                  I agree to the{" "}
                  <a
                    href="/privacy"
                    className="font-bold text-blue-700 hover:text-blue-800"
                  >
                    Terms of Use and Privacy Policy
                  </a>
                  .
                </span>
              </label>

              {fieldErrors.terms && (
                <p
                  id="signup-terms-error"
                  className="mt-2 text-sm font-semibold text-red-600"
                >
                  {fieldErrors.terms}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-slate-950/10 transition hover:-translate-y-0.5 hover:bg-blue-600 disabled:cursor-wait disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {loading ? "Creating account..." : "Create account"}

              {!loading && (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <p className="pt-2 text-center text-sm text-slate-600">
              Already have an account?{" "}
              <a
                href="/login"
                className="font-bold text-slate-950 transition hover:text-blue-700"
              >
                Sign in
              </a>
            </p>




          </form>
        </div>
      </div>
    </main>
  );
}

