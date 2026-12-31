"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { supabase } from "@/lib/supabase";
import Icon from "@/components/ui/Icon";

const MAIN = [
  { href: "/", label: "Home" },
  { href: "/rent", label: "Rent" },
  { href: "/buy", label: "Buy" },
  { href: "/wanted", label: "Wanted" },
  { href: "/rides", label: "Rides" },
];

export default function Navbar() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false); // phone menu
  const [account, setAccount] = useState(false); // desktop account menu
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!account) return;
    const away = (e: MouseEvent) => {
      if (!accountRef.current?.contains(e.target as Node)) setAccount(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAccount(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [account]);

  const closeAll = () => {
    setOpen(false);
    setAccount(false);
  };
  // Searches the market you are on: /buy while buying, /rent everywhere else.
  const market = pathname.startsWith("/buy") ? "buy" : "rent";
  const search = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
    router.push(q ? `/${market}?q=${encodeURIComponent(q)}` : `/${market}`);
  };
  const logout = async () => {
    closeAll();
    await supabase.auth.signOut();
    router.push("/");
  };

  const iconBtn = "grid h-10 w-10 place-items-center rounded-full text-stone-800 transition-colors duration-150 hover:bg-stone-900/5";
  const menuItem = "block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-stone-700 hover:bg-stone-100";

  return (
    <header className="sticky top-0 z-[1000] border-b border-stone-200 bg-page">
      <nav aria-label="Main" className="flex h-16 items-center justify-between gap-4 px-[var(--gutter)]">
        <Link href="/" onClick={closeAll} className="flex items-center gap-2 text-xl font-bold tracking-tight text-stone-900 md:flex-1">
          <Icon name="bag" size={26} />
          <span>ShareSpot<span className="text-clay">.</span></span>
        </Link>

        <div className="hidden h-full items-stretch gap-7 md:flex">
          {MAIN.map(({ href, label }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center border-b-4 pt-1 text-sm font-medium transition-colors duration-150 ${
                  active ? "border-clay text-stone-900" : "border-transparent text-stone-600 hover:text-stone-900"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </div>

        <div className="flex items-center gap-1 md:flex-1 md:justify-end">
          <form role="search" onSubmit={search} className="relative mr-2 hidden w-full max-w-64 xl:block">
            <Icon name="search" size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
            <input name="q" type="search" aria-label={`Search things to ${market}`} placeholder={`Search things to ${market}`} className="input rounded-full pl-10" />
          </form>
          <Link
            href="/rent#search"
            aria-label="Search listings"
            className={`${iconBtn} xl:hidden`}
            onClick={() => {
              closeAll();
              document.getElementById("search")?.focus();
            }}
          >
            <Icon name="search" />
          </Link>
          {user && (
            <Link href="/chats" aria-label="Chats" onClick={closeAll} className={iconBtn}>
              <Icon name="chat" />
            </Link>
          )}
          {!loading && user && (
            <div ref={accountRef} className="relative hidden md:block">
              <button type="button" aria-label="Account" aria-expanded={account} onClick={() => setAccount((v) => !v)} className={iconBtn}>
                <Icon name="user" />
              </button>
              {account && (
                <div className="absolute right-0 top-12 w-48 rounded-xl bg-white p-1.5" style={{ boxShadow: "var(--e3)" }}>
                  <Link href="/dashboard" onClick={closeAll} className={menuItem}>Dashboard</Link>
                  <Link href="/profile" onClick={closeAll} className={menuItem}>Profile</Link>
                  <button type="button" onClick={logout} className={menuItem}>Log out</button>
                </div>
              )}
            </div>
          )}
          {!loading &&
            (user ? (
              <Link href="/items/new" className="btn ml-2 hidden rounded-full md:inline-flex">List an item</Link>
            ) : (
              <Link href="/login" className="btn ml-1 hidden rounded-full md:inline-flex">Log in / Sign up</Link>
            ))}
          <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`${iconBtn} md:hidden`}>
            <Icon name={open ? "close" : "menu"} size={22} />
          </button>
        </div>
      </nav>

      {open && (
        <div className="absolute inset-x-0 top-full border-b border-stone-900/10 bg-white p-3 shadow-lg md:hidden">
          {MAIN.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onClick={closeAll}
              aria-current={pathname === href ? "page" : undefined}
              className={`${menuItem} ${pathname === href ? "bg-stone-100 text-stone-900" : ""}`}
            >
              {label}
            </Link>
          ))}
          {!loading &&
            (user ? (
              <div className="mt-2 border-t border-stone-200 pt-2">
                <Link href="/dashboard" onClick={closeAll} className={menuItem}>Dashboard</Link>
                <Link href="/profile" onClick={closeAll} className={menuItem}>Profile</Link>
                <button type="button" onClick={logout} className={menuItem}>Log out</button>
                <Link href="/items/new" onClick={closeAll} className="btn mt-2 w-full">List an item</Link>
              </div>
            ) : (
              <Link href="/login" onClick={closeAll} className="btn mt-2 w-full">Log in / Sign up</Link>
            ))}
        </div>
      )}
    </header>
  );
}
