import Reveal from "./Reveal";
import styles from "./landing.module.css";

/** Act 2: a quiet beat after the hero. No motion beyond a soft fade. */
export default function QuietLine() {
  const lines = [
    "The drill that came out twice last year.",
    "The tent from one monsoon trip.",
    "The projector waiting for the next match.",
    "Someone a few streets away needs one of them this weekend.",
  ];
  return (
    <section className={styles.quiet}>
      <div className={styles.wrap}>
        <Reveal as="h2" className="font-display">
          Most things at home sit still.
        </Reveal>
        <ul>
          {lines.map((line, i) => (
            <Reveal as="li" key={line} delay={i * 90}>
              {line}
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
