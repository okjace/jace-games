"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useScores } from "@/components/ScoresProvider";
import { Logo } from "./Logo";
import { useSeason } from "./ThemeContext";
import { SoundToggle } from "./SeasonFx";
import { AccountMenu } from "./AccountMenu";
import { LookMenu } from "./LookToggle";

/** The menu bar: every part of Jace Games. `match` decides which item is lit up. */
const LINKS: { href: string; label: string; icon: string; signedIn?: boolean; match?: (p: string) => boolean }[] = [
  { href: "/", label: "Home", icon: "🏠", match: (p) => p === "/" },
  { href: "/#games", label: "Games", icon: "🎮", match: (p) => p.startsWith("/play") || p.startsWith("/r/") },
  { href: "/leaderboards", label: "Leaderboards", icon: "🏆", match: (p) => p.startsWith("/leaderboards") },
  { href: "/people", label: "People", icon: "👥", match: (p) => p.startsWith("/people") || p.startsWith("/u/") },
  { href: "/store", label: "Store", icon: "🛒", match: (p) => p.startsWith("/store") },
];

export function signInHref(next: string): string {
  return `/api/auth/signin?next=${encodeURIComponent(next)}`;
}

export function SiteHeader() {
  const season = useSeason();
  const pathname = usePathname();
  const { user } = useScores();
  const links = LINKS.filter((l) => !l.signedIn || user);

  return (
    <header data-site-header className="sticky top-0 z-40 border-b border-line bg-panel/85 shadow-[0_1px_0_rgba(0,0,0,0.02),0_8px_24px_-16px_rgba(0,0,0,0.18)] backdrop-blur-md">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center gap-2 px-3 py-2 sm:gap-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Jace Games home">
          <span className="inline-flex">
            <Logo />
          </span>
          <span className="hidden font-display text-xl font-extrabold tracking-tight sm:inline">Jace</span>
          <span className="rounded-lg bg-accent px-2 py-0.5 font-display text-sm font-extrabold uppercase tracking-wider text-white shadow-sm">
            Games
          </span>
        </Link>
        <NavRow>
          {links.map((link) => {
            const active = link.match ? link.match(pathname) : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                aria-label={link.label}
                title={link.label}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 font-medium transition-[background-color,transform] hover:-translate-y-0.5 xl:px-3 ${
                  active ? "bg-accent text-on-accent shadow-sm" : "text-muted hover:bg-accent/10 hover:text-foreground"
                }`}
              >
                <span aria-hidden="true" className="text-base leading-none">
                  {link.icon}
                </span>
                {/* Labels when there's room; just icons when it's tight (the page you're on keeps its label). */}
                <span className={active ? "inline" : "hidden xl:inline"}>{link.label}</span>
              </Link>
            );
          })}
        </NavRow>
        <form action="/search" role="search" className="hidden shrink-0 md:block">
          <input name="q" type="search" placeholder="Search" aria-label="Search games" className="w-32 rounded-full border border-line bg-background/60 px-3 py-1.5 text-sm outline-none transition-[width] focus:w-48 focus:border-accent" />
        </form>
        <div className="flex shrink-0 items-center gap-1">
          <Link href="/search" aria-label="Search" title="Search" className="rounded-full p-2 text-muted hover:bg-accent/10 md:hidden">🔍</Link>
          <SoundToggle season={season} />
          <LookMenu />
          <AccountMenu pathname={pathname} />
        </div>
      </div>
    </header>
  );
}

/**
 * The menu row. If even the icons don't fit (small phones), it scrolls
 * sideways, with a ◀ or ▶ button only on a side that has more to see.
 */
function NavRow({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setMore({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    check();
    el.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, []);
  const go = (dir: -1 | 1) => ref.current?.scrollBy({ left: dir * Math.max(120, (ref.current?.clientWidth ?? 200) * 0.7), behavior: "smooth" });
  const arrow = "absolute top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-panel text-sm font-bold shadow-md hover:bg-accent hover:text-on-accent";
  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      {more.left && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-[5] w-10 bg-gradient-to-r from-panel to-transparent" />
          <button type="button" onClick={() => go(-1)} aria-label="More menu to the left" className={`${arrow} left-0`}>
            ◀
          </button>
        </>
      )}
      <nav ref={ref} className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto scroll-smooth py-1 text-sm xl:gap-1" aria-label="Jace Live">
        {children}
      </nav>
      {more.right && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-[5] w-10 bg-gradient-to-l from-panel to-transparent" />
          <button type="button" onClick={() => go(1)} aria-label="More menu to the right" className={`${arrow} right-0`}>
            ▶
          </button>
        </>
      )}
    </div>
  );
}
