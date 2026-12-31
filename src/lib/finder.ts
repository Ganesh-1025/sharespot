import type { Category, Item } from "./types";

/**
 * Keyword finder behind the "Find an item" helper. No AI: it pulls the useful words out of a sentence
 * and scores every listing on where those words appear.
 */

export type FinderItem = Pick<
  Item,
  "id" | "title" | "description" | "category_id" | "listing_type" | "price_per_day" | "sale_price" | "city" | "images" | "bundle_contents"
>;

export type Found = {
  /** What was searched for, for the reply: "cricket bat". Empty when the sentence had no item in it. */
  words: string;
  intent: "rent" | "sale" | null;
  /** False when the asked-for market had nothing and the other one was used instead. */
  marketFound: boolean;
  /** True when nothing fits maxPrice, so the listings below cost more than asked. */
  overBudget: boolean;
  maxPrice: number | null;
  city: string | null;
  category: Category | null;
  /** True when the best listing really has the words, false when it is only the nearest thing. */
  exact: boolean;
  /** Best first: listings that match, then the rest of the same category. */
  items: FinderItem[];
};

const STOP = new Set(
  ("a an the i im me my we us you your it is are am be do does did can could would should will shall may to for of in on at from with and or " +
    "want wanna need needed looking look find search get give show tell have has any some something anything thing things item items product products " +
    "please pls plz kindly near nearby around here there now today tomorrow day days week weekend month hour hours good best nice cheap cheaper new old used " +
    "available availability price cost rs inr rupee rupees kit set pair this that these those one like also just how much many what which where who " +
    "hi hello hey hai ok okay thanks thank bro sir madam").split(" ")
);
const RENT = /\b(rent|rents|renting|rental|hire|borrow|lease)\b/;
const BUY = /\b(buy|buying|purchase|sale|secondhand|second hand|own)\b/;
const PRICE = /(?:under|below|within|upto|up to|less than|max|maximum|budget)\s*(?:of\s*)?(?:rs\.?|inr|₹)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/;

/** Everyday words that listings write differently. `slug` is the category the word belongs to. */
const GROUPS: { say: string; find: string; slug: string }[] = [
  { say: "phone mobile smartphone cellphone", find: "phone iphone mobile smartphone redmi samsung galaxy oneplus realme vivo oppo pixel", slug: "electronics" },
  { say: "laptop computer pc notebook", find: "laptop computer macbook thinkpad notebook", slug: "electronics" },
  { say: "console playstation ps5 ps4 xbox gaming game", find: "console playstation ps5 ps4 xbox gaming", slug: "electronics" },
  { say: "camera dslr", find: "camera dslr canon nikon gopro", slug: "cameras" },
  { say: "bike bicycle cycle", find: "bike bicycle cycle", slug: "vehicles" },
  { say: "car scooter scooty motorbike", find: "car scooter scooty motorbike activa", slug: "vehicles" },
  { say: "home house flat apartment room villa pg bhk 1bhk 2bhk 3bhk", find: "house flat apartment room villa farmhouse 1bhk 2bhk 3bhk", slug: "home-rent" },
  { say: "land farm field plot acre", find: "land farm field plot acre", slug: "land-lease" },
  { say: "apron labcoat coat", find: "apron labcoat coat", slug: "college" },
  { say: "calculator calci casio", find: "calculator casio", slug: "college" },
  { say: "drafter drafting drawing", find: "drafter drawing", slug: "college" },
  { say: "arduino breadboard", find: "arduino breadboard", slug: "college" },
  { say: "book novel textbook", find: "book novel textbook", slug: "books" },
  { say: "dress cloth clothes clothing outfit", find: "dress saree sherwani lehenga kurta suit", slug: "clothing" },
  { say: "speaker sound", find: "speaker sound partybox", slug: "party-events" },
  { say: "decoration decor balloon", find: "decoration decor balloon", slug: "party-events" },
  { say: "luggage suitcase trolley", find: "luggage suitcase trolley", slug: "other" },
  { say: "chair bed desk", find: "", slug: "furniture" },
  { say: "sofa couch", find: "sofa couch", slug: "furniture" },
  { say: "racket racquet shuttle", find: "racket racquet shuttle badminton", slug: "sports" },
  { say: "football soccer", find: "football soccer", slug: "sports" },
  { say: "bat cricket", find: "", slug: "sports" },
  { say: "screwdriver hammer spanner wrench", find: "", slug: "tools" },
];

/** Lower-case whole words with simple plurals removed, so "bats" finds "bat" but never "battery". */
export function wordsOf(text: string): string[] {
  return (text.toLowerCase().replace(/\bi[\s-]phone/g, "iphone").replace(/\bfoot ball/g, "football").match(/[\p{L}\p{N}]+/gu) ?? []).map(singular);
}
function singular(w: string) {
  if (w === "people" || w === "persons") return "person";
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 4 && /(ch|sh|x|ss)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

/** Same word, or one slip in a longer word: a wrong, missing, extra or swapped letter. */
function same(a: string, b: string) {
  if (a === b) return true;
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b)) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return (
    x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
  );
}
const has = (list: string[], w: string) => list.some((x) => same(x, w));

