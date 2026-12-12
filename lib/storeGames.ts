import "server-only";
import { launcherGameStore } from "./db/launcherGames";
import { approvedVersions, studioById } from "./gameworks";
import { publicGame } from "./launcherGamesServer";

/** The store's published games with their full pages (used by the launcher's store API and the web store). */
const site = () => process.env.APP_URL || "https://game.jace.company";
const abs = (u: string | null) => (u && u.startsWith("/") ? `${site()}${u}` : u);

export async function storeGames() {
  const rows = await launcherGameStore().byStatus("approved", 200).catch(() => []);
  const studios = new Map<string, Awaited<ReturnType<typeof studioById>>>();
  const out = await Promise.all(
    rows.map(async (g) => {
      if (g.studio_id && !studios.has(g.studio_id)) studios.set(g.studio_id, await studioById(g.studio_id).catch(() => null));
      const s = g.studio_id ? studios.get(g.studio_id) : null;
      const p = publicGame(g, { versions: await approvedVersions(g.id).catch(() => []), studio: s ? { name: s.name, slug: s.slug, logo: s.logo?.url ?? null } : null });
      return { ...p, image: abs(p.image), homepage: p.homepage || site(), published: true };
    }),
  );
  // Nothing to download or play yet: not in the store.
  return out.filter((g) => g.latest || g.web_url || Object.keys(g.downloads ?? {}).length);
}
export async function storeGame(id: string) {
  return (await storeGames()).find((g) => g.id === id) ?? null;
}
