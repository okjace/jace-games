import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Reviews } from "@/components/store/Reviews";
import { Download, Shots } from "@/components/store/StoreParts";
import { CATALOG } from "@/lib/launcherCatalog";
import { FEATURES } from "@/lib/launcherGamesServer";
import { storeGame } from "@/lib/storeGames";
import { gameAchievements } from "@/lib/achievements";
import { getSession } from "@/lib/session";
import { gameProfileStore } from "@/lib/db/gameProfiles";
import { LAUNCHER_RELEASES } from "@/lib/sites";

export const revalidate = 120;
const RATING: Record<string, string> = { everyone: "Everyone", teen: "Teen", violent: "Violent", mature: "Mature" };
const OS: Record<string, string> = { windows: "Windows", macos: "Mac", linux: "Linux" };
const size = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1024 ** 2))} MB`);
const day = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "");

async function find(id: string) {
  const g = await storeGame(id).catch(() => null);
  if (g) return g;
  const c = CATALOG.find((x) => x.id === id);
  return c ? { ...c, tagline: "", long_description: c.long_description ?? "", tags: [], languages: [], video: null, screenshots: c.screenshots ?? [], features: {}, requirements: {}, released_at: null, updated_at: null, download_count: 0, reasons: [], studio: null, versions: [], latest: null, by: "", web_url: null, published: false, visibility: "public", preview: "" } : null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const g = await find((await params).id);
  return g ? { title: `${g.name} · Store`, description: g.tagline || g.description, openGraph: g.image ? { images: [g.image] } : undefined } : { title: "Store" };
}

/** One game's store page on the web: trailer, screenshots, downloads (every version), details. */
export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const g = await find((await params).id);
  if (!g) notFound();
  const latest = g.latest;
  const session = await getSession().catch(() => null);
  const ach = await gameAchievements(g.id, session?.user.id).catch(() => ({ achievements: [], players: 0 }));
  // The maker's public profile (when they have one).
  const ownerId = (g as { owner_id?: string }).owner_id;
  const byName = !g.studio && ownerId ? ((await gameProfileStore().get(ownerId).catch(() => null))?.username ?? null) : null;
  const v = g.video as { kind: "upload"; url: string } | { kind: "youtube"; id: string } | null;
  const req = g.requirements as Partial<Record<string, Record<string, string>>>;
  return (
    <main className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1fr_300px]">
      <div className="flex min-w-0 flex-col gap-5">
        {g.preview && <p className="rounded-2xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm font-semibold">{g.preview}</p>}
        {g.visibility === "unlisted" && !g.preview && <p className="text-xs text-muted">Unlisted: only people with the link can see this game.</p>}
        <div>
          <a href="https://game.jace.company/store" className="text-sm font-semibold text-accent">← Store</a>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">{g.name}</h1>
          {g.tagline && <p className="text-lg text-muted">{g.tagline}</p>}
          {(g.studio || g.by) && <p className="text-sm">by {g.studio ? <a className="font-semibold text-accent" href={`https://gameworks.jace.company/studios/${g.studio.slug}`}>{g.studio.name}</a> : byName ? <a className="font-semibold text-accent" href={`/u/${encodeURIComponent(byName)}`}>{g.by}</a> : <b>{g.by}</b>}</p>}
        </div>
        {v?.kind === "upload" ? <video src={v.url} controls playsInline poster={g.image ?? undefined} className="aspect-video w-full rounded-2xl bg-black" /> : v?.kind === "youtube" ? (
          <iframe className="aspect-video w-full rounded-2xl" src={`https://www.youtube-nocookie.com/embed/${v.id}`} title="Trailer" allow="encrypted-media; picture-in-picture; fullscreen" />
        ) : g.image ? <img src={g.image} alt="" className="aspect-video w-full rounded-2xl object-cover" /> : null}
        <Shots urls={g.screenshots} />
        <section className="whitespace-pre-wrap">{g.long_description || g.description}</section>
        {Object.keys(req).length > 0 && (
          <section>
            <h2 className="mb-2 text-xl font-bold">System requirements</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {Object.entries(req).map(([os, r]) => (
                <div key={os} className="rounded-2xl border border-line p-3 text-sm"><b>{OS[os]}</b>{Object.entries(r ?? {}).map(([k, x]) => <p key={k}><span className="text-muted">{({ os: "System", cpu: "Processor", memory: "Memory", gpu: "Graphics", storage: "Space" } as Record<string, string>)[k]}:</span> {x}</p>)}</div>
              ))}
            </div>
          </section>
        )}
        {g.versions.length > 0 && (
          <section>
            <h2 className="mb-2 text-xl font-bold">What&apos;s new in {latest!.version}</h2>
            <p className="whitespace-pre-wrap text-sm">{latest!.changelog || "No notes for this version."}</p>
            {g.versions.length > 1 && (
              <details className="mt-4">
                <summary className="cursor-pointer font-semibold">Older versions ({g.versions.length - 1})</summary>
                <div className="mt-2 flex flex-col gap-3">
                  {g.versions.slice(1).map((x) => (
                    <div key={x.id} className="rounded-2xl border border-line p-3 text-sm">
                      <b>{x.version}</b> <span className="text-muted">· {day(x.date)}</span>
                      {x.changelog && <p className="mt-1 whitespace-pre-wrap text-muted">{x.changelog}</p>}
                      <div className="mt-2 flex flex-wrap gap-2">{Object.entries(x.files).map(([os, f]) => <Download key={os} id={g.id} href={f!.url}>{OS[os]} · {size(f!.size)}</Download>)}</div>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </section>
        )}
        {ach.achievements.length > 0 && (
          <section>
            <h2 className="mb-2 text-xl font-bold">Achievements <span className="text-sm font-normal text-muted">{ach.achievements.length}{ach.achievements.some((a) => a.unlocked_at) ? ` · you have ${ach.achievements.filter((a) => a.unlocked_at).length}` : ""}</span></h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {ach.achievements.map((a, i) => (
                <div key={i} className={`flex items-center gap-3 rounded-2xl border p-3 text-sm ${a.unlocked_at ? "border-accent/60 bg-accent/10" : "border-line"}`}>
                  <span className="text-2xl" aria-hidden="true">{a.unlocked_at ? "🏆" : a.hidden ? "❔" : "🔒"}</span>
                  <span className="min-w-0 flex-1"><b>{a.name}</b><span className="block text-muted">{a.description}</span></span>
                  <span className="shrink-0 text-xs text-muted">{a.percent}% of players</span>
                </div>
              ))}
            </div>
          </section>
        )}
        <Reviews gameId={g.id} versions={g.versions.map((x) => x.version)} />
      </div>
      <aside className="flex flex-col gap-4">
        {g.image && <img src={g.image} alt="" className="aspect-video w-full rounded-2xl object-cover" />}
        <div className="flex flex-col gap-2 rounded-3xl border border-line bg-panel p-4">
          <p className="text-2xl font-bold">Free</p>
          {latest ? Object.entries(latest.files).map(([os, f]) => <Download key={os} main id={g.id} href={f!.url}>Download for {OS[os]} · {size(f!.size)}</Download>)
            : Object.entries(g.downloads ?? {}).map(([os, u]) => <Download key={os} main id={g.id} href={u!}>Download for {OS[os]}</Download>)}
          {g.web_url && <a className="inline-flex h-12 items-center justify-center rounded-full border border-line font-semibold" href={g.web_url}>Play in the browser</a>}
          <a className="text-center text-sm text-accent" href={LAUNCHER_RELEASES}>Get it in the Jace Games Launcher</a>
          {latest?.files && Object.values(latest.files).some((f) => f?.sha256) && <p className="break-all text-xs text-muted">SHA-256: {Object.entries(latest.files).map(([os, f]) => f?.sha256 && `${OS[os]} ${f.sha256}`).filter(Boolean).join(" · ")}</p>}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-muted">Genre</dt><dd>{g.genre}</dd>
          <dt className="text-muted">Rating</dt><dd>{RATING[g.rating] ?? g.rating}{g.reasons.length ? ` (${g.reasons.join(", ").toLowerCase()})` : ""}</dd>
          {latest && (<><dt className="text-muted">Version</dt><dd>{latest.version}</dd></>)}
          {g.released_at && (<><dt className="text-muted">Released</dt><dd>{day(g.released_at)}</dd></>)}
          {g.updated_at && g.published && (<><dt className="text-muted">Updated</dt><dd>{day(g.updated_at)}</dd></>)}
          {g.published && (<><dt className="text-muted">Downloads</dt><dd>{g.download_count.toLocaleString()}</dd></>)}
          {g.languages.length > 0 && (<><dt className="text-muted">Languages</dt><dd>{g.languages.join(", ")}</dd></>)}
        </dl>
        {FEATURES.some(([k]) => (g.features as Record<string, boolean>)[k]) && <ul className="flex flex-wrap gap-2">{FEATURES.filter(([k]) => (g.features as Record<string, boolean>)[k]).map(([k, t]) => <li key={k} className="rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold">{t}</li>)}</ul>}
        {g.tags.length > 0 && <p className="text-xs text-muted">Tags: {g.tags.join(", ")}</p>}
        {g.homepage && <a className="text-sm text-accent" href={g.homepage} rel="nofollow noreferrer">Website</a>}
      </aside>
    </main>
  );
}
