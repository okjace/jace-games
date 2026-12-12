import "server-only";
import { launcherGameStore, type LauncherGameRow, type NewLauncherGame, type Rating } from "./db/launcherGames";
import { emailUser, siteEmail } from "./email";
import { UPLOAD_PATH } from "./live/media";
import { isSiteOwner } from "./owner";
import type { Session } from "./session";
import type { Version } from "./db/gameworks";

/**
 * Publishing games to the Jace Games Launcher's store. Every game must be free.
 * A short content questionnaire sets the rating (the launcher's content filter
 * uses it); new and edited games wait for the site owner to approve them.
 */

export class PublishError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** The content questions, and what each answer means for the rating. */
export const QUESTIONS = [
  { id: "sexual", text: "Nudity or sexual content", rating: "mature" },
  { id: "gore", text: "Blood, gore or realistic violence against people", rating: "violent" },
  { id: "drugs", text: "Drug, alcohol or tobacco use", rating: "teen" },
  { id: "fighting", text: "Cartoon or fantasy fighting", rating: "teen" },
  { id: "scary", text: "Scary or horror scenes", rating: "teen" },
  { id: "language", text: "Strong language", rating: "teen" },
  { id: "chat", text: "Chat with strangers online", rating: "teen" },
] as const;
const ORDER: Rating[] = ["everyone", "teen", "violent", "mature"];
export const GENRES = ["Action", "Adventure", "Arcade", "Casual", "Platformer", "Puzzle", "Racing", "RPG", "Sandbox", "Shooter", "Simulation", "Sports", "Strategy", "Other"];

export function ratingFrom(answers: Record<string, boolean>): Rating {
  let r: Rating = "everyone";
  for (const q of QUESTIONS) if (answers[q.id] && ORDER.indexOf(q.rating) > ORDER.indexOf(r)) r = q.rating;
  return r;
}

// Uploads, or pictures the site itself hosts (games made by Jace, under /store-games/).
const media = (path: string | null) => (!path ? null : path.startsWith("/store-games/") ? path : `/api/live/media/${path}`);

export const FEATURES = [
  ["single", "Single player"],
  ["multi_local", "Local multiplayer"],
  ["multi_online", "Online multiplayer"],
  ["coop", "Co-op"],
  ["controller", "Controller support"],
  ["cloud_saves", "Cloud saves"],
  ["achievements", "Achievements"],
  ["offline", "Plays offline"],
] as const;
const verOut = (v: Version) => ({ id: v.id, version: v.version, changelog: v.changelog, files: v.files, size: v.total_bytes, date: v.created_at, status: v.status, review_note: v.review_note });

/** What the store and profiles show (versions: the approved ones, newest first). */
export function publicGame(g: LauncherGameRow, extra: { studio?: { name: string; slug: string; logo: string | null } | null; versions?: Version[] } = {}) {
  const vs = (extra.versions ?? []).filter((v) => v.status === "approved").sort((a, b) => b.created_at.localeCompare(a.created_at)).map(verOut);
  return {
    tagline: g.tagline ?? "",
    long_description: g.long_description ?? "",
    tags: g.tags ?? [],
    languages: g.languages ?? [],
    video: g.video ?? null,
    screenshots: (g.screenshots ?? []).map((x) => x.url),
    features: g.features ?? {},
    requirements: g.requirements ?? {},
    released_at: g.released_at ?? null,
    updated_at: g.updated_at,
    download_count: g.download_count ?? 0,
    reasons: QUESTIONS.filter((q) => g.answers?.[q.id]).map((q) => q.text),
    studio: extra.studio ?? null,
    owner_id: g.owner_id,
    versions: vs,
    latest: vs[0] ?? null,
    id: g.id,
    name: g.name,
    description: g.description,
    genre: g.genre,
    rating: g.rating,
    image: media(g.image_path),
    homepage: g.homepage || g.web_url,
    web_url: null, // browser games aren't in the store any more
    downloads: g.downloads,
    by: g.owner_name,
  };
}
/** What the maker (and the reviewer) sees. */
export const ownGame = (g: LauncherGameRow, versions: Version[] = []) => ({ ...publicGame(g, { versions }), all_versions: versions.map(verOut), studio_id: g.studio_id ?? null, visibility: g.visibility ?? "public", public_on_release: isComing(g), released: !isComing(g) && !!g.released_at && g.released_at <= new Date().toISOString().slice(0, 10), screenshot_files: g.screenshots ?? [], status: g.status, review_note: g.review_note, answers: g.answers, updated_at: g.updated_at });

