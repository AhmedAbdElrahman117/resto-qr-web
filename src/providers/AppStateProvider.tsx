"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

interface AppStateContextValue {
  loadingMessage: string | null;
  errorState: { title: string; message: string } | null;
  isMaintenance: boolean;
  showLoading: (message?: string) => void;
  hideLoading: () => void;
  showError: (title: string, message: string) => void;
  clearError: () => void;
  setMaintenanceMode: (enabled: boolean) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [loadingMessage, setLoadingMessage] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{ title: string; message: string } | null>(null);
  const [isMaintenance, setIsMaintenance] = useState(false);

  const showLoading = useCallback((message = "Loading RestoQR…") => {
    setErrorState(null);
    setIsMaintenance(false);
    setLoadingMessage(message);
  }, []);

  const hideLoading = useCallback(() => {
    setLoadingMessage(null);
  }, []);

  const showError = useCallback((title: string, message: string) => {
    setLoadingMessage(null);
    setIsMaintenance(false);
    setErrorState({ title, message });
  }, []);

  const clearError = useCallback(() => {
    setErrorState(null);
  }, []);

  const setMaintenanceMode = useCallback((enabled: boolean) => {
    setIsMaintenance(enabled);
    if (enabled) {
      setLoadingMessage(null);
      setErrorState(null);
    }
  }, []);

  const value = useMemo<AppStateContextValue>(
    () => ({
      loadingMessage,
      errorState,
      isMaintenance,
      showLoading,
      hideLoading,
      showError,
      clearError,
      setMaintenanceMode
    }),
    [loadingMessage, errorState, isMaintenance, showLoading, hideLoading, showError, clearError, setMaintenanceMode]
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used within an AppStateProvider");
  }
  return ctx;
}
