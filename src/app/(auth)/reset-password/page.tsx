"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { useAuth } from "@/providers/AuthProvider";
import { changePassword } from "@/lib/supabase/auth";
import { PasswordInput } from "@/components/auth/PasswordInput";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { auth } = useI18n();
  const {
    resetEmail,
    setResetEmail,
    resetVerified,
    setResetVerified,
    resetOrigin
  } = useAuth();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    document.title = `${auth.resetTitle || "Set a new password"} — RestoQR`;
  }, [auth.resetTitle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setFeedback(auth.errShortNewPassword || "New Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback(auth.errPasswordMismatch || "Passwords do not match.");
      return;
    }
    if (!resetEmail || !resetVerified) {
      setFeedback(auth.errInvalidEmail || "Please verify your email first.");
      router.replace(resetOrigin === "profile" ? "/profile" : "/forgot-password");
      return;
    }

    setSubmitting(true);
    setFeedback("");
    try {
      await changePassword(resetEmail, newPassword);
      setResetEmail("");
      setResetVerified(false);
      router.replace("/password-changed");
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : auth.errAuthUnexpected || "Could not update password.");
    } finally {
      setSubmitting(false);
    }
  };

  const isProfileOrigin = resetOrigin === "profile";

  return (
    <main className="auth-page" id="reset-password-page">
      <div className="auth-stack">
        <section className="auth-card auth-card-centered" aria-labelledby="auth-reset-title">
          <Link className="auth-back-link" href={isProfileOrigin ? "/profile" : "/login"}>
            <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
            <span>{isProfileOrigin ? auth.backToProfile || "Back to Profile" : auth.backToSignIn || "Back to Login"}</span>
          </Link>

          <header className="auth-header auth-header-with-icon">
            <div className="auth-icon-badge" aria-hidden="true">
              <span className="material-symbols-outlined">password</span>
            </div>
            <div className="auth-header-copy">
              <h1 className="auth-title" id="auth-reset-title">{auth.resetTitle || "Set a new password"}</h1>
              <p className="auth-subtitle">
                {auth.resetSubtitle || "Choose a new password and confirm it below to update your account."}
              </p>
            </div>
          </header>

          <form className="auth-form" noValidate onSubmit={(e) => void handleSubmit(e)}>
            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-reset-password">
                {auth.newPasswordLabel || "New password"}
              </label>
              <PasswordInput
                id="auth-reset-password"
                name="newPassword"
                value={newPassword}
                onChange={setNewPassword}
                placeholder={auth.newPasswordPlaceholder || "Enter new password"}
                autoComplete="new-password"
                minLength={8}
              />
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-reset-confirm">
                {auth.confirmNewPasswordLabel || "Confirm new password"}
              </label>
              <PasswordInput
                id="auth-reset-confirm"
                name="confirmNewPassword"
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder={auth.confirmNewPasswordPlaceholder || "Re-enter new password"}
                autoComplete="new-password"
                minLength={8}
              />
            </div>

            {feedback && (
              <p className="auth-feedback is-error" role="status" aria-live="polite">
                {feedback}
              </p>
            )}

            <button className="auth-primary-btn" type="submit" disabled={submitting}>
              {submitting && <span className="auth-btn-spinner" aria-hidden="true" />}
              <span>
                {submitting ? auth.savingBtn || "Saving…" : auth.changePasswordBtn || "Change Password"}
              </span>
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
