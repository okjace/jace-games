import "server-only";
import { launcherGameStore } from "./db/launcherGames";
import { approvedVersions, studioById } from "./gameworks";
import { isComing, publicGame } from "./launcherGamesServer";

/** The store's published games with their full pages (used by the launcher's store API and the web store). */
const site = () => process.env.APP_URL || "https://game.jace.company";
const abs = (u: string | null) => (u && u.startsWith("/") ? `${site()}${u}` : u);

/** The store's list: approved public games. */
export async function storeGames() {
  return (await approvedGames()).filter((g) => g.visibility === "public" && !g.coming);
}
async function approvedGames() {
  const rows = await launcherGameStore().byStatus("approved", 200).catch(() => []);
  const studios = new Map<string, Awaited<ReturnType<typeof studioById>>>();
  const out = await Promise.all(
    rows.map(async (g) => {
      if (g.studio_id && !studios.has(g.studio_id)) studios.set(g.studio_id, await studioById(g.studio_id).catch(() => null));
      const s = g.studio_id ? studios.get(g.studio_id) : null;
      const p = publicGame(g, { versions: await approvedVersions(g.id).catch(() => []), studio: s ? { name: s.name, slug: s.slug, logo: s.logo?.url ?? null } : null });
      return { ...p, image: abs(p.image), homepage: p.homepage || site(), published: true, visibility: g.visibility ?? "public", coming: isComing(g) };
    }),
  );
  // Nothing to download or play yet: not in the store.
  return out.filter((g) => g.latest || g.web_url || Object.keys(g.downloads ?? {}).length);
}
/** One game's page: public and unlisted games for everyone. Private games, and games not
 *  approved yet (a preview), only for their makers and the reviewer. */
export async function storeGame(id: string) {
  const g = (await approvedGames()).find((x) => x.id === id);
  if (g && g.visibility !== "private" && !g.coming) return { ...g, preview: "" };
  const { getSession } = await import("./session");
  const { canEdit, publicGame } = await import("./launcherGamesServer");
  const { isSiteOwner } = await import("./owner");
  const session = await getSession().catch(() => null);
  const row = session ? await launcherGameStore().get(id).catch(() => null) : null;
  if (!session || !row || !(isSiteOwner(session.user.id) || (await canEdit(session, row)))) return null;
  const { gameVersions } = await import("./gameworks");
  const vs = await gameVersions(row.id).catch(() => []);
  // The preview shows versions waiting for review too.
  const p = publicGame(row, { versions: vs.map((v) => ({ ...v, status: "approved" as const })), studio: null });
  const preview = isComing(row) ? `Coming ${row.released_at}: it goes public that day. Until then only its makers can see this page.` : row.status !== "approved" ? `Preview: this game is ${row.status === "pending" ? "waiting for review" : "not approved"}. Only its makers and the reviewer can see this page.` : "Private: only its makers can see this page.";
  return { ...p, image: abs(p.image), homepage: p.homepage || site(), published: true, visibility: row.visibility ?? "public", preview };
}
