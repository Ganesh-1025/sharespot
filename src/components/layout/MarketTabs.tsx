"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Switch between the Rent marketplace (/rent) and the Buy marketplace (/buy). */
export default function MarketTabs() {
  const pathname = usePathname();
  const tabs = [
    { href: "/rent", label: "📅 Rent", hint: "Borrow for a few days" },
    { href: "/buy", label: "🏷️ Buy", hint: "Own it for good" },
  ];
  return (
    <div className="grid grid-cols-2 gap-1 rounded-2xl border border-stone-200/80 bg-white p-1 sm:inline-grid sm:w-auto" style={{ boxShadow: "var(--e1), var(--edge)" }}>
      {tabs.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-xl px-5 py-2 text-center transition-colors duration-150 ${active ? "bg-brand-800 text-white shadow-sm" : "text-stone-700 hover:bg-brand-50"}`}
          >
            <span className="block text-sm font-semibold">{t.label}</span>
            <span className={`block text-xs ${active ? "text-brand-100" : "text-stone-500"}`}>{t.hint}</span>
          </Link>
        );
      })}
    </div>
  );
}
