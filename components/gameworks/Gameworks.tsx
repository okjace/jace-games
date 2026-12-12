"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useScores } from "@/components/ScoresProvider";
import { uploadPicture } from "@/components/pictureUpload";
import { signInHref } from "@/components/site/SiteHeader";
import { sizeText, uploadFile, type Uploaded } from "./upload";

/** Gameworks (gameworks.jace.company): publish free games to the Jace Games store, with uploads, versions and studios. */

type Os = "windows" | "macos" | "linux";
type VFile = { key: string; url: string; name: string; size: number; sha256: string; start?: string; first_run?: string };
type Vis = "public" | "unlisted" | "private";
type Ver = { id: string; version: string; changelog: string; files: Partial<Record<Os, VFile>>; size: number; date: string; status: string; review_note: string };
type Game = {
  id: string; name: string; description: string; tagline: string; long_description: string; genre: string; rating: string; image: string | null;
  homepage: string; web_url: string | null; downloads: Partial<Record<Os, string>>; tags: string[]; languages: string[];
  video: { kind: "upload"; key: string; url: string } | { kind: "youtube"; id: string } | null; screenshot_files: { key: string; url: string }[];
  features: Record<string, boolean>; requirements: Partial<Record<Os, Record<string, string>>>; released_at: string | null; answers: Record<string, boolean>;
  status: string; review_note: string; studio_id: string | null; visibility?: Vis; public_on_release?: boolean; released?: boolean; by: string; all_versions: Ver[]; download_count: number; can_edit?: boolean;
};
type Studio = { id: string; slug: string; name: string; role: string; accepted: boolean; people?: { user_id: string; username: string; role: string; accepted: boolean }[] };
type Me = {
  owner: boolean; checks: { email: boolean; twoFactor: boolean; goodStanding: boolean; ok: boolean }; studios: Studio[]; games: Game[];
  usage: Record<string, { used: number; limit: number }>; requests: { owner: string; gb: number; status: string }[];
  limits: Record<string, number>; questions: { id: string; text: string }[]; genres: string[]; features: [string, string][]; user: { id: string; username: string };
};

const card = "rounded-3xl border border-line bg-panel p-5 shadow-[0_10px_30px_-18px_rgba(30,20,10,0.25)]";
const field = "h-10 w-full rounded-xl border border-line bg-background px-3 outline-none focus:border-accent";
const area = "w-full rounded-xl border border-line bg-background px-3 py-2 outline-none focus:border-accent";
const btn = "h-10 rounded-full border border-line px-4 text-sm font-semibold hover:bg-accent/10 disabled:opacity-50";
const primary = "h-10 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent disabled:opacity-50";
const label = "flex flex-col gap-1 text-sm font-semibold";
const OSES: [Os, string][] = [["windows", "Windows"], ["macos", "Mac"], ["linux", "Linux"]];
const STATUS: Record<string, string> = { pending: "Waiting for review", approved: "In the store", rejected: "Needs changes", removed: "Taken down" };
/** A game with nothing to download or play yet is a draft: it goes to review once a version is uploaded. */
const statusOf = (g: Game) => (g.public_on_release && g.status === "approved" ? `Approved · goes public ${g.released_at}` : (g.status === "pending" && !g.all_versions.length && !g.web_url && !Object.keys(g.downloads ?? {}).length ? "Draft: upload a version below to send it for review" : STATUS[g.status]));
const JACE_SECURITY = "https://jaceo.vercel.app/account";

async function call<T = Record<string, unknown>>(path: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(`/api/gameworks/${path}`, { method, cache: "no-store", headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "Something went wrong.");
  return d as T;
}

function useMe() {
  const { user } = useScores();
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => call<Me>("me").then(setMe, (e) => setErr(String(e.message))), []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user) void load();
  }, [user, load]);
  return { user, me, err, load };
}

function Shell({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          
          <h1 className="font-display text-4xl font-extrabold tracking-tight">{title}</h1>
        </div>
        <a href="https://game.jace.company/store" className={btn + " inline-flex items-center"}>See the store</a>
      </div>
      {children}
    </main>
  );
}
const SignIn = () => (
  <Shell title="Publish your games">
    <div className={card}>
      <p className="mb-4 text-muted">Put your free games in the Jace Games store and launcher. Upload your files (up to 250 GB per version), add a trailer and screenshots, and publish as yourself or as a studio.</p>
      <a className={primary + " inline-flex items-center"} href={signInHref("/")}>Sign in with Jace</a>
    </div>
  </Shell>
);

