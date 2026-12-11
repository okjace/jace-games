import { NextResponse, type NextRequest } from "next/server";
import { ProfileError, myProfile, saveProfile, viewOf } from "@/lib/gameProfilesServer";
import { allow } from "@/lib/rateLimit";
import { LAUNCHER_CORS, sessionFrom } from "@/lib/requestSession";

/** GET: your Jace Games profile (made the first time). PATCH {username?, displayName?, bio?, pronouns?, website?, links?, avatar?, banner?, accent?, public?}: save it. */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await sessionFrom(req);
  if (!session) return NextResponse.json({ error: "Sign in with Jace." }, { status: 401, headers: LAUNCHER_CORS });
  return NextResponse.json({ profile: viewOf(await myProfile(session), session.user.picture) }, { headers: { ...LAUNCHER_CORS, "Cache-Control": "no-store" } });
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const session = await sessionFrom(req);
  if (!session) return NextResponse.json({ error: "Sign in with Jace." }, { status: 401, headers: LAUNCHER_CORS });
  if (!allow(`profile-save:${session.user.id}`, 20, 60_000)) return NextResponse.json({ error: "Slow down a little!" }, { status: 429, headers: LAUNCHER_CORS });
  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  try {
    return NextResponse.json({ profile: viewOf(await saveProfile(session, body), session.user.picture) }, { headers: LAUNCHER_CORS });
  } catch (e) {
    if (e instanceof ProfileError) return NextResponse.json({ error: e.message }, { status: e.status, headers: LAUNCHER_CORS });
    throw e;
  }
}

export function OPTIONS(): NextResponse {
  return new NextResponse(null, { status: 204, headers: LAUNCHER_CORS });
}
