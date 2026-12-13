import Link from "next/link";
import Reveal from "./Reveal";
import styles from "./landing.module.css";

const PILLARS = [
  {
    href: "/rent",
    title: "Rent",
    text: "By the day: gadgets, tools, party kits, even a farmhouse or a plot of land.",
    icon: <path d="M8 12h24v18H8zM14 12V9a6 6 0 0 1 12 0v3M14 20h12" />,
  },
  {
    href: "/buy",
    title: "Buy",
    text: "Second-hand things from people nearby. Make an offer, meet, pay in person.",
    icon: <path d="M10 13h20l-2 17H12zM15 13a5 5 0 0 1 10 0M15 21h10" />,
  },
  {
    href: "/rent",
    title: "Donate",
    text: "Give books, bags and furniture to verified NGOs in your city.",
    icon: <path d="M20 31s-11-7-11-15a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 8-11 15-11 15z" />,
  },
  {
    href: "/wanted",
    title: "Wanted",
    text: "Can't find it? Post what you need and let neighbours make offers.",
    icon: <path d="M17 26a9 9 0 1 1 6.4-2.6L31 31M17 13v8M17 24v.5" />,
  },
  {
    href: "/rides",
    title: "Rides",
    text: "Going between cities? Offer the empty seats or find someone driving your way.",
    icon: <path d="M8 24l3-9h18l3 9v5H8zM8 24h24M13 29v2M27 29v2M13 20h.5M26.5 20h.5" />,
  },
];

/** Act 4: ShareSpot is more than renting. Five ways to share, each linking to its page. */
export default function Pillars() {
  return (
    <section className={styles.pillars}>
      <div className={styles.wrap}>
        <Reveal as="h2" className="font-display">
          One neighbourhood, five ways to share.
        </Reveal>
        <ul>
          {PILLARS.map((p, i) => (
            <Reveal as="li" key={p.title} delay={i * 70}>
              <Link href={p.href} className={styles.pillar}>
                <svg viewBox="0 0 40 40" aria-hidden>
                  {p.icon}
                </svg>
                <h3 className="font-display">{p.title}</h3>
                <p>{p.text}</p>
                <span className={styles.pillarGo} aria-hidden>
                  →
                </span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
