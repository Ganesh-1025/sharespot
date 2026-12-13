import type { Metadata } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/layout/AuthProvider";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import { SavedProvider } from "@/components/items/Saved";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: "ShareSpot · Rent, buy and share nearby",
  description: "Rent, buy, donate and share rides with people near you. Books, electronics, tools, furniture and more.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      {/* suppressHydrationWarning: browser extensions (e.g. Grammarly) add attributes to <body> */}
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} font-sans antialiased`}
        suppressHydrationWarning
      >
        <AuthProvider>
          <SavedProvider>
            <Navbar />
            <PageShell
              footer={
                <footer className="mt-16 bg-brand-950 text-brand-200">
                  <div className="mx-auto grid max-w-6xl gap-8 px-4 pb-8 pt-12 sm:grid-cols-[1.4fr_1fr]">
                    <div>
                      <p className="text-2xl font-bold tracking-tight text-white">
                        Share<span className="text-accent-400">Spot</span>
                      </p>
                      <p className="mt-2 max-w-sm text-sm leading-relaxed text-brand-200">
                        Borrow more, buy less. Rent, buy, donate and share rides with people near you.
                      </p>
                    </div>
                    <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:justify-self-end">
                      <Link href="/rent" className="hover:text-white">Rent</Link>
                      <Link href="/wanted" className="hover:text-white">Wanted</Link>
                      <Link href="/buy" className="hover:text-white">Buy</Link>
                      <Link href="/rides" className="hover:text-white">Rides</Link>
                    </nav>
                  </div>
                  <div className="mx-auto max-w-6xl border-t border-white/10 px-4 py-5 text-xs text-brand-300">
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
