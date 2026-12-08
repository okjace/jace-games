import { NextResponse } from "next/server";
import { GAMES } from "@/lib/games";

/**
 * GET: the Jace Games browser games for the Jace Games Launcher's store (all free).
 * Each plays at /play/<id>. Open to any origin, since the launcher calls it from its own window.
 */
export function GET(): NextResponse {
  const games = GAMES.map((g) => ({
    id: g.id,
    name: g.name,
    description: g.description,
    icon: g.icon,
    multiplayer: !!g.multiplayer,
    solo: g.solo !== false,
    url: `/play/${g.id}`,
  }));
  return NextResponse.json(
    { games, free: true },
    { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300, s-maxage=3600" } },
  );
}
