"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, IMAGE_BUCKET } from "@/lib/supabase";
import type { BundlePart, Category, Item, ItemCondition } from "@/lib/types";
import { CONDITION_LABEL } from "@/lib/utils";
import { PinMap } from "@/components/maps";
import { useAuth } from "@/components/layout/AuthProvider";

const MAX_IMAGES = 5;

export default function ItemForm({ existing }: { existing?: Item }) {
  const { user } = useAuth();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [categoryId, setCategoryId] = useState<number | "">(existing?.category_id ?? "");
  const [price, setPrice] = useState(existing ? String(existing.price_per_day) : "");
  const [deposit, setDeposit] = useState(existing ? String(existing.deposit) : "0");
  const [city, setCity] = useState(existing?.city ?? "");
  const [lat, setLat] = useState<number | null>(existing?.lat ?? null);
  const [lng, setLng] = useState<number | null>(existing?.lng ?? null);
  const [images, setImages] = useState<string[]>(existing?.images ?? []);
  type Mode = "rent" | "sale" | "donate";
  const [mode, setMode] = useState<Mode>(
    existing ? (existing.listing_type === "sale" ? "sale" : existing.donate_to_ngo ? "donate" : "rent") : "rent"
  );
  const [salePrice, setSalePrice] = useState(existing?.sale_price != null ? String(existing.sale_price) : "");
  const [condition, setCondition] = useState<ItemCondition>(existing?.condition ?? "good");
  // A sold or donated listing keeps its type.
  const locked = !!existing?.donated_to || !!existing?.sold_to;
  const donate = mode === "donate";
  const [isBundle, setIsBundle] = useState(!!existing?.bundle_contents?.length);
  const [parts, setParts] = useState<BundlePart[]>(
    existing?.bundle_contents?.length ? existing.bundle_contents : [{ name: "", qty: 1 }, { name: "", qty: 1 }]
  );
  const setPart = (i: number, patch: Partial<BundlePart>) => setParts(parts.map((p, k) => (k === i ? { ...p, ...patch } : p)));
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // /items/new?type=sale or ?type=donate preselects the listing type.
    if (existing) return;
    const t = new URLSearchParams(window.location.search).get("type");
    if (t === "sale" || t === "donate") setMode(t);
  }, [existing]);

  useEffect(() => {
    supabase
      .from("categories")
      .select("*")
      .order("position")
      .order("id")
      .then(({ data }) => setCategories(data ?? []));
  }, []);

  const upload = async (files: FileList | null) => {
    if (!files || !user) return;
    setError("");
    const room = MAX_IMAGES - images.length;
    const picked = Array.from(files).slice(0, room);
    if (!picked.length) return setError(`You can add up to ${MAX_IMAGES} photos.`);
    setUploading(true);
    const urls: string[] = [];
    for (const f of picked) {
      if (f.size > 5 * 1024 * 1024) {
        setError(`${f.name} is larger than 5 MB.`);
        continue;
      }
      const ext = f.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, f, { contentType: f.type });
      if (error) {
        setError(error.message);
        continue;
      }
      urls.push(supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl);
    }
    setImages((prev) => [...prev, ...urls]);
    setUploading(false);
  };

  const useMyLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        setLat(p.coords.latitude);
        setLng(p.coords.longitude);
      },
      () => setError("Could not get your location. Click on the map instead.")
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanParts = parts
      .map((p) => ({ name: p.name.trim(), qty: Math.max(1, Math.floor(Number(p.qty) || 1)) }))
      .filter((p) => p.name);
    if (isBundle && cleanParts.length < 2) return setError("A bundle needs at least two different things in it.");
    setBusy(true);
    setError("");
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      category_id: Number(categoryId),
      listing_type: mode === "sale" ? "sale" : "rent",
      sale_price: mode === "sale" ? Number(salePrice) : null,
      condition: mode === "sale" ? condition : null,
      price_per_day: mode === "rent" ? Number(price) : 0,
      deposit: mode === "rent" ? Number(deposit || 0) : 0,
      city: city.trim() || null,
      lat,
      lng,
      images,
      donate_to_ngo: donate,
      bundle_contents: isBundle ? cleanParts : null,
    };
    const res = existing
      ? await supabase.from("items").update(payload).eq("id", existing.id).select("id").single()
      : await supabase
          .from("items")
          .insert({ ...payload, owner_id: user.id })
          .select("id")
          .single();
    setBusy(false);
    if (res.error) return setError(res.error.message);
    router.push(`/items/${res.data.id}`);
  };

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-2">
      <div className="card space-y-4">
        <div>
          <label className="label">Title</label>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={120} placeholder="e.g. Casio fx-991ES calculator" />
        </div>
        <div>
          <label className="label">Category</label>
          <select className="input" value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))} required>
            <option value="">Choose a category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Description</label>
          <textarea className="input min-h-28" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Condition, what's included, pickup details…" />
        </div>
        <div>
          <label className="label">What do you want to do?</label>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
            {([
              ["rent", "Rent it out"],
              ["sale", "Sell it"],
              ["donate", "Donate to NGO"],
            ] as [Mode, string][]).map(([m, label]) => (
              <button
                type="button"
                key={m}
                disabled={locked && m !== mode}
                onClick={() => setMode(m)}
                className={`rounded-lg px-2 py-2 text-sm font-semibold disabled:opacity-40 ${mode === m ? "bg-white text-brand-700 shadow-sm" : "text-stone-600"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-stone-500">
            {mode === "rent" && "People borrow it for a few days and give it back."}
            {mode === "sale" && "Sell it for good. Buyers send you an offer and you pick one."}
            {mode === "donate" && "Give it away for free. Verified NGOs ask for it, you pick one and hand it over."}
            {locked && " This listing was already sold or donated, so its type is fixed."}
          </p>
        </div>
        {mode === "rent" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Price per day (₹)</label>
              <input className="input" type="number" min={0} step="1" value={price} onChange={(e) => setPrice(e.target.value)} required />
            </div>
            <div>
              <label className="label">Security deposit (₹)</label>
              <input className="input" type="number" min={0} step="1" value={deposit} onChange={(e) => setDeposit(e.target.value)} />
            </div>
          </div>
        )}
        {mode === "sale" && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Selling price (₹)</label>
              <input className="input" type="number" min={0} step="1" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} required />
            </div>
            <div>
              <label className="label">Condition</label>
              <select className="input" value={condition} onChange={(e) => setCondition(e.target.value as ItemCondition)}>
                {Object.entries(CONDITION_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>
        )}
        <div className="space-y-3 rounded-xl border border-brand-200 bg-brand-50 p-3">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand-600" checked={isBundle} onChange={(e) => setIsBundle(e.target.checked)} />
            <span>
              <span className="font-medium text-brand-900">This is a bundle</span>
              <span className="block text-brand-800">Several small things together for one price, e.g. 2 pens, 2 pencils and 1 eraser.</span>
            </span>
          </label>
          {isBundle && (
            <div className="space-y-2">
              {parts.map((p, i) => (
                <div key={i} className="flex gap-2">
                  <input className="input" placeholder={i === 0 ? "e.g. Pen" : "Item name"} value={p.name} maxLength={60} onChange={(e) => setPart(i, { name: e.target.value })} />
                  <input className="input !w-20" type="number" min={1} max={999} aria-label="Quantity" value={p.qty} onChange={(e) => setPart(i, { qty: Number(e.target.value) })} />
                  <button type="button" onClick={() => setParts(parts.filter((_, k) => k !== i))} disabled={parts.length <= 2} className="btn-ghost !px-3" aria-label="Remove row">✕</button>
                </div>
              ))}
              {parts.length < 30 && (
                <button type="button" onClick={() => setParts([...parts, { name: "", qty: 1 }])} className="text-sm font-semibold text-brand-700">+ Add another thing</button>
              )}
            </div>
          )}
        </div>
        <div>
          <label className="label">Photos ({images.length}/{MAX_IMAGES})</label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {images.map((src) => (
              <div key={src} className="relative aspect-square overflow-hidden rounded-lg bg-stone-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImages(images.filter((i) => i !== src))}
                  className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-xs text-white"
                  aria-label="Remove photo"
                >
                  ✕
                </button>
              </div>
            ))}
            {images.length < MAX_IMAGES && (
              <label className="grid aspect-square cursor-pointer place-items-center rounded-lg border-2 border-dashed border-stone-300 text-center text-xs text-stone-500 hover:border-brand-500">
                {uploading ? "Uploading…" : "+ Add photo"}
                <input type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} disabled={uploading} />
              </label>
            )}
          </div>
        </div>
      </div>

      <div className="card space-y-4">
        <div>
          <label className="label">City / area</label>
          <input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Hyderabad, Madhapur" />
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="label !mb-0">Pickup location</span>
            <button type="button" onClick={useMyLocation} className="text-sm font-semibold text-brand-700">
              Use my location
            </button>
          </div>
          <PinMap lat={lat} lng={lng} onPick={(a, b) => { setLat(a); setLng(b); }} height={320} />
          <p className="mt-1 text-xs text-stone-500">Click the map to set where renters pick the item up.</p>
        </div>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <button className="btn w-full" disabled={busy || uploading}>
          {busy ? "Saving…" : existing ? "Save changes" : "Publish listing"}
        </button>
      </div>
    </form>
  );
}
