"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { inr } from "@/lib/utils";
import { prefersReducedMotion } from "./useScrollProgress";
import styles from "./landing.module.css";

type Hook = { name: string; place: string; price: number | null };

/**
 * The signature move: a paper price tag on a string.
 * It hops onto whichever exhibit ([data-hook]) is nearest the middle of the screen, rewrites
 * itself, and swings with scroll speed. Its day stepper works out price × days. On the last
 * section it ties itself to the blank "Your item" card.
 */
export default function PriceTag({ rootRef }: { rootRef: RefObject<HTMLElement | null> }) {
  const tagRef = useRef<HTMLDivElement>(null);
  const [hook, setHook] = useState<Hook | null>(null);
  const [visible, setVisible] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const [days, setDays] = useState(3);
  const spin = useRef(0); // angular velocity, nudged by the day buttons

  useEffect(() => {
    const root = rootRef.current, tag = tagRef.current;
    if (!root || !tag) return;
    const reduce = prefersReducedMotion();
    let current: Element | null = null;
    let shown = false;
    let x = -999, y = -999, angle = 0, lastY = window.scrollY, lastX = 0, frame = 0;
    let swapTimer: ReturnType<typeof setTimeout> | undefined;

    const read = (el: Element): Hook => ({
      name: el.getAttribute("data-name") ?? "",
      place: el.getAttribute("data-place") ?? "",
      price: el.getAttribute("data-hook") === "yours" ? null : Number(el.getAttribute("data-price")),
    });

    // The hook nearest the centre of the screen, ignoring anything outside the middle band.
    const pick = () => {
      let best: Element | null = null, bestD = Infinity;
      const vw = window.innerWidth, vh = window.innerHeight;
      root.querySelectorAll("[data-hook]").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.right < 0 || r.left > vw || r.bottom < vh * 0.2 || r.top > vh * 0.8) return;
        const d = Math.abs(r.left + r.width / 2 - vw / 2) + Math.abs(r.top - vh * 0.3) * 0.3;
        if (d < bestD) { bestD = d; best = el; }
      });
      return best as Element | null;
    };

    const loop = () => {
      const h = pick();
      if (h && h !== current) {
        current = h;
        if (reduce) setHook(read(h));
        else {
          setSwapping(true);
          clearTimeout(swapTimer);
          swapTimer = setTimeout(() => { setHook(read(h)); setSwapping(false); }, 170);
        }
      }
      if (!!h !== shown) { shown = !!h; setVisible(shown); }

      if (h) {
        const nail = h.querySelector("[data-nail]") ?? h.firstElementChild ?? h;
        const r = nail.getBoundingClientRect();
        const hx = r.left + r.width / 2 - tag.offsetWidth / 2;
        const hy = r.top + r.height / 2;
        if (x < -900 || reduce) { x = hx; y = hy; }
        x += (hx - x) * 0.16;
        y += (hy - y) * 0.16;
        if (!reduce) {
          spin.current += -(hx - lastX) * 0.0009 + (window.scrollY - lastY) * 0.0004;
          spin.current += -angle * 0.06;
          spin.current *= 0.88;
          angle = Math.max(-0.5, Math.min(0.5, angle + spin.current));
        }
        lastX = hx;
        tag.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${angle.toFixed(4)}rad)`;
      }
      lastY = window.scrollY;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(swapTimer);
    };
  }, [rootRef]);

  const dayWord = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
  const change = (d: number) => {
    setDays((n) => Math.min(30, Math.max(1, n + d)));
    spin.current += d > 0 ? -0.04 : 0.04;
  };

  return (
    <div
      ref={tagRef}
      className={`${styles.tag} ${visible ? styles.tagOn : ""} ${swapping ? styles.tagSwapping : ""}`}
      role="group"
      aria-label="Rent calculator"
      aria-hidden={!visible}
    >
      <span className={styles.tagString} aria-hidden />
      <div className={styles.tagCard}>
        <div className={styles.tagSwap}>
          <p className={styles.tagName}>{hook?.name}</p>
          <p className={styles.tagPlace}>{hook?.place}</p>
          <p className={styles.tagPrice}>
            {hook?.price != null ? inr(hook.price) : "Your price"} <small>a day</small>
          </p>
        </div>
        <div className={styles.tagDays}>
          <button type="button" onClick={() => change(-1)} aria-label="One day fewer" tabIndex={visible ? 0 : -1}>
            −
          </button>
          <span aria-live="polite">{dayWord(days)}</span>
          <button type="button" onClick={() => change(1)} aria-label="One day more" tabIndex={visible ? 0 : -1}>
            +
          </button>
        </div>
        <p className={`${styles.tagTotal} ${styles.tagSwap}`}>
          {hook?.price != null ? `${inr(hook.price * days)} for ${dayWord(days)}` : `Lent for ${dayWord(days)}, then back to you`}
        </p>
      </div>
    </div>
  );
}
