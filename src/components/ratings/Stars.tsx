"use client";

export default function Stars({
  value,
  onChange,
  size = "text-base",
}: {
  value: number;
  onChange?: (v: number) => void;
  size?: string;
}) {
  return (
    <span className={`inline-flex ${size}`} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={n <= value ? "text-accent-400" : "text-stone-300"}
            aria-label={`${n} star`}
          >
            ★
          </button>
        ) : (
          <span key={n} className={n <= Math.round(value) ? "text-accent-400" : "text-stone-300"}>
            ★
          </span>
        )
      )}
    </span>
  );
}
