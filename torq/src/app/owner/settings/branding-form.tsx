"use client";

import { useRef, useTransition } from "react";
import { useProgress } from "@/components/progress";
import { useRouter } from "next/navigation";
import { Check, ImageUp, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ACCENTS } from "@/lib/theme";
import { cn } from "@/lib/utils";
import {
  removeGymLogo,
  saveBrandAccent,
  uploadGymLogo,
} from "./branding-actions";

type Result = { ok: true; message: string } | { ok: false; error: string };

/** Fit inside 256×256, keep transparency (WebP). */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 256 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) =>
    canvas.toBlob(
      (b) => (b ? res(b) : rej(new Error("resize failed"))),
      "image/webp",
      0.9,
    ),
  );
}

export function BrandingForm({
  logoUrl,
  accent,
}: {
  logoUrl: string | null;
  accent: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  useProgress(pending);
  const run = (fn: () => Promise<Result>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.error);
    });
  const pick = (file: File | undefined) =>
    file &&
    run(async () => {
      try {
        const fd = new FormData();
        fd.append("logo", await shrink(file), "logo.webp");
        return await uploadGymLogo(fd);
      } catch {
        return {
          ok: false,
          error: "Couldn't read that image. Try another one.",
        };
      } finally {
        if (input.current) input.current.value = "";
      }
    });

  return (
    <div className="grid gap-6">
      <div className="flex items-center gap-4">
        <div className="bg-muted grid size-20 place-items-center overflow-hidden rounded-xl border">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview of an uploaded logo
            <img
              src={logoUrl}
              alt="Gym logo"
              className="size-full object-contain p-1"
            />
          ) : (
            <ImageUp className="text-muted-foreground size-7" />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            className="hidden"
            onChange={(e) => pick(e.target.files?.[0])}
          />
          <Button
            variant="outline"
            loading={pending}
            onClick={() => input.current?.click()}
          >
            <ImageUp /> {logoUrl ? "Change logo" : "Upload logo"}
          </Button>
          {logoUrl && (
            <Button
              variant="ghost"
              loading={pending}
              onClick={() => run(removeGymLogo)}
            >
              <Trash2 /> Remove
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-2">
        <p className="text-sm font-medium">Brand colour</p>
        <div
          className="flex flex-wrap gap-2"
          role="radiogroup"
          aria-label="Brand colour"
        >
          {ACCENTS.map((a) => {
            const on = (accent ?? "ember") === a.value;
            return (
              <button
                key={a.value}
                type="button"
                role="radio"
                aria-checked={on}
                title={a.mood}
                disabled={pending}
                onClick={() => run(() => saveBrandAccent(a.value))}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                  on ? "border-foreground font-medium" : "hover:bg-muted",
                )}
              >
                <span
                  className="grid size-4 place-items-center rounded-full"
                  style={{ background: a.swatch }}
                >
                  {on && <Check className="size-3 text-white" />}
                </span>
                {a.label}
              </button>
            );
          })}
        </div>
        <p className="text-muted-foreground text-xs">
          Your members and trainers see this colour by default. Anyone can still
          pick their own from the palette menu.
        </p>
      </div>
    </div>
  );
}
