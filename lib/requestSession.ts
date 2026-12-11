import "server-only";
import type { NextRequest } from "next/server";
import { getUserInfo } from "./jace";
import { getSession, type Session } from "./session";

/**
 * Who's asking: the site's own sign-in cookie, or a Jace access token
 * ("Authorization: Bearer …") from the Jace Games Launcher. Tokens are checked
 * with Jace each time (a banned or revoked account gets nothing).
 */
export async function sessionFrom(req: NextRequest): Promise<Session | null> {
  const cookie = await getSession();
  if (cookie) return cookie;
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  if (!token || token.length > 512) return null;
  const info = await getUserInfo(token).catch(() => null);
  if (!info || info.banned) return null;
  return { token, user: { id: info.sub, username: info.username, picture: info.picture, displayName: "" }, iat: Date.now() };
}

/** CORS for the launcher's window (it calls from its own origin with a Bearer token, never cookies). */
export const LAUNCHER_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};
