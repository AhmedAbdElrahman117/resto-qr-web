const AUTH_USER_STORAGE_KEY = "restoqr_auth_user";
const AUTH_RETURN_ROUTE_KEY = "restoqr_auth_return_route";
const PENDING_REVIEW_DRAFT_KEY = "restoqr_pending_review_draft";
const OAUTH_ORIGIN_KEY = "restoqr_oauth_origin";
const OAUTH_PENDING_KEY = "restoqr_oauth_pending";

let authResetEmail = "";
let authReturnHash = "";
let pendingGoogleUser = null;
let oauthSyncInFlight = null;
let emailLoginInProgress = false;
let signupInProgress = false;
let verifyFlowMode = "forgot";
let pendingSignupData = null;
let otpResendTries = 1;
let otpResendRemaining = 0;
let otpResendTimer = null;
let otpResendInProgress = false;
let verifySubmitting = false;

function authStrings() {
  if (window.RestoQRI18n && typeof window.RestoQRI18n.getAuthStrings === "function") {
    return window.RestoQRI18n.getAuthStrings(typeof activeLanguage === "string" ? activeLanguage : "en");
  }
  return {
    headerLogin: "Login",
    loginPageTitle: "Sign In — RestoQR",
    signupPageTitle: "Sign Up — RestoQR",
    forgotPageTitle: "Forgot Password — RestoQR",
    verifyPageTitle: "Verify Code — RestoQR",
    resetPageTitle: "Reset Password — RestoQR",
    changedPageTitle: "Password Changed — RestoQR",
    completeProfilePageTitle: "Complete Profile — RestoQR",
    completeProfileCancel: "Cancel & Sign Out",
    completeProfileTitle: "Complete your profile",
    completeProfileSubtitle: "Add your phone number to finish setting up your RestoQR account.",
    fullNameLabel: "Full name",
    fullNamePlaceholder: "Your full name",
    completeProfileBtn: "Complete Setup",
    completingProfileBtn: "Saving profile…",
    connectingGoogle: "Connecting to Google…",
    msgProfileCompleted: "Profile completed! Redirecting…",
    errGoogleAuthFailed: "Could not sign in with Google. Please try again.",
    errCompleteProfileFailed: "Could not complete your profile. Please try again.",
    errPhoneAlreadyRegistered: "This phone number is already registered with another account.",
    verifySubtitle: "Enter the 6-digit verification code we sent to your inbox.",
    verifySubtitleWithEmail: (email) => `Enter the 6-digit verification code we sent to ${email}.`,
    otpGroupAria: "6-digit verification code",
    otpDigitAria: (n) => `Digit ${n}`,
    showPasswordAria: "Show password",
    hidePasswordAria: "Hide password",
    googleOauthNotice: "Google sign-in will be available once OAuth is connected.",
    errInvalidEmail: "Please enter a valid email address.",
    errShortPassword: "Please enter your password (at least 6 characters).",
    errShortNewPassword: "New Password must be at least 8 characters.",
    errPasswordMin: "Password must be at least 8 characters.",
    errShortUsername: "Please enter a username (at least 2 characters).",
    errInvalidPhone: "Please enter a valid phone number.",
    errPasswordMismatch: "Passwords do not match.",
    errIncompleteOtp: "Please enter all 6 digits of your verification code.",
    msgSignedIn: "Signed in! Returning you now…",
    msgAccountCreated: "Account created! Redirecting to home…",
    msgCodeResent: (email) => email ? `A new verification code has been sent to ${email}.` : "A new verification code has been sent."
  };
}

function isAuthRouteHash(hash) {
  return (
    hash === "#login" ||
    hash === "#signup" ||
    hash === "#forgot-password" ||
    hash === "#verify-code" ||
    hash === "#reset-password" ||
    hash === "#change-password" ||
    hash === "#password-changed" ||
    hash === "#account-created" ||
    hash === "#complete-profile"
  );
}

function hasPendingProfileCompletion() {
  return Boolean(pendingGoogleUser);
}

function saveAuthReturnRoute(hash) {
  const candidate = typeof hash === "string" && hash.length > 0 ? hash : "#top";
  if (isAuthRouteHash(candidate) || candidate.includes("access_token=")) {
    return;
  }
  authReturnHash = candidate;
  try {
    window.sessionStorage.setItem(AUTH_RETURN_ROUTE_KEY, candidate);
  } catch {
    // Ignore storage errors
  }
}

