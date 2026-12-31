"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { findItems, type FinderItem, type Found } from "@/lib/finder";
import type { Category } from "@/lib/types";
import { inr } from "@/lib/utils";
import Icon from "@/components/ui/Icon";
import SafeImg from "@/components/ui/SafeImg";

type Turn = { from: "me"; text: string } | { from: "bot"; text: string; found?: Found; pick?: number };

const EXAMPLES = ["I need a lab apron", "Casio calculator", "Rent a drafter", "College books"];
const HELLO: Turn = { from: "bot", text: "Hi! Tell me what you need, in your own words. I'll look through the listings for you." };
const FRESH_MS = 60_000;

const price = (i: FinderItem) => (i.listing_type === "sale" ? inr(i.sale_price ?? 0) : `${inr(i.price_per_day)}/day`);

/** Says what was found, in plain words. */
function reply(f: Found): string {
  if (!f.words) return "Tell me the name of the thing you need, like “apron”, “Casio” or “drafter”.";
  if (!f.items.length) return `I couldn't find “${f.words}” right now. Post it on Wanted and owners can offer you theirs.`;
  const place = f.city ? ` in or near ${f.city[0].toUpperCase()}${f.city.slice(1)}` : "";
  const where = f.category ? ` in ${f.category.name}` : "";
  if (f.overBudget) return `Nothing fits under ${inr(f.maxPrice ?? 0)}. This is the closest I found${where}. Do you want this?`;
  if (!f.exact) return `I couldn't find exactly “${f.words}”. This is the closest I found${where}. Do you want this?`;
  if (!f.marketFound)
    return f.intent === "sale"
      ? `No one is selling “${f.words}” right now, but you can rent one. Do you want this?`
      : `No one is renting out “${f.words}” right now, but you can buy one. Do you want this?`;
  return `I looked${where}${place} and found this. Do you want this?`;
}

/** Floating helper: type what you need and it finds the closest listing by keyword, then shows what else is like it. */
export default function Finder() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([HELLO]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const data = useRef<{ at: number; items: FinderItem[]; categories: Category[] } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    // Bring the newest question to the top, so its answer reads from the start.
    const mine = log.current?.querySelectorAll<HTMLElement>("[data-mine]");
    if (open && mine?.length) log.current!.scrollTop = mine[mine.length - 1].offsetTop - 16;
  }, [turns.length, busy, open]);

  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };

  // Matching runs in the browser on every open listing. Move it to a database search if there are ever thousands.
  const load = async () => {
    if (data.current && Date.now() - data.current.at < FRESH_MS) return data.current;
    const [i, c] = await Promise.all([
      supabase
        .from("items")
        .select("id, title, description, category_id, listing_type, price_per_day, sale_price, city, images, bundle_contents")
        .eq("available", true)
        .eq("donate_to_ngo", false)
        .is("sold_to", null)
        .order("created_at", { ascending: false })
        .limit(1000),
      supabase.from("categories").select("*"),
    ]);
    if (i.error || c.error) return null;
    data.current = { at: Date.now(), items: i.data as FinderItem[], categories: c.data as Category[] };
    return data.current;
  };

  const last = turns[turns.length - 1];
  const next = (t: Extract<Turn, { from: "bot" }>) =>
    setTurns((all) => all.map((x) => (x === t ? { ...t, pick: ((t.pick ?? 0) + 1) % (t.found?.items.length ?? 1) } : x)));

  const ask = async (raw: string) => {
    const q = raw.trim();
    if (!q || busy) return;
    setText("");
    // "Yes" and "no" answer the question the helper just asked.
    if (last.from === "bot" && last.found?.items.length) {
      if (/^(yes|yeah|yep|ya|ok|okay|sure)\b[\s!.]*$/i.test(q)) {
        go(last.found.items[last.pick ?? 0]);
        return;
      }
      if (/^(no|nope|nah|next|another|another one|show another)\b[\s!.]*$/i.test(q)) {
        const pick = (last.pick ?? 0) + 1;
        const more = pick < last.found.items.length;
        setTurns((all) => [
          ...all,
          { from: "me", text: q },
          more
            ? { from: "bot", text: "How about this one?", found: last.found, pick }
            : { from: "bot", text: "That was the last one. Try another word, or post what you need on Wanted." },
        ]);
        return;
      }
    }
    setTurns((all) => [...all, { from: "me", text: q }]);
    setBusy(true);
    const d = await load();
    setBusy(false);
    if (!d) return setTurns((all) => [...all, { from: "bot", text: "I couldn't load the listings. Check your internet and try again." }]);
    const found = findItems(q, d.items, d.categories);
    setTurns((all) => [...all, { from: "bot", text: reply(found), found: found.words ? found : undefined, pick: 0 }]);
  };

  const go = (item: FinderItem) => {
    setOpen(false);
    router.push(`/items/${item.id}`);
  };

  return (
    <div className="fixed bottom-4 right-4 z-[1001] sm:bottom-6 sm:right-6" onKeyDown={(e) => e.key === "Escape" && open && close()}>
      {open && (
        <section
          aria-label="Find an item"
          className="fixed inset-x-3 bottom-3 flex h-[min(36rem,calc(100dvh-6rem))] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-page sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-96"
          style={{ boxShadow: "var(--e3)" }}
        >
          <header className="flex items-center gap-3 bg-stone-900 px-4 py-3 text-white">
            <Icon name="search" className="text-clay" />
            <div className="flex-1">
              <h2 className="text-sm font-semibold tracking-normal">Find an item</h2>
              <p className="text-xs text-stone-300">Searches the listings by keyword</p>
            </div>
            <button type="button" aria-label="Close" onClick={close} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
              <Icon name="close" />
            </button>
          </header>

          <div ref={log} role="log" aria-live="polite" className="relative flex-1 space-y-3 overflow-y-auto p-4">
            {turns.map((t, n) =>
              t.from === "me" ? (
                <p key={n} data-mine className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-stone-900 px-3.5 py-2 text-sm text-white">{t.text}</p>
              ) : (
                <div key={n} className="max-w-[92%] space-y-2">
                  <p className="w-fit rounded-2xl rounded-bl-md border border-stone-200 bg-white px-3.5 py-2 text-sm">{t.text}</p>
                  {t.found && (t.found.items.length ? <Result turn={t} found={t.found} onGo={go} onNext={() => next(t)} onLeave={() => setOpen(false)} /> : (
                    <Link href="/wanted/new" onClick={() => setOpen(false)} className="btn">Post it on Wanted</Link>
                  ))}
                </div>
              )
            )}
            {turns.length === 1 && (
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((x) => (
                  <button key={x} type="button" onClick={() => ask(x)} className="chip px-3 py-1.5">{x}</button>
                ))}
              </div>
            )}
            {busy && <p className="text-sm text-stone-500">Looking…</p>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(text);
            }}
            className="flex gap-2 border-t border-stone-200 bg-white p-3"
          >
            <input
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={200}
              aria-label="What do you need?"
              placeholder="I want a cricket bat"
              className="input rounded-full bg-stone-50 px-4"
            />
            <button aria-label="Find" disabled={busy || !text.trim()} className="btn h-10 w-10 shrink-0 rounded-full p-0">
              <Icon name="send" size={18} />
            </button>
          </form>
        </section>
      )}
      <button
        ref={opener}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={`btn h-12 rounded-full px-5 ${open ? "invisible" : ""}`}
        style={{ boxShadow: "var(--e2)" }}
      >
        <Icon name="search" size={18} className="text-clay" /> Find an item
      </button>
    </div>
  );
}

