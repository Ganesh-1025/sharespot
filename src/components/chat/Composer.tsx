"use client";

import { useRef, useState } from "react";
import Icon from "@/components/ui/Icon";

/**
 * Message box that grows with the text. Enter sends, Shift+Enter starts a new line.
 * onSend returns an error message, or null when the message went out. The text stays put if it did not.
 */
export default function Composer({ onSend, quick = [] }: { onSend: (body: string) => Promise<string | null>; quick?: string[] }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);

  const fit = () => {
    const el = input.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  const send = async (raw: string, typed: boolean) => {
    const body = raw.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    const problem = await onSend(body);
    setSending(false);
    if (problem) return setError(problem);
    if (typed) {
      setText("");
      requestAnimationFrame(fit);
      input.current?.focus();
    }
  };

  return (
    <div className="border-t border-stone-200 bg-white px-3 pb-3 pt-3 sm:px-4">
      {quick.length > 0 && (
        <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
          {quick.map((q) => (
            <button key={q} type="button" onClick={() => send(q, false)} disabled={sending} className="chip bg-stone-50 px-3 py-1.5 disabled:opacity-50">
              {q}
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text, true);
        }}
        className="flex items-end gap-2"
      >
        <textarea
          ref={input}
          rows={1}
          aria-label="Message"
          placeholder="Type a message"
          value={text}
          maxLength={2000}
          onChange={(e) => {
            setText(e.target.value);
            fit();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send(text, true);
            }
          }}
          className="input min-h-11 resize-none rounded-[22px] bg-stone-50 px-4 py-2.5 text-[15px] leading-6"
        />
        <button aria-label="Send" disabled={sending || !text.trim()} className="btn h-11 w-11 shrink-0 rounded-full p-0">
          <Icon name="send" />
        </button>
      </form>
      {error && <p role="alert" className="pt-2 text-sm text-rose-600">Message not sent. {error}</p>}
    </div>
  );
}
