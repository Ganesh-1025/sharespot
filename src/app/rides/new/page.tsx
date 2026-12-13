"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { RideKind, RideVehicle } from "@/lib/types";
import { todayISO, VEHICLE_ICON } from "@/lib/utils";
import { useRequireAuth } from "@/lib/useRequireAuth";

export default function NewRidePage() {
  return (
    <Suspense fallback={null}>
      <NewRideForm />
    </Suspense>
  );
}

function NewRideForm() {
  const { user } = useRequireAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [kind, setKind] = useState<RideKind>(params.get("kind") === "request" ? "request" : "offer");
  const [vehicle, setVehicle] = useState<RideVehicle>("bike");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [seats, setSeats] = useState(1);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("city").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (data?.city) setFrom((c) => c || data.city.split(",")[0].trim());
    });
  }, [user]);

  if (!user) return null;
  const offer = kind === "offer";
  const maxSeats = offer && (vehicle === "bike" || vehicle === "scooter") ? 1 : 6;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (from.trim().toLowerCase() === to.trim().toLowerCase()) return setError("From and To must be different places.");
    setBusy(true);
    setError("");
    const { data, error } = await supabase
      .from("ride_posts")
      .insert({
        user_id: user.id,
        kind,
        vehicle,
        from_city: from.trim(),
        to_city: to.trim(),
        depart_date: date,
        depart_time: time || null,
        seats: Math.min(seats, maxSeats),
        price_per_seat: price === "" ? null : Number(price),
        note: note.trim() || null,
      })
      .select("id")
      .single();
    if (error) {
      setBusy(false);
      return setError(error.message);
    }
    const { error: ce } = await supabase.from("ride_post_contacts").insert({ ride_id: data.id, phone: phone.trim() });
    setBusy(false);
    if (ce) return setError("Ride posted, but the phone number was not saved: " + ce.message);
    router.push(`/rides/${data.id}`);
  };

  return (
    <form onSubmit={submit} className="card mx-auto max-w-xl space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">
        {([
          ["offer", "🏍️ I'm going, offer a seat"],
          ["request", "🙋 I need a ride"],
        ] as [RideKind, string][]).map(([k, label]) => (
          <button
            type="button"
            key={k}
            onClick={() => setKind(k)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${kind === k ? "bg-white text-brand-700 shadow-sm" : "text-stone-600"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-sm text-stone-500">
        {offer
          ? "Tell people where you're riding. Anyone going the same way can ask to join and share the cost."
          : "Tell people where you need to go. Someone heading that way can offer to take you."}
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label">From</label>
          <input className="input" value={from} onChange={(e) => setFrom(e.target.value)} required minLength={2} maxLength={120} placeholder="e.g. Kakinada" />
        </div>
        <div>
          <label className="label">To</label>
          <input className="input" value={to} onChange={(e) => setTo(e.target.value)} required minLength={2} maxLength={120} placeholder="e.g. Visakhapatnam" />
        </div>
        <div>
          <label className="label">Date</label>
          <input className="input" type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div>
          <label className="label">Time (optional)</label>
          <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="label">{offer ? "Your vehicle" : "Fine with"}</label>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(VEHICLE_ICON) as RideVehicle[]).map((v) => (
            <button
              type="button"
              key={v}
              onClick={() => setVehicle(v)}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium capitalize ${vehicle === v ? "border-brand-500 bg-brand-50 text-brand-700" : "border-stone-200 bg-white"}`}
            >
              {VEHICLE_ICON[v]} {v === "other" && !offer ? "anything" : v}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label">{offer ? "Seats free" : "People travelling"}</label>
          <input className="input" type="number" min={1} max={maxSeats} value={Math.min(seats, maxSeats)} onChange={(e) => setSeats(Number(e.target.value) || 1)} />
          {maxSeats === 1 && <p className="mt-1 text-xs text-stone-500">A bike takes one pillion rider.</p>}
        </div>
        <div>
          <label className="label">{offer ? "Cost share per seat (₹)" : "You'll pay (₹)"}</label>
          <input className="input" type="number" min={0} step={10} value={price} onChange={(e) => setPrice(e.target.value)} placeholder={offer ? "e.g. 200, 0 for free" : "e.g. 250"} />
        </div>
      </div>

      <div>
        <label className="label">Note (optional)</label>
        <textarea
          className="input"
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={offer ? "Pickup point, route, helmet available?" : "Luggage, flexible timing, where to pick you up"}
        />
      </div>

      <div>
        <label className="label">Your phone</label>
        <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required pattern="[0-9+ \-]{7,20}" placeholder="98xxxxxx10" />
        <p className="mt-1 text-xs text-stone-500">Hidden from everyone. Shown only to people you accept.</p>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? "Posting…" : offer ? "Post my ride" : "Post my request"}</button>
    </form>
  );
}
