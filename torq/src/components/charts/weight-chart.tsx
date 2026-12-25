/**
 * Simple line chart of weight over time (server-rendered SVG, no JS).
 * Points are spaced by date so gaps between weigh-ins show honestly.
 */
export function WeightChart({
  points,
  height = 160,
}: {
  points: { date: Date; value: number }[];
  height?: number;
}) {
  if (points.length < 2) {
    return (
      <p className="text-muted-foreground py-8 text-center text-sm">
        {points.length === 1
          ? `Logged ${points[0].value} kg. Log again on another day to see your trend.`
          : "No weigh-ins yet. Log your weight to start your trend line."}
      </p>
    );
  }
  const W = 600;
  const H = height;
  const pad = { t: 16, r: 16, b: 24, l: 40 };
  const xs = points.map((p) => p.date.getTime());
  const ys = points.map((p) => p.value);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const lo = Math.floor(Math.min(...ys) - 1);
  const hi = Math.ceil(Math.max(...ys) + 1);
  const x = (t: number) =>
    pad.l + ((t - x0) / (x1 - x0 || 1)) * (W - pad.l - pad.r);
  const y = (v: number) =>
    pad.t + (1 - (v - lo) / (hi - lo || 1)) * (H - pad.t - pad.b);
  const d = points
    .map(
      (p, i) =>
        `${i ? "L" : "M"}${x(p.date.getTime()).toFixed(1)},${y(p.value).toFixed(1)}`,
    )
    .join(" ");
  const area = `${d} L${x(x1).toFixed(1)},${H - pad.b} L${x(x0).toFixed(1)},${H - pad.b} Z`;
  const first = points[0];
  const last = points[points.length - 1];
  const fmt = (dt: Date) =>
    dt.toLocaleDateString("en-IN", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
    });
  const change = +(last.value - first.value).toFixed(1);

  return (
    <figure className="grid gap-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="text-primary h-auto w-full"
        role="img"
        aria-label={`Weight from ${first.value} kg on ${fmt(first.date)} to ${last.value} kg on ${fmt(last.date)}`}
      >
        {[lo, (lo + hi) / 2, hi].map((v) => (
          <g key={v}>
            <line
              x1={pad.l}
              x2={W - pad.r}
              y1={y(v)}
              y2={y(v)}
              stroke="currentColor"
              strokeOpacity={0.08}
            />
            <text
              x={pad.l - 8}
              y={y(v) + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[11px]"
            >
              {v % 1 ? v.toFixed(1) : v}
            </text>
          </g>
        ))}
        <path d={area} fill="currentColor" fillOpacity={0.08} />
        <path
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {points.map((p) => (
          <circle
            key={p.date.toISOString()}
            cx={x(p.date.getTime())}
            cy={y(p.value)}
            r={3.5}
            fill="var(--background)"
            stroke="currentColor"
            strokeWidth={2}
          />
        ))}
        <text x={pad.l} y={H - 6} className="fill-muted-foreground text-[11px]">
          {fmt(first.date)}
        </text>
        <text
          x={W - pad.r}
          y={H - 6}
          textAnchor="end"
          className="fill-muted-foreground text-[11px]"
        >
          {fmt(last.date)}
        </text>
      </svg>
      <figcaption className="text-muted-foreground text-sm">
        {change === 0 ? "No change" : `${change > 0 ? "+" : ""}${change} kg`}{" "}
        since {fmt(first.date)}
      </figcaption>
    </figure>
  );
}
