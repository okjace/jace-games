import { NextResponse, type NextRequest } from "next/server";
import { launcherGameStore } from "@/lib/db/launcherGames";
import { GENRES, PublishError, QUESTIONS, ownGame, submitGame } from "@/lib/launcherGamesServer";
import { allow } from "@/lib/rateLimit";
import { LAUNCHER_CORS, sessionFrom } from "@/lib/requestSession";

/** GET: the games you've published (and the form's questions). POST: publish a game (it waits for review). */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await sessionFrom(req);
  if (!session) return NextResponse.json({ error: "Sign in with Jace." }, { status: 401, headers: LAUNCHER_CORS });
  const games = (await launcherGameStore().byOwner(session.user.id)).map((g) => ownGame(g));
  return NextResponse.json({ games, questions: QUESTIONS, genres: GENRES }, { headers: { ...LAUNCHER_CORS, "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await sessionFrom(req);
  if (!session) return NextResponse.json({ error: "Sign in with Jace to publish." }, { status: 401, headers: LAUNCHER_CORS });
  if (!allow(`publish:${session.user.id}`, 5, 3_600_000)) return NextResponse.json({ error: "You've published a lot this hour. Try again later." }, { status: 429, headers: LAUNCHER_CORS });
  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  try {
    return NextResponse.json({ game: ownGame(await submitGame(session, body)) }, { headers: LAUNCHER_CORS });
  } catch (e) {
    if (e instanceof PublishError) return NextResponse.json({ error: e.message }, { status: e.status, headers: LAUNCHER_CORS });
    throw e;
  }
}

export function OPTIONS(): NextResponse {
  return new NextResponse(null, { status: 204, headers: LAUNCHER_CORS });
}
