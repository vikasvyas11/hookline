// Starts the server for local dev. PORT defaults to 3101 here because 3001 is often taken on this machine.
import { spawn } from "node:child_process";
const env = { ...process.env, PORT: process.env.PORT ?? "3101" };
spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "server/src/index.ts"], { stdio: "inherit", env, shell: process.platform === "win32" });
