import Link from "next/link";
import type { Item, Rating } from "@/lib/types";
import { CONDITION_LABEL, inr } from "@/lib/utils";
import { SaveButton } from "./Saved";
import SafeImg from "@/components/ui/SafeImg";

/** Flags on the photo: what kind of listing this is, when it is not a plain rental. */
function badges(item: Item) {
  const list: { text: string; tone: string }[] = [];
  if (item.sold_to) list.push({ text: "Sold", tone: "bg-signal" });
  else if (item.listing_type === "sale")
    list.push({
      text: item.condition ? CONDITION_LABEL[item.condition] : "For sale",
      tone: item.condition === "new" || item.condition === "like_new" ? "bg-ok" : "bg-stone-900",
    });
  if (item.donated_to) list.push({ text: "Donated", tone: "bg-stone-900" });
  else if (item.donate_to_ngo) list.push({ text: "Donation", tone: "bg-ok" });
  if (item.bundle_contents?.length)
    list.push({ text: `Bundle of ${item.bundle_contents.reduce((s, p) => s + p.qty, 0)}`, tone: "bg-ok" });
  if (!item.available && !item.sold_to && !item.donated_to) list.push({ text: "Unavailable", tone: "bg-stone-500" });
  return list;
}

export default function ItemCard({
  item,
  rating,
  distance,
}: {
  item: Item;
  rating?: Rating | null;
  distance?: number;
}) {
  const sale = item.listing_type === "sale";
  const closed = !item.available || !!item.sold_to || !!item.donated_to;
  const action = closed ? "See details" : sale ? "Make an offer" : item.donate_to_ngo ? "Ask for it" : "Rent this";

  return (
    <Link
      href={`/items/${item.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-[var(--e1)] transition-[transform,box-shadow] duration-200 [transition-timing-function:var(--ease-out)] hover:-translate-y-1 hover:shadow-[var(--e2)] active:translate-y-0"
    >
      <div className="relative aspect-square overflow-hidden bg-stone-100">
        <SafeImg src={item.images[0]} alt={item.title} className="h-full w-full object-cover transition-transform duration-500 [transition-timing-function:var(--ease-out)] group-hover:scale-[1.04]" />
        <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1">
          {badges(item).map((b) => (
            <span key={b.text} className={`badge ${b.tone}`}>{b.text}</span>
          ))}
        </div>
        <span className="absolute right-2 top-2">
          <SaveButton itemId={item.id} />
        </span>
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        <p className="truncate text-xs text-stone-500">
          {item.city || "Location not set"}
          {distance !== undefined && `, ${distance < 1 ? "<1" : distance.toFixed(0)} km away`}
        </p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-stone-900">{item.title}</h3>
        <div className="mb-3 mt-auto flex flex-wrap items-baseline justify-between gap-x-2 pt-2">
          <p className="tabular font-bold text-stone-900">
            {sale ? inr(item.sale_price ?? 0) : item.donate_to_ngo ? "Free for NGOs" : (
              <>
                {inr(item.price_per_day)}
                <span className="text-xs font-normal text-stone-500">/day</span>
              </>
            )}
          </p>
          {rating && rating.review_count > 0 ? (
            <span className="text-xs text-stone-600" title={`${rating.avg_rating} out of 5 from ${rating.review_count} review${rating.review_count > 1 ? "s" : ""}`}>
              <span className="text-accent-400">★</span> <span className="font-semibold text-stone-900">{Number(rating.avg_rating).toFixed(1)}</span> ({rating.review_count})
            </span>
          ) : rating === null ? (
            <span className="text-xs text-stone-500">New</span>
          ) : null}
        </div>
        <span
          className={`block rounded-lg border border-stone-900 py-2 text-center text-sm font-semibold transition-colors duration-150 ${
            closed ? "text-stone-900" : "bg-stone-900 text-white group-hover:bg-stone-700"
          }`}
        >
          {action}
        </span>
      </div>
    </Link>
  );
}
