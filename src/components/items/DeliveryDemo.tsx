"use client";

import { useEffect, useState } from "react";
import type { Item } from "@/lib/types";
import { distanceKm, fmtDate, inr } from "@/lib/utils";
import { canPayOnline, payOnline } from "@/lib/razorpay";
import { PinMap } from "@/components/maps";

/**
 * Delivery demo. Rentals go by a local agent the same day, purchases go by Ekart in 2 to 3 days.
 * Nothing is really booked: the order lives in this browser and moves one step every few seconds.
 */
const STEP_MS = 6000;
const RENT_STEPS = ["Order placed", "Agent is going to the owner", "Agent picked up the item", "Delivered to you"];
const SALE_STEPS = ["Order placed", "Ekart picked up the parcel", "On the way to your city", "Out for delivery", "Delivered to you"];
const MAX_KM = 30;
const NOT_DELIVERED = ["Home Rent", "Land Lease"];

type Order = { placedAt: number; fee: number; online?: boolean };

export default function DeliveryDemo({ item }: { item: Item }) {
  const sale = item.listing_type === "sale";
  const steps = sale ? SALE_STEPS : RENT_STEPS;
  const key = `sharespot:delivery:${item.id}`;
  const [open, setOpen] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [now, setNow] = useState(0);
  const [drop, setDrop] = useState<{ lat: number; lng: number } | null>(null);
  const [mapKey, setMapKey] = useState(0); // a new key re-centres the map on the visitor
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (typeof saved?.placedAt === "number" && typeof saved?.fee === "number") setOrder(saved);
    } catch {
      // Storage blocked: the demo starts fresh.
    }
    setNow(Date.now());
  }, [key]);

  const step = order ? Math.min(steps.length - 1, Math.max(0, Math.floor((now - order.placedAt) / STEP_MS))) : 0;
  const done = step === steps.length - 1;
  useEffect(() => {
    if (!order || done) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [order, done]);

  if (NOT_DELIVERED.includes(item.categories?.name ?? "") || (!sale && item.lat == null)) return null;

  const km = !sale && drop && item.lat != null && item.lng != null ? distanceKm(item.lat, item.lng, drop.lat, drop.lng) : null;
  const tooFar = km != null && km > MAX_KM;
  const fee = sale ? 120 : km != null && !tooFar ? 40 + Math.ceil(Math.max(0, km - 3)) * 10 : null;

  const save = (o: Order | null) => {
    setOrder(o);
    setNow(Date.now());
    try {
      if (o) localStorage.setItem(key, JSON.stringify(o));
      else localStorage.removeItem(key);
    } catch {
      // Storage blocked: the order still shows until the page is closed.
    }
  };
  const locate = () => {
    setError("");
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        setDrop({ lat: p.coords.latitude, lng: p.coords.longitude });
        setMapKey((k) => k + 1);
      },
      () => setError("Could not get your location. Click the map instead.")
    );
  };

  return (
    <div className="card space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{sale ? "Delivery by Ekart" : "Instant delivery"}</h3>
          <p className="text-sm text-stone-600">
            {sale ? "At your door in 2 to 3 days." : "A local agent brings it from the owner today."}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-accent-100 px-2 py-0.5 text-xs font-medium text-accent-800">Demo</span>
      </div>

      {order ? (
        <>
          <ol className="space-y-2.5" aria-live="polite">
            {steps.map((s, n) => (
              <li key={s} aria-current={n === step ? "step" : undefined} className={`flex items-center gap-3 text-sm ${n <= step ? "font-medium text-stone-900" : "text-stone-500"}`}>
                <span className={`h-3 w-3 shrink-0 rounded-full ${n < step || done ? "bg-ok" : n === step ? "bg-clay" : "bg-stone-300"}`} />
                {s}
              </li>
            ))}
          </ol>
          <p className="rounded-xl bg-stone-50 p-3 text-sm">
            {done
              ? `Delivery fee of ${inr(order.fee)} paid ${order.online ? "online" : "in cash"}.`
              : order.online
                ? `${inr(order.fee)} paid online (test payment).${sale ? ` Expected by ${fmtDate(new Date(order.placedAt + 3 * 86400000).toISOString())}.` : ""}`
              : `Keep ${inr(order.fee)} in cash for the ${sale ? `Ekart courier. Expected by ${fmtDate(new Date(order.placedAt + 3 * 86400000).toISOString())}` : "agent"}.`}
          </p>
          <button type="button" onClick={() => { save(null); setOpen(false); }} className="btn-ghost w-full">{done ? "Start again" : "Cancel delivery"}</button>
        </>
      ) : !open ? (
        <button type="button" onClick={() => setOpen(true)} className="btn-ghost w-full">
          Get it delivered{sale ? ` for ${inr(120)}` : ` from ${inr(40)}`}
        </button>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const online = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "online";
            if (fee == null) return setError(tooFar ? `Instant delivery goes up to ${MAX_KM} km.` : "Mark your place on the map first.");
            setError("");
            if (online) {
              setPaying(true);
              const problem = await payOnline(fee, `Delivery of ${item.title}`);
              setPaying(false);
              if (problem) return setError(problem);
            }
            save({ placedAt: Date.now(), fee, online });
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor="drop-address" className="label">Your address</label>
            <textarea id="drop-address" className="input" rows={2} maxLength={300} required placeholder="House number, street, area, PIN code" />
          </div>
          {!sale && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="label !mb-0">Mark your place</span>
                <button type="button" onClick={locate} className="text-sm font-semibold underline">Use my location</button>
              </div>
              {/* Opens on the item's own area, so the visitor does not start from a map of India. */}
              <PinMap key={mapKey} lat={drop?.lat ?? item.lat} lng={drop?.lng ?? item.lng} onPick={(lat, lng) => { setError(""); setDrop({ lat, lng }); }} height={200} />
            </div>
          )}
          <div className="flex justify-between rounded-xl bg-stone-50 p-3 text-sm">
            <span>Delivery fee{km != null && ` (${km.toFixed(1)} km)`}</span>
            <span className="font-semibold">{fee != null ? inr(fee) : tooFar ? "Too far" : "Click the map"}</span>
          </div>
          {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
          {canPayOnline && (
            <button value="online" className="btn w-full" disabled={tooFar || paying}>{paying ? "Waiting for payment…" : "Pay online"}</button>
          )}
          <button value="cash" className={`${canPayOnline ? "btn-ghost" : "btn"} w-full`} disabled={tooFar || paying}>Pay cash on delivery</button>
          <p className="text-center text-xs text-stone-500">Demo only. No courier is booked and no money is taken.</p>
        </form>
      )}
    </div>
  );
}
