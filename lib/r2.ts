import "server-only";
import { createHash, createHmac } from "crypto";

/**
 * Cloudflare R2 (S3-compatible) with no extra packages: AWS Signature V4 by hand.
 * Big files go up in parts straight from the browser (signed links), so they never pass through Vercel.
 * Settings: R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL, and R2_ENDPOINT or CLOUDFLARE_ACCOUNT_ID.
 */

const env = () => {
  const endpoint = (process.env.R2_ENDPOINT || (process.env.CLOUDFLARE_ACCOUNT_ID ? `https://${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com` : "")).replace(/\/$/, "");
  const { R2_ACCESS_KEY_ID: id, R2_SECRET_ACCESS_KEY: secret, R2_BUCKET: bucket, R2_PUBLIC_URL: pub } = process.env;
  return endpoint && id && secret && bucket && pub ? { endpoint, id, secret, bucket, pub: pub.replace(/\/$/, "") } : null;
};
export const r2Ready = () => !!env();
export const publicUrl = (key: string) => `${env()?.pub ?? ""}/${key.split("/").map(encodeURIComponent).join("/")}`;

const sha = (s: string | Buffer) => createHash("sha256").update(s).digest("hex");
const hmac = (k: Buffer | string, s: string) => createHmac("sha256", k).update(s).digest();
const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/** Signs a request. query: extra query values. presign: seconds (puts the signature in the link). */
function sign(method: string, key: string, query: Record<string, string>, opts: { presign?: number; body?: string; headers?: Record<string, string> } = {}) {
  const e = env();
  if (!e) throw new Error("R2 isn't set up (see lib/r2.ts).");
  const url = new URL(`${e.endpoint}/${e.bucket}/${key.split("/").map(enc).join("/")}`);
  const now = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = now.slice(0, 8);
  const scope = `${day}/auto/s3/aws4_request`;
  const headers: Record<string, string> = { host: url.host, ...(opts.headers ?? {}) };
  const payload = opts.presign ? "UNSIGNED-PAYLOAD" : sha(opts.body ?? "");
  if (!opts.presign) Object.assign(headers, { "x-amz-date": now, "x-amz-content-sha256": payload });
  const signedHeaders = Object.keys(headers).map((h) => h.toLowerCase()).sort().join(";");
  const q: Record<string, string> = { ...query };
  if (opts.presign) Object.assign(q, { "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": `${e.id}/${scope}`, "X-Amz-Date": now, "X-Amz-Expires": String(opts.presign), "X-Amz-SignedHeaders": signedHeaders });
  const qs = Object.keys(q).sort().map((k) => `${enc(k)}=${enc(q[k])}`).join("&");
  const canonHeaders = Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).trim()]).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}:${v}\n`).join("");
  const canonical = [method, url.pathname, qs, canonHeaders, signedHeaders, payload].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", now, scope, sha(canonical)].join("\n");
  const kSign = hmac(hmac(hmac(hmac(`AWS4${e.secret}`, day), "auto"), "s3"), "aws4_request");
  const signature = createHmac("sha256", kSign).update(toSign).digest("hex");
  url.search = qs;
  if (opts.presign) {
    url.search = `${qs}&X-Amz-Signature=${signature}`;
    return { url: url.toString(), headers: {} as Record<string, string> };
  }
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${e.id}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  delete headers.host;
  return { url: url.toString(), headers };
}

async function send(method: string, key: string, query: Record<string, string> = {}, body?: string, extra?: Record<string, string>) {
  const s = sign(method, key, query, { body, headers: extra });
  const res = await fetch(s.url, { method, headers: s.headers, body });
  if (!res.ok && res.status !== 404) throw new Error(`R2 ${method} answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res;
}

/** The upload id kept for files sent in one piece (no multipart upload on R2). */
export const SINGLE = "single";
/** Starts a multipart upload; returns its id. */
export async function startUpload(key: string, type: string): Promise<string> {
  const text = await (await send("POST", key, { uploads: "" }, "", { "content-type": type })).text();
  const id = /<UploadId>([^<]+)<\/UploadId>/.exec(text)?.[1];
  if (!id) throw new Error("R2 didn't start the upload.");
  return id;
}
/** A signed link the browser PUTs one part to (good for 6 hours). */
export const partUrl = (key: string, uploadId: string, part: number) => sign("PUT", key, { partNumber: String(part), uploadId }, { presign: 6 * 3600 }).url;

export async function finishUpload(key: string, uploadId: string, parts: { part: number; etag: string }[]) {
  const xml = `<CompleteMultipartUpload>${parts
    .sort((a, b) => a.part - b.part)
    .map((p) => `<Part><PartNumber>${p.part}</PartNumber><ETag>${p.etag.replace(/[<>&]/g, "")}</ETag></Part>`)
    .join("")}</CompleteMultipartUpload>`;
  const res = await send("POST", key, { uploadId }, xml, { "content-type": "application/xml" });
  const text = await res.text();
  if (res.status === 404 || text.includes("<Error>")) throw new Error("The upload couldn't be finished. Try again.");
}
/** The parts R2 has for an upload (so the browser doesn't need to read each part's ETag). */
export async function listParts(key: string, uploadId: string): Promise<{ parts: { part: number; etag: string }[]; said: string }> {
  const out: { part: number; etag: string }[] = [];
  let marker = "";
  let said = "";
  for (let i = 0; i < 20; i++) {
    const res = await send("GET", key, marker ? { uploadId, "part-number-marker": marker } : { uploadId });
    const text = await res.text();
    if (!said) said = `${res.status} ${text.replace(/\s+/g, " ").slice(0, 3000)}`;
    for (const m of text.matchAll(/<Part>([\s\S]*?)<\/Part>/g)) {
      const n = Number(/<PartNumber>(\d+)<\/PartNumber>/.exec(m[1])?.[1]);
      const etag = /<ETag>([^<]+)<\/ETag>/.exec(m[1])?.[1]?.replace(/&quot;/g, '"');
      if (n && etag) out.push({ part: n, etag });
    }
    if (!/<IsTruncated>true<\/IsTruncated>/.test(text)) break;
    marker = /<NextPartNumberMarker>(\d+)<\/NextPartNumberMarker>/.exec(text)?.[1] ?? "";
    if (!marker) break;
  }
  return { parts: out, said };
}
/** A signed link to PUT a whole file in one go (files up to 5 GB). */
export const fileUrl = (key: string) => sign("PUT", key, {}, { presign: 6 * 3600 }).url;
export async function abortUpload(key: string, uploadId: string) {
  if (uploadId === SINGLE) return removeFile(key);
  await send("DELETE", key, { uploadId }).catch(() => {});
}
/** The stored file's real size (null if it isn't there). */
export async function sizeOf(key: string): Promise<number | null> {
  const res = await send("HEAD", key);
  return res.status === 404 ? null : Number(res.headers.get("content-length") ?? 0);
}
export async function removeFile(key: string) {
  await send("DELETE", key).catch(() => {});
}
