import { NextResponse, type NextRequest } from "next/server";
import { bumpDownloads } from "@/lib/db/gameworks";
import { allow } from "@/lib/rateLimit";
import { LAUNCHER_CORS } from "@/lib/requestSession";

/** POST: a store game finished downloading (counted once per address per game per day). */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const { id } = await ctx.params;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (/^[0-9a-f-]{36}$/.test(id) && allow(`dl:${id}:${ip}`, 1, 86_400_000)) await bumpDownloads(id).catch(() => {});
  return new NextResponse(null, { status: 204, headers: LAUNCHER_CORS });
}
export function OPTIONS(): NextResponse {
  return new NextResponse(null, { status: 204, headers: LAUNCHER_CORS });
}
