const TONES = ["bg-clay-soft", "bg-panel-deep", "bg-ok-soft"];

/** Initials on a tint picked from the person's id, so one person always looks the same. */
export default function Avatar({ id, name, size = "h-11 w-11 text-sm" }: { id: string; name: string; size?: string }) {
  const tone = TONES[[...id].reduce((n, c) => n + c.charCodeAt(0), 0) % TONES.length];
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-bold text-stone-900 ${tone} ${size}`}>
      {initials || "?"}
    </span>
  );
}
