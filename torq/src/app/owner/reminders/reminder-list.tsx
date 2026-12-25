"use client";

import { useOptimistic, useTransition } from "react";
import { Check, MessageCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { markSent, runCheckNow } from "./actions";

type Msg = {
  id: string;
  name: string;
  kindLabel: string;
  body: string;
  link: string;
  when: string;
};

export function ReminderList({ items }: { items: Msg[] }) {
  const [, start] = useTransition();
  const [list, remove] = useOptimistic(items, (l, id: string) =>
    l.filter((m) => m.id !== id),
  );
  return (
    <div className="grid gap-3">
      <Button
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={() =>
          start(async () => {
            const r = await runCheckNow();
            toast.success(
              `Checked ${r.checked} members: ${r.reminders} reminder(s), ${r.deactivated} deactivated.`,
            );
          })
        }
      >
        <RefreshCw /> Run check now
      </Button>
      {list.length === 0 ? (
        <p className="text-muted-foreground py-6 text-center text-sm">
          Nothing to send. Everyone is up to date! 🎉
        </p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {list.map((m) => (
            <li key={m.id} className="grid gap-2 p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">
                  {m.name}{" "}
                  <span className="text-primary text-xs font-semibold">
                    · {m.kindLabel}
                  </span>
                </p>
                <p className="text-muted-foreground text-xs">{m.when}</p>
              </div>
              <p className="text-muted-foreground text-sm">{m.body}</p>
              <div className="flex gap-2">
                <a
                  href={m.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ size: "sm" })}
                  onClick={() =>
                    start(async () => {
                      remove(m.id);
                      await markSent(m.id);
                    })
                  }
                >
                  <MessageCircle /> Send on WhatsApp
                </a>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    start(async () => {
                      remove(m.id);
                      await markSent(m.id);
                    })
                  }
                >
                  <Check /> Mark sent
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
