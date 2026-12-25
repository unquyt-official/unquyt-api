import { NextResponse, type NextRequest } from "next/server";

import { prisma } from "@/lib/prisma";

/** Gym logos are public branding (shown on the public join page too). */
export async function GET(
  _req: NextRequest,
  { params }: RouteContext<"/api/gym-logo/[id]">,
) {
  const { id } = await params;
  const logo = await prisma.gymLogo
    .findUnique({ where: { gymId: id } })
    .catch(() => null); // invalid uuid
  if (!logo) return new NextResponse(null, { status: 404 });
  return new NextResponse(new Uint8Array(logo.data), {
    headers: {
      "Content-Type": logo.mime,
      // URL carries ?v=<upload time>, so it can be cached hard.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
