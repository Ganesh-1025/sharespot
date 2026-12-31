"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Category, Item, Rating } from "@/lib/types";
import { collegeFirst, distanceKm } from "@/lib/utils";
import ItemCard from "@/components/items/ItemCard";
import Filters, { emptyFilters, inPriceRange, RENT_STOPS } from "@/components/items/Filters";
import RecentlyViewed from "@/components/home/RecentlyViewed";
import HeroPhotos from "@/components/home/HeroPhotos";
import { ItemsMap } from "@/components/maps";
import { useAuth } from "@/components/layout/AuthProvider";

type Sort = "college" | "newest" | "top_rated" | "price_asc" | "price_desc" | "nearest";

/** useSearchParams needs a Suspense boundary for the static build. */
export default function RentPage() {
  return (
    <Suspense>
      <RentMarket />
    </Suspense>
  );
}

function RentMarket() {
  const { user } = useAuth();
  const params = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [ratings, setRatings] = useState<Record<string, Rating>>({});
  const [ratingsReady, setRatingsReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(emptyFilters(RENT_STOPS));
  const [city, setCity] = useState("");
  const [sort, setSort] = useState<Sort>("college");
  const [view, setView] = useState<"grid" | "map">("grid");
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [locError, setLocError] = useState("");
  const [ngoOnly, setNgoOnly] = useState(false);
  const [bundlesOnly, setBundlesOnly] = useState(false);

  useEffect(() => {
    supabase
      .from("categories")
      .select("*")
      .order("position")
      .order("id")
      .then(({ data }) => setCategories(data ?? []));
  }, []);

  // Links from the home page and the top bar: /rent?category=3 and /rent?q=drill start fresh, with only that filter on.
  useEffect(() => {
    const text = params.get("q") ?? "";
    setQ(text);
    setQuery(text);
    setFilters({ ...emptyFilters(RENT_STOPS), category: Number(params.get("category")) || null });
    setBundlesOnly(false);
    setNgoOnly(false);
  }, [params]);

  useEffect(() => {
    if (window.location.hash === "#search") document.getElementById("search")?.focus();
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
  }, [query, city, ngoOnly, bundlesOnly]);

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

  // Price and rating narrow first, so the category counts in the panel match what a click would show.
  const priced = useMemo(
    () =>
      items.filter(
        (i) => inPriceRange(i.price_per_day, filters.price, RENT_STOPS) && (!filters.minRating || Number(ratings[i.id]?.avg_rating ?? 0) >= filters.minRating)
      ),
    [items, filters.price, filters.minRating, ratings]
  );
  const shown = useMemo(() => (filters.category ? priced.filter((i) => i.category_id === filters.category) : priced), [priced, filters.category]);

  const sorted = useMemo(() => {
    const withDist = (sort === "college" ? collegeFirst(shown) : shown).map((i) => ({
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
  }, [shown, sort, me, ratings]);

  return (
    <div className="space-y-8">
      <section className="hero bleed -mt-6 py-14 xl:min-h-[26rem] xl:py-20">
        <h1 className="max-w-xl text-3xl font-bold leading-[1.08] sm:text-5xl xl:max-w-[56%] xl:text-[2.75rem]">
          Rent anything you need, from people nearby.
        </h1>
        <p className="mt-4 max-w-lg text-stone-800 xl:max-w-[52%]">
          Lab aprons, calculators, drafters, books and more. Earn from the things you own while they sit idle.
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
            placeholder="What do you want to rent? e.g. apron, Casio, drafter"
            aria-label="Search" id="search" className="flex-1"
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
          <p className="mt-4 text-sm text-stone-800">
            Have something to lend?{" "}
            <Link href="/login" className="font-semibold text-stone-900 underline">
              Sign up and list it free
            </Link>
          </p>
        )}
        <HeroPhotos items={collegeFirst(items)} mode="rent" />
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
      <Filters
        value={filters}
        onChange={setFilters}
        stops={RENT_STOPS}
        unit="/day"
        categories={categories}
        items={priced}
        kinds={[
          { label: "Bundles", on: bundlesOnly, toggle: () => setBundlesOnly((v) => !v) },
          { label: "Donations for NGOs", on: ngoOnly, toggle: () => setNgoOnly((v) => !v) },
        ]}
        showRating
        resultCount={shown.length}
      />
      <section className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">
            {loading ? "Loading items…" : `${shown.length} item${shown.length === 1 ? "" : "s"}`}
            {query && <span className="font-normal text-stone-500"> for “{query}”</span>}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={locate} className="btn-ghost">
              Near me
            </button>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="input !w-auto">
              <option value="college">College first</option>
              <option value="newest">Newest</option>
              <option value="top_rated">Top rated</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="nearest" disabled={!me}>
                Nearest
              </option>
            </select>
            <div className="flex rounded-lg border border-stone-300 bg-white p-0.5 text-sm">
              {(["grid", "map"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={`rounded-md px-3 py-1.5 font-medium capitalize ${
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
          <ItemsMap items={shown} me={me} />
        ) : !loading && shown.length === 0 ? (
          <div className="card text-center text-stone-500">
            No items match. Try a wider price range, another category, or <Link href="/wanted/new" className="font-semibold text-brand-700 underline">ask for it in Wanted</Link>.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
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

      <RecentlyViewed />
    </div>
  );
}
