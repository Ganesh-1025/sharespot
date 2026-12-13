"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { ChatMessage, Conversation } from "@/lib/types";
import { CONVERSATION_SELECT, inr, PLACEHOLDER_IMG } from "@/lib/utils";
import { useRequireAuth } from "@/lib/useRequireAuth";
import SafeImg from "@/components/ui/SafeImg";

const QUICK_BUYER = ["Is this still available?", "What is your best price?", "Where can I pick it up?"];
const QUICK_SELLER = ["Yes, it's available.", "When would you like to pick it up?", "Price is fixed, sorry."];

export default function ItemChat() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const [convo, setConvo] = useState<Conversation | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const send = async (raw: string) => {
    const body = raw.trim();
    if (!body || !user) return;
    setSending(true);
    setError("");
    const { data, error } = await supabase
      .from("chat_messages")
      .insert({ conversation_id: id, sender_id: user.id, body })
      .select()
      .single();
    setSending(false);
    if (error) return setError(error.message);
    addMessage(data as ChatMessage);
    setText("");
  };

  if (!user) return null;
  if (notFound) return <p className="card">Chat not found.</p>;
  if (!convo) return <div className="mx-auto h-96 max-w-3xl animate-pulse rounded-2xl bg-stone-200" />;

  const iAmSeller = convo.seller_id === user.id;
  const other = (iAmSeller ? convo.buyer?.full_name : convo.seller?.full_name) || (iAmSeller ? "Buyer" : "Seller");
  const it = convo.items;
  const price = !it
    ? ""
    : it.listing_type === "sale"
      ? `${inr(it.sale_price ?? 0)} · for sale`
      : it.donate_to_ngo
        ? "Donation for NGOs"
        : `${inr(it.price_per_day)} / day`;
  const quick = iAmSeller ? QUICK_SELLER : QUICK_BUYER;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/chats" className="text-sm text-stone-500 hover:underline">← All chats</Link>

      <div className="card flex items-center gap-3">
        <SafeImg src={it?.images?.[0] || PLACEHOLDER_IMG} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          <Link href={`/items/${convo.item_id}`} className="block truncate font-semibold hover:underline">{it?.title}</Link>
          <p className="text-sm text-brand-700">{price}</p>
          <p className="text-sm text-stone-500">
            Chatting with <Link href={`/users/${iAmSeller ? convo.buyer_id : convo.seller_id}`} className="font-medium text-stone-700 hover:underline">{other}</Link> ({iAmSeller ? "buyer" : "seller"})
          </p>
        </div>
      </div>

      <div className="card flex h-[60vh] flex-col p-0">
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {messages.length === 0 && (
            <p className="pt-10 text-center text-sm text-stone-400">
              {iAmSeller ? "No messages yet." : "Ask about price, condition or pickup before you decide."}
            </p>
          )}
          {messages.map((m) => {
            const mine = m.sender_id === user.id;
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${mine ? "rounded-br-sm bg-brand-600 text-white" : "rounded-bl-sm bg-stone-100"}`}>
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={`mt-0.5 text-[10px] ${mine ? "text-brand-100" : "text-stone-400"}`}>
                    {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={bottom} />
        </div>

        <div className="flex flex-wrap gap-2 border-t border-stone-200 px-3 pt-3">
          {quick.map((q) => (
            <button key={q} type="button" onClick={() => send(q)} disabled={sending} className="chip text-xs">
              {q}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
          className="flex gap-2 p-3"
        >
          <input className="input" placeholder="Type a message…" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
          <button className="btn" disabled={sending || !text.trim()}>Send</button>
        </form>
        {error && <p className="px-3 pb-3 text-sm text-rose-600">{error}</p>}
      </div>
    </div>
  );
}
