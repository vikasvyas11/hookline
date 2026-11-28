// Imported first so .env is loaded before any module reads process.env. On Render the real env vars are already set and win.
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
try { process.loadEnvFile(resolve(dirname(fileURLToPath(import.meta.url)), "../../.env")); } catch { /* no .env file */ }
