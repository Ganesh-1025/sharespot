// Recently viewed item ids, kept on this device only (localStorage).
const KEY = "sharespot:recent";
const MAX = 8;

export function getRecent(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(ids) ? ids.filter((x) => typeof x === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function pushRecent(id: string) {
  if (typeof window === "undefined") return;
  try {
    const ids = [id, ...getRecent().filter((x) => x !== id)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Storage full or disabled: recently viewed is a nicety, so ignore.
  }
}

export function clearRecent() {
  if (typeof window !== "undefined") localStorage.removeItem(KEY);
}
