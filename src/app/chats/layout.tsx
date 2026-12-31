"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { ChatMessage, Conversation } from "@/lib/types";
import { CONVERSATION_SELECT } from "@/lib/utils";
import { useRequireAuth } from "@/lib/useRequireAuth";
import ChatSidebar from "@/components/chat/ChatSidebar";

/**
 * Chats: the conversation list on the left, the open chat on the right.
 * On a phone only one shows at a time. The list stays mounted while you switch chats.
 */
export default function ChatsLayout({ children }: { children: React.ReactNode }) {
  const { user } = useRequireAuth();
  const { id } = useParams<{ id?: string }>();
  const [convos, setConvos] = useState<Conversation[] | null>(null);
  const [last, setLast] = useState<Record<string, ChatMessage>>({});

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const load = async () => {
      const { data } = await supabase.from("conversations").select(CONVERSATION_SELECT).order("last_message_at", { ascending: false });
      if (cancelled) return;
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
      if (cancelled) return;
      const map: Record<string, ChatMessage> = {};
      for (const m of (msgs ?? []) as ChatMessage[]) if (!map[m.conversation_id]) map[m.conversation_id] = m;
      setLast(map);
    };
    load();
    // Any new message in my chats (RLS sends only mine) moves that chat to the top with a fresh preview.
    const channel = supabase
      .channel("chat-inbox")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, () => load())
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [user]);

  if (!user) return null;

  return (
    <div className="grid h-[calc(100dvh-6rem-1px)] lg:grid-cols-[22rem_1fr] xl:grid-cols-[26rem_1fr]">
      <aside className={`min-h-0 border-r border-stone-200 ${id ? "hidden lg:block" : ""}`}>
        <ChatSidebar convos={convos} last={last} meId={user.id} activeId={id} />
      </aside>
      <section className={`min-h-0 min-w-0 ${id ? "" : "hidden lg:block"}`}>{children}</section>
    </div>
  );
}
