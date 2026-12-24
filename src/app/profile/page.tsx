"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { useAuth, extractFirstName } from "@/providers/AuthProvider";
import { sendOtpEmail, signInCustomer } from "@/lib/supabase/auth";
import { getUserInitials } from "@/lib/formatters";

const PHONE_RE = /^[+]?[0-9 ().-]{6,20}$/;

export default function ProfilePage() {
  const router = useRouter();
  const { auth } = useI18n();
  const {
    user,
    setUser,
    setVerifyMode,
    setResetEmail,
    setResetVerified,
    setResetOrigin,
    setDeleteAccountDialogOpen
  } = useAuth();

  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "error" | "success" } | null>(null);

  useEffect(() => {
    document.title = `${auth.profileTitle || "Account Info"} — RestoQR`;
  }, [auth.profileTitle]);

  useEffect(() => {
    if (user && !user.isGuest) {
      setUsername(user.fullName || "");
      setPhone(user.phone || "");
    }
  }, [user]);

  if (!user || user.isGuest) {
    return null;
  }

  const isDirty =
    username.trim() !== (user.fullName || "").trim() ||
    phone.trim() !== (user.phone || "").trim();

  const isGoogle = user.provider === "google";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextName = username.trim();
    const nextPhone = phone.trim();
    if (nextName.length < 2) {
      setFeedback({ text: auth.errShortUsername || "Please enter a username (at least 2 characters).", type: "error" });
      return;
    }
    if (!PHONE_RE.test(nextPhone)) {
      setFeedback({ text: auth.errInvalidPhone || "Please enter a valid phone number.", type: "error" });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const updated = await signInCustomer({
        id: user.id,
        userName: nextName,
        email: user.email,
        phone: nextPhone
      });
      const finalName = updated?.user_name?.trim() || nextName;
      const finalPhone = updated?.phone?.trim() || nextPhone;
      setUser({
        ...user,
        fullName: finalName,
        firstName: extractFirstName(finalName, user.email),
        phone: finalPhone
      });
      setFeedback({ text: auth.profileSaveSuccess || "Profile updated successfully.", type: "success" });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : auth.errAuthUnexpected || "Could not save profile.",
        type: "error"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (sendingOtp || !user.email) return;
    setSendingOtp(true);
    setFeedback(null);
    try {
      await sendOtpEmail(user.email);
      setResetEmail(user.email.trim().toLowerCase());
      setResetVerified(false);
      setResetOrigin("profile");
      setVerifyMode("profile");
      router.push("/verify-code");
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : auth.errOtpSendFailed || "Couldn't send the verification code.",
        type: "error"
      });
    } finally {
      setSendingOtp(false);
    }
  };

  return (
    <main className="profile-page" id="profile-page">
      <div className="profile-main">
        <header className="profile-header">
          <h1 className="profile-title" id="profile-title">
            {auth.profileTitle || "Account Info"}
          </h1>
          <p className="profile-subtitle" id="profile-subtitle">
            {auth.profileSubtitle ||
              "View your account details, check your sign-in method, and update your username or phone number."}
          </p>
        </header>

        <section className="profile-layout" aria-labelledby="profile-title">
          <div className="profile-sidebar">
            <article className="profile-card profile-identity-card">
              <div className="profile-avatar" aria-hidden="true">
                {getUserInitials(user.fullName || user.email)}
              </div>
              <div className="profile-identity-copy">
                <h2 className="profile-identity-name" dir="auto">{user.fullName}</h2>
                <p className="profile-identity-email" dir="auto">{user.email}</p>
              </div>
            </article>

            <article className="profile-card profile-signin-card" aria-labelledby="profile-signin-title">
              <h2 className="profile-card-heading" id="profile-signin-title">
                {auth.profileSignInMethodTitle || "Login Method"}
              </h2>
              <div className="profile-signin-box">
                <div className="profile-signin-row">
                  <div className="profile-signin-icon-wrap" aria-hidden="true">
                    {isGoogle ? (
                      <img src="/assets/figma/icon-google.svg" width={18} height={18} alt="" />
                    ) : (
                      <span className="material-symbols-outlined">mail</span>
                    )}
                  </div>
                  <div className="profile-signin-meta">
                    <p className="profile-signin-provider">
                      {isGoogle
                        ? auth.profileProviderGoogle || "Google Account"
                        : auth.profileProviderEmail || "Email & Password"}
                    </p>
                    <p className="profile-signin-status">
                      {auth.profileCurrentlySignedIn || "Currently logged in"}
                    </p>
                  </div>
                </div>
                <p className="profile-signin-desc">
                  {isGoogle
                    ? auth.profileProviderGoogleDesc || "You logged in using your Google account."
                    : auth.profileProviderEmailDesc || "You logged in using your email address and password."}
                </p>
                {!isGoogle && (
                  <button
                    className="profile-change-password-link"
                    type="button"
                    disabled={sendingOtp}
                    onClick={() => void handleChangePassword()}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">key</span>
                    <span>
                      {sendingOtp
                        ? auth.sendingCodeBtn || "Sending code…"
                        : auth.profileChangePasswordLink || "Change password"}
                    </span>
                  </button>
                )}
              </div>
            </article>
          </div>

          <div className="profile-content-col">
            <section className="profile-card profile-form-card" aria-labelledby="profile-personal-title">
              <div className="profile-form-header">
                <h2 className="profile-form-title" id="profile-personal-title">
                  {auth.profilePersonalTitle || "Personal Information"}
                </h2>
                <p className="profile-form-subtitle">
                  {auth.profilePersonalSubtitle ||
                    "You can update your username and phone number below. Your email address is fixed for your account."}
                </p>
              </div>

              <form className="profile-form" noValidate onSubmit={(e) => void handleSave(e)}>
                <div className="profile-field">
                  <div className="profile-label-row">
                    <label className="profile-label" htmlFor="profile-email-input">
                      {auth.emailLabel || "Email Address"}
                    </label>
                    <span className="profile-locked-badge">
                      <span className="material-symbols-outlined" aria-hidden="true">lock</span>
                      <span>{auth.profileLockedBadge || "Locked"}</span>
                    </span>
                  </div>
                  <div className="profile-input-wrap is-locked">
                    <span className="material-symbols-outlined profile-input-icon" aria-hidden="true">mail</span>
                    <input
                      className="profile-input profile-input-locked"
                      id="profile-email-input"
                      type="email"
                      dir="auto"
                      value={user.email}
                      readOnly
                      disabled
                    />
                  </div>
                  <p className="profile-field-hint">
                    {auth.profileEmailHint || "Your email address is tied to your login and cannot be changed."}
                  </p>
                </div>

                <div className="profile-editable-grid">
                  <div className="profile-field">
                    <label className="profile-label" htmlFor="profile-username-input">
                      {auth.usernameLabel || "Username"}
                    </label>
                    <div className="profile-input-wrap">
                      <span className="material-symbols-outlined profile-input-icon is-brand" aria-hidden="true">
                        person
                      </span>
                      <input
                        className="profile-input"
                        id="profile-username-input"
                        name="username"
                        type="text"
                        dir="auto"
                        autoComplete="name"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={auth.usernamePlaceholder || "Your name"}
                        required
                      />
                    </div>
                  </div>

                  <div className="profile-field">
                    <label className="profile-label" htmlFor="profile-phone-input">
                      {auth.phoneLabel || "Phone Number"}
                    </label>
                    <div className="profile-input-wrap">
                      <span className="material-symbols-outlined profile-input-icon is-brand" aria-hidden="true">
                        call
                      </span>
                      <input
                        className="profile-input profile-input-mono"
                        id="profile-phone-input"
                        name="phone"
                        type="tel"
                        dir="ltr"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={auth.phonePlaceholder || "+1 (555) 123-4567"}
                        required
                      />
                    </div>
                  </div>
                </div>

                {feedback && (
                  <p
                    className={`auth-feedback ${feedback.type === "error" ? "is-error" : "is-success"}`}
                    role="status"
                    aria-live="polite"
                  >
                    {feedback.text}
                  </p>
                )}

                <div className="profile-form-actions">
                  <button
                    className="profile-reset-btn"
                    type="button"
                    disabled={!isDirty || saving}
                    onClick={() => {
                      setUsername(user.fullName || "");
                      setPhone(user.phone || "");
                      setFeedback(null);
                    }}
                  >
                    {auth.profileResetBtn || "Reset"}
                  </button>
                  <button className="profile-save-btn" type="submit" disabled={!isDirty || saving}>
                    {saving && <span className="auth-btn-spinner" aria-hidden="true" />}
                    <span className="material-symbols-outlined profile-save-icon" aria-hidden="true">save</span>
                    <span>{saving ? auth.savingBtn || "Saving…" : auth.profileSaveBtn || "Save Changes"}</span>
                  </button>
                </div>
              </form>
            </section>

            <section className="profile-card profile-danger-card" aria-labelledby="profile-delete-title">
              <div className="profile-danger-copy">
                <h2 className="profile-danger-title" id="profile-delete-title">
                  {auth.profileDeleteTitle || "Delete Account"}
                </h2>
                <p className="profile-danger-desc">
                  {auth.profileDeleteDesc ||
                    "Permanently delete your RestoQR account, saved favorites, and profile data. This action cannot be undone."}
                </p>
              </div>
              <button
                className="profile-delete-btn"
                type="button"
                onClick={() => setDeleteAccountDialogOpen(true)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">delete_forever</span>
                <span>{auth.profileDeleteBtn || "Delete Account"}</span>
              </button>
            </section>
          </div>
        </section>
      </div>
    </main>
  );
}
