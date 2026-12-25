import { NextResponse, type NextRequest } from "next/server";

import { getCurrentProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Serves a profile photo to signed-in people of the same gym. */
export async function GET(
  _req: NextRequest,
  { params }: RouteContext<"/api/photo/[id]">,
) {
  const me = await getCurrentProfile();
  if (!me?.gymId) return new NextResponse(null, { status: 401 });
  const { id } = await params;
  const photo = await prisma.profilePhoto
    .findFirst({ where: { profileId: id, profile: { gymId: me.gymId } } })
    .catch(() => null);
  if (!photo) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      // URL carries ?v=<upload time>, so it can be cached hard (privately).
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
