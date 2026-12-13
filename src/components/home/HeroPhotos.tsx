import Link from "next/link";
import type { Item } from "@/lib/types";
import { inr } from "@/lib/utils";
import SafeImg from "@/components/ui/SafeImg";

/**
 * Three real listings stacked and overlapped on the right of a hero panel.
 * Overlap and offset shadows give the flat spruce panel depth without any motion.
 * Hidden below xl, where the hero is a single column.
 */
export default function HeroPhotos({ items, mode }: { items: Item[]; mode: "rent" | "sale" }) {
  const picks = items.filter((i) => i.images?.[0]).slice(0, 3);
  if (picks.length < 3) return null;

  const place = [
    "left-0 top-7 -rotate-6 w-48",
    "right-2 top-4 rotate-3 w-52 z-10",
    "left-[26%] bottom-3 rotate-[-2deg] w-52 z-20",
  ];

  return (
    <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-[42%] xl:block">
      {picks.map((item, i) => (
        <Link
          key={item.id}
          href={`/items/${item.id}`}
          tabIndex={-1}
          className={`pointer-events-auto absolute overflow-hidden rounded-2xl bg-white p-1.5 transition-transform duration-200 [transition-timing-function:var(--ease-out)] hover:-translate-y-1 ${place[i]}`}
          style={{ boxShadow: "var(--e3)" }}
        >
          <SafeImg src={item.images[0]} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" />
          <div className="flex items-baseline justify-between gap-2 px-1.5 pb-0.5 pt-1.5 text-stone-900">
            <span className="line-clamp-1 text-xs font-semibold">{item.title}</span>
            <span className="tabular shrink-0 text-xs font-bold text-brand-700">
              {mode === "sale" ? inr(item.sale_price ?? 0) : `${inr(item.price_per_day)}/day`}
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
