"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { useAuth, extractFirstName } from "@/providers/AuthProvider";
import { signInCustomer } from "@/lib/supabase/auth";

const PHONE_RE = /^[+]?[0-9 ().-]{6,20}$/;

export default function CompleteProfilePage() {
  const router = useRouter();
  const { auth } = useI18n();
  const {
    pendingGoogleProfile,
    setPendingGoogleProfile,
    setUser,
    logout,
    getAuthReturnRoute,
    clearAuthReturnRoute
  } = useAuth();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    document.title = `${auth.completeProfileTitle || "Complete your profile"} — RestoQR`;
  }, [auth.completeProfileTitle]);

  useEffect(() => {
    if (pendingGoogleProfile) {
      setFullName(pendingGoogleProfile.fullName || "");
    }
  }, [pendingGoogleProfile]);

  const handleCancel = async () => {
    await logout();
    router.replace("/login");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingGoogleProfile) {
      router.replace("/login");
      return;
    }
    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    if (cleanName.length < 2) {
      setFeedback(auth.errShortUsername || "Please enter your name (at least 2 characters).");
      return;
    }
    if (!PHONE_RE.test(cleanPhone)) {
      setFeedback(auth.errInvalidPhone || "Please enter a valid phone number.");
      return;
    }

    setSubmitting(true);
    setFeedback("");
    try {
      const row = await signInCustomer({
        id: pendingGoogleProfile.id,
        userName: cleanName,
        email: pendingGoogleProfile.email,
        phone: cleanPhone
      });
      const finalName = row?.user_name?.trim() || cleanName;
      const finalPhone = row?.phone?.trim() || cleanPhone;
      setPendingGoogleProfile(null);
      setUser({
        id: pendingGoogleProfile.id,
        fullName: finalName,
        firstName: extractFirstName(finalName, pendingGoogleProfile.email),
        email: pendingGoogleProfile.email,
        phone: finalPhone,
        provider: "google",
        isGuest: false
      });
      const dest = getAuthReturnRoute();
      clearAuthReturnRoute();
      router.replace(dest);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : auth.errAuthUnexpected || "Could not complete setup.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page" id="complete-profile-page">
      <div className="auth-stack">
        <section className="auth-card auth-card-centered" aria-labelledby="auth-complete-title">
          <button
            className="auth-back-link auth-back-btn"
            type="button"
            disabled={submitting}
            onClick={() => void handleCancel()}
          >
            <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
            <span>{auth.completeProfileCancel || "Cancel & Sign Out"}</span>
          </button>

          <header className="auth-header auth-header-with-icon">
            <div className="auth-icon-badge" aria-hidden="true">
              <span className="material-symbols-outlined">person_add</span>
            </div>
            <div className="auth-header-copy">
              <h1 className="auth-title" id="auth-complete-title">
                {auth.completeProfileTitle || "Complete your profile"}
              </h1>
              <p className="auth-subtitle">
                {auth.completeProfileSubtitle ||
                  "Add your phone number to finish setting up your RestoQR account."}
              </p>
            </div>
          </header>

          <form className="auth-form" noValidate onSubmit={(e) => void handleSubmit(e)}>
            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-complete-email">{auth.emailLabel || "Email address"}</label>
              <input
                className="auth-input"
                id="auth-complete-email"
                name="email"
                type="email"
                dir="auto"
                value={pendingGoogleProfile?.email || ""}
                readOnly
                aria-readonly="true"
              />
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-complete-name">{auth.fullNameLabel || "Full name"}</label>
              <input
                className="auth-input"
                id="auth-complete-name"
                name="fullName"
                type="text"
                dir="auto"
                autoComplete="name"
                placeholder={auth.fullNamePlaceholder || "Your name"}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="auth-complete-phone">{auth.phoneLabel || "Phone number"}</label>
              <input
                className="auth-input"
                id="auth-complete-phone"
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

            {feedback && (
              <p className="auth-feedback is-error" role="status" aria-live="polite">
                {feedback}
              </p>
            )}

            <button className="auth-primary-btn" type="submit" disabled={submitting}>
              {submitting && <span className="auth-btn-spinner" aria-hidden="true" />}
              <span>
                {submitting ? auth.savingBtn || "Saving…" : auth.completeProfileBtn || "Complete Setup"}
              </span>
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
