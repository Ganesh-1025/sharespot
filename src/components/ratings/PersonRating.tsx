import Link from "next/link";
import type { UserRating } from "@/lib/types";

/** Name linked to the public profile, with the person's average rating. */
export default function PersonRating({
  userId,
  name,
  rating,
  fallback = "User",
}: {
  userId: string;
  name?: string | null;
  rating?: UserRating;
  fallback?: string;
}) {
  return (
    <Link href={`/users/${userId}`} className="font-medium text-stone-800 hover:underline">
      {name || fallback}
      {rating && rating.review_count > 0 ? (
        <span className="ml-1 font-normal text-stone-500">
          <span className="text-accent-400">★</span> {rating.avg_rating} ({rating.review_count})
        </span>
      ) : (
        <span className="ml-1 font-normal text-stone-400">· no ratings yet</span>
      )}
    </Link>
  );
}
