"use client";

import React, { useEffect } from "react";
import { reportError } from "@/lib/error-reporter";
import { useI18n } from "@/providers/I18nProvider";

export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { ui } = useI18n();

  useEffect(() => {
    reportError(error, { feature: "next-error-boundary", digest: error.digest });
  }, [error]);

  return (
    <main className="global-state-screen" role="alert">
      <div className="global-state-content">
        <img className="global-state-image" src="/assets/server-down.webp" alt="" />
        <h1 className="global-state-title">{ui.errorDefaultTitle}</h1>
        <p className="global-state-message">{ui.errorDefaultMessage}</p>
        <button className="global-state-action" type="button" onClick={reset}>
          {ui.retryLabel}
        </button>
      </div>
    </main>
  );
}
