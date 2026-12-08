import "server-only";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { seal, unseal, type Session } from "./session";
import type { SessionUser } from "./types";

/**
 * Every Jace account that signed in to Jace Live on this device, for the
 * account switcher. Kept in one encrypted, HTTP-only cookie (like the
 * session), tokens included, so the browser can't read them.
 *
 * Plus two small plain cookies for signing in automatically: JG_AUTO_TRIED
 * (we asked Jace quietly and it said no, so don't ask again for a while) and
 * JG_SIGNED_OUT (they signed out on purpose, so never sign them back in by
 * themselves). The page reads these, so they aren't HTTP-only (nothing
 * secret in them).
 */

export const ACCOUNTS_COOKIE = "jg_accounts";
export const AUTO_TRIED_COOKIE = "jg_auto_tried";
export const SIGNED_OUT_COOKIE = "jg_signed_out";
const MAX_ACCOUNTS = 6;
const YEAR = 60 * 60 * 24 * 360;

export type SavedAccount = SessionUser & { token: string; at: number };
/** What the page gets (never the token). */
export type AccountView = SessionUser & { current: boolean };

const secure = process.env.NODE_ENV === "production";
const httpOnly = { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };
const readable = { httpOnly: false, secure, sameSite: "lax" as const, path: "/" };

function clean(list: unknown): SavedAccount[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((a): a is SavedAccount => !!a && typeof a === "object" && typeof (a as SavedAccount).id === "string" && typeof (a as SavedAccount).token === "string")
    .slice(0, MAX_ACCOUNTS);
}

export async function getAccounts(): Promise<SavedAccount[]> {
  return clean(unseal((await cookies()).get(ACCOUNTS_COOKIE)?.value));
}

export function setAccountsCookie(res: NextResponse, list: SavedAccount[]): void {
  if (list.length === 0) res.cookies.set(ACCOUNTS_COOKIE, "", { ...httpOnly, maxAge: 0 });
  else res.cookies.set(ACCOUNTS_COOKIE, seal(list.slice(0, MAX_ACCOUNTS)), { ...httpOnly, maxAge: YEAR });
}

/** Puts this account first (newest), replacing an older copy of it. */
export function withAccount(list: SavedAccount[], session: Session): SavedAccount[] {
  const entry: SavedAccount = { ...session.user, token: session.token, at: Date.now() };
  return [entry, ...list.filter((a) => a.id !== session.user.id)].slice(0, MAX_ACCOUNTS);
}

export const withoutAccount = (list: SavedAccount[], id: string) => list.filter((a) => a.id !== id);

/** The list for the page: the current account first, then the rest (most recent first). */
export function accountViews(list: SavedAccount[], currentId: string | null): AccountView[] {
  const views = list.map((a) => ({ id: a.id, username: a.username, picture: a.picture, displayName: a.displayName, current: a.id === currentId }));
  return [...views.filter((v) => v.current), ...views.filter((v) => !v.current)];
}

export function markSignedOut(res: NextResponse): void {
  res.cookies.set(SIGNED_OUT_COOKIE, "1", { ...readable, maxAge: YEAR });
}

export function clearSignedOut(res: NextResponse): void {
  res.cookies.set(SIGNED_OUT_COOKIE, "", { ...readable, maxAge: 0 });
}

/** Asked Jace quietly: don't ask again for 6 hours (no redirect loops). */
export function markAutoTried(res: NextResponse): void {
  res.cookies.set(AUTO_TRIED_COOKIE, "1", { ...readable, maxAge: 6 * 60 * 60 });
}
