import Link from "next/link";

/**
 * Gameworks is its own site: its own title bar and footer instead of Jace Games'
 * (the shared ones are hidden here; the root layout still provides sign-in and styles).
 */
export default function GameworksLayout({ children }: { children: React.ReactNode }) {
  const link = "rounded-lg px-3 py-1.5 text-sm font-semibold text-white/75 hover:bg-white/10 hover:text-white";
  return (
    <>
      <style>{`[data-site-header],[data-site-footer]{display:none!important}`}</style>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0d1117] text-white">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-orange-400 to-rose-500 text-sm font-black">G</span>
            <span className="text-lg font-extrabold tracking-tight">Gameworks</span>
          </Link>
          <nav className="flex items-center gap-1">
            <Link href="/" className={link}>Dashboard</Link>
            <Link href="/new" className={link}>Publish a game</Link>
            <a href="https://game.jace.company/store" className={link}>Store ↗</a>
          </nav>
        </div>
      </header>
      {children}
      <footer className="mt-16 border-t border-line py-8 text-center text-xs text-muted">
        Gameworks is where people publish free games to the Jace Games store · © {new Date().getFullYear()} Jace
      </footer>
    </>
  );
}
