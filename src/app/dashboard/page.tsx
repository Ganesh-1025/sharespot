"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase, friendlyError } from "@/lib/supabase";
import type { DonationRequest, Item, PurchaseRequest, Rental, RentalStatus, UserRating, WantedPost } from "@/lib/types";
import { fmtDate, inr, RENTAL_SELECT, STATUS_STYLES } from "@/lib/utils";
import { useRequireAuth } from "@/lib/useRequireAuth";
import ItemCard from "@/components/items/ItemCard";
import RateForm from "@/components/ratings/RateForm";
import PersonRating from "@/components/ratings/PersonRating";
import WantedBadge from "@/components/items/WantedBadge";
import { useSaved } from "@/components/items/Saved";
import SafeImg from "@/components/ui/SafeImg";

type Tab = "renting" | "requests" | "listings" | "trades" | "donations" | "saved" | "wanted";

export default function Dashboard() {
  const { user } = useRequireAuth();
  const [tab, setTab] = useState<Tab>("renting");
  const [renting, setRenting] = useState<Rental[]>([]);
  const [requests, setRequests] = useState<Rental[]>([]);
  const [listings, setListings] = useState<Item[]>([]);
  const [wanted, setWanted] = useState<WantedPost[]>([]);
  const [savedItems, setSavedItems] = useState<Item[]>([]);
  const [donations, setDonations] = useState<DonationRequest[]>([]);
  const [trades, setTrades] = useState<PurchaseRequest[]>([]);
  const { ids: savedIds } = useSaved();
  const [itemReviewed, setItemReviewed] = useState<Set<string>>(new Set());
  const [personRated, setPersonRated] = useState<Set<string>>(new Set());
  const [ratings, setRatings] = useState<Record<string, UserRating>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    const [a, b, c, d, e, g, s, dn, pr] = await Promise.all([
      supabase.from("rentals").select(RENTAL_SELECT).eq("renter_id", user.id).order("created_at", { ascending: false }),
      supabase.from("rentals").select(RENTAL_SELECT).eq("owner_id", user.id).order("created_at", { ascending: false }),
      supabase.from("items").select("*, categories(name, icon)").eq("owner_id", user.id).order("created_at", { ascending: false }),
      supabase.from("reviews").select("rental_id").eq("reviewer_id", user.id),
      supabase.from("user_reviews").select("rental_id").eq("reviewer_id", user.id),
      supabase.from("wanted_posts").select("*, categories(name, icon)").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("saved_items").select("created_at, items(*, categories(name, icon))").order("created_at", { ascending: false }),
      // RLS: requests on my donation listings, plus requests my NGO sent.
      supabase
        .from("donation_requests")
        .select("*, ngo:profiles!donation_requests_ngo_id_fkey(full_name, ngo_name), items(id, title, images, owner_id)")
        .order("created_at", { ascending: false }),
      // RLS: offers on my sale listings, plus offers I sent.
      supabase
        .from("purchase_requests")
        .select("*, buyer:profiles!purchase_requests_buyer_id_fkey(full_name), items(id, title, images, owner_id, sale_price)")
        .order("created_at", { ascending: false }),
    ]);
    const rentingList = (a.data ?? []) as Rental[];
    const requestList = (b.data ?? []) as Rental[];
    setRenting(rentingList);
    setRequests(requestList);
    setListings((c.data ?? []) as Item[]);
    setItemReviewed(new Set((d.data ?? []).map((r: { rental_id: string }) => r.rental_id)));
    setPersonRated(new Set((e.data ?? []).map((r: { rental_id: string }) => r.rental_id)));
    setWanted((g.data ?? []) as WantedPost[]);
    setDonations((dn.data ?? []) as DonationRequest[]);
    setTrades((pr.data ?? []) as PurchaseRequest[]);
    setSavedItems(((s.data ?? []) as unknown as { items: Item | null }[]).map((r) => r.items).filter((x): x is Item => !!x));

    const people = [...new Set([...rentingList.map((r) => r.owner_id), ...requestList.map((r) => r.renter_id)])];
    if (people.length) {
      const { data: ur } = await supabase.from("user_ratings").select("*").in("user_id", people);
      setRatings(Object.fromEntries((ur ?? []).map((x: UserRating) => [x.user_id, x])));
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const setStatus = async (id: string, status: RentalStatus) => {
    setError("");
    const { error } = await supabase.from("rentals").update({ status }).eq("id", id);
    if (error) return setError(friendlyError(error.message));
    load();
  };

  const rateItem = async (r: Rental, rating: number, comment: string | null) => {
    const { error } = await supabase.from("reviews").insert({ rental_id: r.id, item_id: r.item_id, reviewer_id: user!.id, rating, comment });
    if (error) return error.message;
    load();
    return null;
  };

  const ratePerson = async (r: Rental, rating: number, comment: string | null) => {
    const otherId = r.owner_id === user!.id ? r.renter_id : r.owner_id;
    const { error } = await supabase
      .from("user_reviews")
      .insert({ rental_id: r.id, reviewer_id: user!.id, reviewee_id: otherId, reviewee_role: "renter", rating, comment });
    if (error) return error.message;
    load();
    return null;
  };

  const setWantedStatus = async (id: string, status: WantedPost["status"]) => {
    const { error } = await supabase.from("wanted_posts").update({ status }).eq("id", id);
    if (error) return setError(error.message);
    load();
  };

  if (!user) return null;
  const pending = requests.filter((r) => r.status === "requested").length;

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "renting", label: "I'm renting", count: renting.length },
    { key: "requests", label: "Requests for my items", count: pending },
    { key: "listings", label: "My listings", count: listings.length },
    { key: "trades", label: "Buying & selling", count: trades.filter((x) => x.status === "pending" && x.items?.owner_id === user.id).length },
    { key: "donations", label: "Donations", count: donations.filter((x) => x.status === "pending" && x.items?.owner_id === user.id).length },
    { key: "saved", label: "Saved", count: savedItems.filter((i) => savedIds.has(i.id)).length },
    { key: "wanted", label: "My wanted posts", count: wanted.filter((w) => w.status === "open").length },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/wanted/new" className="btn-ghost">+ Post a request</Link>
          <Link href="/items/new" className="btn">+ List an item</Link>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-stone-200 bg-white p-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`shrink-0 rounded-xl px-4 py-2 text-sm font-medium ${tab === t.key ? "bg-brand-600 text-white" : "text-stone-600 hover:bg-stone-50"}`}
          >
            {t.label}
            {t.count > 0 && <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${tab === t.key ? "bg-white/20" : "bg-stone-100"}`}>{t.count}</span>}
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {loading && <p className="text-stone-500">Loading…</p>}

      {!loading && tab === "renting" && (
        <RentalList
          rentals={renting}
          empty={<>You have not rented anything yet. <Link href="/rent" className="font-semibold text-brand-700 underline">Browse items</Link></>}
          render={(r) => (
            <>
              {(r.status === "requested" || r.status === "approved") && (
                <button onClick={() => setStatus(r.id, "cancelled")} className="btn-danger">Cancel</button>
              )}
              {r.status === "returned" && !itemReviewed.has(r.id) && (
                <RateForm label="Review item" onSubmit={(n, c) => rateItem(r, n, c)} />
              )}
              {r.status === "returned" && !personRated.has(r.id) && (
                <RateForm label="Rate owner" placeholder="Was the owner on time and helpful?" onSubmit={(n, c) => ratePerson(r, n, c)} />
              )}
              {r.status === "returned" && personRated.has(r.id) && itemReviewed.has(r.id) && (
                <span className="text-sm text-stone-500">✓ Rated</span>
              )}
            </>
          )}
          who={(r) => <>Owner: <PersonRating userId={r.owner_id} name={r.owner?.full_name} rating={ratings[r.owner_id]} fallback="Owner" /></>}
        />
      )}

      {!loading && tab === "requests" && (
        <RentalList
          rentals={requests}
          empty="No one has requested your items yet."
          render={(r) => (
            <>
              {r.status === "requested" && (
                <>
                  <button onClick={() => setStatus(r.id, "approved")} className="btn">Approve</button>
                  <button onClick={() => setStatus(r.id, "rejected")} className="btn-danger">Reject</button>
                </>
              )}
              {r.status === "approved" && (
                <>
                  <button onClick={() => setStatus(r.id, "active")} className="btn">Mark picked up</button>
                  <button onClick={() => setStatus(r.id, "cancelled")} className="btn-danger">Cancel</button>
                </>
              )}
              {r.status === "active" && <button onClick={() => setStatus(r.id, "returned")} className="btn">Mark returned</button>}
              {r.status === "returned" && !personRated.has(r.id) && (
                <RateForm label="Rate renter" placeholder="Did they return it on time and in good shape?" onSubmit={(n, c) => ratePerson(r, n, c)} />
              )}
              {r.status === "returned" && personRated.has(r.id) && <span className="text-sm text-stone-500">✓ Rated</span>}
            </>
          )}
          who={(r) => <>Renter: <PersonRating userId={r.renter_id} name={r.renter?.full_name} rating={ratings[r.renter_id]} fallback="Renter" /></>}
        />
      )}

      {!loading && tab === "listings" &&
        (listings.length === 0 ? (
          <div className="card text-center text-stone-500">
            You have no listings. <Link href="/items/new" className="font-semibold text-brand-700 underline">List your first item</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {listings.map((i) => <ItemCard key={i.id} item={i} />)}
          </div>
        ))}

      {!loading && tab === "trades" && <TradeList offers={trades} userId={user.id} />}

      {!loading && tab === "donations" && <DonationList requests={donations} userId={user.id} />}

      {!loading && tab === "saved" &&
        (savedItems.filter((i) => savedIds.has(i.id)).length === 0 ? (
          <div className="card text-center text-stone-500">
            Nothing saved yet. Tap ♡ on any listing to keep it here. <Link href="/rent" className="font-semibold text-brand-700 underline">Browse items</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {savedItems.filter((i) => savedIds.has(i.id)).map((i) => <ItemCard key={i.id} item={i} />)}
          </div>
        ))}

      {!loading && tab === "wanted" &&
        (wanted.length === 0 ? (
          <div className="card text-center text-stone-500">
            Can&apos;t find something? <Link href="/wanted/new" className="font-semibold text-brand-700 underline">Post what you need</Link> and owners can offer theirs.
          </div>
        ) : (
          <div className="space-y-3">
            {wanted.map((w) => (
              <div key={w.id} className="card flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/wanted/${w.id}`} className="font-semibold hover:underline">{w.title}</Link>
                    <WantedBadge status={w.status} endDate={w.end_date} />
                  </div>
                  <p className="text-sm text-stone-500">
                    {w.categories ? `${w.categories.icon} ${w.categories.name} · ` : ""}
                    {w.city || "Any city"} · posted {fmtDate(w.created_at)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/wanted/${w.id}`} className="btn-ghost">View offers</Link>
                  {w.status === "open" && (
                    <>
                      <button onClick={() => setWantedStatus(w.id, "fulfilled")} className="btn">Mark fulfilled</button>
                      <button onClick={() => setWantedStatus(w.id, "closed")} className="btn-danger">Close</button>
                    </>
                  )}
                  {w.status !== "open" && <button onClick={() => setWantedStatus(w.id, "open")} className="btn-ghost">Reopen</button>}
                </div>
              </div>
            ))}
          </div>
        ))}
    </div>
  );
}

function RentalList({
  rentals,
  empty,
  render,
  who,
}: {
  rentals: Rental[];
  empty: React.ReactNode;
  render: (r: Rental) => React.ReactNode;
  who: (r: Rental) => React.ReactNode;
}) {
  if (!rentals.length) return <div className="card text-center text-stone-500">{empty}</div>;
  return (
    <div className="space-y-3">
      {rentals.map((r) => {
        const href = `/items/${r.item_id}`;
        const deposit = r.items?.deposit ?? 0;
        const isBundle = !!r.items?.bundle_contents?.length;
        return (
          <div key={r.id} className="card flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link href={href} className="h-20 w-full shrink-0 overflow-hidden rounded-xl bg-stone-100 sm:w-28">
              <SafeImg src={r.items?.images?.[0]} alt="" className="h-full w-full object-cover" />
            </Link>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={href} className="font-semibold hover:underline">{r.items?.title || "Item"}</Link>
                {isBundle && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800">Bundle</span>}
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[r.status]}`}>{r.status}</span>
              </div>
              <p className="text-sm text-stone-600">
                {fmtDate(r.start_date)} – {fmtDate(r.end_date)} · <span className="font-medium">{inr(r.total_price)}</span>
                {deposit ? ` + ${inr(deposit)} deposit` : ""}
              </p>
              <p className="text-sm text-stone-500">{who(r)}</p>
              {r.note && <p className="text-sm italic text-stone-500">“{r.note}”</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/rentals/${r.id}`} className="btn-ghost">💬 Chat</Link>
              {render(r)}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DonationList({ requests, userId }: { requests: DonationRequest[]; userId: string }) {
  if (!requests.length)
    return (
      <div className="card text-center text-stone-500">
        No donations yet. Tick &quot;Donate this to an NGO&quot; when you <Link href="/items/new" className="font-semibold text-brand-700 underline">list an item</Link> to give it away.
      </div>
    );
  const style = { pending: "bg-accent-100 text-accent-800", accepted: "bg-ok-soft text-ok", declined: "bg-stone-100 text-stone-500" };
  return (
    <div className="space-y-3">
      {requests.map((r) => {
        const incoming = r.items?.owner_id === userId;
        return (
          <Link key={r.id} href={`/items/${r.item_id}`} className="card flex items-center gap-4 transition hover:shadow-md">
            <SafeImg src={r.items?.images?.[0]} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="font-semibold">{r.items?.title || "Item"}</p>
              <p className="text-sm text-stone-600">
                {incoming ? `🎁 ${r.ngo?.ngo_name || r.ngo?.full_name || "An NGO"} asked for your donation` : "You asked for this donation"} · {fmtDate(r.created_at)}
              </p>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${style[r.status]}`}>{r.status}</span>
          </Link>
        );
      })}
    </div>
  );
}

