// Save one project's tables, rows and sign-in users to backups/. Changes no data;
// the CLI does set up its own temporary login on the project.
// Run: npm run backup               (the project .env.local names)
//      npm run backup -- <ref>      (any project the access token can reach)
// The file holds real emails and bids: never commit or share it.
//
// `supabase db dump` runs pg_dump in Docker. This runs the script its --dry-run
// prints, in Git Bash, against the PostgreSQL tools in PG_BIN instead.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const PG_BIN = process.env.PG_BIN ?? "C:\\Dev\\tools\\pgsql-17\\pgsql\\bin";
// Live sessions and tokens: useless in a restore, dangerous in a file.
const SECRETS = ["sessions", "refresh_tokens", "mfa_amr_claims", "one_time_tokens", "flow_state"];

const ref =
  process.argv[2] ?? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];

function run(command, args, options) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 1024 ** 3,
    ...options,
  });
  if (result.error) throw result.error;
  // stderr only: stdout can hold a password or people's data.
  if (result.status !== 0) throw new Error(result.stderr || `${command} failed`);
  return result.stdout;
}

function dump(flags) {
  const script = run(`npx supabase db dump --dry-run --remote=${ref} ${flags}`, [], {
    shell: true,
    // The CLI shortens this option, which pg_dump on Windows does not accept.
  }).replaceAll("--quote-all-identifier ", "--quote-all-identifiers ");
  // Named by path: a bare `bash` can be the Windows Linux one.
  const bash = path.join(run("git", ["--exec-path"]).trim(), "../../../bin/bash.exe");
  const env = { ...process.env, PATH: `${PG_BIN}${path.delimiter}${process.env.PATH}` };
  return run(bash, ["-s"], { input: script, env });
}

function main() {
  if (!/^[a-z]{20}$/.test(ref)) throw new Error(`Not a project ref: ${ref}`);
  if (!existsSync(path.join(PG_BIN, "pg_dump.exe"))) {
    throw new Error(`No pg_dump in ${PG_BIN}. Set PG_BIN to the PostgreSQL tools' bin folder.`);
  }
  console.log(`Project: ${ref}`);

  const schema = dump("--schema public");
  const data = dump(`--data-only --use-copy --exclude ${SECRETS.map((t) => `auth.${t}`).join(",")}`);
  if (!schema.includes("CREATE TABLE") || !data.includes("PostgreSQL database dump complete")) {
    throw new Error("The dump is incomplete, so nothing was saved.");
  }

  mkdirSync("backups", { recursive: true });
  const stamp = new Date().toISOString().slice(0, 16).replace(":", "");
  const file = path.join("backups", `${stamp}Z-${ref}.sql`);
  writeFileSync(file, `${schema}\n${data}`, { flag: "wx" });
  console.log(`Saved ${path.resolve(file)}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
