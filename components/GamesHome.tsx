"use client";

import { useEffect, useRef, useState } from "react";
import { GameGrid } from "@/components/GameGrid";
import { SyncStatus } from "@/components/SyncStatus";
import { LAUNCHER_RELEASES, LAUNCHER_REPO, LIVE_URL, OS_LABEL, launcherDownload, type LauncherOs } from "@/lib/sites";

/** Which installer to offer first (worked out in the browser). */
function detectOs(): LauncherOs {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("mac")) return "mac";
  if (ua.includes("linux") && !ua.includes("android")) return "linux";
  return "windows";
}

/**
 * The Jace Games home page: the launcher download up top, and when you
 * scroll down, every game to play right here in the browser (solo or with
 * friends).
 */
export function GamesHome({ released }: { released: boolean }) {
  const [os, setOs] = useState<LauncherOs>("windows");
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOs(detectOs()), []);
  const others = (Object.keys(OS_LABEL) as LauncherOs[]).filter((o) => o !== os);
  // macOS: which kind of Mac? (asked in a little box)
  const [askMac, setAskMac] = useState(false);

  return (
    <div className="flex flex-col gap-16">
      <section className="flex min-h-[70vh] flex-col items-center justify-center gap-6 text-center">
        <p className="rounded-full border border-line bg-panel px-3 py-1 text-sm font-semibold text-muted">Free, open source, every game free</p>
        <h1 className="max-w-3xl font-display text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
          All your games in <span className="text-accent">one launcher</span>
        </h1>
        <p className="max-w-2xl text-lg text-muted">
          Jace Games Launcher keeps your Steam games, Minecraft and any other game or app in one library, with a store where every game is
          free, an in-game overlay, and it stays light on memory.
        </p>
        {!released ? (
          <div className="flex flex-col items-center gap-3">
            <span className="inline-flex h-14 cursor-default items-center gap-3 rounded-full border border-line bg-panel px-8 text-lg font-bold text-muted">Coming soon</span>
            <p className="text-sm text-muted">
              The launcher is being tested right now.{" "}
              <a href={LAUNCHER_REPO} className="font-semibold text-foreground hover:underline">
                Follow it on GitHub
              </a>
            </p>
          </div>
        ) : (
        <div className="flex flex-col items-center gap-3">
          {os === "mac" ? (
            <button type="button" onClick={() => setAskMac(true)} className="inline-flex h-14 items-center gap-3 rounded-full bg-accent px-8 text-lg font-bold text-on-accent shadow-lg transition-colors hover:bg-accent-hover">
              <span aria-hidden="true">⬇</span> Download for macOS
            </button>
          ) : (
            <a href={launcherDownload(os)} className="inline-flex h-14 items-center gap-3 rounded-full bg-accent px-8 text-lg font-bold text-on-accent shadow-lg transition-colors hover:bg-accent-hover">
              <span aria-hidden="true">⬇</span> Download for {OS_LABEL[os]}
            </a>
          )}
          <p className="text-sm text-muted">
            Also for{" "}
            {others.map((o, i) => (
              <span key={o}>
                {o === "mac" ? (
                  <button type="button" onClick={() => setAskMac(true)} className="font-semibold text-foreground hover:underline">
                    {OS_LABEL[o]}
                  </button>
                ) : (
                  <a href={launcherDownload(o)} className="font-semibold text-foreground hover:underline">
                    {OS_LABEL[o]}
                  </a>
                )}
                {i < others.length - 1 ? " and " : ""}
              </span>
            ))}
            {" · "}
            <a href={LAUNCHER_RELEASES} className="hover:underline">
              all downloads
            </a>
            {" · "}
            <a href={LAUNCHER_REPO} className="hover:underline">
              source on GitHub
            </a>
          </p>
        </div>
        )}
        {askMac && <MacChoice onClose={() => setAskMac(false)} />}
        <a href="#games" className="mt-6 flex flex-col items-center gap-1 text-sm font-semibold text-muted hover:text-foreground">
          Or play in your browser
          <span aria-hidden="true" className="text-xl">
            ↓
          </span>
        </a>
      </section>

      <section id="games" className="flex scroll-mt-24 flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-3xl font-extrabold tracking-tight">Play in your browser</h2>
            <p className="max-w-xl text-muted">Quick games for keyboard or touch. Play solo, or pick 👥 Multiplayer to play with friends.</p>
          </div>
          <SyncStatus />
        </div>
        <GameGrid />
      </section>

      <section className="flex flex-col items-start gap-3 rounded-3xl border border-line bg-panel p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight">Jace Live</h2>
          <p className="text-muted">Quiz and party games for the whole room: host on the big screen, everyone plays from their phone.</p>
        </div>
        <a href={LIVE_URL} className="inline-flex h-11 shrink-0 items-center rounded-full border border-line px-5 font-semibold hover:bg-accent/10">
          Open Jace Live ↗
        </a>
      </section>
    </div>
  );
}

/** "Which Mac do you have?": Apple Silicon (M1 and newer) or Intel. */
function MacChoice({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    ref.current?.querySelector("a")?.focus();
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const option = "flex flex-col items-start gap-0.5 rounded-2xl border border-line bg-background px-4 py-3 text-left hover:border-accent hover:bg-accent/10";
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mac-choice-title"
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-sm flex-col gap-3 rounded-3xl border border-line bg-panel p-5 text-left shadow-xl"
      >
        <h2 id="mac-choice-title" className="font-display text-xl font-extrabold">
          Which Mac do you have?
        </h2>
        <a href={launcherDownload("macArm")} onClick={onClose} className={option}>
          <span className="font-semibold">Apple Silicon</span>
          <span className="text-xs text-muted">M1, M2, M3, M4 and newer (most Macs from late 2020 on)</span>
        </a>
        <a href={launcherDownload("macIntel")} onClick={onClose} className={option}>
          <span className="font-semibold">Intel</span>
          <span className="text-xs text-muted">Older Macs with an Intel processor</span>
        </a>
        <p className="text-xs text-muted">Not sure? Apple menu  → About This Mac: it says &ldquo;Chip&rdquo; (Apple Silicon) or &ldquo;Processor&rdquo; (Intel).</p>
        <button type="button" onClick={onClose} className="self-end rounded-full px-3 py-1.5 text-sm font-semibold text-muted hover:bg-foreground/[.05]">
          Cancel
        </button>
      </div>
    </div>
  );
}
