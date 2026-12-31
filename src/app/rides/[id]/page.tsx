"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { RidePost, RideResponse, UserRating } from "@/lib/types";
import { fmtDate, fmtTime, inr, todayISO, VEHICLE_ICON, waLink } from "@/lib/utils";
import { useAuth } from "@/components/layout/AuthProvider";
import PersonRating from "@/components/ratings/PersonRating";
import ChatButton from "@/components/items/ChatButton";

const STATUS_STYLE: Record<RideResponse["status"], string> = {
  pending: "bg-accent-100 text-accent-800",
  accepted: "bg-ok-soft text-ok",
  declined: "bg-stone-100 text-stone-500",
};

export default function RideDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [ride, setRide] = useState<RidePost | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [responses, setResponses] = useState<RideResponse[]>([]);
  const [ratings, setRatings] = useState<Record<string, UserRating>>({});
  const [posterPhone, setPosterPhone] = useState<string | null>(null);
  const [chats, setChats] = useState<Record<string, string>>({}); // person who opened a chat about this ride -> chat id
  const [seats, setSeats] = useState(1);
  const [price, setPrice] = useState("");
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data: r } = await supabase.from("ride_posts").select("*, poster:profiles(full_name)").eq("id", id).maybeSingle();
    if (!r) return setNotFound(true);
    const ride = r as RidePost;
    setRide(ride);
    // RLS: the poster gets every response, anyone else only their own.
    const { data: rs } = await supabase
      .from("ride_responses")
      .select("*, rider:profiles!ride_responses_user_id_fkey(full_name)")
      .eq("ride_id", id)
      .order("created_at");
    const list = (rs ?? []) as RideResponse[];
    setResponses(list);
    // RLS: the poster's phone comes back only for the poster or an accepted rider.
    const { data: c } = await supabase.from("ride_post_contacts").select("phone").eq("ride_id", id).maybeSingle();
    setPosterPhone(c?.phone ?? null);
    // RLS: the poster gets every chat about this ride.
    const { data: cs } = await supabase.from("conversations").select("id, buyer_id").eq("ride_id", id);
    setChats(Object.fromEntries((cs ?? []).map((x: { id: string; buyer_id: string }) => [x.buyer_id, x.id])));
    const people = [...new Set([ride.user_id, ...list.map((x) => x.user_id)])];
    const { data: ur } = await supabase.from("user_ratings").select("*").in("user_id", people);
    setRatings(Object.fromEntries((ur ?? []).map((x: UserRating) => [x.user_id, x])));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (notFound) return <p className="card">This ride does not exist or was removed.</p>;
  if (!ride) return <div className="h-60 animate-pulse rounded-2xl bg-stone-200" />;

  const offer = ride.kind === "offer";
  const past = ride.depart_date < todayISO();
  const isPoster = user?.id === ride.user_id;
  const mine = !isPoster ? responses.find((r) => r.user_id === user?.id) : undefined;
  const route = `${ride.from_city} → ${ride.to_city}`;
  const when = `${fmtDate(ride.depart_date)}${ride.depart_time ? ` · ${fmtTime(ride.depart_time)}` : ""}`;
  const accepted = responses.filter((r) => r.status === "accepted");

  const respond = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setError("");
    const { error } = await supabase.from("ride_responses").insert({
      ride_id: ride.id,
      user_id: user.id,
      seats,
      offered_price: price === "" ? null : Number(price),
      message: message.trim() || null,
      phone: phone.trim(),
    });
    setBusy(false);
    if (error) return setError(error.message.includes("duplicate") ? "You already responded to this ride." : error.message);
    load();
  };

  const decide = async (responseId: string, status: RideResponse["status"]) => {
    setError("");
    const { error } = await supabase.from("ride_responses").update({ status }).eq("id", responseId);
    if (error) return setError(error.message);
    load();
  };

  const withdraw = async () => {
    if (!mine || !confirm("Withdraw your response?")) return;
    const { error } = await supabase.from("ride_responses").delete().eq("id", mine.id);
    if (error) return setError(error.message);
    load();
  };

  const setStatus = async (status: RidePost["status"]) => {
    const { error } = await supabase.from("ride_posts").update({ status }).eq("id", ride.id);
    if (error) return setError(error.message);
    setRide({ ...ride, status });
  };

  const remove = async () => {
    if (!confirm("Delete this ride and every response to it? This cannot be undone.")) return;
    const { error } = await supabase.from("ride_posts").delete().eq("id", ride.id);
    if (error) return setError(error.message);
    router.push("/rides");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <Link href="/rides" className="text-sm text-stone-500 hover:underline">← All rides</Link>

        <div className="card space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${offer ? "bg-ok-soft text-ok" : "bg-clay-soft text-stone-900"}`}>
              {offer ? `${VEHICLE_ICON[ride.vehicle]} Seat offered` : "🙋 Ride wanted"}
            </span>
            {past && ride.status === "open" && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600">Date passed</span>}
            {ride.status !== "open" && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium capitalize text-stone-600">{ride.status}</span>}
          </div>
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold sm:text-3xl">
            {ride.from_city} <span className="text-stone-400">→</span> {ride.to_city}
          </h1>
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-stone-50 p-3 text-sm sm:grid-cols-4">
            <div><dt className="text-stone-500">When</dt><dd className="font-medium">{when}</dd></div>
            <div><dt className="text-stone-500">{offer ? "Vehicle" : "Fine with"}</dt><dd className="font-medium capitalize">{VEHICLE_ICON[ride.vehicle]} {ride.vehicle === "other" && !offer ? "anything" : ride.vehicle}</dd></div>
            <div><dt className="text-stone-500">{offer ? "Seats" : "People"}</dt><dd className="font-medium">{ride.seats}</dd></div>
            <div>
              <dt className="text-stone-500">{offer ? "Cost share" : "Will pay"}</dt>
              <dd className="font-medium">{ride.price_per_seat == null ? "Discuss" : ride.price_per_seat === 0 ? "Free" : `${inr(ride.price_per_seat)}${offer ? "/seat" : ""}`}</dd>
            </div>
          </dl>
          {ride.note && <p className="whitespace-pre-line text-stone-700">{ride.note}</p>}
          <p className="text-sm text-stone-500">
            Posted by <PersonRating userId={ride.user_id} name={ride.poster?.full_name} rating={ratings[ride.user_id]} fallback="Rider" />
          </p>
        </div>

        {isPoster && (
          <div className="card space-y-3">
            <h2 className="font-semibold">{offer ? "People who want to join" : "People who can take you"} ({responses.length})</h2>
            {responses.length === 0 && <p className="text-sm text-stone-500">No responses yet. Share this page to find someone faster.</p>}
            {responses.map((r) => (
              <div key={r.id} className="space-y-2 rounded-xl border border-stone-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <PersonRating userId={r.user_id} name={r.rider?.full_name} rating={ratings[r.user_id]} fallback="Rider" />
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[r.status]}`}>{r.status}</span>
                </div>
                <p className="text-sm text-stone-600">
                  {r.seats} {r.seats > 1 ? "people" : "person"}
                  {r.offered_price != null && ` · ${offer ? "offers" : "asks"} ${inr(r.offered_price)}`}
                </p>
                {r.message && <p className="text-sm italic text-stone-500">“{r.message}”</p>}
                {r.status === "accepted" && <ContactButtons phone={r.phone} text={`Hi, about our ride ${route} on ${when} (ShareSpot)`} />}
                <div className="flex flex-wrap gap-2">
                  {r.status !== "accepted" && <button onClick={() => decide(r.id, "accepted")} className="btn">Accept</button>}
                  {r.status !== "declined" && <button onClick={() => decide(r.id, "declined")} className="btn-ghost">Decline</button>}
                  {chats[r.user_id] && <Link href={`/chats/${chats[r.user_id]}`} className="btn-ghost">Chat</Link>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        {isPoster ? (
          <div className="card space-y-2">
            <p className="rounded-xl bg-stone-100 p-3 text-sm">
              This is your {offer ? "ride" : "request"}. Accept someone to swap phone numbers.
              {accepted.length > 0 && ` ${accepted.length} accepted.`}
            </p>
            {ride.status === "open" ? (
              <>
                <button onClick={() => setStatus("full")} className="btn w-full">{offer ? "Mark as full" : "I found a ride"}</button>
                <button onClick={() => setStatus("closed")} className="btn-ghost w-full">Close</button>
              </>
            ) : (
              <button onClick={() => setStatus("open")} className="btn-ghost w-full">Reopen</button>
            )}
            <button onClick={remove} className="btn-danger w-full">Delete</button>
            {error && <p className="text-sm text-rose-600">{error}</p>}
          </div>
        ) : mine ? (
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Your response</h2>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[mine.status]}`}>{mine.status}</span>
            </div>
            {mine.status === "pending" && <p className="text-sm text-stone-600">Waiting for {ride.poster?.full_name || "the poster"} to reply.</p>}
            {mine.status === "declined" && <p className="text-sm text-stone-600">Not this time. Try another ride on this route.</p>}
            {mine.status === "accepted" && (
              <>
                <p className="text-sm text-brand-700">Accepted! Contact {ride.poster?.full_name || "the poster"} to fix the pickup point.</p>
                {posterPhone && <ContactButtons phone={posterPhone} text={`Hi, about our ride ${route} on ${when} (ShareSpot)`} />}
              </>
            )}
            <button onClick={withdraw} className="btn-ghost w-full">Withdraw</button>
            {error && <p className="text-sm text-rose-600">{error}</p>}
          </div>
        ) : ride.status !== "open" ? (
          <p className="card text-sm text-stone-600">This {offer ? "ride" : "request"} is {ride.status}. It no longer takes responses.</p>
        ) : past ? (
          <p className="card text-sm text-stone-600">The date for this {offer ? "ride" : "request"} has passed. It no longer takes responses.</p>
        ) : !user ? (
          <div className="card space-y-2 text-center">
            <p className="text-sm text-stone-600">{offer ? "Going the same way?" : "Heading that way?"} Log in to respond.</p>
            <Link href={`/login?next=/rides/${ride.id}`} className="btn w-full">Log in to respond</Link>
          </div>
        ) : (
          <form onSubmit={respond} className="card space-y-3">
            <h2 className="font-semibold">{offer ? "Ask to join this ride" : "Offer to take them"}</h2>
            {offer && (
              <div>
                <label className="label">People</label>
                <input className="input" type="number" min={1} max={ride.seats} value={seats} onChange={(e) => setSeats(Number(e.target.value) || 1)} />
              </div>
            )}
            <div>
              <label className="label">{offer ? "You'll pay (₹, optional)" : "You'd ask (₹, optional)"}</label>
              <input className="input" type="number" min={0} step={10} value={price} onChange={(e) => setPrice(e.target.value)} placeholder={ride.price_per_seat != null ? String(ride.price_per_seat) : "e.g. 200"} />
            </div>
            <textarea className="input" rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={offer ? "Where can they pick you up?" : "Your vehicle, when you leave, pickup point"} />
            <div>
              <label className="label">Your phone</label>
              <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required pattern="[0-9+ \-]{7,20}" placeholder="98xxxxxx10" />
              <p className="mt-1 text-xs text-stone-500">Shared only with {ride.poster?.full_name || "the poster"}. You get their number once they accept.</p>
            </div>
            {error && <p className="text-sm text-rose-600">{error}</p>}
            <button className="btn w-full" disabled={busy}>{busy ? "Sending…" : offer ? "Request a seat" : "Offer a ride"}</button>
          </form>
        )}

        {!isPoster && (mine || (ride.status === "open" && !past)) && (
          <div className="card space-y-2">
            <p className="text-sm text-stone-600">Questions first? Message {ride.poster?.full_name?.trim() || "the poster"} here. Your number stays private.</p>
            <ChatButton about={{ rideId: ride.id }} userId={user?.id ?? null} label={offer ? "Chat about this ride" : "Chat with them"} />
          </div>
        )}
        {isPoster && Object.keys(chats).length > 0 && (
          <Link href="/chats" className="card block text-sm font-semibold hover:underline">
            {Object.keys(chats).length} {Object.keys(chats).length > 1 ? "people are" : "person is"} chatting with you about this
          </Link>
        )}

        <div className="card space-y-1 text-sm text-stone-600">
          <h3 className="font-semibold text-stone-800">Ride safe</h3>
          <p>Meet at a public place. Check the person&apos;s ratings and talk on the phone first.</p>
          <p>Share your trip with family. Pillion riders must wear a helmet.</p>
          <p>Agree on the cost before you start. Pay in person.</p>
        </div>
      </aside>
    </div>
  );
}

function ContactButtons({ phone, text }: { phone: string; text: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className="btn-ghost">📞 {phone}</a>
      <a href={waLink(phone, text)} target="_blank" rel="noopener noreferrer" className="btn">WhatsApp</a>
    </div>
  );
}
