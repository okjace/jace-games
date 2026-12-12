import Link from "next/link";
import { GameworksAccount } from "@/components/gameworks/Account";

/**
 * Gameworks is its own site: its own title bar and footer instead of Jace Games'
 * (the shared ones are hidden here; the root layout still provides sign-in and styles).
 */
export default function GameworksLayout({ children }: { children: React.ReactNode }) {
  const link = "rounded-full px-3 py-1.5 text-sm font-semibold text-muted transition-colors hover:bg-foreground/[.05] hover:text-foreground";
  return (
    <>
      <style>{`[data-site-header],[data-site-footer]{display:none!important}[data-site-main]{max-width:none!important;padding:0!important}`}</style>
      <header className="sticky top-0 z-40 border-b border-line bg-panel/85 shadow-[0_1px_0_rgba(0,0,0,0.02),0_8px_24px_-16px_rgba(0,0,0,0.18)] backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-black text-on-accent">G</span>
            <span className="font-display text-lg font-extrabold tracking-tight">Jace <span className="text-accent">Gameworks</span></span>
          </Link>
          <nav className="flex items-center gap-1">
            <Link href="/" className={link}>Dashboard</Link>
            <Link href="/new" className={link}>Publish a game</Link>
            <Link href="/docs" className={link}>Docs</Link>
          </nav>
          <div className="ml-auto"><GameworksAccount /></div>
        </div>
      </header>
      {children}
      <footer className="mt-16 border-t border-line py-8 text-center text-xs text-muted">
        Gameworks is where people publish free games to the Jace Games store · © {new Date().getFullYear()} Jace
      </footer>
    </>
  );
}
