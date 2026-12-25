"use client";

import { useSyncExternalStore } from "react";
import { Check, Monitor, Moon, Palette, Sun } from "lucide-react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  ACCENTS,
  GYM_ACCENT_KEY,
  THEME_STORAGE_KEY,
  type ThemeAccent,
  type ThemeMode,
} from "@/lib/theme";
import { cn } from "@/lib/utils";

const MODES: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

type Theme = { mode: ThemeMode; accent: ThemeAccent };

// ---- Saved theme as an external store (localStorage), shared by all pickers ----
const listeners = new Set<() => void>();
let cached: { raw: string | null; theme: Theme } | null = null;

function readRaw(): string | null {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

function gymAccent(): ThemeAccent {
  try {
    return (localStorage.getItem(GYM_ACCENT_KEY) as ThemeAccent) || "ember";
  } catch {
    return "ember";
  }
}

function getSnapshot(): Theme {
  const raw = readRaw();
  if (cached?.raw === raw) return cached.theme;
  let t: Partial<Theme> = {};
  try {
    t = JSON.parse(raw || "{}");
  } catch {}
  cached = {
    raw,
    theme: { mode: t.mode ?? "system", accent: t.accent ?? gymAccent() },
  };
  return cached.theme;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb); // other tabs
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

/** Save the theme and re-apply it to <html> with a short colour cross-fade. */
function saveTheme(next: Partial<Theme>) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* private mode: applies for this visit only */
  }
  const root = document.documentElement;
  root.classList.add("theme-transition");
  const apply = (window as unknown as { __torqApplyTheme?: () => void })
    .__torqApplyTheme;
  if (apply) apply();
  else root.setAttribute("data-accent", next.accent ?? gymAccent());
  window.setTimeout(() => root.classList.remove("theme-transition"), 300);
  listeners.forEach((l) => l());
}

/** Theme menu: System / Light / Dark plus colour themes. Saved on this device. */
export function ThemePicker({ className }: { className?: string }) {
  // null on the server (no localStorage): nothing shows as selected until hydrated.
  const theme = useSyncExternalStore(subscribe, getSnapshot, () => null);
  // Merge into what was explicitly saved, so changing only the mode keeps following the gym's colour.
  const update = (patch: Partial<Theme>) => {
    let saved: Partial<Theme> = {};
    try {
      saved = JSON.parse(readRaw() || "{}");
    } catch {}
    saveTheme({ ...saved, ...patch });
  };

  return (
    <Popover>
      <PopoverTrigger
        aria-label="Change theme"
        title="Theme"
        className={cn(
          "hover:bg-header-foreground/10 rounded-full p-2 transition-colors",
          className,
        )}
      >
        <Palette className="size-5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <div className="grid gap-4 p-4">
          <div className="grid gap-2">
            <p className="text-sm font-semibold">Appearance</p>
            <div
              className="bg-muted grid grid-cols-3 gap-1 rounded-xl p-1"
              role="radiogroup"
              aria-label="Appearance"
            >
              {MODES.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={theme?.mode === value}
                  onClick={() => update({ mode: value })}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-lg py-2 text-xs font-medium transition-all",
                    theme?.mode === value
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" />
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            <p className="text-sm font-semibold">Colour theme</p>
            <ul
              className="grid gap-1"
              role="radiogroup"
              aria-label="Colour theme"
            >
              {ACCENTS.map((a) => {
                const on = theme?.accent === a.value;
                return (
                  <li key={a.value}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => update({ accent: a.value })}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors",
                        on ? "bg-accent" : "hover:bg-muted",
                      )}
                    >
                      <span
                        className="ring-border size-7 shrink-0 rounded-full ring-1 ring-offset-2 ring-offset-transparent"
                        style={{
                          background: `linear-gradient(135deg, ${a.swatch} 0 55%, color-mix(in oklch, ${a.swatch} 35%, white) 55%)`,
                        }}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">
                          {a.label}
                        </span>
                        <span className="text-muted-foreground block truncate text-xs">
                          {a.mood}
                        </span>
                      </span>
                      {on && <Check className="text-primary size-4" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
