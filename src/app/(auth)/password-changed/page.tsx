"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useI18n } from "@/providers/I18nProvider";
import { useAuth } from "@/providers/AuthProvider";

export default function PasswordChangedPage() {
  const { auth } = useI18n();
  const { resetOrigin } = useAuth();

  useEffect(() => {
    document.title = `${auth.changedTitle || "Password changed"} — RestoQR`;
  }, [auth.changedTitle]);

  const isProfile = resetOrigin === "profile";

  return (
    <main className="auth-page" id="password-changed-page">
      <div className="auth-stack">
        <section className="auth-card auth-card-centered" aria-labelledby="auth-changed-title">
          <header className="auth-header auth-header-with-icon">
            <div className="auth-icon-badge auth-icon-badge-success" aria-hidden="true">
              <span className="material-symbols-outlined">check_circle</span>
            </div>
            <div className="auth-header-copy">
              <h1 className="auth-title" id="auth-changed-title">{auth.changedTitle || "Password changed"}</h1>
              <p className="auth-subtitle">
                {auth.changedSubtitle ||
                  "Your password has been updated. You can now sign in with your new password or head back to browse menus."}
              </p>
            </div>
          </header>

          <div className="auth-actions-stack">
            <Link className="auth-primary-btn" href={isProfile ? "/profile" : "/login"}>
              {isProfile ? auth.backToProfile || "Back to Profile" : auth.backToLoginBtn || "Back to Login"}
            </Link>
            <Link className="auth-secondary-btn" href="/">
              {auth.backToHomeBtn || "Back to Home"}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