function https(v: unknown, what: string, required = false): string {
  const s = typeof v === "string" ? v.trim().slice(0, 300) : "";
  if (!s) {
    if (required) throw new PublishError(`Add ${what}.`);
    return "";
  }
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw new PublishError(`${what[0].toUpperCase()}${what.slice(1)} isn't a valid link.`);
  }
  if (u.protocol !== "https:") throw new PublishError(`${what[0].toUpperCase()}${what.slice(1)} must start with https://`);
  return u.toString();
}

const words = (v: unknown, n: number, len: number) =>
  (Array.isArray(v) ? v : String(v ?? "").split(","))
    .map((x) => String(x).replace(/[<>]/g, "").trim().slice(0, len))
    .filter(Boolean)
    .slice(0, n);
const short = (v: unknown, n: number) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const YT = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

/** The store-page fields (Gameworks). Files must be the publisher's own finished uploads. */
async function cleanPage(body: Record<string, unknown>, owner: string, old: LauncherGameRow | null) {
  const { ownedFile, mediaRef } = await import("./gameworks");
  const shots = await Promise.all(words(body.screenshots, 8, 300).map(async (k) => mediaRef(await ownedFile(owner, k, "media"))));
  let video: LauncherGameRow["video"] = null;
  const v = body.video as { kind?: unknown; key?: unknown; url?: unknown } | null | undefined;
  if (v?.kind === "upload") video = { kind: "upload", ...mediaRef(await ownedFile(owner, v.key, "media")) };
  else if (v?.kind === "youtube") {
    const id = YT.exec(String(v.url ?? ""))?.[1];
    if (!id) throw new PublishError("That isn't a YouTube video link.");
    video = { kind: "youtube", id };
  }
  const f = (body.features ?? {}) as Record<string, unknown>;
  const rq = (body.requirements ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const requirements = Object.fromEntries(
    (["windows", "macos", "linux"] as const)
      .map((os) => [os, Object.fromEntries((["os", "cpu", "memory", "gpu", "storage"] as const).map((k) => [k, short(rq[os]?.[k], 80)]).filter(([, x]) => x))] as const)
      .filter(([, x]) => Object.keys(x).length),
  );
  // The release date defaults to today. A future date can make the game public on that day;
  // once a game is out, changing the date only changes what the store page says.
  const today = new Date().toISOString().slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.released_at ?? "")) ? String(body.released_at) : (old?.released_at ?? today);
  const alreadyOut = !!old && !isComing(old);
  const public_on_release = !alreadyOut && body.public_on_release === true && date > today;
  const page = {
    tagline: short(body.tagline, 120),
    long_description: short(body.long_description, 8000),
    tags: words(body.tags, 10, 24),
    languages: words(body.languages, 20, 30),
    screenshots: shots,
    video,
    features: Object.fromEntries(FEATURES.map(([k]) => [k, f[k] === true])),
    requirements,
    released_at: date,
    visibility: public_on_release ? ("public" as const) : ((["public", "unlisted", "private"] as const).find((v) => v === body.visibility) ?? old?.visibility ?? "public"),
    public_on_release,
  };
  // Pictures or a video taken off the page are deleted.
  if (old) {
    const keep = new Set([...shots.map((x) => x.key), video?.kind === "upload" ? video.key : ""]);
    const gone = [...(old.screenshots ?? []).map((x) => x.key), old.video?.kind === "upload" ? old.video.key : ""].filter((k) => k && !keep.has(k));
    if (gone.length) await (await import("./gameworks")).deleteFiles(gone);
  }
  return page;
}

