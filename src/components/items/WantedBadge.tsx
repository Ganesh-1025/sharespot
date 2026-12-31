import type { WantedPost } from "@/lib/types";
import { todayISO } from "@/lib/utils";

export default function WantedBadge({ status, endDate }: { status: WantedPost["status"]; endDate: string | null }) {
  const expired = status === "open" && !!endDate && endDate < todayISO();
  const style =
    expired ? "bg-stone-100 text-stone-500" : status === "open" ? "bg-ok-soft text-ok" : status === "fulfilled" ? "bg-ok-soft text-ok" : "bg-stone-100 text-stone-500";
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${style}`}>{expired ? "expired" : status}</span>;
}
