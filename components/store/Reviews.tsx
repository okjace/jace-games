"use client";

import { useCallback, useEffect, useState } from "react";
import { useScores } from "@/components/ScoresProvider";
import { signInHref } from "@/components/site/SiteHeader";

/** The store's reviews: stars, text, the reviewer's computer, play time, helpful votes and developer replies. */

type R = {
  id: string; username: string; picture: string | null; stars: number; body: string; recommended: boolean; specs: Record<string, string>;
  playtime_minutes: number; version: string; source: string; helpful: number; voted: boolean; reply: string; created_at: string; edited: boolean;
};
type Data = { count: number; average: number; counts: number[]; recommended: number; reviews: R[]; mine: R | null; can_reply: boolean; owner: boolean };

const field = "h-10 w-full rounded-xl border border-line bg-background px-3 outline-none focus:border-accent";
const hours = (m: number) => (m < 60 ? `${m} min` : `${(m / 60).toFixed(m < 600 ? 1 : 0)} hours`);
const Stars = ({ n, size = "text-base" }: { n: number; size?: string }) => <span className={`${size} text-amber-400`} aria-label={`${n} stars`}>{"★".repeat(Math.round(n))}<span className="text-foreground/20">{"★".repeat(5 - Math.round(n))}</span></span>;

function guessOs() {
  const ua = navigator.userAgent;
  return /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "";
}

