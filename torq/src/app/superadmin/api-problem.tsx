import { AlertTriangle } from "lucide-react";

export function ApiProblem({ error }: { error: string }) {
  return (
    <div className="grid place-items-center gap-2 rounded-xl border p-10 text-center">
      <AlertTriangle className="text-destructive size-8" />
      <p className="font-medium">Couldn&apos;t load this from the Torq API.</p>
      <p className="text-muted-foreground text-sm">{error}</p>
    </div>
  );
}
