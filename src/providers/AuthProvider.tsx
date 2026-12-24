"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { STORAGE_KEYS } from "@/lib/constants/storage-keys";
import { getSupabaseBrowserClient, setActiveAccessToken } from "@/lib/supabase/client";
import { getSupabaseSession, loginCustomer, signOutSupabase } from "@/lib/supabase/auth";
import type {
  AccountLoginDialogRequest,
  AuthUser,
  PendingReviewDraft,
  PendingSignupData,
  VerifyFlowMode
} from "@/types/auth";

export interface PendingGoogleProfile {
  id: string;
  email: string;
  fullName: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  pendingGoogleProfile: PendingGoogleProfile | null;
  setPendingGoogleProfile: (p: PendingGoogleProfile | null) => void;
  setUser: (user: AuthUser | null) => void;
  loginAsGuest: () => AuthUser;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;

  // Auth navigation & draft helpers
  saveAuthReturnRoute: (route: string) => void;
  getAuthReturnRoute: () => string;
  clearAuthReturnRoute: () => void;
  savePendingReviewDraft: (draft: PendingReviewDraft) => void;
  getPendingReviewDraft: (restaurantId: string) => PendingReviewDraft | null;
  clearPendingReviewDraft: () => void;
  saveOAuthOrigin: (origin: "login" | "signup") => void;

  // OTP / Reset Password flow state (in memory only)
  verifyMode: VerifyFlowMode;
  setVerifyMode: (mode: VerifyFlowMode) => void;
  resetEmail: string;
  setResetEmail: (email: string) => void;
  resetVerified: boolean;
  setResetVerified: (verified: boolean) => void;
  resetOrigin: "forgot" | "profile";
  setResetOrigin: (origin: "forgot" | "profile") => void;
  pendingSignupData: PendingSignupData | null;
  setPendingSignupData: (data: PendingSignupData | null) => void;

