import type { Metadata } from "next";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { requireOwner } from "@/lib/owner";
import { prisma } from "@/lib/prisma";
import { waConfigured, waLink } from "@/lib/whatsapp";
import { ReminderList } from "./reminder-list";

export const metadata: Metadata = { title: "Reminders · Torq" };

const KIND = {
  FEE_DUE: "Fees due",
  EXPIRED: "Expired: grace period",
  DEACTIVATED: "Deactivated",
} as Record<string, string>;
const when = (d: Date) =>
  d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

export default async function RemindersPage() {
  const { owner, gymId } = await requireOwner();
  const [queued, recent] = await Promise.all([
    prisma.whatsAppMessage.findMany({
      where: { gymId, status: { in: ["QUEUED", "FAILED"] } },
      orderBy: { createdAt: "desc" },
      include: { member: { select: { fullName: true } } },
    }),
    prisma.whatsAppMessage.findMany({
      where: { gymId, status: { in: ["SENT", "MANUAL"] } },
      orderBy: { sentAt: "desc" },
      take: 30,
      include: { member: { select: { fullName: true } } },
    }),
  ]);
  const auto = waConfigured();

  return (
    <div className="stagger grid gap-6">
      <PageHeader
        title="WhatsApp reminders"
        description={`Fee reminders go out 3 days before and on the expiry day. After ${owner.gym!.graceDays} grace days, unpaid members are deactivated and told on WhatsApp.`}
      />
      <Card
        className={auto ? "border-primary/40 bg-primary/5" : "bg-accent/40"}
      >
        <CardContent className="text-sm">
          {auto ? (
            <p>
              <b>Automatic sending is on.</b> Messages go out by themselves; any
              that fail show below to send by hand.
            </p>
          ) : (
            <p>
              <b>One-tap mode.</b> Tap <i>Send on WhatsApp</i> to open WhatsApp
              with the message ready. To send automatically, add your WhatsApp
              Business API details (WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID,
              WHATSAPP_TEMPLATE) to the server settings.
            </p>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            To send {queued.length > 0 && <Badge>{queued.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ReminderList
            items={queued.map((m) => ({
              id: m.id,
              name: m.member.fullName,
              kindLabel: `${KIND[m.kind] ?? m.kind}${m.status === "FAILED" ? " (auto-send failed)" : ""}`,
              body: m.body,
              link: waLink(m.phone, m.body),
              when: when(m.createdAt),
            }))}
          />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Recently sent</CardTitle>
          <CardDescription>Last 30 messages.</CardDescription>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p className="text-muted-foreground text-sm">None yet.</p>
          ) : (
            <ul className="divide-y text-sm">
              {recent.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-wrap justify-between gap-2 py-2"
                >
                  <span>
                    {m.member.fullName} ·{" "}
                    <span className="text-muted-foreground">
                      {KIND[m.kind] ?? m.kind}
                    </span>
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {m.status === "SENT" ? "auto" : "by you"} ·{" "}
                    {m.sentAt ? when(m.sentAt) : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
