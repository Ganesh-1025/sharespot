import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/layout/AuthProvider";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import { SavedProvider } from "@/components/items/Saved";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ShareSpot · Rent, buy and share nearby",
  description: "Rent, buy, donate and share rides with people near you. Books, electronics, tools, furniture and more.",
};

const FOOTER: { title: string; links: [string, string][] }[] = [
  { title: "Browse", links: [["/rent", "Rent"], ["/buy", "Buy"], ["/wanted", "Wanted"], ["/rides", "Rides"]] },
  { title: "Your account", links: [["/items/new", "List an item"], ["/dashboard", "Dashboard"], ["/chats", "Chats"], ["/profile", "Profile"]] },
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      {/* suppressHydrationWarning: browser extensions (e.g. Grammarly) add attributes to <body> */}
      <body
        className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}
        suppressHydrationWarning
      >
        <AuthProvider>
          <SavedProvider>
            <p className="bg-stone-900 px-4 py-2 text-center text-xs text-white">
              Listing is free. You pay in person, never in the app.
            </p>
            <Navbar />
            <PageShell
              footer={
                <footer className="bg-stone-900 text-white">
                  <div className="grid gap-8 px-[var(--gutter)] pb-8 pt-12 sm:grid-cols-[1.4fr_1fr]">
                    <div>
                      <p className="text-2xl font-bold tracking-tight">
                        ShareSpot<span className="text-clay">.</span>
                      </p>
                      <p className="mt-2 max-w-sm text-sm leading-relaxed text-stone-300">
                        Borrow more, buy less. Rent, buy, donate and share rides with people near you.
                      </p>
                    </div>
                    <nav aria-label="Footer" className="grid grid-cols-2 gap-x-16 text-sm text-stone-300 sm:justify-self-end">
                      {FOOTER.map((g) => (
                        <div key={g.title}>
                          <h2 className="font-semibold tracking-normal text-white">{g.title}</h2>
                          <ul className="mt-3 space-y-2.5">
                            {g.links.map(([href, label]) => (
                              <li key={href}><Link href={href} className="hover:text-white">{label}</Link></li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </nav>
                  </div>
                  <div className="mx-[var(--gutter)] border-t border-white/15 py-5 text-xs text-stone-300">
                    Meet in a public place, check the item, then hand over.
                  </div>
                </footer>
              }
            >
              {children}
            </PageShell>
          </SavedProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
