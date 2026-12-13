"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Item } from "@/lib/types";
import WindowHero from "./WindowHero";
import QuietLine from "./QuietLine";
import Shelf from "./Shelf";
import Pillars from "./Pillars";
import HandOff from "./HandOff";
import YourItem from "./YourItem";
import PriceTag from "./PriceTag";
import styles from "./landing.module.css";

/** The shelf shows range: one listing per category, in this order. `bundle` prefers a ready-made bundle. */
const SHELF = [
  { category: "Cameras" },
  { category: "Home Rent" },
  { category: "Camping", bundle: true },
  { category: "Tools" },
  { category: "Land Lease" },
  { category: "Music" },
  { category: "Party & Events", bundle: true },
  { category: "Sports" },
  { category: "Electronics" },
];

/** Pick one listing per shelf slot: a bundle where asked for, otherwise the lowest price in that category. */
function pickShelf(items: Item[]) {
  const byPrice = [...items].sort((a, b) => a.price_per_day - b.price_per_day);
  const picked: Item[] = [];
  for (const slot of SHELF) {
    const inCategory = byPrice.filter((i) => i.categories?.name === slot.category && !picked.includes(i));
    const choice = (slot.bundle && inCategory.find((i) => i.bundle_contents?.length)) || inCategory[0];
    if (choice) picked.push(choice);
  }
  return picked;
}

/**
 * The home page. Six acts, top to bottom:
 * window hero → quiet line → the shelf (real listings) → five ways to share → hand-off steps → your item.
 * The paper price tag floats over the whole page and hops between [data-hook] elements.
 */
export default function Landing() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    supabase
      .from("items")
      .select("*, categories(name, icon)")
      .eq("listing_type", "rent")
      .eq("available", true)
      .eq("donate_to_ngo", false)
      .order("created_at", { ascending: false })
      .limit(60)
      .then(({ data }) => {
        const withPhotos = ((data ?? []) as Item[]).filter((i) => i.images?.length);
        setItems(pickShelf(withPhotos));
      });
  }, []);

  return (
    <div ref={rootRef} className={styles.landing}>
      <WindowHero featured={items?.[0] ?? null} />
      <QuietLine />
      <Shelf items={items} />
      <Pillars />
      <HandOff />
      <YourItem />
      <PriceTag rootRef={rootRef} />
    </div>
  );
}
