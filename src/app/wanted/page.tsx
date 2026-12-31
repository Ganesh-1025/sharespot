"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Category, WantedPost } from "@/lib/types";
import { fmtDate, inr, todayISO } from "@/lib/utils";
import { useAuth } from "@/components/layout/AuthProvider";
import CategoryPicture from "@/components/ui/CategoryPicture";

export default function WantedList() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [posts, setPosts] = useState<WantedPost[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<number | null>(null);
  const [city, setCity] = useState("");

  useEffect(() => {
    supabase.from("categories").select("*").order("position").order("id").then(({ data }) => setCategories(data ?? []));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    let req = supabase
      .from("wanted_posts")
      .select("*, categories(name, icon), poster:profiles(full_name)")
      .eq("status", "open")
      .or(`end_date.is.null,end_date.gte.${todayISO()}`)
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
      <section className="hero bleed -mt-6 grid items-end gap-8 py-12 lg:grid-cols-[1fr_auto] lg:py-0">
        <div className="max-w-xl space-y-4 lg:self-center lg:py-16">
          <h1 className="text-3xl font-bold sm:text-5xl">Wanted</h1>
          <p className="text-stone-800">People nearby are looking for these. Got one sitting at home? Offer it and earn from it.</p>
          <Link href={user ? "/wanted/new" : "/login?next=/wanted/new"} className="btn btn-pill">
            Post what you need
          </Link>
        </div>
        <div aria-hidden className="hidden items-end gap-3 self-end pt-10 lg:flex">
          {["Camping", "Cameras", "Tools"].map((name, i) => (
            <CategoryPicture key={name} name={name} className={`w-44 rounded-t-2xl object-[88%_50%] shadow-[var(--e2)] xl:w-56 ${["h-52", "h-72", "h-60"][i]}`} />
          ))}
        </div>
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {posts.map((p) => (
          <Link key={p.id} href={`/wanted/${p.id}`} className="card group flex flex-col overflow-hidden p-0 transition-shadow duration-200 hover:shadow-[var(--e2)]">
            <div className="relative aspect-[3/2] overflow-hidden">
              <CategoryPicture name={p.categories?.name} icon={p.categories?.icon} className="h-full w-full transition-transform duration-500 [transition-timing-function:var(--ease-out)] group-hover:scale-[1.03]" />
              {p.max_price_per_day != null && (
                <span className="tabular absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-sm font-semibold">up to {inr(p.max_price_per_day)}/day</span>
              )}
            </div>
            <div className="flex flex-1 flex-col gap-2 p-5">
              <h2 className="text-lg font-semibold leading-snug">{p.title}</h2>
              {p.description && <p className="line-clamp-2 text-sm text-stone-600">{p.description}</p>}
              <p className="text-sm text-stone-600">
                {p.city || "Any city"}
                {p.start_date && <><br />{fmtDate(p.start_date)}{p.end_date && p.end_date !== p.start_date && ` to ${fmtDate(p.end_date)}`}</>}
              </p>
              <p className="mt-auto flex justify-between gap-3 border-t border-stone-200 pt-3 text-xs text-stone-500">
                <span className="truncate">{p.poster?.full_name || "Someone"}, {fmtDate(p.created_at)}</span>
                <span className="shrink-0">{counts[p.id] ? `${counts[p.id]} offer${counts[p.id] > 1 ? "s" : ""}` : "No offers yet"}</span>
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
