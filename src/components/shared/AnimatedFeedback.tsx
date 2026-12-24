"use client";

import { useEffect, useRef } from "react";
import { animateFeedback } from "@/lib/animations";

interface AnimatedFeedbackProps {
  message: string;
  tone?: "error" | "success";
  className?: string;
}

export function AnimatedFeedback({
  message,
  tone = "error",
  className = "auth-feedback"
}: AnimatedFeedbackProps) {
  const ref = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (message && ref.current) {
      animateFeedback(ref.current, tone);
    }
  }, [message, tone]);

  if (!message) return null;

  return (
    <p
      ref={ref}
      className={`${className} ${tone === "success" ? "is-success" : "is-error"}`}
      role="status"
      aria-live="polite"
    >
      {message}
    </p>
  );
}
