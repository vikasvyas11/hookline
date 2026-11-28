// Storage adapter. local: files under data/media served at /media/*, PUT uploads gated by short-lived HMAC token.
// supabase: signed upload URLs to bucket "media" (UNTESTED until a project exists).
import { createHmac, timingSafeEqual } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { DATA_DIR, DRIVER, supabaseClient } from "./db.js";

export const MEDIA_DIR = resolve(DATA_DIR, "media");
export const APP_ORIGIN = () => (process.env.APP_ORIGIN ?? `http://localhost:${process.env.PORT ?? 3001}`).replace(/\/$/, "");
export const SECRET = process.env.SESSION_SECRET ?? "dev-only-secret-change-me";

const hmac = (s: string) => createHmac("sha256", SECRET).update(s).digest("hex");
export const sign = (payload: string, ttlSec: number) => {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  return `${exp}.${hmac(`${payload}.${exp}`)}`;
};
export const verify = (payload: string, token: string) => {
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  const want = hmac(`${payload}.${exp}`);
  return sig.length === want.length && timingSafeEqual(Buffer.from(sig), Buffer.from(want));
};

const safeName = (n: string) => n.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);

export type UploadTicket = { uploadUrl: string; publicUrl: string; storagePath: string; method: "PUT"; headers: Record<string, string> };

export async function createUpload(assetId: string, filename: string, contentType: string): Promise<UploadTicket> {
  const storagePath = `${assetId}-${safeName(filename)}`;
  if (DRIVER === "supabase") {
    const sb = await supabaseClient();
    const { data, error } = await sb.storage.from("media").createSignedUploadUrl(storagePath);
    if (error) throw new Error(error.message);
    const pub = sb.storage.from("media").getPublicUrl(storagePath).data.publicUrl;
    return { uploadUrl: data.signedUrl, publicUrl: pub, storagePath, method: "PUT", headers: { "content-type": contentType } };
  }
  const token = sign(assetId, 900);
  return {
    uploadUrl: `${APP_ORIGIN()}/api/upload/${assetId}?token=${token}&name=${encodeURIComponent(storagePath)}`,
    publicUrl: `${APP_ORIGIN()}/media/${storagePath}`,
    storagePath, method: "PUT", headers: { "content-type": contentType },
  };
}

export function saveLocal(storagePath: string, data: Buffer) {
  mkdirSync(MEDIA_DIR, { recursive: true });
  writeFileSync(resolve(MEDIA_DIR, safeName(storagePath)), data);
}
export { safeName };

// ───────── bucket + seed media ─────────
const BUCKET = "media";
const isDup = (m: string) => /already exists|duplicate|exists/i.test(m);

/** supabase: create the public "media" bucket if missing (also done by supabase.sql). No-op for local. */
export async function ensureBucket() {
  if (DRIVER !== "supabase") return;
  const sb = await supabaseClient();
  const { error } = await sb.storage.createBucket(BUCKET, { public: true });
  if (error && !isDup(error.message)) throw new Error("could not create storage bucket 'media': " + error.message);
}

/** Public URL of a stored object: a relative /media path locally, the Supabase public URL otherwise. */
export async function mediaUrl(name: string): Promise<string> {
  if (DRIVER === "supabase") return (await supabaseClient()).storage.from(BUCKET).getPublicUrl(name).data.publicUrl;
  return `/media/${name}`;
}

/** Make sure a seed file exists in storage (idempotent). Returns its URL. */
export async function ensureMedia(name: string, file: string, contentType: string): Promise<string | null> {
  if (!existsSync(file)) { console.warn(`seed media missing on disk: ${file}`); return null; }
  if (DRIVER === "supabase") {
    const sb = await supabaseClient();
    const { error } = await sb.storage.from(BUCKET).upload(name, readFileSync(file), { contentType, upsert: false });
    if (error && !isDup(error.message)) throw new Error(`seed upload of ${name} failed: ${error.message}`);
  } else {
    mkdirSync(MEDIA_DIR, { recursive: true });
    copyFileSync(file, resolve(MEDIA_DIR, name));
  }
  return mediaUrl(name);
}
