import { animate as animeAnimate } from "animejs";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function runAnime(
  targets: Element | Element[] | NodeListOf<Element> | string | null | undefined,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  params: Record<string, any>
) {
  if (prefersReducedMotion() || !targets) return null;
  if (Array.isArray(targets) && targets.length === 0) return null;
  try {
    return animeAnimate(targets, params);
  } catch {
    return null;
  }
}

export function animateDialogEntrance(dialog: HTMLDialogElement | null): void {
  if (!dialog) return;
  runAnime(dialog, {
    opacity: [0, 1],
    scale: [0.95, 1],
    y: [10, 0],
    duration: 240,
    ease: "out(3)"
  });
}

export function animateHeartPop(element: Element | null): void {
  if (!element) return;
  const icon = element.querySelector(".heart-icon") || element;
  runAnime(icon, {
    scale: [1, 1.28, 0.92, 1],
    duration: 280,
    ease: "out(3)"
  });
}

export function animateListEntrance(container: Element | null, selector = ":scope > *"): void {
  if (!container) return;
  const items = Array.from(container.querySelectorAll(selector));
  if (!items.length) return;
  runAnime(items, {
    opacity: [0, 1],
    y: [10, 0],
    delay: (_el: unknown, index: number) => Math.min(index * 32, 160),
    duration: 280,
    ease: "out(3)"
  });
}
