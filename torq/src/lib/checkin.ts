import "server-only";

import { headers } from "next/headers";

import { todayIST } from "@/lib/membership";
import { prisma } from "@/lib/prisma";

/** Record today's visit. Once per member per day; a second scan just returns the first time. */
export async function recordCheckIn(
  member: { id: string; gymId: string },
  method: "QR" | "DESK",
) {
  const date = todayIST();
  // skipDuplicates: a repeat scan is a no-op (no error), then read the day's row.
  const { count } = await prisma.checkIn.createMany({
    data: { gymId: member.gymId, memberId: member.id, date, method },
    skipDuplicates: true,
  });
  const c = await prisma.checkIn.findUniqueOrThrow({
    where: { memberId_date: { memberId: member.id, date } },
  });
  return { at: c.at, first: count === 1 };
}

// ponytail: one fixed code per gym (printable poster). If members check in from
// home with a photo of it, switch the desk screen to a code that rotates every minute.
/** The URL inside the desk QR code. */
export async function checkinUrl(gym: { id: string; checkinToken: string }) {
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return `${origin}/member/checkin?g=${gym.id}&t=${gym.checkinToken}`;
}

export const timeIST = (d: Date) =>
  d.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  });
