"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Category, Item, Rating } from "@/lib/types";
import { distanceKm } from "@/lib/utils";
import ItemCard from "@/components/items/ItemCard";
import RecentlyViewed from "@/components/home/RecentlyViewed";
import MarketTabs from "@/components/layout/MarketTabs";
import HeroPhotos from "@/components/home/HeroPhotos";
import { ItemsMap } from "@/components/maps";
import { useAuth } from "@/components/layout/AuthProvider";

type Sort = "newest" | "top_rated" | "price_asc" | "price_desc" | "nearest";

export default function RentPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [ratings, setRatings] = useState<Record<string, Rating>>({});
  const [ratingsReady, setRatingsReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<number | null>(null);
  const [city, setCity] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [view, setView] = useState<"grid" | "map">("grid");
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState("");
  const [ngoOnly, setNgoOnly] = useState(false);
  const [bundlesOnly, setBundlesOnly] = useState(false);

  useEffect(() => {
    supabase
      .from("categories")
      .select("*")
      .order("id")
      .then(({ data }) => setCategories(data ?? []));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setRatingsReady(false);
    let req = supabase
      .from("items")
      .select("*, categories(name, icon), owner:profiles!items_owner_id_fkey(full_name, city)")
      .eq("listing_type", "rent")
      .order("created_at", { ascending: false })
      .limit(200);
    if (query) req = req.ilike("title", `%${query}%`);
    if (category) req = req.eq("category_id", category);
    if (city.trim()) req = req.ilike("city", `%${city.trim()}%`);
    if (ngoOnly) req = req.eq("donate_to_ngo", true);
    if (bundlesOnly) req = req.not("bundle_contents", "is", null);
    req.then(async ({ data }) => {
      if (cancelled) return;
      const list = (data ?? []) as Item[];
      setItems(list);
      setLoading(false);
      if (list.length) {
        const { data: r } = await supabase
          .from("item_ratings")
          .select("*")
          .in("item_id", list.map((i) => i.id));
        if (!cancelled) {
          setRatings(Object.fromEntries((r ?? []).map((x: Rating) => [x.item_id, x])));
          setRatingsReady(true);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [query, category, city, ngoOnly, bundlesOnly]);

  const locate = () => {
    setLocError("");
    if (!navigator.geolocation) return setLocError("Location is not supported in this browser.");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setMe({ lat: p.coords.latitude, lng: p.coords.longitude });
        setSort("nearest");
      },
      () => setLocError("Could not get your location. Allow location access and try again.")
    );
  };

  const sorted = useMemo(() => {
    const withDist = items.map((i) => ({
      item: i,
      dist: me && i.lat != null && i.lng != null ? distanceKm(me.lat, me.lng, i.lat, i.lng) : undefined,
    }));
    if (sort === "price_asc") withDist.sort((a, b) => a.item.price_per_day - b.item.price_per_day);
    if (sort === "price_desc") withDist.sort((a, b) => b.item.price_per_day - a.item.price_per_day);
    if (sort === "top_rated") {
      const score = (id: string) => Number(ratings[id]?.avg_rating ?? 0) * 100 + (ratings[id]?.review_count ?? 0);
      withDist.sort((a, b) => score(b.item.id) - score(a.item.id));
    }
    if (sort === "nearest") withDist.sort((a, b) => (a.dist ?? Infinity) - (b.dist ?? Infinity));
    return withDist;
  }, [items, sort, me, ratings]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MarketTabs />
        {/* Small shortcuts in place of the old full-width request and ride-share banners. */}
        <nav aria-label="More ways to share" className="flex flex-wrap gap-2 text-sm">
          <Link href="/wanted/new" className="chip">📝 Post a request</Link>
          <Link href="/rides" className="chip">🏍️ Find or offer a ride</Link>
        </nav>
      </div>

      <section className="hero px-6 py-10 sm:px-10 sm:py-14 xl:min-h-[372px]">
        <h1 className="max-w-xl text-3xl font-bold leading-[1.05] sm:text-5xl xl:max-w-[56%] xl:text-[2.75rem]">
          Rent anything you need, from people nearby.
        </h1>
        <p className="mt-4 max-w-lg text-brand-100 xl:max-w-[52%]">
          Books, cameras, tools, furniture and more. Earn from the things you own while they sit idle.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(q.trim());
          }}
          className="hero-search mt-7 xl:max-w-[55%]"
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="What do you want to rent? e.g. DSLR, drill, novel"
            aria-label="Search" className="flex-1"
          />
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            aria-label="City" className="sm:w-40"
          />
          <button>Search</button>
        </form>
        {!user && (
          <p className="mt-4 text-sm text-brand-100">
            Have something to lend?{" "}
            <Link href="/login" className="font-semibold text-accent-300 underline hover:text-accent-200">
              Sign up and list it free
            </Link>
          </p>
        )}
        <HeroPhotos items={items} mode="rent" />
      </section>

      <section className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <button
          onClick={() => setCategory(null)}
          className={`chip ${category === null ? "chip-on" : ""}`}
        >
          All
        </button>
        <button
          onClick={() => setNgoOnly((v) => !v)}
          className={`chip ${ngoOnly ? "chip-on" : ""}`}
        >
          🎁 Donations for NGOs
        </button>
        <button
          onClick={() => setBundlesOnly((v) => !v)}
          className={`chip ${bundlesOnly ? "chip-on" : ""}`}
        >
          📦 Bundles
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => setCategory(c.id === category ? null : c.id)}
            className={`chip ${category === c.id ? "chip-on" : ""}`}
          >
            {c.icon} {c.name}
          </button>
        ))}
      </section>

      <RecentlyViewed />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">
            {loading ? "Loading items…" : `${items.length} item${items.length === 1 ? "" : "s"}`}
            {query && <span className="font-normal text-stone-500"> for “{query}”</span>}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={locate} className="btn-ghost">
              📍 Near me
            </button>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="input !w-auto">
              <option value="newest">Newest</option>
              <option value="top_rated">Top rated</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="nearest" disabled={!me}>
                Nearest
              </option>
            </select>
            <div className="flex rounded-xl border border-stone-300 bg-white p-0.5 text-sm">
              {(["grid", "map"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`rounded-lg px-3 py-1.5 font-medium capitalize ${
                    view === v ? "bg-brand-600 text-white" : "text-stone-600"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>
        {locError && <p className="text-sm text-rose-600">{locError}</p>}

        {view === "map" ? (
          <ItemsMap items={items} me={me} />
        ) : !loading && items.length === 0 ? (
          <div className="card text-center text-stone-500">
            No items found.{" "}
            {user ? (
              <Link href="/items/new" className="font-semibold text-brand-700 underline">
                List the first one
              </Link>
            ) : (
              "Try another search."
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-stone-200" />
                ))
              : sorted.map(({ item, dist }) => (
                  <ItemCard key={item.id} item={item} rating={ratingsReady ? ratings[item.id] ?? null : undefined} distance={dist} />
                ))}
          </div>
        )}
      </section>
    </div>
  );
}
