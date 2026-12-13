"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/layout/AuthProvider";

type SavedState = { ids: Set<string>; toggle: (itemId: string) => Promise<void> };

const SavedContext = createContext<SavedState>({ ids: new Set(), toggle: async () => {} });

/** Keeps the signed-in user's saved item ids in memory so every heart stays in sync. */
export function SavedProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) return setIds(new Set());
    supabase
      .from("saved_items")
      .select("item_id")
      .then(({ data }) => setIds(new Set((data ?? []).map((r: { item_id: string }) => r.item_id))));
  }, [user]);

  const toggle = useCallback(
    async (itemId: string) => {
      if (!user) {
        router.push(`/login?next=/items/${itemId}`);
        return;
      }
      const wasSaved = ids.has(itemId);
      // Optimistic update, rolled back if the write fails.
      const flip = (save: boolean) =>
        setIds((prev) => {
          const next = new Set(prev);
          if (save) next.add(itemId);
          else next.delete(itemId);
          return next;
        });
      flip(!wasSaved);
      const { error } = wasSaved
        ? await supabase.from("saved_items").delete().eq("item_id", itemId).eq("user_id", user.id)
        : await supabase.from("saved_items").insert({ item_id: itemId });
      if (error) flip(wasSaved);
    },
    [ids, user, router]
  );

  return <SavedContext.Provider value={{ ids, toggle }}>{children}</SavedContext.Provider>;
}

export const useSaved = () => useContext(SavedContext);

export function SaveButton({ itemId, variant = "icon" }: { itemId: string; variant?: "icon" | "full" }) {
  const { ids, toggle } = useSaved();
  const saved = ids.has(itemId);
  const onClick = (e: React.MouseEvent) => {
    // The button sits inside a card link; keep the click from opening the item.
    e.preventDefault();
    e.stopPropagation();
    toggle(itemId);
  };
  if (variant === "full") {
    return (
      <button type="button" onClick={onClick} className="btn-ghost flex-1" aria-pressed={saved}>
        <span className={saved ? "text-rose-500" : ""}>{saved ? "♥" : "♡"}</span> {saved ? "Saved" : "Save"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={saved ? "Remove from saved" : "Save item"}
      aria-pressed={saved}
      className={`grid h-8 w-8 place-items-center rounded-full bg-white/90 text-lg shadow-sm transition hover:scale-110 ${saved ? "text-rose-500" : "text-stone-600"}`}
    >
      {saved ? "♥" : "♡"}
    </button>
  );
}
