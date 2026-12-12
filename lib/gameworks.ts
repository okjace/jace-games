import "server-only";
import { randomBytes } from "crypto";
import { members, storageRequests, studios, uploads, versions, type FileRef, type Os, type Studio, type Upload, type Version, type VersionFile } from "./db/gameworks";
import { emailUser, siteEmail } from "./email";
import { getUserInfo } from "./jace";
import { PublishError } from "./launcherGamesServer";
import { isSiteOwner } from "./owner";
import { del as blobDel, head as blobHead } from "@vercel/blob";
import * as r2 from "./r2";
import type { Session } from "./session";

/**
 * Gameworks: publishing with uploaded files (Cloudflare R2), versions and studios.
 * Storage costs money, so the limits below keep the bill under about $17 a month.
 */

export const GB = 1024 ** 3;
export const LIMITS = {
  /** Each screenshot, video, logo or other media file. */
  media: 1 * GB,
  /** One version's files (all systems together). */
  version: 250 * GB,
  /** All versions of one game. */
  game: 470 * GB,
  /** Everything one account or studio stores (more on request). */
  owner: 650 * GB,
  /** The whole site (R2 charges $0.015 per GB each month): 1 TB ≈ $15. */
  site: () => Number(process.env.R2_LIMIT_GB || 1000) * GB,
};
const BLOB_MAX = 100 * 1024 * 1024;
const BLOB_LIMIT = () => Number(process.env.VERCEL_BLOB_LIMIT_GB || 4) * GB;
const GAME_FILE = /\.(zip|exe|msi|dmg|pkg|appimage|deb|rpm|tar\.gz|tar\.xz|7z)$/i;
const MEDIA_FILE = /\.(png|jpe?g|webp|gif|mp4|webm)$/i;
export const OSES: Os[] = ["windows", "macos", "linux"];

/* ---------------- Account checks ---------------- */

export type Checks = { email: boolean; twoFactor: boolean; goodStanding: boolean; ok: boolean };
export async function accountChecks(session: Session): Promise<Checks> {
  const info = await getUserInfo(session.token).catch(() => null);
  const email = !!info?.email_verified;
  const twoFactor = !!info?.two_factor;
  const goodStanding = !!info && !info.banned && !info.muted;
  return { email, twoFactor, goodStanding, ok: email && twoFactor && goodStanding };
}
export async function requireChecks(session: Session) {
  const c = await accountChecks(session);
  if (!c.goodStanding) throw new PublishError("Your Jace account can't publish right now.", 403);
  if (!c.email) throw new PublishError("Add and confirm an email on your Jace account first.", 403);
  if (!c.twoFactor) throw new PublishError("Turn on 2FA (an authenticator app or email codes) on your Jace account first.", 403);
}

/* ---------------- Who publishes: you, or a studio ---------------- */

export const userOwner = (s: Session) => `user:${s.user.id}`;
/** The owner key for publishing as yourself (no studio) or as a studio you run (owner/admin). */
export async function ownerFor(session: Session, studioId: unknown): Promise<{ owner: string; studio: Studio | null }> {
  if (!studioId) return { owner: userOwner(session), studio: null };
  const studio = await studios().one({ id: String(studioId) });
  const m = studio && (await members().one({ studio_id: studio.id, user_id: session.user.id }));
  if (!studio || !m || !m.accepted || m.role === "member") throw new PublishError("You can only publish for studios you're an owner or admin of.", 403);
  return { owner: `studio:${studio.id}`, studio };
}

/* ---------------- Storage use ---------------- */

const sum = (list: Upload[]) => list.reduce((n, u) => n + Number(u.size || 0), 0);
export async function ownerLimit(owner: string) {
  const ok = await storageRequests().find({ owner, status: "approved" });
  return Math.max(LIMITS.owner, ...ok.map((r) => r.gb * GB));
}
export async function usage(owner: string) {
  const [used, limit] = await Promise.all([uploads().find({ owner }, { limit: 100_000 }).then(sum), ownerLimit(owner)]);
  return { used, limit };
}

/* ---------------- Uploads (straight from the browser to R2, in parts) ---------------- */

const PART_MIN = 64 * 1024 * 1024;
const partSize = (size: number) => Math.max(PART_MIN, Math.ceil(size / 9_000 / (1024 * 1024)) * 1024 * 1024);
const safeName = (n: string) => n.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-120) || "file";

