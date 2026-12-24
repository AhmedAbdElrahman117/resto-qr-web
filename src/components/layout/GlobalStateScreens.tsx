"use client";

import { useEffect, useRef } from "react";
import { useAppState } from "@/providers/AppStateProvider";
import { useI18n } from "@/providers/I18nProvider";
import { animateStateContent } from "@/lib/animations";
import { LottieLoader } from "@/components/layout/LottieLoader";

export function GlobalStateScreens() {
  const { loadingMessage, errorState, isMaintenance } = useAppState();
  const { ui } = useI18n();
  const loadingRef = useRef<HTMLElement | null>(null);
  const errorRef = useRef<HTMLElement | null>(null);
  const maintenanceRef = useRef<HTMLElement | null>(null);

  const isAnyActive = Boolean(loadingMessage || errorState || isMaintenance);

  useEffect(() => {
    document.body.classList.toggle("app-state-active", isAnyActive);
    return () => {
      document.body.classList.remove("app-state-active");
    };
  }, [isAnyActive]);

  useEffect(() => {
    if (loadingMessage) animateStateContent(loadingRef.current);
  }, [loadingMessage]);

  useEffect(() => {
    if (errorState) animateStateContent(errorRef.current);
  }, [errorState]);

  useEffect(() => {
    if (isMaintenance) animateStateContent(maintenanceRef.current);
  }, [isMaintenance]);

  return (
    <>
      <main
        ref={loadingRef}
        className="global-state-screen loading-screen"
        id="loading-screen"
        role="status"
        aria-live="polite"
        hidden={!loadingMessage}
      >
        <div className="global-state-content">
          <LottieLoader visible={Boolean(loadingMessage)} />
          <p className="loading-message" id="loading-message">
            {loadingMessage || ui.loadingMessage}
          </p>
        </div>
      </main>

      <main
        ref={errorRef}
        className="global-state-screen"
        id="error-screen"
        role="alert"
        aria-labelledby="error-screen-title"
        aria-describedby="error-screen-message"
        hidden={!errorState}
      >
        <div className="global-state-content">
          <img className="global-state-image" src="/assets/server-down.webp" alt="" />
          <h1 className="global-state-title" id="error-screen-title">
            {errorState?.title || ui.errorDefaultTitle}
          </h1>
          <p className="global-state-message" id="error-screen-message">
            {errorState?.message || ui.errorDefaultMessage}
          </p>
          <button
            className="global-state-action"
            id="error-screen-retry"
            type="button"
            onClick={() => window.location.reload()}
          >
            {ui.retryLabel}
          </button>
        </div>
      </main>

      <main
        ref={maintenanceRef}
        className="global-state-screen"
        id="maintenance-screen"
        role="status"
        aria-labelledby="maintenance-screen-title"
        aria-describedby="maintenance-screen-message"
        hidden={!isMaintenance}
      >
        <div className="global-state-content">
          <img className="global-state-image" src="/assets/maintenance.webp" alt="" />
          <h1 className="global-state-title" id="maintenance-screen-title">
            {ui.maintenanceTitle}
          </h1>
          <p className="global-state-message" id="maintenance-screen-message">
            {ui.maintenanceMessage}
          </p>
        </div>
      </main>
    </>
  );
}