/** Can this person change the game? (its publisher, or an owner/admin of its studio) */
export async function canEdit(session: Session, row: LauncherGameRow) {
  if (row.studio_id) {
    const { ownerFor } = await import("./gameworks");
    return ownerFor(session, row.studio_id).then(() => true, () => false);
  }
  return row.owner_id === session.user.id;
}
/** Waiting for its release date to go public? */
export const isComing = (g: Pick<LauncherGameRow, "public_on_release" | "released_at">) => !!g.public_on_release && !!g.released_at && g.released_at > new Date().toISOString().slice(0, 10);
export const ownerKey = (row: Pick<LauncherGameRow, "studio_id" | "owner_id">) => (row.studio_id ? `studio:${row.studio_id}` : `user:${row.owner_id}`);

async function clean(body: Record<string, unknown>, session: Session, old: LauncherGameRow | null): Promise<NewLauncherGame> {
  const gw = await import("./gameworks");
  // A game keeps the studio it was published as.
  const { owner, studio } = old ? { owner: ownerKey(old), studio: old.studio_id ? await gw.studioById(old.studio_id) : null } : await gw.ownerFor(session, body.studio);
  const hasFiles = old ? (await gw.gameVersions(old.id)).length > 0 : body.files_coming === true;
  const name = String(body.name ?? "").replace(/[<>]/g, "").trim().slice(0, 60);
  if (name.length < 2) throw new PublishError("Give your game a name.");
  const description = String(body.description ?? "").replace(/[<>]/g, "").trim().slice(0, 500);
  if (description.length < 10) throw new PublishError("Describe your game in a sentence or two.");
  if (body.free !== true) throw new PublishError("Games in the Jace Games store must be free to download and play.");
  const genre = GENRES.includes(String(body.genre)) ? String(body.genre) : "Other";
  const raw = (body.answers ?? {}) as Record<string, unknown>;
  const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, raw[q.id] === true]));
  const d = (body.downloads ?? {}) as Record<string, unknown>;
  const downloads = Object.fromEntries(
    (["windows", "macos", "linux"] as const).map((os) => [os, https(d[os], `the ${os === "macos" ? "Mac" : os[0].toUpperCase() + os.slice(1)} download link`)]).filter(([, v]) => v),
  );
  // Store games are downloads only (no browser games).
  const web_url = "";
  if (Object.keys(downloads).length === 0 && !hasFiles) throw new PublishError("Add a download link or upload a version.");
  const homepage = https(body.homepage, "the website link");
  // Leaving the picture out keeps the old one (null removes it).
  let image_path: string | null = body.image === undefined ? (old?.image_path ?? null) : null;
  if (body.image) {
    const p = String(body.image);
    const folder = session.user.id.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64);
    if (!UPLOAD_PATH.test(p) || !p.startsWith(`${folder}/`)) throw new PublishError("That picture isn't one of your uploads.");
    image_path = p;
  }
  const page = await cleanPage(body, owner, old);
  return { ...page, studio_id: studio?.id ?? null, owner_id: old?.owner_id ?? session.user.id, owner_name: studio?.name ?? old?.owner_name ?? (session.user.displayName || session.user.username), name, description, genre, rating: ratingFrom(answers), answers, image_path, homepage, web_url, downloads };
}

