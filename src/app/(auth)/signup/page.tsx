"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { useAuth } from "@/providers/AuthProvider";
import { checkEmailExists, sendOtpEmail, signInWithGoogle } from "@/lib/supabase/auth";
import { PasswordInput } from "@/components/auth/PasswordInput";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+]?[0-9 ().-]{6,20}$/;

export default function SignUpPage() {
  const router = useRouter();
  const { auth } = useI18n();
  const { saveOAuthOrigin, setPendingSignupData, setVerifyMode } = useAuth();

  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    document.title = `${auth.signupTitle || "Create your account"} — RestoQR`;
  }, [auth.signupTitle]);

  const handleGoogleSignUp = async () => {
    setGoogleLoading(true);
    setFeedback("");
    try {
      saveOAuthOrigin("signup");
      await signInWithGoogle(`${window.location.origin}/`);
    } catch (err) {
      setGoogleLoading(false);
      setFeedback(err instanceof Error ? err.message : auth.errAuthUnexpected || "Google sign-up failed.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = username.trim();
    const cleanPhone = phone.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setFeedback(auth.errShortUsername || "Please enter a username (at least 2 characters).");
      return;
    }
    if (!PHONE_RE.test(cleanPhone)) {
      setFeedback(auth.errInvalidPhone || "Please enter a valid phone number.");
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setFeedback(auth.errInvalidEmail || "Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setFeedback(auth.errPasswordMin || "Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setFeedback(auth.errPasswordMismatch || "Passwords do not match.");
      return;
    }

    setSubmitting(true);
    setFeedback("");
    try {
      const exists = await checkEmailExists(cleanEmail);
      if (exists) {
        setFeedback(
          auth.errEmailAlreadyExists || "An account with this email already exists. Please log in instead."
        );
        return;
      }

      await sendOtpEmail(cleanEmail);
      setPendingSignupData({
        username: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        password
      });
      setVerifyMode("signup");
      router.push("/verify-code");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : auth.errOtpSendFailed || "Couldn't send the verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page" id="signup-page">
      <div className="auth-stack">
        <section className="auth-card" aria-labelledby="auth-signup-title">
          <header className="auth-header">
            <h1 className="auth-title" id="auth-signup-title">
              {auth.signupTitle || "Create your account"}
            </h1>
            <p className="auth-subtitle">
              {auth.signupSubtitle || "Join RestoQR to save favorite restaurants and keep your order list handy."}
            </p>
          </header>

          <button
            className="auth-secondary-btn"
            type="button"
            disabled={googleLoading || submitting}
            onClick={() => void handleGoogleSignUp()}
          >
            <img src="/assets/figma/icon-google.svg" width={20} height={20} alt="" />
            <span>{auth.signUpWithGoogle || "Sign up with Google"}</span>
          </button>

          <div className="auth-divider" role="separator">
            <span>{auth.orSignUpEmail || "or sign up with email"}</span>
          </div>

          <form className="auth-form" noValidate onSubmit={(e) => void handleSubmit(e)}>
            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-signup-username">{auth.usernameLabel || "Username"}</label>
              <input
                className="auth-input"
                id="auth-signup-username"
                name="username"
                type="text"
                dir="auto"
                autoComplete="username"
                placeholder={auth.usernamePlaceholder || "nadia_k"}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-signup-phone">{auth.phoneLabel || "Phone number"}</label>
              <input
                className="auth-input"
                id="auth-signup-phone"
                name="phone"
                type="tel"
                dir="auto"
                autoComplete="tel"
                placeholder={auth.phonePlaceholder || "+1 (555) 234-5678"}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-signup-email">{auth.emailLabel || "Email address"}</label>
              <input
                className="auth-input"
                id="auth-signup-email"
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

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-signup-password">{auth.passwordLabel || "Password"}</label>
              <PasswordInput
                id="auth-signup-password"
                name="password"
                value={password}
                onChange={setPassword}
                placeholder={auth.createPasswordPlaceholder || "Create a password"}
                autoComplete="new-password"
                minLength={8}
              />
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-signup-confirm">
                {auth.confirmPasswordLabel || "Confirm password"}
              </label>
              <PasswordInput
                id="auth-signup-confirm"
                name="confirmPassword"
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder={auth.confirmPasswordPlaceholder || "Re-enter your password"}
                autoComplete="new-password"
                minLength={8}
              />
            </div>

            {feedback && (
              <p className="auth-feedback is-error" role="status" aria-live="polite">
                {feedback}
              </p>
            )}

            <button className="auth-primary-btn" type="submit" disabled={submitting || googleLoading}>
              {submitting && <span className="auth-btn-spinner" aria-hidden="true" />}
              <span>
                {submitting ? auth.sendingCodeBtn || "Sending code…" : auth.createAccountBtn || "Create Account"}
              </span>
            </button>
          </form>

          <p className="auth-footer-text">
            <span>{auth.hasAccountPrompt || "Already have an account?"}</span>{" "}
            <Link className="auth-link" href="/login">
              {auth.signInLink || "Login"}
            </Link>
          </p>
        </section>

        <aside className="auth-owner-callout" aria-labelledby="auth-owner-title">
          <div className="auth-owner-header">
            <div className="auth-owner-icon" aria-hidden="true">
              <span className="material-symbols-outlined">storefront</span>
            </div>
            <div className="auth-owner-copy">
              <h2 className="auth-owner-title" id="auth-owner-title">
                {auth.ownerTitle || "Are you a restaurant owner?"}
              </h2>
              <p className="auth-owner-description">
                {auth.ownerDescription ||
                  "Manage your menu, dishes, and opening hours directly from the RestoQR Partner app on Android."}
              </p>
            </div>
          </div>
          <a
            className="auth-play-btn"
            href="https://play.google.com/store"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img className="auth-play-icon" src="/assets/figma/icon-google-play.svg" width={16} height={16} alt="" />
            <span>{auth.googlePlayBtn || "Get it on Google Play"}</span>
            <span className="material-symbols-outlined auth-play-external" aria-hidden="true">open_in_new</span>
          </a>
        </aside>
      </div>
    </main>
  );
}
