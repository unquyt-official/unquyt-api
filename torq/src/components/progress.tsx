"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Torq's loading feedback, in the gym's accent colour:
 *  - <TorqProgressBar/>: a "torque gauge" bar across the top while a page
 *    loads or any action is waiting for the server.
 *  - <Spinner/>: a spinning weight plate, used inside buttons.
 * Anything can drive the bar with useProgress(active).
 */

// ---------- tiny global store: how many things are loading ----------
let active = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const progress = {
  start() {
    active++;
    emit();
  },
  done() {
    active = Math.max(0, active - 1);
    emit();
  },
  reset() {
    active = 0;
    emit();
  },
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Shows the top bar while `on` is true (e.g. a form's pending state). */
export function useProgress(on: boolean) {
  useEffect(() => {
    if (!on) return;
    progress.start();
    return () => progress.done();
  }, [on]);
}

// ---------- the top bar ----------
export function TorqProgressBar() {
  const busy = useSyncExternalStore(
    subscribe,
    () => active > 0,
    () => false,
  );
  const wrap = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const width = useRef(0);
  const pathname = usePathname();
  const search = useSearchParams();

  // A new page rendered: navigation finished.
  useEffect(() => {
    progress.reset();
  }, [pathname, search]);

  // Start on internal link clicks (the page itself shows skeletons meanwhile).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      const a = (e.target as HTMLElement).closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search)
        return;
      progress.start();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Animate the bar directly on the DOM (no re-renders while it moves).
  useEffect(() => {
    const el = bar.current;
    const box = wrap.current;
    if (!el || !box) return;
    const paint = (w: number) => {
      width.current = w;
      el.style.width = `${w}%`;
    };
    if (busy) {
      box.style.opacity = "1";
      paint(width.current > 0 && width.current < 90 ? width.current : 8);
      // Fast at first, then slower: like a bar loading up with plates.
      const t = setInterval(
        () => paint(width.current + (90 - width.current) * 0.08),
        200,
      );
      return () => clearInterval(t);
    }
    if (width.current === 0) return;
    paint(100);
    const hide = setTimeout(() => {
      box.style.opacity = "0";
      setTimeout(() => paint(0), 300);
    }, 250);
    return () => clearTimeout(hide);
  }, [busy]);

  return (
    <div
      ref={wrap}
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]"
      style={{ opacity: 0, transition: "opacity 300ms ease" }}
    >
      <div
        ref={bar}
        className="torq-bar relative h-full"
        style={{ width: 0, transition: "width 250ms ease-out" }}
      >
        <span className="torq-bar-head" />
      </div>
    </div>
  );
}

// ---------- spinner: a rotating weight plate ----------
export function Spinner({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`torq-spin ${className}`}
      aria-hidden
      fill="none"
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeOpacity="0.25"
        strokeWidth="3"
      />
      <path
        d="M12 3a9 9 0 0 1 9 9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
    </svg>
  );
}

/** Full-area loader for slow sections: the Torq mark lifting, with a message. */
export function TorqLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      role="status"
      className="text-muted-foreground flex flex-col items-center justify-center gap-3 py-16 text-sm"
    >
      <span className="torq-lift bg-primary text-primary-foreground font-heading grid size-12 place-items-center rounded-xl text-xl font-extrabold italic">
        T.
      </span>
      <span>{label}</span>
    </div>
  );
}
