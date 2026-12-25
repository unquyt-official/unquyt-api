export type ThemeMode = "system" | "light" | "dark";
export type ThemeAccent =
  "ember" | "ocean" | "forest" | "violet" | "rose" | "mono";

export const THEME_STORAGE_KEY = "torq-theme";
/** The gym's brand colour, saved by the portal; used when the person hasn't picked their own. */
export const GYM_ACCENT_KEY = "torq-gym-accent";

export const ACCENTS: {
  value: ThemeAccent;
  label: string;
  swatch: string;
  mood: string;
}[] = [
  {
    value: "ember",
    label: "Ember",
    swatch: "oklch(0.62 0.19 45)",
    mood: "Fiery orange: pure energy",
  },
  {
    value: "ocean",
    label: "Ocean",
    swatch: "oklch(0.58 0.15 245)",
    mood: "Deep blue: calm focus",
  },
  {
    value: "forest",
    label: "Forest",
    swatch: "oklch(0.58 0.13 155)",
    mood: "Fresh green: healthy habits",
  },
  {
    value: "violet",
    label: "Violet",
    swatch: "oklch(0.56 0.17 292)",
    mood: "Electric violet: bold",
  },
  {
    value: "rose",
    label: "Rose",
    swatch: "oklch(0.6 0.18 12)",
    mood: "Crimson rose: passion",
  },
  {
    value: "mono",
    label: "Mono",
    swatch: "oklch(0.25 0 0)",
    mood: "Pure black & white",
  },
];

/**
 * Runs in <head> before first paint: applies the saved theme so there's no
 * flash, and keeps "System" mode in sync with the OS setting.
 */
export const THEME_SCRIPT = `(function(){try{
var d=document.documentElement,K=${JSON.stringify(THEME_STORAGE_KEY)};
function read(){try{return JSON.parse(localStorage.getItem(K)||"{}")}catch(e){return {}}}
var q=window.matchMedia("(prefers-color-scheme: dark)");
function apply(){var t=read(),m=t.mode||"system";var g;try{g=localStorage.getItem(${JSON.stringify(GYM_ACCENT_KEY)})}catch(e){}d.dataset.accent=t.accent||g||"ember";
var dark=m==="dark"||(m==="system"&&q.matches);d.classList.toggle("dark",dark);d.style.colorScheme=dark?"dark":"light";}
apply();q.addEventListener("change",apply);window.__torqApplyTheme=apply;
}catch(e){}})();`;