function Checks({ c }: { c: Me["checks"] }) {
  if (c.ok) return null;
  const row = (ok: boolean, text: string) => <li className="flex items-center gap-2">{ok ? "✅" : "❌"} {text}</li>;
  return (
    <div className={card + " border-danger/40"}>
      <h2 className="mb-2 text-lg font-bold">Before you can publish</h2>
      <ul className="mb-3 flex flex-col gap-1 text-sm">
        {row(c.email, "An email added to your Jace account and confirmed")}
        {row(c.twoFactor, "2FA turned on (an authenticator app or email codes)")}
        {row(c.goodStanding, "Your account isn't banned or muted")}
      </ul>
      <a className={btn + " inline-flex items-center"} href={JACE_SECURITY} target="_blank" rel="noreferrer">Open Jace account settings</a>
      <p className="mt-2 text-xs text-muted">Then sign out of Jace Games and back in, so the new settings are picked up.</p>
    </div>
  );
}

function Usage({ me, owner, name }: { me: Me; owner: string; name: string }) {
  const u = me.usage[owner];
  const [open, setOpen] = useState(false);
  const [gb, setGb] = useState("1000");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");
  if (!u) return null;
  const pending = me.requests.some((r) => r.owner === owner && r.status === "pending");
  return (
    <div className="flex flex-col gap-1 text-sm">
      <div className="flex justify-between"><span>{name}</span><span className="text-muted">{sizeText(u.used)} of {Math.round(u.limit / 1024 ** 3)} GB</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-foreground/10"><div className="h-full bg-accent" style={{ width: `${Math.min(100, (u.used / u.limit) * 100)}%` }} /></div>
      {pending ? <p className="text-xs text-muted">Your request for more storage is waiting for review.</p> : open ? (
        <form className="mt-2 flex flex-col gap-2" onSubmit={async (e) => {
          e.preventDefault();
          try { await call("storage", "POST", { studio: owner.startsWith("studio:") ? owner.slice(7) : null, gb: Number(gb), reason }); setMsg("Sent! You'll get an email."); setOpen(false); } catch (er) { setMsg(String((er as Error).message)); }
        }}>
          <input className={field} type="number" min={651} max={5000} value={gb} onChange={(e) => setGb(e.target.value)} placeholder="GB" />
          <textarea className={area} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why do you need more?" />
          <button className={btn}>Ask for more storage</button>
        </form>
      ) : <button className="self-start text-xs font-semibold text-accent" onClick={() => setOpen(true)}>Need more? Ask</button>}
      {msg && <p className="text-xs">{msg}</p>}
    </div>
  );
}

