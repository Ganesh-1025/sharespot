export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

export const todayISO = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

export const daysBetween = (start: string, end: string) =>
  Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86400000) + 1;

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Distance in km between two lat/lng points (haversine). */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const STATUS_STYLES: Record<string, string> = {
  requested: "bg-accent-100 text-accent-800",
  approved: "bg-brand-100 text-brand-800",
  rejected: "bg-rose-100 text-rose-800",
  active: "bg-brand-100 text-brand-800",
  returned: "bg-stone-200 text-stone-700",
  cancelled: "bg-stone-100 text-stone-500",
};

export const PLACEHOLDER_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#e7e5e4"/><text x="200" y="160" font-family="sans-serif" font-size="22" text-anchor="middle" fill="#a8a29e">No photo</text></svg>'
  );

/** Shared select for rentals with item and both parties. */
export const RENTAL_SELECT =
  "*, items(id, title, images, price_per_day, deposit, bundle_contents), renter:profiles!rentals_renter_id_fkey(full_name), owner:profiles!rentals_owner_id_fkey(full_name)";

/** "2 Pen, 2 Pencil, 1 Eraser" */
export const bundleSummary = (parts: { name: string; qty: number }[]) => parts.map((p) => `${p.qty} ${p.name}`).join(", ");

export const VEHICLE_ICON: Record<string, string> = { bike: "🏍️", scooter: "🛵", car: "🚗", auto: "🛺", other: "🚐" };

/** "14:30:00" -> "2:30 PM" */
export function fmtTime(t: string | null) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** WhatsApp link for an Indian number typed with or without +91. */
export function waLink(phone: string, text: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10) digits = "91" + digits;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export const CONDITION_LABEL: Record<string, string> = { new: "New", like_new: "Like new", good: "Good", fair: "Fair" };

/** Shared select for item chats with the item and both people. */
export const CONVERSATION_SELECT =
  "*, items(id, title, images, listing_type, price_per_day, sale_price, donate_to_ngo), buyer:profiles!conversations_buyer_id_fkey(full_name), seller:profiles!conversations_seller_id_fkey(full_name)";
