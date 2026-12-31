/** Line icons, 24px grid. Decorative: the button or link around them carries the label. */
const PATHS = {
  bag: "M5.5 8h13l1 12.5h-15zM8.5 8V7a3.5 3.5 0 0 1 7 0v1",
  search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.8-3.8 3.8-6 7.5-6s6.7 2.2 7.5 6",
  chat: "M4 5h16v11h-9l-4.5 4v-4H4z",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  arrow: "M5 12h14M13 6l6 6-6 6",
  wallet: "M4 7h14.5v3M4 7v11.5h16V10H5.5A1.5 1.5 0 0 1 4 8.5zM16 14.25h.5",
  pin: "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5z",
  star: "m12 4 2.45 5 5.5.8-4 3.85.95 5.45L12 16.5l-4.9 2.6.95-5.45-4-3.85 5.5-.8z",
  calendar: "M4.5 6h15v14h-15zM4.5 10h15M8.5 4v4M15.5 4v4",
  tag: "M4 4h8l8 8-8 8-8-8zM8.25 8.25h.01",
  gift: "M4.5 11h15v9h-15zM3.5 7.5h17V11h-17zM12 7.5V20M12 7.5S10.5 3.5 8 4s-1 3.5 4 3.5zM12 7.5s1.5-4 4-3.5 1 3.5-4 3.5z",
  car: "M4 16.5V12l2-5.5h12l2 5.5v4.5zM4 12h16M7 16.5v2M17 16.5v2",
  filter: "M4 7h10M18 7h2M4 17h2M10 17h10M16 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  back: "M19 12H5M11 18l-6-6 6-6",
  send: "M4.5 12 4 4.5 20.5 12 4 19.5zM4.5 12H12",
  swap: "M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4",
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={PATHS[name]} />
    </svg>
  );
}
