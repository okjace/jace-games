"use client";

import { upload as blobUpload } from "@vercel/blob/client";

/**
 * Uploads a file for Gameworks. Small pictures and videos go to Vercel Blob; everything else
 * goes straight to Cloudflare R2 in parts (several at once, each retried), so huge games work.
 */
export type Uploaded = { key: string; url: string; name: string; size: number };

async function api<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(`/api/gameworks/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "Upload failed.");
  return d as T;
}

function putPart(url: string, blob: Blob, onBytes: (n: number) => void, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    let last = 0;
    x.upload.onprogress = (e) => (onBytes(e.loaded - last), (last = e.loaded));
    x.onload = () => {
      const etag = x.getResponseHeader("ETag");
      if (x.status >= 200 && x.status < 300 && etag) resolve(etag);
      else (onBytes(-last), reject(new Error(etag ? `Part failed (${x.status}).` : "The storage didn't share the ETag header (check the bucket's CORS).")));
    };
    x.onerror = () => (onBytes(-last), reject(new Error("Network error.")));
    signal.addEventListener("abort", () => x.abort());
    x.send(blob);
  });
}

export async function uploadFile(file: File, opts: { kind: "game" | "media"; studio?: string | null; game?: string | null; signal?: AbortSignal }, onProgress: (done: number, total: number) => void): Promise<Uploaded> {
  const signal = opts.signal ?? new AbortController().signal;
  const start = await api<{ key: string; store: "blob" | "r2"; type?: string; partSize: number; parts: number }>("uploads", { kind: opts.kind, name: file.name, size: file.size, studio: opts.studio || null, game: opts.game || null });
  const { key } = start;
  try {
    if (start.store === "blob") {
      const b = await blobUpload(key, file, { access: "public", handleUploadUrl: "/api/gameworks/blob", contentType: start.type, abortSignal: signal, onUploadProgress: (p) => onProgress(p.loaded, file.size) });
      return (await api<{ file: Uploaded }>("uploads/done", { key, url: b.url })).file;
    }
    let sent = 0;
    const bump = (n: number) => onProgress((sent += n), file.size);
    const etags: { part: number; etag: string }[] = [];
    const todo = Array.from({ length: start.parts }, (_, i) => i + 1);
    let urls: Record<number, string> = {};
    const linkFor = async (n: number) => {
      if (!urls[n]) urls = { ...urls, ...(await api<{ urls: Record<number, string> }>("uploads/parts", { key, parts: todo.filter((p) => p >= n).slice(0, 40) })).urls };
      return urls[n];
    };
    const worker = async () => {
      for (let n = todo.shift(); n !== undefined; n = todo.shift()) {
        const blob = file.slice((n - 1) * start.partSize, Math.min(n * start.partSize, file.size));
        for (let attempt = 1; ; attempt++) {
          if (signal.aborted) throw new Error("Upload cancelled.");
          try {
            etags.push({ part: n, etag: await putPart(await linkFor(n), blob, bump, signal) });
            break;
          } catch (e) {
            if (attempt >= 4 || signal.aborted) throw e;
            await new Promise((r) => setTimeout(r, 1500 * attempt));
          }
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(4, start.parts) }, worker));
    return (await api<{ file: Uploaded }>("uploads/done", { key, parts: etags })).file;
  } catch (e) {
    await api("uploads/cancel", { key }).catch(() => {});
    throw e;
  }
}

export const sizeText = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
