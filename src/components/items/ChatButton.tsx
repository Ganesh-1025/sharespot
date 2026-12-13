"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

/** Opens (or reuses) the chat between the signed-in user and the person who listed this item. */
export default function ChatButton({
  itemId,
  userId,
  label = "💬 Chat with seller",
}: {
  itemId: string;
  userId: string | null;
  label?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const open = async () => {
    if (!userId) return router.push(`/login?next=/items/${itemId}`);
    setBusy(true);
    setError("");
    const { data: existing } = await supabase
      .from("conversations")
      .select("id")
      .eq("item_id", itemId)
      .eq("buyer_id", userId)
      .maybeSingle();
    if (existing) return router.push(`/chats/${existing.id}`);
    const { data, error } = await supabase
      .from("conversations")
      .insert({ item_id: itemId, buyer_id: userId })
      .select("id")
      .single();
    setBusy(false);
    if (error) return setError(error.message);
    router.push(`/chats/${data.id}`);
  };

  return (
    <div className="space-y-1">
      <button type="button" onClick={open} disabled={busy} className="btn-ghost w-full">
        {busy ? "Opening chat…" : userId ? label : "Log in to chat"}
      </button>
      {error && <p className="text-sm text-rose-600">{error}</p>}
    </div>
  );
}
