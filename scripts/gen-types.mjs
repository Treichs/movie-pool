// Regenerate src/lib/supabase/database.types.ts from the hosted schema.
// Run: npm run types:gen
//
// The output ends with a fingerprint of supabase/migrations/, which
// types-fresh.mjs recomputes, so stale types fail `npm run verify`.
//
// The project ref comes from NEXT_PUBLIC_SUPABASE_URL, not a second variable
// that could disagree with it.
import { spawnSync } from "node:child_process";
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve, join } from "node:path";

import { migrationsFingerprint, STAMP_PREFIX, TYPES_FILE } from "./types-stamp.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, TYPES_FILE);

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!url) {
  console.error("types:gen — NEXT_PUBLIC_SUPABASE_URL is not set. Run through `npm run types:gen`, which reads .env.local.");
  process.exit(2);
}
if (!process.env.SUPABASE_ACCESS_TOKEN) {
  console.error("types:gen — SUPABASE_ACCESS_TOKEN is not set. It is a personal access token from supabase.com/dashboard/account/tokens, and it belongs in .env.local.");
  process.exit(2);
}

const ref = new URL(url).hostname.split(".")[0];
if (!/^[a-z]{20}$/.test(ref)) {
  console.error(`types:gen — could not read a project ref out of NEXT_PUBLIC_SUPABASE_URL (got "${ref}").`);
  process.exit(2);
}

console.log(`types:gen — generating from project ${ref}…`);
// ONE command string through a shell, on every platform. Node refuses to spawn
// a .cmd shim directly since CVE-2024-27980 and npx IS a .cmd on Windows, which
// is the primary shell here; passing an args array alongside shell:true then
// earns a deprecation warning because the args are concatenated unescaped. The
// ref is the only interpolated value and it has already been matched against
// /^[a-z]{20}$/ above, so there is nothing to escape.
const r = spawnSync(
  `npx --yes supabase gen types typescript --project-id ${ref} --schema public`,
  { encoding: "utf8", cwd: ROOT, shell: true }
);

if (r.error || r.status !== 0 || !r.stdout?.includes("export type Database")) {
  console.error("types:gen — the Supabase CLI did not return a schema.");
  console.error(r.error?.message ?? r.stderr ?? r.stdout ?? "(no output)");
  process.exit(2);
}

const fingerprint = migrationsFingerprint(ROOT);
const header = [
  "// GENERATED FILE — do not edit. Regenerate with `npm run types:gen`.",
  "//",
  "// Import it through @/lib/supabase, which corrects RPC argument nullability.",
  "// The trailing stamp fingerprints supabase/migrations/ at generation time.",
  "",
].join("\n");

const previous = existsSync(OUT) ? readFileSync(OUT, "utf8") : "";
writeFileSync(OUT, `${header}${r.stdout.trimEnd()}\n\n${STAMP_PREFIX}${fingerprint}\n`, "utf8");

const body = (t) => t.replace(/^\/\/.*$/gm, "").trim();
console.log(
  body(previous) === body(readFileSync(OUT, "utf8"))
    ? `types:gen — schema unchanged; stamp refreshed to ${fingerprint.slice(0, 12)}…`
    : `types:gen — wrote ${TYPES_FILE}, stamped ${fingerprint.slice(0, 12)}…`
);
