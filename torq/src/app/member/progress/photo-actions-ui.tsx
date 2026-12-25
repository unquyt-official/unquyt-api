"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { deleteProgressPhoto, uploadProgressPhoto } from "./body-actions";

/** Shrink so the long side is at most 960px (WebP) before upload. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 960 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) =>
    canvas.toBlob(
      (b) => (b ? res(b) : rej(new Error("resize failed"))),
      "image/webp",
      0.82,
    ),
  );
}

export function AddProgressPhoto() {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  const pick = (file: File | undefined) =>
    file &&
    start(async () => {
      try {
        const fd = new FormData();
        fd.append("photo", await shrink(file), "progress.webp");
        const r = await uploadProgressPhoto(fd);
        if (!r.ok) return void toast.error(r.error);
        toast.success("Photo saved. Only you and your trainer can see it.");
        router.refresh();
      } catch {
        toast.error("Couldn't read that image. Try another one.");
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <Button
        variant="outline"
        loading={pending}
        onClick={() => input.current?.click()}
      >
        <Camera /> {pending ? "Uploading…" : "Add photo"}
      </Button>
    </>
  );
}

export function DeletePhoto({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      size="icon"
      className="absolute top-1.5 right-1.5 size-7 opacity-80"
      aria-label="Delete photo"
      loading={pending}
      onClick={() =>
        window.confirm("Delete this photo?") &&
        start(async () => {
          const r = await deleteProgressPhoto(id);
          if (!r.ok) toast.error(r.error);
          router.refresh();
        })
      }
    >
      <Trash2 className="size-3.5" />
    </Button>
  );
}