  // Shared dialogs
  loginDialogRequest: AccountLoginDialogRequest | null;
  openAccountLoginDialog: (req: AccountLoginDialogRequest) => void;
  closeAccountLoginDialog: () => void;
  logoutDialogOpen: boolean;
  setLogoutDialogOpen: (open: boolean) => void;
  deleteAccountDialogOpen: boolean;
  setDeleteAccountDialogOpen: (open: boolean) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_ROUTE_PATHS = new Set([
  "/login",
  "/signup",
  "/forgot-password",
  "/verify-code",
  "/reset-password",
  "/change-password",
  "/password-changed",
  "/account-created",
  "/complete-profile"
]);

export function isAuthPath(pathname: string): boolean {
  return AUTH_ROUTE_PATHS.has(pathname);
}

export function extractFirstName(rawName: string, fallbackEmail = ""): string {
  const cleaned = String(rawName || "").trim();
  if (cleaned) {
    const firstToken = cleaned.split(/\s+/)[0];
    if (firstToken) return firstToken;
  }
  const emailPart = String(fallbackEmail || "").split("@")[0] || "";
  return emailPart.split(/[._-]+/).filter(Boolean)[0] || "User";
}

function createAuthUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function normalizeRoute(route: string): string {
  if (!route) return "/";
  if (route === "#top" || route === "#") return "/";
  if (route.startsWith("#menu/")) return `/menu/${route.slice("#menu/".length)}`;
  if (route.startsWith("#dish/")) return `/dish/${route.slice("#dish/".length)}`;
  if (route.startsWith("#")) return `/${route.slice(1)}`;
  return route.startsWith("/") ? route : "/";
}

function readStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.authUser);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (!parsed || typeof parsed !== "object" || !parsed.id) return null;
    return {
      id: String(parsed.id),
      fullName: String(parsed.fullName || parsed.firstName || "User"),
      firstName: String(parsed.firstName || extractFirstName(String(parsed.fullName || ""), String(parsed.email || ""))),
      email: String(parsed.email || ""),
      phone: String(parsed.phone || ""),
      provider: parsed.isGuest ? "guest" : parsed.provider === "google" ? "google" : "email",
      isGuest: Boolean(parsed.isGuest)
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [pendingGoogleProfile, setPendingGoogleProfile] = useState<PendingGoogleProfile | null>(null);

  const [verifyMode, setVerifyMode] = useState<VerifyFlowMode>("forgot");
  const [resetEmail, setResetEmail] = useState("");
  const [resetVerified, setResetVerified] = useState(false);
  const [resetOrigin, setResetOrigin] = useState<"forgot" | "profile">("forgot");
  const [pendingSignupData, setPendingSignupData] = useState<PendingSignupData | null>(null);

  const [loginDialogRequest, setLoginDialogRequest] = useState<AccountLoginDialogRequest | null>(null);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [deleteAccountDialogOpen, setDeleteAccountDialogOpen] = useState(false);

  const lastNonAuthPathRef = useRef<string>("/");

  const setUser = useCallback((next: AuthUser | null) => {
    setUserState(next);
    if (typeof window === "undefined") return;
    try {
      if (!next) {
        window.localStorage.removeItem(STORAGE_KEYS.authUser);
      } else {
        window.localStorage.setItem(STORAGE_KEYS.authUser, JSON.stringify(next));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const saveAuthReturnRoute = useCallback((route: string) => {
    if (typeof window === "undefined") return;
    const normalized = normalizeRoute(route);
    if (isAuthPath(normalized)) return;
    try {
      window.sessionStorage.setItem(STORAGE_KEYS.authReturnRoute, normalized);
    } catch {
      // Ignore
    }
  }, []);

  const getAuthReturnRoute = useCallback((): string => {
    if (typeof window === "undefined") return "/";
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEYS.authReturnRoute);
      if (saved) {
        const normalized = normalizeRoute(saved);
        if (!isAuthPath(normalized)) return normalized;
      }
    } catch {
      // Ignore
    }
    return "/";
  }, []);

  const clearAuthReturnRoute = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.removeItem(STORAGE_KEYS.authReturnRoute);
    } catch {
      // Ignore
    }
  }, []);

  const savePendingReviewDraft = useCallback((draft: PendingReviewDraft) => {
    if (typeof window === "undefined" || !draft?.restaurantId) return;
    try {
      window.sessionStorage.setItem(
        STORAGE_KEYS.pendingReviewDraft,
        JSON.stringify({
          restaurantId: String(draft.restaurantId),
          rating: Number.isFinite(draft.rating) ? draft.rating : 0,
          comment: typeof draft.comment === "string" ? draft.comment : ""
        })
      );
    } catch {
      // Ignore
    }
  }, []);

  const getPendingReviewDraft = useCallback((restaurantId: string): PendingReviewDraft | null => {
    if (typeof window === "undefined" || !restaurantId) return null;
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEYS.pendingReviewDraft);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PendingReviewDraft;
      if (!parsed || parsed.restaurantId !== restaurantId) return null;
      return {
        restaurantId: parsed.restaurantId,
        rating: Number.isFinite(parsed.rating) ? parsed.rating : 0,
        comment: typeof parsed.comment === "string" ? parsed.comment : ""
      };
    } catch {
      return null;
    }
  }, []);

  const clearPendingReviewDraft = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.removeItem(STORAGE_KEYS.pendingReviewDraft);
    } catch {
      // Ignore
    }
  }, []);

  const saveOAuthOrigin = useCallback((origin: "login" | "signup") => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(STORAGE_KEYS.oauthOrigin, origin);
      window.sessionStorage.setItem(STORAGE_KEYS.oauthPending, "1");
    } catch {
      // Ignore
    }
  }, []);

  const loginAsGuest = useCallback((): AuthUser => {
    const guestId = createAuthUuid();
    const shortSuffix = guestId.replace(/-/g, "").slice(0, 6);
    const guest: AuthUser = {
      id: guestId,
      fullName: `guest-${shortSuffix}`,
      firstName: `guest-${shortSuffix}`,
      email: "",
      phone: "",
      provider: "guest",
      isGuest: true
    };
    setUser(guest);
    return guest;
  }, [setUser]);

  const logout = useCallback(async () => {
    await signOutSupabase();
    setPendingGoogleProfile(null);
    setUser(null);
    setLogoutDialogOpen(false);
    setDeleteAccountDialogOpen(false);
  }, [setUser]);

  const refreshSession = useCallback(async () => {
    try {
      const { session, user: sbUser } = await getSupabaseSession();
      if (!session || !sbUser) {
        const stored = readStoredUser();
        if (stored && stored.isGuest) {
          setUserState(stored);
        } else {
          setUser(null);
        }
        setPendingGoogleProfile(null);
        return;
      }

      setActiveAccessToken(session.access_token);
      const customerRow = await loginCustomer().catch(() => null);
      const provider =
        sbUser.app_metadata?.provider === "google" ? "google" : "email";

      if (!customerRow || !customerRow.phone?.trim()) {
        const metaName = String(
          sbUser.user_metadata?.full_name ||
            sbUser.user_metadata?.name ||
            sbUser.user_metadata?.user_name ||
            ""
        ).trim();
        setPendingGoogleProfile({
          id: sbUser.id,
          email: sbUser.email || "",
          fullName: metaName
        });
        setUser(null);
        return;
      }

      setPendingGoogleProfile(null);
      const fullName = (customerRow.user_name || "").trim() || extractFirstName("", customerRow.email);
      setUser({
        id: customerRow.id,
        fullName,
        firstName: extractFirstName(fullName, customerRow.email),
        email: customerRow.email,
        phone: customerRow.phone || "",
        provider,
        isGuest: false
      });

      // Handle OAuth redirect return
      if (typeof window !== "undefined") {
        const wasOAuthPending = window.sessionStorage.getItem(STORAGE_KEYS.oauthPending) === "1";
        if (wasOAuthPending) {
          const origin = window.sessionStorage.getItem(STORAGE_KEYS.oauthOrigin) || "login";
          window.sessionStorage.removeItem(STORAGE_KEYS.oauthPending);
          window.sessionStorage.removeItem(STORAGE_KEYS.oauthOrigin);
          const hasDraft = Boolean(window.sessionStorage.getItem(STORAGE_KEYS.pendingReviewDraft));
          const dest = hasDraft ? getAuthReturnRoute() : origin === "signup" ? "/" : getAuthReturnRoute();
          clearAuthReturnRoute();
          router.replace(dest);
        }
      }
    } finally {
      setAuthReady(true);
    }
  }, [clearAuthReturnRoute, getAuthReturnRoute, router, setUser]);

  // Initial session hydration + Supabase auth state listener
  useEffect(() => {
    const stored = readStoredUser();
    if (stored) {
      setUserState(stored);
    }
    void refreshSession();

    const client = getSupabaseBrowserClient();
    const { data } = client.auth.onAuthStateChange((event, session) => {
      setActiveAccessToken(session?.access_token ?? null);
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        void refreshSession();
      } else if (event === "SIGNED_OUT") {
        setPendingGoogleProfile(null);
        setUserState((prev) => (prev?.isGuest ? prev : null));
      }
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }, [refreshSession]);

  // Track last non-auth path & enforce Complete Profile / Profile guardrails
  useEffect(() => {
    if (!isAuthPath(pathname)) {
      lastNonAuthPathRef.current = pathname;
    } else if (!pathname.startsWith("/complete-profile")) {
      saveAuthReturnRoute(lastNonAuthPathRef.current);
    }

    if (!authReady) return;

    if (pendingGoogleProfile && pathname !== "/complete-profile") {
      router.replace("/complete-profile");
      return;
    }

    if (pathname === "/profile" && (!user || user.isGuest)) {
      saveAuthReturnRoute("/profile");
      router.replace("/login");
    }
  }, [authReady, pathname, pendingGoogleProfile, router, saveAuthReturnRoute, user]);

  const openAccountLoginDialog = useCallback(
    (req: AccountLoginDialogRequest) => {
      setLoginDialogRequest({
        ...req,
        returnRoute: req.returnRoute || pathname || "/"
      });
    },
    [pathname]
  );

  const closeAccountLoginDialog = useCallback(() => {
    setLoginDialogRequest(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      pendingGoogleProfile,
      setPendingGoogleProfile,
      setUser,
      loginAsGuest,
      logout,
      refreshSession,
      saveAuthReturnRoute,
      getAuthReturnRoute,
      clearAuthReturnRoute,
      savePendingReviewDraft,
      getPendingReviewDraft,
      clearPendingReviewDraft,
      saveOAuthOrigin,
      verifyMode,
      setVerifyMode,
      resetEmail,
      setResetEmail,
      resetVerified,
      setResetVerified,
      resetOrigin,
      setResetOrigin,
      pendingSignupData,
      setPendingSignupData,
      loginDialogRequest,
      openAccountLoginDialog,
      closeAccountLoginDialog,
      logoutDialogOpen,
      setLogoutDialogOpen,
      deleteAccountDialogOpen,
      setDeleteAccountDialogOpen
    }),
    [
      user,
      authReady,
      pendingGoogleProfile,
      setUser,
      loginAsGuest,
      logout,
      refreshSession,
      saveAuthReturnRoute,
      getAuthReturnRoute,
      clearAuthReturnRoute,
      savePendingReviewDraft,
      getPendingReviewDraft,
      clearPendingReviewDraft,
      saveOAuthOrigin,
      verifyMode,
      resetEmail,
      resetVerified,
      resetOrigin,
      pendingSignupData,
      loginDialogRequest,
      openAccountLoginDialog,
      closeAccountLoginDialog,
      logoutDialogOpen,
      deleteAccountDialogOpen
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
