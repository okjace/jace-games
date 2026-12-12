import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { achievements, playTokens, unlocks, type Achievement } from "./db/gameworks";
import { launcherGameStore } from "./db/launcherGames";
import { canEdit, PublishError } from "./launcherGamesServer";
import type { Session } from "./session";

/**
 * Achievements. Makers list them on Gameworks. When the launcher starts a store game it asks
 * for a play key (good for 24 hours, for that player and game only) and hands it to the game
 * in the JACE_PLAY_TOKEN environment variable; the game sends it to unlock achievements.
 */
const KEY = /^[a-z0-9_-]{1,40}$/;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

export async function setAchievements(session: Session, gameId: string, list: unknown) {
  const g = await launcherGameStore().get(gameId);
  if (!g || !(await canEdit(session, g))) throw new PublishError("That game isn't yours.", 404);
  const raw = Array.isArray(list) ? list.slice(0, 100) : [];
  const seen = new Set<string>();
  const clean = raw.map((x, i) => {
    const r = (x ?? {}) as Record<string, unknown>;
    const key = String(r.key ?? "").trim().toLowerCase();
    if (!KEY.test(key)) throw new PublishError(`Achievement ${i + 1}: its ID can use a–z, 0–9, _ and - (like first_win).`);
    if (seen.has(key)) throw new PublishError(`Two achievements have the ID ${key}.`);
    seen.add(key);
    const name = String(r.name ?? "").replace(/[<>]/g, "").trim().slice(0, 60);
    if (!name) throw new PublishError(`Give achievement ${key} a name.`);
    return { game_id: g.id, key, name, description: String(r.description ?? "").replace(/[<>]/g, "").trim().slice(0, 200), hidden: r.hidden === true, sort: i };
  });
  await achievements().remove({ game_id: g.id });
  for (const a of clean) await achievements().insert(a);
  return clean;
}

/** A game's achievements, with how many players have each (and which this player has). */
export async function gameAchievements(gameId: string, userId?: string | null) {
  if (!/^[0-9a-f-]{36}$/.test(gameId)) return { achievements: [], players: 0 };
  const list = await achievements().find({ game_id: gameId }, { order: "sort", asc: true, limit: 100 });
  if (!list.length) return { achievements: [], players: 0 };
  const all = await unlocks().find({ game_id: gameId }, { limit: 100_000 });
  const players = new Set(all.map((u) => u.user_id)).size;
  const mine = new Map(all.filter((u) => userId && u.user_id === userId).map((u) => [u.key, u.unlocked_at]));
  return {
    players,
    achievements: list.map((a: Achievement) => {
      const got = mine.get(a.key) ?? null;
      const secret = a.hidden && !got;
      return {
        key: secret ? "" : a.key,
        name: secret ? "Hidden achievement" : a.name,
        description: secret ? "Keep playing to find out." : a.description,
        hidden: a.hidden,
        percent: players ? Math.round((all.filter((u) => u.key === a.key).length / players) * 100) : 0,
        unlocked_at: got,
      };
    }),
  };
}

/** The launcher asks for a play key when it starts a store game. */
export async function startPlay(session: Session, gameId: string) {
  const g = await launcherGameStore().get(gameId);
  if (!g || g.status !== "approved") throw new PublishError("That game isn't in the store.", 404);
  const token = `jgp_${randomBytes(24).toString("base64url")}`;
  await playTokens().insert({ token_hash: hash(token), user_id: session.user.id, game_id: g.id, expires_at: new Date(Date.now() + 86_400_000).toISOString() });
  return { token, game: g.id, api: "https://game.jace.company/api/play" };
}

async function fromToken(auth: string | null) {
  const t = (auth ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!t.startsWith("jgp_") || t.length > 100) throw new PublishError("Send the play key (JACE_PLAY_TOKEN) as: Authorization: Bearer <key>", 401);
  const row = await playTokens().one({ token_hash: hash(t) });
  if (!row || row.expires_at < new Date().toISOString()) throw new PublishError("That play key has expired. Start the game from the launcher again.", 401);
  return row;
}

/** The game unlocks an achievement (unlocking one twice is fine). */
export async function unlock(auth: string | null, key: unknown) {
  const p = await fromToken(auth);
  const k = String(key ?? "").trim().toLowerCase();
  const a = await achievements().one({ game_id: p.game_id, key: k });
  if (!a) throw new PublishError(`This game has no achievement with the ID ${k}. Add it on Gameworks first.`, 404);
  const have = await unlocks().one({ user_id: p.user_id, game_id: p.game_id, key: k });
  if (!have) await unlocks().insert({ user_id: p.user_id, game_id: p.game_id, key: k });
  return { unlocked: k, new: !have, name: a.name };
}

/** The game asks what this player has. */
export async function mine(auth: string | null) {
  const p = await fromToken(auth);
  return gameAchievements(p.game_id, p.user_id);
}
