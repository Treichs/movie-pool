---
name: supabase
description: Working the Movie Pool database — applying a migration without corrupting the migration history, repairing the history when it has drifted, the grants a new table, column or function needs so sealed bids stay sealed, and what the tests do to the dev project. Use before writing or pushing a migration, regenerating types, or querying a database. Triggers on "migration", "db push", "types:gen", "RPC", "RLS", "grant", "query the database".
---

# The database

CLAUDE.md holds the secrecy and read/write rules. This is how to work inside them.

## Apply migrations with the CLI, not the MCP

The Supabase MCP's `apply_migration` **stamps its own timestamp** into
`supabase_migrations.schema_migrations` instead of the local filename's. The
divergence is silent until the next push, which then fails with **"Remote
migration versions not found in local migrations directory"**.

So: write the file into `supabase/migrations/`, then:

```bash
npm run db:push -- --dry-run
npm run db:push
npm run types:gen
```

`db:push` refuses any project but the one in `TEST_SUPABASE_REF`. The live
project is reached only by naming its ref on the CLI, with Chris's go-ahead.

**Name the project on every CLI command: `--remote=<ref>`.** Without it most
commands look for a local stack, but `config` commands use the linked project,
and so does a bare `--remote`. Each checkout can be linked to a different one.

### When the history does not match the files

Look before changing anything:

```bash
npx supabase migration list --remote=<ref>
```

`migration repair` only edits the history; it never runs or undoes SQL. Its
arguments are versions, the digits before the first `_` in a filename. Which
case is it?

**The SQL has already run under a different version.** Same names, different
versions, one-to-one, in the same order: that is MCP drift. Do both halves, in
this order. The first alone makes the next push run every one of them again.

```bash
npx supabase migration repair --remote=<ref> --status reverted <the remote versions>
npx supabase migration repair --remote=<ref> --status applied  <the local versions>
```

**The old schema was dropped and the baseline has not run.** Mark the old
versions `reverted` and stop. **Never mark the baseline `applied` here:** the
push would skip it and leave an empty database. A dry run must then list every
local migration before the real push.

## What a new object needs

- **Table:** enable RLS, revoke the default grants, then grant select column by
  column. A table-wide select also exposes `xmax`, which shows that a bid was
  written.
- **Column:** its own select grant. Without one, every `select("*")` on that
  table fails, not just reads of the new column.
- **View:** `security_invoker = true`, or it runs as its owner and skips RLS.
- **Function:** `set search_path = ''` and revoke execute from `public`, `anon`
  and `authenticated`, then grant it to the one role that calls it:
  `authenticated` for the app, `service_role` for a server-only job. A `security
  definer` function checks the caller itself, first.

**The tests catch only a table-wide select.** They will not notice a table
without RLS, a new function left open, or a column that reveals a bid. Add each
new object to the grant tests in the same change.

## Querying

- **PostgREST nulls an embed rather than dropping the parent row.** A filter on
  an embedded resource returns the parent with `null` unless the embed is
  `!inner`.
- **Never `config push` to live.** `supabase/config.toml` holds local values,
  and its `site_url` would break every sign-in link. To compare, use
  `npx supabase config diff --remote=<ref>`, which changes nothing.

## Dev data

`npm run test:db` deletes every player and season in the dev project and leaves
its own test players behind, a commissioner included. Ask before running it if
someone may be using dev.

`npm run add:commissioner -- <email> "<display name>"` adds the first
commissioner and refuses while one exists, so delete the leftover test players
first. It acts on whichever project `.env.local` names, **live included**: read
the ref it prints. `npm run dev:sign-in -- <email>` gives a sign-in link without
sending email, on dev only.

Send test email only to `delivered@resend.dev`.
