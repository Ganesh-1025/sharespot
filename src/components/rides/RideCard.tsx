import Link from "next/link";
import type { RidePost } from "@/lib/types";
import { fmtDate, fmtTime, inr, VEHICLE_ICON } from "@/lib/utils";

export default function RideCard({ ride: r, responses }: { ride: RidePost; responses?: number }) {
  const offer = r.kind === "offer";
  return (
    <Link href={`/rides/${r.id}`} className="card space-y-3 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${offer ? "bg-brand-100 text-brand-800" : "bg-brand-100 text-brand-800"}`}>
          {offer ? `${VEHICLE_ICON[r.vehicle]} Seat${r.seats > 1 ? "s" : ""} offered` : "🙋 Ride wanted"}
        </span>
        {r.price_per_seat != null && (
          <span className="text-sm font-semibold text-brand-700">
            {r.price_per_seat === 0 ? "Free" : `${offer ? "" : "pays "}${inr(r.price_per_seat)}${offer ? "/seat" : ""}`}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 text-lg font-bold">
        <span className="truncate">{r.from_city}</span>
        <span className="text-stone-400">→</span>
        <span className="truncate">{r.to_city}</span>
      </div>
      <p className="text-sm text-stone-600">
        {fmtDate(r.depart_date)}
        {r.depart_time && ` · ${fmtTime(r.depart_time)}`} · {r.seats} {offer ? "seat" : "person"}
        {r.seats > 1 && "s"}
      </p>
      {r.note && <p className="line-clamp-2 text-sm text-stone-500">{r.note}</p>}
      <p className="flex justify-between text-xs text-stone-400">
        <span>{r.poster?.full_name || "Someone"}</span>
        {responses !== undefined && <span>{responses ? `${responses} response${responses > 1 ? "s" : ""}` : "No responses yet"}</span>}
      </p>
    </Link>
  );
}
