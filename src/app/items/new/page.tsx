"use client";

import ItemForm from "@/components/items/ItemForm";
import { useRequireAuth } from "@/lib/useRequireAuth";

export default function NewItemPage() {
  const { user } = useRequireAuth();
  if (!user) return null;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">List an item for rent</h1>
      <ItemForm />
    </div>
  );
}
