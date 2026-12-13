import type { WantedPost } from "@/lib/types";

export default function WantedBadge({ status }: { status: WantedPost["status"] }) {
  const style =
    status === "open" ? "bg-brand-100 text-brand-800" : status === "fulfilled" ? "bg-brand-100 text-brand-800" : "bg-stone-100 text-stone-500";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${style}`}>{status}</span>;
}
