"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Category } from "@/lib/types";
import { todayISO } from "@/lib/utils";
import { useRequireAuth } from "@/lib/useRequireAuth";

export default function NewWantedPage() {
  const { user } = useRequireAuth();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [city, setCity] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.from("categories").select("*").order("position").order("id").then(({ data }) => setCategories(data ?? []));
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("city").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (data?.city) setCity((c) => c || data.city);
    });
  }, [user]);

  if (!user) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { data, error } = await supabase
      .from("wanted_posts")
      .insert({
        user_id: user.id,
        title: title.trim(),
        description: description.trim() || null,
        category_id: categoryId === "" ? null : categoryId,
        city: city.trim() || null,
        start_date: start || null,
        end_date: end || start || null,
        max_price_per_day: maxPrice === "" ? null : Number(maxPrice),
      })
      .select("id")
      .single();
    setBusy(false);
    if (error) return setError(error.message);
    router.push(`/wanted/${data.id}`);
  };

  return (
    <form onSubmit={submit} className="card mx-auto max-w-xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Post what you need</h1>
        <p className="text-sm text-stone-500">Owners nearby see your request and can offer one of their listings.</p>
      </div>
      <div>
        <label className="label">What do you need?</label>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={3} maxLength={120} placeholder="e.g. Drafter for the drawing exam" />
      </div>
      <div>
        <label className="label">Details (optional)</label>
        <textarea className="input" rows={3} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Model, size, anything that matters" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Category</label>
          <select className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Any</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">City / area</label>
          <input className="input" value={city} onChange={(e) => setCity(e.target.value)} maxLength={120} placeholder="e.g. Hyderabad, Madhapur" />
        </div>
        <div>
          <label className="label">From (optional)</label>
          <input className="input" type="date" min={todayISO()} value={start} onChange={(e) => { setStart(e.target.value); if (end && e.target.value > end) setEnd(e.target.value); }} />
        </div>
        <div>
          <label className="label">To (optional)</label>
          <input className="input" type="date" min={start || todayISO()} value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Max price per day (₹, optional)</label>
          <input className="input" type="number" min={0} step="1" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
        </div>
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? "Posting…" : "Post request"}</button>
    </form>
  );
}
