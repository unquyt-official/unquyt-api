import { getCurrentProfile } from "@/lib/auth";
import { getNotifications, runDailyChecks } from "@/lib/notifications";
import { NotificationPanel } from "./panel";

/** Server part of the bell: runs today's checks (once a day) and loads the list. */
export async function NotificationBell() {
  const me = await getCurrentProfile();
  if (!me) return null;
  await runDailyChecks(me);
  const { items, unread } = await getNotifications(me.id);
  return (
    <NotificationPanel
      unread={unread}
      items={items.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
        read: n.readAt !== null,
        readAt: undefined,
      }))}
    />
  );
}
