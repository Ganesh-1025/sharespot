"use client";

import { useEffect, useRef } from "react";

type Msg = { id: number; sender_id: string; body: string; created_at: string };

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
};

/** Messages from one sender within this gap read as one block, with a single time under the last. */
const BLOCK_MS = 5 * 60 * 1000;

/** The scrolling part of a chat. Splits messages by day and keeps the newest one in view. */
export default function MessageList({ messages, meId, empty }: { messages: Msg[]; meId: string; empty: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useRef(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // Jump on first load, glide for new messages. Scrolls this box only, never the page.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: seen.current === 0 || still ? "auto" : "smooth" });
    seen.current = messages.length;
  }, [messages.length]);

  // When the box shrinks (phone keyboard, taller message box), stay on the newest message if we were there.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let atEnd = true;
    const track = () => {
      atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    };
    const ro = new ResizeObserver(() => {
      if (atEnd) el.scrollTop = el.scrollHeight;
    });
    el.addEventListener("scroll", track, { passive: true });
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", track);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={box} role="log" aria-label="Messages" className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-page px-4 py-5 sm:px-6">
      {messages.length === 0 && <div className="m-auto max-w-xs text-center text-sm text-stone-700">{empty}</div>}
      {messages.map((m, i) => {
        const prev = messages[i - 1];
        const next = messages[i + 1];
        const mine = m.sender_id === meId;
        const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
        const joins = (a?: Msg, b?: Msg) =>
          !!a && !!b && a.sender_id === b.sender_id && +new Date(b.created_at) - +new Date(a.created_at) < BLOCK_MS;
        const first = newDay || !joins(prev, m);
        const last = !joins(m, next);
        return (
          <div key={m.id}>
            {newDay && (
              <p className="my-4 flex justify-center">
                <span className="rounded-full bg-panel px-3 py-1 text-xs font-medium text-stone-600">{dayLabel(m.created_at)}</span>
              </p>
            )}
            <div className={`flex flex-col ${mine ? "items-end" : "items-start"} ${first ? "mt-3" : "mt-1"}`}>
              <p
                className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[15px] leading-snug sm:max-w-[65%] ${
                  mine ? "bg-stone-900 text-white" : "border border-stone-200 bg-white text-stone-900"
                } ${last ? (mine ? "rounded-br-md" : "rounded-bl-md") : ""}`}
              >
                {m.body}
              </p>
              {last && <time dateTime={m.created_at} className="mt-1 px-1 text-xs text-stone-600">{time(m.created_at)}</time>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
