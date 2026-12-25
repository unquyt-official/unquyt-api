import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MeasureForm } from "@/app/member/progress/measure-form";
import { MEASURE_FIELDS as FIELDS } from "@/lib/measurements";
import {
  AddProgressPhoto,
  DeletePhoto,
} from "@/app/member/progress/photo-actions-ui";
import { formatDate } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { cn } from "@/lib/utils";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/**
 * Measurements + progress photos. `editable` = the member's own view; trainers get it read-only.
 * Callers must authorize (the photo URLs check access again on every request).
 */
export async function BodyProgress({
  memberId,
  editable,
}: {
  memberId: string;
  editable: boolean;
}) {
  const [rows, photos] = await Promise.all([
    prisma.bodyMeasurement.findMany({
      where: { memberId },
      orderBy: { date: "asc" },
    }),
    prisma.progressPhoto.findMany({
      where: { memberId },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      select: { id: true, date: true },
    }),
  ]);

  // First and latest value of each measurement, from whichever entries have it.
  const stats = FIELDS.map(([key, label]) => {
    const vals = rows.filter((r) => r[key] != null);
    if (!vals.length) return null;
    const first = vals[0][key]!;
    const last = vals[vals.length - 1][key]!;
    return {
      key,
      label,
      first,
      last,
      change: +(last - first).toFixed(1),
      firstDate: vals[0].date,
    };
  }).filter((x) => x !== null);
  const latest = Object.fromEntries(
    FIELDS.map(([k]) => [
      k,
      [...rows].reverse().find((r) => r[k] != null)?.[k] ?? null,
    ]),
  );
  const first = photos[0];
  const last = photos[photos.length - 1];
  const src = (id: string) => `/api/progress-photo/${id}`;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Body measurements</CardTitle>
          <CardDescription>
            {rows.length
              ? `${rows.length} check-in${rows.length === 1 ? "" : "s"} · last on ${formatDate(rows[rows.length - 1].date)}`
              : editable
                ? "Inches lost often show before the scale moves. Measure every 2–4 weeks."
                : "No measurements yet."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          {stats.length > 0 && (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="py-1.5 font-medium">Measure</th>
                  <th className="py-1.5 text-right font-medium">Start</th>
                  <th className="py-1.5 text-right font-medium">Now</th>
                  <th className="py-1.5 text-right font-medium">Change</th>
                </tr>
              </thead>
              <tbody>
                {stats.map((s) => (
                  <tr key={s.key} className="border-b last:border-0">
                    <td className="py-2">{s.label.replace(/ \(.*\)/, "")}</td>
                    <td className="text-muted-foreground py-2 text-right tabular-nums">
                      {fmt(s.first)}
                    </td>
                    <td className="py-2 text-right font-medium tabular-nums">
                      {fmt(s.last)}
                    </td>
                    <td
                      className={cn(
                        "py-2 text-right font-semibold tabular-nums",
                        s.change < 0 ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {s.change > 0 ? "+" : ""}
                      {fmt(s.change)}
                      {s.key === "bodyFatPct" ? "%" : " cm"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {editable && <MeasureForm latest={latest} />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Progress photos</CardTitle>
            <CardDescription>
              Private: only{" "}
              {editable ? "you and your trainer" : "the member and you"} can see
              these.
            </CardDescription>
          </div>
          {editable && <AddProgressPhoto />}
        </CardHeader>
        <CardContent className="grid gap-4">
          {photos.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              {editable
                ? "Take a photo today, same spot and lighting each time. In a month you'll be glad you did."
                : "No photos yet."}
            </p>
          ) : (
            <>
              {photos.length > 1 && (
                <div className="grid grid-cols-2 gap-3">
                  {[first, last].map((p, i) => (
                    <figure key={p.id} className="grid gap-1">
                      {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-checked URL */}
                      <img
                        src={src(p.id)}
                        alt={`${i ? "Latest" : "First"} progress photo`}
                        className="aspect-[3/4] w-full rounded-lg object-cover"
                      />
                      <figcaption className="text-muted-foreground text-center text-xs">
                        {i ? "Now" : "Start"} · {formatDate(p.date)}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {[...photos].reverse().map((p) => (
                  <li key={p.id} className="relative">
                    <a href={src(p.id)} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element -- private, auth-checked URL */}
                      <img
                        src={src(p.id)}
                        alt={`Progress photo, ${formatDate(p.date)}`}
                        loading="lazy"
                        className="aspect-[3/4] w-full rounded-md object-cover"
                      />
                    </a>
                    <span className="bg-background/80 absolute bottom-1 left-1 rounded px-1 text-[10px]">
                      {formatDate(p.date)}
                    </span>
                    {editable && <DeletePhoto id={p.id} />}
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