export async function submitGame(session: Session, body: Record<string, unknown>) {
  await (await import("./gameworks")).requireChecks(session);
  const store = launcherGameStore();
  const mine = await store.byOwner(session.user.id);
  if (mine.filter((g) => g.status === "pending").length >= 5) throw new PublishError("You have 5 games waiting for review. Wait for those first.", 429);
  const row = await store.create(await clean(body, session, null));
  // Games with only uploads coming are drafts: the reviewer hears about them when the first version arrives.
  if (!row.web_url && !Object.keys(row.downloads ?? {}).length) return row;
  siteEmail("reports", {
    subject: `New game to review: ${row.name}`,
    heading: "🎮 a game was submitted",
    message: `${row.owner_name} submitted ${row.name} (${row.genre}, rated ${row.rating}) to the Jace Games store.\n\n${row.description}`,
    button: { label: "Review it", url: "https://gameworks.jace.company/review" },
  });
  return row;
}

/** Editing sends it back for review. */
export async function editGame(session: Session, id: string, body: Record<string, unknown>) {
  const store = launcherGameStore();
  const row = await store.get(id);
  if (!row || row.status === "removed" || !(await canEdit(session, row))) throw new PublishError("That game isn't yours.", 404);
  await (await import("./gameworks")).requireChecks(session);
  return store.update(id, { ...(await clean(body, session, row)), status: "pending", review_note: "" });
}

export async function deleteGame(session: Session, id: string) {
  const store = launcherGameStore();
  const row = await store.get(id);
  if (!row || !(isSiteOwner(session.user.id) || (await canEdit(session, row)))) throw new PublishError("That game isn't yours.", 404);
  const gw = await import("./gameworks");
  for (const v of await gw.gameVersions(id)) await gw.removeVersion(v);
  await gw.deleteFiles([...(row.screenshots ?? []).map((x) => x.key), row.video?.kind === "upload" ? row.video.key : ""].filter(Boolean));
  await store.remove(id);
}

/** The site owner's decision: approve (optionally changing the rating), reject or take down, with a note. */
export async function reviewGame(session: Session, id: string, decision: unknown, note: unknown, rating: unknown) {
  if (!isSiteOwner(session.user.id)) throw new PublishError("Only the site owner can review games.", 403);
  const store = launcherGameStore();
  const row = await store.get(id);
  if (!row) throw new PublishError("That game doesn't exist.", 404);
  const status = decision === "approve" ? "approved" : decision === "reject" ? "rejected" : decision === "remove" ? "removed" : null;
  if (!status) throw new PublishError("Approve, reject or remove.");
  if (status === "approved" && !row.web_url && !Object.keys(row.downloads ?? {}).length && !(await (await import("./gameworks")).gameVersions(id)).length) throw new PublishError("This game has no version uploaded yet.");
  const r = ORDER.includes(rating as Rating) ? (rating as Rating) : row.rating;
  const text = typeof note === "string" ? note.replace(/[<>]/g, "").trim().slice(0, 500) : "";
  const updated = await store.update(id, { status, review_note: text, rating: r });
  // Approving a game approves the versions sent with it.
  if (status === "approved") {
    const { gameVersions } = await import("./gameworks");
    const { versions } = await import("./db/gameworks");
    for (const v of await gameVersions(id)) if (v.status === "pending") await versions().update({ id: v.id }, { status: "approved" });
  }
  emailUser(row.owner_id, "moderation", {
    subject: status === "approved" ? `${row.name} is in the Jace Games store!` : status === "rejected" ? `${row.name} wasn't approved yet` : `${row.name} was taken out of the Jace Games store`,
    heading: status === "approved" ? "🎉 your game is live" : status === "rejected" ? "📝 changes needed" : "🛡️ game taken down",
    message:
      status === "approved"
        ? `${row.name} was approved and is now in the Jace Games Launcher's store, free for everyone.${text ? `\n\nNote from the reviewer: ${text}` : ""}`
        : `${row.name} ${status === "rejected" ? "wasn't approved yet" : "was taken out of the store"}.${text ? `\n\nWhy: ${text}` : ""}\n\nYou can change it and send it again from your games page.`,
    button: { label: "Your games", url: "https://gameworks.jace.company" },
  });
  return updated;
}
