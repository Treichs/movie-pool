// Push migrations, but only to the test project. Run: npm run db:push
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const testRef = process.env.TEST_SUPABASE_REF;
const urlRef = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
const linkedRef = readFileSync("supabase/.temp/project-ref", "utf8").trim();

if (!testRef || urlRef !== testRef || linkedRef !== testRef) {
  console.error(
    `db:push refused — .env.local points at ${urlRef}, the CLI is linked to ${linkedRef}, TEST_SUPABASE_REF is ${testRef}. All three must match.`
  );
  process.exit(2);
}

// One command string through a shell: npx is a .cmd on Windows.
const { status } = spawnSync("npx supabase db push --remote --yes", {
  shell: true,
  stdio: "inherit",
});
process.exit(status ?? 1);
