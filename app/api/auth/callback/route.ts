import { timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { clearSignedOut, getAccounts, setAccountsCookie, withAccount, withoutAccount } from "@/lib/accounts";
import { exchangeCode, getUserInfo } from "@/lib/jace";
import { profileStore } from "@/lib/db/profiles";
import { appOrigin, redirectUri, safeNext } from "@/lib/routes";
import {
  STATE_COOKIE,
  clearSessionCookie,
  clearStateCookie,
  getSession,
  setSessionCookie,
  unseal,
  type Session,
  type SignInState,
} from "@/lib/session";

function sameState(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Jace redirects here with ?code&state. Exchange the code on the server and start a session. */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const params = req.nextUrl.searchParams;
  const saved = unseal<SignInState>(req.cookies.get(STATE_COOKIE)?.value);
  const fail = (error: string) => {
    const res = NextResponse.redirect(new URL(`/?error=${error}`, appOrigin(req)));
    clearStateCookie(res);
    return res;
  };

  // The automatic sign-in didn't work out (not signed in to Jace, or they turned auto
  // sign-in off for Jace Live): just carry on signed out, with the Sign in button.
  if (params.get("error") && saved?.silent) {
    const res = NextResponse.redirect(new URL(safeNext(saved.next), appOrigin(req)));
    clearStateCookie(res);
    return res;
  }
  if (params.get("error")) return fail(params.get("error") === "access_denied" ? "denied" : "signin");
  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state || !saved || !sameState(state, saved.state)) return fail("state");

  try {
    const token = await exchangeCode(code, redirectUri(req));
    const info = await getUserInfo(token);
    const accounts = await getAccounts();
    if (info.banned) {
      const res = fail("banned");
      clearSessionCookie(res);
      setAccountsCookie(res, withoutAccount(accounts, info.sub));
      return res;
    }
    const next = safeNext(saved.next);
    const res = NextResponse.redirect(new URL(`${next}${next.includes("?") ? "&" : "?"}signedin=1`, appOrigin(req)));
    clearStateCookie(res);
    const session: Session = {
      token,
      user: { id: info.sub, username: info.username, picture: info.picture, displayName: await profileStore().displayName(info.sub).catch(() => "") },
      iat: Date.now(),
    };
    setSessionCookie(res, session);
    // Everyone gets a Jace Games profile when they sign in (so friends and studios can find them).
    await (await import("@/lib/gameProfilesServer")).myProfile(session).catch(() => null);
    // The account list: whoever was signed in before stays on it, and this one goes first.
    const before = await getSession();
    setAccountsCookie(res, withAccount(before && before.user.id !== session.user.id ? withAccount(accounts, before) : accounts, session));
    clearSignedOut(res);
    return res;
  } catch (err) {
    console.error("Sign in with Jace failed:", err);
    return fail("signin");
  }
}