function getAuthReturnRoute() {
  if (authReturnHash && !isAuthRouteHash(authReturnHash)) {
    return authReturnHash;
  }
  try {
    const stored = window.sessionStorage.getItem(AUTH_RETURN_ROUTE_KEY);
    if (stored && !isAuthRouteHash(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return "#top";
}

function clearAuthReturnRoute() {
  authReturnHash = "";
  try {
    window.sessionStorage.removeItem(AUTH_RETURN_ROUTE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function saveOAuthOrigin(origin) {
  try {
    window.sessionStorage.setItem(OAUTH_ORIGIN_KEY, origin === "signup" ? "signup" : "login");
    window.sessionStorage.setItem(OAUTH_PENDING_KEY, "1");
  } catch {
    // Ignore storage errors
  }
}

function consumeOAuthFlags() {
  let origin = "login";
  let wasPending = false;
  try {
    origin = window.sessionStorage.getItem(OAUTH_ORIGIN_KEY) || "login";
    wasPending = window.sessionStorage.getItem(OAUTH_PENDING_KEY) === "1";
    window.sessionStorage.removeItem(OAUTH_PENDING_KEY);
  } catch {
    // Ignore storage errors
  }
  return { origin, wasPending };
}

function clearOAuthOrigin() {
  try {
    window.sessionStorage.removeItem(OAUTH_ORIGIN_KEY);
    window.sessionStorage.removeItem(OAUTH_PENDING_KEY);
  } catch {
    // Ignore storage errors
  }
}

function hasAnyPendingReviewDraft() {
  try {
    return Boolean(window.sessionStorage.getItem(PENDING_REVIEW_DRAFT_KEY));
  } catch {
    return false;
  }
}

function getPostOAuthDestination(isNewRegistration = false) {
  if (hasAnyPendingReviewDraft()) {
    return getAuthReturnRoute();
  }
  let origin = "login";
  try {
    origin = window.sessionStorage.getItem(OAUTH_ORIGIN_KEY) || "login";
  } catch {
    // Ignore
  }
  if (isNewRegistration || origin === "signup") {
    return "#top";
  }
  return getAuthReturnRoute();
}

function savePendingReviewDraft(draft) {
  if (!draft || !draft.restaurantId) {
    return;
  }
  const payload = {
    restaurantId: String(draft.restaurantId),
    rating: Number.isFinite(draft.rating) ? draft.rating : 0,
    comment: typeof draft.comment === "string" ? draft.comment : ""
  };
  try {
    window.sessionStorage.setItem(PENDING_REVIEW_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

function getPendingReviewDraft(restaurantId) {
  try {
    const raw = window.sessionStorage.getItem(PENDING_REVIEW_DRAFT_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || parsed.restaurantId !== restaurantId) {
      return null;
    }
    return {
      restaurantId: parsed.restaurantId,
      rating: Number.isFinite(parsed.rating) ? parsed.rating : 0,
      comment: typeof parsed.comment === "string" ? parsed.comment : ""
    };
  } catch {
    return null;
  }
}

function clearPendingReviewDraft() {
  try {
    window.sessionStorage.removeItem(PENDING_REVIEW_DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}

function openAccountLoginDialog({ reason = "review", pendingReviewDraft = null, returnRoute = "" } = {}) {
  const loginDialog = document.getElementById("review-login-dialog");
  const loginConfirmBtn = document.getElementById("review-login-confirm");
  if (!loginDialog || !loginConfirmBtn) {
    return false;
  }

  const isFavorite = reason === "favorite";
  const strings = typeof authStrings === "function" ? authStrings() : {};
  const titleKey = isFavorite ? "favoriteLoginTitle" : "reviewLoginTitle";
  const subtitleKey = isFavorite ? "favoriteLoginSubtitle" : "reviewLoginSubtitle";

  const iconEl = loginDialog.querySelector(".review-login-icon .material-symbols-outlined");
  if (iconEl) {
    iconEl.textContent = isFavorite ? "favorite" : "rate_review";
  }

  const titleEl = document.getElementById("review-login-dialog-title");
  if (titleEl) {
    titleEl.setAttribute("data-auth-i18n", titleKey);
    if (strings[titleKey]) {
      titleEl.textContent = strings[titleKey];
    }
  }

  const msgEl = document.getElementById("review-login-dialog-message");
  if (msgEl) {
    msgEl.setAttribute("data-auth-i18n", subtitleKey);
    if (strings[subtitleKey]) {
      msgEl.textContent = strings[subtitleKey];
    }
  }

  loginDialog._loginPromptContext = {
    pendingReviewDraft,
    returnRoute: returnRoute || window.location.hash || "#top"
  };

  if (!loginDialog.dataset.boundAccountLogin) {
    loginDialog.dataset.boundAccountLogin = "true";
    loginConfirmBtn.addEventListener("click", () => {
      const ctx = loginDialog._loginPromptContext || {};
      loginDialog.close();
      if (ctx.pendingReviewDraft && typeof savePendingReviewDraft === "function") {
        savePendingReviewDraft(ctx.pendingReviewDraft);
      }
      if (ctx.returnRoute && typeof saveAuthReturnRoute === "function") {
        saveAuthReturnRoute(ctx.returnRoute);
      }
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      window.location.hash = "#login";
    });
    loginDialog.addEventListener("click", (ev) => {
      if (ev.target === loginDialog) {
        loginDialog.close();
      }
    });
  }

  if (!loginDialog.open) {
    loginDialog.showModal();
  }
  if (typeof animateDialog === "function") {
    animateDialog(loginDialog);
  }
  return true;
}

function extractFirstName(rawName, fallbackEmail = "") {
  const cleaned = String(rawName || "").trim();
  if (cleaned) {
    const firstToken = cleaned.split(/\s+/)[0];
    if (firstToken) {
      return firstToken;
    }
  }
  const emailPart = String(fallbackEmail || "").split("@")[0] || "";
  const token = emailPart.split(/[._-]+/).filter(Boolean)[0] || "User";
  return token.charAt(0).toUpperCase() + token.slice(1);
}

function createAuthUuid() {
  if (typeof generateGuestId === "function") {
    return generateGuestId();
  }
  return crypto.randomUUID();
}

function getAuthUser() {
  try {
    const raw = window.localStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.firstName) {
      return null;
    }
    return {
      id: typeof parsed.id === "string" && parsed.id ? parsed.id : createAuthUuid(),
      isGuest: Boolean(parsed.isGuest),
      firstName: parsed.firstName,
      fullName: parsed.fullName || parsed.firstName,
      email: parsed.email || "",
      phone: parsed.phone || "",
      createdAt: parsed.createdAt || "",
      provider: parsed.provider || (parsed.isGuest ? "guest" : "email")
    };
  } catch {
    return null;
  }
}

function setAuthUser(user) {
  if (!user) {
    try {
      window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    renderHeaderAuthButton();
    if (typeof handleFavoritesAuthLogout === "function") {
      handleFavoritesAuthLogout();
    }
    return;
  }
  const isGuest = Boolean(user.isGuest);
  const firstName = isGuest
    ? String(user.firstName || user.fullName || "").trim()
    : extractFirstName(user.firstName || user.fullName || user.username, user.email);
  const normalized = {
    id: typeof user.id === "string" && user.id ? user.id : createAuthUuid(),
    isGuest,
    firstName,
    fullName: String(user.fullName || user.username || firstName).trim(),
    email: String(user.email || "").trim(),
    phone: String(user.phone || "").trim(),
    createdAt: String(user.createdAt || user.created_at || "").trim(),
    provider: String(user.provider || (isGuest ? "guest" : "email")).trim()
  };
  try {
    window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage errors
  }
  renderHeaderAuthButton();
  if (normalized.isGuest) {
    if (typeof handleFavoritesAuthLogout === "function") {
      handleFavoritesAuthLogout();
    }
  } else if (normalized.id && typeof syncUserFavoritesFromSupabase === "function") {
    syncUserFavoritesFromSupabase(normalized.id);
  }
}

function loginAsGuest() {
  const profile = typeof getOrCreateGuestProfile === "function"
    ? getOrCreateGuestProfile()
    : {
        id: createAuthUuid(),
        name: typeof generateGuestName === "function" ? generateGuestName() : `guest-${Date.now().toString(36)}`
      };

  setAuthUser({
    id: profile.id,
    isGuest: true,
    firstName: profile.name,
    fullName: profile.name,
    email: "",
    phone: ""
  });
  return profile;
}

function renderHeaderAuthButton() {
  const button = document.getElementById("header-auth-btn");
  const icon = document.getElementById("header-auth-icon");
  const label = document.getElementById("header-auth-label");
  if (!button || !icon || !label) {
    return;
  }

  const strings = authStrings();
  const user = getAuthUser();
  if (user && user.firstName && user.isGuest) {
    icon.textContent = "person";
    label.textContent = user.firstName;
    button.classList.remove("is-authenticated");
    button.classList.add("is-guest");
    button.setAttribute("aria-label", user.firstName);
    button.title = user.firstName;
  } else if (user && user.firstName) {
    icon.textContent = "person";
    label.textContent = user.firstName;
    button.classList.add("is-authenticated");
    button.classList.remove("is-guest");
    button.setAttribute("aria-label", user.firstName);
    button.title = user.firstName;
  } else {
    icon.textContent = "login";
    label.textContent = strings.headerLogin;
    button.classList.remove("is-authenticated", "is-guest");
    button.setAttribute("aria-label", strings.headerLogin);
    button.removeAttribute("title");
  }
}

function applyAuthTranslations() {
  const strings = authStrings();

  document.querySelectorAll("[data-auth-i18n]").forEach((el) => {
    const key = el.dataset.authI18n;
    const value = strings[key];
    if (typeof value === "string") {
      el.textContent = value;
    }
  });

  document.querySelectorAll("[data-auth-placeholder]").forEach((el) => {
    const key = el.dataset.authPlaceholder;
    const value = strings[key];
    if (typeof value === "string") {
      el.placeholder = value;
    }
  });

  const verifySubtitle = document.getElementById("auth-verify-subtitle");
  if (verifySubtitle) {
    const activeVerifyEmail = verifyFlowMode === "signup" && pendingSignupData
      ? pendingSignupData.email
      : authResetEmail;
    verifySubtitle.textContent = activeVerifyEmail
      ? strings.verifySubtitleWithEmail(activeVerifyEmail)
      : strings.verifySubtitle;
  }

  const verifyBackLabel = document.getElementById("auth-verify-back-label");
  if (verifyBackLabel) {
    verifyBackLabel.textContent = verifyFlowMode === "signup"
      ? strings.backToSignUp
      : strings.changeEmail;
  }

  const otpGroup = document.getElementById("auth-otp-group");
  if (otpGroup) {
    otpGroup.setAttribute("aria-label", strings.otpGroupAria);
    otpGroup.querySelectorAll(".auth-otp-input").forEach((input, idx) => {
      input.setAttribute("aria-label", strings.otpDigitAria(idx + 1));
    });
  }

  document.querySelectorAll("button[data-password-toggle]").forEach((button) => {
    const isVisible = button.getAttribute("aria-pressed") === "true";
    button.setAttribute("aria-label", isVisible ? strings.hidePasswordAria : strings.showPasswordAria);
  });

  renderHeaderAuthButton();
  updateOtpResendButtonUI();
  if (window.location.hash === "#profile" && typeof renderProfilePage === "function") {
    renderProfilePage();
  }
}

function setAuthFeedback(id, message, tone = "error") {
  const el = document.getElementById(id);
  if (!el) {
    return;
  }
  if (!message) {
    el.hidden = true;
    el.textContent = "";
    el.classList.remove("is-error", "is-success");
    return;
  }
  el.textContent = message;
  el.classList.remove("is-error", "is-success");
  el.classList.add(tone === "success" ? "is-success" : "is-error");
  el.hidden = false;
  if (typeof animate === "function") {
    animate(el, tone === "success"
      ? { opacity: [0, 1], y: [-4, 0], duration: 180, ease: "out(3)" }
      : { opacity: [0, 1], x: [-4, 4, -2, 2, 0], duration: 240, ease: "out(2)" }
    );
  }
}

function resetGoogleAuthButtons() {
  const strings = authStrings();
  document.querySelectorAll("button[data-auth-google]").forEach((button) => {
    button.disabled = false;
    const labelSpan = button.querySelector("span");
    if (labelSpan) {
      const context = button.dataset.authGoogle === "signup" ? "signup" : "login";
      labelSpan.textContent = context === "signup" ? strings.signUpWithGoogle : strings.continueWithGoogle;
    }
  });
}

function clearAllAuthFeedback() {
  resetGoogleAuthButtons();
  [
    "auth-login-feedback",
    "auth-signup-feedback",
    "auth-forgot-feedback",
    "auth-verify-feedback",
    "auth-reset-feedback",
    "auth-complete-feedback"
  ].forEach((id) => setAuthFeedback(id, ""));
}

const MIN_PASSWORD_LENGTH = 8;
let authResetVerified = false;
let authResetOrigin = "forgot";
let resetPasswordInProgress = false;

function isValidEmail(value) {
  const email = String(value || "").trim();
  if (!email || email.length > 254 || email.includes("..")) {
    return false;
  }
  const parts = email.split("@");
  if (parts.length !== 2) {
    return false;
  }
  const [local, domain] = parts;
  if (!local || !domain || local.startsWith(".") || local.endsWith(".") || domain.startsWith(".") || domain.endsWith(".")) {
    return false;
  }
  return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email);
}

function isValidPassword(value) {
  const pwd = String(value || "");
  return pwd.length >= MIN_PASSWORD_LENGTH && pwd.trim().length >= MIN_PASSWORD_LENGTH;
}

function setAuthInputInvalid(input, isInvalid) {
  if (!input) {
    return;
  }
  input.classList.toggle("is-invalid", Boolean(isInvalid));
  if (isInvalid) {
    input.setAttribute("aria-invalid", "true");
  } else {
    input.removeAttribute("aria-invalid");
  }
}

function clearFormInvalidStates(form) {
  if (!form) {
    return;
  }
  form.querySelectorAll(".auth-input.is-invalid, .auth-otp-input.is-invalid").forEach((el) => {
    setAuthInputInvalid(el, false);
  });
}

function isValidPhone(value) {
  const trimmed = String(value || "").trim();
  const digits = trimmed.replace(/\D/g, "");
  return trimmed.length >= 6 && digits.length >= 6;
}

function populateCompleteProfileForm(user) {
  if (!user) {
    return;
  }
  const emailInput = document.getElementById("auth-complete-email");
  const nameInput = document.getElementById("auth-complete-name");
  const phoneInput = document.getElementById("auth-complete-phone");

  const meta = user.user_metadata || {};
  const googleName = String(meta.full_name || meta.name || "").trim();

  if (emailInput) {
    emailInput.value = user.email || "";
    emailInput.readOnly = true;
    emailInput.setAttribute("aria-readonly", "true");
  }
  if (nameInput) {
    nameInput.value = googleName;
    const hasGoogleName = googleName.length > 0;
    nameInput.readOnly = hasGoogleName;
    nameInput.setAttribute("aria-readonly", String(hasGoogleName));
  }
  if (phoneInput) {
    phoneInput.value = "";
  }
}

function setLoginFormLoading(isLoading) {
  const submitBtn = document.getElementById("auth-login-submit");
  const submitLabel = document.getElementById("auth-login-submit-label");
  const spinner = submitBtn ? submitBtn.querySelector(".auth-btn-spinner") : null;
  const icon = submitBtn ? submitBtn.querySelector(".auth-btn-icon") : null;
  const strings = authStrings();

  if (submitBtn) {
    submitBtn.disabled = isLoading;
  }
  if (spinner) {
    spinner.hidden = !isLoading;
  }
  if (icon) {
    icon.hidden = isLoading;
  }
  if (submitLabel) {
    submitLabel.textContent = isLoading ? strings.signingInBtn : strings.signInBtn;
  }
}

function isGoogleOnlyAuthUser(user) {
  if (!user || typeof user !== "object") {
    return false;
  }
  const appMeta = user.app_metadata || {};
  const providers = Array.isArray(appMeta.providers)
    ? appMeta.providers.map((p) => String(p).toLowerCase())
    : (appMeta.provider ? [String(appMeta.provider).toLowerCase()] : []);
  return providers.includes("google") && !providers.includes("email");
}

function createAuthError({ code, userMessage, developerMessage, status = null, endpoint = null, details = null, cause = null }) {
  const ErrorCtor = window.RestoQRErrorReporter && window.RestoQRErrorReporter.RestoQRFetchError;
  if (typeof ErrorCtor === "function") {
    return new ErrorCtor({ code, userMessage, developerMessage, status, endpoint, details, cause });
  }
  const fallback = new Error(developerMessage || userMessage);
  fallback.code = code;
  fallback.userMessage = userMessage;
  fallback.developerMessage = developerMessage;
  return fallback;
}

function normalizeEmailLoginError(error, stage) {
  const strings = authStrings();
  const ErrorCtor = window.RestoQRErrorReporter && window.RestoQRErrorReporter.RestoQRFetchError;
  if (ErrorCtor && error instanceof ErrorCtor) {
    return error;
  }

  const rawCode = String(error?.code || error?.error_code || "").toLowerCase();
  const rawMessage = String(error?.message || error?.error_description || "");
  const lowerMsg = rawMessage.toLowerCase();
  const status = typeof error?.status === "number" ? error.status : null;

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return createAuthError({
      code: "AUTH_NETWORK_OFFLINE",
      userMessage: strings.errAuthOffline,
      developerMessage: `[email-login:${stage}] Browser reports navigator.onLine === false`,
      status,
      cause: error
    });
  }

  if (lowerMsg.includes("failed to fetch") || lowerMsg.includes("networkerror") || lowerMsg.includes("network request failed")) {
    return createAuthError({
      code: "AUTH_NETWORK_ERROR",
      userMessage: strings.errAuthUnexpected,
      developerMessage: `[email-login:${stage}] Fetch failed while online (possible CORS/TLS/server block from origin=${window.location.origin}): ${rawMessage}`,
      status,
      cause: error
    });
  }

  if (error?.name === "AbortError" || lowerMsg.includes("timeout") || lowerMsg.includes("timed out")) {
    return createAuthError({
      code: "AUTH_TIMEOUT",
      userMessage: strings.errAuthTimeout,
      developerMessage: `[email-login:${stage}] Request timed out: ${rawMessage}`,
      status,
      cause: error
    });
  }

  if (rawCode === "email_not_confirmed" || lowerMsg.includes("email not confirmed")) {
    return createAuthError({
      code: "AUTH_EMAIL_NOT_CONFIRMED",
      userMessage: strings.errEmailNotConfirmed,
      developerMessage: `[email-login:${stage}] Email not confirmed (${rawCode || status}): ${rawMessage}`,
      status,
      cause: error
    });
  }

  if (status === 429 || rawCode.includes("rate_limit") || lowerMsg.includes("too many requests") || lowerMsg.includes("rate limit")) {
    return createAuthError({
      code: "AUTH_RATE_LIMITED",
      userMessage: strings.errTooManyAttempts,
      developerMessage: `[email-login:${stage}] Rate limited (${rawCode || status}): ${rawMessage}`,
      status,
      cause: error
    });
  }

  if (rawCode === "user_banned" || lowerMsg.includes("banned") || lowerMsg.includes("disabled")) {
    return createAuthError({
      code: "AUTH_USER_BANNED",
      userMessage: strings.errAccountDisabled,
      developerMessage: `[email-login:${stage}] Account disabled/banned (${rawCode || status}): ${rawMessage}`,
      status,
      cause: error
    });
  }

  if (rawCode === "invalid_credentials" || lowerMsg.includes("invalid login credentials") || lowerMsg.includes("invalid_grant")) {
    return createAuthError({
      code: "AUTH_INVALID_CREDENTIALS",
      userMessage: strings.errInvalidCredentials,
      developerMessage: `[email-login:${stage}] Invalid email/password credentials (${rawCode || status}): ${rawMessage}`,
      status,
      cause: error
    });
  }

  if (rawCode === "28000" || lowerMsg.includes("not authenticated")) {
    return createAuthError({
      code: "AUTH_SESSION_MISSING",
      userMessage: strings.errAuthUnexpected,
      developerMessage: `[email-login:${stage}] Supabase RPC login_customer rejected unauthenticated session (${rawCode}): ${rawMessage}`,
      status,
      endpoint: "rpc/login_customer",
      cause: error
    });
  }

  return createAuthError({
    code: stage === "login_customer_rpc" ? "AUTH_LOGIN_RPC_ERROR" : "AUTH_LOGIN_UNEXPECTED",
    userMessage: strings.errAuthUnexpected,
    developerMessage: `[email-login:${stage}] Unexpected login failure (code=${rawCode || "none"}, status=${status ?? "none"}): ${rawMessage || String(error)}`,
    status,
    endpoint: stage === "login_customer_rpc" ? "rpc/login_customer" : "auth/v1/token",
    cause: error
  });
}

function setSignupFormLoading(isLoading) {
  const submitBtn = document.getElementById("auth-signup-submit");
  const submitLabel = document.getElementById("auth-signup-submit-label");
  const spinner = submitBtn ? submitBtn.querySelector(".auth-btn-spinner") : null;
  const strings = authStrings();

  if (submitBtn) {
    submitBtn.disabled = isLoading;
  }
  if (spinner) {
    spinner.hidden = !isLoading;
  }
  if (submitLabel) {
    submitLabel.textContent = isLoading ? strings.sendingCodeBtn : strings.createAccountBtn;
  }
}

function getOtpResendCooldownSeconds(tries) {
  if (tries > 0 && tries <= 2) {
    return 30;
  }
  if (tries > 2 && tries <= 4) {
    return 60;
  }
  if (tries > 4 && tries <= 5) {
    return 120;
  }
  return 180;
}

function stopOtpResendTimer() {
  if (otpResendTimer !== null) {
    window.clearInterval(otpResendTimer);
    otpResendTimer = null;
  }
  otpResendRemaining = 0;
}

function updateOtpResendButtonUI() {
  const resendBtn = document.getElementById("auth-resend-code");
  if (!resendBtn) {
    return;
  }
  const strings = authStrings();
  const isVerifySubmitting = verifySubmitting;

  if (otpResendInProgress) {
    resendBtn.disabled = true;
    resendBtn.textContent = strings.sendingCodeBtn || "Sending code…";
    return;
  }

  if (otpResendRemaining > 0) {
    resendBtn.disabled = true;
    resendBtn.textContent = typeof strings.resendCodeIn === "function"
      ? strings.resendCodeIn(otpResendRemaining)
      : `Resend in ${otpResendRemaining}s`;
    return;
  }

  resendBtn.disabled = isVerifySubmitting;
  resendBtn.textContent = strings.resendCodeBtn || "Resend code";
}

function startOtpResendCooldown() {
  stopOtpResendTimer();
  otpResendRemaining = getOtpResendCooldownSeconds(otpResendTries);
  updateOtpResendButtonUI();
  otpResendTimer = window.setInterval(() => {
    otpResendRemaining = Math.max(0, otpResendRemaining - 1);
    if (otpResendRemaining <= 0) {
      stopOtpResendTimer();
    }
    updateOtpResendButtonUI();
  }, 1000);
}

function setVerifyFormLoading(isLoading, customLabel = null) {
  verifySubmitting = Boolean(isLoading);
  const statusEl = document.getElementById("auth-verify-status");
  const statusLabel = document.getElementById("auth-verify-status-label");
  const strings = authStrings();

  document.querySelectorAll("#auth-otp-group .auth-otp-input").forEach((input) => {
    input.disabled = verifySubmitting;
  });
  if (statusEl) {
    statusEl.hidden = !verifySubmitting;
  }
  if (statusLabel && verifySubmitting) {
    statusLabel.textContent = customLabel || strings.verifyingCodeBtn;
  }
  updateOtpResendButtonUI();
}

function configureVerifyCodeScreen({ mode, email }) {
  const strings = authStrings();
  verifyFlowMode = mode === "signup" ? "signup" : "forgot";
  const isProfileOrigin = mode === "profile";

  const backLink = document.getElementById("auth-verify-back");
  const backLabel = document.getElementById("auth-verify-back-label");
  const subtitle = document.getElementById("auth-verify-subtitle");

  if (backLink) {
    backLink.setAttribute(
      "href",
      verifyFlowMode === "signup" ? "#signup" : isProfileOrigin ? "#profile" : "#forgot-password"
    );
  }
  if (backLabel) {
    backLabel.textContent = verifyFlowMode === "signup"
      ? strings.backToSignUp
      : isProfileOrigin
        ? (strings.profileMenuLabel || "Profile")
        : strings.changeEmail;
  }
  if (subtitle) {
    subtitle.textContent = email ? strings.verifySubtitleWithEmail(email) : strings.verifySubtitle;
  }
  document.querySelectorAll("#auth-otp-group .auth-otp-input").forEach((input) => {
    input.value = "";
  });
  setAuthFeedback("auth-verify-feedback", "");
  otpResendTries = 1;
  otpResendInProgress = false;
  startOtpResendCooldown();
}

function configureResetPasswordScreen(origin) {
  const strings = authStrings();
  const backLink = document.getElementById("auth-reset-back-link");
  const backLabel = document.getElementById("auth-reset-back-label");
  const isProfile = origin === "profile";
  if (backLink) {
    backLink.setAttribute("href", isProfile ? "#profile" : "#login");
  }
  if (backLabel) {
    backLabel.textContent = isProfile
      ? (strings.profileMenuLabel || "Profile")
      : strings.backToSignIn;
  }
}

function configurePasswordChangedScreen(origin) {
  const loginBtn = document.getElementById("auth-changed-login-btn");
  const homeBtn = document.getElementById("auth-changed-home-btn");
  const isProfile = origin === "profile";
  if (loginBtn) {
    loginBtn.hidden = isProfile;
  }
  if (homeBtn) {
    homeBtn.classList.toggle("auth-primary-btn", isProfile);
    homeBtn.classList.toggle("auth-secondary-btn", !isProfile);
  }
}

function normalizeOtpError(error, stage) {
  const strings = authStrings();
  const ErrorCtor = window.RestoQRErrorReporter && window.RestoQRErrorReporter.RestoQRFetchError;
  if (ErrorCtor && error instanceof ErrorCtor) {
    return error;
  }

  const status = typeof error?.status === "number" ? error.status : null;
  const rawCode = String(error?.code || error?.error_code || "").toLowerCase();
  const rawMessage = String(error?.message || error?.details?.message || error?.details?.error || "");
  const lowerMsg = rawMessage.toLowerCase();
  const endpoint = error?.endpoint || (
    stage === "send_otp" ? "functions/v1/send_otp" :
      stage === "verify_otp" ? "functions/v1/verify_otp" :
        stage === "check_email_exists" ? "rpc/check_email_exists" :
          stage === "sign_in_customer_rpc" ? "rpc/sign_in_customer" :
            stage === "login_customer_rpc" ? "rpc/login_customer" :
              "auth/v1/signup"
  );

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return createAuthError({
      code: "AUTH_NETWORK_OFFLINE",
      userMessage: strings.errAuthOffline,
      developerMessage: `[signup:${stage}] Browser reports navigator.onLine === false`,
      status,
      endpoint,
      cause: error
    });
  }

  if (lowerMsg.includes("failed to fetch") || lowerMsg.includes("networkerror") || lowerMsg.includes("network request failed")) {
    return createAuthError({
      code: "AUTH_NETWORK_ERROR",
      userMessage: stage === "send_otp" ? strings.errOtpSendFailed : strings.errServerUnavailable,
      developerMessage: `[signup:${stage}] Fetch failed while online (likely missing CORS headers on ${endpoint}; origin=${window.location.origin}, proxy=${Boolean(window.__RESTOQR_SHARP_PROXY__)}): ${rawMessage}`,
      status,
      endpoint,
      cause: error
    });
  }

  if (error?.name === "AbortError" || status === 504 || lowerMsg.includes("timeout") || lowerMsg.includes("timed out")) {
    return createAuthError({
      code: "AUTH_TIMEOUT",
      userMessage: strings.errAuthTimeout,
      developerMessage: `[signup:${stage}] Request timed out (status=${status ?? "none"}): ${rawMessage}`,
      status,
      endpoint,
      cause: error
    });
  }

  if (status === 429 || rawCode.includes("rate_limit") || lowerMsg.includes("too many requests") || lowerMsg.includes("rate limit")) {
    return createAuthError({
      code: "AUTH_RATE_LIMITED",
      userMessage: strings.errTooManyAttempts,
      developerMessage: `[signup:${stage}] Rate limited (code=${rawCode || "none"}, status=${status ?? "none"}): ${rawMessage}`,
      status,
      endpoint,
      cause: error
    });
  }

  if (stage === "verify_otp") {
    if (status === 404 || lowerMsg.includes("not found")) {
      return createAuthError({
        code: "AUTH_OTP_NOT_FOUND",
        userMessage: strings.errOtpNotFound,
        developerMessage: `[signup:verify_otp] No OTP record found (404): ${rawMessage}`,
        status: 404,
        endpoint,
        details: error?.details || null,
        cause: error
      });
    }
    if (lowerMsg.includes("expired")) {
      return createAuthError({
        code: "AUTH_OTP_EXPIRED",
        userMessage: strings.errOtpExpired,
        developerMessage: `[signup:verify_otp] OTP expired (status=${status ?? 400}): ${rawMessage}`,
        status: status || 400,
        endpoint,
        details: error?.details || null,
        cause: error
      });
    }
    if (lowerMsg.includes("invalid code") || lowerMsg.includes("invalid")) {
      return createAuthError({
        code: "AUTH_OTP_INVALID",
        userMessage: strings.errOtpInvalid,
        developerMessage: `[signup:verify_otp] Invalid OTP entered (status=${status ?? 400}): ${rawMessage}`,
        status: status || 400,
        endpoint,
        details: error?.details || null,
        cause: error
      });
    }
  }

  if (rawCode === "weak_password" || lowerMsg.includes("weak password") || lowerMsg.includes("password should be at least")) {
    return createAuthError({
      code: "AUTH_WEAK_PASSWORD",
      userMessage: strings.errWeakPassword,
      developerMessage: `[signup:${stage}] Weak password rejected by Supabase Auth (code=${rawCode}): ${rawMessage}`,
      status,
      endpoint,
      cause: error
    });
  }

  if (rawCode === "23505" || (lowerMsg.includes("phone") && (lowerMsg.includes("unique") || lowerMsg.includes("already")))) {
    return createAuthError({
      code: "AUTH_PHONE_ALREADY_REGISTERED",
      userMessage: strings.errPhoneAlreadyRegistered,
      developerMessage: `[signup:${stage}] Duplicate phone constraint violation (code=${rawCode}): ${rawMessage}`,
      status,
      endpoint,
      cause: error
    });
  }

  if (rawCode === "user_already_exists" || lowerMsg.includes("already registered") || lowerMsg.includes("user already exists") || lowerMsg.includes("profile already exists")) {
    return createAuthError({
      code: "AUTH_EMAIL_ALREADY_EXISTS",
      userMessage: strings.errEmailAlreadyExists,
      developerMessage: `[signup:${stage}] Email or profile already exists (code=${rawCode}): ${rawMessage}`,
      status,
      endpoint,
      cause: error
    });
  }

  if (rawCode === "22004") {
    return createAuthError({
      code: "AUTH_SIGNUP_MISSING_FIELDS",
      userMessage: strings.errSignupFailed,
      developerMessage: `[signup:${stage}] Required fields missing in sign_in_customer RPC (22004): ${rawMessage}`,
      status,
      endpoint,
      cause: error
    });
  }

  if (rawCode === "42501") {
    return createAuthError({
      code: "AUTH_PROFILE_CONFLICT",
      userMessage: strings.errEmailAlreadyExists,
      developerMessage: `[signup:${stage}] Unauthorized user_id or existing profile conflict in sign_in_customer RPC (42501): ${rawMessage}`,
      status,
      endpoint,
      cause: error
    });
  }

  if (rawCode === "23503") {
    return createAuthError({
      code: "AUTH_USER_NOT_FOUND",
      userMessage: strings.errSignupFailed,
      developerMessage: `[signup:${stage}] Matching auth.users record not found in sign_in_customer RPC (23503): ${rawMessage}`,
      status,
      endpoint,
      cause: error
    });
  }

  if (rawCode === "28000" || lowerMsg.includes("not authenticated")) {
    return createAuthError({
      code: "AUTH_SESSION_MISSING",
      userMessage: strings.errSignupFailed,
      developerMessage: `[signup:${stage}] Unauthenticated session rejected by login_customer RPC (28000): ${rawMessage}`,
      status,
      endpoint,
      cause: error
    });
  }

  if (status !== null && status >= 500) {
    return createAuthError({
      code: stage === "send_otp" ? "AUTH_OTP_SEND_SERVER_ERROR" : "AUTH_SERVER_ERROR",
      userMessage: stage === "send_otp" ? strings.errOtpSendFailed : strings.errServerUnavailable,
      developerMessage: `[signup:${stage}] Upstream server error HTTP ${status}: ${rawMessage || "no body"}`,
      status,
      endpoint,
      details: error?.details || null,
      cause: error
    });
  }

  return createAuthError({
    code: stage === "send_otp" ? "AUTH_OTP_SEND_FAILED" : stage === "verify_otp" ? "AUTH_OTP_VERIFY_FAILED" : "AUTH_SIGNUP_FAILED",
    userMessage: stage === "send_otp" ? strings.errOtpSendFailed : strings.errSignupFailed,
    developerMessage: `[signup:${stage}] Unexpected failure (code=${rawCode || "none"}, status=${status ?? "none"}): ${rawMessage || String(error)}`,
    status,
    endpoint,
    details: error?.details || null,
    cause: error
  });
}

function setCompleteProfileLoading(isLoading) {
  const submitBtn = document.getElementById("auth-complete-submit");
  const submitLabel = document.getElementById("auth-complete-submit-label");
  const spinner = submitBtn ? submitBtn.querySelector(".auth-btn-spinner") : null;
  const cancelBtn = document.getElementById("auth-complete-cancel");
  const strings = authStrings();

  if (submitBtn) {
    submitBtn.disabled = isLoading;
  }
  if (cancelBtn) {
    cancelBtn.disabled = isLoading;
  }
  if (spinner) {
    spinner.hidden = !isLoading;
  }
  if (submitLabel) {
    submitLabel.textContent = isLoading ? strings.completingProfileBtn : strings.completeProfileBtn;
  }
}

function formatCompleteProfileRpcError(error) {
  const strings = authStrings();
  const code = String(error?.code || "");
  const message = String(error?.message || "");
  const lower = message.toLowerCase();
  if (code === "23505" || (lower.includes("phone") && (lower.includes("unique") || lower.includes("already")))) {
    return strings.errPhoneAlreadyRegistered;
  }
  if (message) {
    return message;
  }
  return strings.errCompleteProfileFailed;
}

async function resolveSupabaseAuthSession({ forceNavigate = false } = {}) {
  if (!window.RestoQRSupabase || typeof window.RestoQRSupabase.getSupabaseSession !== "function") {
    return;
  }
  if (oauthSyncInFlight) {
    return oauthSyncInFlight;
  }

  oauthSyncInFlight = (async () => {
    const searchParams = new URLSearchParams(window.location.search);
    const oauthError = searchParams.get("error_description") || searchParams.get("error");
    const hasOAuthQueryParams = searchParams.has("code") || searchParams.has("error") || searchParams.has("error_description");
    const hasOAuthHashParams = window.location.hash.includes("access_token=") || window.location.hash.includes("error_description=");

    if (oauthError) {
      clearOAuthOrigin();
      window.history.replaceState({}, document.title, `${window.location.pathname}#login`);
      setAuthFeedback("auth-login-feedback", oauthError || authStrings().errGoogleAuthFailed, "error");
      return;
    }

    const { session, error } = await window.RestoQRSupabase.getSupabaseSession();

    // Clean OAuth callback params from the URL once Supabase has parsed the session
    if (hasOAuthQueryParams) {
      const cleanHash = hasOAuthHashParams ? "" : window.location.hash;
      window.history.replaceState({}, document.title, `${window.location.pathname}${cleanHash}`);
    }

    if (error || !session || !session.user) {
      pendingGoogleUser = null;
      if (window.location.hash === "#complete-profile") {
        window.location.hash = "#login";
      }
      return;
    }

    const { wasPending } = consumeOAuthFlags();
    const shouldRedirectAfterLogin = forceNavigate || wasPending || hasOAuthQueryParams || hasOAuthHashParams ||
      window.location.hash === "#login" || window.location.hash === "#signup" || window.location.hash === "#complete-profile";

    // Strict order of operations: Supabase Auth session exists -> call login_customer RPC
    let customerRow = null;
    try {
      customerRow = await window.RestoQRSupabase.loginCustomer();
    } catch (rpcError) {
      pendingGoogleUser = null;
      if (shouldRedirectAfterLogin) {
        window.location.hash = "#login";
        setAuthFeedback("auth-login-feedback", rpcError?.message || authStrings().errGoogleAuthFailed, "error");
      }
      return;
    }

    if (customerRow && customerRow.id) {
      // Returning customer: finalize login & enter app
      pendingGoogleUser = null;
      const destination = getPostOAuthDestination(false);
      clearOAuthOrigin();
      const detectedProvider = isGoogleOnlyAuthUser(session.user) ||
        String(session.user?.app_metadata?.provider || "").toLowerCase() === "google"
        ? "google"
        : "email";
      setAuthUser({
        id: customerRow.id,
        isGuest: false,
        firstName: extractFirstName(customerRow.user_name, customerRow.email),
        fullName: customerRow.user_name,
        email: customerRow.email,
        phone: customerRow.phone,
        createdAt: customerRow.created_at || "",
        provider: detectedProvider
      });
      if (shouldRedirectAfterLogin) {
        clearAuthReturnRoute();
        window.location.hash = destination;
      }
      return;
    }

    // First-time Google user (no row in public.users): block app access & open Complete Profile
    const existingStored = getAuthUser();
    if (existingStored && !existingStored.isGuest) {
      setAuthUser(null);
    }
    pendingGoogleUser = session.user;
    populateCompleteProfileForm(session.user);
    if (window.location.hash !== "#complete-profile") {
      window.location.hash = "#complete-profile";
    } else if (typeof updatePageRoute === "function") {
      updatePageRoute({ preserveViewState: true });
    }
    window.setTimeout(() => {
      const nameInput = document.getElementById("auth-complete-name");
      const phoneInput = document.getElementById("auth-complete-phone");
      if (nameInput && !nameInput.readOnly && !nameInput.value.trim()) {
        nameInput.focus();
      } else if (phoneInput) {
        phoneInput.focus();
      }
    }, 80);
  })().finally(() => {
    oauthSyncInFlight = null;
  });

  return oauthSyncInFlight;
}

function bindAuthPasswordToggles() {
  document.querySelectorAll("button[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const targetId = button.dataset.passwordToggle;
      const input = document.getElementById(targetId);
      if (!input) {
        return;
      }
      const strings = authStrings();
      const nextVisible = input.type === "password";
      input.type = nextVisible ? "text" : "password";
      button.setAttribute("aria-pressed", String(nextVisible));
      button.setAttribute("aria-label", nextVisible ? strings.hidePasswordAria : strings.showPasswordAria);
      const icon = button.querySelector(".material-symbols-outlined");
      if (icon) {
        icon.textContent = nextVisible ? "visibility_off" : "visibility";
      }
    });
  });
}

function bindAuthOtpInputs() {
  const otpGroup = document.getElementById("auth-otp-group");
  if (!otpGroup) {
    return;
  }
  const inputs = Array.from(otpGroup.querySelectorAll(".auth-otp-input"));
  const maybeAutoSubmitOtp = () => {
    if (verifySubmitting || signupInProgress) {
      return;
    }
    const fullCode = inputs.map((el) => (el.value || "").replace(/\D/g, "")).join("");
    if (fullCode.length === inputs.length) {
      const verifyForm = document.getElementById("auth-verify-form");
      if (verifyForm) {
        if (typeof verifyForm.requestSubmit === "function") {
          verifyForm.requestSubmit();
        } else {
          verifyForm.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
        }
      }
    }
  };

  inputs.forEach((input, index) => {
    input.addEventListener("input", () => {
      const digits = input.value.replace(/\D/g, "");
      if (!digits) {
        input.value = "";
        return;
      }
      if (digits.length > 1) {
        digits.split("").slice(0, inputs.length - index).forEach((digit, offset) => {
          inputs[index + offset].value = digit;
        });
        const nextIdx = Math.min(inputs.length - 1, index + digits.length);
        inputs[nextIdx].focus();
        maybeAutoSubmitOtp();
        return;
      }
      input.value = digits;
      if (typeof animate === "function") {
        animate(input, { scale: [0.92, 1.06, 1], duration: 150, ease: "out(3)" });
      }
      if (index < inputs.length - 1) {
        inputs[index + 1].focus();
      }
      maybeAutoSubmitOtp();
    });

    input.addEventListener("keydown", (event) => {
      if (event.key === "Backspace" && !input.value && index > 0) {
        inputs[index - 1].value = "";
        inputs[index - 1].focus();
      } else if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        inputs[index - 1].focus();
      } else if (event.key === "ArrowRight" && index < inputs.length - 1) {
        event.preventDefault();
        inputs[index + 1].focus();
      }
    });

    input.addEventListener("paste", (event) => {
      const pasted = (event.clipboardData || window.clipboardData)
        .getData("text")
        .replace(/\D/g, "");
      if (!pasted) {
        return;
      }
      event.preventDefault();
      pasted.split("").slice(0, inputs.length).forEach((digit, idx) => {
        inputs[idx].value = digit;
      });
      const focusIdx = Math.min(inputs.length - 1, pasted.length);
      inputs[focusIdx].focus();
      maybeAutoSubmitOtp();
    });
  });
}

function closeHeaderAuthMenu() {
  const menu = document.getElementById("header-auth-menu");
  const btn = document.getElementById("header-auth-btn");
  if (menu) {
    menu.hidden = true;
  }
  if (btn) {
    btn.setAttribute("aria-expanded", "false");
    if (typeof animateHover === "function") {
      animateHover(btn, false);
    }
  }
}

function createHeaderAuthMenuItem({ action, iconName, label, danger = false }) {
  const item = document.createElement("button");
  item.className = danger ? "header-auth-menu-item is-danger" : "header-auth-menu-item";
  item.type = "button";
  item.setAttribute("role", "menuitem");
  item.dataset.authMenuAction = action;

  const leading = document.createElement("span");
  leading.className = "material-symbols-outlined header-auth-menu-icon";
  leading.setAttribute("aria-hidden", "true");
  leading.textContent = iconName;

  const text = document.createElement("span");
  text.className = "header-auth-menu-label";
  text.textContent = label;

  const trailing = document.createElement("span");
  trailing.className = "material-symbols-outlined header-auth-menu-arrow";
  trailing.setAttribute("aria-hidden", "true");
  trailing.textContent = "chevron_right";

  item.append(leading, text, trailing);
  return item;
}

function openHeaderAuthMenu() {
  const menu = document.getElementById("header-auth-menu");
  const btn = document.getElementById("header-auth-btn");
  const user = getAuthUser();
  if (!menu || !btn || !user) {
    return;
  }
  if (typeof closeLanguageDropdown === "function") {
    closeLanguageDropdown();
  }

  const strings = authStrings();
  const items = user.isGuest
    ? [
        createHeaderAuthMenuItem({
          action: "login",
          iconName: "login",
          label: strings.headerLogin || "Login"
        }),
        createHeaderAuthMenuItem({
          action: "signup",
          iconName: "person_add",
          label: strings.signUpLink || "Sign Up"
        })
      ]
    : [
        createHeaderAuthMenuItem({
          action: "profile",
          iconName: "account_circle",
          label: strings.profileMenuLabel || "Profile"
        }),
        createHeaderAuthMenuItem({
          action: "logout",
          iconName: "logout",
          label: strings.logoutMenuLabel || "Logout",
          danger: true
        })
      ];

  menu.replaceChildren(...items);
  menu.hidden = false;
  btn.setAttribute("aria-expanded", "true");
  if (typeof animateHover === "function") {
    animateHover(btn, true);
  }

  if (typeof animate === "function") {
    animate(menu, {
      opacity: [0, 1],
      y: [-6, 0],
      scale: [0.97, 1],
      duration: 160,
      ease: "out(3)"
    });
  }
}

function toggleHeaderAuthMenu() {
  const menu = document.getElementById("header-auth-menu");
  if (!menu) {
    return;
  }
  if (menu.hidden) {
    openHeaderAuthMenu();
  } else {
    closeHeaderAuthMenu();
  }
}

function saveReviewDraftBeforeAuthNav() {
  const currentHash = window.location.hash || "#top";
  if (currentHash.startsWith("#menu/") && typeof activeMenuData !== "undefined" && activeMenuData) {
    const commentEl = document.getElementById("menu-review-comment");
    const rating = typeof selectedReviewRating === "number" ? selectedReviewRating : 0;
    const comment = commentEl ? commentEl.value : "";
    if (rating > 0 || comment.trim().length > 0) {
      savePendingReviewDraft({
        restaurantId: activeMenuData.restaurantId,
        rating,
        comment
      });
    }
  }
  if (!isAuthRouteHash(currentHash)) {
    saveAuthReturnRoute(currentHash);
  }
}

function bindAuthControls() {
  applyAuthTranslations();
  bindAuthPasswordToggles();
  bindAuthOtpInputs();

  const headerAuthBtn = document.getElementById("header-auth-btn");
  const headerAuthWrap = document.getElementById("header-auth-wrap");
  const headerAuthMenu = document.getElementById("header-auth-menu");
  const logoutDialog = document.getElementById("logout-confirm-dialog");
  const logoutConfirmBtn = document.getElementById("logout-dialog-confirm");

  if (headerAuthBtn) {
    headerAuthBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      if (getAuthUser()) {
        toggleHeaderAuthMenu();
        return;
      }
      saveReviewDraftBeforeAuthNav();
      window.location.hash = "#login";
    });
  }

  if (headerAuthMenu) {
    headerAuthMenu.addEventListener("click", (event) => {
      const item = event.target.closest("button[data-auth-menu-action]");
      if (!item) {
        return;
      }
      const action = item.dataset.authMenuAction;
      closeHeaderAuthMenu();

      if (action === "login") {
        saveReviewDraftBeforeAuthNav();
        window.location.hash = "#login";
      } else if (action === "signup") {
        saveReviewDraftBeforeAuthNav();
        window.location.hash = "#signup";
      } else if (action === "profile") {
        window.location.hash = "#profile";
      } else if (action === "logout" && logoutDialog) {
        logoutDialog.showModal();
        if (typeof animateDialog === "function") {
          animateDialog(logoutDialog);
        }
      }
    });
  }

  if (logoutDialog) {
    logoutDialog.addEventListener("click", (event) => {
      if (event.target === logoutDialog) {
        logoutDialog.close();
      }
    });
  }

  if (logoutConfirmBtn && logoutDialog) {
    logoutConfirmBtn.addEventListener("click", async () => {
      logoutConfirmBtn.disabled = true;
      try {
        if (window.RestoQRSupabase && typeof window.RestoQRSupabase.signOutSupabase === "function") {
          await window.RestoQRSupabase.signOutSupabase().catch(() => {});
        }
        pendingGoogleUser = null;
        clearOAuthOrigin();
        setAuthUser(null);
        logoutDialog.close();
        if (window.location.hash === "#profile") {
          window.location.hash = "#top";
        }
      } finally {
        logoutConfirmBtn.disabled = false;
      }
    });
  }

  document.addEventListener("click", (event) => {
    if (headerAuthWrap && !headerAuthWrap.contains(event.target)) {
      closeHeaderAuthMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeHeaderAuthMenu();
    }
  });

  window.addEventListener("hashchange", closeHeaderAuthMenu);

  bindProfileControls();

  const guestBtn = document.getElementById("auth-guest-btn");
  if (guestBtn) {
    guestBtn.addEventListener("click", () => {
      loginAsGuest();
      const returnRoute = getAuthReturnRoute();
      clearAuthReturnRoute();
      window.location.hash = returnRoute;
    });
  }

  document.querySelectorAll("button[data-auth-google]").forEach((button) => {
    button.addEventListener("click", async () => {
      const strings = authStrings();
      const context = button.dataset.authGoogle === "signup" ? "signup" : "login";
      const feedbackId = context === "signup" ? "auth-signup-feedback" : "auth-login-feedback";
      const labelSpan = button.querySelector("span");
      const originalLabel = labelSpan ? labelSpan.textContent : "";

      if (!window.RestoQRSupabase || typeof window.RestoQRSupabase.signInWithGoogle !== "function") {
        setAuthFeedback(feedbackId, strings.errGoogleAuthFailed, "error");
        return;
      }

      button.disabled = true;
      if (labelSpan) {
        labelSpan.textContent = strings.connectingGoogle;
      }
      setAuthFeedback(feedbackId, "");
      saveOAuthOrigin(context);

      try {
        const redirectTo = `${window.location.origin}${window.location.pathname}`;
        await window.RestoQRSupabase.signInWithGoogle({ redirectTo });
      } catch (error) {
        clearOAuthOrigin();
        button.disabled = false;
        if (labelSpan) {
          labelSpan.textContent = originalLabel;
        }
        setAuthFeedback(feedbackId, error?.message || strings.errGoogleAuthFailed, "error");
      }
    });
  });

  const completeCancelBtn = document.getElementById("auth-complete-cancel");
  if (completeCancelBtn) {
    completeCancelBtn.addEventListener("click", async () => {
      completeCancelBtn.disabled = true;
      try {
        if (window.RestoQRSupabase && typeof window.RestoQRSupabase.signOutSupabase === "function") {
          await window.RestoQRSupabase.signOutSupabase();
        }
      } catch {
        // Proceed with local cleanup even if network signOut fails
      } finally {
        pendingGoogleUser = null;
        clearOAuthOrigin();
        const existingStored = getAuthUser();
        if (existingStored && !existingStored.isGuest) {
          setAuthUser(null);
        }
        setAuthFeedback("auth-complete-feedback", "");
        completeCancelBtn.disabled = false;
        window.location.hash = "#login";
      }
    });
  }

  const completeForm = document.getElementById("auth-complete-profile-form");
  if (completeForm) {
    completeForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const strings = authStrings();

      if (!pendingGoogleUser || !pendingGoogleUser.id || !pendingGoogleUser.email) {
        window.location.hash = "#login";
        return;
      }

      const nameInput = document.getElementById("auth-complete-name");
      const phoneInput = document.getElementById("auth-complete-phone");
      const userName = (nameInput?.value || "").trim();
      const phone = (phoneInput?.value || "").trim();

      if (userName.length < 2) {
        setAuthFeedback("auth-complete-feedback", strings.errShortUsername, "error");
        nameInput?.focus();
        return;
      }
      if (!isValidPhone(phone)) {
        setAuthFeedback("auth-complete-feedback", strings.errInvalidPhone, "error");
        phoneInput?.focus();
        return;
      }

      setAuthFeedback("auth-complete-feedback", "");
      setCompleteProfileLoading(true);

      try {
        const customerRow = await window.RestoQRSupabase.signInCustomer({
          id: pendingGoogleUser.id,
          userName,
          email: pendingGoogleUser.email,
          phone
        });

        const finalName = (customerRow && customerRow.user_name) || userName;
        const finalEmail = (customerRow && customerRow.email) || pendingGoogleUser.email;
        const finalPhone = (customerRow && customerRow.phone) || phone;
        const finalId = (customerRow && customerRow.id) || pendingGoogleUser.id;

        const destination = getPostOAuthDestination(true);
        pendingGoogleUser = null;
        clearOAuthOrigin();

        setAuthUser({
          id: finalId,
          isGuest: false,
          firstName: extractFirstName(finalName, finalEmail),
          fullName: finalName,
          email: finalEmail,
          phone: finalPhone
        });

        setAuthFeedback("auth-complete-feedback", strings.msgProfileCompleted, "success");
        window.setTimeout(() => {
          setCompleteProfileLoading(false);
          window.location.hash = destination;
        }, 350);
      } catch (error) {
        setCompleteProfileLoading(false);
        setAuthFeedback("auth-complete-feedback", formatCompleteProfileRpcError(error), "error");
      }
    });
  }

  const loginForm = document.getElementById("auth-login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (emailLoginInProgress) {
        return;
      }

      const strings = authStrings();
      const emailInput = document.getElementById("auth-login-email");
      const passwordInput = document.getElementById("auth-login-password");
      const email = emailInput?.value.trim() || "";
      const password = passwordInput?.value || "";
      clearFormInvalidStates(loginForm);

      if (!isValidEmail(email)) {
        setAuthInputInvalid(emailInput, true);
        setAuthFeedback("auth-login-feedback", strings.errInvalidEmail, "error");
        emailInput?.focus();
        return;
      }
      // Login must keep accepting legacy 6-7 character passwords; the 8-char rule applies to new passwords only
      if (String(password || "").length < 6) {
        setAuthInputInvalid(passwordInput, true);
        setAuthFeedback("auth-login-feedback", strings.errShortPassword, "error");
        passwordInput?.focus();
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        const offlineErr = createAuthError({
          code: "AUTH_NETWORK_OFFLINE",
          userMessage: strings.errAuthOffline,
          developerMessage: "[email-login:preflight] Browser reports navigator.onLine === false"
        });
        window.RestoQRErrorReporter?.reportError(offlineErr, {
          feature: "auth-email-login",
          stage: "preflight",
          language: activeLanguage
        });
        setAuthFeedback("auth-login-feedback", offlineErr.userMessage, "error");
        return;
      }

      if (!window.RestoQRSupabase || typeof window.RestoQRSupabase.signInWithEmailPassword !== "function") {
        const sdkErr = createAuthError({
          code: "AUTH_SDK_UNAVAILABLE",
          userMessage: strings.errAuthUnexpected,
          developerMessage: "[email-login:preflight] window.RestoQRSupabase.signInWithEmailPassword is not available"
        });
        window.RestoQRErrorReporter?.reportError(sdkErr, {
          feature: "auth-email-login",
          stage: "preflight",
          language: activeLanguage
        });
        setAuthFeedback("auth-login-feedback", sdkErr.userMessage, "error");
        return;
      }

      emailLoginInProgress = true;
      setLoginFormLoading(true);
      setAuthFeedback("auth-login-feedback", "");

      let currentStage = "sign_in_with_password";

      try {
        // Step 1: Authenticate via Supabase Auth (email & password)
        let authResult;
        try {
          authResult = await window.RestoQRSupabase.signInWithEmailPassword({ email, password });
        } catch (authError) {
          const rawCode = String(authError?.code || authError?.error_code || "").toLowerCase();
          const lowerMsg = String(authError?.message || "").toLowerCase();
          const isInvalidCreds = rawCode === "invalid_credentials" || lowerMsg.includes("invalid login credentials");

          if (isInvalidCreds && typeof window.RestoQRSupabase.getAccountProvidersByEmail === "function") {
            currentStage = "provider_check_after_auth_error";
            const providerInfo = await window.RestoQRSupabase.getAccountProvidersByEmail(email);
            if (providerInfo && providerInfo.providers.includes("google") && (!providerInfo.providers.includes("email") || !providerInfo.hasPassword)) {
              throw createAuthError({
                code: "AUTH_GOOGLE_PROVIDER_REQUIRED",
                userMessage: strings.errGoogleProviderRequired,
                developerMessage: `[email-login:provider_check] Account uses Google OAuth without email/password credentials (providers=${providerInfo.providers.join(",")})`,
                status: 400,
                details: { providers: providerInfo.providers, hasPassword: providerInfo.hasPassword },
                cause: authError
              });
            }
          }
          throw authError;
        }

        // Step 2: Verify authenticated session & ensure provider is email/password (not Google-only)
        currentStage = "verify_session_and_provider";
        const { session, user } = authResult || {};
        if (!session || !session.access_token || !user || !user.id) {
          throw createAuthError({
            code: "AUTH_SESSION_MISSING",
            userMessage: strings.errAuthUnexpected,
            developerMessage: "[email-login:verify_session] signInWithPassword resolved without a valid session or user object",
            details: { hasSession: Boolean(session), hasUser: Boolean(user) }
          });
        }

        if (isGoogleOnlyAuthUser(user)) {
          await window.RestoQRSupabase.signOutSupabase().catch(() => {});
          throw createAuthError({
            code: "AUTH_GOOGLE_PROVIDER_REQUIRED",
            userMessage: strings.errGoogleProviderRequired,
            developerMessage: `[email-login:verify_provider] Authenticated user ${user.id} is Google-only (app_metadata=${JSON.stringify(user.app_metadata || {})})`,
            details: { app_metadata: user.app_metadata || null }
          });
        }

        // Step 3: Fetch full customer profile via login_customer RPC
        currentStage = "login_customer_rpc";
        const customerRow = await window.RestoQRSupabase.loginCustomer();

        if (!customerRow || !customerRow.id) {
          await window.RestoQRSupabase.signOutSupabase().catch(() => {});
          throw createAuthError({
            code: "AUTH_PROFILE_NOT_FOUND",
            userMessage: strings.errProfileNotFound,
            developerMessage: `[email-login:login_customer_rpc] Authenticated auth.users id=${user.id} has no matching row in public.users`,
            endpoint: "rpc/login_customer",
            details: { authUserId: user.id }
          });
        }

        // Step 4: Persist full customer data to localStorage, update header button & return to previous screen
        currentStage = "persist_and_redirect";
        pendingGoogleUser = null;
        clearOAuthOrigin();
        setAuthUser({
          id: customerRow.id,
          isGuest: false,
          firstName: extractFirstName(customerRow.user_name, customerRow.email),
          fullName: customerRow.user_name,
          email: customerRow.email,
          phone: customerRow.phone,
          createdAt: customerRow.created_at || "",
          provider: "email"
        });

        setAuthFeedback("auth-login-feedback", strings.msgSignedIn, "success");
        const returnRoute = getAuthReturnRoute();
        clearAuthReturnRoute();
        window.setTimeout(() => {
          window.location.hash = returnRoute;
        }, 350);
      } catch (error) {
        const normalized = normalizeEmailLoginError(error, currentStage);
        window.RestoQRErrorReporter?.reportError(normalized, {
          feature: "auth-email-login",
          stage: currentStage,
          language: activeLanguage
        });
        setAuthFeedback("auth-login-feedback", normalized.userMessage, "error");
      } finally {
        emailLoginInProgress = false;
        setLoginFormLoading(false);
      }
    });
  }

  const signupForm = document.getElementById("auth-signup-form");
  if (signupForm) {
    signupForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (signupInProgress) {
        return;
      }

      const strings = authStrings();
      const usernameInput = document.getElementById("auth-signup-username");
      const phoneInput = document.getElementById("auth-signup-phone");
      const emailInput = document.getElementById("auth-signup-email");
      const passwordInput = document.getElementById("auth-signup-password");
      const confirmInput = document.getElementById("auth-signup-confirm");

      const username = usernameInput?.value.trim() || "";
      const phone = phoneInput?.value.trim() || "";
      const email = emailInput?.value.trim().toLowerCase() || "";
      const password = passwordInput?.value || "";
      const confirm = confirmInput?.value || "";
      clearFormInvalidStates(signupForm);

      if (username.length < 2) {
        setAuthInputInvalid(usernameInput, true);
        setAuthFeedback("auth-signup-feedback", strings.errShortUsername, "error");
        usernameInput?.focus();
        return;
      }
      if (!isValidPhone(phone)) {
        setAuthInputInvalid(phoneInput, true);
        setAuthFeedback("auth-signup-feedback", strings.errInvalidPhone, "error");
        phoneInput?.focus();
        return;
      }
      if (!isValidEmail(email)) {
        setAuthInputInvalid(emailInput, true);
        setAuthFeedback("auth-signup-feedback", strings.errInvalidEmail, "error");
        emailInput?.focus();
        return;
      }
      if (!isValidPassword(password)) {
        setAuthInputInvalid(passwordInput, true);
        setAuthFeedback("auth-signup-feedback", strings.errPasswordMin, "error");
        passwordInput?.focus();
        return;
      }
      if (password !== confirm) {
        setAuthInputInvalid(confirmInput, true);
        setAuthFeedback("auth-signup-feedback", strings.errPasswordMismatch, "error");
        confirmInput?.focus();
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        const offlineErr = createAuthError({
          code: "AUTH_NETWORK_OFFLINE",
          userMessage: strings.errAuthOffline,
          developerMessage: "[signup:preflight] Browser reports navigator.onLine === false"
        });
        window.RestoQRErrorReporter?.reportError(offlineErr, {
          feature: "auth-signup-send-otp",
          stage: "preflight",
          language: activeLanguage
        });
        setAuthFeedback("auth-signup-feedback", offlineErr.userMessage, "error");
        return;
      }

      if (!window.RestoQRSupabase || typeof window.RestoQRSupabase.sendOtpEmail !== "function") {
        const sdkErr = createAuthError({
          code: "AUTH_SDK_UNAVAILABLE",
          userMessage: strings.errSignupFailed,
          developerMessage: "[signup:preflight] window.RestoQRSupabase.sendOtpEmail is unavailable"
        });
        window.RestoQRErrorReporter?.reportError(sdkErr, {
          feature: "auth-signup-send-otp",
          stage: "preflight",
          language: activeLanguage
        });
        setAuthFeedback("auth-signup-feedback", sdkErr.userMessage, "error");
        return;
      }

      setSignupFormLoading(true);
      setAuthFeedback("auth-signup-feedback", "");
      let stage = "check_email_exists";

      try {
        if (window.RestoQRSupabase && typeof window.RestoQRSupabase.checkEmailExists === "function") {
          const exists = await window.RestoQRSupabase.checkEmailExists(email);
          if (exists) {
            throw createAuthError({
              code: "AUTH_EMAIL_ALREADY_EXISTS",
              userMessage: strings.errEmailAlreadyExists,
              developerMessage: "[signup:check_email_exists] Email already registered in auth.users",
              endpoint: "rpc/check_email_exists"
            });
          }
        }

        stage = "send_otp";
        await window.RestoQRSupabase.sendOtpEmail(email);

        pendingSignupData = { username, phone, email, password };
        configureVerifyCodeScreen({ mode: "signup", email });
        window.location.hash = "#verify-code";
        window.setTimeout(() => {
          document.getElementById("auth-otp-1")?.focus();
        }, 80);
      } catch (error) {
        const normalized = normalizeOtpError(error, stage);
        window.RestoQRErrorReporter?.reportError(normalized, {
          feature: "auth-signup-send-otp",
          stage,
          language: activeLanguage
        });
        setAuthFeedback("auth-signup-feedback", normalized.userMessage, "error");
      } finally {
        setSignupFormLoading(false);
      }
    });
  }

  const forgotForm = document.getElementById("auth-forgot-form");
  if (forgotForm) {
    forgotForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const strings = authStrings();
      const emailInput = document.getElementById("auth-forgot-email");
      const submitBtn = document.getElementById("auth-forgot-submit");
      const submitLabel = document.getElementById("auth-forgot-submit-label");
      const spinner = submitBtn ? submitBtn.querySelector(".auth-btn-spinner") : null;
      const btnIcon = submitBtn ? submitBtn.querySelector(".auth-btn-icon") : null;
      const email = emailInput?.value.trim().toLowerCase() || "";
      clearFormInvalidStates(forgotForm);

      if (!isValidEmail(email)) {
        setAuthInputInvalid(emailInput, true);
        setAuthFeedback("auth-forgot-feedback", strings.errInvalidEmail, "error");
        emailInput?.focus();
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setAuthFeedback("auth-forgot-feedback", strings.errAuthOffline, "error");
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      if (spinner) spinner.hidden = false;
      if (btnIcon) btnIcon.hidden = true;
      if (submitLabel) submitLabel.textContent = strings.sendingCodeBtn;
      setAuthFeedback("auth-forgot-feedback", "");

      let stage = "check_email_exists";
      try {
        if (window.RestoQRSupabase && typeof window.RestoQRSupabase.checkEmailExists === "function") {
          const exists = await window.RestoQRSupabase.checkEmailExists(email);
          if (!exists) {
            throw createAuthError({
              code: "AUTH_EMAIL_NOT_FOUND",
              userMessage: strings.errEmailNotFound,
              developerMessage: "[forgot-password:check_email_exists] No account found for submitted email",
              endpoint: "rpc/check_email_exists"
            });
          }
        }

        stage = "send_otp";
        await window.RestoQRSupabase.sendOtpEmail(email);

        authResetEmail = email;
        authResetVerified = false;
        authResetOrigin = "forgot";
        configureVerifyCodeScreen({ mode: "forgot", email });
        window.location.hash = "#verify-code";
        window.setTimeout(() => {
          document.getElementById("auth-otp-1")?.focus();
        }, 80);
      } catch (error) {
        const normalized = normalizeOtpError(error, stage);
        window.RestoQRErrorReporter?.reportError(normalized, {
          feature: "auth-forgot-password",
          stage,
          language: activeLanguage
        });
        setAuthFeedback("auth-forgot-feedback", normalized.userMessage, "error");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (spinner) spinner.hidden = true;
        if (btnIcon) btnIcon.hidden = false;
        if (submitLabel) submitLabel.textContent = strings.sendCodeBtn;
      }
    });
  }

  const verifyForm = document.getElementById("auth-verify-form");
  if (verifyForm) {
    verifyForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (signupInProgress) {
        return;
      }

      const strings = authStrings();
      const inputs = Array.from(document.querySelectorAll("#auth-otp-group .auth-otp-input"));
      const code = inputs.map((el) => el.value.trim()).join("");
      if (code.length < inputs.length) {
        setAuthFeedback("auth-verify-feedback", strings.errIncompleteOtp, "error");
        return;
      }

      if (verifyFlowMode !== "signup") {
        if (!authResetEmail) {
          setAuthFeedback("auth-verify-feedback", strings.errInvalidEmail, "error");
          window.setTimeout(() => {
            window.location.hash = "#forgot-password";
          }, 1000);
          return;
        }
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          setAuthFeedback("auth-verify-feedback", strings.errAuthOffline, "error");
          return;
        }
        signupInProgress = true;
        setVerifyFormLoading(true, strings.verifyingCodeBtn);
        setAuthFeedback("auth-verify-feedback", "");
        try {
          await window.RestoQRSupabase.verifyOtpCode(authResetEmail, code);
          authResetVerified = true;
          inputs.forEach((el) => {
            el.value = "";
          });
          configureResetPasswordScreen(authResetOrigin);
          window.location.hash = "#reset-password";
          window.setTimeout(() => {
            document.getElementById("auth-reset-password")?.focus();
          }, 80);
        } catch (error) {
          const normalized = normalizeOtpError(error, "verify_otp");
          window.RestoQRErrorReporter?.reportError(normalized, {
            feature: "auth-forgot-verify",
            stage: "verify_otp",
            language: activeLanguage
          });
          setAuthFeedback("auth-verify-feedback", normalized.userMessage, "error");
        } finally {
          signupInProgress = false;
          setVerifyFormLoading(false);
        }
        return;
      }

      if (!pendingSignupData) {
        const expiredErr = createAuthError({
          code: "AUTH_SIGNUP_SESSION_EXPIRED",
          userMessage: strings.errSignupSessionExpired,
          developerMessage: "[signup:verify_preflight] pendingSignupData is null (user likely reloaded on #verify-code)"
        });
        window.RestoQRErrorReporter?.reportError(expiredErr, {
          feature: "auth-signup-verify",
          stage: "verify_preflight",
          language: activeLanguage
        });
        setAuthFeedback("auth-verify-feedback", expiredErr.userMessage, "error");
        window.setTimeout(() => {
          window.location.hash = "#signup";
        }, 1200);
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        const offlineErr = createAuthError({
          code: "AUTH_NETWORK_OFFLINE",
          userMessage: strings.errAuthOffline,
          developerMessage: "[signup:verify_preflight] Browser reports navigator.onLine === false"
        });
        window.RestoQRErrorReporter?.reportError(offlineErr, {
          feature: "auth-signup-verify",
          stage: "verify_preflight",
          language: activeLanguage
        });
        setAuthFeedback("auth-verify-feedback", offlineErr.userMessage, "error");
        return;
      }

      signupInProgress = true;
      setVerifyFormLoading(true, strings.verifyingCodeBtn);
      setAuthFeedback("auth-verify-feedback", "");
      let stage = "verify_otp";

      try {
        // Step 1: Verify 4-digit OTP via verify_otp Edge Function
        await window.RestoQRSupabase.verifyOtpCode(pendingSignupData.email, code);

        // Step 2: Create Supabase Auth account (email & password)
        stage = "supabase_auth_signup";
        setVerifyFormLoading(true, strings.creatingAccountBtn);
        let authResult = await window.RestoQRSupabase.signUpWithEmailPassword({
          email: pendingSignupData.email,
          password: pendingSignupData.password,
          fullName: pendingSignupData.username,
          phone: pendingSignupData.phone
        });

        let session = authResult && authResult.session ? authResult.session : null;
        let user = authResult && authResult.user ? authResult.user : (session ? session.user : null);

        if (!user || !user.id) {
          throw createAuthError({
            code: "AUTH_SIGNUP_NO_USER",
            userMessage: strings.errSignupFailed,
            developerMessage: "[signup:supabase_auth_signup] signUp resolved without a user object"
          });
        }

        // Supabase returns empty identities[] when email is already registered under obfuscated signup
        if (Array.isArray(user.identities) && user.identities.length === 0) {
          throw createAuthError({
            code: "AUTH_EMAIL_ALREADY_EXISTS",
            userMessage: strings.errEmailAlreadyExists,
            developerMessage: `[signup:supabase_auth_signup] signUp returned empty identities[] for existing account (user.id=${user.id})`,
            endpoint: "auth/v1/signup"
          });
        }

        // Ensure an active session exists before calling login_customer RPC
        if (!session || !session.access_token) {
          stage = "supabase_auth_signin_after_signup";
          const signInRes = await window.RestoQRSupabase.signInWithEmailPassword({
            email: pendingSignupData.email,
            password: pendingSignupData.password
          });
          session = signInRes && signInRes.session ? signInRes.session : null;
          user = (signInRes && signInRes.user) || user;
        }

        // Step 3: Create public.users profile via sign_in_customer RPC
        stage = "sign_in_customer_rpc";
        const createdProfile = await window.RestoQRSupabase.signInCustomer({
          id: user.id,
          userName: pendingSignupData.username,
          email: pendingSignupData.email,
          phone: pendingSignupData.phone
        });

        // Step 4: Hydrate full customer data via login_customer RPC
        stage = "login_customer_rpc";
        let customerRow = null;
        try {
          customerRow = await window.RestoQRSupabase.loginCustomer();
        } catch (loginRpcErr) {
          const normalizedLoginRpc = normalizeOtpError(loginRpcErr, "login_customer_rpc");
          window.RestoQRErrorReporter?.reportError(normalizedLoginRpc, {
            feature: "auth-signup-verify",
            stage: "login_customer_rpc",
            fallbackUsed: Boolean(createdProfile && createdProfile.id),
            language: activeLanguage
          });
          if (!createdProfile || !createdProfile.id) {
            throw normalizedLoginRpc;
          }
          customerRow = createdProfile;
        }

        if (!customerRow || !customerRow.id) {
          customerRow = createdProfile;
        }
        if (!customerRow || !customerRow.id) {
          throw createAuthError({
            code: "AUTH_PROFILE_NOT_FOUND",
            userMessage: strings.errProfileNotFound,
            developerMessage: `[signup:login_customer_rpc] Neither sign_in_customer nor login_customer returned a profile row for user.id=${user.id}`,
            endpoint: "rpc/login_customer"
          });
        }

        const finalId = (customerRow && customerRow.id) || user.id;
        const finalName = (customerRow && customerRow.user_name) || pendingSignupData.username;
        const finalEmail = (customerRow && customerRow.email) || pendingSignupData.email;
        const finalPhone = (customerRow && customerRow.phone) || pendingSignupData.phone;
        const finalCreatedAt = (customerRow && customerRow.created_at) || "";

        // Step 5: Store in localStorage, update header button, clear pending state & show Account Created screen
        pendingGoogleUser = null;
        pendingSignupData = null;
        clearOAuthOrigin();
        inputs.forEach((el) => {
          el.value = "";
        });

        setAuthUser({
          id: finalId,
          isGuest: false,
          firstName: extractFirstName(finalName, finalEmail),
          fullName: finalName,
          email: finalEmail,
          phone: finalPhone,
          createdAt: finalCreatedAt,
          provider: "email"
        });

        window.location.hash = "#account-created";
      } catch (error) {
        const normalized = normalizeOtpError(error, stage);
        window.RestoQRErrorReporter?.reportError(normalized, {
          feature: "auth-signup-verify",
          stage,
          language: activeLanguage
        });
        setAuthFeedback("auth-verify-feedback", normalized.userMessage, "error");
      } finally {
        signupInProgress = false;
        setVerifyFormLoading(false);
      }
    });
  }

  const resendBtn = document.getElementById("auth-resend-code");
  if (resendBtn) {
    resendBtn.addEventListener("click", async () => {
      if (otpResendInProgress || otpResendRemaining > 0) {
        return;
      }
      const strings = authStrings();
      const targetEmail = verifyFlowMode === "signup" && pendingSignupData
        ? pendingSignupData.email
        : authResetEmail;

      if (!targetEmail) {
        setAuthFeedback("auth-verify-feedback", strings.errInvalidEmail, "error");
        return;
      }

      otpResendInProgress = true;
      updateOtpResendButtonUI();
      try {
        await window.RestoQRSupabase.sendOtpEmail(targetEmail);
        otpResendTries += 1;
        setAuthFeedback("auth-verify-feedback", strings.msgCodeResent(targetEmail), "success");
        otpResendInProgress = false;
        startOtpResendCooldown();
      } catch (error) {
        const normalized = normalizeOtpError(error, "send_otp");
        window.RestoQRErrorReporter?.reportError(normalized, {
          feature: "auth-resend-otp",
          stage: "send_otp",
          language: activeLanguage
        });
        setAuthFeedback("auth-verify-feedback", normalized.userMessage, "error");
        otpResendInProgress = false;
        updateOtpResendButtonUI();
      }
    });
  }

  const resetForm = document.getElementById("auth-reset-form");
  if (resetForm) {
    resetForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (resetPasswordInProgress) {
        return;
      }
      const strings = authStrings();
      const passInput = document.getElementById("auth-reset-password");
      const confirmInput = document.getElementById("auth-reset-confirm");
      const submitBtn = document.getElementById("auth-reset-submit");
      const submitLabel = document.getElementById("auth-reset-submit-label");
      const spinner = submitBtn ? submitBtn.querySelector(".auth-btn-spinner") : null;
      const nextPassword = passInput?.value || "";
      const confirmPassword = confirmInput?.value || "";
      clearFormInvalidStates(resetForm);

      if (!isValidPassword(nextPassword)) {
        setAuthInputInvalid(passInput, true);
        setAuthFeedback("auth-reset-feedback", strings.errShortNewPassword, "error");
        passInput?.focus();
        return;
      }
      if (nextPassword !== confirmPassword) {
        setAuthInputInvalid(confirmInput, true);
        setAuthFeedback("auth-reset-feedback", strings.errPasswordMismatch, "error");
        confirmInput?.focus();
        return;
      }
      if (!authResetEmail || !authResetVerified) {
        setAuthFeedback("auth-reset-feedback", strings.errInvalidEmail, "error");
        window.setTimeout(() => {
          window.location.hash = "#forgot-password";
        }, 1000);
        return;
      }
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setAuthFeedback("auth-reset-feedback", strings.errAuthOffline, "error");
        return;
      }
      if (!window.RestoQRSupabase || typeof window.RestoQRSupabase.changePassword !== "function") {
        setAuthFeedback("auth-reset-feedback", strings.errAuthUnexpected, "error");
        return;
      }

      resetPasswordInProgress = true;
      if (submitBtn) submitBtn.disabled = true;
      if (spinner) spinner.hidden = false;
      if (submitLabel) submitLabel.textContent = strings.savingBtn || strings.changePasswordBtn;
      setAuthFeedback("auth-reset-feedback", "");

      try {
        await window.RestoQRSupabase.changePassword(authResetEmail, nextPassword);
        const completedOrigin = authResetOrigin;
        authResetEmail = "";
        authResetVerified = false;
        authResetOrigin = "forgot";
        if (passInput) passInput.value = "";
        if (confirmInput) confirmInput.value = "";
        configurePasswordChangedScreen(completedOrigin);
        window.location.hash = "#password-changed";
      } catch (error) {
        const normalized = normalizeOtpError(error, "change_password");
        window.RestoQRErrorReporter?.reportError(normalized, {
          feature: "auth-reset-password",
          stage: "change_password",
          language: activeLanguage
        });
        setAuthFeedback("auth-reset-feedback", normalized.userMessage, "error");
      } finally {
        resetPasswordInProgress = false;
        if (submitBtn) submitBtn.disabled = false;
        if (spinner) spinner.hidden = true;
        if (submitLabel) submitLabel.textContent = strings.changePasswordBtn;
      }
    });
  }

  document.querySelectorAll(".auth-page .auth-input").forEach((input) => {
    input.addEventListener("input", () => {
      if (input.classList.contains("is-invalid")) {
        setAuthInputInvalid(input, false);
      }
    });
  });

  // Restore Google button state if user hits browser Back from Google OAuth (bfcache)
  window.addEventListener("pageshow", (event) => {
    resetGoogleAuthButtons();
    if (event.persisted) {
      clearOAuthOrigin();
    }
  });

  // Subscribe to Supabase Auth state changes & run initial OAuth callback / session check
  if (window.RestoQRSupabase && typeof window.RestoQRSupabase.getAuthClient === "function") {
    const client = window.RestoQRSupabase.getAuthClient();
    if (client && client.auth && typeof client.auth.onAuthStateChange === "function") {
      client.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_IN") {
          if (!emailLoginInProgress && !signupInProgress) {
            resolveSupabaseAuthSession({ forceNavigate: false });
          }
        } else if (event === "SIGNED_OUT") {
          pendingGoogleUser = null;
        }
      });
    }
  }
  resolveSupabaseAuthSession();
}