export function GameworksHome() {
  const { user, me, err, load } = useMe();
  const [studioName, setStudioName] = useState("");
  const [invite, setInvite] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  if (!user) return <SignIn />;
  if (!me) return <Shell title="Your games"><p className="text-muted">{err || "Loading…"}</p></Shell>;
  const act = async (f: () => Promise<unknown>, done?: string) => {
    try { await f(); setMsg(done ?? ""); await load(); } catch (e) { setMsg(String((e as Error).message)); }
  };
  return (
    <Shell title="Your games">
      <Checks c={me.checks} />
      {msg && <p className="text-sm">{msg}</p>}
      <div className="flex flex-wrap gap-3">
        <a className={primary + " inline-flex items-center"} href="/new">Publish a game</a>
        {me.owner && <a className={btn + " inline-flex items-center"} href="/review">Review</a>}
      </div>
      <section className="grid gap-4 md:grid-cols-2">
        {me.games.length === 0 && <p className="text-muted">No games yet.</p>}
        {me.games.map((g) => (
          <a key={g.id} href={`/games/${g.id}`} className={card + " flex gap-4 hover:border-accent"}>
            {g.image ? <img src={g.image} alt="" className="h-16 w-28 rounded-xl object-cover" /> : <div className="h-16 w-28 rounded-xl bg-foreground/10" />}
            <div className="min-w-0">
              <b>{g.name}</b>
              <p className="text-xs text-muted">{statusOf(g)} · {g.all_versions.length} version{g.all_versions.length === 1 ? "" : "s"} · {g.download_count} downloads{g.studio_id ? ` · ${g.by}` : ""} · {({ public: "Public", unlisted: "Unlisted", private: "Private" } as const)[g.visibility ?? "public"]}</p>
              {g.review_note && <p className="text-xs">Note: {g.review_note}</p>}
            </div>
          </a>
        ))}
      </section>
      <section className={card + " flex flex-col gap-3"}>
        <h2 className="text-lg font-bold">Storage</h2>
        <p className="text-xs text-muted">Each version can be up to 250 GB, all versions of a game up to 470 GB, and pictures and videos up to 1 GB each.</p>
        <Usage me={me} owner={`user:${me.user.id}`} name="You" />
        {me.studios.filter((s) => s.accepted).map((s) => <Usage key={s.id} me={me} owner={`studio:${s.id}`} name={s.name} />)}
      </section>
      <section className={card + " flex flex-col gap-3"}>
        <h2 className="text-lg font-bold">Studios</h2>
        <p className="text-sm text-muted">Publish as a team. Owners and admins can publish and edit the studio&apos;s games.</p>
        {me.studios.map((s) => (
          <div key={s.id} className="flex flex-col gap-2 rounded-2xl border border-line p-3">
            <div className="flex flex-wrap items-center gap-2">
              <b>{s.name}</b><span className="text-xs text-muted">{s.accepted ? s.role : "invited"}</span>
              <a className="text-xs font-semibold text-accent" href={`/studios/${s.slug}`}>Page</a>
              {!s.accepted && (<>
                <button className={btn} disabled={!me.checks.ok} title={me.checks.ok ? "" : "Meet the publishing requirements above to join"} onClick={() => act(() => call(`studios/${s.id}/answer`, "POST", { accept: true }), `You joined ${s.name}.`)}>Join</button>
                <button className={btn} onClick={() => act(() => call(`studios/${s.id}/answer`, "POST", { accept: false }))}>Decline</button>
              </>)}
              {s.accepted && s.role !== "owner" && <button className="text-xs text-danger" onClick={() => act(() => call(`studios/${s.id}/members/${me.user.id}`, "DELETE"))}>Leave</button>}
              {s.accepted && s.role !== "member" && <button className="text-xs font-semibold text-accent" onClick={() => { const n = prompt("New name for the studio", s.name); if (n && n.trim() !== s.name) act(() => call(`studios/${s.id}`, "PATCH", { name: n }), "Studio renamed."); }}>Rename</button>}
              {s.role === "owner" && <button className="text-xs text-danger" onClick={() => confirm(`Delete ${s.name}? This can't be undone.`) && act(() => call(`studios/${s.id}`, "DELETE"), "Studio deleted.")}>Delete studio</button>}
            </div>
            {(s.people ?? []).length > 0 && (
              <ul className="flex flex-col gap-1 text-sm">
                {s.people!.map((p) => (
                  <li key={p.user_id} className="flex items-center gap-2">
                    <a className="font-semibold hover:text-accent" href={`https://game.jace.company/u/${encodeURIComponent(p.username)}`}>@{p.username}</a>
                    <span className="text-xs text-muted">{p.accepted ? p.role : "invited"}</span>
                    {p.role !== "owner" && p.user_id !== me.user.id && <button className="text-xs text-danger" onClick={() => confirm(`Remove @${p.username} from ${s.name}?`) && act(() => call(`studios/${s.id}/members/${p.user_id}`, "DELETE"), "Removed.")}>{p.accepted ? "Remove" : "Cancel invite"}</button>}
                  </li>
                ))}
              </ul>
            )}
            {s.accepted && s.role !== "member" && (
              <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), act(() => call(`studios/${s.id}/invite`, "POST", { username: invite[s.id], role: "member" }), "Invite sent."))}>
                <input className={field} placeholder="Invite by Jace Games username" value={invite[s.id] ?? ""} onChange={(e) => setInvite({ ...invite, [s.id]: e.target.value })} />
                <button className={btn}>Invite</button>
              </form>
            )}
          </div>
        ))}
        <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), act(() => call("studios", "POST", { name: studioName }), "Studio created."))}>
          <input className={field} placeholder="New studio name" value={studioName} onChange={(e) => setStudioName(e.target.value)} />
          <button className={btn} disabled={!me.checks.ok}>Create studio</button>
        </form>
      </section>
    </Shell>
  );
}

/* ---------------- The game editor ---------------- */

type Form = {
  name: string; tagline: string; description: string; long_description: string; genre: string; homepage: string; web_url: string; downloads: Partial<Record<Os, string>>;
  tags: string; languages: string; answers: Record<string, boolean>; features: Record<string, boolean>; requirements: Partial<Record<Os, Record<string, string>>>;
  released_at: string; image: string | null; imageUrl: string | null; screenshots: { key: string; url: string }[]; video: Game["video"]; youtube: string; studio: string; free: boolean; visibility: Vis; public_on_release: boolean;
};
const fromGame = (g: Game): Form => ({
  name: g.name, tagline: g.tagline, description: g.description, long_description: g.long_description, genre: g.genre, homepage: g.homepage ?? "", web_url: g.web_url ?? "",
  downloads: g.downloads ?? {}, tags: g.tags.join(", "), languages: g.languages.join(", "), answers: g.answers ?? {}, features: g.features ?? {}, requirements: g.requirements ?? {},
  released_at: g.released_at ?? "", image: null, imageUrl: g.image, screenshots: g.screenshot_files ?? [], video: g.video, youtube: g.video?.kind === "youtube" ? `https://youtu.be/${g.video.id}` : "", studio: g.studio_id ?? "", free: true, visibility: g.visibility ?? "public", public_on_release: !!g.public_on_release,
});
const blank: Form = { name: "", tagline: "", description: "", long_description: "", genre: "Other", homepage: "", web_url: "", downloads: {}, tags: "", languages: "English", answers: {}, features: { single: true }, requirements: {}, released_at: new Date().toISOString().slice(0, 10), image: null, imageUrl: null, screenshots: [], video: null, youtube: "", studio: "", free: false, visibility: "public", public_on_release: false };

