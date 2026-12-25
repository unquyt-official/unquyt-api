import { cn } from "@/lib/utils";

export const gymLogoUrl = (gym: { id: string; logoUpdatedAt: Date | null }) =>
  gym.logoUpdatedAt
    ? `/api/gym-logo/${gym.id}?v=${gym.logoUpdatedAt.getTime()}`
    : null;

/** The gym's uploaded logo, or nothing. */
export function GymLogo({
  gym,
  className,
}: {
  gym: { id: string; name: string; logoUpdatedAt: Date | null };
  className?: string;
}) {
  const src = gymLogoUrl(gym);
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny, pre-shrunk, immutable URL
    <img
      src={src}
      alt={`${gym.name} logo`}
      className={cn("object-contain", className)}
    />
  );
}