function Result({
  turn,
  found,
  onGo,
  onNext,
  onLeave,
}: {
  turn: { pick?: number };
  found: Found;
  onGo: (i: FinderItem) => void;
  onNext: () => void;
  onLeave: () => void;
}) {
  const best = found.items[turn.pick ?? 0];
  const others = found.items.filter((i) => i !== best);
  const markets = [
    { type: "rent", path: "/rent", label: "to rent" },
    { type: "sale", path: "/buy", label: "to buy" },
  ].filter((m) => found.items.some((i) => i.listing_type === m.type));

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
        <SafeImg src={best.images[0]} alt="" className="h-28 w-full object-cover" />
        <div className="space-y-2.5 p-3">
          <div>
            <p className="font-semibold leading-snug">{best.title}</p>
            <p className="text-sm text-stone-600">
              <span className="font-semibold text-stone-900">{price(best)}</span>
              {best.city && `, ${best.city}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onGo(best)} className="btn">{best.listing_type === "sale" ? "Yes, buy this" : "Yes, rent this"}</button>
            {others.length > 0 && <button type="button" onClick={onNext} className="btn-ghost">Show another</button>}
          </div>
        </div>
      </div>

      {others.length > 0 && (
        <div className="rounded-xl border border-stone-200 bg-white p-3">
          <p className="mb-1.5 text-sm font-semibold">{others.length} more like this</p>
          <ul className="max-h-44 space-y-0.5 overflow-y-auto">
            {others.map((i) => (
              <li key={i.id}>
                <button type="button" onClick={() => onGo(i)} className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left hover:bg-stone-100">
                  <SafeImg src={i.images[0]} alt="" className="h-10 w-12 shrink-0 rounded-md object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{i.title}</span>
                    <span className="block text-xs text-stone-600">
                      {i.listing_type === "sale" ? "Buy" : "Rent"} {price(i)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {found.category && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
          {markets.map((m) => (
            <Link key={m.type} href={`${m.path}?category=${found.category!.id}`} onClick={onLeave} className="underline">
              All {found.category!.name} {m.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
