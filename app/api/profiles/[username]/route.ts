import { NextResponse, type NextRequest } from "next/server";
import { gameProfileStore } from "@/lib/db/gameProfiles";
import { launcherGameStore } from "@/lib/db/launcherGames";
import { viewOf } from "@/lib/gameProfilesServer";
import { publicGame } from "@/lib/launcherGamesServer";
import { LAUNCHER_CORS, sessionFrom } from "@/lib/requestSession";

/** GET: someone's Jace Games profile and the games they've published (404 if it's private, unless it's yours). */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/profiles/[username]">): Promise<NextResponse> {
  const { username } = await ctx.params;
  const row = await gameProfileStore().byUsername(decodeURIComponent(username));
  const session = row && !row.public ? await sessionFrom(req) : null;
  if (!row || (!row.public && session?.user.id !== row.user_id)) {
    return NextResponse.json({ error: "That profile is private or doesn't exist." }, { status: 404, headers: LAUNCHER_CORS });
  }
  const games = (await launcherGameStore().byOwner(row.user_id)).filter((g) => g.status === "approved").map((g) => publicGame(g));
  return NextResponse.json({ profile: viewOf(row), games }, { headers: LAUNCHER_CORS });
}
