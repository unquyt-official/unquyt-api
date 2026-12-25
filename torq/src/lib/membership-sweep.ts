import "server-only";

import { formatDate } from "@/lib/labels";
import { addDays, daysLeft, todayIST } from "@/lib/membership";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { queueWhatsApp } from "@/lib/whatsapp";

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Daily fee check for one gym:
 *  - 3 days before expiry and on the expiry day: WhatsApp reminder
 *  - expired but within the gym's grace days: "renew by <date>" reminder
 *  - grace over: deactivate the account, expire the membership, WhatsApp + tell the owner
 * Runs once per gym per day (atomic claim) unless `force`. Everything is
 * idempotent (dedupe keys, state checks), so a forced re-run is safe.
 */
export async function runGymSweep(gymId: string, { force = false } = {}) {
  const today = todayIST();
  if (!force) {
    const claim = await prisma.gym.updateMany({
      where: { id: gymId, OR: [{ sweptOn: null }, { sweptOn: { lt: today } }] },
      data: { sweptOn: today },
    });
    if (!claim.count) return null;
  }
  const gym = await prisma.gym.findUniqueOrThrow({ where: { id: gymId } });
  const members = await prisma.profile.findMany({
    where: {
      gymId,
      role: "MEMBER",
      isActive: true,
      memberships: { some: { status: "ACTIVE" } },
    },
    select: {
      id: true,
      fullName: true,
      phone: true,
      memberships: {
        where: { status: "ACTIVE" },
        orderBy: { endDate: "desc" },
        take: 1,
        include: { plan: { select: { name: true } } },
      },
    },
  });

  const deactivated: string[] = [];
  let reminders = 0;
  for (const m of members) {
    const ms = m.memberships[0];
    const left = daysLeft(ms.endDate, today);
    const first = m.fullName.split(" ")[0];
    const end = formatDate(ms.endDate);
    const wa = (kind: string, key: string, body: string) =>
      m.phone
        ? queueWhatsApp({
            gymId,
            memberId: m.id,
            phone: m.phone,
            kind,
            key: `${key}:${ymd(ms.endDate)}`,
            body,
          }).then(() => reminders++)
        : null;

    if (left === 3)
      await wa(
        "FEE_DUE",
        "due3",
        `Hi ${first}! Your ${ms.plan.name} membership at ${gym.name} ends on ${end}. Renew now to keep training without a break 💪`,
      );
    else if (left === 0)
      await wa(
        "FEE_DUE",
        "due0",
        `Hi ${first}, your ${ms.plan.name} membership at ${gym.name} ends today. Renew at the front desk to continue 💪`,
      );
    else if (left < 0 && -left <= gym.graceDays) {
      const deadline = formatDate(addDays(ms.endDate, gym.graceDays));
      await wa(
        "EXPIRED",
        "expired",
        `Hi ${first}, your membership at ${gym.name} expired on ${end}. Please renew by ${deadline}, or your access will be paused.`,
      );
    } else if (left < 0) {
      await prisma.$transaction([
        prisma.profile.update({
          where: { id: m.id },
          data: { isActive: false },
        }),
        prisma.membership.update({
          where: { id: ms.id },
          data: { status: "EXPIRED" },
        }),
      ]);
      deactivated.push(m.fullName);
      await wa(
        "DEACTIVATED",
        "deact",
        `Hi ${first}, your access at ${gym.name} has been paused because your membership (ended ${end}) wasn't renewed. Renew at the front desk and we'll reactivate you right away. We miss you! 🙏`,
      );
    }
  }

  if (deactivated.length) {
    const owners = await prisma.profile.findMany({
      where: { gymId, role: "OWNER" },
      select: { id: true },
    });
    await notify(
      ...owners.map((o) => ({
        recipientId: o.id,
        gymId,
        kind: "deactivated" as const,
        key: `deactivated:${ymd(today)}`,
        title: `${deactivated.length} member${deactivated.length === 1 ? "" : "s"} deactivated for non-renewal`,
        body: `${deactivated.slice(0, 4).join(", ")}${deactivated.length > 4 ? ` +${deactivated.length - 4} more` : ""}. Renew, then reactivate them.`,
        href: "/owner/members?status=inactive",
      })),
    );
  }
  return {
    checked: members.length,
    reminders,
    deactivated: deactivated.length,
  };
}
