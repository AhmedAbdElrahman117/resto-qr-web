"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useI18n } from "@/providers/I18nProvider";

export default function AccountCreatedPage() {
  const { auth } = useI18n();

  useEffect(() => {
    document.title = `${auth.accountCreatedTitle || "Account created"} — RestoQR`;
  }, [auth.accountCreatedTitle]);

  return (
    <main className="auth-page" id="account-created-page">
      <div className="auth-stack">
        <section className="auth-card auth-card-centered" aria-labelledby="auth-account-created-title">
          <header className="auth-header auth-header-with-icon">
            <div className="auth-icon-badge auth-icon-badge-success" aria-hidden="true">
              <span className="material-symbols-outlined">check_circle</span>
            </div>
            <div className="auth-header-copy">
              <h1 className="auth-title" id="auth-account-created-title">
                {auth.accountCreatedTitle || "Account created"}
              </h1>
              <p className="auth-subtitle">
                {auth.accountCreatedSubtitle ||
                  "Your account has been created successfully and you're now logged in. Head back home to explore local menus."}
              </p>
            </div>
          </header>

          <div className="auth-actions-stack">
            <Link className="auth-primary-btn" href="/">
              {auth.backToHomeBtn || "Back to Home"}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
