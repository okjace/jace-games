import { NextResponse, type NextRequest } from "next/server";
import { gameAchievements, mine, startPlay, unlock } from "@/lib/achievements";
import { PublishError } from "@/lib/launcherGamesServer";
import { allow } from "@/lib/rateLimit";
import { LAUNCHER_CORS, sessionFrom } from "@/lib/requestSession";

/**
 * Achievements for games:
 *   POST /api/play/start {game}                launcher (Jace sign-in) → a play key
 *   POST /api/play/unlock {achievement}        game, with "Authorization: Bearer <JACE_PLAY_TOKEN>"
 *   GET  /api/play/achievements                game, with the play key → its list and what's unlocked
 *   GET  /api/play/games/<id>/achievements     anyone (signed in: what you have)
 */
type Ctx = { params: Promise<{ path: string[] }> };
const out = (x: unknown, status = 200) => NextResponse.json(x, { status, headers: { ...LAUNCHER_CORS, "Cache-Control": "no-store" } });

async function handle(req: NextRequest, ctx: Ctx, method: string) {
  const [a, b, c] = (await ctx.params).path;
  try {
    const auth = req.headers.get("authorization");
    if (method === "POST" && a === "start") {
      const session = await sessionFrom(req);
      if (!session) return out({ error: "Sign in with Jace." }, 401);
      const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
      return out(await startPlay(session, String(body.game ?? "")));
    }
    if (method === "POST" && a === "unlock") {
      if (!allow(`unlock:${(auth ?? "").slice(-16)}`, 120, 60_000)) return out({ error: "Too many unlocks. Slow down." }, 429);
      const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
      return out(await unlock(auth, body.achievement ?? body.id));
    }
    if (method === "GET" && a === "achievements") return out(await mine(auth));
    if (method === "GET" && a === "games" && b && c === "achievements") {
      const session = await sessionFrom(req).catch(() => null);
      return out(await gameAchievements(b, session?.user.id));
    }
    return out({ error: "Not found." }, 404);
  } catch (e) {
    if (e instanceof PublishError) return out({ error: e.message }, e.status);
    console.error("play api", e);
    return out({ error: "Something went wrong." }, 500);
  }
}
export const GET = (req: NextRequest, ctx: Ctx) => handle(req, ctx, "GET");
export const POST = (req: NextRequest, ctx: Ctx) => handle(req, ctx, "POST");
export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: LAUNCHER_CORS });
}
