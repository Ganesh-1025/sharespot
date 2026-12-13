"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Message, Rental } from "@/lib/types";
import { fmtDate, inr, RENTAL_SELECT, STATUS_STYLES } from "@/lib/utils";
import { useRequireAuth } from "@/lib/useRequireAuth";

export default function RentalChat() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const [rental, setRental] = useState<Rental | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  const addMessage = (m: Message) =>
    setMessages((prev) => (prev.some((p) => p.id === m.id) ? prev : [...prev, m].sort((a, b) => a.id - b.id)));

  useEffect(() => {
    if (!user) return;
    supabase
      .from("rentals")
      .select(RENTAL_SELECT)
      .eq("id", id)
      .maybeSingle()
      .then(async ({ data }) => {
        if (!data) return setNotFound(true);
        const r = data as Rental;
        setRental(r);
        // Phone is visible only once the booking is approved or active (enforced by RLS).
        const otherId = r.owner_id === user.id ? r.renter_id : r.owner_id;
        const { data: c } = await supabase.from("contacts").select("phone").eq("user_id", otherId).maybeSingle();
        setPhone(c?.phone ?? null);
      });

    supabase
      .from("messages")
      .select("*")
      .eq("rental_id", id)
      .order("id")
      .then(({ data }) => setMessages((data ?? []) as Message[]));

    const channel = supabase
      .channel(`rental-${id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `rental_id=eq.${id}` },
        (payload) => addMessage(payload.new as Message)
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, user]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || !user) return;
    setSending(true);
    const { data, error } = await supabase
      .from("messages")
      .insert({ rental_id: id, sender_id: user.id, body })
      .select()
      .single();
    setSending(false);
    if (!error && data) {
      addMessage(data as Message);
      setText("");
    }
  };

  if (!user) return null;
  if (notFound) return <p className="card">Conversation not found.</p>;
  if (!rental) return <p className="text-stone-500">Loading…</p>;

  const iAmOwner = rental.owner_id === user.id;
  const other = iAmOwner ? rental.renter : rental.owner;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/dashboard" className="text-sm text-stone-500 hover:underline">← Back to dashboard</Link>
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/items/${rental.item_id}`} className="font-semibold hover:underline">
            {rental.items?.title}
            {!!rental.items?.bundle_contents?.length && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800">Bundle</span>}
          </Link>
          <p className="text-sm text-stone-600">
            {fmtDate(rental.start_date)} – {fmtDate(rental.end_date)} · {inr(rental.total_price)}
          </p>
          <p className="text-sm text-stone-500">
            Chatting with {other?.full_name || (iAmOwner ? "renter" : "owner")} ({iAmOwner ? "renter" : "owner"})
            {phone && <> · 📞 <a href={`tel:${phone}`} className="text-brand-700 underline">{phone}</a></>}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${STATUS_STYLES[rental.status]}`}>
          {rental.status}
        </span>
      </div>

      <div className="card flex h-[60vh] flex-col p-0">
        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {messages.length === 0 && (
            <p className="pt-10 text-center text-sm text-stone-400">No messages yet. Say hi and agree on pickup details.</p>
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
        <form onSubmit={send} className="flex gap-2 border-t border-stone-200 p-3">
          <input className="input" placeholder="Type a message…" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} />
          <button className="btn" disabled={sending || !text.trim()}>Send</button>
        </form>
      </div>
    </div>
  );
}
