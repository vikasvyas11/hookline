export class ApiError extends Error { constructor(msg: string, public details?: string[], public status = 0) { super(msg); } }
export async function api<T = any>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const r = await fetch(path, { method: init?.method ?? (init?.body ? "POST" : "GET"), headers: init?.body ? { "content-type": "application/json" } : undefined, body: init?.body ? JSON.stringify(init.body) : undefined, credentials: "same-origin" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(j.error ?? r.statusText, j.details, r.status);
  return j;
}
export const tokens = (v: any, vars: Record<string, string>): any =>
  typeof v === "string" ? v.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => vars[k] ?? m)
  : Array.isArray(v) ? v.map((x) => tokens(x, vars))
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tokens(x, vars)])) : v;
