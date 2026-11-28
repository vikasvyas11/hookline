// Verifies a Supabase project is ready for Hookline. Reads hookline/.env, never prints key values.
// Usage (from hookline/):  npm run supabase:check     (or: cd server && npx tsx scripts/supabase-check.ts)
import "../src/env.js";
import { createClient } from "@supabase/supabase-js";
import { TABLES } from "../src/db.js";

const problems: string[] = [];
const ok = (m: string) => console.log("ok   " + m);
const bad = (m: string) => { problems.push(m); console.error("FAIL " + m); };
const finish = () => {
  if (problems.length) { console.error(`\nSUPABASE NOT READY: ${problems.length} problem(s). Fix the first one and re-run.`); process.exit(1); }
  console.log("\nSUPABASE OK"); process.exit(0);
};

const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
if (!url) bad("SUPABASE_URL is empty in .env (Connect button, or the Data API URL without /rest/v1; looks like https://abcd.supabase.co)");
if (!key) bad("SUPABASE_SERVICE_KEY is empty in .env (Project Settings > API Keys > Secret keys, starts with sb_secret_)");
if (url && /\/rest\/v1/.test(url)) bad("SUPABASE_URL must not end in /rest/v1. Remove that part, keep https://<project-ref>.supabase.co");
else if (url && !/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/?$/i.test(url)) bad("SUPABASE_URL does not look like https://<project-ref>.supabase.co");
if (key && key.startsWith("sb_publishable_")) bad("SUPABASE_SERVICE_KEY is a publishable key. Use the secret key (sb_secret_...) instead");
if (!url || !key || problems.length) finish();

const sb = createClient(url!, key!, { auth: { persistSession: false } });
const stamp = `check-${Date.now()}`;

// 1. tables exist and are readable with the key
for (const t of TABLES) {
  const { error } = await sb.from(t).select("id", { head: true, count: "exact" });
  if (error) bad(`table '${t}': ${error.message}${/not find|does not exist|schema cache/i.test(error.message) ? "  -> run server/supabase.sql in the SQL Editor" : /JWT|apikey|invalid/i.test(error.message) ? "  -> the service key looks wrong" : ""}`);
  else ok(`table '${t}' exists`);
}

// 2. write, read, delete a row (exercises the jsonb doc column and bigint created_at)
if (!problems.length) {
  const doc = { hello: "hookline", n: 1 };
  const up = await sb.from("events").upsert({ id: stamp, ws: "check", project_id: null, slug: null, created_at: Date.now(), doc });
  if (up.error) bad("write test row: " + up.error.message);
  else {
    const rd = await sb.from("events").select("*").eq("id", stamp).maybeSingle();
    if (rd.error || !rd.data) bad("read test row: " + (rd.error?.message ?? "row missing"));
    else if (rd.data.doc?.hello !== "hookline" || typeof Number(rd.data.created_at) !== "number") bad("read test row: doc or created_at came back wrong");
    else ok("row write + read (jsonb doc round-trips)");
    const del = await sb.from("events").delete().eq("id", stamp);
    if (del.error) bad("delete test row: " + del.error.message); else ok("row delete");
  }
}

// 3. bucket + signed upload + public fetch
const { data: buckets, error: be } = await sb.storage.listBuckets();
if (be) bad("list buckets: " + be.message);
else {
  const b = buckets?.find((x) => x.id === "media");
  if (!b) bad("storage bucket 'media' is missing  -> run server/supabase.sql (or start the server once: it creates the bucket)");
  else if (!b.public) bad("storage bucket 'media' exists but is not public  -> Storage > media > Edit bucket > Public");
  else ok("storage bucket 'media' exists and is public");
  if (b?.public) {
    const path = `${stamp}.txt`;
    const signed = await sb.storage.from("media").createSignedUploadUrl(path);
    if (signed.error) bad("create signed upload URL: " + signed.error.message);
    else {
      const put = await fetch(signed.data.signedUrl, { method: "PUT", headers: { "content-type": "text/plain" }, body: "hookline-check" });
      if (!put.ok) bad(`signed upload PUT failed: HTTP ${put.status}`);
      else {
        ok("signed upload URL accepts a file");
        const pub = sb.storage.from("media").getPublicUrl(path).data.publicUrl;
        const got = await fetch(pub);
        const txt = got.ok ? await got.text() : "";
        if (!got.ok || txt !== "hookline-check") bad(`public URL fetch failed: HTTP ${got.status} (is the bucket public?)`);
        else ok("public URL serves the uploaded file");
      }
      const rm = await sb.storage.from("media").remove([path]);
      if (rm.error) bad("cleanup of test file: " + rm.error.message);
    }
  }
}
finish();