function Progress({ p }: { p: { name: string; done: number; total: number } | null }) {
  if (!p) return null;
  return (
    <div className="text-xs">
      {p.name}: {sizeText(p.done)} of {sizeText(p.total)} ({Math.floor((p.done / p.total) * 100)}%)
      <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10"><div className="h-full bg-accent" style={{ width: `${(p.done / p.total) * 100}%` }} /></div>
    </div>
  );
}

export function GameEditor({ id }: { id?: string }) {
  const { user, me, err, load } = useMe();
  const [form, setForm] = useState<Form | null>(id ? null : blank);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [prog, setProg] = useState<{ name: string; done: number; total: number } | null>(null);
  const game = id ? me?.games.find((g) => g.id === id) : undefined;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (game && !form) setForm(fromGame(game));
  }, [game, form]);
  if (!user) return <SignIn />;
  if (!me || !form) return <Shell title={id ? "Edit game" : "Publish a game"}><p className="text-muted">{err || (me && id && !game ? "That game isn't yours." : "Loading…")}</p></Shell>;
  const set = (p: Partial<Form>) => setForm({ ...form, ...p });
  const studioId = game ? game.studio_id : form.studio || null;
  const media = async (file: File) => {
    setProg({ name: file.name, done: 0, total: file.size });
    try { return await uploadFile(file, { kind: "media", studio: studioId, game: id }, (done, total) => setProg({ name: file.name, done, total })); }
    catch (e) { setMsg({ ok: false, text: String((e as Error).message) }); return null; }
    finally { setProg(null); }
  };
  const save = async () => {
    setBusy(true);
    setMsg(null);
    const body = { ...form, image: form.image ?? (game?.image ? undefined : null), screenshots: form.screenshots.map((s) => s.key), video: form.video?.kind === "upload" ? form.video : form.youtube ? { kind: "youtube", url: form.youtube } : null, studio: form.studio || null, files_coming: true, free: form.free || !!game };
    try {
      const r = await call<{ game: Game }>(id ? `games/${id}` : "games", id ? "PATCH" : "POST", body);
      if (!id) location.href = `/games/${r.game.id}`;
      else (setMsg({ ok: true, text: "Saved. It's waiting for review again." }), await load());
    } catch (e) { setMsg({ ok: false, text: String((e as Error).message) }); }
    setBusy(false);
  };
  const req = (os: Os, k: string, v: string) => set({ requirements: { ...form.requirements, [os]: { ...(form.requirements[os] ?? {}), [k]: v } } });
  return (
    <Shell title={id ? `Edit ${game?.name}` : "Publish a game"}>
      <Checks c={me.checks} />
      {game && <p className="text-sm">{statusOf(game)}{game.review_note ? ` · Note: ${game.review_note}` : ""} · <a className="font-semibold text-accent" href={`/games/${game.id}/store`}>See its store page</a></p>}
      <section className={card + " grid gap-4 md:grid-cols-2"}>
        {!id && me.studios.some((s) => s.accepted && s.role !== "member") && (
          <label className={label}>Publish as
            <select className={field} value={form.studio} onChange={(e) => set({ studio: e.target.value })}>
              <option value="">Me ({me.user.username})</option>
              {me.studios.filter((s) => s.accepted && s.role !== "member").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
        <label className={label}>Name<input className={field} maxLength={60} value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label className={label}>Tagline<input className={field} maxLength={120} value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} placeholder="One catchy line" /></label>
        <label className={label}>Genre<select className={field} value={form.genre} onChange={(e) => set({ genre: e.target.value })}>{me.genres.map((g) => <option key={g}>{g}</option>)}</select></label>
        <label className={label + " md:col-span-2"}>Short description<textarea className={area} rows={2} maxLength={500} value={form.description} onChange={(e) => set({ description: e.target.value })} /></label>
        <label className={label + " md:col-span-2"}>About this game (the store page)<textarea className={area} rows={8} maxLength={8000} value={form.long_description} onChange={(e) => set({ long_description: e.target.value })} /></label>
        <label className={label}>Tags (comma separated)<input className={field} value={form.tags} onChange={(e) => set({ tags: e.target.value })} placeholder="pixel art, roguelike" /></label>
        <label className={label}>Languages<input className={field} value={form.languages} onChange={(e) => set({ languages: e.target.value })} /></label>
        <label className={label}>Who can see it
          <select className={field} value={form.visibility} onChange={(e) => set({ visibility: e.target.value as Vis })}>
            <option value="public">Public: in the store for everyone</option>
            <option value="unlisted">Unlisted: only people with the link</option>
            <option value="private">Private: only you (and your studio)</option>
          </select>
        </label>
        <div className={label}>
          <label className={label}>Release date<input type="date" className={field} value={form.released_at} onChange={(e) => set({ released_at: e.target.value })} /></label>
          {game?.released ? (
            <span className="text-xs text-muted">It&apos;s out, so this only changes the date on its store page.</span>
          ) : form.released_at > new Date().toISOString().slice(0, 10) ? (
            <label className="flex items-center gap-2 text-sm font-normal"><input type="checkbox" checked={form.public_on_release} onChange={(e) => set({ public_on_release: e.target.checked })} /> Make it public on this date (hidden until then)</label>
          ) : null}
        </div>
        <label className={label}>Website<input className={field} value={form.homepage} onChange={(e) => set({ homepage: e.target.value })} placeholder="https://" /></label>
        <label className={label}>Browser game link (optional)<input className={field} value={form.web_url} onChange={(e) => set({ web_url: e.target.value })} placeholder="https://" /></label>
      </section>

      <section className={card + " flex flex-col gap-3"}>
        <h2 className="text-lg font-bold">Pictures and video</h2>
        <label className={label}>Cover picture
          <input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const r = await uploadPicture(f); if ("error" in r) setMsg({ ok: false, text: r.error }); else set({ image: r.path, imageUrl: URL.createObjectURL(f) }); }} />
        </label>
        {form.imageUrl && <img src={form.imageUrl} alt="" className="h-28 w-52 rounded-xl object-cover" />}
        <div className="text-sm font-semibold">Screenshots (up to 8)</div>
        <div className="flex flex-wrap gap-2">
          {form.screenshots.map((s, i) => (
            <div key={s.key} className="relative"><img src={s.url} alt="" className="h-24 w-40 rounded-xl object-cover" />
              <button className="absolute right-1 top-1 rounded-full bg-black/70 px-2 text-xs text-white" onClick={() => set({ screenshots: form.screenshots.filter((_, j) => j !== i) })}>✕</button></div>
          ))}
        </div>
        {form.screenshots.length < 8 && <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple onChange={async (e) => {
          const list = [...(e.target.files ?? [])].slice(0, 8 - form.screenshots.length);
          const done: Uploaded[] = [];
          for (const f of list) { const u = await media(f); if (u) done.push(u); }
          setForm((cur) => cur && { ...cur, screenshots: [...cur.screenshots, ...done.map((d) => ({ key: d.key, url: d.url }))] });
        }} />}
        <div className="text-sm font-semibold">Trailer: upload a video (MP4 or WebM, up to 1 GB) or paste a YouTube link</div>
        {form.video?.kind === "upload" ? (
          <div className="flex items-center gap-2"><video src={form.video.url} className="h-28 rounded-xl" controls /><button className={btn} onClick={() => set({ video: null })}>Remove</button></div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <input type="file" accept="video/mp4,video/webm" onChange={async (e) => { const f = e.target.files?.[0]; const u = f && (await media(f)); if (u) setForm((cur) => cur && { ...cur, video: { kind: "upload", key: u.key, url: u.url }, youtube: "" }); }} />
            <input className={field + " max-w-sm"} placeholder="https://youtube.com/watch?v=…" value={form.youtube} onChange={(e) => set({ youtube: e.target.value })} />
          </div>
        )}
        <Progress p={prog} />
        <Usage me={me} owner={game?.studio_id ? `studio:${game.studio_id}` : form.studio ? `studio:${form.studio}` : `user:${me.user.id}`} name="Storage" />
      </section>

      <section className={card + " flex flex-col gap-3"}>
        <h2 className="text-lg font-bold">Features</h2>
        <div className="flex flex-wrap gap-4">
          {me.features.map(([k, t]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.features[k]} onChange={(e) => set({ features: { ...form.features, [k]: e.target.checked } })} />{t}</label>)}
        </div>
        <h2 className="mt-2 text-lg font-bold">System requirements (optional)</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {OSES.map(([os, name]) => (
            <div key={os} className="flex flex-col gap-1"><b className="text-sm">{name}</b>
              {(["os", "cpu", "memory", "gpu", "storage"] as const).map((k) => <input key={k} className={field} placeholder={{ os: "System (Windows 10+)", cpu: "Processor", memory: "Memory (4 GB)", gpu: "Graphics", storage: "Space (2 GB)" }[k]} value={form.requirements[os]?.[k] ?? ""} onChange={(e) => req(os, k, e.target.value)} />)}
            </div>
          ))}
        </div>
      </section>

      <section className={card + " flex flex-col gap-2"}>
        <h2 className="text-lg font-bold">Content (sets the age rating)</h2>
        {me.questions.map((q) => <label key={q.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.answers[q.id]} onChange={(e) => set({ answers: { ...form.answers, [q.id]: e.target.checked } })} />{q.text}</label>)}
        {!game && <label className="mt-2 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.free} onChange={(e) => set({ free: e.target.checked })} />My game is free to download and play</label>}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button className={primary} disabled={busy || !me.checks.ok || !!prog} onClick={save}>{busy ? "Saving…" : id ? "Save changes" : "Save and continue to files"}</button>
        {game && <button className="h-10 rounded-full border border-danger/50 px-4 text-sm font-semibold text-danger" onClick={async () => { if (confirm(`Delete ${game.name} and all its files? This can't be undone.`)) { await call(`games/${game.id}`, "DELETE").catch(() => {}); location.href = "/"; } }}>Delete game</button>}
        {msg && <p className={`text-sm ${msg.ok ? "" : "text-danger"}`}>{msg.text}</p>}
      </div>
      {game && <Versions game={game} me={me} reload={load} />}
      {game && <Achievements game={game} />}
    </Shell>
  );
}

