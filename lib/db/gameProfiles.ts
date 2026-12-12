import "server-only";
import { supabase, usingSupabase } from "./rooms";

/** Jace Games profiles (supabase/migrations/035_game_profiles_and_publishing.sql); in memory during development without Supabase. */

export type GameProfileRow = {
  user_id: string;
  username: string;
  display_name: string;
  bio: string;
  pronouns: string;
  website: string;
  links: { label: string; url: string }[];
  avatar_path: string | null;
  banner_path: string | null;
  /** The Jace account picture (039): shown when there's no profile picture. */
  jace_picture?: string | null;
  accent: string;
  public: boolean;
  created_at: string;
  updated_at: string;
};

export interface GameProfileStore {
  get(userId: string): Promise<GameProfileRow | null>;
  byUsername(username: string): Promise<GameProfileRow | null>;
  /** Saves (creates if needed). "taken" if the username belongs to someone else. */
  save(row: Omit<GameProfileRow, "created_at" | "updated_at">): Promise<GameProfileRow | "taken">;
  search(q: string, limit: number): Promise<GameProfileRow[]>;
}

const supabaseStore: GameProfileStore = {
  async get(userId) {
    const res = await supabase().from("game_profiles").select().eq("user_id", userId).maybeSingle();
    if (res.error) throw new Error(res.error.message);
    return (res.data as GameProfileRow | null) ?? null;
  },
  async byUsername(username) {
    const res = await supabase().from("game_profiles").select().ilike("username", username.replace(/[%_\\]/g, "\\$&")).limit(1);
    if (res.error) throw new Error(res.error.message);
    return (res.data?.[0] as GameProfileRow | undefined) ?? null;
  },
  async save(row) {
    const res = await supabase().from("game_profiles").upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "user_id" }).select().single();
    if (res.error?.code === "23505") return "taken";
    if (res.error) throw new Error(res.error.message);
    return res.data as GameProfileRow;
  },
  async search(q, limit) {
    let query = supabase().from("game_profiles").select().eq("public", true);
    const needle = q.trim().replace(/[%_,()\\]/g, "");
    if (needle) query = query.or(`username.ilike.%${needle}%,display_name.ilike.%${needle}%`);
    const res = await query.order("updated_at", { ascending: false }).limit(limit);
    if (res.error) throw new Error(res.error.message);
    return res.data as GameProfileRow[];
  },
};

const g = globalThis as unknown as { __jgGameProfiles?: Map<string, GameProfileRow> };
const mem = () => (g.__jgGameProfiles ??= new Map());

const memoryStore: GameProfileStore = {
  async get(userId) {
    const r = mem().get(userId);
    return r ? structuredClone(r) : null;
  },
  async byUsername(username) {
    const r = [...mem().values()].find((x) => x.username.toLowerCase() === username.toLowerCase());
    return r ? structuredClone(r) : null;
  },
  async save(row) {
    const clash = [...mem().values()].find((x) => x.username.toLowerCase() === row.username.toLowerCase() && x.user_id !== row.user_id);
    if (clash) return "taken";
    const now = new Date().toISOString();
    const saved = { ...row, created_at: mem().get(row.user_id)?.created_at ?? now, updated_at: now };
    mem().set(row.user_id, saved);
    return structuredClone(saved);
  },
  async search(q, limit) {
    const n = q.trim().toLowerCase();
    return [...mem().values()].filter((x) => x.public && (!n || `${x.username} ${x.display_name}`.toLowerCase().includes(n))).slice(0, limit);
  },
};

export function gameProfileStore(): GameProfileStore {
  if (usingSupabase()) return supabaseStore;
  if (process.env.NODE_ENV === "production") throw new Error("Supabase must be configured in production.");
  return memoryStore;
}
