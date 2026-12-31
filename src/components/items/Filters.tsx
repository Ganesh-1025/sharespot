"use client";

import { useRef } from "react";
import type { Category, Item, ItemCondition } from "@/lib/types";
import { CONDITION_LABEL, inr } from "@/lib/utils";
import Icon from "@/components/ui/Icon";

/** Everything the panel can narrow by. `price` holds positions on a list of price stops, not rupees. */
export type FilterState = {
  category: number | null;
  price: [number, number];
  condition: ItemCondition | "";
  minRating: number;
};

export const RENT_STOPS = [0, 50, 100, 250, 500, 1000, 2000, 5000];
export const SALE_STOPS = [0, 500, 1000, 2500, 5000, 10000, 15000, 25000];

export const emptyFilters = (stops: number[]): FilterState => ({ category: null, price: [0, stops.length - 1], condition: "", minRating: 0 });

/** How many of the filters are on. */
export const countFilters = (f: FilterState, stops: number[]) =>
  Number(f.category !== null) + Number(f.price[0] > 0 || f.price[1] < stops.length - 1) + Number(!!f.condition) + Number(f.minRating > 0);

/** Does a listing at this price sit inside the chosen range? The last stop means "and above". */
export const inPriceRange = (amount: number, [lo, hi]: [number, number], stops: number[]) =>
  amount >= stops[lo] && (hi === stops.length - 1 || amount <= stops[hi]);

type Props = {
  value: FilterState;
  onChange: (next: FilterState) => void;
  stops: number[];
  unit: string;
  categories: Category[];
  /** Listings before the category filter, used for the counts. */
  items: Item[];
  /** On/off switches at the top, e.g. "Bundles". */
  kinds: { label: string; on: boolean; toggle: () => void }[];
  showCondition?: boolean;
  showRating?: boolean;
  /** Price and condition do not apply to donations and bundles on the Buy page. */
  hidePrice?: boolean;
  resultCount: number;
};

function PriceRange({ value: [lo, hi], stops, unit, onChange }: { value: [number, number]; stops: number[]; unit: string; onChange: (v: [number, number]) => void }) {
  const last = stops.length - 1;
  const text = (i: number) => (i === last ? `${inr(stops[i])}+` : inr(stops[i]));
  const pct = (i: number) => (i / last) * 100;
  return (
    <div>
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-stone-200" />
        <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-stone-900" style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }} />
        <input type="range" className="range" aria-label="Lowest price" aria-valuetext={text(lo)} min={0} max={last} value={lo} onChange={(e) => onChange([Math.min(Number(e.target.value), hi - 1), hi])} />
        <input type="range" className="range" aria-label="Highest price" aria-valuetext={text(hi)} min={0} max={last} value={hi} onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo + 1)])} />
      </div>
      <p className="tabular mt-1 flex justify-between text-sm font-medium">
        <span>{text(lo)}</span>
        <span>{text(hi)}{unit}</span>
      </p>
    </div>
  );
}