function Versions({ game, me, reload }: { game: Game; me: Me; reload: () => Promise<unknown> }) {
  const [version, setVersion] = useState("");
  const [changelog, setChangelog] = useState("");
  const [files, setFiles] = useState<Partial<Record<Os, Uploaded & { sha256: string; start?: string; first_run?: string }>>>({});
  const [prog, setProg] = useState<{ name: string; done: number; total: number } | null>(null);
  const [msg, setMsg] = useState("");
  const abort = useRef<AbortController | null>(null);
  const pick = async (os: Os, f: File) => {
    abort.current = new AbortController();
    setMsg("");
    setProg({ name: f.name, done: 0, total: f.size });
    try {
      const u = await uploadFile(f, { kind: "game", studio: game.studio_id, game: game.id, signal: abort.current.signal }, (done, total) => setProg({ name: f.name, done, total }));
      setFiles((cur) => ({ ...cur, [os]: { ...u, sha256: "" } }));
    } catch (e) { setMsg(String((e as Error).message)); }
    setProg(null);
  };
  return (
    <section className={card + " flex flex-col gap-3"}>
      <h2 className="text-lg font-bold">Versions and files</h2>
      <p className="text-xs text-muted">Each new version is reviewed before it&apos;s in the store. Older versions stay downloadable. Up to {sizeText(me.limits.version)} per version.</p>
      {game.all_versions.map((v) => (
        <div key={v.id} className="flex flex-wrap items-center gap-2 rounded-2xl border border-line p-3 text-sm">
          <b>{v.version}</b><span className="text-muted">{STATUS[v.status] ?? v.status} · {sizeText(v.size)} · {new Date(v.date).toLocaleDateString()}</span>
          <span className="text-xs text-muted">{Object.keys(v.files).join(", ")}</span>
          {v.review_note && <span className="text-xs">Note: {v.review_note}</span>}
          <button className="ml-auto text-xs text-danger" onClick={async () => { if (confirm(`Delete version ${v.version} and its files?`)) { await call(`games/${game.id}/versions/${v.id}`, "DELETE").catch(() => {}); await reload(); } }}>Delete</button>
        </div>
      ))}
      <div className="grid gap-3 md:grid-cols-2">
        <label className={label}>New version<input className={field} value={version} onChange={(e) => setVersion(e.target.value)} placeholder="1.0" /></label>
        <label className={label + " md:col-span-2"}>What&apos;s new<textarea className={area} rows={3} value={changelog} onChange={(e) => setChangelog(e.target.value)} /></label>
      </div>
      {OSES.map(([os, name]) => (
        <div key={os} className="flex flex-wrap items-center gap-2 text-sm">
          <b className="w-20">{name}</b>
          {files[os] ? (<>
            <span>{files[os]!.name} ({sizeText(files[os]!.size)})</span>
            <input className={field + " max-w-xs"} placeholder="SHA-256 (optional)" value={files[os]!.sha256} onChange={(e) => setFiles({ ...files, [os]: { ...files[os]!, sha256: e.target.value } })} />
            {/\.(zip|tar\.gz|tgz|tar\.xz)$/i.test(files[os]!.name) && (<>
              <input className={field + " max-w-xs"} placeholder="Program to start, like MyGame/run.sh" value={files[os]!.start ?? ""} onChange={(e) => setFiles({ ...files, [os]: { ...files[os]!, start: e.target.value } })} />
              <input className={field + " max-w-xs"} placeholder="First-run script (optional), like setup.sh" value={files[os]!.first_run ?? ""} onChange={(e) => setFiles({ ...files, [os]: { ...files[os]!, first_run: e.target.value } })} />
            </>)}
            <button className="text-xs text-danger" onClick={async () => { await call("uploads/cancel", "POST", { key: files[os]!.key }).catch(() => {}); setFiles({ ...files, [os]: undefined }); }}>Remove</button>
          </>) : <input type="file" disabled={!!prog} onChange={(e) => e.target.files?.[0] && pick(os, e.target.files[0])} />}
        </div>
      ))}
      <Progress p={prog} />
      <Usage me={me} owner={game.studio_id ? `studio:${game.studio_id}` : `user:${me.user.id}`} name="Storage" />
      <p className="text-xs text-muted">Have lots of files? Put the whole game folder in a <b>.zip</b> (or .tar.gz) and upload that. The launcher unpacks it, then starts the program you name (paths inside the zip). A first-run script runs once, before the game&apos;s first start, for setup like installing extras.</p>
      {prog && <button className={btn + " self-start"} onClick={() => abort.current?.abort()}>Cancel upload</button>}
      <button className={primary + " self-start"} disabled={!!prog || !version || !Object.values(files).some(Boolean)} onClick={async () => {
        try {
          await call(`games/${game.id}/versions`, "POST", { version, changelog, files: Object.fromEntries(Object.entries(files).filter(([, f]) => f).map(([os, f]) => [os, { key: f!.key, sha256: f!.sha256, start: f!.start, first_run: f!.first_run }])) });
          setFiles({}); setVersion(""); setChangelog(""); setMsg("Version sent for review."); await reload();
        } catch (e) { setMsg(String((e as Error).message)); }
      }}>Add version</button>
      {msg && <p className="text-sm">{msg}</p>}
    </section>
  );
}