function getUserInitials(fullName, email = "") {
  const cleaned = String(fullName || "").trim();
  if (cleaned) {
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return cleaned.slice(0, 2).toUpperCase();
  }
  const emailToken = String(email || "").split("@")[0] || "U";
  return emailToken.slice(0, 2).toUpperCase();
}

function renderProfilePage() {
  const user = getAuthUser();
  if (!user || user.isGuest) {
    return;
  }
  const strings = authStrings();
  const fullName = user.fullName || user.firstName || "";
  const email = user.email || "";
  const phone = user.phone || "";
  const isGoogle = String(user.provider || "").toLowerCase() === "google";

  const avatarEl = document.getElementById("profile-avatar");
  const nameEl = document.getElementById("profile-display-name");
  const emailEl = document.getElementById("profile-display-email");
  const mailIcon = document.getElementById("profile-signin-icon-mail");
  const googleIcon = document.getElementById("profile-signin-icon-google");
  const providerEl = document.getElementById("profile-signin-provider");
  const descEl = document.getElementById("profile-signin-desc");
  const changePwdLink = document.getElementById("profile-change-password-link");
  const emailInput = document.getElementById("profile-email-input");
  const usernameInput = document.getElementById("profile-username-input");
  const phoneInput = document.getElementById("profile-phone-input");

  if (avatarEl) avatarEl.textContent = getUserInitials(fullName, email);
  if (nameEl) nameEl.textContent = fullName || extractFirstName("", email);
  if (emailEl) emailEl.textContent = email;

  if (mailIcon) mailIcon.hidden = isGoogle;
  if (googleIcon) googleIcon.hidden = !isGoogle;
  if (providerEl) {
    providerEl.textContent = isGoogle
      ? (strings.profileProviderGoogle || "Google")
      : (strings.profileProviderEmail || "Email & Password");
  }
  if (descEl) {
    descEl.textContent = isGoogle
      ? (strings.profileProviderGoogleDesc || "You signed in using your Google account.")
      : (strings.profileProviderEmailDesc || "You signed in using your email address and password.");
  }
  if (changePwdLink) {
    changePwdLink.hidden = isGoogle;
  }

  if (emailInput) emailInput.value = email;
  if (usernameInput) usernameInput.value = fullName;
  if (phoneInput) phoneInput.value = phone;

  const form = document.getElementById("profile-form");
  clearFormInvalidStates(form);
  setAuthFeedback("profile-feedback", "");
  updateProfileDirtyState();
}

