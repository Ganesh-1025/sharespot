"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import ItemCard from "@/components/items/ItemCard";
import CategoryPicture from "@/components/ui/CategoryPicture";
import Icon, { type IconName } from "@/components/ui/Icon";
import { supabase } from "@/lib/supabase";
import type { Item, Rating } from "@/lib/types";
import { inr, isCollege, todayISO } from "@/lib/utils";
import Rail from "./Rail";

/** Quick searches above the college row. */
const COLLEGE_LINKS = [
  { label: "Apron", href: "/rent?q=apron" },
  { label: "Casio", href: "/rent?q=casio" },
  { label: "Drafter", href: "/rent?q=drafter" },
  { label: "Arduino", href: "/rent?q=arduino" },
];

/** The six category tiles: by category name. Their pictures are listed in CategoryPicture. */
const TILES = [
  "Cameras",
  "Music",
  "Camping",
  "Home Rent",
  "Tools",
  "Party & Events",
];

const PROMISES: { icon: IconName; text: string }[] = [
  { icon: "chat", text: "Chat before you book" },
  { icon: "pin", text: "Meet nearby" },
  { icon: "wallet", text: "Pay in person" },
  { icon: "star", text: "Rated by neighbours" },
];

const WAYS: { href: string; icon: IconName; title: string; text: string }[] = [
  { href: "/rent", icon: "calendar", title: "Rent", text: "By the day: lab aprons, calculators, gadgets, tools, even a farmhouse." },
  { href: "/buy", icon: "tag", title: "Buy", text: "Second-hand things from people nearby. Make an offer, meet, pay in person." },
  { href: "/rent", icon: "gift", title: "Donate", text: "Give books, bags and furniture to verified NGOs in your city." },
  { href: "/wanted", icon: "search", title: "Wanted", text: "Can't find it? Post what you need and let neighbours make offers." },
  { href: "/rides", icon: "car", title: "Rides", text: "Going between cities? Offer the empty seats or find someone driving your way." },
];

const STEPS = [
  { title: "Request", text: "Pick your dates and send a request. Nothing is paid in the app." },
  { title: "Chat", text: "Ask the owner about condition, pickup time or anything else." },
  { title: "Meet", text: "Once they approve, you see their number and the pickup spot." },
  { title: "Return", text: "Bring it back on the agreed day, in the shape you got it." },
  { title: "Review", text: "Rate each other, so the next neighbour knows who they lend to." },
];

/** Listings with a rating first, then newest. One per category before any repeats, so the row shows range. */
function featured(items: Item[], ratings: Record<string, Rating>, n: number) {
  const score = (i: Item) => Number(ratings[i.id]?.avg_rating ?? 0) * 10 + (ratings[i.id]?.review_count ?? 0);
  const sorted = [...items].sort((a, b) => score(b) - score(a));
  const seen = new Set<number | null>();
  const first = sorted.filter((i) => !seen.has(i.category_id) && !!seen.add(i.category_id));
  return [...first, ...sorted.filter((i) => !first.includes(i))].slice(0, n);
}

