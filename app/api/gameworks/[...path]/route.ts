import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse, type NextRequest } from "next/server";
import { launcherGameStore, type LauncherGameRow } from "@/lib/db/launcherGames";
import { storageRequests, versions } from "@/lib/db/gameworks";
import * as gw from "@/lib/gameworks";
import { FEATURES, GENRES, PublishError, QUESTIONS, canEdit, deleteGame, editGame, ownGame, ownerKey, reviewGame, submitGame } from "@/lib/launcherGamesServer";
import { emailUser } from "@/lib/email";
import { isSiteOwner } from "@/lib/owner";
import { allow } from "@/lib/rateLimit";
import { sessionFrom } from "@/lib/requestSession";
import type { Session } from "@/lib/session";

/** Gameworks' API (gameworks.jace.company): your games, uploads, versions, studios, storage and (site owner) review. */

type Ctx = { params: Promise<{ path: string[] }> };
const ok = (x: unknown) => NextResponse.json(x, { headers: { "Cache-Control": "no-store" } });
const body = async (req: NextRequest) => ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;

async function myGames(session: Session) {
  const store = launcherGameStore();
  const studios = await gw.myStudios(session);
  const own = await store.byOwner(session.user.id);
  const studioGames = (await Promise.all(studios.filter((s) => s.accepted).map((s) => store.byStudio(s.studio!.id)))).flat();
  const all = [...new Map([...own, ...studioGames].map((g) => [g.id, g])).values()];
  return Promise.all(all.map(async (g) => ({ ...ownGame(g, await gw.gameVersions(g.id)), can_edit: await canEdit(session, g) })));
}
async function editable(session: Session, id: string): Promise<LauncherGameRow> {
  const g = await launcherGameStore().get(id);
  if (!g || g.status === "removed" || !(await canEdit(session, g))) throw new PublishError("That game isn't yours.", 404);
  return g;
}

