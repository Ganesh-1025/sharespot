"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { ChatMessage, Conversation } from "@/lib/types";
import { CONVERSATION_SELECT, PLACEHOLDER_IMG } from "@/lib/utils";
import { useRequireAuth } from "@/lib/useRequireAuth";
import SafeImg from "@/components/ui/SafeImg";

const when = (iso: string) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

export default function ChatInbox() {
  const { user } = useRequireAuth();
  const [convos, setConvos] = useState<Conversation[] | null>(null);
  const [last, setLast] = useState<Record<string, ChatMessage>>({});

  useEffect(() => {
    if (!user) return;
    supabase
      .from("conversations")
      .select(CONVERSATION_SELECT)
      .order("last_message_at", { ascending: false })
      .then(async ({ data }) => {
        const list = (data ?? []) as Conversation[];
        setConvos(list);
        if (!list.length) return;
        // Latest message per conversation, for the preview line.
        const { data: msgs } = await supabase
          .from("chat_messages")
          .select("*")
          .in("conversation_id", list.map((c) => c.id))
          .order("id", { ascending: false })
          .limit(500);
        const map: Record<string, ChatMessage> = {};
        for (const m of (msgs ?? []) as ChatMessage[]) if (!map[m.conversation_id]) map[m.conversation_id] = m;
        setLast(map);
      });
  }, [user]);

  if (!user) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Chats</h1>
        <p className="text-sm text-stone-500">Talk to sellers and buyers about a listing before you book or buy.</p>
      </div>

      {convos === null ? (
        <div className="h-40 animate-pulse rounded-2xl bg-stone-200" />
      ) : convos.length === 0 ? (
        <div className="card text-center text-sm text-stone-500">
          No chats yet. Open any listing and tap <span className="font-medium text-stone-700">Chat with seller</span>.
          <div className="mt-3"><Link href="/rent" className="btn">Browse items</Link></div>
        </div>
      ) : (
        <ul className="card divide-y divide-stone-100 p-0">
          {convos.map((c) => {
            const iAmSeller = c.seller_id === user.id;
            const other = iAmSeller ? c.buyer?.full_name : c.seller?.full_name;
            const m = last[c.id];
            return (
              <li key={c.id}>
                <Link href={`/chats/${c.id}`} className="flex items-center gap-3 p-3 transition hover:bg-stone-50">
                  <SafeImg
                    src={c.items?.images?.[0] || PLACEHOLDER_IMG}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate font-semibold">{other || (iAmSeller ? "Buyer" : "Seller")}</p>
                      <span className="shrink-0 text-xs text-stone-400">{when(c.last_message_at)}</span>
                    </div>
                    <p className="truncate text-xs text-brand-700">
                      {iAmSeller ? "Asking about your" : "About"} {c.items?.title}
                    </p>
                    <p className="truncate text-sm text-stone-500">
                      {m ? `${m.sender_id === user.id ? "You: " : ""}${m.body}` : "No messages yet"}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