export default function HomePage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Item[] | null>(null);
  const [ratings, setRatings] = useState<Record<string, Rating>>({});
  const [rides, setRides] = useState(0);
  const listHref = user ? "/items/new" : "/login?mode=signup";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ data }, { data: r }, { count }] = await Promise.all([
        supabase
          .from("items")
          .select("*, categories(name, icon)")
          .eq("available", true)
          .is("sold_to", null)
          .is("donated_to", null)
          .order("created_at", { ascending: false })
          .limit(120),
        supabase.from("item_ratings").select("*"),
        supabase.from("ride_posts").select("id", { count: "exact", head: true }).eq("status", "open").gte("depart_date", todayISO()),
      ]);
      if (cancelled) return;
      setRides(count ?? 0);
      setRatings(Object.fromEntries((r ?? []).map((x: Rating) => [x.item_id, x])));
      setItems(((data ?? []) as Item[]).filter((i) => i.images?.length));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const rentals = useMemo(() => (items ?? []).filter((i) => i.listing_type === "rent" && !i.donate_to_ngo), [items]);
  const topRentals = useMemo(() => featured(rentals, ratings, 10), [rentals, ratings]);
  const college = useMemo(() => (items ?? []).filter(isCollege).slice(0, 12), [items]);
  const booksId = college.find((i) => i.categories?.name === "Books")?.category_id;
  const forSale = useMemo(() => (items ?? []).filter((i) => i.listing_type === "sale").slice(0, 10), [items]);
  // Real counts for the hero. "Hyderabad, Madhapur" counts as Hyderabad.
  const stats = useMemo<[number, string][]>(() => {
    if (!items) return [];
    const cities = new Set(items.map((i) => i.city?.split(",")[0].trim().toLowerCase()).filter(Boolean));
    const all: [number, string][] = [[items.length, "things listed"], [cities.size, "cities"], [rides, "rides coming up"]];
    return all.filter(([n]) => n > 1);
  }, [items, rides]);
  // Category id and lowest price for each tile, once the listings have loaded.
  const tileInfo = useMemo(() => {
    const info: Record<string, { id: number; from: number }> = {};
    for (const i of rentals) {
      const name = i.categories?.name;
      if (name) info[name] = { id: i.category_id, from: Math.min(info[name]?.from ?? Infinity, i.price_per_day) };
    }
    return info;
  }, [rentals]);
  const placeholders = Array.from({ length: 4 }, (_, i) => <div key={i} className="h-80 animate-pulse rounded-xl bg-stone-200" />);

  return (
    <>
      <section className="hero bleed grid items-end lg:min-h-[min(40rem,calc(100vh-6rem))] lg:grid-cols-[1fr_1.2fr]">
        <div className="relative z-10 pt-10 sm:pt-14 lg:self-center lg:py-12">
          <h1 className="text-[2.75rem] font-bold leading-[1.0] sm:text-6xl xl:text-7xl 2xl:text-8xl">
            Borrow more,
            <br />
            buy less.
          </h1>
          <p className="mt-5 max-w-md text-stone-800 xl:text-lg">
            Rent the lab apron, the drafter or the Casio from a student nearby. Lend yours when the semester ends.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/rent" className="btn btn-pill">Browse items</Link>
            <Link href={listHref} className="btn-ghost btn-pill border-stone-900 bg-transparent">List an item</Link>
          </div>
          <dl className="mt-10 flex min-h-16 flex-wrap divide-x divide-stone-300">
            {stats.map(([n, label]) => (
              <div key={label} className="flex flex-col-reverse px-6 first:pl-0">
                <dt className="text-sm text-stone-600">{label}</dt>
                <dd className="tabular text-3xl font-bold tracking-tight sm:text-4xl">{n}</dd>
              </div>
            ))}
          </dl>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/hero/still-life.webp"
          alt="An acoustic guitar, a vintage suitcase packed with a copper kettle and a coffee grinder, and a red football, on white plinths"
          width={1400}
          height={952}
          className="still-life mx-auto w-full max-w-xl pt-6 lg:ml-auto lg:mr-0 lg:max-w-[62rem]"
        />
      </section>

      <ul className="bleed grid grid-cols-2 gap-x-6 gap-y-4 bg-stone-900 py-6 text-sm font-medium text-white sm:text-base lg:flex lg:justify-between lg:py-7">
        {PROMISES.map((p) => (
          <li key={p.text} className="flex items-center gap-3">
            <Icon name={p.icon} size={22} className="shrink-0 text-clay" />
            {p.text}
          </li>
        ))}
      </ul>

      {(items === null || college.length > 0) && (
        <Rail
          tone="bg-panel"
          title="College essentials"
          text="What every semester asks for, from students who are done with it."
          href="/rent"
          linkLabel="View all"
          extra={
            <ul className="mt-4 flex flex-wrap gap-2">
              {[...COLLEGE_LINKS, ...(booksId ? [{ label: "Books", href: `/rent?category=${booksId}` }] : [])].map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="chip block px-4 py-2">{l.label}</Link>
                </li>
              ))}
            </ul>
          }
        >
          {items === null ? placeholders : college.map((i) => <ItemCard key={i.id} item={i} />)}
        </Rail>
      )}

      <section className="bleed py-14">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold sm:text-3xl">Rent by category</h2>
          <Link href="/rent" className="btn-ghost shrink-0 rounded-full">View all</Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-6">
          {TILES.map((name) => {
            const info = tileInfo[name];
            return (
              <Link
                key={name}
                href={info ? `/rent?category=${info.id}` : "/rent"}
                className="group relative block aspect-[4/3] overflow-hidden rounded-2xl bg-[#c9c5bb] shadow-[var(--e1)] transition-shadow duration-200 hover:shadow-[var(--e2)]"
              >
                <CategoryPicture name={name} className="h-full w-full transition-transform duration-500 [transition-timing-function:var(--ease-out)] group-hover:scale-[1.03]" />
                <span className="absolute inset-0 flex flex-col items-start gap-1 p-3 sm:justify-between sm:p-5">
                  <span className="max-w-[55%] text-[15px] font-bold leading-tight tracking-tight sm:max-w-[60%] sm:text-xl">{name}</span>
                  {info && (
                    <span className="text-xs text-stone-800 sm:text-sm">
                      from <span className="tabular font-semibold">{inr(info.from)}</span>/day
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <Rail tone="bg-panel" title="Neighbours' favourites" text="The best rated things to rent." href="/rent" linkLabel="View all">
        {items === null ? placeholders : topRentals.map((i) => <ItemCard key={i.id} item={i} rating={ratings[i.id] ?? null} />)}
      </Rail>

      {(items === null || forSale.length > 0) && (
        <Rail tone="bg-page" title="For sale nearby" text="Second-hand. Make an offer, then check it before you pay." href="/buy" linkLabel="View all">
          {items === null ? placeholders : forSale.map((i) => <ItemCard key={i.id} item={i} />)}
        </Rail>
      )}

      <section className="bleed bg-stone-900 py-16 text-white">
        <h2 className="text-2xl font-bold sm:text-3xl">Five ways to share</h2>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
          {WAYS.map((w) => (
            <li key={w.title}>
              <Link
                href={w.href}
                className="flex h-full gap-4 rounded-xl bg-stone-800 p-5 transition-colors duration-200 hover:bg-stone-700 lg:min-h-56 lg:flex-col lg:justify-between"
              >
                <Icon name={w.icon} size={30} className="shrink-0 text-clay" />
                <span className="block">
                  <span className="block text-xl font-bold tracking-tight">{w.title}</span>
                  <span className="mt-1 block text-sm text-stone-300">{w.text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="bleed grid gap-8 py-16 lg:grid-cols-[1fr_2.4fr]">
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">How a hand-off works</h2>
          <p className="mt-2 max-w-xs text-sm text-stone-600">Five steps from your first message to the return.</p>
        </div>
        <ol className="divide-y divide-stone-200 border-y border-stone-200">
          {STEPS.map((s, i) => (
            <li key={s.title} className="grid grid-cols-[2.5rem_1fr] items-baseline gap-x-3 py-4 sm:grid-cols-[2.5rem_9rem_1fr]">
              <span className="tabular grid h-7 w-7 place-items-center rounded-full bg-clay text-sm font-bold">{i + 1}</span>
              <h3 className="text-lg font-semibold">{s.title}</h3>
              <p className="col-start-2 text-stone-600 sm:col-start-3">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bleed flex flex-col items-start justify-between gap-6 bg-clay py-14 md:flex-row md:items-center">
        <div>
          <h2 className="text-3xl font-bold sm:text-4xl">What is sitting still at your place?</h2>
          <p className="mt-2 max-w-md text-stone-900">List it in a minute. You set the price, the deposit and who you hand it to.</p>
        </div>
        <Link href={listHref} className="btn btn-pill shrink-0">List an item</Link>
      </section>
    </>
  );
}
