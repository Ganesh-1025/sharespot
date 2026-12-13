"use client";

import { usePathname } from "next/navigation";

/**
 * The home page (/) is a full-width landing page, so it skips the centred page container.
 * Every page, the home page included, ends with the footer.
 */
export default function PageShell({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
  const isHome = usePathname() === "/";
  return (
    <>
      <main className={isHome ? undefined : "mx-auto max-w-6xl px-4 py-6"}>{children}</main>
      {isHome ? <div className="-mt-16">{footer}</div> : footer}
    </>
  );
}
