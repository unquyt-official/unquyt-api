"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlarmClock,
  Bell,
  BellOff,
  CalendarX,
  CheckCheck,
  Dumbbell,
  Medal,
  Salad,
  Flame,
  Hand,
  MessageSquareQuote,
  PartyPopper,
  Target,
  Trophy,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { markAllRead, markRead } from "./actions";

export type NotificationItem = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  createdAt: string;
  read: boolean;
};

const ICONS: Record<string, LucideIcon> = {
  welcome: Hand,
  coach_note: MessageSquareQuote,
  goals_updated: Target,
  new_client: UserPlus,
  streak: Flame,
  all_goals: Trophy,
  client_win: PartyPopper,
  renewal_due: AlarmClock,
  membership_expired: CalendarX,
  renewals_digest: AlarmClock,
  quiet_clients: Users,
  workout_plan: Dumbbell,
  meal_plan: Salad,
  pr: Medal,
  client_pr: Medal,
};

function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

export function NotificationPanel({
  items,
  unread,
}: {
  items: NotificationItem[];
  unread: number;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [state, apply] = useOptimistic(
    { items, unread },
    (s, action: { type: "read"; id: string } | { type: "all" }) =>
      action.type === "all"
        ? { unread: 0, items: s.items.map((n) => ({ ...n, read: true })) }
        : {
            unread: Math.max(
              0,
              s.unread -
                (s.items.find((n) => n.id === action.id && !n.read) ? 1 : 0),
            ),
            items: s.items.map((n) =>
              n.id === action.id ? { ...n, read: true } : n,
            ),
          },
  );

  const open = (n: NotificationItem) =>
    start(async () => {
      if (!n.read) apply({ type: "read", id: n.id });
      if (n.href) router.push(n.href);
      if (!n.read) await markRead(n.id);
    });

  const fresh = state.items.filter((n) => !n.read);
  // Controlled tab: start on "New" when there's something unread; afterwards
  // the user's choice sticks (marking items read doesn't flip the tab).
  const [tab, setTab] = useState<string>(() =>
    items.some((n) => !n.read) ? "new" : "all",
  );

  return (
    <Popover>
      <PopoverTrigger
        aria-label={
          state.unread ? `Notifications, ${state.unread} new` : "Notifications"
        }
        title="Notifications"
        className="hover:bg-header-foreground/10 relative rounded-full p-2 transition-colors"
      >
        <Bell
          className={cn(
            "size-5",
            state.unread > 0 && "animate-[wiggle_1.2s_ease-in-out_2]",
          )}
        />
        {state.unread > 0 && (
          <span className="bg-primary text-primary-foreground ring-header absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold ring-2">
            {state.unread > 9 ? "9+" : state.unread}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] p-0">
        <Tabs value={tab} onValueChange={(v) => setTab(String(v))}>
          <div className="flex items-center justify-between gap-2 border-b px-4 pt-3 pb-2">
            <p className="font-heading text-lg font-bold">Notifications</p>
            <button
              type="button"
              disabled={state.unread === 0}
              onClick={() =>
                start(async () => {
                  apply({ type: "all" });
                  await markAllRead();
                })
              }
              className="text-primary flex items-center gap-1 text-xs font-medium hover:underline disabled:pointer-events-none disabled:opacity-40"
            >
              <CheckCheck className="size-3.5" /> Mark all as read
            </button>
          </div>
          <div className="px-4 pt-2">
            <TabsList className="w-full">
              <TabsTrigger value="new" className="flex-1">
                New
                {state.unread > 0 && (
                  <span className="bg-primary text-primary-foreground ml-1.5 rounded-full px-1.5 text-[10px] font-bold">
                    {state.unread}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="all" className="flex-1">
                All
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="new">
            <List
              items={fresh}
              onOpen={open}
              empty="You're all caught up! 🎉"
            />
          </TabsContent>
          <TabsContent value="all">
            <List
              items={state.items}
              onOpen={open}
              empty="No notifications yet."
            />
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}

function List({
  items,
  onOpen,
  empty,
}: {
  items: NotificationItem[];
  onOpen: (n: NotificationItem) => void;
  empty: string;
}) {
  if (!items.length)
    return (
      <div className="text-muted-foreground flex flex-col items-center gap-2 px-4 py-10 text-sm">
        <BellOff className="size-6 opacity-50" />
        {empty}
      </div>
    );
  return (
    <ul className="max-h-[60vh] overflow-y-auto p-2">
      {items.map((n) => {
        const Icon = ICONS[n.kind] ?? Bell;
        return (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => onOpen(n)}
              className={cn(
                "hover:bg-muted flex w-full gap-3 rounded-xl p-3 text-left transition-colors",
                !n.read && "bg-primary/[0.06]",
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full",
                  n.read
                    ? "bg-muted text-muted-foreground"
                    : "bg-primary text-primary-foreground",
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block text-sm leading-snug",
                    !n.read && "font-semibold",
                  )}
                >
                  {n.title}
                </span>
                {n.body && (
                  <span className="text-muted-foreground mt-0.5 line-clamp-2 block text-xs">
                    {n.body}
                  </span>
                )}
                <span
                  className="text-muted-foreground mt-1 block text-[11px]"
                  suppressHydrationWarning
                >
                  {timeAgo(n.createdAt)}
                </span>
              </span>
              {!n.read && (
                <span
                  className="bg-primary mt-1.5 size-2 shrink-0 rounded-full"
                  aria-label="unread"
                />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
