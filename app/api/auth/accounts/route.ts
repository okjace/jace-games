import { NextResponse, type NextRequest } from "next/server";
import { accountViews, clearSignedOut, getAccounts, markSignedOut, setAccountsCookie, withAccount, withoutAccount } from "@/lib/accounts";
import { JaceUnauthorized, JaceUnavailable, getUserInfo } from "@/lib/jace";
import { profileStore } from "@/lib/db/profiles";
import { allow } from "@/lib/rateLimit";
import { clearSessionCookie, getSession, setSessionCookie } from "@/lib/session";

const NO_STORE = { "Cache-Control": "no-store" };

/** GET: the Jace accounts saved on this device (current one first), without their tokens. */
export async function GET(): Promise<NextResponse> {
  const [session, list] = await Promise.all([getSession(), getAccounts()]);
  const all = session ? withAccount(list, session) : list;
  return NextResponse.json({ accounts: accountViews(all, session?.user.id ?? null) }, { headers: NO_STORE });
}

/**
 * POST { switch: id }: switch to a saved account (checked with Jace first).
 *   → { ok } or { reauth: true } (its sign-in expired: sign it in again) or { error }.
 * POST { remove: id }: forget an account on this device (and its token).
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!allow(`accounts:${ip}`, 30, 60_000)) return NextResponse.json({ error: "Slow down a little!" }, { status: 429 });
  const body = ((await req.json().catch(() => null)) ?? {}) as { switch?: unknown; remove?: unknown };
  const session = await getSession();
  const list = session ? withAccount(await getAccounts(), session) : await getAccounts();

  if (typeof body.remove === "string") {
    const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
    setAccountsCookie(res, withoutAccount(list, body.remove));
    if (session?.user.id === body.remove) {
      clearSessionCookie(res);
      markSignedOut(res);
    }
    return res;
  }

  if (typeof body.switch !== "string") return NextResponse.json({ error: "Pick an account." }, { status: 400 });
  const target = list.find((a) => a.id === body.switch);
  if (!target) return NextResponse.json({ error: "That account isn't saved on this device." }, { status: 404 });
  if (target.id === session?.user.id) return NextResponse.json({ ok: true }, { headers: NO_STORE });
  let user = { id: target.id, username: target.username, picture: target.picture, displayName: target.displayName };
  try {
    const info = await getUserInfo(target.token);
    if (info.banned) {
      const res = NextResponse.json({ error: `${target.displayName || target.username} is banned on Jace, so it was removed from this device.`, removed: target.id }, { status: 403, headers: NO_STORE });
      setAccountsCookie(res, withoutAccount(list, target.id));
      return res;
    }
    user = { id: info.sub, username: info.username, picture: info.picture, displayName: await profileStore().displayName(info.sub).catch(() => target.displayName ?? "") };
  } catch (e) {
    if (e instanceof JaceUnauthorized) {
      // Its sign-in ran out or was revoked: sign that account in again.
      const res = NextResponse.json({ reauth: true }, { headers: NO_STORE });
      setAccountsCookie(res, withoutAccount(list, target.id));
      return res;
    }
    // Jace is down: switch anyway with what we have (the next check will catch anything off).
    if (!(e instanceof JaceUnavailable)) throw e;
  }
  const next = { token: target.token, user, iat: Date.now() };
  const res = NextResponse.json({ ok: true }, { headers: NO_STORE });
  setSessionCookie(res, next);
  setAccountsCookie(res, withAccount(list, next));
  clearSignedOut(res);
  return res;
}
