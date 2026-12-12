/**
 * The Jace Games Launcher's store: free games picked by Jace (all free and open source),
 * each with a content rating for the launcher's content filter:
 * "everyone", "teen", "violent" (strong violence) or "mature" (adult content).
 * Downloads go to each game's official download page.
 */
export type CatalogGame = {
  id: string;
  name: string;
  description: string;
  genre: string;
  rating: "everyone" | "teen" | "violent" | "mature";
  image: string | null;
  homepage: string;
  downloads: Partial<Record<"windows" | "macos" | "linux", string>>;
  /** "owner/repo": the launcher downloads the newest GitHub release's file for each system itself. */
  github?: string;
  /** Words that file's name contains, per system ("{arch}" = the computer's chip: arm64 or x86_64). */
  assets?: Partial<Record<"windows" | "macos" | "linux", string[]>>;
  /** Store page media (from the game's Steam page, lib/catalogMedia.json). */
  screenshots?: string[];
  long_description?: string;
};

const steamArt = (appid: number) => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`;
const everywhere = (url: string) => ({ windows: url, macos: url, linux: url });

import MEDIA from "./catalogMedia.json";

const RAW: CatalogGame[] = [
  {
    id: "supertuxkart",
    name: "SuperTuxKart",
    description: "Kart racing with power-ups, battle arenas and online races.",
    genre: "Racing",
    rating: "everyone",
    image: null,
    homepage: "https://supertuxkart.net",
    downloads: everywhere("https://supertuxkart.net/Download"),
    github: "supertuxkart/stk-code",
    assets: { windows: ["installer-x86_64", ".exe"], macos: ["mac", ".zip"], linux: ["linux-x86_64", ".tar.gz"] },
  },
  {
    id: "luanti",
    name: "Luanti",
    description: "A block-building sandbox (formerly Minetest) with thousands of free games and mods.",
    genre: "Sandbox",
    rating: "everyone",
    image: null,
    homepage: "https://www.luanti.org",
    downloads: everywhere("https://www.luanti.org/downloads/"),
    github: "luanti-org/luanti",
    assets: { windows: ["win64", ".zip"], macos: ["macos", "{arch}", ".zip"] },
  },
  {
    id: "mindustry",
    name: "Mindustry",
    description: "Build factories and conveyor belts to defend your core against waves.",
    genre: "Strategy",
    rating: "everyone",
    image: null,
    homepage: "https://mindustrygame.github.io",
    downloads: everywhere("https://anuke.itch.io/mindustry"),
  },
  {
    id: "openttd",
    name: "OpenTTD",
    description: "Build a transport empire with trains, buses, ships and planes.",
    genre: "Simulation",
    rating: "everyone",
    image: steamArt(1536610),
    homepage: "https://www.openttd.org",
    downloads: everywhere("https://www.openttd.org/downloads/openttd-releases/latest"),
  },
  {
    id: "supertux",
    name: "SuperTux",
    description: "A classic side-scrolling platformer starring Tux the penguin.",
    genre: "Platformer",
    rating: "everyone",
    image: null,
    homepage: "https://www.supertux.org",
    downloads: everywhere("https://www.supertux.org/download.html"),
    github: "SuperTux/supertux",
    assets: { windows: ["win64-portable", ".zip"], macos: ["darwin-{arch}", ".dmg"], linux: [".appimage"] },
  },
  {
    id: "pixelwheels",
    name: "Pixel Wheels",
    description: "A retro top-down racing game for up to four players on one screen.",
    genre: "Racing",
    rating: "everyone",
    image: null,
    homepage: "https://agateau.com/projects/pixelwheels/",
    downloads: everywhere("https://agateau.itch.io/pixelwheels"),
    github: "agateau/pixelwheels",
    assets: { windows: ["windows64", ".zip"], macos: ["mac", ".zip"], linux: ["linux64", ".zip"] },
  },
  {
    id: "endless-sky",
    name: "Endless Sky",
    description: "Explore the galaxy, trade, take missions and upgrade your ship.",
    genre: "Space",
    rating: "teen",
    image: steamArt(404410),
    homepage: "https://endless-sky.github.io",
    downloads: everywhere("https://endless-sky.github.io/download.html"),
    github: "endless-sky/endless-sky",
    assets: { windows: ["win64", ".zip"], macos: [".dmg"], linux: [".appimage"] },
  },
  {
    id: "wesnoth",
    name: "The Battle for Wesnoth",
    description: "Turn-based fantasy strategy with long campaigns and online battles.",
    genre: "Strategy",
    rating: "teen",
    image: steamArt(599390),
    homepage: "https://www.wesnoth.org",
    downloads: everywhere("https://www.wesnoth.org/#download"),
  },
  {
    id: "0ad",
    name: "0 A.D.",
    description: "Historical real-time strategy: build a civilization and lead armies.",
    genre: "Strategy",
    rating: "teen",
    image: null,
    homepage: "https://play0ad.com",
    downloads: everywhere("https://play0ad.com/download/"),
  },
  {
    id: "veloren",
    name: "Veloren",
    description: "A big multiplayer voxel RPG: explore, craft and fight monsters.",
    genre: "RPG",
    rating: "teen",
    image: null,
    homepage: "https://veloren.net",
    downloads: everywhere("https://veloren.net/download/"),
  },
  {
    id: "xonotic",
    name: "Xonotic",
    description: "A fast arena shooter.",
    genre: "Shooter",
    rating: "violent",
    image: null,
    homepage: "https://xonotic.org",
    downloads: everywhere("https://xonotic.org/download/"),
  },
];

/** The catalog, with each game's screenshots, description and cover added where there are some. */
export const CATALOG: CatalogGame[] = RAW.map((g) => {
  const m = (MEDIA as Record<string, { image?: string; screenshots?: string[]; long_description?: string }>)[g.id];
  return m ? { ...g, image: g.image ?? m.image ?? null, screenshots: m.screenshots ?? [], long_description: m.long_description ?? "" } : g;
});