/* ---------------- Review (site owner) ---------------- */

type ReviewData = { games: Game[]; versions: (Ver & { game: string; game_id: string; total_bytes: number; created_at: string })[]; storage: { id: string; owner: string; gb: number; reason: string }[] };
type Ach = { key: string; name: string; description: string; hidden: boolean };
/** A game's achievements, and how a game unlocks them. */
function Achievements({ game }: { game: Game }) {
  const [list, setList] = useState<Ach[] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    call<{ achievements: Ach[] }>(`games/${game.id}/achievements`).then((r) => setList(r.achievements), () => setList([]));
  }, [game.id]);
  const edit = (i: number, p: Partial<Ach>) => setList((l) => l!.map((a, j) => (j === i ? { ...a, ...p } : a)));
  if (!list) return null;
  return (
    <section className={card + " flex flex-col gap-3"}>
      <h2 className="text-xl font-bold">Achievements</h2>
      <p className="text-sm text-muted">Players see these on the game&apos;s store page and in the launcher, with how many players have each one.</p>
      {list.map((a, i) => (
        <div key={i} className="grid gap-2 rounded-2xl border border-line p-3 md:grid-cols-[160px_1fr_1fr_auto]">
          <input className={field} placeholder="ID, like first_win" value={a.key} onChange={(e) => edit(i, { key: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "") })} />
          <input className={field} placeholder="Name" value={a.name} onChange={(e) => edit(i, { name: e.target.value })} />
          <input className={field} placeholder="How to get it" value={a.description} onChange={(e) => edit(i, { description: e.target.value })} />
          <div className="flex items-center gap-2 text-xs">
            <label className="flex items-center gap-1"><input type="checkbox" checked={a.hidden} onChange={(e) => edit(i, { hidden: e.target.checked })} /> Hidden</label>
            <button className="text-danger" onClick={() => setList(list.filter((_, j) => j !== i))}>Remove</button>
          </div>
        </div>
      ))}
      <div className="flex gap-2">
        <button className={btn} disabled={list.length >= 100} onClick={() => setList([...list, { key: "", name: "", description: "", hidden: false }])}>Add an achievement</button>
        <button className={primary} onClick={async () => { try { const r = await call<{ achievements: Ach[] }>(`games/${game.id}/achievements`, "PUT", { achievements: list }); setList(r.achievements); setMsg({ ok: true, text: "Achievements saved." }); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } }}>Save achievements</button>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-accent" : "text-danger"}`}>{msg.text}</p>}
      <details className="rounded-2xl border border-line p-3 text-sm">
        <summary className="cursor-pointer font-semibold">How to unlock achievements from your game</summary>
        <div className="mt-3 flex flex-col gap-3">
          <p>When the Jace Games Launcher starts your game, it gives it a <b>play key</b> for that player in the environment variable <code>JACE_PLAY_TOKEN</code> (and the address in <code>JACE_PLAY_API</code>). The key works for 24 hours, only for your game. If it&apos;s missing, the game wasn&apos;t started from the launcher: just skip achievements.</p>
          <p><b>Unlock one</b> (send the ID you set above). Unlocking it again does nothing, so it&apos;s safe to repeat:</p>
          <pre className="overflow-x-auto rounded-xl bg-foreground/[.06] p-3 text-xs">{`POST https://game.jace.company/api/play/unlock
Authorization: Bearer <JACE_PLAY_TOKEN>
Content-Type: application/json

{"achievement": "first_win"}`}</pre>
          <p><b>JavaScript / Node</b></p>
          <pre className="overflow-x-auto rounded-xl bg-foreground/[.06] p-3 text-xs">{`const key = process.env.JACE_PLAY_TOKEN;
if (key) await fetch("https://game.jace.company/api/play/unlock", {
  method: "POST",
  headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
  body: JSON.stringify({ achievement: "first_win" }),
});`}</pre>
          <p><b>Python</b></p>
          <pre className="overflow-x-auto rounded-xl bg-foreground/[.06] p-3 text-xs">{`import os, json, urllib.request
key = os.environ.get("JACE_PLAY_TOKEN")
if key:
    req = urllib.request.Request("https://game.jace.company/api/play/unlock",
        data=json.dumps({"achievement": "first_win"}).encode(),
        headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    urllib.request.urlopen(req)`}</pre>
          <p><b>Godot 4 (GDScript)</b></p>
          <pre className="overflow-x-auto rounded-xl bg-foreground/[.06] p-3 text-xs">{`var key = OS.get_environment("JACE_PLAY_TOKEN")
if key != "":
    var http = HTTPRequest.new()
    add_child(http)
    http.request("https://game.jace.company/api/play/unlock",
        ["Authorization: Bearer " + key, "Content-Type: application/json"],
        HTTPClient.METHOD_POST, JSON.stringify({"achievement": "first_win"}))`}</pre>
          <p><b>Unity (C#)</b></p>
          <pre className="overflow-x-auto rounded-xl bg-foreground/[.06] p-3 text-xs">{`var key = System.Environment.GetEnvironmentVariable("JACE_PLAY_TOKEN");
if (!string.IsNullOrEmpty(key)) {
    var req = new UnityWebRequest("https://game.jace.company/api/play/unlock", "POST");
    req.uploadHandler = new UploadHandlerRaw(System.Text.Encoding.UTF8.GetBytes("{\"achievement\":\"first_win\"}"));
    req.downloadHandler = new DownloadHandlerBuffer();
    req.SetRequestHeader("Authorization", "Bearer " + key);
    req.SetRequestHeader("Content-Type", "application/json");
    yield return req.SendWebRequest();
}`}</pre>
          <p><b>See what the player has:</b> <code>GET https://game.jace.company/api/play/achievements</code> with the same Authorization header.</p>
          <p className="text-muted">Achievements show up once the game is approved and in the store. Players need the Jace Games Launcher 0.6 or newer. More in the <a className="font-semibold text-accent" href="/docs#api">docs</a>.</p>
        </div>
      </details>
    </section>
  );
}

