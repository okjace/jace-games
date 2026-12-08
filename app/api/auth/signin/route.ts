import { randomBytes } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { AUTO_TRIED_COOKIE, SIGNED_OUT_COOKIE, markAutoTried } from "@/lib/accounts";
import { authorizeUrl } from "@/lib/jace";
import { appOrigin, redirectUri, safeNext } from "@/lib/routes";
import { setStateCookie } from "@/lib/session";

/**
 * Starts "Sign in with Jace": remembers a random state, then sends the browser to Jace.
 * ?silent=1: the automatic sign-in when someone opens Jace Live (prompt=none, so Jace
 * answers straight away with a code, or with an error if they aren't signed in to Jace).
 * ?add=1: "Add another Jace account" (prompt=select_account shows Jace's account picker).
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const params = req.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  const silent = params.get("silent") === "1";
  // Never quietly again right after a no, or after signing out on purpose.
  if (silent && (req.cookies.get(AUTO_TRIED_COOKIE)?.value || req.cookies.get(SIGNED_OUT_COOKIE)?.value)) {
    return NextResponse.redirect(new URL(next, appOrigin(req)));
  }
  const state = randomBytes(24).toString("base64url");
  const prompt = silent ? "none" : params.get("add") === "1" ? "select_account" : undefined;
  const res = NextResponse.redirect(authorizeUrl({ redirectUri: redirectUri(req), state, prompt }));
  setStateCookie(res, { state, next, silent });
  // Marked before going, so even a sign-in that never comes back can't loop.
  if (silent) markAutoTried(res);
  return res;
}
