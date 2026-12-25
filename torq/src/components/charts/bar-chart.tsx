/**
 * Simple vertical bar chart (server-rendered SVG, no JS). The last bar is
 * highlighted as "now"; every bar has a native tooltip.
 */
export function BarChart({
  data,
  format = (n) => n.toLocaleString("en-IN"),
  height = 160,
  label,
}: {
  data: { label: string; value: number; title?: string }[];
  format?: (n: number) => string;
  height?: number;
  label: string;
}) {
  const W = 600;
  const H = height;
  const pad = { t: 20, b: 22 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const slot = W / data.length;
  const bw = Math.min(56, slot * 0.62);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="text-primary h-auto w-full"
      role="img"
      aria-label={label}
    >
      {data.map((d, i) => {
        const h = (d.value / max) * (H - pad.t - pad.b);
        const x = i * slot + (slot - bw) / 2;
        const y = H - pad.b - h;
        const now = i === data.length - 1;
        return (
          <g key={i}>
            <title>{`${d.title ?? d.label}: ${format(d.value)}`}</title>
            <rect
              x={x}
              y={d.value ? y : H - pad.b - 2}
              width={bw}
              height={d.value ? Math.max(h, 2) : 2}
              rx={4}
              fill="currentColor"
              opacity={now ? 1 : d.value ? 0.45 : 0.15}
            />
            {(now || data.length <= 8) && d.value > 0 && (
              <text
                x={x + bw / 2}
                y={y - 5}
                textAnchor="middle"
                className="fill-foreground text-[11px] font-medium"
              >
                {format(d.value)}
              </text>
            )}
            <text
              x={x + bw / 2}
              y={H - 6}
              textAnchor="middle"
              className="fill-muted-foreground text-[11px]"
            >
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
