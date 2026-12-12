import { NextResponse, type NextRequest } from "next/server";
import { PublishError } from "@/lib/launcherGamesServer";
import { allow } from "@/lib/rateLimit";
import { LAUNCHER_CORS, sessionFrom } from "@/lib/requestSession";
import { deleteReview, listReviews, replyToReview, saveReview, voteHelpful } from "@/lib/reviews";

/**
 * Store reviews (the web store and the launcher, which sends a Bearer token).
 * GET <game>?sort=new|helpful|high|low · POST <game> (yours) · DELETE r/<id> · POST r/<id>/helpful · POST r/<id>/reply
 */
type Ctx = { params: Promise<{ path: string[] }> };
const json = (x: unknown, status = 200) => NextResponse.json(x, { status, headers: { ...LAUNCHER_CORS, "Cache-Control": "no-store" } });

async function handle(req: NextRequest, ctx: Ctx, method: string) {
  const [a, b, c] = (await ctx.params).path;
  const session = await sessionFrom(req).catch(() => null);
  if (method === "GET" && a !== "r") return json(await listReviews(a, session, req.nextUrl.searchParams.get("sort") ?? "new"));
  if (!session) return json({ error: "Sign in with Jace to review." }, 401);
  if (!allow(`review:${session.user.id}`, 60, 3_600_000)) return json({ error: "Slow down a little." }, 429);
  const body = method === "DELETE" ? {} : (((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>);
  if (a === "r" && b) {
    if (method === "DELETE") await deleteReview(session, b);
    else if (c === "helpful") await voteHelpful(session, b);
    else if (c === "reply") await replyToReview(session, b, body.reply);
    return json({ ok: true });
  }
  if (method === "POST") {
    await saveReview(session, a, body, req.headers.get("authorization") ? "launcher" : "web");
    return json({ ok: true });
  }
  return json({ error: "Not found." }, 404);
}
const wrap = (m: string) => async (req: NextRequest, ctx: Ctx) => {
  try {
    return await handle(req, ctx, m);
  } catch (e) {
    if (e instanceof PublishError) return json({ error: e.message }, e.status);
    console.error("reviews", e);
    return json({ error: "Something went wrong." }, 500);
  }
};
export const GET = wrap("GET");
export const POST = wrap("POST");
export const DELETE = wrap("DELETE");
export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: LAUNCHER_CORS });
}
