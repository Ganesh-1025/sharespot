import { createClient } from "@supabase/supabase-js";

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export const IMAGE_BUCKET = "item-images";

/** Turn Postgres / Supabase errors into short, friendly messages. */
export function friendlyError(message: string | undefined): string {
  if (!message) return "Something went wrong.";
  if (message.includes("no_overlapping_bookings"))
    return "These dates overlap an approved booking for this item.";
  return message;
}
