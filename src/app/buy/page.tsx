"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { Category, Item, ItemCondition } from "@/lib/types";
import { CONDITION_LABEL } from "@/lib/utils";
import { useAuth } from "@/components/layout/AuthProvider";
import ItemCard from "@/components/items/ItemCard";
import MarketTabs from "@/components/layout/MarketTabs";
import HeroPhotos from "@/components/home/HeroPhotos";

type Sort = "newest" | "price_asc" | "price_desc";

export default function BuyPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState<number | null>(null);
  const [condition, setCondition] = useState<ItemCondition | "">("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  // Donations and bundles are not sale listings, so these two chips show them from the whole marketplace.
  const [ngoOnly, setNgoOnly] = useState(false);
  const [bundlesOnly, setBundlesOnly] = useState(false);
  const special = ngoOnly || bundlesOnly;

  useEffect(() => {
    supabase.from("categories").select("*").order("id").then(({ data }) => setCategories(data ?? []));
  }, []);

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
    if (category) req = req.eq("category_id", category);
    if (city.trim()) req = req.ilike("city", `%${city.trim()}%`);
    if (condition && !ngoOnly && !bundlesOnly) req = req.eq("condition", condition);
    if (maxPrice && !ngoOnly && !bundlesOnly) req = req.lte("sale_price", Number(maxPrice));
    req.then(({ data }) => {
      if (cancelled) return;
      setItems((data ?? []) as Item[]);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [query, category, city, condition, maxPrice, ngoOnly, bundlesOnly]);

  const sorted = useMemo(() => {
    const list = [...items];
    if (sort === "price_asc") list.sort((a, b) => (a.sale_price ?? 0) - (b.sale_price ?? 0));
    if (sort === "price_desc") list.sort((a, b) => (b.sale_price ?? 0) - (a.sale_price ?? 0));
    return list;
  }, [items, sort]);

  return (
    <div className="space-y-8">
      <MarketTabs />

      <section className="hero px-6 py-10 sm:px-10 sm:py-14 xl:min-h-[372px]">
        <h1 className="max-w-xl text-3xl font-bold leading-[1.05] sm:text-5xl xl:max-w-[56%] xl:text-[2.75rem]">Buy second-hand from people nearby.</h1>
        <p className="mt-4 max-w-lg text-brand-100 xl:max-w-[52%]">Good things at fair prices. Send an offer, meet the seller, check it, then pay.</p>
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
            placeholder="What do you want to buy? e.g. cycle, guitar, books"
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
        <p className="mt-4 text-sm text-brand-100">
          Got something you don&apos;t use?{" "}
          <Link href={user ? "/items/new?type=sale" : "/login?next=/items/new?type=sale"} className="font-semibold text-accent-300 underline hover:text-accent-200">
            Sell it here
          </Link>
        </p>
        <HeroPhotos items={items.filter((i) => i.listing_type === "sale")} mode="sale" />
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

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">
              {loading ? "Loading items…" : special ? `${sorted.length} item${sorted.length === 1 ? "" : "s"}` : `${sorted.length} for sale`}
            </h2>
            {ngoOnly && <p className="text-sm text-stone-500">Donations are free for verified NGOs.</p>}
            {bundlesOnly && <p className="text-sm text-stone-500">Bundles are rented together by the day.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select className="input !w-auto" value={condition} onChange={(e) => setCondition(e.target.value as ItemCondition | "")}>
              <option value="">Any condition</option>
              {Object.entries(CONDITION_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
            <input className="input !w-32" type="number" min={0} placeholder="Max ₹" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
            <select className="input !w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </div>
        </div>

        {!loading && sorted.length === 0 ? (
          <div className="card text-center text-stone-500">
            Nothing for sale here yet.{" "}
            <Link href={user ? "/items/new?type=sale" : "/login?next=/items/new?type=sale"} className="font-semibold text-brand-700 underline">
              Be the first to sell
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-stone-200" />)
              : sorted.map((item) => <ItemCard key={item.id} item={item} />)}
          </div>
        )}
      </section>
    </div>
  );
}
