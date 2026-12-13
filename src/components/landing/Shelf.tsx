"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Item } from "@/lib/types";
import { inr } from "@/lib/utils";
import SafeImg from "@/components/ui/SafeImg";
import { NAV_H, prefersReducedMotion, useScrollProgress } from "./useScrollProgress";
import styles from "./landing.module.css";

/**
 * Act 3, the peak: real listings hung like exhibits on a gallery wall.
 * The stage pins and vertical scrolling slides the wall sideways. Each exhibit carries
 * data-hook attributes that the paper price tag reads when it hops onto it.
 */
export default function Shelf({ items }: { items: Item[] | null }) {
  const ref = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  useScrollProgress(ref);

  // The section is as tall as the sideways travel, so one pixel of scroll moves the wall one pixel.
  useEffect(() => {
    const section = ref.current, stage = stageRef.current, rail = railRef.current;
    if (!section || !stage || !rail) return;
    const size = () => {
      if (prefersReducedMotion()) return; // reduced motion: plain horizontal scroll, no pinning
      const travel = Math.max(0, rail.scrollWidth - stage.clientWidth);
      section.style.setProperty("--travel", String(travel));
      section.style.height = `${window.innerHeight - NAV_H + travel}px`;
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(rail);
    window.addEventListener("resize", size);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", size);
    };
  }, [items]);

  return (
    <section ref={ref} className={styles.shelf} aria-labelledby="shelf-title">
      <div ref={stageRef} className={styles.shelfStage}>
        <div ref={railRef} className={styles.rail}>
          <div className={styles.railLead}>
            <h2 id="shelf-title" className="font-display">On the shelf nearby.</h2>
            <p>
              Real listings on ShareSpot right now. The paper tag does the maths: change the days and it works out the
              total.
            </p>
          </div>

          {items === null
            ? Array.from({ length: 5 }, (_, i) => (
                <div key={i} className={styles.exhibit} aria-hidden>
                  <div className={styles.nail} data-nail />
                  <div className={`${styles.frame} animate-pulse`} />
                  <div className={styles.exhibitLabel}>
                    <div className="h-4 w-3/4 rounded bg-stone-300/60" />
                    <div className="mt-2 h-3 w-1/2 rounded bg-stone-300/40" />
                  </div>
                </div>
              ))
            : items.map((item) => (
                <article
                  key={item.id}
                  className={styles.exhibit}
                  data-hook=""
                  data-name={item.title}
                  data-place={item.city ?? ""}
                  data-price={item.price_per_day}
                >
                  <div className={styles.nail} data-nail aria-hidden />
                  <Link href={`/items/${item.id}`} className={styles.frame}>
                    <SafeImg src={item.images[0]} alt={item.title} className={styles.framePhoto} loading="eager" />
                    {!!item.bundle_contents?.length && (
                      <span className={styles.bundleBadge}>
                        Bundle · {item.bundle_contents.reduce((s, p) => s + p.qty, 0)} pcs
                      </span>
                    )}
                  </Link>
                  <div className={styles.exhibitLabel}>
                    <h3>
                      <Link href={`/items/${item.id}`}>{item.title}</Link>
                    </h3>
                    <p>
                      {item.categories?.icon} {item.categories?.name}
                      {item.city && ` · ${item.city}`}
                    </p>
                    <p className={styles.exhibitPrice}>{inr(item.price_per_day)} a day</p>
                  </div>
                </article>
              ))}

          <div className={styles.railEnd}>
            <p>Cameras, tents, tools, guitars and books. Homes and farm land by the day, and ready-made bundles for a party or a trip.</p>
            <Link href="/rent" className="btn mt-5 px-5 py-3 text-base">
              See everything
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
