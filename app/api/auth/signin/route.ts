import { randomBytes } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { authorizeUrl } from "@/lib/jace";
import { appOrigin, redirectUri, safeNext } from "@/lib/routes";
import { setStateCookie } from "@/lib/session";

/**
 * Starts "Sign in with Jace": remembers a random state, then sends the browser to Jace.
 * There's no automatic sign-in: people sign in only by choosing to. (Old ?silent=1 links
 * just go back to the page.)
 * ?add=1: "Add another Jace account" (prompt=select_account shows Jace's account picker).
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const params = req.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  if (params.get("silent") === "1") return NextResponse.redirect(new URL(next, appOrigin(req)));
  const state = randomBytes(24).toString("base64url");
  const prompt = params.get("add") === "1" ? "select_account" : undefined;
  const res = NextResponse.redirect(authorizeUrl({ redirectUri: redirectUri(req), state, prompt }));
  setStateCookie(res, { state, next });
  return res;
}