export async function beginUpload(session: Session, body: Record<string, unknown>) {
  await requireChecks(session);
  const kind = body.kind === "game" ? "game" : "media";
  const name = String(body.name ?? "").slice(0, 200);
  const size = Math.floor(Number(body.size));
  if (!name || !(size > 0)) throw new PublishError("Pick a file.");
  if (kind === "game" && !GAME_FILE.test(name)) throw new PublishError("Game files can be .zip, .exe, .msi, .dmg, .pkg, .AppImage, .deb, .rpm, .tar.gz, .tar.xz or .7z.");
  if (kind === "media" && !MEDIA_FILE.test(name)) throw new PublishError("Pictures can be PNG, JPG, WebP or GIF; videos MP4 or WebM.");
  if (kind === "media" && size > LIMITS.media) throw new PublishError("Pictures and videos can be up to 1 GB each.");
  if (kind === "game" && size > LIMITS.version) throw new PublishError("A version's files can be up to 250 GB.");
  const { owner } = await ownerFor(session, body.studio);
  const { used, limit } = await usage(owner);
  if (used + size > limit) throw new PublishError(`That would go over your ${Math.round(limit / GB)} GB of storage (${(used / GB).toFixed(1)} GB used). Delete old files or ask for more.`, 413);
  if (kind === "game" && body.game) {
    const gameUsed = sum(await uploads().find({ game_id: String(body.game) }, { limit: 100_000 }));
    if (gameUsed + size > LIMITS.game) throw new PublishError("All versions of one game can be up to 470 GB. Delete an old version first.", 413);
  }
  const site = sum(await uploads().find({}, { limit: 1_000_000 }));
  if (site + size > LIMITS.site()) throw new PublishError("Jace Games' storage is full right now. Try again later.", 507);
  if ((await uploads().find({ uploaded_by: session.user.id, status: "uploading" })).length >= 10) throw new PublishError("Finish your other uploads first.", 429);

  const key = `${owner.replace(":", "-")}/${randomBytes(12).toString("hex")}/${safeName(name)}`;
  const type = /\.mp4$/i.test(name) ? "video/mp4" : /\.webm$/i.test(name) ? "video/webm" : /\.png$/i.test(name) ? "image/png" : /\.jpe?g$/i.test(name) ? "image/jpeg" : /\.webp$/i.test(name) ? "image/webp" : /\.gif$/i.test(name) ? "image/gif" : "application/octet-stream";
  // Small pictures and videos go in Vercel Blob while it has room (Pro includes about 5 GB); the rest on R2 (free downloads).
  if (kind === "media" && size <= BLOB_MAX && process.env.BLOB_READ_WRITE_TOKEN) {
    const blobUsed = sum(await uploads().find({ store: "blob" }, { limit: 100_000 }));
    if (blobUsed + size <= BLOB_LIMIT()) {
      await uploads().insert({ key, owner, uploaded_by: session.user.id, kind, name, size, store: "blob", status: "uploading", game_id: body.game ? String(body.game) : null });
      return { key, store: "blob" as const, type };
    }
  }
  if (!r2.r2Ready()) throw new PublishError("Uploads aren't switched on yet.", 503);
  // Up to 5 GB goes in one piece; bigger files in parts.
  const single = size <= 5 * 1024 ** 3;
  const uploadId = single ? r2.SINGLE : await r2.startUpload(key, type);
  await uploads().insert({ key, owner, uploaded_by: session.user.id, kind, name, size, upload_id: uploadId, status: "uploading", game_id: body.game ? String(body.game) : null });
  const part = single ? size : partSize(size);
  return { key, store: "r2" as const, partSize: part, parts: Math.ceil(size / part) };
}

