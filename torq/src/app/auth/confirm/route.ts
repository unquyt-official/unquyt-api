import { NextResponse, type NextRequest } from "next/server";

/**
 * Old Supabase email-confirmation links land here. Torq's own logins don't need
 * email confirmation, so just send people to the login page.
 */
export function GET(request: NextRequest) {
  const target = request.nextUrl.clone();
  target.search = "";
  target.pathname = "/login";
  return NextResponse.redirect(target);
}
