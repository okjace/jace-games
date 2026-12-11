"use client";

/** Uploads a picture (PNG, JPG, GIF or WebP, up to 5 MB): asks the site for an upload link, then sends the file there. */
export async function uploadPicture(file: File): Promise<{ path: string } | { error: string }> {
  if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(file.type)) return { error: "Pick a PNG, JPG, GIF or WebP picture." };
  if (file.size > 5 * 1024 * 1024) return { error: "Pictures can be at most 5 MB." };
  const res = await fetch("/api/profiles/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: file.type, size: file.size }) }).catch(() => null);
  const start = await res?.json().catch(() => null);
  if (!res?.ok || !start?.uploadUrl) return { error: start?.error ?? "Couldn't start the upload." };
  const put = await fetch(start.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file }).catch(() => null);
  return put?.ok ? { path: start.path as string } : { error: "The upload didn't finish. Check your internet and try again." };
}
