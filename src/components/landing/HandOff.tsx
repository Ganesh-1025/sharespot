import Reveal from "./Reveal";
import styles from "./landing.module.css";

const STEPS = [
  {
    title: "Request",
    text: "Pick your dates and send a request. Nothing is paid in the app.",
    icon: <path d="M8 10h24v18H17l-7 6v-6H8zM14 17h12M14 22h8" />,
  },
  {
    title: "Chat",
    text: "Ask the owner anything first: condition, pickup time, the right lens.",
    icon: <path d="M7 11h18v12H14l-5 4v-4H7zM25 16h8v11h-2v4l-4-4h-8v-4" />,
  },
  {
    title: "Meet",
    text: "Once they approve, you see their number and the pickup spot on the map.",
    icon: <path d="M20 34s-10-9.5-10-17a10 10 0 0 1 20 0c0 7.5-10 17-10 17zM20 13.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z" />,
  },
  {
    title: "Return",
    text: "Bring it back on the agreed day, in the shape you got it.",
    icon: <path d="M30 15a11 11 0 1 0 1.5 9M31 8v7h-7" />,
  },
  {
    title: "Review",
    text: "Rate each other, so the next neighbour knows who they are lending to.",
    icon: <path d="m20 7 3.9 8 8.6 1.2-6.3 6 1.5 8.6L20 26.7l-7.7 4.1 1.5-8.6-6.3-6 8.6-1.2z" />,
  },
];

/** Act 5: how a hand-off works, step by step. */
export default function HandOff() {
  return (
    <section className={styles.steps}>
      <div className={styles.wrap}>
        <Reveal as="h2" className="font-display">
          How a hand-off works.
        </Reveal>
        <ol>
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 80} className={styles.step}>
              <svg viewBox="0 0 40 40" aria-hidden>
                {s.icon}
              </svg>
              <div>
                <span className={styles.stepNo}>{i + 1}</span>
                <h3 className="font-display">{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
