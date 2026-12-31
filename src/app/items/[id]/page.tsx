"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase, friendlyError } from "@/lib/supabase";
import type { Item, Rating, Review, UserRating } from "@/lib/types";
import { CONDITION_LABEL, daysBetween, fmtDate, inr, PLACEHOLDER_IMG, todayISO } from "@/lib/utils";
import { useAuth } from "@/components/layout/AuthProvider";
import { PinMap } from "@/components/maps";
import Stars from "@/components/ratings/Stars";
import PersonRating from "@/components/ratings/PersonRating";
import { useMyProfile } from "@/lib/useMyProfile";
import { SaveButton } from "@/components/items/Saved";
import ItemCard from "@/components/items/ItemCard";
import { pushRecent } from "@/lib/recent";
import DonationPanel from "@/components/items/DonationPanel";
import BuyPanel from "@/components/items/BuyPanel";
import SafeImg from "@/components/ui/SafeImg";
import ChatButton from "@/components/items/ChatButton";
import DeliveryDemo from "@/components/items/DeliveryDemo";

type Range = { start_date: string; end_date: string };
type Tab = "details" | "reviews";

export default function ItemPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [item, setItem] = useState<Item | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [booked, setBooked] = useState<Range[]>([]);
  const [photo, setPhoto] = useState(0);
  const [tab, setTab] = useState<Tab>("details");
  const tabsRef = useRef<HTMLElement>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ownerRating, setOwnerRating] = useState<UserRating | undefined>();
  const [similar, setSimilar] = useState<Item[]>([]);
  const [similarRatings, setSimilarRatings] = useState<Record<string, Rating>>({});
  const [copied, setCopied] = useState(false);
  const me = useMyProfile();

  const load = useCallback(async () => {
    const [{ data: it }, { data: rv }, { data: br }] = await Promise.all([
      supabase
        .from("items")
        .select("*, categories(name, icon), owner:profiles!items_owner_id_fkey(full_name, city)")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("reviews")
        .select("*, reviewer:profiles(full_name)")
        .eq("item_id", id)
        .order("created_at", { ascending: false }),
      supabase.rpc("item_booked_ranges", { p_item_id: id }),
    ]);
    if (!it) setNotFound(true);
    setItem(it as Item | null);
    if (it) {
      const { data: ur } = await supabase.from("user_ratings").select("*").eq("user_id", it.owner_id).maybeSingle();
      setOwnerRating((ur as UserRating | null) ?? undefined);
      // Similar: same category, still available, not this listing. Nearest price first.
      const { data: sim } = await supabase
        .from("items")
        .select("*, categories(name, icon)")
        .eq("category_id", it.category_id)
        .eq("listing_type", it.listing_type)
        .eq("available", true)
        .neq("id", it.id)
        .limit(12);
      const simList = ((sim ?? []) as Item[])
        .sort((a, b) => {
          const p = (x: Item) => (x.listing_type === "sale" ? x.sale_price ?? 0 : x.price_per_day);
          return Math.abs(p(a) - p(it as Item)) - Math.abs(p(b) - p(it as Item));
        })
        .slice(0, 5);
      setSimilar(simList);
      if (simList.length) {
        const { data: sr } = await supabase.from("item_ratings").select("*").in("item_id", simList.map((x) => x.id));
        setSimilarRatings(Object.fromEntries((sr ?? []).map((x: Rating) => [x.item_id, x])));
      }
    }
    setReviews((rv ?? []) as Review[]);
    setBooked((br ?? []) as Range[]);
  }, [id]);

  useEffect(() => {
    load();
    pushRecent(id);
  }, [load, id]);

  if (notFound) return <p className="card">This item does not exist or was removed.</p>;
  if (!item) return <div className="h-96 animate-pulse rounded-2xl bg-stone-200" />;

  const isOwner = user?.id === item.owner_id;
  const days = start && end && end >= start ? daysBetween(start, end) : 0;
  const overlaps = !!(start && end && booked.some((b) => start <= b.end_date && end >= b.start_date));
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const images = item.images.length ? item.images : [PLACEHOLDER_IMG];
  const rent = days * item.price_per_day;

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return router.push(`/login?next=/items/${id}`);
    setBusy(true);
    setError("");
    const { data, error } = await supabase
      .from("rentals")
      .insert({ item_id: item.id, renter_id: user.id, start_date: start, end_date: end, note: note.trim() || null })
      .select("id")
      .single();
    setBusy(false);
    if (error) return setError(friendlyError(error.message));
    router.push(`/rentals/${data.id}`);
  };

  const toggleAvailable = async () => {
    const { error } = await supabase.from("items").update({ available: !item.available }).eq("id", item.id);
    if (error) return setError(error.message);
    setItem({ ...item, available: !item.available });
  };

  const openTab = (t: Tab) => {
    setTab(t);
    tabsRef.current?.scrollIntoView({ block: "start" });
  };

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: item.title, text: `${item.title} for rent on ShareSpot`, url });
        return;
      } catch {
        // Cancelled or unsupported payload: fall back to copying the link.
      }
    }
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const remove = async () => {
    if (!confirm("Delete this listing? Its booking history and reviews are deleted too. This cannot be undone.")) return;
    const { error } = await supabase.from("items").delete().eq("id", item.id);
    if (error) return setError(error.message);
    router.push("/dashboard");
  };

  const showReviews = item.listing_type !== "sale" || reviews.length > 0;
  const market = item.listing_type === "sale" ? { href: "/buy", label: "Buy" } : { href: "/rent", label: "Rent" };
  const pieces = item.bundle_contents?.reduce((n, p) => n + p.qty, 0) ?? 0;
  const facts: [string, React.ReactNode][] = [
    ["Category", item.categories?.name ?? "Other"],
    ["Pickup", item.city || "Ask the owner"],
    ...(item.condition ? [["Condition", CONDITION_LABEL[item.condition]] as [string, React.ReactNode]] : []),
    ...(item.deposit > 0 ? [["Refundable deposit", inr(item.deposit)] as [string, React.ReactNode]] : []),
    ["Listed", fmtDate(item.created_at)],
  ];

  return (
    <div className="space-y-12">
      <div className="space-y-5">
        <nav aria-label="Breadcrumb" className="no-scrollbar flex gap-2 overflow-x-auto whitespace-nowrap text-sm text-stone-600">
          <Link href="/" className="hover:text-stone-900 hover:underline">Home</Link>
          <span aria-hidden>/</span>
          <Link href={market.href} className="hover:text-stone-900 hover:underline">{market.label}</Link>
          {item.categories && item.listing_type !== "sale" && (
            <>
              <span aria-hidden>/</span>
              <Link href={`/rent?category=${item.category_id}`} className="hover:text-stone-900 hover:underline">{item.categories.name}</Link>
            </>
          )}
          <span aria-hidden>/</span>
          <span aria-current="page" className="truncate font-medium text-stone-900">{item.title}</span>
        </nav>

        <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,38rem)] xl:gap-10">
          {/* Photo, with the others in a column beside it (a row under it on phones). */}
          <div className="flex flex-col-reverse gap-3 lg:sticky lg:top-20 lg:flex-row">
            {images.length > 1 && (
              <div className="no-scrollbar flex gap-3 overflow-x-auto lg:max-h-[72vh] lg:w-24 lg:shrink-0 lg:flex-col lg:overflow-y-auto">
                {images.map((src, n) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setPhoto(n)}
                    aria-label={`Photo ${n + 1} of ${images.length}`}
                    aria-pressed={n === photo}
                    className={`aspect-square w-20 shrink-0 overflow-hidden rounded-xl border-2 lg:w-full ${n === photo ? "border-stone-900" : "border-transparent"}`}
                  >
                    <SafeImg src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            <div className="aspect-square max-h-[72vh] w-full min-w-0 overflow-hidden rounded-2xl bg-panel">
              <SafeImg src={images[photo]} alt={item.title} className="h-full w-full object-cover" />
            </div>
          </div>

          <div className="space-y-5">
            <div>
              <div className="flex items-start justify-between gap-4">
                <h1 className="text-3xl font-bold leading-[1.08] sm:text-4xl">{item.title}</h1>
                <div className="flex shrink-0 gap-2 pt-1">
                  {!isOwner && <SaveButton itemId={item.id} />}
                  <button
                    type="button"
                    onClick={share}
                    aria-label="Share listing"
                    className="grid h-8 w-8 place-items-center rounded-full bg-white text-stone-600 shadow-sm ring-1 ring-stone-200 transition hover:scale-110"
                  >
                    ↗
                  </button>
                </div>
              </div>
              {copied && <p role="status" className="mt-1 text-xs font-medium">Link copied</p>}
              {reviews.length > 0 && (
                <button type="button" onClick={() => openTab("reviews")} className="mt-2 flex items-center gap-2 text-sm text-stone-600 hover:text-stone-900">
                  <Stars value={avg} /> <span className="font-semibold text-stone-900">{avg.toFixed(1)}</span>
                  <span className="underline underline-offset-4">{reviews.length} review{reviews.length > 1 ? "s" : ""}</span>
                </button>
              )}
              <p className="mt-3 line-clamp-4 whitespace-pre-line text-stone-700">{item.description || "No description."}</p>
              {pieces > 0 && <p className="mt-2 text-sm font-semibold">Bundle of {pieces} pieces, rented together. The full list is under Details.</p>}
              <p className="mt-3 text-sm text-stone-600">
                Listed by <PersonRating userId={item.owner_id} name={item.owner?.full_name} rating={ownerRating} fallback="Owner" />
              </p>
            </div>
              {(item.donate_to_ngo || item.listing_type === "sale") && (
                <>
                  {item.listing_type === "sale" ? (
                    <BuyPanel item={item} isOwner={isOwner} userId={user?.id ?? null} onChange={load} />
                  ) : (
                    <DonationPanel item={item} isOwner={isOwner} me={me} signedIn={!!user} onChange={load} />
                  )}
                  {isOwner && (
                    <div className="card space-y-2">
                      <Link href={`/items/${item.id}/edit`} className="btn-ghost w-full">Edit listing</Link>
                      {!item.donated_to && !item.sold_to && (
                        <button onClick={toggleAvailable} className="btn-ghost w-full">
                          {item.available ? "Pause listing" : "Resume listing"}
                        </button>
                      )}
                      <button onClick={remove} className="btn-danger w-full">Delete listing</button>
                      {error && <p className="text-sm text-rose-600">{error}</p>}
                    </div>
                  )}
                </>
              )}
              {!item.donate_to_ngo && item.listing_type !== "sale" && (
              <div className="card space-y-4">
                <div>
                  <p className="text-3xl font-bold text-brand-700">
                    {inr(item.price_per_day)}
                    <span className="text-base font-normal text-stone-500"> / day</span>
                  </p>
                  {item.deposit > 0 && <p className="text-sm text-stone-500">Refundable deposit: {inr(item.deposit)}</p>}
                </div>

                {isOwner ? (
                  <div className="space-y-2">
                    <p className="rounded-xl bg-stone-100 p-3 text-sm">This is your listing.</p>
                    <Link href={`/items/${item.id}/edit`} className="btn-ghost w-full">Edit listing</Link>
                    <button onClick={toggleAvailable} className="btn-ghost w-full">
                      {item.available ? "Mark as unavailable" : "Mark as available"}
                    </button>
                    <button onClick={remove} className="btn-danger w-full">Delete listing</button>
                  </div>
                ) : !item.available ? (
                  <p className="rounded-xl bg-stone-100 p-3 text-sm">The owner has paused this listing.</p>
                ) : (
                  <form onSubmit={book} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="label">From</label>
                        <input className="input" type="date" min={todayISO()} value={start} onChange={(e) => { setStart(e.target.value); if (end && e.target.value > end) setEnd(e.target.value); }} required />
                      </div>
                      <div>
                        <label className="label">To</label>
                        <input className="input" type="date" min={start || todayISO()} value={end} onChange={(e) => setEnd(e.target.value)} required />
                      </div>
                    </div>
                    <textarea className="input" rows={2} placeholder="Message to owner (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
                    {days > 0 && (
                      <div className="space-y-1 rounded-xl bg-stone-50 p-3 text-sm">
                        <div className="flex justify-between"><span>{inr(item.price_per_day)} × {days} day{days > 1 ? "s" : ""}</span><span>{inr(days * item.price_per_day)}</span></div>
                        {item.deposit > 0 && <div className="flex justify-between text-stone-500"><span>Deposit (refundable)</span><span>{inr(item.deposit)}</span></div>}
                        <div className="flex justify-between border-t border-stone-200 pt-1 font-semibold"><span>Total</span><span>{inr(rent + item.deposit)}</span></div>
                      </div>
                    )}
                    {overlaps && <p className="text-sm text-rose-600">These dates overlap an existing booking.</p>}
                    {error && <p className="text-sm text-rose-600">{error}</p>}
                    {user ? (
                      <button className="btn w-full" disabled={busy || overlaps || !days}>
                        {busy ? "Sending…" : "Request to rent"}
                      </button>
                    ) : (
                      <Link href={`/login?next=/items/${item.id}`} className="btn w-full">Log in to rent</Link>
                    )}
                    <p className="text-center text-xs text-stone-500">You won&apos;t be charged online. Pay the owner at pickup.</p>
                  </form>
                )}
              </div>
              )}

              {!isOwner && item.available && !item.donate_to_ngo && <DeliveryDemo item={item} />}

              {!isOwner && (
                <div className="card space-y-2">
                  <p className="text-sm text-stone-600">
                    Questions about this listing? Ask {item.owner?.full_name || "the owner"} directly.
                  </p>
                  <ChatButton
                    about={{ itemId: item.id }}
                    userId={user?.id ?? null}
                    label={item.listing_type === "sale" ? "Chat with seller" : "Chat with owner"}
                  />
                </div>
              )}

              {booked.length > 0 && (
                <div className="card space-y-2">
                  <h3 className="text-sm font-semibold">Already booked</h3>
                  <ul className="space-y-1 text-sm text-stone-600">
                    {booked.map((b) => (
                      <li key={b.start_date + b.end_date}>{fmtDate(b.start_date)} – {fmtDate(b.end_date)}</li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        </div>
      </div>

      <section ref={tabsRef} className="scroll-mt-20">
        <div role="tablist" aria-label="About this item" className="flex border-b border-stone-300">
          {([["details", "Details"], ...(showReviews ? [["reviews", `Reviews (${reviews.length})`]] : [])] as [Tab, string][]).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              id={`tab-${k}`}
              aria-selected={tab === k}
              aria-controls="tab-panel"
              onClick={() => setTab(k)}
              className={`-mb-px flex-1 border-b-2 px-4 py-3 text-center font-medium transition-colors duration-150 sm:max-w-60 ${tab === k ? "border-stone-900 text-stone-900" : "border-transparent text-stone-500 hover:text-stone-900"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`} className="pt-6">
          {tab === "details" ? (
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <div className="space-y-6">
                {/* Long descriptions are cut short beside the photo, so the whole text is here. */}
                {(item.description?.length ?? 0) > 220 && <p className="max-w-3xl whitespace-pre-line text-stone-700">{item.description}</p>}
                <dl className="divide-y divide-stone-200 border-y border-stone-200">
                  {facts.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 py-3 text-sm">
                      <dt className="text-stone-600">{k}</dt>
                      <dd className="text-right font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
                {pieces > 0 && (
                  <div className="rounded-xl bg-panel p-4">
                    <h2 className="mb-3 font-semibold">What is in the bundle</h2>
                    <ul className="grid gap-1 text-sm sm:grid-cols-2">
                      {item.bundle_contents!.map((p, n) => (
                        <li key={n} className="flex justify-between rounded-lg bg-white px-3 py-2">
                          <span>{p.name}</span>
                          <span className="tabular font-medium">× {p.qty}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              {item.lat != null && item.lng != null && (
                <div className="card space-y-3">
                  <h2 className="font-semibold">Pickup location</h2>
                  <PinMap lat={item.lat} lng={item.lng} height={340} />
                </div>
              )}
            </div>
          ) : reviews.length === 0 ? (
            <p className="text-stone-600">No reviews yet. The first one comes after someone rents and returns it.</p>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {reviews.map((r) => (
                <li key={r.id} className="card flex flex-col gap-2">
                  <Stars value={r.rating} />
                  <p className="font-semibold">{r.reviewer?.full_name || "Renter"}</p>
                  {r.comment && <p className="text-sm text-stone-700">{r.comment}</p>}
                  <p className="mt-auto pt-2 text-xs text-stone-500">{fmtDate(r.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {similar.length > 0 && (
        <section>
          <h2 className="mb-5 text-2xl font-bold sm:text-3xl">You might also like</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-5">
            {similar.map((x) => <ItemCard key={x.id} item={x} rating={similarRatings[x.id]} />)}
          </div>
        </section>
      )}
    </div>
  );
}