async function route(req: NextRequest, ctx: Ctx, method: string): Promise<NextResponse> {
  const [a, b, c, d] = (await ctx.params).path;
  // Studio pages are public.
  if (method === "GET" && a === "studios" && b) {
    const s = await gw.studioBySlug(b);
    if (!s) return NextResponse.json({ error: "No such studio." }, { status: 404 });
    const games = (await launcherGameStore().byStudio(s.id)).filter((g) => g.status === "approved");
    return ok({ studio: s, members: (await gw.studioMembers(s.id)).map((m) => ({ username: m.username, role: m.role })), games: games.map((g) => ({ id: g.id, name: g.name, image: g.image_path ? `/api/live/media/${g.image_path}` : null, tagline: g.tagline })) });
  }
  // The Vercel Blob upload handshake (the browser asks; Vercel may call back).
  if (a === "blob") {
    const session = await sessionFrom(req);
    const json = await handleUpload({
      body: (await req.json()) as HandleUploadBody,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!session) throw new PublishError("Sign in first.", 401);
        return gw.blobAllowed(session, pathname);
      },
      onUploadCompleted: async () => {},
    });
    return ok(json);
  }
  const session = await sessionFrom(req);
  if (!session) return NextResponse.json({ error: "Sign in with Jace." }, { status: 401 });
  const me = session.user.id;

  if (method === "GET" && a === "me") {
    const studios = await gw.myStudios(session);
    await (await import("@/lib/gameProfilesServer")).myProfile(session).catch(() => null);
    const owners = [gw.userOwner(session), ...studios.filter((s) => s.accepted).map((s) => `studio:${s.studio!.id}`)];
    const usage = Object.fromEntries(await Promise.all(owners.map(async (o) => [o, await gw.usage(o)] as const)));
    return ok({
      user: session.user,
      owner: isSiteOwner(me),
      checks: await gw.accountChecks(session),
      studios: await Promise.all(studios.map(async (s) => ({ ...s.studio, role: s.role, accepted: s.accepted, people: s.accepted && s.role !== "member" ? await gw.studioPeople(session, s.studio!.id) : [] }))),
      games: await myGames(session),
      usage,
      requests: (await Promise.all(owners.map((o) => storageRequests().find({ owner: o })))).flat(),
      limits: { media: gw.LIMITS.media, version: gw.LIMITS.version, game: gw.LIMITS.game, owner: gw.LIMITS.owner },
      questions: QUESTIONS,
      genres: GENRES,
      features: FEATURES,
    });
  }
  if (method === "POST" && a === "uploads") {
    if (!allow(`upload:${me}`, 120, 3_600_000)) throw new PublishError("Too many uploads this hour.", 429);
    const x = await body(req);
    if (!b) return ok(await gw.beginUpload(session, x));
    const key = String(x.key ?? "");
    if (b === "parts") return ok({ urls: await gw.partLinks(session, key, x.parts) });
    if (b === "done") return ok({ file: await gw.finishUpload(session, key, x.parts, x.url) });
    if (b === "cancel") return (await gw.cancelUpload(session, key), ok({ ok: true }));
  }
  if (a === "games") {
    if (method === "POST" && !b) {
      if (!allow(`publish:${me}`, 10, 3_600_000)) throw new PublishError("You've published a lot this hour. Try again later.", 429);
      return ok({ game: ownGame(await submitGame(session, await body(req))) });
    }
    if (b && !c && method === "PATCH") {
      const g = await editGame(session, b, await body(req));
      return ok({ game: g ? ownGame(g, await gw.gameVersions(g.id)) : null });
    }
    if (b && !c && method === "DELETE") return (await deleteGame(session, b), ok({ ok: true }));
    if (b && c === "achievements") {
      const { setAchievements } = await import("@/lib/achievements");
      if (method === "GET") {
        const g = await editable(session, b);
        return ok({ achievements: await gw.achievementsOf(g.id) });
      }
      if (method === "PUT") return ok({ achievements: await setAchievements(session, b, (await body(req)).achievements) });
    }
    if (b && c === "versions") {
      const g = await editable(session, b);
      if (method === "POST" && !d) return ok({ version: await gw.addVersion(session, { id: g.id, name: g.name, owner: ownerKey(g) }, await body(req)) });
      if (method === "DELETE" && d) {
        const v = await versions().one({ id: d, game_id: g.id });
        if (v) await gw.removeVersion(v);
        return ok({ ok: true });
      }
    }
  }
  if (a === "studios") {
    const x = method === "GET" ? {} : await body(req);
    if (method === "POST" && !b) return ok({ studio: await gw.createStudio(session, x) });
    if (method === "PATCH" && b && !c) return (await gw.editStudio(session, b, x), ok({ ok: true }));
    if (method === "DELETE" && b && !c) return (await gw.deleteStudio(session, b), ok({ ok: true }));
    if (method === "POST" && c === "invite") return (await gw.inviteMember(session, b, x.username, x.role), ok({ ok: true }));
    if (method === "POST" && c === "answer") return (await gw.answerInvite(session, b, x.accept === true), ok({ ok: true }));
    if (method === "DELETE" && c === "members" && d) return (await gw.removeMember(session, b, d), ok({ ok: true }));
  }
  if (method === "POST" && a === "storage") return (await gw.askForStorage(session, await body(req)), ok({ ok: true }));
  if (a === "review") {
    if (!isSiteOwner(me)) throw new PublishError("Only the site owner can review.", 403);
    const store = launcherGameStore();
    if (method === "GET") {
      const pending = await store.byStatus("pending", 100);
      const pv = await versions().find({ status: "pending" });
      const named = await Promise.all(pv.map(async (v) => ({ ...v, game: (await store.get(v.game_id))?.name ?? "?" })));
      // Drafts (nothing to download or play yet) aren't sent for review.
      const withVersions = await Promise.all(pending.map(async (g) => ownGame(g, await gw.gameVersions(g.id))));
      return ok({ games: withVersions.filter((g) => g.all_versions.length || g.web_url || Object.keys(g.downloads ?? {}).length), approved: (await store.byStatus("approved", 200)).map((g) => ownGame(g)), versions: named, storage: await gw.pendingStorage() });
    }
    const x = await body(req);
    const id = String(x.id ?? "");
    if (x.type === "storage") return (await gw.decideStorage(session, id, x.decision === "approve"), ok({ ok: true }));
    if (x.type === "version")
      return (
        await gw.reviewVersion(session, id, x.decision, x.note, async (v, status, note) => {
          const g = await store.get(v.game_id);
          if (g)
            emailUser(g.owner_id, "moderation", {
              subject: status === "approved" ? `${g.name} ${v.version} is out` : `${g.name} ${v.version} wasn't approved`,
              heading: status === "approved" ? "📦 new version live" : "📝 changes needed",
              message: status === "approved" ? `Version ${v.version} of ${g.name} is now in the store.` : `Version ${v.version} of ${g.name} wasn't approved.${note ? `\n\nWhy: ${note}` : ""}`,
              button: { label: "Gameworks", url: "https://gameworks.jace.company" },
            });
        }),
        ok({ ok: true })
      );
    const g = await reviewGame(session, id, x.decision, x.note, x.rating);
    return ok({ game: g ? ownGame(g) : null });
  }
  return NextResponse.json({ error: "Not found." }, { status: 404 });
}

function wrap(method: string) {
  return async (req: NextRequest, ctx: Ctx) => {
    try {
      return await route(req, ctx, method);
    } catch (e) {
      if (e instanceof PublishError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error("gameworks", e);
      return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
    }
  };
}
export const GET = wrap("GET");
export const POST = wrap("POST");
export const PATCH = wrap("PATCH");
export const DELETE = wrap("DELETE");
