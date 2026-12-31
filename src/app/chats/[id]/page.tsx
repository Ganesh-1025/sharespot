"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { ChatMessage, Conversation } from "@/lib/types";
import { CONVERSATION_SELECT } from "@/lib/utils";
import { useRequireAuth } from "@/lib/useRequireAuth";
import ChatHeader from "@/components/chat/ChatHeader";
import Composer from "@/components/chat/Composer";
import MessageList from "@/components/chat/MessageList";

/** One-tap messages for each side. "poster" listed the item or posted the ride or request; "other" opened the chat. */
const QUICK = {
  item: {
    other: ["Is this still available?", "What is your best price?", "Where can I pick it up?"],
    poster: ["Yes, it's available.", "When would you like to pick it up?", "Price is fixed, sorry."],
  },
  offer: {
    other: ["Is the seat still free?", "Where can you pick me up?", "Can I bring a bag?"],
    poster: ["Yes, the seat is free.", "Where should I pick you up?", "Request a seat on the ride page so we can swap numbers."],
  },
  request: {
    other: ["I can take you. Where do I pick you up?", "What time suits you?", "How much luggage do you have?"],
    poster: ["Yes, I still need a ride.", "What time are you leaving?", "How much should I share?"],
  },
  wanted: {
    other: ["I have this. Do you still need it?", "Which dates do you need it for?", "Where are you based?"],
    poster: ["Yes, I still need it.", "What would it cost per day?", "Please offer your listing on my request, then I can book it."],
  },
};

export default function ItemChat() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const [convo, setConvo] = useState<Conversation | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const addMessage = (m: ChatMessage) =>
    setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m].sort((a, b) => a.id - b.id)));

  useEffect(() => {
    if (!user) return;
    supabase
      .from("conversations")
      .select(CONVERSATION_SELECT)
      .eq("id", id)
      .maybeSingle()
      .then(({ data }) => (data ? setConvo(data as Conversation) : setNotFound(true)));

    supabase
      .from("chat_messages")
      .select("*")
      .eq("conversation_id", id)
      .order("id")
      .then(({ data }) => setMessages((data ?? []) as ChatMessage[]));

    const channel = supabase
      .channel(`chat-${id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `conversation_id=eq.${id}` },
        (payload) => addMessage(payload.new as ChatMessage)
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, user]);

  const send = async (body: string) => {
    if (!user) return "Log in again to continue.";
    const { data, error } = await supabase
      .from("chat_messages")
      .insert({ conversation_id: id, sender_id: user.id, body })
      .select()
      .single();
    if (error) return error.message;
    addMessage(data as ChatMessage);
    return null;
  };

  if (!user) return null;
  if (notFound)
    return (
      <div className="grid h-full place-items-center p-6 text-center text-sm text-stone-600">
        <p>This chat does not exist or was removed. <Link href="/chats" className="font-semibold text-stone-900 underline">See all chats</Link></p>
      </div>
    );
  if (!convo) return <div className="h-full animate-pulse bg-panel" />;

  const iAmSeller = convo.seller_id === user.id;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <ChatHeader convo={convo} meId={user.id} />
      <MessageList
        messages={messages}
        meId={user.id}
        empty={
          iAmSeller
            ? "No messages yet."
            : convo.wanted
              ? "Tell them what you have, or ask what they need it for."
              : convo.ride
              ? "Ask about the time, the pickup spot or the cost before you decide."
              : "Ask about the price, the condition or the pickup spot before you decide."
        }
      />
      <Composer onSend={send} quick={QUICK[convo.wanted ? "wanted" : convo.ride?.kind ?? "item"][iAmSeller ? "poster" : "other"]} />
    </div>
  );
}
