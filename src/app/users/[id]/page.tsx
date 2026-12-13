"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Item, Profile, UserRating, UserReview } from "@/lib/types";
import { fmtDate } from "@/lib/utils";
import Stars from "@/components/ratings/Stars";
import ItemCard from "@/components/items/ItemCard";

export default function UserPage() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [rating, setRating] = useState<UserRating | null>(null);
  const [reviews, setReviews] = useState<UserReview[]>([]);
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    Promise.all([
      supabase.from("profiles").select("id, full_name, city, avatar_url, is_ngo, ngo_name, ngo_verified").eq("id", id).maybeSingle(),
      supabase.from("user_ratings").select("*").eq("user_id", id).maybeSingle(),
      supabase.from("user_reviews").select("*, reviewer:profiles!user_reviews_reviewer_id_fkey(full_name)").eq("reviewee_id", id).order("created_at", { ascending: false }).limit(50),
      supabase.from("items").select("*, categories(name, icon)").eq("owner_id", id).eq("available", true).order("created_at", { ascending: false }),
    ]).then(([p, r, rv, it]) => {
      if (!p.data) return setNotFound(true);
      setProfile(p.data as Profile);
      setRating(r.data as UserRating | null);
      setReviews((rv.data ?? []) as UserReview[]);
      setItems((it.data ?? []) as Item[]);
    });
  }, [id]);

  if (notFound) return <p className="card">This user does not exist.</p>;
  if (!profile) return <div className="h-40 animate-pulse rounded-2xl bg-stone-200" />;

  const asOwner = reviews.filter((r) => r.reviewee_role === "owner");
  const asRenter = reviews.filter((r) => r.reviewee_role === "renter");

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center gap-4">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-brand-600 text-2xl font-bold text-white">
          {(profile.full_name || "?").slice(0, 1).toUpperCase()}
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">{profile.full_name || "ShareSpot user"}</h1>
          {profile.is_ngo && profile.ngo_verified && (
            <span className="inline-block rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800">
              ✓ Verified NGO{profile.ngo_name ? ` · ${profile.ngo_name}` : ""}
            </span>
          )}
          <p className="flex items-center gap-2 text-sm text-stone-600">
            {rating && rating.review_count > 0 ? (
              <>
                <Stars value={rating.avg_rating} /> {rating.avg_rating} · {rating.review_count} rating{rating.review_count > 1 ? "s" : ""}
              </>
            ) : (
              "No ratings yet"
            )}
            {profile.city && ` · ${profile.city}`}
          </p>
        </div>
      </div>

      {items.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Listings</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((i) => <ItemCard key={i.id} item={i} />)}
          </div>
        </section>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <ReviewList title="As an owner" reviews={asOwner} empty="No ratings from renters yet." />
        <ReviewList title="As a renter" reviews={asRenter} empty="No ratings from owners yet." />
      </div>
    </div>
  );
}

function ReviewList({ title, reviews, empty }: { title: string; reviews: UserReview[]; empty: string }) {
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  return (
    <div className="card space-y-4">
      <h2 className="flex items-center justify-between font-semibold">
        {title}
        {reviews.length > 0 && <span className="text-sm font-normal text-stone-500">★ {avg.toFixed(1)} ({reviews.length})</span>}
      </h2>
      {reviews.length === 0 && <p className="text-sm text-stone-500">{empty}</p>}
      {reviews.map((r) => (
        <div key={r.id} className="border-t border-stone-100 pt-3 first:border-0 first:pt-0">
          <div className="flex items-center justify-between">
            <span className="font-medium">{r.reviewer?.full_name || "User"}</span>
            <span className="text-xs text-stone-400">{fmtDate(r.created_at)}</span>
          </div>
          <Stars value={r.rating} size="text-sm" />
          {r.comment && <p className="text-sm text-stone-700">{r.comment}</p>}
        </div>
      ))}
    </div>
  );
}