export function GameworksReview() {
  const { user, me } = useMe();
  const [d, setD] = useState<ReviewData | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});
  const load = useCallback(() => call<ReviewData>("review").then(setD, () => {}), []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (me?.owner) void load();
  }, [me, load]);
  if (!user) return <SignIn />;
  if (!me?.owner || !d) return <Shell title="Review"><p className="text-muted">{me && !me.owner ? "Only the site owner can review." : "Loading…"}</p></Shell>;
  const decide = async (type: string, id: string, decision: string, extra: Record<string, unknown> = {}) => {
    await call("review", "POST", { type, id, decision, note: note[id] ?? "", ...extra }).catch((e) => alert(e.message));
    await load();
  };
  const noteBox = (id: string) => <input className={field} placeholder="Note (sent to them)" value={note[id] ?? ""} onChange={(e) => setNote({ ...note, [id]: e.target.value })} />;
  return (
    <Shell title="Review">
      <h2 className="text-xl font-bold">Games ({d.games.length})</h2>
      {d.games.map((g) => (
        <div key={g.id} className={card + " flex flex-col gap-2 text-sm"}>
          <a className="text-base font-bold text-accent" href={`/games/${g.id}/store`}>{g.name}</a><span className="text-muted">by {g.by} · {g.genre} · rated {g.rating}</span>
          <p>{g.description}</p>
          {g.all_versions.map((v) => <p key={v.id} className="text-xs">Version {v.version}: {Object.entries(v.files).map(([os, f]) => `${os} ${f!.name} (${sizeText(f!.size)})${f!.start ? ` starts ${f!.start}` : ""}${f!.first_run ? ` · first run ${f!.first_run}` : ""}${f!.sha256 ? ` sha256 ${f!.sha256.slice(0, 12)}…` : ""}`).join(" · ")}</p>)}
          {noteBox(g.id)}
          <div className="flex gap-2"><button className={primary} onClick={() => decide("game", g.id, "approve")}>Approve</button><button className={btn} onClick={() => decide("game", g.id, "reject")}>Reject</button></div>
        </div>
      ))}
      <h2 className="text-xl font-bold">New versions ({d.versions.length})</h2>
      {d.versions.map((v) => (
        <div key={v.id} className={card + " flex flex-col gap-2 text-sm"}>
          <b>{v.game} {v.version}</b><span className="text-xs">{Object.entries(v.files).map(([os, f]) => `${os}: ${f!.name} (${sizeText(f!.size)})`).join(" · ")}</span>
          <p className="whitespace-pre-wrap">{v.changelog}</p>
          {noteBox(v.id)}
          <div className="flex gap-2"><button className={primary} onClick={() => decide("version", v.id, "approve")}>Approve</button><button className={btn} onClick={() => decide("version", v.id, "reject")}>Reject</button></div>
        </div>
      ))}
      <h2 className="text-xl font-bold">Storage requests ({d.storage.length})</h2>
      {d.storage.map((r) => (
        <div key={r.id} className={card + " flex flex-col gap-2 text-sm"}>
          <b>{r.gb} GB for {r.owner}</b><p>{r.reason}</p>
          <div className="flex gap-2"><button className={primary} onClick={() => decide("storage", r.id, "approve")}>Approve</button><button className={btn} onClick={() => decide("storage", r.id, "deny")}>Deny</button></div>
        </div>
      ))}
    </Shell>
  );
}
