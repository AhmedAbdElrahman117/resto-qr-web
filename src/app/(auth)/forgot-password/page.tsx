"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { useAuth } from "@/providers/AuthProvider";
import { checkEmailExists, sendOtpEmail } from "@/lib/supabase/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { auth } = useI18n();
  const { setResetEmail, setResetVerified, setResetOrigin, setVerifyMode } = useAuth();

  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    document.title = `${auth.forgotTitle || "Forgot your password?"} — RestoQR`;
  }, [auth.forgotTitle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setFeedback(auth.errInvalidEmail || "Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    setFeedback("");
    try {
      const exists = await checkEmailExists(cleanEmail);
      if (!exists) {
        setFeedback(auth.errEmailNotFound || "No account found with that email address.");
        return;
      }

      await sendOtpEmail(cleanEmail);
      setResetEmail(cleanEmail);
      setResetVerified(false);
      setResetOrigin("forgot");
      setVerifyMode("forgot");
      router.push("/verify-code");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : auth.errOtpSendFailed || "Couldn't send the verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page" id="forgot-password-page">
      <div className="auth-stack">
        <section className="auth-card auth-card-centered" aria-labelledby="auth-forgot-title">
          <Link className="auth-back-link" href="/login">
            <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
            <span>{auth.backToSignIn || "Back to Login"}</span>
          </Link>

          <header className="auth-header auth-header-with-icon">
            <div className="auth-icon-badge" aria-hidden="true">
              <span className="material-symbols-outlined">lock_reset</span>
            </div>
            <div className="auth-header-copy">
              <h1 className="auth-title" id="auth-forgot-title">
                {auth.forgotTitle || "Forgot your password?"}
              </h1>
              <p className="auth-subtitle">
                {auth.forgotSubtitle ||
                  "Enter the email address linked to your account and we'll send you a verification code."}
              </p>
            </div>
          </header>

          <form className="auth-form" noValidate onSubmit={(e) => void handleSubmit(e)}>
            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-forgot-email">{auth.emailLabel || "Email address"}</label>
              <input
                className="auth-input"
                id="auth-forgot-email"
                name="email"
                type="email"
                dir="auto"
                autoComplete="email"
                placeholder={auth.emailPlaceholder || "you@example.com"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {feedback && (
              <p className="auth-feedback is-error" role="status" aria-live="polite">
                {feedback}
              </p>
            )}

            <button className="auth-primary-btn" type="submit" disabled={submitting}>
              {submitting && <span className="auth-btn-spinner" aria-hidden="true" />}
              <span className="material-symbols-outlined auth-btn-icon" aria-hidden="true">mail</span>
              <span>
                {submitting ? auth.sendingCodeBtn || "Sending code…" : auth.sendCodeBtn || "Send Verification Code"}
              </span>
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
