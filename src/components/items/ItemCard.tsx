import Link from "next/link";
import type { Item, Rating } from "@/lib/types";
import { CONDITION_LABEL, inr } from "@/lib/utils";
import { SaveButton } from "./Saved";
import Stars from "@/components/ratings/Stars";
import SafeImg from "@/components/ui/SafeImg";

export default function ItemCard({
  item,
  rating,
  distance,
}: {
  item: Item;
  rating?: Rating | null;
  distance?: number;
}) {
  return (
    <Link
      href={`/items/${item.id}`}
      className="group overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-[var(--e1)] transition-[transform,box-shadow] duration-200 [transition-timing-function:var(--ease-out)] hover:-translate-y-1 hover:shadow-[var(--e2)] active:translate-y-0"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
        <SafeImg src={item.images[0]} alt={item.title} className="h-full w-full object-cover transition-transform duration-500 [transition-timing-function:var(--ease-out)] group-hover:scale-[1.04]" />
        {item.categories && (
          <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-medium text-stone-800 shadow-sm backdrop-blur">
            {item.categories.icon} {item.categories.name}
          </span>
        )}
        {item.listing_type === "sale" && (
          <span className={`absolute bottom-2 left-2 rounded-full px-2 py-0.5 text-xs font-medium text-white ${item.sold_to ? "bg-stone-900/85" : "bg-brand-900/85"} backdrop-blur`}>
            {item.sold_to ? "Sold" : `🏷️ For sale${item.condition ? ` · ${CONDITION_LABEL[item.condition]}` : ""}`}
          </span>
        )}
        {item.donate_to_ngo && (
          <span className="absolute bottom-2 left-2 rounded-full bg-brand-900/85 px-2 py-0.5 text-xs font-medium text-white backdrop-blur">
            {item.donated_to ? "🎁 Donated" : "🎁 Donation for NGOs"}
          </span>
        )}
        {!!item.bundle_contents?.length && (
          <span className="absolute right-2 bottom-2 rounded-full bg-accent-400 px-2 py-0.5 text-xs font-semibold text-brand-950">
            📦 Bundle · {item.bundle_contents.reduce((s, p) => s + p.qty, 0)} pcs
          </span>
        )}
        <span className="absolute right-2 top-2">
          <SaveButton itemId={item.id} />
        </span>
        {!item.available && (
          <span className="absolute right-2 top-12 rounded-full bg-stone-900/80 px-2 py-0.5 text-xs font-medium text-white">
            Unavailable
          </span>
        )}
      </div>
      <div className="space-y-1 p-3.5">
        <h3 className="line-clamp-1 font-semibold tracking-tight text-stone-900 transition-colors duration-150 group-hover:text-brand-800">{item.title}</h3>
        <p className="text-sm text-stone-500">
          {item.city || "Location not set"}
          {distance !== undefined && ` · ${distance < 1 ? "<1" : distance.toFixed(0)} km away`}
        </p>
        <div className="flex items-center justify-between border-t border-stone-100 pt-2.5 mt-2">
          {item.listing_type === "sale" ? (
            <p className="tabular text-lg font-bold text-brand-800">{inr(item.sale_price ?? 0)}</p>
          ) : item.donate_to_ngo ? (
            <p className="font-bold text-brand-800">Free for NGOs</p>
          ) : (
            <p className="tabular text-lg font-bold text-brand-800">
              {inr(item.price_per_day)}
              <span className="text-sm font-normal text-stone-500">/day</span>
            </p>
          )}
          {rating && rating.review_count > 0 ? (
            <span className="flex items-center gap-1 text-sm" title={`${rating.avg_rating} out of 5 from ${rating.review_count} review${rating.review_count > 1 ? "s" : ""}`}>
              <Stars value={Number(rating.avg_rating)} size="text-sm" />
              <span className="font-semibold text-stone-800">{Number(rating.avg_rating).toFixed(1)}</span>
              <span className="text-stone-500">({rating.review_count})</span>
            </span>
          ) : rating === null ? (
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-500">New</span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
