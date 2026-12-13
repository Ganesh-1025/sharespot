"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Item, Rating, UserRating, WantedOffer, WantedPost } from "@/lib/types";
import { fmtDate, inr } from "@/lib/utils";
import { useAuth } from "@/components/layout/AuthProvider";
import PersonRating from "@/components/ratings/PersonRating";
import WantedBadge from "@/components/items/WantedBadge";
import ItemCard from "@/components/items/ItemCard";
import SafeImg from "@/components/ui/SafeImg";

const OFFER_SELECT =
  "*, owner:profiles!wanted_offers_owner_id_fkey(full_name), items(id, title, images, price_per_day, city)";

export default function WantedDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [post, setPost] = useState<WantedPost | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [offers, setOffers] = useState<WantedOffer[]>([]);
  const [ratings, setRatings] = useState<Record<string, UserRating>>({});
  const [matches, setMatches] = useState<Item[]>([]);
  const [matchRatings, setMatchRatings] = useState<Record<string, Rating>>({});
  const [myItems, setMyItems] = useState<Item[]>([]);
  const [pick, setPick] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data: p } = await supabase
      .from("wanted_posts")
      .select("*, categories(name, icon), poster:profiles(full_name)")
      .eq("id", id)
      .maybeSingle();
    if (!p) return setNotFound(true);
    const wp = p as WantedPost;
    setPost(wp);

    // RLS returns every offer to the poster, and only their own offers to an owner.
    const { data: o } = await supabase.from("wanted_offers").select(OFFER_SELECT).eq("wanted_id", id).order("created_at");
    const offerList = (o ?? []) as WantedOffer[];
    setOffers(offerList);
    const people = [...new Set([wp.user_id, ...offerList.map((x) => x.owner_id)])];
    const { data: ur } = await supabase.from("user_ratings").select("*").in("user_id", people);
    setRatings(Object.fromEntries((ur ?? []).map((x: UserRating) => [x.user_id, x])));

    // Possible matches already listed: same category and city, else title keywords.
    let mq = supabase
      .from("items")
      .select("*, categories(name, icon), owner:profiles!items_owner_id_fkey(full_name, city)")
      .eq("available", true)
      .neq("owner_id", wp.user_id)
      .limit(8);
    if (wp.category_id) mq = mq.eq("category_id", wp.category_id);
    else {
      const word = wp.title.split(/\s+/).filter((w) => w.length > 3)[0];
      if (word) mq = mq.ilike("title", `%${word}%`);
    }
    if (wp.city) mq = mq.ilike("city", `%${wp.city.split(",")[0].trim()}%`);
    if (wp.max_price_per_day != null) mq = mq.lte("price_per_day", wp.max_price_per_day);
    const { data: m } = await mq;
    const ml = (m ?? []) as Item[];
    setMatches(ml);
    if (ml.length) {
      const { data: r } = await supabase.from("item_ratings").select("*").in("item_id", ml.map((i) => i.id));
      setMatchRatings(Object.fromEntries((r ?? []).map((x: Rating) => [x.item_id, x])));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!user || !post || post.user_id === user.id) return;
    supabase
      .from("items")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => setMyItems((data ?? []) as Item[]));
  }, [user, post]);

  if (notFound) return <p className="card">This request does not exist or was removed.</p>;
  if (!post) return <div className="h-60 animate-pulse rounded-2xl bg-stone-200" />;

  const isPoster = user?.id === post.user_id;
  const offered = new Set(offers.map((o) => o.item_id));

  const offer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !pick) return;
    setBusy(true);
    setError("");
    const { error } = await supabase.from("wanted_offers").insert({
      wanted_id: post.id,
      owner_id: user.id,
      item_id: pick,
      message: message.trim() || null,
    });
    setBusy(false);
    if (error) return setError(error.message.includes("duplicate") ? "You already offered this listing." : error.message);
    setPick("");
    setMessage("");
    load();
  };

  const withdraw = async (offerId: string) => {
    const { error } = await supabase.from("wanted_offers").delete().eq("id", offerId);
    if (error) return setError(error.message);
    load();
  };

  const setStatus = async (status: WantedPost["status"]) => {
    const { error } = await supabase.from("wanted_posts").update({ status }).eq("id", post.id);
    if (error) return setError(error.message);
    setPost({ ...post, status });
  };

  const remove = async () => {
    if (!confirm("Delete this request and all offers on it? This cannot be undone.")) return;
    const { error } = await supabase.from("wanted_posts").delete().eq("id", post.id);
    if (error) return setError(error.message);
    router.push("/dashboard");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <Link href="/wanted" className="text-sm text-stone-500 hover:underline">← All requests</Link>
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <WantedBadge status={post.status} />
            {post.categories && <span className="text-sm font-medium text-brand-700">{post.categories.icon} {post.categories.name}</span>}
          </div>
          <h1 className="text-2xl font-bold sm:text-3xl">{post.title}</h1>
          {post.description && <p className="whitespace-pre-line text-stone-700">{post.description}</p>}
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-stone-50 p-3 text-sm sm:grid-cols-3">
            <div><dt className="text-stone-500">Where</dt><dd className="font-medium">{post.city || "Any city"}</dd></div>
            <div>
              <dt className="text-stone-500">When</dt>
              <dd className="font-medium">
                {post.start_date ? `${fmtDate(post.start_date)}${post.end_date && post.end_date !== post.start_date ? ` – ${fmtDate(post.end_date)}` : ""}` : "Flexible"}
              </dd>
            </div>
            <div><dt className="text-stone-500">Budget</dt><dd className="font-medium">{post.max_price_per_day != null ? `up to ${inr(post.max_price_per_day)}/day` : "Open"}</dd></div>
          </dl>
          <p className="text-sm text-stone-500">
            Posted by <PersonRating userId={post.user_id} name={post.poster?.full_name} rating={ratings[post.user_id]} fallback="Renter" /> · {fmtDate(post.created_at)}
          </p>
        </div>

        {(isPoster || offers.length > 0) && (
          <div className="card space-y-3">
            <h2 className="font-semibold">{isPoster ? `Offers (${offers.length})` : "Your offers"}</h2>
            {offers.length === 0 && <p className="text-sm text-stone-500">No offers yet. Owners who have this can offer it here.</p>}
            {offers.map((o) => {
              const href = `/items/${o.item_id}`;
              const title = o.items?.title || "Listing";
              const price = o.items?.price_per_day;
              return (
                <div key={o.id} className="flex flex-col gap-3 rounded-xl border border-stone-200 p-3 sm:flex-row sm:items-center">
                  <SafeImg src={o.items?.images?.[0]} alt="" className="h-16 w-20 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <Link href={href} className="font-medium hover:underline">
                      {title}
                    </Link>
                    <p className="text-sm text-stone-600">{price != null && `${inr(price)}/day · `}<PersonRating userId={o.owner_id} name={o.owner?.full_name} rating={ratings[o.owner_id]} fallback="Owner" /></p>
                    {o.message && <p className="text-sm italic text-stone-500">“{o.message}”</p>}
                  </div>
                  {isPoster ? (
                    <Link href={href} className="btn">Request this</Link>
                  ) : (
                    <button onClick={() => withdraw(o.id)} className="btn-ghost">Withdraw</button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {matches.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-semibold">Already listed that might fit</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {matches.map((i) => <ItemCard key={i.id} item={i} rating={matchRatings[i.id]} />)}
            </div>
          </div>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        {isPoster ? (
          <div className="card space-y-2">
            <p className="rounded-xl bg-stone-100 p-3 text-sm">This is your request. When an owner offers a listing, open it and send a rental request as usual.</p>
            {post.status === "open" ? (
              <>
                <button onClick={() => setStatus("fulfilled")} className="btn w-full">Mark fulfilled</button>
                <button onClick={() => setStatus("closed")} className="btn-ghost w-full">Close request</button>
              </>
            ) : (
              <button onClick={() => setStatus("open")} className="btn-ghost w-full">Reopen request</button>
            )}
            <button onClick={remove} className="btn-danger w-full">Delete request</button>
            {error && <p className="text-sm text-rose-600">{error}</p>}
          </div>
        ) : post.status !== "open" ? (
          <p className="card text-sm text-stone-600">This request is {post.status}. It no longer takes offers.</p>
        ) : !user ? (
          <div className="card space-y-2 text-center">
            <p className="text-sm text-stone-600">Have this item? Log in to offer it.</p>
            <Link href={`/login?next=/wanted/${post.id}`} className="btn w-full">Log in to offer</Link>
          </div>
        ) : (
          <form onSubmit={offer} className="card space-y-3">
            <h2 className="font-semibold">Offer one of your listings</h2>
            {myItems.length === 0 ? (
              <p className="text-sm text-stone-600">
                You have no listings yet. <Link href="/items/new" className="font-semibold text-brand-700 underline">List this item</Link>, then come back and offer it.
              </p>
            ) : (
              <>
                <select className="input" value={pick} onChange={(e) => setPick(e.target.value)} required>
                  <option value="">Choose a listing</option>
                  {myItems.map((i) => (
                    <option key={i.id} value={i.id} disabled={offered.has(i.id)}>
                      {i.title} · {inr(i.price_per_day)}/day{offered.has(i.id) ? " (offered)" : ""}
                    </option>
                  ))}
                </select>
                <textarea className="input" rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Short note, e.g. condition or pickup times" />
                {error && <p className="text-sm text-rose-600">{error}</p>}
                <button className="btn w-full" disabled={busy || !pick}>{busy ? "Sending…" : "Send offer"}</button>
                <Link href="/items/new" className="block text-center text-sm text-brand-700 underline">Or list a new item</Link>
              </>
            )}
          </form>
        )}
      </aside>
    </div>
  );
}
