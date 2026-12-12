/** Where the Jace sites and the launcher live. */
export const GAMES_URL = "https://game.jace.company";
export const LIVE_URL = "https://live.jace.company";
export const LAUNCHER_REPO = "https://github.com/okjace/jace-games-launcher";
export const LAUNCHER_RELEASES = `${LAUNCHER_REPO}/releases/latest`;

/** The launcher's installers (file names the GitHub Actions build uses). macOS has one for Apple Silicon and one for Intel. */
export const LAUNCHER_FILES = {
  windows: { label: "Windows", file: "JaceGamesLauncher-windows-x64-setup.exe" },
  macArm: { label: "macOS (Apple Silicon)", file: "JaceGamesLauncher-macos-arm64.dmg" },
  macIntel: { label: "macOS (Intel)", file: "JaceGamesLauncher-macos-x64.dmg" },
  linux: { label: "Linux", file: "JaceGamesLauncher-linux-x86_64.AppImage" },
} as const;
export type LauncherFile = keyof typeof LAUNCHER_FILES;
/** The systems people pick from (macOS then asks which kind of Mac). */
export type LauncherOs = "windows" | "mac" | "linux";
export const OS_LABEL: Record<LauncherOs, string> = { windows: "Windows", mac: "macOS", linux: "Linux" };
export const launcherDownload = (f: LauncherFile) => `${LAUNCHER_REPO}/releases/latest/download/${LAUNCHER_FILES[f].file}`;

/** Gameworks: where people publish games (the same app, on its own address). gameworks.localhost works for testing. */
export const GAMEWORKS_HOST = "gameworks.jace.company";
export const GAMEWORKS_URL = `https://${GAMEWORKS_HOST}`;
export const isGameworksHost = (host: string | null | undefined) => !!host && /^gameworks\.(jace\.company|localhost)(:\d+)?$/.test(host);
