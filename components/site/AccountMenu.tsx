"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useScores } from "@/components/ScoresProvider";
import { UserAvatar } from "@/components/UserLook";
import type { SessionUser } from "@/lib/types";

type Account = SessionUser & { current: boolean };

/** A full page load (sign-in goes through the server and Jace, not the app's router). */
function goTo(url: string) {
  window.location.assign(url);
}

const cookie = (name: string) => typeof document !== "undefined" && document.cookie.split("; ").some((c) => c.startsWith(`${name}=`) && c.length > name.length + 1);

/**
 * Signing in by itself: when someone opens Jace Live signed out, ask Jace
 * quietly (prompt=none). Signed in to Jace → back with a code, no clicks.
 * Not signed in (or auto sign-in switched off) → back with an error, and the
 * Sign in button shows. Never again for 6 hours after a no, and never after
 * signing out on purpose (see lib/accounts.ts).
 */
export function AutoSignIn() {
  const { user } = useScores();
  useEffect(() => {
    if (user || window.top !== window || navigator.webdriver) return;
    if (cookie("jg_auto_tried") || cookie("jg_signed_out")) return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("error") || url.pathname.startsWith("/api/")) return;
    window.location.replace(`/api/auth/signin?silent=1&next=${encodeURIComponent(url.pathname + url.search)}`);
  }, [user]);
  return null;
}

/**
 * The account button in the top bar: the Jace accounts used on this device
 * (current one first). Tap one to switch to it, "add another Jace account"
 * shows Jace's account picker, ✕ forgets one, and "sign out of all" forgets
 * them all.
 */
export function AccountMenu({ pathname }: { pathname: string }) {
  const { user } = useScores();
  const [open, setOpen] = useState(false);
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const next = encodeURIComponent(pathname);

  const load = async () => {
    const res = await fetch("/api/auth/accounts", { cache: "no-store" }).catch(() => null);
    const b = await res?.json().catch(() => null);
    setAccounts((b?.accounts as Account[] | undefined) ?? []);
  };
  // Signed out: are there saved accounts to switch back to? (Then "Sign in" opens the menu.)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!user) void load();
  }, [user]);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const switchTo = async (a: Account) => {
    setBusy(a.id);
    setMsg(null);
    const res = await fetch("/api/auth/accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ switch: a.id }) }).catch(() => null);
    const b = await res?.json().catch(() => null);
    if (b?.ok) return window.location.reload();
    // Its sign-in ran out: sign it in again with Jace (the account picker).
    if (b?.reauth) return goTo(`/api/auth/signin?add=1&next=${next}`);
    setBusy(null);
    setMsg(b?.error ?? "couldn't switch, try again");
    void load();
  };
  const remove = async (a: Account) => {
    setBusy(a.id);
    await fetch("/api/auth/accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ remove: a.id }) }).catch(() => null);
    if (a.current) return goTo("/");
    setBusy(null);
    void load();
  };

  const saved = accounts ?? [];
  const others = saved.filter((a) => !a.current);
  const signInHref = `/api/auth/signin?next=${next}`;
  if (!user && saved.length === 0) {
    return (
      <a href={signInHref} className="flex h-9 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent shadow-sm transition-colors hover:bg-accent-hover">
        Sign in
      </a>
    );
  }

  const row = "flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-accent/10 disabled:opacity-60";
  return (
    <div ref={ref} className="relative">
      {user ? (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Your accounts"
          className="flex items-center gap-2 rounded-full border border-line bg-panel py-1 pl-1 pr-1 text-sm font-medium transition-colors hover:bg-accent/10 2xl:pr-3"
        >
          <UserAvatar userId={user.id} name={user.displayName || user.username} picture={user.picture} size={26} />
          <span className="hidden max-w-32 truncate 2xl:inline">{user.displayName || user.username}</span>
        </button>
      ) : (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex h-9 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent shadow-sm transition-colors hover:bg-accent-hover">
          Sign in
        </button>
      )}
      {open && (
        <div className="jl-pop-in absolute right-0 top-11 z-[80] flex w-72 flex-col gap-1 rounded-2xl border border-line bg-panel p-2 text-sm text-foreground shadow-xl">
          {user && (
            <>
              <div className="flex items-center gap-2.5 rounded-xl bg-accent/10 px-2 py-2">
                <UserAvatar userId={user.id} name={user.displayName || user.username} picture={user.picture} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{user.displayName || user.username}</span>
                  <span className="block truncate text-xs text-muted">@{user.username} · signed in ✓</span>
                </span>
              </div>
              <Link href="/profile" onClick={() => setOpen(false)} className={row}>
                😎 your profile
              </Link>
            </>
          )}
          {others.length > 0 && <p className="px-2 pt-2 text-xs font-bold text-muted">{user ? "switch to" : "your accounts on this device"}</p>}
          {others.map((a) => (
            <div key={a.id} className="flex items-center gap-1">
              <button type="button" disabled={!!busy} onClick={() => void switchTo(a)} className={row} title={`Switch to ${a.displayName || a.username}`}>
                <UserAvatar userId={a.id} name={a.displayName || a.username} picture={a.picture} size={28} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{a.displayName || a.username}</span>
                  <span className="block truncate text-xs text-muted">@{a.username}</span>
                </span>
                {busy === a.id && <span className="text-xs text-muted">…</span>}
              </button>
              <button type="button" disabled={!!busy} onClick={() => void remove(a)} aria-label={`Remove ${a.displayName || a.username} from this device`} title="remove from this device" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-danger/10 hover:text-danger">
                ✕
              </button>
            </div>
          ))}
          {msg && <p className="px-2 text-xs font-semibold text-danger">{msg}</p>}
          <div className="my-1 border-t border-line" />
          {user ? (
            <a href={`/api/auth/signin?add=1&next=${next}`} className={row}>
              ➕ add another Jace account
            </a>
          ) : (
            <a href={signInHref} className={row}>
              🔑 sign in with Jace
            </a>
          )}
          {user && (
            <form action="/api/auth/signout" method="post">
              <button type="submit" className={row}>
                👋 sign out
              </button>
            </form>
          )}
          {saved.length > 0 && (
            <form action="/api/auth/signout?all=1" method="post">
              <button type="submit" className={row}>
                🧹 sign out of all (forget them on this device)
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
