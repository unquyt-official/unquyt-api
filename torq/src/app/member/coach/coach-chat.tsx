"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Msg = { role: "user" | "assistant"; content: string };

const STARTERS = [
  "What should I eat after today's workout?",
  "How much protein do I still need today?",
  "I missed two workouts. How do I get back on track?",
  "How do I do a proper squat?",
];

// ponytail: chat lives in component state; persist to DB if members ask for history.
export function CoachChat({ firstName }: { firstName: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  // Braces matter: newer browsers return a Promise from scrollIntoView, and an effect may only return a cleanup.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [msgs]);

  async function send(q: string) {
    q = q.trim();
    if (!q || busy) return;
    const all: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs([...all, { role: "assistant", content: "" }]);
    // Last ~20 turns, starting on a question (the API needs a user turn first).
    const recent = all.filter((m) => m.content).slice(-20);
    const history = recent.slice(recent.findIndex((m) => m.role === "user"));
    setText("");
    setBusy(true);
    const append = (t: string) =>
      setMsgs((m) => [
        ...m.slice(0, -1),
        { role: "assistant", content: m[m.length - 1].content + t },
      ]);
    try {
      const res = await fetch("/api/coach/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      if (!res.ok || !res.body) {
        append((await res.text()) || "Coach couldn't answer. Try again.");
      } else {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          append(dec.decode(value, { stream: true }));
        }
      }
    } catch {
      append("No connection. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div
          className="grid max-h-[60vh] min-h-48 gap-3 overflow-y-auto"
          aria-live="polite"
        >
          {msgs.length === 0 && (
            <div className="grid gap-3 py-4 text-center">
              <Sparkles className="text-primary mx-auto size-8" />
              <p className="font-semibold">
                Hi {firstName}, what&apos;s on your mind?
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => send(s)}
                    className="hover:bg-muted rounded-full border px-3 py-1.5 text-sm"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div
              key={i}
              className={cn(
                "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap",
                m.role === "user"
                  ? "bg-primary text-primary-foreground ml-auto"
                  : "bg-muted",
              )}
            >
              {m.content || (
                <span className="text-muted-foreground animate-pulse">
                  Thinking…
                </span>
              )}
            </div>
          ))}
          <div ref={end} />
        </div>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <Textarea
            rows={1}
            value={text}
            maxLength={2000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(text);
              }
            }}
            placeholder="Ask about training, food or recovery…"
            aria-label="Your question"
            className="min-h-10 resize-none"
          />
          <Button
            type="submit"
            size="icon"
            disabled={busy || !text.trim()}
            aria-label="Send"
          >
            <Send />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
