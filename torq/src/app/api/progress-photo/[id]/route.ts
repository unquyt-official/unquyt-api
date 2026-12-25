import { NextResponse, type NextRequest } from "next/server";

import { getCurrentProfile } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Progress photos are private: only the member and their assigned trainer may see them. */
export async function GET(
  _req: NextRequest,
  { params }: RouteContext<"/api/progress-photo/[id]">,
) {
  const me = await getCurrentProfile();
  if (!me?.gymId || !me.isActive)
    return new NextResponse(null, { status: 401 });
  const { id } = await params;
  const photo = await prisma.progressPhoto
    .findFirst({
      where: {
        id,
        gymId: me.gymId,
        OR: [{ memberId: me.id }, { member: { trainerId: me.id } }],
      },
    })
    .catch(() => null); // invalid uuid
  if (!photo) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      // Photos never change (only get deleted), so cache privately for good.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
