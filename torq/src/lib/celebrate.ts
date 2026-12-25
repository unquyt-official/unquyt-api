"use client";

import confetti from "canvas-confetti";

/** The current theme's primary colour as hex (canvas-confetti needs hex). */
function themeColors(): string[] {
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    const ctx = c.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    return ["--primary", "--chart-2", "--chart-4"].map((v) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = css.getPropertyValue(v).trim() || "#f97316";
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
    });
  } catch {
    return ["#f97316"];
  }
}

const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A short burst of confetti in the theme's colours. */
export function celebrate(big = false) {
  if (reduced()) return;
  const colors = themeColors();
  confetti({
    particleCount: big ? 160 : 70,
    spread: big ? 100 : 70,
    startVelocity: big ? 45 : 35,
    origin: { y: 0.7 },
    colors,
    disableForReducedMotion: true,
  });
  if (big)
    setTimeout(() => {
      confetti({
        particleCount: 80,
        angle: 60,
        spread: 60,
        origin: { x: 0, y: 0.75 },
        colors,
      });
      confetti({
        particleCount: 80,
        angle: 120,
        spread: 60,
        origin: { x: 1, y: 0.75 },
        colors,
      });
    }, 250);
}
