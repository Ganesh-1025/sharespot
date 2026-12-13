"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { RideKind, RidePost } from "@/lib/types";
import { todayISO } from "@/lib/utils";
import { useAuth } from "@/components/layout/AuthProvider";
import RideCard from "@/components/rides/RideCard";

type Filter = "all" | RideKind;

export default function RidesList() {
  const { user } = useAuth();
  const [rides, setRides] = useState<RidePost[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<Filter>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    let req = supabase
      .from("ride_posts")
      .select("*, poster:profiles(full_name)")
      .eq("status", "open")
      .gte("depart_date", todayISO())
      .order("depart_date")
      .order("depart_time", { nullsFirst: false })
      .limit(100);
    if (kind !== "all") req = req.eq("kind", kind);
    if (from.trim()) req = req.ilike("from_city", `%${from.trim()}%`);
    if (to.trim()) req = req.ilike("to_city", `%${to.trim()}%`);
    req.then(async ({ data }) => {
      if (cancelled) return;
      const list = (data ?? []) as RidePost[];
      setRides(list);
      setLoading(false);
      if (list.length) {
        const { data: c } = await supabase.rpc("ride_response_counts", { p_ids: list.map((r) => r.id) });
        if (!cancelled) setCounts(Object.fromEntries((c ?? []).map((x: { ride_id: string; response_count: number }) => [x.ride_id, x.response_count])));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [kind, from, to]);

  const newHref = (k: RideKind) => (user ? `/rides/new?kind=${k}` : `/login?next=/rides/new?kind=${k}`);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-brand-800 to-brand-950 px-6 py-8 text-white sm:px-10">
        <div className="max-w-2xl space-y-2">
          <h1 className="text-3xl font-bold">Ride share</h1>
          <p className="text-brand-100">
            Going somewhere on your bike with an empty seat? Post it and share the fuel cost. Need to get somewhere? Ask, and someone heading that way can take you.
          </p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={newHref("offer")} className="rounded-xl bg-accent-400 px-5 py-3 font-semibold text-brand-950 hover:bg-accent-300">
            🏍️ I&apos;m going, offer a seat
          </Link>
          <Link href={newHref("request")} className="rounded-xl border border-white/30 px-5 py-3 font-semibold text-white hover:bg-white/10">
            🙋 I need a ride
          </Link>
        </div>
      </section>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex gap-1 rounded-xl border border-stone-200 bg-white p-1">
          {([
            ["all", "All"],
            ["offer", "Seats offered"],
            ["request", "Rides wanted"],
          ] as [Filter, string][]).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${kind === k ? "bg-brand-600 text-white" : "text-stone-600 hover:bg-stone-50"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <input className="input sm:!w-44" placeholder="From" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input className="input sm:!w-44" placeholder="To" value={to} onChange={(e) => setTo(e.target.value)} />
        <p className="text-sm text-stone-500 sm:ml-auto">{loading ? "Loading…" : `${rides.length} upcoming`}</p>
      </div>

      {!loading && rides.length === 0 && (
        <div className="card text-center text-stone-500">
          No rides on this route yet. Be the first: <Link href={newHref("offer")} className="font-semibold text-brand-700 underline">offer a seat</Link> or{" "}
          <Link href={newHref("request")} className="font-semibold text-brand-700 underline">ask for a ride</Link>.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {rides.map((r) => (
          <RideCard key={r.id} ride={r} responses={counts[r.id] ?? 0} />
        ))}
      </div>
    </div>
  );
}
