import { NextResponse } from "next/server";
import { GAMES } from "@/lib/games";
import { CATALOG } from "@/lib/launcherCatalog";
import { launcherGameStore } from "@/lib/db/launcherGames";
import { publicGame } from "@/lib/launcherGamesServer";

/**
 * GET: the Jace Games Launcher's store (everything free): the Jace Games browser games
 * (each plays at /play/<id>) and the catalog of free games to download (lib/launcherCatalog.ts). Open to any origin, since the launcher calls it from its own window.
 */
export async function GET(): Promise<NextResponse> {
  const games = GAMES.map((g) => ({
    id: g.id,
    name: g.name,
    description: g.description,
    icon: g.icon,
    multiplayer: !!g.multiplayer,
    solo: g.solo !== false,
    url: `/play/${g.id}`,
  }));
  // Games people published and the site owner approved (with absolute picture links for the launcher).
  const site = process.env.APP_URL || "https://game.jace.company";
  const published = (await launcherGameStore().byStatus("approved", 200).catch(() => [])).map((g) => {
    const p = publicGame(g);
    return { ...p, image: p.image ? `${site}${p.image}` : null, homepage: p.homepage || site };
  });
  return NextResponse.json(
    { games, catalog: [...CATALOG, ...published], free: true },
    { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60, s-maxage=300" } },
  );
}
