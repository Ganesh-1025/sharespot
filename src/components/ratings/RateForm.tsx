"use client";

import { useState } from "react";
import Stars from "./Stars";

/** Collapsible star + comment form. `onSubmit` returns an error message or null. */
export default function RateForm({
  label,
  placeholder = "How was it?",
  onSubmit,
}: {
  label: string;
  placeholder?: string;
  onSubmit: (rating: number, comment: string | null) => Promise<string | null>;
}) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) return <button onClick={() => setOpen(true)} className="btn">★ {label}</button>;

  const submit = async () => {
    setBusy(true);
    setError("");
    const err = await onSubmit(rating, comment.trim() || null);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <div className="w-full space-y-2 rounded-xl bg-stone-50 p-3 sm:w-72">
      <p className="text-sm font-medium">{label}</p>
      <Stars value={rating} onChange={setRating} size="text-2xl" />
      <textarea className="input" rows={2} maxLength={1000} placeholder={placeholder} value={comment} onChange={(e) => setComment(e.target.value)} />
      {error && <p className="text-xs text-rose-600">{error}</p>}
      <div className="flex gap-2">
        <button onClick={submit} disabled={busy} className="btn">Submit</button>
        <button onClick={() => setOpen(false)} className="btn-ghost">Cancel</button>
      </div>
    </div>
  );
}