function TradeList({ offers, userId }: { offers: PurchaseRequest[]; userId: string }) {
  if (!offers.length)
    return (
      <div className="card text-center text-stone-500">
        No offers yet. <Link href="/buy" className="font-semibold text-brand-700 underline">Browse things for sale</Link> or{" "}
        <Link href="/items/new?type=sale" className="font-semibold text-brand-700 underline">sell something</Link>.
      </div>
    );
  const style = { pending: "bg-accent-100 text-accent-800", accepted: "bg-ok-soft text-ok", declined: "bg-stone-100 text-stone-500" };
  return (
    <div className="space-y-3">
      {offers.map((o) => {
        const selling = o.items?.owner_id === userId;
        return (
          <Link key={o.id} href={`/items/${o.item_id}`} className="card flex items-center gap-4 transition hover:shadow-md">
            <SafeImg src={o.items?.images?.[0]} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="font-semibold">{o.items?.title || "Item"}</p>
              <p className="text-sm text-stone-600">
                {selling ? `🏷️ ${o.buyer?.full_name || "A buyer"} offered ${inr(o.offer_price)}` : `You offered ${inr(o.offer_price)}`}
                {o.items?.sale_price != null && ` · asking ${inr(o.items.sale_price)}`} · {fmtDate(o.created_at)}
              </p>
            </div>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${style[o.status]}`}>{o.status}</span>
          </Link>
        );
      })}
    </div>
  );
}
