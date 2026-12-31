"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Category, Item } from "@/lib/types";
import { useAuth } from "@/components/layout/AuthProvider";
import ItemCard from "@/components/items/ItemCard";
import { collegeFirst } from "@/lib/utils";
import Filters, { emptyFilters, inPriceRange, SALE_STOPS } from "@/components/items/Filters";
import HeroPhotos from "@/components/home/HeroPhotos";

type Sort = "college" | "newest" | "price_asc" | "price_desc";

/** useSearchParams needs a Suspense boundary for the static build. */
export default function BuyPage() {
  return (
    <Suspense>
      <BuyMarket />
    </Suspense>
  );
}

function BuyMarket() {
  const { user } = useAuth();
  const params = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [filters, setFilters] = useState(emptyFilters(SALE_STOPS));
  const [sort, setSort] = useState<Sort>("college");
  // Donations and bundles are not sale listings, so these two switches show them from the whole marketplace.
  const [ngoOnly, setNgoOnly] = useState(false);
  const [bundlesOnly, setBundlesOnly] = useState(false);
  const special = ngoOnly || bundlesOnly;

  useEffect(() => {
    supabase.from("categories").select("*").order("position").order("id").then(({ data }) => setCategories(data ?? []));
  }, []);

  // Links from the top bar and the finder: /buy?q=cycle and /buy?category=3 start fresh, with only that filter on.
  useEffect(() => {
    const text = params.get("q") ?? "";
    setQ(text);
    setQuery(text);
    setFilters({ ...emptyFilters(SALE_STOPS), category: Number(params.get("category")) || null });
    setBundlesOnly(false);
    setNgoOnly(false);
  }, [params]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    let req = supabase
      .from("items")
      .select("*, categories(name, icon), owner:profiles!items_owner_id_fkey(full_name, city)")
      .eq("available", true)
      .order("created_at", { ascending: false })
      .limit(200);
    if (ngoOnly) req = req.eq("donate_to_ngo", true);
    if (bundlesOnly) req = req.not("bundle_contents", "is", null);
    if (!ngoOnly && !bundlesOnly) req = req.eq("listing_type", "sale");
    if (query) req = req.ilike("title", `%${query}%`);
    if (city.trim()) req = req.ilike("city", `%${city.trim()}%`);
    req.then(({ data }) => {
      if (cancelled) return;
      setItems((data ?? []) as Item[]);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [query, city, ngoOnly, bundlesOnly]);

  // Price and condition narrow first, so the category counts in the panel match what a click would show.
  const priced = useMemo(
    () => (special ? items : items.filter((i) => inPriceRange(i.sale_price ?? 0, filters.price, SALE_STOPS) && (!filters.condition || i.condition === filters.condition))),
    [items, special, filters.price, filters.condition]
  );

  const sorted = useMemo(() => {
    const list = filters.category ? priced.filter((i) => i.category_id === filters.category) : [...priced];
    if (sort === "college") return collegeFirst(list);
    if (sort === "price_asc") list.sort((a, b) => (a.sale_price ?? 0) - (b.sale_price ?? 0));
    if (sort === "price_desc") list.sort((a, b) => (b.sale_price ?? 0) - (a.sale_price ?? 0));
    return list;
  }, [priced, filters.category, sort]);

  return (
    <div className="space-y-8">
      <section className="hero bleed -mt-6 py-14 xl:min-h-[26rem] xl:py-20">
        <h1 className="max-w-xl text-3xl font-bold leading-[1.08] sm:text-5xl xl:max-w-[56%] xl:text-[2.75rem]">Buy second-hand from people nearby.</h1>
        <p className="mt-4 max-w-lg text-stone-800 xl:max-w-[52%]">Good things at fair prices. Send an offer, meet the seller, check it, then pay.</p>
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
            placeholder="What do you want to buy? e.g. apron, calculator, books"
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
        <p className="mt-4 text-sm text-stone-800">
          Got something you don&apos;t use?{" "}
          <Link href={user ? "/items/new?type=sale" : "/login?next=/items/new?type=sale"} className="font-semibold text-stone-900 underline">
            Sell it here
          </Link>
        </p>
        <HeroPhotos items={collegeFirst(items.filter((i) => i.listing_type === "sale"))} mode="sale" />
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
      <Filters
        value={filters}
        onChange={setFilters}
        stops={SALE_STOPS}
        unit=""
        categories={categories}
        items={priced}
        kinds={[
          { label: "Bundles", on: bundlesOnly, toggle: () => setBundlesOnly((v) => !v) },
          { label: "Donations for NGOs", on: ngoOnly, toggle: () => setNgoOnly((v) => !v) },
        ]}
        showCondition={!special}
        hidePrice={special}
        resultCount={sorted.length}
      />
      <section className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">
              {loading ? "Loading items…" : special ? `${sorted.length} item${sorted.length === 1 ? "" : "s"}` : `${sorted.length} for sale`}
            </h2>
            {ngoOnly && <p className="text-sm text-stone-500">Donations are free for verified NGOs.</p>}
            {bundlesOnly && <p className="text-sm text-stone-500">Bundles are rented together by the day.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select className="input !w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="college">College first</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </div>
        </div>

        {!loading && sorted.length === 0 ? (
          <div className="card text-center text-stone-500">
            Nothing here matches. Clear a filter, or{" "}
            <Link href={user ? "/items/new?type=sale" : "/login?next=/items/new?type=sale"} className="font-semibold text-brand-700 underline">
              list one yourself
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-stone-200" />)
              : sorted.map((item) => <ItemCard key={item.id} item={item} />)}
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
