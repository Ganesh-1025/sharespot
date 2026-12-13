"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Category, WantedPost } from "@/lib/types";
import { fmtDate, inr } from "@/lib/utils";
import { useAuth } from "@/components/layout/AuthProvider";

export default function WantedList() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [posts, setPosts] = useState<WantedPost[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<number | null>(null);
  const [city, setCity] = useState("");

  useEffect(() => {
    supabase.from("categories").select("*").order("id").then(({ data }) => setCategories(data ?? []));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    let req = supabase
      .from("wanted_posts")
      .select("*, categories(name, icon), poster:profiles(full_name)")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(100);
    if (category) req = req.eq("category_id", category);
    if (city.trim()) req = req.ilike("city", `%${city.trim()}%`);
    req.then(async ({ data }) => {
      if (cancelled) return;
      const list = (data ?? []) as WantedPost[];
      setPosts(list);
      setLoading(false);
      if (list.length) {
        const { data: c } = await supabase.rpc("wanted_offer_counts", { p_ids: list.map((p) => p.id) });
        if (!cancelled) setCounts(Object.fromEntries((c ?? []).map((x: { wanted_id: string; offer_count: number }) => [x.wanted_id, x.offer_count])));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [category, city]);

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-gradient-to-br from-brand-800 to-brand-950 px-6 py-8 text-white sm:px-10">
        <div className="max-w-xl space-y-2">
          <h1 className="text-3xl font-bold">Wanted</h1>
          <p className="text-brand-100">People nearby are looking for these. Got one sitting at home? Offer it and earn from it.</p>
        </div>
        <Link href={user ? "/wanted/new" : "/login?next=/wanted/new"} className="rounded-xl bg-accent-400 px-5 py-3 font-semibold text-brand-950 hover:bg-accent-300">
          + Post what you need
        </Link>
      </section>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <select className="input sm:!w-56" value={category ?? ""} onChange={(e) => setCategory(e.target.value ? Number(e.target.value) : null)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
          ))}
        </select>
        <input className="input sm:!w-56" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
        <p className="text-sm text-stone-500 sm:ml-auto">{loading ? "Loading…" : `${posts.length} open request${posts.length === 1 ? "" : "s"}`}</p>
      </div>

      {!loading && posts.length === 0 && (
        <div className="card text-center text-stone-500">No open requests here yet.</div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {posts.map((p) => (
          <Link key={p.id} href={`/wanted/${p.id}`} className="card space-y-2 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-semibold">{p.title}</h2>
              {p.max_price_per_day != null && (
                <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-sm font-medium text-brand-700">up to {inr(p.max_price_per_day)}/day</span>
              )}
            </div>
            {p.description && <p className="line-clamp-2 text-sm text-stone-600">{p.description}</p>}
            <p className="text-sm text-stone-500">
              {p.categories ? `${p.categories.icon} ${p.categories.name} · ` : ""}
              {p.city || "Any city"}
              {p.start_date && ` · ${fmtDate(p.start_date)}${p.end_date && p.end_date !== p.start_date ? ` – ${fmtDate(p.end_date)}` : ""}`}
            </p>
            <p className="flex justify-between text-xs text-stone-400">
              <span>{p.poster?.full_name || "Someone"} · {fmtDate(p.created_at)}</span>
              <span>{counts[p.id] ? `${counts[p.id]} offer${counts[p.id] > 1 ? "s" : ""}` : "No offers yet"}</span>
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
