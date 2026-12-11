import { NextResponse, type NextRequest } from "next/server";
import { PublishError, deleteGame, editGame, ownGame } from "@/lib/launcherGamesServer";
import { allow } from "@/lib/rateLimit";
import { LAUNCHER_CORS, sessionFrom } from "@/lib/requestSession";

/** PATCH: change your game (it goes back for review). DELETE: take it out of the store for good. */
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/launcher/games/[id]">): Promise<NextResponse> {
  const session = await sessionFrom(req);
  if (!session) return NextResponse.json({ error: "Sign in with Jace." }, { status: 401, headers: LAUNCHER_CORS });
  if (!allow(`publish-edit:${session.user.id}`, 20, 3_600_000)) return NextResponse.json({ error: "Slow down a little!" }, { status: 429, headers: LAUNCHER_CORS });
  const { id } = await ctx.params;
  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  try {
    const g = await editGame(session, id, body);
    return NextResponse.json({ game: g ? ownGame(g) : null }, { headers: LAUNCHER_CORS });
  } catch (e) {
    if (e instanceof PublishError) return NextResponse.json({ error: e.message }, { status: e.status, headers: LAUNCHER_CORS });
    throw e;
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/launcher/games/[id]">): Promise<NextResponse> {
  const session = await sessionFrom(req);
  if (!session) return NextResponse.json({ error: "Sign in with Jace." }, { status: 401, headers: LAUNCHER_CORS });
  const { id } = await ctx.params;
  try {
    await deleteGame(session, id);
    return NextResponse.json({ ok: true }, { headers: LAUNCHER_CORS });
  } catch (e) {
    if (e instanceof PublishError) return NextResponse.json({ error: e.message }, { status: e.status, headers: LAUNCHER_CORS });
    throw e;
  }
}

export function OPTIONS(): NextResponse {
  return new NextResponse(null, { status: 204, headers: LAUNCHER_CORS });
}
