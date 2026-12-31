/** Studio pictures in public/categories, by category name. Add a line here when a new picture is added there. */
const PICTURES: Record<string, string> = {
  Cameras: "cameras",
  Music: "music",
  Camping: "camping",
  "Home Rent": "home-rent",
  Tools: "tools",
  "Party & Events": "party",
};

/** The studio picture for a category, or its icon on a plain tile when there is no picture yet. Decorative. */
export default function CategoryPicture({ name, icon, className = "" }: { name?: string | null; icon?: string | null; className?: string }) {
  const file = name ? PICTURES[name] : undefined;
  if (!file)
    return (
      <span aria-hidden className={`flex items-center justify-end bg-panel-deep pr-[14%] text-6xl ${className}`}>
        {icon || "📦"}
      </span>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/categories/${file}.webp`} alt="" width={1000} height={750} loading="lazy" className={`object-cover ${className}`} />
  );
}
