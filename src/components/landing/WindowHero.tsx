"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import type { Item } from "@/lib/types";
import { inr } from "@/lib/utils";
import { prefersReducedMotion, useScrollProgress } from "./useScrollProgress";
import styles from "./landing.module.css";

// CC0 photo from the WordPress Photo Directory (wordpress.org/photos/photo/566a36999f):
// kites over rooftops and a water tank at sunset.
const CITY = "https://pd.w.org/2026/06/566a36999f3ec860.05214037";
const CITY_SRCSET = ["768x576 768w", "1024x768 1024w", "1536x1152 1536w", "2048x1536 2048w"]
  .map((s) => `${CITY}-${s.split(" ")[0]}.jpg ${s.split(" ")[1]}`)
  .join(", ");

// Fixed positions for the dust motes, so server and browser render the same markup.
const DUST = Array.from({ length: 22 }, (_, i) => ({
  left: 18 + ((i * 37) % 70),
  top: 14 + ((i * 53) % 62),
  delay: -((i * 1.7) % 14),
  dur: 11 + ((i * 3) % 9),
}));

/**
 * Act 1: looking out of a window at the city.
 * Four planes (city, wall with the window cut out, a hanging price tag, a money-plant up close)
 * move at different rates. Scrolling pushes the camera through the window; the pointer adds a
 * little parallax. The headline sits between the city and the wall.
 */
export default function WindowHero({ featured }: { featured: Item | null }) {
  const { user, loading } = useAuth();
  const ref = useRef<HTMLElement>(null);
  const [past, setPast] = useState(false);
  const onProgress = useCallback((p: number) => setPast(p > 0.42), []);
  useScrollProgress(ref, onProgress);

  // Pointer parallax, eased, only on devices with a real mouse.
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let tx = 0, ty = 0, cx = 0, cy = 0, frame = 0;
    const move = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const loop = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      el.style.setProperty("--mx", cx.toFixed(3));
      el.style.setProperty("--my", cy.toFixed(3));
      frame = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", move, { passive: true });
    frame = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);

  const cta = user ? { href: "/items/new", label: "List an item" } : { href: "/login?mode=signup", label: "Get started" };

  return (
    <section ref={ref} className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.heroStage}>
        <div className={`${styles.plane} ${styles.far}`} aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${CITY}-1536x1152.jpg`} srcSet={CITY_SRCSET} sizes="100vw" alt="" fetchPriority="high" />
        </div>

        <div className={styles.heroTitle}>
          <p className={styles.kicker}>ShareSpot</p>
          <h1 id="hero-title" className="font-display">
            Borrow more, buy&nbsp;less.
          </h1>
        </div>

        <div className={`${styles.plane} ${styles.wall}`} aria-hidden>
          <div className={styles.wallSurface} />
          <div className={styles.jamb} />
          <div className={styles.sill} />
        </div>

        {featured && (
          <div className={`${styles.plane} ${styles.subject}`} aria-hidden>
            <div className={styles.hangTag}>
              <span className={styles.hangString} />
              <div className={styles.hangCard}>
                <p className={styles.hangName}>{featured.title}</p>
                <p className={styles.hangPlace}>{featured.city}</p>
                <p className={styles.hangPrice}>
                  {inr(featured.price_per_day)} <small>a day</small>
                </p>
              </div>
            </div>
          </div>
        )}

        <div className={`${styles.plane} ${styles.fore}`} aria-hidden>
          <MoneyPlant />
        </div>

        <div className={styles.haze} aria-hidden />
        <div className={styles.dust} aria-hidden>
          {DUST.map((d, i) => (
            <span
              key={i}
              style={{ left: `${d.left}%`, top: `${d.top}%`, animationDelay: `${d.delay}s`, animationDuration: `${d.dur}s` }}
            />
          ))}
        </div>

        <div className={`${styles.heroCard} ${past ? styles.heroCardGone : ""}`}>
          <p>
            Rent the camera, the tent or the drill from someone a few streets away. Lend yours while it sits still.
          </p>
          <div className={`${styles.heroCtas} ${loading ? "opacity-0" : "opacity-100"}`}>
            <Link href={cta.href} className="btn px-5 py-3 text-base">
              {cta.label}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
            <Link href="/rent" className="btn-ghost px-5 py-3 text-base">
              Browse items
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Trailing money-plant up close to the lens: heart-shaped leaves on one curved stem, softly blurred. */
function MoneyPlant() {
  const leaves = [
    { x: 70, y: 250, r: -30, s: 1.25 },
    { x: 130, y: 205, r: 10, s: 1.05 },
    { x: 175, y: 260, r: 55, s: 1.15 },
    { x: 205, y: 170, r: -15, s: 0.9 },
    { x: 245, y: 215, r: 40, s: 0.85 },
    { x: 270, y: 140, r: 5, s: 0.7 },
    { x: 40, y: 175, r: -55, s: 1 },
  ];
  return (
    <svg viewBox="0 0 340 340" className={styles.plantSvg}>
      <defs>
        <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5f7b3c" />
          <stop offset="1" stopColor="#24361f" />
        </linearGradient>
        <linearGradient id="pot" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b8643a" />
          <stop offset="1" stopColor="#6e3018" />
        </linearGradient>
      </defs>
      <path d="M-20 300 C 60 240, 150 230, 290 120" stroke="#2c3d22" strokeWidth="5" fill="none" />
      {leaves.map((l, i) => (
        <path
          key={i}
          transform={`translate(${l.x} ${l.y}) rotate(${l.r}) scale(${l.s})`}
          d="M0 34 C -30 12, -34 -14, -16 -24 C -7 -29, -1 -22, 0 -14 C 1 -22, 7 -29, 16 -24 C 34 -14, 30 12, 0 34 Z"
          fill="url(#leaf)"
        />
      ))}
      <path d="M-30 290 L 150 290 L 128 360 L -10 360 Z" fill="url(#pot)" />
      <rect x="-34" y="280" width="190" height="18" rx="4" fill="#c97a4c" />
    </svg>
  );
}
