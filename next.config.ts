import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets the dev server be opened on 127.0.0.1 as well as localhost, so two
  // accounts can be signed in at once when trying multiplayer locally.
  allowedDevOrigins: ["127.0.0.1"],
  // Jace Games (game.jace.company): the browser games, rooms and the launcher.
  // Jace Live moved to its own site, so its pages go there.
  async redirects() {
    const live = "https://live.jace.company";
    return ["/live", "/live/:path*", "/join", "/challenge", "/studio", "/studio/:path*", "/community", "/community/:path*", "/replay/:path*", "/locker", "/themes", "/themes/:path*"].map(
      (source) => ({ source, destination: `${live}${source.replace(/\/:path\*$/, "/:path*")}`, permanent: false }),
    );
  },
  images: {
    // Jace avatars can be hosted anywhere (Vercel Blob, GitHub, …), so they're
    // rendered with a plain <img> rather than next/image.
    unoptimized: true,
  },
};

export default nextConfig;
