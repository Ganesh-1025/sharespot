"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "./AuthProvider";
import { supabase } from "@/lib/supabase";

export default function Navbar() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const logout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const link = (href: string, label: string) => (
    <Link
      href={href}
      onClick={() => setOpen(false)}
      aria-current={pathname === href ? "page" : undefined}
      className={`relative rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 hover:bg-brand-50 hover:text-brand-900 ${
        pathname === href ? "text-brand-900" : "text-stone-600"
      }`}
    >
      {label}
      {pathname === href && (
        <span className="absolute inset-x-3 -bottom-px hidden h-0.5 rounded-full bg-accent-400 md:block" />
      )}
    </Link>
  );

  return (
    <header className="sticky top-0 z-[1000] border-b border-stone-900/10 bg-base/85 backdrop-blur-md">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <span className="relative grid h-8 w-8 place-items-center rounded-[10px] bg-brand-800 text-white" style={{ boxShadow: "var(--e1), inset 0 1px 0 rgb(255 255 255 / 0.15)" }}>
            S<span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent-400" />
          </span>
          <span className="text-brand-900">Share<span className="text-brand-500">Spot</span></span>
        </Link>

        <button
          className="rounded-lg p-2 text-brand-900 hover:bg-brand-50 md:hidden"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <div
          className={`${
            open ? "flex" : "hidden"
          } absolute left-0 right-0 top-full flex-col gap-1 border-b border-stone-900/10 bg-base p-3 shadow-lg md:static md:flex md:flex-row md:items-center md:border-0 md:bg-transparent md:p-0`}
        >
          {link("/rent", "Rent")}
          {link("/buy", "Buy")}
          {link("/wanted", "Wanted")}
          {link("/rides", "Rides")}
          {user && link("/items/new", "List an item")}
          {user && link("/chats", "Chats")}
          {user && link("/dashboard", "Dashboard")}
          {user && link("/profile", "Profile")}
          {!loading &&
            (user ? (
              <button
                onClick={logout}
                className="rounded-lg px-3 py-2 text-left text-sm font-medium text-stone-600 transition-colors duration-150 hover:bg-brand-50 hover:text-brand-900"
              >
                Log out
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="btn md:ml-2"
              >
                Log in / Sign up
              </Link>
            ))}
        </div>
      </nav>
    </header>
  );
}
