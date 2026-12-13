"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ItemForm from "@/components/items/ItemForm";
import { supabase } from "@/lib/supabase";
import type { Item } from "@/lib/types";
import { useRequireAuth } from "@/lib/useRequireAuth";

export default function EditItemPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const [item, setItem] = useState<Item | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    supabase
      .from("items")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => (data ? setItem(data as Item) : setNotFound(true)));
  }, [id]);

  if (!user) return null;
  if (notFound) return <p className="card">Item not found.</p>;
  if (!item) return <p className="text-stone-500">Loading…</p>;
  if (item.owner_id !== user.id) return <p className="card">You can only edit your own items.</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Edit listing</h1>
      <ItemForm existing={item} />
    </div>
  );
}
