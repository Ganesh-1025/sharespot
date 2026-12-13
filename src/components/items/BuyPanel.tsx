"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Item, PurchaseRequest, UserRating } from "@/lib/types";
import { CONDITION_LABEL, fmtDate, inr, waLink } from "@/lib/utils";
import PersonRating from "@/components/ratings/PersonRating";

const STATUS_STYLE: Record<PurchaseRequest["status"], string> = {
  pending: "bg-accent-100 text-accent-800",
  accepted: "bg-brand-100 text-brand-800",
  declined: "bg-stone-100 text-stone-500",
};

/** Right-hand panel of a sale listing: buyers send offers, the seller accepts one. */
export default function BuyPanel({
  item,
  isOwner,
  userId,
  onChange,
}: {
  item: Item;
  isOwner: boolean;
  userId: string | null;
  onChange: () => void;
}) {
  const [offers, setOffers] = useState<PurchaseRequest[]>([]);
  const [ratings, setRatings] = useState<Record<string, UserRating>>({});
  const [price, setPrice] = useState(item.sale_price != null ? String(item.sale_price) : "");
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!userId) return setOffers([]);
    // RLS: the seller gets every offer, a buyer only their own.
    const { data } = await supabase
      .from("purchase_requests")
      .select("*, buyer:profiles!purchase_requests_buyer_id_fkey(full_name)")
      .eq("item_id", item.id)
      .order("created_at");
    const list = (data ?? []) as PurchaseRequest[];
    setOffers(list);
    if (list.length) {
      const { data: ur } = await supabase.from("user_ratings").select("*").in("user_id", list.map((o) => o.buyer_id));
      setRatings(Object.fromEntries((ur ?? []).map((x: UserRating) => [x.user_id, x])));
    }
  }, [item.id, userId]);

  useEffect(() => {
    load();
  }, [load]);

  const mine = !isOwner ? offers.find((o) => o.buyer_id === userId) : undefined;
  const sold = !!item.sold_to;

  const offer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setBusy(true);
    setError("");
    const { error } = await supabase.from("purchase_requests").insert({
      item_id: item.id,
      buyer_id: userId,
      offer_price: Number(price),
      message: message.trim() || null,
      phone: phone.trim(),
    });
    setBusy(false);
    if (error) return setError(error.message.includes("duplicate") ? "You already sent an offer for this item." : error.message);
    load();
  };

  const decide = async (id: string, status: PurchaseRequest["status"]) => {
    if (status === "accepted" && !confirm("Sell to this buyer? Other offers will be declined and the item is marked sold.")) return;
    setError("");
    const { error } = await supabase.from("purchase_requests").update({ status }).eq("id", id);
    if (error) return setError(error.message);
    await load();
    onChange();
  };

  const withdraw = async () => {
    if (!mine) return;
    const { error } = await supabase.from("purchase_requests").delete().eq("id", mine.id);
    if (error) return setError(error.message);
    load();
  };

  return (
    <div className="card space-y-4">
      <div>
        <p className="text-3xl font-bold text-brand-700">{inr(item.sale_price ?? 0)}</p>
        <p className="text-sm text-stone-500">
          One-time price{item.condition && ` · Condition: ${CONDITION_LABEL[item.condition]}`}
        </p>
      </div>

      {sold && (
        <p className="rounded-xl bg-stone-900 p-3 text-sm font-medium text-white">
          Sold{item.sold_at && ` on ${fmtDate(item.sold_at)}`}.
        </p>
      )}

      {isOwner ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">Offers ({offers.length})</h3>
          {offers.length === 0 && <p className="text-sm text-stone-500">No offers yet. Share the listing to find a buyer faster.</p>}
          {offers.map((o) => (
            <div key={o.id} className="space-y-2 rounded-xl border border-stone-200 p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <PersonRating userId={o.buyer_id} name={o.buyer?.full_name} rating={ratings[o.buyer_id]} fallback="Buyer" />
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[o.status]}`}>{o.status}</span>
              </div>
              <p className="font-semibold">
                Offers {inr(o.offer_price)}
                {item.sale_price != null && o.offer_price < item.sale_price && (
                  <span className="ml-1 font-normal text-stone-500">({inr(item.sale_price - o.offer_price)} below your price)</span>
                )}
              </p>
              {o.message && <p className="italic text-stone-600">“{o.message}”</p>}
              {o.status !== "declined" && (
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:${o.phone.replace(/[^0-9+]/g, "")}`} className="btn-ghost">📞 {o.phone}</a>
                  <a href={waLink(o.phone, `Hi, about "${item.title}" on ShareSpot`)} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                    WhatsApp
                  </a>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {o.status === "pending" && !sold && (
                  <>
                    <button onClick={() => decide(o.id, "accepted")} className="btn">Accept &amp; sell</button>
                    <button onClick={() => decide(o.id, "declined")} className="btn-ghost">Decline</button>
                  </>
                )}
                {o.status === "accepted" && (
                  <button onClick={() => decide(o.id, "declined")} className="btn-ghost">Undo, sale fell through</button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : mine ? (
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Your offer: {inr(mine.offer_price)}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[mine.status]}`}>{mine.status}</span>
          </div>
          {mine.status === "pending" && <p className="text-stone-600">The seller will call you on {mine.phone} if they accept.</p>}
          {mine.status === "accepted" && <p className="text-brand-700">Accepted! The seller will contact you on {mine.phone}. Check the item before you pay.</p>}
          {mine.status === "declined" && <p className="text-stone-600">The seller went with another offer.</p>}
          {mine.status === "pending" && <button onClick={withdraw} className="btn-ghost w-full">Withdraw offer</button>}
        </div>
      ) : sold || !item.available ? (
        !sold && <p className="rounded-xl bg-stone-100 p-3 text-sm">The seller has paused this listing.</p>
      ) : !userId ? (
        <Link href={`/login?next=/items/${item.id}`} className="btn w-full">Log in to buy</Link>
      ) : (
        <form onSubmit={offer} className="space-y-3">
          <div>
            <label className="label">Your offer (₹)</label>
            <input className="input" type="number" min={0} step="1" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </div>
          <textarea className="input" rows={2} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="When can you pick it up?" />
          <div>
            <label className="label">Your phone</label>
            <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required pattern="[0-9+ \-]{7,20}" placeholder="98xxxxxx10" />
            <p className="mt-1 text-xs text-stone-500">Shared only with the seller.</p>
          </div>
          <button className="btn w-full" disabled={busy}>{busy ? "Sending…" : "Send offer"}</button>
          <p className="text-center text-xs text-stone-500">No online payment. Meet, check the item, then pay the seller.</p>
        </form>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}