export function findItems(text: string, items: FinderItem[], categories: Category[], ignorePrice = false): Found {
  let rest = " " + text.toLowerCase().replace(/second[\s-]hand/g, "secondhand") + " ";
  const intent = BUY.test(rest) ? "sale" : RENT.test(rest) ? "rent" : null;
  const price = rest.match(PRICE);
  const maxPrice = price ? Number(price[1].replace(/,/g, "")) * (price[2] ? 1000 : 1) : null;
  if (price) rest = rest.replace(price[0], " ");
  rest = rest.replace(new RegExp(RENT, "g"), " ").replace(new RegExp(BUY, "g"), " ");

  // A place name in the sentence narrows the search and is not an item word.
  const places = new Set(items.flatMap((i) => (i.city ? i.city.toLowerCase().split(/[,\s]+/) : [])).filter((p) => p.length > 3));
  const raw = (rest.match(/[\p{L}\p{N}]+/gu) ?? []) as string[];
  const city = raw.find((w) => places.has(w)) ?? null;
  const words = [...new Set(wordsOf(raw.filter((w) => w !== city).join(" ")))].filter((w) => !STOP.has(w) && w.length > 1 && !/^\d+$/.test(w));

  // "College books" is about books. "College" alone still opens the college things.
  const nouns = words.filter((w) => w !== "college" && w !== "student");
  const asked = (nouns.length ? nouns : words).map((w) => {
    const g = GROUPS.find((g) => has(wordsOf(g.say), w));
    const named = categories.find((c) => has(wordsOf(c.name), w));
    return {
      w,
      find: g?.find ? [...new Set([...wordsOf(g.find), ...(g.slug === "home-rent" ? [] : [w])])] : [w],
      slug: g?.slug ?? named?.slug ?? null,
      namesCategory: !!named && (!g || g.slug === named.slug),
    };
  });
  // "4" in "tent for 4" cannot find anything alone, but it can pick between two tents.
  const numbers = raw.filter((w) => /^\d{1,2}$/.test(w));
  const slugOf = new Map(categories.map((c) => [c.id, c.slug]));

  const scored = items.map((item) => {
    const title = wordsOf(item.title);
    const parts = wordsOf((item.bundle_contents ?? []).map((p) => p.name).join(" "));
    const about = wordsOf(item.description ?? "");
    let score = 0;
    let hits = 0;
    let titled = false;
    for (const a of asked) {
      const inCategory = !!a.slug && slugOf.get(item.category_id) === a.slug;
      const where = (list: string[]) => a.find.some((f) => has(list, f));
      const s = where(title) ? 10 : where(parts) ? 8 : where(about) ? 3 : 0;
      // A word that belongs to one category counts less in the others: "house" in "House party lights" is not a home.
      const stray = !!a.slug && !inCategory;
      titled ||= s === 10 && !stray;
      hits += s >= 8 ? (stray ? 0.4 : 1) : s ? (stray ? 0.2 : 0.5) : inCategory && a.namesCategory ? 0.5 : 0;
      score += (stray ? s / 2 : s) + (inCategory ? 4 : 0) + (title.includes(a.w) ? 3 : 0);
    }
    if (score) score += numbers.filter((n) => title.includes(n)).length;
    if (score && city && item.city?.toLowerCase().includes(city)) score += 6;
    return { item, score, titled, cover: asked.length ? hits / asked.length : 0 };
  });

  // Two words must both be there in some form; one shared word ("machine") is not enough.
  const need = asked.length === 2 ? 0.75 : 0.5;
  const fits = (i: FinderItem) => ignorePrice || maxPrice == null || (i.listing_type === "sale" ? i.sale_price ?? 0 : i.price_per_day) <= maxPrice;
  const known = asked.some((a) => a.slug);
  const pool = scored.filter((s) => s.score > 0 && fits(s.item) && (s.cover >= need || known || s.titled));
  const sorted = (list: typeof pool) =>
    list.some((s) => s.cover >= need)
      ? [...list].sort((a, b) => b.cover - a.cover || b.score - a.score)
      : [...list].sort((a, b) => b.score - a.score);
  const inMarket = sorted(intent ? pool.filter((s) => s.item.listing_type === intent) : pool);
  if (!pool.length && maxPrice != null && !ignorePrice) return { ...findItems(text, items, categories, true), overBudget: true };
  // Asked to buy and only rentals have it (or the other way round): offer those, and say so.
  const useOther = !!intent && !inMarket.some((s) => s.cover >= need) && pool.some((s) => s.cover >= need);
  const list = useOther ? sorted(pool) : inMarket;
  const best = list[0];
  const category = best ? categories.find((c) => c.id === best.item.category_id) ?? null : null;
  const more = best
    ? scored.filter((s) => !list.includes(s) && s.item.category_id === best.item.category_id && fits(s.item) && (!intent || useOther || s.item.listing_type === intent))
    : [];

  return {
    words: raw.filter((w) => w !== city && !STOP.has(w) && !/^\d+$/.test(w)).join(" "),
    intent,
    marketFound: !useOther,
    overBudget: false,
    maxPrice,
    city,
    category,
    exact: !!best && best.cover >= need,
    // Listings that only share a stray word with the best one are left out.
    items: [...list.filter((s) => s.cover >= need || s.item.category_id === best.item.category_id), ...more].map((s) => s.item),
  };
}
