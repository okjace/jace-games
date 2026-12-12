import { NextResponse, type NextRequest } from "next/server";
import { isGameworksHost } from "@/lib/sites";

/**
 * gameworks.jace.company is the same app: its pages live in app/gameworks/*.
 * (APIs, sign-in and files are shared, so /api and /_next pass straight through.)
 * On the games site, /publish moves to Gameworks.
 */
export function proxy(req: NextRequest) {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const { pathname } = req.nextUrl;
  if (isGameworksHost(host)) {
    if (pathname.startsWith("/gameworks")) return NextResponse.next();
    const url = req.nextUrl.clone();
    url.pathname = `/gameworks${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(url);
  }
  if (pathname === "/publish" || pathname.startsWith("/publish/")) {
    const dest = host?.endsWith("jace.company") ? "https://gameworks.jace.company" : `${req.nextUrl.protocol}//gameworks.localhost:${req.nextUrl.port || 3000}`;
    return NextResponse.redirect(`${dest}${pathname.replace(/^\/publish/, "") || "/"}`);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/|favicon.ico|icon.svg|apple-icon.png|manifest.webmanifest|.*\\.[a-z0-9]+$).*)"],
};