async function myUpload(session: Session, key: string) {
  const u = await uploads().one({ key });
  if (!u || u.uploaded_by !== session.user.id) throw new PublishError("That upload isn't yours.", 404);
  return u;
}
/** Signed links for some parts (asked for in batches as the upload goes). */
export async function partLinks(session: Session, key: string, parts: unknown) {
  const u = await myUpload(session, key);
  if (u.status !== "uploading" || !u.upload_id) throw new PublishError("That upload is already finished.");
  const list = (Array.isArray(parts) ? parts : []).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 10_000).slice(0, 50);
  if (u.upload_id === r2.SINGLE) return { 1: r2.fileUrl(key) };
  return Object.fromEntries(list.map((n) => [n, r2.partUrl(key, u.upload_id!, n)]));
}
/** Is the whole file in R2? Then it's done. */
async function checkArrived(u: Awaited<ReturnType<typeof myUpload>>) {
  const key = u.key;
  const real = await r2.sizeOf(key);
  if (real === null || real !== Number(u.size)) {
    console.error("R2 upload incomplete", key, real, u.size);
    await r2.removeFile(key);
    await uploads().remove({ key });
    throw new PublishError(real === null ? "The file didn't reach storage. Try again." : "The upload didn't arrive whole. Try again.");
  }
  await uploads().update({ key }, { status: "done", upload_id: null, url: r2.publicUrl(key) });
  return fileOf({ ...u, status: "done", url: r2.publicUrl(key) });
}
/** Vercel Blob: may this person upload to this path right now? (the Blob upload token handshake) */
export async function blobAllowed(session: Session, key: string) {
  const u = await myUpload(session, key);
  if (u.store !== "blob" || u.status !== "uploading") throw new PublishError("That upload isn't waiting.");
  return { maximumSizeInBytes: Number(u.size), addRandomSuffix: false, allowedContentTypes: ["image/*", "video/mp4", "video/webm"] };
}
export async function finishUpload(session: Session, key: string, parts: unknown, blobUrl?: unknown) {
  const u = await myUpload(session, key);
  if (u.status === "done") return fileOf(u);
  if (u.store === "blob") {
    const b = typeof blobUrl === "string" ? await blobHead(blobUrl).catch(() => null) : null;
    if (!b || b.pathname !== key || b.size !== Number(u.size)) {
      if (b) await blobDel(b.url).catch(() => {});
      await uploads().remove({ key });
      throw new PublishError("The upload didn't arrive whole. Try again.");
    }
    await uploads().update({ key }, { status: "done", url: b.url });
    return fileOf({ ...u, status: "done", url: b.url });
  }
  if (u.upload_id === r2.SINGLE) {
    void parts;
    return checkArrived(u);
  }
  // The browser's ETags when it could read them; otherwise ask R2 (the bucket's CORS may hide them).
  const sent = (Array.isArray(parts) ? parts : []).map((p) => ({ part: Number((p as { part?: unknown }).part), etag: String((p as { etag?: unknown }).etag ?? "") }));
  const expected = Math.ceil(Number(u.size) / partSize(Number(u.size)));
  let list = sent.filter((p) => p.part > 0 && p.etag);
  if (list.length < expected) {
    const r = await r2.listParts(key, u.upload_id!);
    list = r.parts;
    if (!list.length) {
      console.error("R2 ListParts", key, r.said);
      throw new PublishError(`The file's pieces couldn't be found in storage (${r.said.slice(0, 120)}). Try again.`);
    }
  }
  await r2.finishUpload(key, u.upload_id!, list);
  return checkArrived(u);
}
export async function cancelUpload(session: Session, key: string) {
  const u = await myUpload(session, key);
  if (u.upload_id) await r2.abortUpload(key, u.upload_id);
  if (!u.version_id) await deleteFiles([key]);
}
const urlOf = (u: Upload) => u.url || r2.publicUrl(u.key);
const fileOf = (u: Upload) => ({ key: u.key, url: urlOf(u), name: u.name, size: Number(u.size) });

/** Checks a finished upload belongs to this owner (and is the right kind). */
export async function ownedFile(owner: string, key: unknown, kind: "game" | "media"): Promise<Upload> {
  const u = typeof key === "string" ? await uploads().one({ key }) : null;
  if (!u || u.owner !== owner || u.kind !== kind || u.status !== "done") throw new PublishError("One of the files isn't one of your finished uploads.");
  return u;
}
export const mediaRef = (u: Upload): FileRef => ({ key: u.key, url: urlOf(u) });