function updateProfileDirtyState() {
  const user = getAuthUser();
  const usernameInput = document.getElementById("profile-username-input");
  const phoneInput = document.getElementById("profile-phone-input");
  const resetBtn = document.getElementById("profile-reset-btn");
  const saveBtn = document.getElementById("profile-save-btn");
  if (!resetBtn && !saveBtn) {
    return;
  }
  if (!user || user.isGuest) {
    if (resetBtn) resetBtn.disabled = true;
    if (saveBtn) saveBtn.disabled = true;
    return;
  }
  const savedName = (user.fullName || user.firstName || "").trim();
  const savedPhone = (user.phone || "").trim();
  const currentName = (usernameInput ? usernameInput.value : "").trim();
  const currentPhone = (phoneInput ? phoneInput.value : "").trim();
  const isClean = currentName === savedName && currentPhone === savedPhone;
  if (resetBtn) resetBtn.disabled = isClean;
  if (saveBtn) saveBtn.disabled = isClean;
}

function bindProfileControls() {
  const form = document.getElementById("profile-form");
  const resetBtn = document.getElementById("profile-reset-btn");
  const changePwdLink = document.getElementById("profile-change-password-link");
  const deleteBtn = document.getElementById("profile-delete-btn");
  const deleteDialog = document.getElementById("delete-account-dialog");
  const deleteConfirmBtn = document.getElementById("delete-account-confirm");
  let profileSaveInProgress = false;
  let deleteAccountInProgress = false;

  if (deleteBtn && deleteDialog && !deleteBtn.dataset.boundProfile) {
    deleteBtn.dataset.boundProfile = "true";
    deleteBtn.addEventListener("click", () => {
      setAuthFeedback("delete-account-feedback", "");
      deleteDialog.showModal();
      if (typeof animateDialog === "function") {
        animateDialog(deleteDialog);
      }
    });

    deleteDialog.addEventListener("click", (event) => {
      if (event.target === deleteDialog && !deleteAccountInProgress) {
        deleteDialog.close();
      }
    });
  }

  if (deleteConfirmBtn && deleteDialog && !deleteConfirmBtn.dataset.boundProfile) {
    deleteConfirmBtn.dataset.boundProfile = "true";
    deleteConfirmBtn.addEventListener("click", async () => {
      if (deleteAccountInProgress) {
        return;
      }
      const user = getAuthUser();
      if (!user || user.isGuest || !user.id) {
        deleteDialog.close();
        return;
      }
      const strings = authStrings();
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setAuthFeedback("delete-account-feedback", strings.errAuthOffline, "error");
        return;
      }
      deleteAccountInProgress = true;
      deleteConfirmBtn.disabled = true;
      setAuthFeedback("delete-account-feedback", "");
      try {
        if (window.RestoQRSupabase && typeof window.RestoQRSupabase.deleteUserAccount === "function") {
          await window.RestoQRSupabase.deleteUserAccount(user.id);
        }
        if (window.RestoQRSupabase && typeof window.RestoQRSupabase.signOutSupabase === "function") {
          await window.RestoQRSupabase.signOutSupabase().catch(() => {});
        }
        pendingGoogleUser = null;
        clearOAuthOrigin();
        setAuthUser(null);
        deleteDialog.close();
        window.location.hash = "#top";
      } catch (error) {
        setAuthFeedback(
          "delete-account-feedback",
          error?.message || strings.profileDeleteError || strings.errAuthUnexpected,
          "error"
        );
      } finally {
        deleteAccountInProgress = false;
        deleteConfirmBtn.disabled = false;
      }
    });
  }

  if (resetBtn && !resetBtn.dataset.boundProfile) {
    resetBtn.dataset.boundProfile = "true";
    resetBtn.addEventListener("click", () => {
      renderProfilePage();
    });
  }

  if (changePwdLink && !changePwdLink.dataset.boundProfile) {
    changePwdLink.dataset.boundProfile = "true";
    let sendingProfileOtp = false;
    changePwdLink.addEventListener("click", async () => {
      if (sendingProfileOtp) {
        return;
      }
      const user = getAuthUser();
      if (!user || user.isGuest || !user.email || String(user.provider || "").toLowerCase() === "google") {
        return;
      }
      const strings = authStrings();
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setAuthFeedback("profile-feedback", strings.errAuthOffline, "error");
        return;
      }
      const labelEl = document.getElementById("profile-change-password-label");
      sendingProfileOtp = true;
      changePwdLink.disabled = true;
      if (labelEl) {
        labelEl.textContent = strings.sendingCodeBtn || "Sending code…";
      }
      setAuthFeedback("profile-feedback", "");

      try {
        await window.RestoQRSupabase.sendOtpEmail(user.email);
        authResetEmail = user.email.trim().toLowerCase();
        authResetVerified = false;
        authResetOrigin = "profile";
        configureVerifyCodeScreen({ mode: "profile", email: authResetEmail });
        window.location.hash = "#verify-code";
        window.setTimeout(() => {
          document.getElementById("auth-otp-1")?.focus();
        }, 80);
      } catch (error) {
        const normalized = normalizeOtpError(error, "send_otp");
        setAuthFeedback("profile-feedback", normalized.userMessage, "error");
      } finally {
        sendingProfileOtp = false;
        changePwdLink.disabled = false;
        if (labelEl) {
          labelEl.textContent = strings.profileChangePasswordLink || "Change password";
        }
      }
    });
  }

  if (form && !form.dataset.boundProfile) {
    form.dataset.boundProfile = "true";
    form.querySelectorAll(".profile-input").forEach((input) => {
      input.addEventListener("input", () => {
        if (input.classList.contains("is-invalid")) {
          setAuthInputInvalid(input, false);
        }
        updateProfileDirtyState();
      });
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (profileSaveInProgress) {
        return;
      }
      const user = getAuthUser();
      if (!user || user.isGuest || !user.id) {
        window.location.hash = "#login";
        return;
      }

      const strings = authStrings();
      const usernameInput = document.getElementById("profile-username-input");
      const phoneInput = document.getElementById("profile-phone-input");
      const saveBtn = document.getElementById("profile-save-btn");
      const saveLabel = document.getElementById("profile-save-label");
      const spinner = saveBtn ? saveBtn.querySelector(".auth-btn-spinner") : null;
      const saveIcon = saveBtn ? saveBtn.querySelector(".profile-save-icon") : null;

      const nextName = usernameInput?.value.trim() || "";
      const nextPhone = phoneInput?.value.trim() || "";
      const savedName = (user.fullName || user.firstName || "").trim();
      const savedPhone = (user.phone || "").trim();
      if (nextName === savedName && nextPhone === savedPhone) {
        updateProfileDirtyState();
        return;
      }
      clearFormInvalidStates(form);

      if (nextName.length < 2) {
        setAuthInputInvalid(usernameInput, true);
        setAuthFeedback("profile-feedback", strings.errShortUsername, "error");
        usernameInput?.focus();
        return;
      }
      if (!isValidPhone(nextPhone)) {
        setAuthInputInvalid(phoneInput, true);
        setAuthFeedback("profile-feedback", strings.errInvalidPhone, "error");
        phoneInput?.focus();
        return;
      }
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setAuthFeedback("profile-feedback", strings.errAuthOffline, "error");
        return;
      }

      profileSaveInProgress = true;
      if (saveBtn) saveBtn.disabled = true;
      if (spinner) spinner.hidden = false;
      if (saveIcon) saveIcon.hidden = true;
      if (saveLabel) saveLabel.textContent = strings.savingBtn || strings.profileSaveBtn || "Saving…";
      setAuthFeedback("profile-feedback", "");

      try {
        let updatedRow = null;
        if (window.RestoQRSupabase && typeof window.RestoQRSupabase.signInCustomer === "function") {
          updatedRow = await window.RestoQRSupabase.signInCustomer({
            id: user.id,
            userName: nextName,
            email: user.email,
            phone: nextPhone
          });
        }

        const finalName = (updatedRow && updatedRow.user_name) || nextName;
        const finalPhone = (updatedRow && updatedRow.phone) || nextPhone;

        setAuthUser({
          id: user.id,
          isGuest: false,
          firstName: extractFirstName(finalName, user.email),
          fullName: finalName,
          email: user.email,
          phone: finalPhone,
          createdAt: (updatedRow && updatedRow.created_at) || user.createdAt || "",
          provider: user.provider || "email"
        });

        renderProfilePage();
        setAuthFeedback("profile-feedback", strings.profileSavedMsg || "Your account information has been updated.", "success");
      } catch (error) {
        setAuthFeedback(
          "profile-feedback",
          error?.message || strings.profileSaveError || strings.errAuthUnexpected,
          "error"
        );
      } finally {
        profileSaveInProgress = false;
        if (spinner) spinner.hidden = true;
        if (saveIcon) saveIcon.hidden = false;
        if (saveLabel) saveLabel.textContent = strings.profileSaveBtn || "Save Changes";
        updateProfileDirtyState();
      }
    });
  }
}
