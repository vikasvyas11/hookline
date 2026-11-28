import { z } from "zod";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { schemas } from "../src/index.js";

const out = resolve(dirname(fileURLToPath(import.meta.url)), "../dist/json-schema");
mkdirSync(out, { recursive: true });
for (const [name, s] of Object.entries(schemas)) {
  writeFileSync(resolve(out, `${name}.json`), JSON.stringify(z.toJSONSchema(s as z.ZodType, { io: "input" }), null, 2));
  console.log("wrote", name);
}
