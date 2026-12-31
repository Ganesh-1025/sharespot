"use client";

import Link from "next/link";
import { useState } from "react";
import type { ChatMessage, Conversation } from "@/lib/types";
import Icon from "@/components/ui/Icon";
import SafeImg from "@/components/ui/SafeImg";
import Avatar from "./Avatar";

const when = (iso: string) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

/** Every conversation, newest first, with a box to filter by person, item or last message. */
export default function ChatSidebar({
  convos,
  last,
  meId,
  activeId,
}: {
  convos: Conversation[] | null;
  last: Record<string, ChatMessage>;
  meId: string;
  activeId?: string;
}) {
  const [q, setQ] = useState("");
  const rows = (convos ?? []).map((c) => {
    const iAmSeller = c.seller_id === meId;
    return {
      c,
      iAmSeller,
      otherId: iAmSeller ? c.buyer_id : c.seller_id,
      other: ((iAmSeller ? c.buyer?.full_name : c.seller?.full_name) || "ShareSpot user").trim(),
      kind: c.ride ? "ride" : c.wanted ? "request" : null,
      about: c.ride ? `${c.ride.from_city} to ${c.ride.to_city}` : c.wanted?.title ?? c.items?.title ?? "Listing removed",
      m: last[c.id],
    };
  });
  const needle = q.trim().toLowerCase();
  const shown = needle ? rows.filter((r) => `${r.other} ${r.about} ${r.m?.body ?? ""}`.toLowerCase().includes(needle)) : rows;

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div className="space-y-3 border-b border-stone-200 p-4">
        <h1 className="text-2xl font-bold">Chats</h1>
        {rows.length > 0 && (
          <input className="input rounded-full bg-stone-50" type="search" aria-label="Search chats" placeholder="Search people or posts" value={q} onChange={(e) => setQ(e.target.value)} />
        )}
      </div>

      {convos === null ? (
        <div className="space-y-2 p-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-[72px] animate-pulse rounded-xl bg-stone-100" />)}
        </div>
      ) : rows.length === 0 ? (
        <div className="m-auto max-w-xs p-6 text-center text-sm text-stone-600">
          <p>No chats yet. Open any item, ride or request and choose <span className="font-semibold text-stone-900">Chat</span> to ask a question.</p>
          <Link href="/rent" className="btn mt-4">Browse items</Link>
        </div>
      ) : shown.length === 0 ? (
        <p className="p-6 text-center text-sm text-stone-600">Nothing matches “{q.trim()}”.</p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto p-2">
          {shown.map(({ c, iAmSeller, other, otherId, kind, about, m }) => {
            const active = c.id === activeId;
            return (
              <li key={c.id}>
                <Link
                  href={`/chats/${c.id}`}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl p-3 transition-colors duration-150 ${active ? "bg-panel" : "hover:bg-stone-50"}`}
                >
                  <span className="relative mr-1">
                    <Avatar id={otherId} name={other} size="h-12 w-12 text-sm ring-2 ring-white" />
                    {kind ? (
                      <span className="absolute -bottom-1.5 -right-2 grid h-6 w-6 place-items-center rounded-md border-2 border-white bg-stone-900 text-white">
                        <Icon name={kind === "ride" ? "car" : "search"} size={13} />
                      </span>
                    ) : (
                      <SafeImg src={c.items?.images?.[0]} alt="" className="absolute -bottom-1.5 -right-2 h-6 w-6 rounded-md border-2 border-white object-cover" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold">{other}</span>
                      <span className={`shrink-0 text-xs ${active ? "text-stone-800" : "text-stone-500"}`}>{when(c.last_message_at)}</span>
                    </span>
                    <span className={`block truncate text-xs ${active ? "text-stone-800" : "text-stone-500"}`}>
                      {iAmSeller ? "Your " : ""}{kind && `${iAmSeller ? kind : kind === "ride" ? "Ride" : "Request"}, `}{about}
                    </span>
                    <span className={`block truncate text-sm ${active ? "text-stone-900" : "text-stone-700"}`}>
                      {m ? `${m.sender_id === meId ? "You: " : ""}${m.body}` : "No messages yet"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
