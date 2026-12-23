// Save one project's tables, rows and sign-in users to backups/. Changes no data;
// the CLI does set up its own temporary login on the project.
// Run: npm run backup               (the project .env.local names)
//      npm run backup -- <ref>      (any project the access token can reach)
// The file holds real emails, bids, password hashes and sign-in details: never
// commit or share it. Restore it with psql, not the dashboard's SQL editor.
// Nobody should be using the app while this runs: the schema and the data are
// read one after the other, so a change in between would not match.
// Left out: Auth settings, stored files, scheduled jobs, extensions, and
// triggers outside the public schema.
//
// `supabase db dump` runs pg_dump in Docker. This runs the script its --dry-run
// prints, in Git Bash, against the PostgreSQL tools in PG_BIN instead.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const PG_BIN = process.env.PG_BIN ?? "C:\\Dev\\tools\\pgsql-17\\pgsql\\bin";
// Live sessions and tokens: useless in a restore, dangerous in a file.
const SECRETS = ["sessions", "refresh_tokens", "mfa_amr_claims", "one_time_tokens", "flow_state"];
const TIMEOUT = 10 * 60 * 1000;

function run(command, args, options = {}) {
  const { hide, warn, ...rest } = options;
  const clean = (text) => (hide ? text.replaceAll(hide, "***") : text);
  const result = spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 1024 ** 3,
    timeout: TIMEOUT,
    ...rest,
  });
  if (result.error) throw new Error(clean(result.error.message));
  // stderr only: stdout can hold a password or people's data.
  if (result.status !== 0) throw new Error(clean(result.stderr) || `${command} failed`);
  if (warn && result.stderr.trim()) console.error(clean(result.stderr).trim());
  return result.stdout;
}

// pg_dump ends its output with this comment; a cut-off dump lacks it.
const finished = (text) => text.slice(-1000).includes("PostgreSQL database dump complete");

function dump(name, ref, flags) {
  const script = run(`npx supabase db dump --dry-run --remote=${ref} ${flags}`, [], { shell: true })
    // The CLI shortens this option, which pg_dump on Windows does not accept.
    .replaceAll("--quote-all-identifier ", "--quote-all-identifiers ")
    // The CLI deletes comment lines from the schema, and the footer is one.
    .replace(/\\\r?\n\| sed -E "\/\^--\/d"/, "");
  if (!script.includes("pipefail") || !script.includes(ref)) {
    throw new Error(`The ${name} script is not the one expected, so nothing was run.`);
  }
  const hide = script.match(/PGPASSWORD="?([^"\r\n]+)"?/)?.[1];
  // Named by path: a bare `bash` can be the Windows Linux one.
  const bash = path.join(run("git", ["--exec-path"]).trim(), "../../../bin/bash.exe");
  const env = {
    PATH: `${PG_BIN}${path.delimiter}${process.env.PATH}`,
    SYSTEMROOT: process.env.SYSTEMROOT,
    TEMP: process.env.TEMP,
    TMP: process.env.TMP,
  };
  const output = run(bash, ["-s"], { input: script, env, hide, warn: true });
  if (!finished(output)) throw new Error(`The ${name} dump is incomplete, so nothing was saved.`);
  return output;
}

function checkData(data) {
  const copy = (table) => new RegExp(`^COPY "auth"\\."${table}" `, "m");
  if (
    !data.includes("session_replication_role") ||
    !copy("users").test(data) ||
    !copy("identities").test(data) ||
    SECRETS.some((t) => copy(t).test(data))
  ) {
    throw new Error("The data is not what was expected, so nothing was saved.");
  }
}

// Rows per table, counted from the COPY blocks: one line per row until "\.".
function countRows(data) {
  const counts = [];
  let table = null;
  for (const line of data.split("\n")) {
    if (table) {
      if (line === "\\.") table = null;
      else counts[counts.length - 1][1]++;
    } else {
      const match = line.match(/^COPY ("[^"]+"\."[^"]+") .* FROM stdin;$/);
      if (match) {
        table = match[1];
        counts.push([match[1].replaceAll('"', ""), 0]);
      }
    }
  }
  return counts;
}

function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!process.argv[2] && !url) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set. Run this with `npm run backup`, which reads .env.local.");
  }
  const ref = process.argv[2] ?? new URL(url).hostname.split(".")[0];
  if (!/^[a-z]{20}$/.test(ref)) throw new Error(`Not a project ref: ${ref}`);
  if (!existsSync(path.join(PG_BIN, "pg_dump.exe"))) {
    throw new Error(`No pg_dump in ${PG_BIN}. Set PG_BIN to the PostgreSQL tools' bin folder.`);
  }
  console.log(`Project: ${ref}`);

  const schema = dump("schema", ref, "--schema public");
  const data = dump("data", ref, `--data-only --use-copy --exclude ${SECRETS.map((t) => `auth.${t}`).join(",")}`);
  const tables = schema.match(/^CREATE TABLE /gm)?.length ?? 0;
  if (!tables) throw new Error("The schema has no tables, so nothing was saved.");
  checkData(data);

  mkdirSync("backups", { recursive: true });
  const stamp = new Date().toISOString().slice(0, 16).replace(":", "");
  const file = path.join("backups", `${stamp}Z-${ref}.sql`);
  if (existsSync(file)) throw new Error(`${file} already exists.`);
  const content = `${schema}\n${data}`;
  const partial = `${file}.partial`;
  try {
    writeFileSync(partial, content, { flag: "wx" });
    if (statSync(partial).size !== Buffer.byteLength(content)) throw new Error("The file on disk is the wrong size.");
    renameSync(partial, file);
  } catch (error) {
    rmSync(partial, { force: true });
    throw error;
  }
  console.log(`Saved ${path.resolve(file)}`);

  for (const [table, rows] of countRows(data)) if (rows) console.log(`${table}: ${rows} rows`);
  console.log(`${tables} tables created`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
