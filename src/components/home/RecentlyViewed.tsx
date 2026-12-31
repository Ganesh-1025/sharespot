"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Item } from "@/lib/types";
import { inr } from "@/lib/utils";
import { clearRecent, getRecent } from "@/lib/recent";
import SafeImg from "@/components/ui/SafeImg";

/** Horizontal strip of listings this device opened recently. Hidden when empty. */
export default function RecentlyViewed() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    const ids = getRecent();
    if (!ids.length) return;
    supabase
      .from("items")
      .select("id, title, images, price_per_day, city, donate_to_ngo, listing_type, sale_price")
      .in("id", ids)
      .then(({ data }) => {
        const byId = new Map(((data ?? []) as Item[]).map((i) => [i.id, i]));
        // Keep most-recent-first order; drop listings that were deleted.
        setItems(ids.map((id) => byId.get(id)).filter((x): x is Item => !!x));
      });
  }, []);

  if (!items.length) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Recently viewed</h2>
        <button
          onClick={() => {
            clearRecent();
            setItems([]);
          }}
          className="text-sm text-stone-500 hover:underline"
        >
          Clear
        </button>
      </div>
      <div className="no-scrollbar bleed flex gap-3 overflow-x-auto pb-1">
        {items.map((i) => (
          <Link
            key={i.id}
            href={`/items/${i.id}`}
            className="w-40 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-white transition hover:shadow-md"
          >
            <div className="aspect-[4/3] bg-stone-100">
              <SafeImg src={i.images?.[0]} alt={i.title} className="h-full w-full object-cover" />
            </div>
            <div className="p-2">
              <p className="line-clamp-1 text-sm font-medium">{i.title}</p>
              <p className="text-xs text-brand-700">{i.listing_type === "sale" ? `${inr(i.sale_price ?? 0)} · for sale` : i.donate_to_ngo ? "Donation for NGOs" : `${inr(i.price_per_day)}/day`}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
