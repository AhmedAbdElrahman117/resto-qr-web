"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useI18n } from "@/providers/I18nProvider";
import { useAuth, extractFirstName } from "@/providers/AuthProvider";
import {
  sendOtpEmail,
  signInCustomer,
  signUpWithEmailPassword,
  verifyOtpCode
} from "@/lib/supabase/auth";
import { animateOtpPop } from "@/lib/animations";
import { AnimatedFeedback } from "@/components/shared/AnimatedFeedback";

function getCooldownSeconds(attemptCount: number): number {
  if (attemptCount <= 2) return 30;
  if (attemptCount <= 4) return 60;
  if (attemptCount === 5) return 120;
  return 180;
}

export default function VerifyCodePage() {
  const router = useRouter();
  const { auth } = useI18n();
  const {
    verifyMode,
    resetEmail,
    setResetVerified,
    pendingSignupData,
    setPendingSignupData,
    setUser
  } = useAuth();

  const [digits, setDigits] = useState<string[]>(["", "", "", ""]);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: "error" | "success" } | null>(null);
  const [resendAttempts, setResendAttempts] = useState(1);
  const [cooldownLeft, setCooldownLeft] = useState(30);

  const inputsRef = useRef<Array<HTMLInputElement | null>>([null, null, null, null]);
  const targetEmail = verifyMode === "signup" ? pendingSignupData?.email || "" : resetEmail;

  useEffect(() => {
    document.title = `${auth.verifyTitle || "Check your email"} — RestoQR`;
    inputsRef.current[0]?.focus();
  }, [auth.verifyTitle]);

  // Progressive resend cooldown countdown
  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = setInterval(() => {
      setCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownLeft]);

  const submitCode = useCallback(
    async (code: string) => {
      if (verifying || !targetEmail) return;
      setVerifying(true);
      setFeedback(null);

      try {
        await verifyOtpCode(targetEmail, code);

        if (verifyMode === "signup" && pendingSignupData) {
          const { user: sbUser } = await signUpWithEmailPassword({
            email: pendingSignupData.email,
            password: pendingSignupData.password,
            fullName: pendingSignupData.username,
            phone: pendingSignupData.phone
          });
          if (sbUser) {
            const row = await signInCustomer({
              id: sbUser.id,
              userName: pendingSignupData.username,
              email: pendingSignupData.email,
              phone: pendingSignupData.phone
            }).catch(() => null);
            const finalName = row?.user_name?.trim() || pendingSignupData.username;
            setUser({
              id: sbUser.id,
              fullName: finalName,
              firstName: extractFirstName(finalName, pendingSignupData.email),
              email: pendingSignupData.email,
              phone: row?.phone?.trim() || pendingSignupData.phone,
              provider: "email",
              isGuest: false
            });
          }
          setPendingSignupData(null);
          router.replace("/account-created");
          return;
        }

        setResetVerified(true);
        router.replace("/reset-password");
      } catch (err) {
        setDigits(["", "", "", ""]);
        inputsRef.current[0]?.focus();
        setFeedback({
          text: err instanceof Error ? err.message : auth.errOtpInvalid || "Invalid code. Please try again.",
          type: "error"
        });
      } finally {
        setVerifying(false);
      }
    },
    [
      auth.errOtpInvalid,
      pendingSignupData,
      router,
      setPendingSignupData,
      setResetVerified,
      setUser,
      targetEmail,
      verifyMode,
      verifying
    ]
  );

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      setDigits((prev) => {
        const next = prev.slice();
        next[index] = "";
        return next;
      });
      return;
    }

    if (clean.length > 1) {
      const next = ["", "", "", ""];
      for (let i = 0; i < 4; i += 1) {
        next[i] = clean[i] || "";
        if (next[i]) animateOtpPop(inputsRef.current[i] || null);
      }
      setDigits(next);
      if (next.every((d) => d.length === 1)) {
        void submitCode(next.join(""));
      }
      return;
    }

    const next = digits.slice();
    next[index] = clean;
    setDigits(next);
    animateOtpPop(inputsRef.current[index] || null);
    if (index < 3) {
      inputsRef.current[index + 1]?.focus();
    } else if (next.every((d) => d.length === 1)) {
      void submitCode(next.join(""));
    }
  };

  const handleResend = async () => {
    if (cooldownLeft > 0 || resending || !targetEmail) return;
    setResending(true);
    setFeedback(null);
    try {
      await sendOtpEmail(targetEmail);
      const nextCount = resendAttempts + 1;
      setResendAttempts(nextCount);
      setCooldownLeft(getCooldownSeconds(nextCount));
      setFeedback({
        text:
          typeof auth.msgCodeResent === "function"
            ? auth.msgCodeResent(targetEmail)
            : "A new verification code was sent.",
        type: "success"
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : auth.errOtpSendFailed || "Couldn't send code.",
        type: "error"
      });
    } finally {
      setResending(false);
    }
  };

  const backHref = verifyMode === "signup" ? "/signup" : verifyMode === "profile" ? "/profile" : "/forgot-password";
  const backLabel =
    verifyMode === "signup"
      ? auth.backToSignUp || "Back to Sign Up"
      : verifyMode === "profile"
        ? auth.profileMenuLabel || "Profile"
        : auth.changeEmail || "Change email";

  return (
    <main className="auth-page" id="verify-code-page">
      <div className="auth-stack">
        <section className="auth-card auth-card-centered" aria-labelledby="auth-verify-title">
          <Link className="auth-back-link" href={backHref}>
            <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
            <span>{backLabel}</span>
          </Link>

          <header className="auth-header auth-header-with-icon">
            <div className="auth-icon-badge" aria-hidden="true">
              <span className="material-symbols-outlined">mark_email_read</span>
            </div>
            <div className="auth-header-copy">
              <h1 className="auth-title" id="auth-verify-title">{auth.verifyTitle || "Check your email"}</h1>
              <p className="auth-subtitle">
                {auth.verifySubtitle || "Enter the 4-digit verification code we sent to your inbox."}
              </p>
            </div>
          </header>

          <div className="auth-form auth-form-otp">
            <div className="auth-field auth-field-centered">
              <label className="auth-label auth-label-centered" htmlFor="auth-otp-1">
                {auth.verificationCodeLabel || "Verification code"}
              </label>
              <div className="auth-otp-group" dir="ltr" role="group" aria-label="4-digit verification code">
                {[0, 1, 2, 3].map((idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputsRef.current[idx] = el;
                    }}
                    className="auth-otp-input"
                    id={`auth-otp-${idx + 1}`}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    autoComplete={idx === 0 ? "one-time-code" : "off"}
                    placeholder="•"
                    aria-label={`Digit ${idx + 1}`}
                    disabled={verifying}
                    value={digits[idx] || ""}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && !digits[idx] && idx > 0) {
                        inputsRef.current[idx - 1]?.focus();
                      } else if (e.key === "ArrowLeft" && idx > 0) {
                        inputsRef.current[idx - 1]?.focus();
                      } else if (e.key === "ArrowRight" && idx < 3) {
                        inputsRef.current[idx + 1]?.focus();
                      }
                    }}
                  />
                ))}
              </div>
            </div>

            {feedback && <AnimatedFeedback message={feedback.text} tone={feedback.type} />}

            {verifying && (
              <p className="auth-verify-status" role="status" aria-live="polite">
                <span className="auth-btn-spinner auth-verify-spinner" aria-hidden="true" />
                <span>{auth.verifyingCodeBtn || "Verifying…"}</span>
              </p>
            )}
          </div>

          <p className="auth-footer-text">
            <span>{auth.didntReceiveCode || "Didn't receive the code?"}</span>{" "}
            <button
              className="auth-inline-link"
              type="button"
              disabled={cooldownLeft > 0 || resending}
              onClick={() => void handleResend()}
            >
              {cooldownLeft > 0
                ? `${auth.resendCodeBtn || "Resend code"} (${cooldownLeft}s)`
                : auth.resendCodeBtn || "Resend code"}
            </button>
          </p>
        </section>
      </div>
    </main>
  );
}
