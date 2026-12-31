"use client";

import { usePathname } from "next/navigation";
import Finder from "@/components/finder/Finder";

/** Every page fills the window, kept off the edges only by the gutter. Chats use the whole height, so they have no footer or finder button. */
export default function PageShell({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/chats")) return <main>{children}</main>;
  const isHome = pathname === "/";
  return (
    <>
      <main className={`px-[var(--gutter)] ${isHome ? "" : "pb-16 pt-6"}`}>{children}</main>
      {footer}
      <Finder />
    </>
  );
}
