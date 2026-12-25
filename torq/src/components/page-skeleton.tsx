/** Loading placeholders shown instantly while a page's data streams in. */

const Bar = ({ className }: { className: string }) => (
  <div className={`bg-muted animate-pulse rounded ${className}`} />
);

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-6" aria-busy="true" aria-label="Loading">
      {children}
    </div>
  );
}

/** Dashboard: heading + stat cards. */
export function PageSkeleton() {
  return (
    <Shell>
      <Bar className="h-9 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Bar key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Bar className="h-48 rounded-xl" />
    </Shell>
  );
}

/** List pages: heading + toolbar + rows. */
export function ListSkeleton() {
  return (
    <Shell>
      <div className="flex items-end justify-between">
        <Bar className="h-9 w-48" />
        <Bar className="h-10 w-32 rounded-lg" />
      </div>
      <Bar className="h-10 w-full rounded-lg" />
      <div className="grid gap-3 rounded-xl border p-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Bar key={i} className="h-10" />
        ))}
      </div>
    </Shell>
  );
}

/** Detail / form pages: back link + heading + form card + side card. */
export function DetailSkeleton() {
  return (
    <Shell>
      <Bar className="h-4 w-28" />
      <Bar className="h-9 w-64" />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
        <div className="grid gap-4 rounded-xl border p-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Bar key={i} className="h-10" />
          ))}
        </div>
        <Bar className="h-64 rounded-xl" />
      </div>
    </Shell>
  );
}
