"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { DonationRequest, Item, Profile } from "@/lib/types";
import { fmtDate, waLink } from "@/lib/utils";

const STATUS_STYLE: Record<DonationRequest["status"], string> = {
  pending: "bg-accent-100 text-accent-800",
  accepted: "bg-brand-100 text-brand-800",
  declined: "bg-stone-100 text-stone-500",
};

const ngoLabel = (r: DonationRequest) => r.ngo?.ngo_name || r.ngo?.full_name || "NGO";

/** Right-hand panel of a donation listing: NGOs ask for it, the owner picks one. */
export default function DonationPanel({
  item,
  isOwner,
  me,
  signedIn,
  onChange,
}: {
  item: Item;
  isOwner: boolean;
  me: Profile | null;
  signedIn: boolean;
  onChange: () => void;
}) {
  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [donee, setDonee] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!signedIn) return setRequests([]);
    // RLS: the owner gets every request, an NGO only its own.
    const { data } = await supabase
      .from("donation_requests")
      .select("*, ngo:profiles!donation_requests_ngo_id_fkey(full_name, ngo_name)")
      .eq("item_id", item.id)
      .order("created_at");
    setRequests((data ?? []) as DonationRequest[]);
  }, [item.id, signedIn]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!item.donated_to) return setDonee(null);
    supabase
      .from("profiles")
      .select("full_name, ngo_name")
      .eq("id", item.donated_to)
      .maybeSingle()
      .then(({ data }) => setDonee(data?.ngo_name || data?.full_name || "an NGO"));
  }, [item.donated_to]);

  const mine = !isOwner ? requests.find((r) => r.ngo_id === me?.id) : undefined;
  const verifiedNgo = !!me?.is_ngo && !!me?.ngo_verified;

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me) return;
    setBusy(true);
    setError("");
    const { error } = await supabase
      .from("donation_requests")
      .insert({ item_id: item.id, ngo_id: me.id, message: message.trim() || null, phone: phone.trim() });
    setBusy(false);
    if (error) return setError(error.message.includes("duplicate") ? "You already asked for this item." : error.message);
    load();
  };

  const decide = async (id: string, status: DonationRequest["status"]) => {
    if (status === "accepted" && !confirm("Donate this item to this NGO? Other requests will be declined.")) return;
    setError("");
    const { error } = await supabase.from("donation_requests").update({ status }).eq("id", id);
    if (error) return setError(error.message);
    await load();
    onChange();
  };

  const withdraw = async () => {
    if (!mine) return;
    const { error } = await supabase.from("donation_requests").delete().eq("id", mine.id);
    if (error) return setError(error.message);
    load();
  };

  return (
    <div className="card space-y-4">
      <div>
        <p className="text-2xl font-bold text-brand-700">🎁 Free donation</p>
        <p className="text-sm text-stone-600">The owner is giving this away to an NGO. No rent, no deposit, nothing to return.</p>
      </div>

      {item.donated_to && (
        <p className="rounded-xl bg-brand-50 p-3 text-sm font-medium text-brand-800">
          Donated to {donee ?? "an NGO"}
          {item.donated_at && ` on ${fmtDate(item.donated_at)}`}. Thank you!
        </p>
      )}

      {isOwner ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold">NGO requests ({requests.length})</h3>
          {requests.length === 0 && <p className="text-sm text-stone-500">No NGO has asked yet. Verified NGOs nearby will see this listing.</p>}
          {requests.map((r) => (
            <div key={r.id} className="space-y-2 rounded-xl border border-stone-200 p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <Link href={`/users/${r.ngo_id}`} className="font-medium hover:underline">✓ {ngoLabel(r)}</Link>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[r.status]}`}>{r.status}</span>
              </div>
              {r.message && <p className="italic text-stone-600">“{r.message}”</p>}
              {r.status !== "declined" && (
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:${r.phone.replace(/[^0-9+]/g, "")}`} className="btn-ghost">📞 {r.phone}</a>
                  <a href={waLink(r.phone, `Hi, about my donation "${item.title}" on ShareSpot`)} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                    WhatsApp
                  </a>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {r.status === "pending" && !item.donated_to && (
                  <>
                    <button onClick={() => decide(r.id, "accepted")} className="btn">Donate to them</button>
                    <button onClick={() => decide(r.id, "declined")} className="btn-ghost">Decline</button>
                  </>
                )}
                {r.status === "accepted" && (
                  <button onClick={() => decide(r.id, "declined")} className="btn-ghost">Undo, they didn&apos;t collect</button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : mine ? (
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Your request</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[mine.status]}`}>{mine.status}</span>
          </div>
          {mine.status === "pending" && <p className="text-stone-600">The owner will call you on {mine.phone} if they pick you.</p>}
          {mine.status === "accepted" && <p className="text-brand-700">The owner chose you! They will contact you on {mine.phone} to arrange pickup.</p>}
          {mine.status === "declined" && <p className="text-stone-600">The owner gave this to someone else this time.</p>}
          {mine.status === "pending" && <button onClick={withdraw} className="btn-ghost w-full">Withdraw request</button>}
        </div>
      ) : item.donated_to ? null : !signedIn ? (
        <div className="space-y-2 text-center">
          <p className="text-sm text-stone-600">Are you an NGO? Log in to ask for this item.</p>
          <Link href={`/login?next=/items/${item.id}`} className="btn w-full">Log in</Link>
        </div>
      ) : !verifiedNgo ? (
        <p className="rounded-xl bg-stone-100 p-3 text-sm text-stone-600">
          Only verified NGOs can ask for donations.{" "}
          {me?.is_ngo ? "Your NGO is waiting for verification." : <><Link href="/profile" className="font-semibold text-brand-700 underline">Register your NGO</Link> in your profile.</>}
        </p>
      ) : (
        <form onSubmit={ask} className="space-y-3">
          <textarea className="input" rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How will your NGO use it? e.g. for our evening classes in Madhapur" />
          <div>
            <label className="label">Phone for pickup</label>
            <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required pattern="[0-9+ \-]{7,20}" placeholder="98xxxxxx10" />
            <p className="mt-1 text-xs text-stone-500">Shared only with the owner.</p>
          </div>
          <button className="btn w-full" disabled={busy}>{busy ? "Sending…" : "Ask for this donation"}</button>
        </form>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}