function Panel({ value, onChange, stops, unit, categories, items, kinds, showCondition, showRating, hidePrice }: Omit<Props, "resultCount">) {
  const counts = new Map<number, number>();
  for (const i of items) counts.set(i.category_id, (counts.get(i.category_id) ?? 0) + 1);
  const listed = categories.filter((c) => counts.has(c.id) || c.id === value.category);
  const row = (on: boolean) =>
    `flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 ${on ? "bg-stone-900 font-semibold text-white" : "text-stone-700 hover:bg-stone-100"}`;
  const pill = (on: boolean) => `chip px-3 py-1.5 ${on ? "chip-on" : ""}`;

  return (
    <div className="divide-y divide-stone-200 [&>*]:py-5 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
      <div>
        <h3 className="mb-2 font-semibold">Category</h3>
        <button type="button" aria-pressed={value.category === null} onClick={() => onChange({ ...value, category: null })} className={row(value.category === null)}>
          <span>All</span>
          <span className="tabular opacity-70">{items.length}</span>
        </button>
        {listed.map((c) => {
          const on = value.category === c.id;
          return (
            <button key={c.id} type="button" aria-pressed={on} onClick={() => onChange({ ...value, category: on ? null : c.id })} className={row(on)}>
              <span>{c.name}</span>
              <span className="tabular opacity-70">{counts.get(c.id) ?? 0}</span>
            </button>
          );
        })}
      </div>

      {!hidePrice && (
        <div>
          <h3 className="mb-3 font-semibold">Price</h3>
          <PriceRange value={value.price} stops={stops} unit={unit} onChange={(price) => onChange({ ...value, price })} />
        </div>
      )}

      {showCondition && (
        <div>
          <h3 className="mb-3 font-semibold">Condition</h3>
          <div className="flex flex-wrap gap-2">
            {(Object.entries(CONDITION_LABEL) as [ItemCondition, string][]).map(([k, label]) => (
              <button key={k} type="button" aria-pressed={value.condition === k} onClick={() => onChange({ ...value, condition: value.condition === k ? "" : k })} className={pill(value.condition === k)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {showRating && (
        <div>
          <h3 className="mb-3 font-semibold">Rating</h3>
          <div className="flex flex-wrap gap-2">
            {[4, 4.5].map((n) => (
              <button key={n} type="button" aria-pressed={value.minRating === n} onClick={() => onChange({ ...value, minRating: value.minRating === n ? 0 : n })} className={pill(value.minRating === n)}>
                <span className="text-accent-400">★</span> {n} and up
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="mb-3 font-semibold">Show only</h3>
        <div className="flex flex-wrap gap-2">
          {kinds.map((k) => (
            <button key={k.label} type="button" aria-pressed={k.on} onClick={k.toggle} className={pill(k.on)}>
              {k.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The filter panel: a sticky card beside the listings on wide screens, a sheet opened by a button on small ones. */
export default function Filters(props: Props) {
  const { resultCount, ...panel } = props;
  const sheet = useRef<HTMLDialogElement>(null);
  const on = countFilters(props.value, props.stops) + props.kinds.filter((k) => k.on).length;
  const clear = () => {
    props.onChange(emptyFilters(props.stops));
    props.kinds.forEach((k) => k.on && k.toggle());
  };
  const clearButton = on > 0 && (
    <button type="button" onClick={clear} className="text-sm font-medium text-stone-600 underline hover:text-stone-900">
      Clear all
    </button>
  );

  return (
    <>
      <aside aria-label="Filters" className="hidden lg:block">
        <div className="card sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
          <div className="mb-5 flex h-6 items-center justify-between">
            <h2 className="text-lg font-bold">Filters</h2>
            {clearButton}
          </div>
          <Panel {...panel} />
        </div>
      </aside>

      <button type="button" onClick={() => sheet.current?.showModal()} className="btn-ghost justify-self-start lg:hidden">
        <Icon name="filter" size={18} />
        Filters{on > 0 && ` (${on})`}
      </button>
      <dialog
        ref={sheet}
        aria-label="Filters"
        onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}
        className="sheet m-0 mt-auto max-h-[88dvh] w-full max-w-none rounded-t-2xl bg-white p-0 text-stone-900 lg:hidden"
      >
        <div className="flex max-h-[88dvh] flex-col">
          <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3">
            <h2 className="text-lg font-bold">Filters</h2>
            <div className="flex items-center gap-3">
              {clearButton}
              <button type="button" aria-label="Close filters" onClick={() => sheet.current?.close()} className="grid h-10 w-10 place-items-center rounded-full hover:bg-stone-100">
                <Icon name="close" />
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            <Panel {...panel} />
          </div>
          <div className="border-t border-stone-200 p-4">
            <button type="button" onClick={() => sheet.current?.close()} className="btn w-full py-3">
              Show {resultCount} item{resultCount === 1 ? "" : "s"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
