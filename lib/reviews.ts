import "server-only";
import { reviews, votes, type Review } from "./db/gameworks";
import { launcherGameStore } from "./db/launcherGames";
import { CATALOG } from "./launcherCatalog";
import { PublishError, canEdit } from "./launcherGamesServer";
import { getUserInfo } from "./jace";
import { emailUser } from "./email";
import { isSiteOwner } from "./owner";
import type { Session } from "./session";

/** Store reviews: 1–5 stars, text, the reviewer's computer, how long they played, helpful votes and a developer reply. */

const short = (v: unknown, n: number) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const GAME_ID = /^[a-z0-9-]{2,64}$/;

async function gameOf(id: string) {
  if (!GAME_ID.test(id)) return null;
  const pub = /^[0-9a-f-]{36}$/.test(id) ? await launcherGameStore().get(id).catch(() => null) : null;
  if (pub && pub.status === "approved") return { kind: "published" as const, row: pub };
  return CATALOG.some((c) => c.id === id) ? { kind: "catalog" as const, row: null } : null;
}

const out = (r: Review, mine: Set<string>) => ({
  id: r.id, username: r.username, picture: r.picture, stars: r.stars, body: r.body, recommended: r.recommended, specs: r.specs, playtime_minutes: r.playtime_minutes,
  version: r.version, source: r.source, helpful: r.helpful, voted: mine.has(r.id), reply: r.reply, created_at: r.created_at, edited: r.updated_at !== r.created_at,
});

export async function listReviews(gameId: string, session: Session | null, sort: string) {
  const all = (await reviews().find({ game_id: gameId, hidden: false }, { limit: 2000 })).sort((a, b) =>
    sort === "helpful" ? b.helpful - a.helpful : sort === "high" ? b.stars - a.stars : sort === "low" ? a.stars - b.stars : b.created_at.localeCompare(a.created_at),
  );
  const mine = new Set(session ? (await votes().find({ user_id: session.user.id }, { limit: 5000 })).map((v) => v.review_id) : []);
  const counts = [1, 2, 3, 4, 5].map((s) => all.filter((r) => r.stars === s).length);
  const own = session ? all.find((r) => r.user_id === session.user.id) : undefined;
  const game = await gameOf(gameId);
  return {
    count: all.length,
    average: all.length ? Math.round((all.reduce((n, r) => n + r.stars, 0) / all.length) * 10) / 10 : 0,
    counts,
    recommended: all.filter((r) => r.recommended).length,
    reviews: all.slice(0, 100).map((r) => out(r, mine)),
    mine: own ? out(own, mine) : null,
    can_reply: !!(session && game?.row && (await canEdit(session, game.row))),
    owner: isSiteOwner(session?.user.id),
  };
}

export async function saveReview(session: Session, gameId: string, b: Record<string, unknown>, source: "web" | "launcher") {
  const game = await gameOf(gameId);
  if (!game) throw new PublishError("That game isn't in the store.", 404);
  if (game.row && (await canEdit(session, game.row))) throw new PublishError("You can't review your own game.", 403);
  const info = await getUserInfo(session.token).catch(() => null);
  if (!info || info.banned || info.muted) throw new PublishError("Your Jace account can't post reviews right now.", 403);
  const stars = Math.round(Number(b.stars));
  if (!(stars >= 1 && stars <= 5)) throw new PublishError("Pick 1 to 5 stars.");
  const body = short(b.body, 3000);
  const s = (b.specs ?? {}) as Record<string, unknown>;
  const patch = {
    stars, body, recommended: b.recommended !== false,
    specs: Object.fromEntries((["os", "cpu", "memory", "gpu"] as const).map((k) => [k, short(s[k], 80)]).filter(([, v]) => v)),
    playtime_minutes: Math.max(0, Math.min(10_000_000, Math.round(Number(b.playtime_minutes) || 0))),
    version: short(b.version, 40), source, username: info.username, picture: info.picture, updated_at: new Date().toISOString(),
  };
  const old = await reviews().one({ game_id: gameId, user_id: session.user.id });
  if (old) await reviews().update({ id: old.id }, patch);
  else {
    await reviews().insert({ ...patch, game_id: gameId, user_id: session.user.id });
    if (game.row) emailUser(game.row.owner_id, "moderation", { subject: `New ${stars}-star review of ${game.row.name}`, heading: "⭐ a new review", message: `${info.username} gave ${game.row.name} ${stars} star${stars === 1 ? "" : "s"}.${body ? `\n\n"${body.slice(0, 300)}"` : ""}`, button: { label: "See it", url: `https://game.jace.company/store/${gameId}` } });
  }
}

export async function deleteReview(session: Session, id: string) {
  const r = await reviews().one({ id });
  if (!r) return;
  if (r.user_id === session.user.id) await reviews().remove({ id });
  else if (isSiteOwner(session.user.id)) await reviews().update({ id }, { hidden: true });
  else throw new PublishError("That review isn't yours.", 403);
}

export async function voteHelpful(session: Session, id: string) {
  const r = await reviews().one({ id });
  if (!r || r.user_id === session.user.id) return;
  const had = await votes().one({ review_id: id, user_id: session.user.id });
  if (had) await votes().remove({ review_id: id, user_id: session.user.id });
  else await votes().insert({ review_id: id, user_id: session.user.id });
  await reviews().update({ id }, { helpful: (await votes().find({ review_id: id }, { limit: 100_000 })).length });
}

export async function replyToReview(session: Session, id: string, text: unknown) {
  const r = await reviews().one({ id });
  const game = r && (await gameOf(r.game_id));
  if (!r || !game?.row || !(await canEdit(session, game.row))) throw new PublishError("Only the game's developer can reply.", 403);
  const reply = short(text, 1500);
  await reviews().update({ id }, { reply });
  if (reply) emailUser(r.user_id, "moderation", { subject: `The developer of ${game.row.name} replied to your review`, heading: "💬 a reply", message: reply.slice(0, 500), button: { label: "See it", url: `https://game.jace.company/store/${r.game_id}` } });
}