export function Reviews({ gameId, versions }: { gameId: string; versions: string[] }) {
  const { user } = useScores();
  const [d, setD] = useState<Data | null>(null);
  const [sort, setSort] = useState("helpful");
  const [form, setForm] = useState<{ stars: number; body: string; recommended: boolean; hours: string; version: string; specs: Record<string, string> } | null>(null);
  const [msg, setMsg] = useState("");
  const [reply, setReply] = useState<Record<string, string>>({});
  const load = useCallback(() => fetch(`/api/store/reviews/${gameId}?sort=${sort}`, { cache: "no-store" }).then((r) => r.json()).then(setD, () => {}), [gameId, sort]);
  useEffect(() => {
    void load();
  }, [load]);
  const post = async (path: string, method: string, body?: unknown) => {
    const r = await fetch(`/api/store/reviews/${path}`, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
    const x = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(x.error ?? "Something went wrong.");
    await load();
  };
  const open = () => {
    const m = d?.mine;
    const nav = navigator as Navigator & { deviceMemory?: number };
    setForm({
      stars: m?.stars ?? 5, body: m?.body ?? "", recommended: m?.recommended ?? true, hours: m ? String(Math.round((m.playtime_minutes / 60) * 10) / 10) : "", version: m?.version ?? versions[0] ?? "",
      specs: m?.specs ?? { os: guessOs(), cpu: nav.hardwareConcurrency ? `${nav.hardwareConcurrency} cores` : "", memory: nav.deviceMemory ? `${nav.deviceMemory}+ GB` : "", gpu: "" },
    });
  };
  if (!d) return null;
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">Reviews</h2>
      <div className="flex flex-wrap items-center gap-6 rounded-3xl border border-line bg-panel p-4">
        <div className="text-center"><p className="text-4xl font-bold">{d.count ? d.average.toFixed(1) : "–"}</p><Stars n={d.average} /><p className="text-xs text-muted">{d.count} review{d.count === 1 ? "" : "s"}</p></div>
        <div className="flex min-w-48 flex-1 flex-col gap-0.5">
          {[5, 4, 3, 2, 1].map((s) => (
            <div key={s} className="flex items-center gap-2 text-xs"><span className="w-3">{s}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-foreground/10"><div className="h-full bg-amber-400" style={{ width: `${d.count ? (d.counts[s - 1] / d.count) * 100 : 0}%` }} /></div><span className="w-6 text-right text-muted">{d.counts[s - 1]}</span></div>
          ))}
        </div>
        {d.count > 0 && <p className="text-sm">👍 {Math.round((d.recommended / d.count) * 100)}% recommend it</p>}
      </div>
      {!user ? <a className="text-sm font-semibold text-accent" href={signInHref(location.pathname)}>Sign in to write a review</a> : !form ? (
        <button className="h-10 self-start rounded-full bg-accent px-5 text-sm font-semibold text-on-accent" onClick={open}>{d.mine ? "Edit your review" : "Write a review"}</button>
      ) : (
        <form className="flex flex-col gap-3 rounded-3xl border border-line bg-panel p-4" onSubmit={async (e) => {
          e.preventDefault();
          try { await post(gameId, "POST", { ...form, playtime_minutes: Math.round(Number(form.hours || 0) * 60) }); setForm(null); setMsg("Thanks for your review!"); } catch (er) { setMsg((er as Error).message); }
        }}>
          <div className="flex items-center gap-1">{[1, 2, 3, 4, 5].map((s) => <button type="button" key={s} className={`text-3xl ${s <= form.stars ? "text-amber-400" : "text-foreground/20"}`} onClick={() => setForm({ ...form, stars: s })} aria-label={`${s} stars`}>★</button>)}</div>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-1"><input type="radio" checked={form.recommended} onChange={() => setForm({ ...form, recommended: true })} />👍 I recommend it</label>
            <label className="flex items-center gap-1"><input type="radio" checked={!form.recommended} onChange={() => setForm({ ...form, recommended: false })} />👎 I don&apos;t</label>
          </div>
          <textarea className="w-full rounded-xl border border-line bg-background px-3 py-2" rows={5} maxLength={3000} placeholder="What did you like or not like?" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-sm">Hours played<input className={field} type="number" min={0} step="0.5" value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} /></label>
            {versions.length > 0 && <label className="text-sm">Version played<select className={field} value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })}>{versions.map((v) => <option key={v}>{v}</option>)}</select></label>}
            {(["os", "cpu", "memory", "gpu"] as const).map((k) => <label key={k} className="text-sm">{{ os: "System", cpu: "Processor", memory: "Memory", gpu: "Graphics card" }[k]}<input className={field} maxLength={80} value={form.specs[k] ?? ""} onChange={(e) => setForm({ ...form, specs: { ...form.specs, [k]: e.target.value } })} /></label>)}
          </div>
          <p className="text-xs text-muted">Reviews from the Jace Games Launcher fill in your computer and play time for you.</p>
          <div className="flex gap-2">
            <button className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">Post review</button>
            <button type="button" className="h-10 rounded-full border border-line px-4 text-sm" onClick={() => setForm(null)}>Cancel</button>
            {d.mine && <button type="button" className="ml-auto text-sm text-danger" onClick={() => post(`r/${d.mine!.id}`, "DELETE").then(() => setForm(null))}>Delete my review</button>}
          </div>
        </form>
      )}
      {msg && <p className="text-sm">{msg}</p>}
      {d.count > 1 && (
        <select className="h-9 self-start rounded-full border border-line bg-background px-3 text-sm" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="helpful">Most helpful</option><option value="new">Newest</option><option value="high">Highest rated</option><option value="low">Lowest rated</option>
        </select>
      )}
      {d.reviews.map((r) => (
        <article key={r.id} className="flex flex-col gap-2 rounded-3xl border border-line bg-panel p-4">
          <div className="flex flex-wrap items-center gap-2">
            {r.picture ? <img src={r.picture} alt="" className="h-8 w-8 rounded-full object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/20 font-bold">{r.username[0]}</span>}
            <a className="font-bold hover:text-accent" href={`https://game.jace.company/u/${encodeURIComponent(r.username)}`}>{r.username}</a><Stars n={r.stars} /><span className="text-sm">{r.recommended ? "👍 Recommends" : "👎 Doesn't recommend"}</span>
            <span className="ml-auto text-xs text-muted">{new Date(r.created_at).toLocaleDateString()}{r.edited ? " · edited" : ""}</span>
          </div>
          <p className="text-xs text-muted">
            {r.playtime_minutes > 0 && <>🕒 {hours(r.playtime_minutes)} played{r.source === "launcher" ? " (tracked by the launcher)" : ""} · </>}
            {r.version && <>Version {r.version} · </>}
            {Object.values(r.specs).filter(Boolean).join(" · ")}
          </p>
          {r.body && <p className="whitespace-pre-wrap text-sm">{r.body}</p>}
          {r.reply && <div className="rounded-2xl bg-accent/10 p-3 text-sm"><b className="text-xs">Developer reply</b><p className="whitespace-pre-wrap">{r.reply}</p></div>}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button className={`rounded-full border px-3 py-1 ${r.voted ? "border-accent text-accent" : "border-line"}`} disabled={!user} onClick={() => post(`r/${r.id}/helpful`, "POST", {}).catch((e) => setMsg(e.message))}>👍 Helpful ({r.helpful})</button>
            {d.can_reply && (<>
              <input className="h-8 flex-1 rounded-full border border-line bg-background px-3" placeholder={r.reply ? "Change your reply" : "Reply as the developer"} value={reply[r.id] ?? ""} onChange={(e) => setReply({ ...reply, [r.id]: e.target.value })} />
              <button className="rounded-full border border-line px-3 py-1" onClick={() => post(`r/${r.id}/reply`, "POST", { reply: reply[r.id] ?? "" }).catch((e) => setMsg(e.message))}>Reply</button>
            </>)}
            {d.owner && <button className="text-danger" onClick={() => post(`r/${r.id}`, "DELETE")}>Take down</button>}
          </div>
        </article>
      ))}
    </section>
  );
}
