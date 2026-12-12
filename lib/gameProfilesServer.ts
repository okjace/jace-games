import "server-only";
import { gameProfileStore, type GameProfileRow } from "./db/gameProfiles";
import { UPLOAD_PATH } from "./live/media";
import type { Session } from "./session";

/**
 * Jace Games profiles: picture, banner, display name, @username, bio, pronouns,
 * website and links. Everyone gets one the first time they look (made from their
 * Jace username); they're public unless turned off.
 */

export class ProfileError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

const RESERVED = new Set(["admin", "jace", "support", "help", "moderator", "staff", "official", "settings", "profile", "publish", "games", "live"]);
const media = (path: string | null) => (path ? `/api/live/media/${path}` : null);

export type ProfileView = {
  username: string;
  displayName: string;
  bio: string;
  pronouns: string;
  website: string;
  links: { label: string; url: string }[];
  avatar: string | null;
  banner: string | null;
  accent: string;
  public: boolean;
  joined: string;
};

export function viewOf(row: GameProfileRow, jacePicture: string | null = null): ProfileView {
  return {
    username: row.username,
    displayName: row.display_name || row.username,
    bio: row.bio,
    pronouns: row.pronouns,
    website: row.website,
    links: row.links ?? [],
    avatar: media(row.avatar_path) ?? jacePicture ?? row.jace_picture ?? null,
    banner: media(row.banner_path),
    accent: row.accent,
    public: row.public,
    joined: row.created_at,
  };
}

const cleanName = (s: string) => s.toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 20);

/** Your profile, made the first time (username from your Jace name, with a number if it's taken). */
export async function myProfile(session: Session): Promise<GameProfileRow> {
  const store = gameProfileStore();
  const have = await store.get(session.user.id);
  if (have) {
    // Keep the Jace picture current, so the public profile can show it.
    const pic = session.user.picture ?? null;
    if ((have.jace_picture ?? null) !== pic) {
      const { created_at, updated_at, ...rest } = have;
      void created_at;
      void updated_at;
      const saved = await store.save({ ...rest, jace_picture: pic }).catch(() => null);
      if (saved && saved !== "taken") return saved;
    }
    return have;
  }
  let base = cleanName(session.user.username);
  if (base.length < 3 || RESERVED.has(base)) base = `player${base}`.slice(0, 20).padEnd(3, "0");
  for (let i = 0; i < 20; i++) {
    const username = i === 0 ? base : `${base.slice(0, 16)}${Math.floor(1000 + Math.random() * 9000)}`;
    const saved = await store.save({
      user_id: session.user.id,
      username,
      display_name: session.user.displayName || session.user.username,
      bio: "",
      pronouns: "",
      website: "",
      links: [],
      avatar_path: null,
      banner_path: null,
      jace_picture: session.user.picture ?? null,
      accent: "",
      public: true,
    });
    if (saved !== "taken") return saved;
  }
  throw new ProfileError("Couldn't make your profile. Try again.", 500);
}

function httpsUrl(v: unknown, what: string): string {
  if (v === undefined || v === null || v === "") return "";
  const s = String(v).trim().slice(0, 200);
  let u: URL;
  try {
    u = new URL(/^[a-z]+:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    throw new ProfileError(`${what} isn't a valid link.`);
  }
  if (u.protocol !== "https:") throw new ProfileError(`${what} must start with https://`);
  return u.toString();
}

function ownUpload(v: unknown, userId: string): string | null {
  if (v === null || v === "") return null;
  const path = String(v);
  const folder = userId.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64);
  if (!UPLOAD_PATH.test(path) || !path.startsWith(`${folder}/`)) throw new ProfileError("That picture isn't one of your uploads.");
  return path;
}

/** Saves changes to your profile. Only the fields sent change. */
export async function saveProfile(session: Session, body: Record<string, unknown>): Promise<GameProfileRow> {
  const cur = await myProfile(session);
  const next = { ...cur };
  if (body.username !== undefined) {
    const u = String(body.username).trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,20}$/.test(u)) throw new ProfileError("Usernames are 3 to 20 letters, numbers, _ or .");
    if (RESERVED.has(u)) throw new ProfileError("That username is reserved.");
    next.username = u;
  }
  if (body.displayName !== undefined) next.display_name = String(body.displayName).replace(/[<>]/g, "").trim().slice(0, 32);
  if (body.bio !== undefined) next.bio = String(body.bio).replace(/[<>]/g, "").trim().slice(0, 300);
  if (body.pronouns !== undefined) next.pronouns = String(body.pronouns).replace(/[<>]/g, "").trim().slice(0, 24);
  if (body.website !== undefined) next.website = httpsUrl(body.website, "Your website");
  if (body.links !== undefined) {
    if (!Array.isArray(body.links)) throw new ProfileError("Links must be a list.");
    next.links = body.links
      .slice(0, 5)
      .map((l, i) => {
        const o = (l ?? {}) as { label?: unknown; url?: unknown };
        const url = httpsUrl(o.url, `Link ${i + 1}`);
        return { label: String(o.label ?? "").replace(/[<>]/g, "").trim().slice(0, 24) || new URL(url || "https://x").hostname, url };
      })
      .filter((l) => l.url);
  }
  if (body.avatar !== undefined) next.avatar_path = ownUpload(body.avatar, session.user.id);
  if (body.banner !== undefined) next.banner_path = ownUpload(body.banner, session.user.id);
  if (body.accent !== undefined) {
    const a = String(body.accent);
    if (a && !/^#[0-9a-f]{6}$/i.test(a)) throw new ProfileError("Pick a color.");
    next.accent = a.toLowerCase();
  }
  if (body.public !== undefined) next.public = body.public === true;
  const saved = await gameProfileStore().save(next);
  if (saved === "taken") throw new ProfileError("That username is taken.", 409);
  return saved;
}
