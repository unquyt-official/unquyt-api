"use client";

import { useEffect } from "react";

import { GYM_ACCENT_KEY } from "@/lib/theme";

/** Remembers the gym's brand colour on this device and applies it if the person hasn't picked their own. */
export function GymAccent({ accent }: { accent: string | null }) {
  useEffect(() => {
    try {
      if ((localStorage.getItem(GYM_ACCENT_KEY) ?? null) === accent) return;
      if (accent) localStorage.setItem(GYM_ACCENT_KEY, accent);
      else localStorage.removeItem(GYM_ACCENT_KEY);
    } catch {
      return;
    }
    (
      window as unknown as { __torqApplyTheme?: () => void }
    ).__torqApplyTheme?.();
  }, [accent]);
  return null;
}
