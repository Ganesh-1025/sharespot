"use client";

import { useEffect, type RefObject } from "react";

/** Height of the sticky navbar. Pinned stages sit right under it. */
export const NAV_H = 57;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Pinned-section progress for a tall <section> that holds a sticky stage.
 *
 * While the stage is pinned, progress runs 0 → 1 and is written to the section as the CSS
 * variable `--p`, so CSS can drive transforms without React re-rendering on every scroll frame.
 * `onProgress` gets the same value for the few things CSS cannot do.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, onProgress?: (p: number) => void) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const run = rect.height - (window.innerHeight - NAV_H);
      const p = run > 0 ? Math.min(1, Math.max(0, (NAV_H - rect.top) / run)) : 0;
      el.style.setProperty("--p", p.toFixed(4));
      onProgress?.(p);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ref, onProgress]);
}
