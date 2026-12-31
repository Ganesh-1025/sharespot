import Link from "next/link";
import type { Conversation } from "@/lib/types";
import { fmtDate, fmtTime, inr } from "@/lib/utils";
import Icon from "@/components/ui/Icon";
import SafeImg from "@/components/ui/SafeImg";
import Avatar from "./Avatar";

/** What the chat is about: where it links, its title and the line under it. */
function subject(convo: Conversation) {
  const { items: it, ride, wanted } = convo;
  if (wanted)
    return {
      href: `/wanted/${wanted.id}`,
      title: wanted.title,
      detail: [wanted.max_price_per_day != null && `up to ${inr(wanted.max_price_per_day)}/day`, wanted.city].filter(Boolean).join(", ") || "Any budget",
      link: "View request",
    };
  if (ride)
    return {
      href: `/rides/${ride.id}`,
      title: `${ride.from_city} to ${ride.to_city}`,
      detail: [
        fmtDate(ride.depart_date),
        ride.depart_time && fmtTime(ride.depart_time),
        ride.price_per_seat != null && (ride.price_per_seat === 0 ? "free" : `${inr(ride.price_per_seat)}${ride.kind === "offer" ? "/seat" : ""}`),
      ].filter(Boolean).join(", "),
      link: "View ride",
    };
  if (it)
    return {
      href: `/items/${it.id}`,
      title: it.title,
      detail:
        it.listing_type === "sale"
          ? `${inr(it.sale_price ?? 0)}, for sale`
          : it.donate_to_ngo
            ? "Donation for NGOs"
            : `${inr(it.price_per_day)}/day`,
      link: "View item",
    };
  return null;
}

/** The other person's part in it, seen from my side. */
function role(convo: Conversation, iAmPoster: boolean) {
  if (convo.wanted) return iAmPoster ? "May have what you need" : "Looking for this";
  if (!convo.ride) return iAmPoster ? "Interested in your listing" : "Owner of this listing";
  if (convo.ride.kind === "offer") return iAmPoster ? "Interested in your ride" : "Offering this ride";
  return iAmPoster ? "Can take you" : "Looking for this ride";
}

/** Who you are talking to, and the listing, ride or request it is about. */
export default function ChatHeader({ convo, meId }: { convo: Conversation; meId: string }) {
  const iAmPoster = convo.seller_id === meId;
  const otherId = iAmPoster ? convo.buyer_id : convo.seller_id;
  const other = ((iAmPoster ? convo.buyer?.full_name : convo.seller?.full_name) || "ShareSpot user").trim();
  const about = subject(convo);

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="flex items-center gap-3 px-3 py-3 sm:px-5">
        <Link href="/chats" aria-label="All chats" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-stone-100 lg:hidden">
          <Icon name="back" />
        </Link>
        <Avatar id={otherId} name={other} />
        <div className="min-w-0 flex-1">
          <Link href={`/users/${otherId}`} className="block truncate text-lg font-bold leading-tight hover:underline">{other}</Link>
          <p className="text-sm text-stone-600">{role(convo, iAmPoster)}</p>
        </div>
      </div>
      {about && (
        <Link href={about.href} className="group flex items-center gap-3 border-t border-stone-200 bg-stone-50 px-3 py-2 sm:px-5">
          {convo.ride || convo.wanted ? (
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-clay-soft"><Icon name={convo.ride ? "car" : "search"} /></span>
          ) : (
            <SafeImg src={convo.items?.images?.[0]} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{about.title}</span>
            <span className="tabular block truncate text-sm text-stone-600">{about.detail}</span>
          </span>
          <span className="shrink-0 text-sm font-semibold underline-offset-4 group-hover:underline">{about.link}</span>
        </Link>
      )}
    </header>
  );
}
