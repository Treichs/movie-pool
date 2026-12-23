// Fails when the committed schema types were generated from different migrations.
// It compares files only: a schema change made in the dashboard is not seen.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { migrationsFingerprint, readStamp, TYPES_FILE } from "./types-stamp.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const typesPath = join(ROOT, TYPES_FILE);
const stamp = existsSync(typesPath) ? readStamp(readFileSync(typesPath, "utf8")) : null;

if (!stamp || stamp !== migrationsFingerprint(ROOT)) {
  console.error(
    `types:fresh — ${TYPES_FILE} is ${stamp ? "stale" : "missing or unstamped"}. Push the migrations, then run \`npm run types:gen\`.`
  );
  process.exit(1);
}
console.log("types:fresh — schema types match the migrations.");
