// DB adapter: a tiny document store with indexed columns. STORAGE_DRIVER=local (SQLite) | supabase (Postgres, UNTESTED).
import type { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const TABLES = ["workspaces", "projects", "checkpoints", "assets", "variants", "share_links", "events"] as const;
export type Table = (typeof TABLES)[number];

export type Row = { id: string; ws?: string | null; projectId?: string | null; slug?: string | null; doc: any; createdAt?: number };
export type Filter = { ws?: string; projectId?: string; slug?: string };

export interface Db {
  put(table: Table, row: Row): Promise<void>;
  get(table: Table, id: string): Promise<Row | null>;
  find(table: Table, f: Filter, opts?: { order?: "asc" | "desc"; limit?: number }): Promise<Row[]>;
  delete(table: Table, id: string): Promise<void>;
}

export const DATA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../data");

class SqliteDb implements Db {
  private db: DatabaseSync;
  constructor(file: string, Sqlite: typeof DatabaseSync) {
    mkdirSync(dirname(file), { recursive: true });
    this.db = new Sqlite(file);
    this.db.exec("PRAGMA journal_mode=WAL");
    for (const t of TABLES)
      this.db.exec(`CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY, ws TEXT, project_id TEXT, slug TEXT, created_at INTEGER, doc TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS ${t}_ws ON ${t}(ws); CREATE INDEX IF NOT EXISTS ${t}_p ON ${t}(project_id); CREATE INDEX IF NOT EXISTS ${t}_slug ON ${t}(slug);`);
  }
  private map = (r: any): Row => ({ id: r.id, ws: r.ws, projectId: r.project_id, slug: r.slug, createdAt: r.created_at, doc: JSON.parse(r.doc) });
  async put(t: Table, r: Row) {
    this.db.prepare(`INSERT INTO ${t} (id, ws, project_id, slug, created_at, doc) VALUES (?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET ws=excluded.ws, project_id=excluded.project_id, slug=excluded.slug, doc=excluded.doc`)
      .run(r.id, r.ws ?? null, r.projectId ?? null, r.slug ?? null, r.createdAt ?? Date.now(), JSON.stringify(r.doc));
  }
  async get(t: Table, id: string) {
    const r = this.db.prepare(`SELECT * FROM ${t} WHERE id=?`).get(id);
    return r ? this.map(r) : null;
  }
  async find(t: Table, f: Filter, o: { order?: "asc" | "desc"; limit?: number } = {}) {
    const w: string[] = [], a: any[] = [];
    if (f.ws !== undefined) { w.push("ws=?"); a.push(f.ws); }
    if (f.projectId !== undefined) { w.push("project_id=?"); a.push(f.projectId); }
    if (f.slug !== undefined) { w.push("slug=?"); a.push(f.slug); }
    const sql = `SELECT * FROM ${t} ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY created_at ${o.order === "desc" ? "DESC" : "ASC"}, rowid ${o.order === "desc" ? "DESC" : "ASC"} ${o.limit ? "LIMIT " + o.limit : ""}`;
    return this.db.prepare(sql).all(...a).map(this.map);
  }
  async delete(t: Table, id: string) { this.db.prepare(`DELETE FROM ${t} WHERE id=?`).run(id); }
}

/** Supabase (Postgres) implementation. Schema in server/supabase.sql. NOT TESTED against a real project yet. */
class SupabaseDb implements Db {
  private c: any;
  constructor(c: any) { this.c = c; }
  private map = (r: any): Row => ({ id: r.id, ws: r.ws, projectId: r.project_id, slug: r.slug, createdAt: Number(r.created_at), doc: r.doc });
  async put(t: Table, r: Row) {
    const { error } = await this.c.from(t).upsert({ id: r.id, ws: r.ws ?? null, project_id: r.projectId ?? null, slug: r.slug ?? null, created_at: r.createdAt ?? Date.now(), doc: r.doc });
    if (error) throw new Error(error.message);
  }
  async get(t: Table, id: string) {
    const { data, error } = await this.c.from(t).select("*").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? this.map(data) : null;
  }
  async find(t: Table, f: Filter, o: { order?: "asc" | "desc"; limit?: number } = {}) {
    let q = this.c.from(t).select("*");
    if (f.ws !== undefined) q = q.eq("ws", f.ws);
    if (f.projectId !== undefined) q = q.eq("project_id", f.projectId);
    if (f.slug !== undefined) q = q.eq("slug", f.slug);
    q = q.order("created_at", { ascending: o.order !== "desc" });
    if (o.limit) q = q.limit(o.limit);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data ?? []).map(this.map);
  }
  async delete(t: Table, id: string) {
    const { error } = await this.c.from(t).delete().eq("id", id);
    if (error) throw new Error(error.message);
  }
}

export const DRIVER = (process.env.STORAGE_DRIVER ?? "local") as "local" | "supabase";

let _supabase: any;
export async function supabaseClient() {
  if (_supabase) return _supabase;
  const { createClient } = await import("@supabase/supabase-js");
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_KEY required for STORAGE_DRIVER=supabase");
  _supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
  return _supabase;
}

export async function createDb(): Promise<Db> {
  if (DRIVER === "supabase") return new SupabaseDb(await supabaseClient());
  const { DatabaseSync } = await import("node:sqlite"); // lazy: the supabase driver never loads it
  return new SqliteDb(process.env.DB_FILE ?? resolve(DATA_DIR, "hookline.db"), DatabaseSync);
}
