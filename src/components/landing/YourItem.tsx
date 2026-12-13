"use client";

import Link from "next/link";
import { useAuth } from "@/components/layout/AuthProvider";
import Reveal from "./Reveal";
import styles from "./landing.module.css";

/** Act 6, the close: a blank listing card. The price tag ties itself to it. */
export default function YourItem() {
  const { user } = useAuth();
  const listHref = user ? "/items/new" : "/login?mode=signup";

  return (
    <section className={styles.close} aria-labelledby="close-title">
      <div className={styles.closeInner}>
        <div>
          <Reveal as="h2" className="font-display">
            <span id="close-title">What is sitting still at your place?</span>
          </Reveal>
          <Reveal as="p" delay={80}>
            List it in a minute. You set the price, the deposit and who you hand it to.
          </Reveal>
          <Reveal className={styles.closeCtas} delay={160}>
            <Link href={listHref} className="btn px-6 py-3 text-base">
              List an item
            </Link>
            <Link href="/rent" className="btn-ghost px-6 py-3 text-base">
              Browse items
            </Link>
          </Reveal>
        </div>

        <div className={styles.yours} data-hook="yours" data-name="Your item" data-place="Your neighbourhood">
          <div className={styles.nail} data-nail aria-hidden />
          <div className={styles.yoursCard}>
            <h3 className="font-display">Your item</h3>
            {["Name", "Neighbourhood", "Price a day", "Deposit"].map((f) => (
              <div key={f} className={styles.blank}>
                <span>{f}</span>
                {f === "Price a day" || f === "Deposit" ? "₹" : ""}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