/** Uploads nobody finished or used, after a day (the cleanup cron). */
export async function cleanupUploads() {
  const old = Date.now() - 86_400_000;
  for (const u of await uploads().find({ status: "uploading" }, { limit: 1000 })) {
    if (Date.parse(u.created_at) > old) continue;
    if (u.upload_id) await r2.abortUpload(u.key, u.upload_id);
    await deleteFiles([u.key]);
  }
}
/** Deletes files (game deleted, version deleted, picture replaced). */
export async function deleteFiles(keys: string[]) {
  for (const key of keys) {
    const u = await uploads().one({ key });
    if (u?.store === "blob") {
      if (u.url) await blobDel(u.url).catch(() => {});
    } else await r2.removeFile(key);
    await uploads().remove({ key });
  }
}

/* ---------------- Versions ---------------- */

const SHA = /^[a-f0-9]{64}$/i;
export async function addVersion(session: Session, game: { id: string; name: string; owner: string }, body: Record<string, unknown>) {
  await requireChecks(session);
  const version = String(body.version ?? "").replace(/[<>]/g, "").trim().slice(0, 40);
  if (!version) throw new PublishError("Give the version a number or name (like 1.0).");
  if ((await versions().find({ game_id: game.id })).some((v) => v.version === version)) throw new PublishError(`Version ${version} already exists.`);
  const changelog = String(body.changelog ?? "").replace(/[<>]/g, "").trim().slice(0, 4000);
  const raw = (body.files ?? {}) as Record<string, { key?: unknown; sha256?: unknown; start?: unknown; first_run?: unknown }>;
  // A path inside the zip: no leading slash, no "..".
  const inside = (x: unknown) => {
    const p = String(x ?? "").trim().replace(/\\/g, "/").replace(/^\.\//, "");
    if (!p) return undefined;
    if (p.startsWith("/") || p.split("/").includes("..") || p.length > 200) throw new PublishError("Paths inside the zip look like Game/start.sh (no leading / and no ..).");
    return p;
  };
  const files: Partial<Record<Os, VersionFile>> = {};
  const used = new Set<string>();
  for (const os of OSES) {
    const f = raw[os];
    if (!f?.key) continue;
    const u = await ownedFile(game.owner, f.key, "game");
    if (u.version_id || used.has(u.key)) throw new PublishError("Each file can be in one version only.");
    used.add(u.key);
    const sha256 = typeof f.sha256 === "string" && SHA.test(f.sha256.trim()) ? f.sha256.trim().toLowerCase() : "";
    const zip = /\.(zip|tar\.gz|tgz|tar\.xz)$/i.test(u.name);
    const start = zip ? inside(f.start) : undefined;
    const first_run = zip ? inside(f.first_run) : undefined;
    files[os] = { key: u.key, url: urlOf(u), name: u.name, size: Number(u.size), sha256, ...(start ? { start } : {}), ...(first_run ? { first_run } : {}) };
  }
  const total = Object.values(files).reduce((n, f) => n + f!.size, 0);
  if (!total) throw new PublishError("Upload the game's file for at least one system.");
  if (total > LIMITS.version) throw new PublishError("A version's files can be up to 250 GB.");
  const row = await versions().insert({ game_id: game.id, version, changelog, files, total_bytes: total, status: "pending" });
  for (const key of used) await uploads().update({ key }, { game_id: game.id, version_id: row.id });
  siteEmail("reports", { subject: `New version to review: ${game.name} ${version}`, heading: "📦 a new version", message: `${game.name} has a new version (${version}).`, button: { label: "Review it", url: "https://gameworks.jace.company/review" } });
  return row;
}
export const gameVersions = (gameId: string) => versions().find({ game_id: gameId }, { order: "created_at" });
export const approvedVersions = (gameId: string) => versions().find({ game_id: gameId, status: "approved" }, { order: "created_at" });

export async function removeVersion(v: Version) {
  await deleteFiles(Object.values(v.files).map((f) => f!.key));
  await versions().remove({ id: v.id });
}
export async function reviewVersion(session: Session, id: string, decision: unknown, note: unknown, notify: (v: Version, status: string, note: string) => void) {
  if (!isSiteOwner(session.user.id)) throw new PublishError("Only the site owner can review.", 403);
  const v = await versions().one({ id });
  if (!v) throw new PublishError("That version doesn't exist.", 404);
  const status = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : null;
  if (!status) throw new PublishError("Approve or reject.");
  const text = typeof note === "string" ? note.replace(/[<>]/g, "").trim().slice(0, 500) : "";
  await versions().update({ id }, { status, review_note: text });
  notify(v, status, text);
}

/* ---------------- Studios ---------------- */

const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
export async function myStudios(session: Session) {
  const mine = await members().find({ user_id: session.user.id });
  const list = await Promise.all(mine.map(async (m) => ({ studio: await studios().one({ id: m.studio_id }), role: m.role, accepted: m.accepted })));
  return list.filter((x) => x.studio);
}
export async function createStudio(session: Session, body: Record<string, unknown>) {
  await requireChecks(session);
  const name = String(body.name ?? "").replace(/[<>]/g, "").trim().slice(0, 50);
  const slug = slugOf(name);
  if (name.length < 2 || slug.length < 2) throw new PublishError("Give your studio a name.");
  if ((await members().find({ user_id: session.user.id, role: "owner" })).length >= 3) throw new PublishError("You can own up to 3 studios.");
  if (await studios().one({ slug })) throw new PublishError("A studio with that name already exists.");
  const studio = await studios().insert({ slug, name, about: String(body.about ?? "").replace(/[<>]/g, "").slice(0, 1000), website: cleanUrl(body.website), created_by: session.user.id });
  await members().insert({ studio_id: studio.id, user_id: session.user.id, username: session.user.username, role: "owner", accepted: true });
  return studio;
}
async function runStudio(session: Session, studioId: string) {
  const s = await studios().one({ id: studioId });
  const m = s && (await members().one({ studio_id: s.id, user_id: session.user.id }));
  if (!s || !m?.accepted || m.role === "member") throw new PublishError("Only the studio's owner or admins can do that.", 403);
  return { studio: s, me: m };
}
export async function editStudio(session: Session, studioId: string, body: Record<string, unknown>) {
  const { studio } = await runStudio(session, studioId);
  const patch: Partial<Studio> = {};
  if (body.name !== undefined && String(body.name).trim() !== studio.name) {
    const name = String(body.name).replace(/[<>]/g, "").trim().slice(0, 50);
    const slug = slugOf(name);
    if (name.length < 2 || slug.length < 2) throw new PublishError("Give your studio a name.");
    const other = await studios().one({ slug });
    if (other && other.id !== studio.id) throw new PublishError("A studio with that name already exists.");
    Object.assign(patch, { name, slug });
    // Its games say "by" the new name.
    const { launcherGameStore } = await import("./db/launcherGames");
    for (const g of await launcherGameStore().byStudio(studio.id)) await launcherGameStore().update(g.id, { owner_name: name });
  }
  Object.assign(patch, { about: String(body.about ?? studio.about).replace(/[<>]/g, "").slice(0, 1000), website: cleanUrl(body.website ?? studio.website) });
  if (body.logo !== undefined) {
    const old = studio.logo?.key;
    patch.logo = body.logo ? mediaRef(await ownedFile(`studio:${studio.id}`, body.logo, "media")) : null;
    if (old && old !== patch.logo?.key) await deleteFiles([old]);
  }
  await studios().update({ id: studio.id }, patch);
}
/** Deletes a studio (its owner only). Its games have to be deleted first. */
export async function deleteStudio(session: Session, studioId: string) {
  const { studio, me } = await runStudio(session, studioId);
  if (me.role !== "owner") throw new PublishError("Only the studio's owner can delete it.", 403);
  const { launcherGameStore } = await import("./db/launcherGames");
  if ((await launcherGameStore().byStudio(studio.id)).length) throw new PublishError("Delete the studio's games first.");
  if (studio.logo?.key) await deleteFiles([studio.logo.key]);
  await members().remove({ studio_id: studio.id });
  await studios().remove({ id: studio.id });
}
/** Everyone in a studio and invited (for its owner and admins). */
export async function studioPeople(session: Session, studioId: string) {
  await runStudio(session, studioId);
  return (await members().find({ studio_id: studioId })).map((m) => ({ user_id: m.user_id, username: m.username, role: m.role, accepted: m.accepted }));
}
export async function inviteMember(session: Session, studioId: string, username: unknown, role: unknown) {
  const { studio } = await runStudio(session, studioId);
  const { gameProfileStore } = await import("./db/gameProfiles");
  const name = String(username ?? "").trim().replace(/^@/, "");
  const who = name ? await gameProfileStore().byUsername(name) : null;
  if (!who) throw new PublishError("No Jace Games player has that username. They need to sign in to Jace Games once first.", 404);
  username = who.username;
  if (await members().one({ studio_id: studio.id, user_id: who.user_id })) throw new PublishError("They're already in the studio (or invited).");
  if ((await members().find({ studio_id: studio.id })).length >= 50) throw new PublishError("A studio can have up to 50 people.");
  await members().insert({ studio_id: studio.id, user_id: who.user_id, username: String(username).replace(/^@/, ""), role: role === "admin" ? "admin" : "member", accepted: false });
  emailUser(who.user_id, "moderation", { subject: `You're invited to ${studio.name}`, heading: "🏢 studio invite", message: `${session.user.displayName || session.user.username} invited you to join the studio ${studio.name} on Jace Gameworks.`, button: { label: "See the invite", url: "https://gameworks.jace.company" } });
}
export async function answerInvite(session: Session, studioId: string, accept: boolean) {
  const m = await members().one({ studio_id: studioId, user_id: session.user.id });
  if (!m || m.accepted) throw new PublishError("There's no invite to answer.", 404);
  // Joining needs the same account checks as publishing.
  if (accept) await requireChecks(session);
  if (accept) await members().update({ studio_id: studioId, user_id: session.user.id }, { accepted: true });
  else await members().remove({ studio_id: studioId, user_id: session.user.id });
}
export async function removeMember(session: Session, studioId: string, userId: string) {
  if (userId !== session.user.id) await runStudio(session, studioId);
  const m = await members().one({ studio_id: studioId, user_id: userId });
  if (m?.role === "owner") throw new PublishError("The studio's owner can't be removed.");
  await members().remove({ studio_id: studioId, user_id: userId });
}
export const achievementsOf = async (gameId: string) => (await import("./db/gameworks")).achievements().find({ game_id: gameId }, { order: "sort", asc: true, limit: 100 });
export const studioMembers = (studioId: string) => members().find({ studio_id: studioId, accepted: true });
export const studioBySlug = (slug: string) => studios().one({ slug });
export const studioById = (id: string) => studios().one({ id });

/* ---------------- More storage, on request ---------------- */

export async function askForStorage(session: Session, body: Record<string, unknown>) {
  const { owner } = await ownerFor(session, body.studio);
  const gb = Math.floor(Number(body.gb));
  if (!(gb > 650 && gb <= 5000)) throw new PublishError("Ask for between 651 and 5000 GB.");
  if ((await storageRequests().find({ owner, status: "pending" })).length) throw new PublishError("You already have a request waiting.");
  const reason = String(body.reason ?? "").replace(/[<>]/g, "").trim().slice(0, 1000);
  if (reason.length < 10) throw new PublishError("Say why you need more.");
  await storageRequests().insert({ owner, requested_by: session.user.id, gb, reason });
  siteEmail("reports", { subject: `Storage request: ${gb} GB`, heading: "💾 more storage asked for", message: `${session.user.username} asked for ${gb} GB (${owner}).\n\n${reason}`, button: { label: "Review it", url: "https://gameworks.jace.company/review" } });
}
export async function decideStorage(session: Session, id: string, approve: boolean) {
  if (!isSiteOwner(session.user.id)) throw new PublishError("Only the site owner can review.", 403);
  const r = await storageRequests().one({ id });
  if (!r || r.status !== "pending") throw new PublishError("That request isn't waiting.", 404);
  await storageRequests().update({ id }, { status: approve ? "approved" : "denied" });
  emailUser(r.requested_by, "moderation", { subject: approve ? `You have ${r.gb} GB of storage now` : "Your storage request wasn't approved", heading: approve ? "💾 more storage" : "💾 storage request", message: approve ? `Your Gameworks storage limit is now ${r.gb} GB.` : `Your request for ${r.gb} GB wasn't approved this time.`, button: { label: "Gameworks", url: "https://gameworks.jace.company" } });
}
export const pendingStorage = () => storageRequests().find({ status: "pending" });

function cleanUrl(v: unknown) {
  const s = typeof v === "string" ? v.trim().slice(0, 300) : "";
  try {
    return s && new URL(s).protocol === "https:" ? new URL(s).toString() : "";
  } catch {
    return "";
  }
}
