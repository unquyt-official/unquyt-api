import { ImageResponse } from "next/og";

/** Torq app icon: orange square with a bold "T." kept inside the maskable safe zone. */
export function appIcon(size: number) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f2672a",
        color: "#ffffff",
        fontSize: size * 0.5,
        fontWeight: 800,
        fontStyle: "italic",
        letterSpacing: -size * 0.02,
      }}
    >
      T<span style={{ color: "#0f0f10" }}>.</span>
    </div>,
    { width: size, height: size },
  );
}
