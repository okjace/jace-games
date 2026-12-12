import "server-only";
import { supabase, usingSupabase } from "./rooms";

/** Gameworks tables (supabase/migrations/036_gameworks.sql), with an in-memory stand-in for local development. */

export type FileRef = { key: string; url: string };
/** A zip can say which program inside it starts the game, and a script to run once before the first play. */
export type VersionFile = FileRef & { name: string; size: number; sha256: string; start?: string; first_run?: string };
export type Os = "windows" | "macos" | "linux";

export type Studio = { id: string; slug: string; name: string; about: string; website: string; logo: FileRef | null; created_by: string; created_at: string };
export type StudioMember = { studio_id: string; user_id: string; username: string; role: "owner" | "admin" | "member"; accepted: boolean; created_at: string };
export type Upload = { key: string; owner: string; uploaded_by: string; kind: "game" | "media"; store: "r2" | "blob"; url: string; name: string; size: number; upload_id: string | null; status: "uploading" | "done"; game_id: string | null; version_id: string | null; created_at: string };
export type Version = { id: string; game_id: string; version: string; changelog: string; files: Partial<Record<Os, VersionFile>>; total_bytes: number; status: "pending" | "approved" | "rejected"; review_note: string; created_at: string };
export type StorageRequest = { id: string; owner: string; requested_by: string; gb: number; reason: string; status: "pending" | "approved" | "denied"; created_at: string };

export type Review = {
  id: string; game_id: string; user_id: string; username: string; picture: string | null; stars: number; body: string; recommended: boolean;
  specs: { os?: string; cpu?: string; memory?: string; gpu?: string }; playtime_minutes: number; version: string; source: "web" | "launcher";
  helpful: number; reply: string; hidden: boolean; created_at: string; updated_at: string;
};
export type Vote = { review_id: string; user_id: string };

type Where = Record<string, string | number | boolean | null>;
export interface Table<T> {
  insert(row: Partial<T>): Promise<T>;
  find(where: Where, opts?: { order?: keyof T & string; asc?: boolean; limit?: number }): Promise<T[]>;
  one(where: Where): Promise<T | null>;
  update(where: Where, patch: Partial<T>): Promise<void>;
  remove(where: Where): Promise<void>;
}

const check = <X>(r: { data: X; error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};

/* eslint-disable @typescript-eslint/no-explicit-any -- a generic table over the Supabase client */
function sbTable<T>(name: string): Table<T> {
  const from = () => supabase().from(name) as any;
  const eq = (q: any, w: Where): any => Object.entries(w).reduce((acc, [k, v]) => (v === null ? acc.is(k, null) : acc.eq(k, v)), q);
  return {
    async insert(row) {
      return check(await from().insert(row).select().single()) as T;
    },
    async find(where, o = {}) {
      let q = eq(from().select(), where);
      if (o.order) q = q.order(o.order, { ascending: !!o.asc });
      return check(await q.limit(o.limit ?? 500)) as T[];
    },
    async one(where) {
      return (check(await eq(from().select(), where).maybeSingle()) as T | null) ?? null;
    },
    async update(where, patch) {
      check(await eq(from().update(patch), where));
    },
    async remove(where) {
      check(await eq(from().delete(), where));
    },
  };
}

/* eslint-enable @typescript-eslint/no-explicit-any */
const g = globalThis as unknown as { __jgGameworks?: Record<string, Record<string, unknown>[]> };
function memTable<T>(name: string, defaults: () => Partial<T>): Table<T> {
  const rows = () => ((g.__jgGameworks ??= {})[name] ??= []) as T[];
  const match = (r: T, w: Where) => Object.entries(w).every(([k, v]) => (r as Record<string, unknown>)[k] === v);
  return {
    async insert(row) {
      const r = { ...defaults(), ...structuredClone(row) } as T;
      rows().push(r);
      return structuredClone(r);
    },
    async find(where, o = {}) {
      const list = rows().filter((r) => match(r, where));
      if (o.order) list.sort((a, b) => String((a as Record<string, unknown>)[o.order!]).localeCompare(String((b as Record<string, unknown>)[o.order!])) * (o.asc ? 1 : -1));
      return structuredClone(list.slice(0, o.limit ?? 500));
    },
    async one(where) {
      const r = rows().find((x) => match(x, where));
      return r ? structuredClone(r) : null;
    },
    async update(where, patch) {
      for (const r of rows()) if (match(r, where)) Object.assign(r as object, structuredClone(patch));
    },
    async remove(where) {
      const keep = rows().filter((r) => !match(r, where));
      rows().length = 0;
      rows().push(...keep);
    },
  };
}

function table<T>(name: string, defaults: () => Partial<T>): () => Table<T> {
  return () => {
    if (usingSupabase()) return sbTable<T>(name);
    if (process.env.NODE_ENV === "production") throw new Error("Supabase must be configured in production.");
    return memTable<T>(name, defaults);
  };
}
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();

export const studios = table<Studio>("studios", () => ({ id: id(), about: "", website: "", logo: null, created_at: now() }));
export const members = table<StudioMember>("studio_members", () => ({ role: "member", accepted: false, username: "", created_at: now() }));
export const uploads = table<Upload>("game_uploads", () => ({ store: "r2", url: "", status: "uploading", upload_id: null, game_id: null, version_id: null, size: 0, name: "", created_at: now() }));
export const versions = table<Version>("game_versions", () => ({ id: id(), changelog: "", files: {}, total_bytes: 0, status: "pending", review_note: "", created_at: now() }));
export const storageRequests = table<StorageRequest>("storage_requests", () => ({ id: id(), reason: "", status: "pending", created_at: now() }));

export const reviews = table<Review>("game_reviews", () => ({ id: id(), body: "", recommended: true, specs: {}, playtime_minutes: 0, version: "", source: "web", helpful: 0, reply: "", hidden: false, picture: null, created_at: now(), updated_at: now() }));
export const votes = table<Vote>("review_votes", () => ({}));

export type Achievement = { game_id: string; key: string; name: string; description: string; hidden: boolean; sort: number };
export type Unlock = { user_id: string; game_id: string; key: string; unlocked_at: string };
export type PlayToken = { token_hash: string; user_id: string; game_id: string; expires_at: string };
export const achievements = table<Achievement>("game_achievements", () => ({ description: "", hidden: false, sort: 0 }));
export const unlocks = table<Unlock>("player_achievements", () => ({ unlocked_at: now() }));
export const playTokens = table<PlayToken>("play_tokens", () => ({}));

/** Counts a download (one row update; the memory store keeps its own count). */
export async function bumpDownloads(gameId: string) {
  if (usingSupabase()) await supabase().rpc("bump_game_downloads", { gid: gameId });
}
