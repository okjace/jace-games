import "server-only";
import { supabase, usingSupabase } from "./rooms";

/** Games published to the Jace Games Launcher's store (supabase/migrations/035_game_profiles_and_publishing.sql). */

export type Rating = "everyone" | "teen" | "violent" | "mature";
export type GameStatus = "pending" | "approved" | "rejected" | "removed";
export type LauncherGameRow = {
  id: string;
  owner_id: string;
  owner_name: string;
  name: string;
  description: string;
  genre: string;
  rating: Rating;
  answers: Record<string, boolean>;
  image_path: string | null;
  homepage: string;
  web_url: string;
  downloads: Partial<Record<"windows" | "macos" | "linux", string>>;
  status: GameStatus;
  review_note: string;
  // Gameworks (036_gameworks.sql): the store page.
  studio_id: string | null;
  tagline: string;
  long_description: string;
  tags: string[];
  languages: string[];
  video: { kind: "upload"; key: string; url: string } | { kind: "youtube"; id: string } | null;
  screenshots: { key: string; url: string }[];
  features: Record<string, boolean>;
  requirements: Partial<Record<"windows" | "macos" | "linux", { os?: string; cpu?: string; memory?: string; storage?: string; gpu?: string }>>;
  released_at: string | null;
  /** public: in the store · unlisted: anyone with the link · private: only its makers (037). */
  visibility: "public" | "unlisted" | "private";
  /** Hidden until released_at, then public (038). */
  public_on_release: boolean;
  download_count: number;
  created_at: string;
  updated_at: string;
};
export type NewLauncherGame = Omit<LauncherGameRow, "id" | "created_at" | "updated_at" | "status" | "review_note" | "download_count">;

export interface LauncherGameStore {
  create(g: NewLauncherGame): Promise<LauncherGameRow>;
  get(id: string): Promise<LauncherGameRow | null>;
  update(id: string, patch: Partial<LauncherGameRow>): Promise<LauncherGameRow | null>;
  remove(id: string): Promise<void>;
  byOwner(ownerId: string): Promise<LauncherGameRow[]>;
  byStudio(studioId: string): Promise<LauncherGameRow[]>;
  byStatus(status: GameStatus, limit: number): Promise<LauncherGameRow[]>;
}

const T = "launcher_games";
const check = <X>(res: { data: X; error: { message: string } | null }) => {
  if (res.error) throw new Error(res.error.message);
  return res.data;
};

const supabaseStore: LauncherGameStore = {
  async create(g) {
    return check(await supabase().from(T).insert(g).select().single()) as LauncherGameRow;
  },
  async get(id) {
    return (check(await supabase().from(T).select().eq("id", id).maybeSingle()) as LauncherGameRow | null) ?? null;
  },
  async update(id, patch) {
    return (check(await supabase().from(T).update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id).select().maybeSingle()) as LauncherGameRow | null) ?? null;
  },
  async remove(id) {
    check(await supabase().from(T).delete().eq("id", id));
  },
  async byOwner(ownerId) {
    return check(await supabase().from(T).select().eq("owner_id", ownerId).order("updated_at", { ascending: false }).limit(50)) as LauncherGameRow[];
  },
  async byStudio(studioId) {
    return check(await supabase().from(T).select().eq("studio_id", studioId).order("updated_at", { ascending: false }).limit(100)) as LauncherGameRow[];
  },
  async byStatus(status, limit) {
    return check(await supabase().from(T).select().eq("status", status).order("updated_at", { ascending: status === "pending" }).limit(limit)) as LauncherGameRow[];
  },
};

const g = globalThis as unknown as { __jgLauncherGames?: Map<string, LauncherGameRow> };
const mem = () => (g.__jgLauncherGames ??= new Map());

const memoryStore: LauncherGameStore = {
  async create(x) {
    const now = new Date().toISOString();
    const row: LauncherGameRow = { ...structuredClone(x), id: crypto.randomUUID(), status: "pending", review_note: "", download_count: 0, created_at: now, updated_at: now };
    mem().set(row.id, row);
    return structuredClone(row);
  },
  async get(id) {
    const r = mem().get(id);
    return r ? structuredClone(r) : null;
  },
  async update(id, patch) {
    const r = mem().get(id);
    if (!r) return null;
    const next = { ...r, ...structuredClone(patch), updated_at: new Date().toISOString() };
    mem().set(id, next);
    return structuredClone(next);
  },
  async remove(id) {
    mem().delete(id);
  },
  async byOwner(ownerId) {
    return [...mem().values()].filter((r) => r.owner_id === ownerId).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((r) => structuredClone(r));
  },
  async byStudio(studioId) {
    return [...mem().values()].filter((r) => r.studio_id === studioId).map((r) => structuredClone(r));
  },
  async byStatus(status, limit) {
    return [...mem().values()].filter((r) => r.status === status).slice(0, limit).map((r) => structuredClone(r));
  },
};

export function launcherGameStore(): LauncherGameStore {
  if (usingSupabase()) return supabaseStore;
  if (process.env.NODE_ENV === "production") throw new Error("Supabase must be configured in production.");
  return memoryStore;
}
