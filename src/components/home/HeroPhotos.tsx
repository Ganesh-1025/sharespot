import Link from "next/link";
import type { Item } from "@/lib/types";
import { inr } from "@/lib/utils";
import SafeImg from "@/components/ui/SafeImg";

/**
 * Three real listings standing at stepped heights on the right of a hero panel.
 * Hidden below xl, where the hero is a single column.
 */
export default function HeroPhotos({ items, mode }: { items: Item[]; mode: "rent" | "sale" }) {
  const picks = items.filter((i) => i.images?.[0]).slice(0, 3);
  if (picks.length < 3) return null;
  const step = ["mb-0", "mb-10", "mb-5"];

  return (
    <div aria-hidden className="absolute inset-y-0 right-[var(--gutter)] hidden w-[38%] max-w-[36rem] items-end gap-3 pb-10 xl:flex">
      {picks.map((item, i) => (
        <Link
          key={item.id}
          href={`/items/${item.id}`}
          tabIndex={-1}
          className={`min-w-0 flex-1 rounded-xl bg-white p-1.5 transition-transform duration-200 [transition-timing-function:var(--ease-out)] hover:-translate-y-1 ${step[i]}`}
          style={{ boxShadow: "var(--e2)" }}
        >
          <SafeImg src={item.images[0]} alt="" className="aspect-[4/5] w-full rounded-lg bg-stone-100 object-cover" />
          <div className="px-1.5 pb-1 pt-2">
            <p className="line-clamp-1 text-xs text-stone-600">{item.title}</p>
            <p className="tabular text-sm font-bold">
              {mode === "sale" ? inr(item.sale_price ?? 0) : `${inr(item.price_per_day)}/day`}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}
