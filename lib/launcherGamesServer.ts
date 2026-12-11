import "server-only";
import { launcherGameStore, type LauncherGameRow, type NewLauncherGame, type Rating } from "./db/launcherGames";
import { emailUser, siteEmail } from "./email";
import { UPLOAD_PATH } from "./live/media";
import { isSiteOwner } from "./owner";
import type { Session } from "./session";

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

const media = (path: string | null) => (path ? `/api/live/media/${path}` : null);

/** What the store and profiles show. */
export function publicGame(g: LauncherGameRow) {
  return {
    id: g.id,
    name: g.name,
    description: g.description,
    genre: g.genre,
    rating: g.rating,
    image: media(g.image_path),
    homepage: g.homepage || g.web_url,
    web_url: g.web_url || null,
    downloads: g.downloads,
    by: g.owner_name,
  };
}
/** What the maker (and the reviewer) sees. */
export const ownGame = (g: LauncherGameRow) => ({ ...publicGame(g), status: g.status, review_note: g.review_note, answers: g.answers, updated_at: g.updated_at });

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

function clean(body: Record<string, unknown>, session: Session): NewLauncherGame {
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
  const web_url = https(body.web_url, "the browser game link");
  if (!web_url && Object.keys(downloads).length === 0) throw new PublishError("Add a download link (or a link to play it in the browser).");
  const homepage = https(body.homepage, "the website link");
  let image_path: string | null = null;
  if (body.image) {
    const p = String(body.image);
    const folder = session.user.id.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64);
    if (!UPLOAD_PATH.test(p) || !p.startsWith(`${folder}/`)) throw new PublishError("That picture isn't one of your uploads.");
    image_path = p;
  }
  return { owner_id: session.user.id, owner_name: session.user.displayName || session.user.username, name, description, genre, rating: ratingFrom(answers), answers, image_path, homepage, web_url, downloads };
}

export async function submitGame(session: Session, body: Record<string, unknown>) {
  const store = launcherGameStore();
  const mine = await store.byOwner(session.user.id);
  if (mine.filter((g) => g.status === "pending").length >= 5) throw new PublishError("You have 5 games waiting for review. Wait for those first.", 429);
  const row = await store.create(clean(body, session));
  siteEmail("reports", {
    subject: `New game to review: ${row.name}`,
    heading: "🎮 a game was submitted",
    message: `${row.owner_name} submitted ${row.name} (${row.genre}, rated ${row.rating}) to the Jace Games store.\n\n${row.description}`,
    button: { label: "Review it", url: "/publish/review" },
  });
  return row;
}

/** Editing sends it back for review. */
export async function editGame(session: Session, id: string, body: Record<string, unknown>) {
  const store = launcherGameStore();
  const row = await store.get(id);
  if (!row || row.owner_id !== session.user.id || row.status === "removed") throw new PublishError("That game isn't yours.", 404);
  return store.update(id, { ...clean(body, session), status: "pending", review_note: "" });
}

export async function deleteGame(session: Session, id: string) {
  const store = launcherGameStore();
  const row = await store.get(id);
  if (!row || (row.owner_id !== session.user.id && !isSiteOwner(session.user.id))) throw new PublishError("That game isn't yours.", 404);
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
  const r = ORDER.includes(rating as Rating) ? (rating as Rating) : row.rating;
  const text = typeof note === "string" ? note.replace(/[<>]/g, "").trim().slice(0, 500) : "";
  const updated = await store.update(id, { status, review_note: text, rating: r });
  emailUser(row.owner_id, "moderation", {
    subject: status === "approved" ? `${row.name} is in the Jace Games store!` : status === "rejected" ? `${row.name} wasn't approved yet` : `${row.name} was taken out of the Jace Games store`,
    heading: status === "approved" ? "🎉 your game is live" : status === "rejected" ? "📝 changes needed" : "🛡️ game taken down",
    message:
      status === "approved"
        ? `${row.name} was approved and is now in the Jace Games Launcher's store, free for everyone.${text ? `\n\nNote from the reviewer: ${text}` : ""}`
        : `${row.name} ${status === "rejected" ? "wasn't approved yet" : "was taken out of the store"}.${text ? `\n\nWhy: ${text}` : ""}\n\nYou can change it and send it again from your games page.`,
    button: { label: "Your games", url: "/publish" },
  });
  return updated;
}
