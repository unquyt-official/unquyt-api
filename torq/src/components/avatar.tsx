import { cn } from "@/lib/utils";

// Monochrome: different strengths of the theme colour, stable per name.
const TONES = [
  "bg-primary/15 text-primary",
  "bg-primary/25 text-foreground",
  "bg-primary text-primary-foreground",
  "bg-secondary text-secondary-foreground",
  "bg-primary/40 text-foreground",
  "bg-accent text-accent-foreground",
];

/** URL of someone's photo (cache-busted by upload time), or null. */
export function photoUrl(
  p?: { id: string; photoUpdatedAt: Date | null } | null,
) {
  return p?.photoUpdatedAt
    ? `/api/photo/${p.id}?v=${p.photoUpdatedAt.getTime()}`
    : null;
}

/** Profile photo if they have one, else initials with a stable shade per name. */
export function Avatar({
  name,
  className,
  photo,
}: {
  name: string;
  className?: string;
  /** Pass the profile ({ id, photoUpdatedAt }) to show their photo. */
  photo?: { id: string; photoUpdatedAt: Date | null } | null;
}) {
  const src = photoUrl(photo);
  if (src)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- tiny, already-resized, auth-gated image
      <img
        src={src}
        alt=""
        aria-hidden
        className={cn("size-10 shrink-0 rounded-full object-cover", className)}
      />
    );
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const hash = [...name].reduce(
    (h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0,
    7,
  );
  return (
    <span
      aria-hidden
      className={cn(
        "font-heading inline-flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold",
        TONES[hash % TONES.length],
        className,
      )}
    >
      {initials || "?"}
    </span>
  );
}
