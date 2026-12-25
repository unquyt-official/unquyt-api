"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { removePhoto, uploadPhoto } from "./photo-actions";

/** Center-crop to a square and shrink to 320px WebP in the browser before upload. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 320;
  canvas
    .getContext("2d")!
    .drawImage(
      img,
      (img.width - side) / 2,
      (img.height - side) / 2,
      side,
      side,
      0,
      0,
      320,
      320,
    );
  return new Promise((res, rej) =>
    canvas.toBlob(
      (b) => (b ? res(b) : rej(new Error("resize failed"))),
      "image/webp",
      0.85,
    ),
  );
}

/** Change / remove a profile photo. `profileId` omitted = your own. */
export function PhotoUpload({
  preview,
  hasPhoto,
  profileId,
}: {
  preview: React.ReactNode;
  hasPhoto: boolean;
  profileId?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [pending, start] = useTransition();

  const pick = (file: File | undefined) =>
    file &&
    start(async () => {
      try {
        const fd = new FormData();
        fd.append("photo", await shrink(file), "photo.webp");
        if (profileId) fd.append("profileId", profileId);
        const r = await uploadPhoto(fd);
        if (!r.ok) return void toast.error(r.error);
        toast.success("Photo updated 📸");
        router.refresh();
      } catch {
        toast.error("Couldn't read that image. Try another one.");
      }
    });

  return (
    <div className="flex items-center gap-4">
      {preview}
      <div className="flex flex-wrap gap-2">
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => pick(e.target.files?.[0])}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={pending}
          onClick={() => input.current?.click()}
        >
          <Camera />{" "}
          {pending ? "Uploading…" : hasPhoto ? "Change photo" : "Add photo"}
        </Button>
        {hasPhoto && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={pending}
            onClick={() =>
              start(async () => {
                const fd = new FormData();
                if (profileId) fd.append("profileId", profileId);
                const r = await removePhoto(fd);
                if (r.ok) {
                  toast.success("Photo removed");
                  router.refresh();
                } else toast.error(r.error);
              })
            }
          >
            <Trash2 /> Remove
          </Button>
        )}
      </div>
    </div>
  );
}
