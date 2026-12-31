"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Message, Rental } from "@/lib/types";
import { fmtDate, inr, RENTAL_SELECT, STATUS_STYLES } from "@/lib/utils";
import { useRequireAuth } from "@/lib/useRequireAuth";
import Composer from "@/components/chat/Composer";
import MessageList from "@/components/chat/MessageList";

export default function RentalChat() {
  const { id } = useParams<{ id: string }>();
  const { user } = useRequireAuth();
  const [rental, setRental] = useState<Rental | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);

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

  const send = async (body: string) => {
    if (!user) return "Log in again to continue.";
    const { data, error } = await supabase
      .from("messages")
      .insert({ rental_id: id, sender_id: user.id, body })
      .select()
      .single();
    if (error) return error.message;
    addMessage(data as Message);
    return null;
  };

  if (!user) return null;
  if (notFound) return <p className="card">Conversation not found.</p>;
  if (!rental) return <p className="text-stone-500">Loading…</p>;

  const iAmOwner = rental.owner_id === user.id;
  const other = iAmOwner ? rental.renter : rental.owner;

  return (
    <div className="space-y-4">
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
            {phone && <> · Phone: <a href={`tel:${phone}`} className="text-brand-700 underline">{phone}</a></>}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-medium capitalize ${STATUS_STYLES[rental.status]}`}>
          {rental.status}
        </span>
      </div>

      <div className="card flex h-[65vh] flex-col overflow-hidden p-0">
        <MessageList messages={messages} meId={user.id} empty="No messages yet. Say hi and agree on pickup details." />
        <Composer onSend={send} />
      </div>
    </div>
  );
}
