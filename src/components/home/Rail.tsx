"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * A titled row that scrolls sideways one screenful at a time.
 * The dots under it show, and jump to, each screenful. They hide when everything already fits.
 */
export default function Rail({ tone, title, text, href, linkLabel, extra, children }: {
  /** Background tint of the band, e.g. bg-panel. */
  tone: string;
  title: string;
  text: string;
  href: string;
  linkLabel: string;
  /** Shown between the title and the row, e.g. quick links. */
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const n = Math.max(1, Math.ceil((el.scrollWidth - 8) / el.clientWidth));
      const travel = el.scrollWidth - el.clientWidth;
      setPages(n);
      setPage(travel > 0 ? Math.round((el.scrollLeft / travel) * (n - 1)) : 0);
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, [children]);

  const go = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: (i / (pages - 1)) * (el.scrollWidth - el.clientWidth), behavior: still ? "auto" : "smooth" });
  };

  return (
    <section className={`bleed py-14 ${tone}`}>
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
          <p className="mt-1 text-sm text-stone-600">{text}</p>
        </div>
        <Link href={href} className="btn-ghost shrink-0 rounded-full">{linkLabel}</Link>
      </div>
      {extra}
      <div ref={ref} className="no-scrollbar bleed mt-3 flex snap-x scroll-px-[var(--gutter)] gap-3 overflow-x-auto pb-6 pt-2 sm:gap-4 [&>*]:!h-auto [&>*]:w-[46%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[31%] lg:[&>*]:w-[calc((100%-3rem)/4)] xl:[&>*]:w-[calc((100%-4rem)/5)] 2xl:[&>*]:w-[calc((100%-5rem)/6)]">
        {children}
      </div>
      {pages > 1 && (
        <div className="flex justify-center">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-label={`${title}, screen ${i + 1} of ${pages}`}
              aria-current={i === page ? "true" : undefined}
              className="grid h-8 place-items-center px-1"
            >
              <span className={`block h-1 rounded-full transition-[width,background-color] duration-200 ${i === page ? "w-7 bg-stone-900" : "w-3.5 bg-stone-900/25"}`} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
