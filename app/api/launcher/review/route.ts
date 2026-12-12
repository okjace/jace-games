import { NextResponse, type NextRequest } from "next/server";
import { launcherGameStore } from "@/lib/db/launcherGames";
import { PublishError, ownGame, reviewGame } from "@/lib/launcherGamesServer";
import { isSiteOwner } from "@/lib/owner";
import { sessionFrom } from "@/lib/requestSession";

/** Site owner only. GET: games waiting for review, and the approved ones. POST {id, decision: approve|reject|remove, note?, rating?}. */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await sessionFrom(req);
  if (!isSiteOwner(session?.user.id)) return NextResponse.json({ error: "Only the site owner can review games." }, { status: 403 });
  const store = launcherGameStore();
  const [pending, approved] = await Promise.all([store.byStatus("pending", 100), store.byStatus("approved", 200)]);
  return NextResponse.json({ pending: pending.map((g) => ownGame(g)), approved: approved.map((g) => ownGame(g)) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await sessionFrom(req);
  if (!session || !isSiteOwner(session.user.id)) return NextResponse.json({ error: "Only the site owner can review games." }, { status: 403 });
  const body = ((await req.json().catch(() => null)) ?? {}) as { id?: unknown; decision?: unknown; note?: unknown; rating?: unknown };
  try {
    const g = await reviewGame(session, String(body.id ?? ""), body.decision, body.note, body.rating);
    return NextResponse.json({ game: g ? ownGame(g) : null });
  } catch (e) {
    if (e instanceof PublishError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
