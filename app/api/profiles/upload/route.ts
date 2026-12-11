import { NextResponse, type NextRequest } from "next/server";
import { uploadStore } from "@/lib/db/liveUploads";
import { THEME_UPLOAD, UPLOAD } from "@/lib/live/media";
import { allow } from "@/lib/rateLimit";
import { LAUNCHER_CORS, sessionFrom } from "@/lib/requestSession";

const MAX = 5 * 1024 * 1024;

/**
 * Start a picture upload (profile picture, banner, a published game's picture):
 * { type, size } → { path, uploadUrl }. PUT the file to uploadUrl, then save the path.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await sessionFrom(req);
  if (!session) return NextResponse.json({ error: "Sign in with Jace to upload." }, { status: 401, headers: LAUNCHER_CORS });
  if (!allow(`profile-upload:${session.user.id}`, 10, 60_000)) return NextResponse.json({ error: "Slow down a little!" }, { status: 429, headers: LAUNCHER_CORS });
  const body = ((await req.json().catch(() => null)) ?? {}) as { type?: unknown; size?: unknown };
  const info = typeof body.type === "string" ? THEME_UPLOAD.types[body.type] : undefined;
  if (!info || info.kind !== "image") return NextResponse.json({ error: "Upload a picture (PNG, JPG, GIF or WebP)." }, { status: 400, headers: LAUNCHER_CORS });
  const size = Number(body.size);
  if (!Number.isInteger(size) || size <= 0) return NextResponse.json({ error: "That file is empty." }, { status: 400, headers: LAUNCHER_CORS });
  if (size > MAX) return NextResponse.json({ error: "Pictures can be at most 5 MB." }, { status: 413, headers: LAUNCHER_CORS });
  const store = uploadStore();
  try {
    const since = new Date(Date.now() - 86_400_000).toISOString();
    if ((await store.countSince(session.user.id, since)) >= UPLOAD.perDay) return NextResponse.json({ error: `You can upload ${UPLOAD.perDay} files a day.` }, { status: 429, headers: LAUNCHER_CORS });
    const folder = session.user.id.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 64) || "user";
    const path = `${folder}/${crypto.randomUUID()}.${info.ext}`;
    const { uploadUrl } = await store.begin({ user_id: session.user.id, path, type: body.type as string, bytes: size });
    return NextResponse.json({ path, uploadUrl }, { headers: LAUNCHER_CORS });
  } catch {
    return NextResponse.json({ error: "Uploads aren't working right now. Try again in a bit." }, { status: 503, headers: LAUNCHER_CORS });
  }
}

export function OPTIONS(): NextResponse {
  return new NextResponse(null, { status: 204, headers: LAUNCHER_CORS });
}
