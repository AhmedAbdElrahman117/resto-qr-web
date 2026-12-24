"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { useAuth, extractFirstName } from "@/providers/AuthProvider";
import {
  getAccountProvidersByEmail,
  loginCustomer,
  signInWithEmailPassword,
  signInWithGoogle
} from "@/lib/supabase/auth";
import { PasswordInput } from "@/components/auth/PasswordInput";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const router = useRouter();
  const { auth } = useI18n();
  const {
    setUser,
    loginAsGuest,
    saveOAuthOrigin,
    getAuthReturnRoute,
    clearAuthReturnRoute,
    setPendingGoogleProfile
  } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    document.title = `${auth.loginTitle || "Welcome back"} — RestoQR`;
  }, [auth.loginTitle]);

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setFeedback("");
    try {
      saveOAuthOrigin("login");
      await signInWithGoogle(`${window.location.origin}/`);
    } catch (err) {
      setGoogleLoading(false);
      setFeedback(err instanceof Error ? err.message : auth.errAuthUnexpected || "Google sign-in failed.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(trimmedEmail)) {
      setFeedback(auth.errInvalidEmail || "Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setFeedback(auth.errShortPassword || "Please enter your password (at least 6 characters).");
      return;
    }

    setSubmitting(true);
    setFeedback("");
    try {
      const { user: sbUser } = await signInWithEmailPassword({ email: trimmedEmail, password });
      if (!sbUser) {
        setFeedback(auth.errInvalidCredentials || "Invalid email or password.");
        return;
      }

      const customerRow = await loginCustomer().catch(() => null);
      if (!customerRow || !customerRow.phone?.trim()) {
        setPendingGoogleProfile({
          id: sbUser.id,
          email: sbUser.email || trimmedEmail,
          fullName: String(sbUser.user_metadata?.full_name || sbUser.user_metadata?.user_name || "")
        });
        router.replace("/complete-profile");
        return;
      }

      const fullName = (customerRow.user_name || "").trim() || extractFirstName("", customerRow.email);
      setUser({
        id: customerRow.id,
        fullName,
        firstName: extractFirstName(fullName, customerRow.email),
        email: customerRow.email,
        phone: customerRow.phone || "",
        provider: "email",
        isGuest: false
      });

      const dest = getAuthReturnRoute();
      clearAuthReturnRoute();
      router.replace(dest);
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      if (msg.includes("invalid login credentials")) {
        const providerInfo = await getAccountProvidersByEmail(trimmedEmail);
        if (providerInfo && providerInfo.providers.includes("google") && !providerInfo.hasPassword) {
          setFeedback(
            auth.errGoogleOnlyAccount ||
              "This email is registered with Google. Please tap Continue with Google."
          );
          return;
        }
        setFeedback(auth.errInvalidCredentials || "Invalid email or password.");
      } else {
        setFeedback(err instanceof Error ? err.message : auth.errAuthUnexpected || "Unable to log in.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page" id="login-page">
      <div className="auth-stack">
        <section className="auth-card" aria-labelledby="auth-login-title">
          <header className="auth-header">
            <h1 className="auth-title" id="auth-login-title">{auth.loginTitle || "Welcome back"}</h1>
            <p className="auth-subtitle">
              {auth.loginSubtitle || "Log in to save your favorite local spots and access your order list."}
            </p>
          </header>

          <button
            className="auth-secondary-btn"
            type="button"
            disabled={googleLoading || submitting}
            onClick={() => void handleGoogleLogin()}
          >
            <img src="/assets/figma/icon-google.svg" width={20} height={20} alt="" />
            <span>{auth.continueWithGoogle || "Continue with Google"}</span>
          </button>

          <div className="auth-divider" role="separator">
            <span>{auth.orSignInEmail || "or log in with email"}</span>
          </div>

          <form className="auth-form" noValidate onSubmit={(e) => void handleSubmit(e)}>
            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-login-email">{auth.emailLabel || "Email address"}</label>
              <input
                className="auth-input"
                id="auth-login-email"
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
              <div className="auth-label-row">
                <label className="auth-label" htmlFor="auth-login-password">
                  {auth.passwordLabel || "Password"}
                </label>
                <Link className="auth-forgot-link" href="/forgot-password">
                  {auth.forgotPasswordLink || "Forgot password?"}
                </Link>
              </div>
              <PasswordInput
                id="auth-login-password"
                name="password"
                value={password}
                onChange={setPassword}
                placeholder={auth.passwordPlaceholder || "Enter your password"}
                autoComplete="current-password"
              />
            </div>

            {feedback && (
              <p className="auth-feedback is-error" role="status" aria-live="polite">
                {feedback}
              </p>
            )}

            <button className="auth-primary-btn" type="submit" disabled={submitting || googleLoading}>
              {submitting && <span className="auth-btn-spinner" aria-hidden="true" />}
              <span className="material-symbols-outlined auth-btn-icon auth-login-btn-icon" aria-hidden="true">
                login
              </span>
              <span>{submitting ? auth.signingInBtn || "Logging in…" : auth.signInBtn || "Login"}</span>
            </button>
          </form>

          <button
            className="auth-secondary-btn"
            type="button"
            disabled={submitting || googleLoading}
            onClick={() => {
              loginAsGuest();
              const dest = getAuthReturnRoute();
              clearAuthReturnRoute();
              router.replace(dest);
            }}
          >
            <span className="material-symbols-outlined auth-btn-icon" aria-hidden="true">person</span>
            <span>{auth.loginAsGuest || "Login as Guest"}</span>
          </button>

          <p className="auth-footer-text">
            <span>{auth.noAccountPrompt || "Don't have an account?"}</span>{" "}
            <Link className="auth-link" href="/signup">
              {auth.signUpLink || "Sign up"}
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
