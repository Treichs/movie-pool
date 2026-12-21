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

**This CLI defaults to a local stack.** A bare `npx supabase` database command
looks for Docker; pass `--remote=<ref>` and name the ref every time.

### Repairing the drift, both halves

The CLI's error suggests only the first command. **Running only the first
re-runs every repaired migration against live data.** Both are required, in
this order:

```bash
npx supabase migration repair --status reverted <the MCP-stamped versions>
npx supabase migration repair --status applied  <the real local filenames>
```

Diagnose it first by comparing `supabase_migrations.schema_migrations` against
the filenames: same names, different versions, one-to-one, order preserved is
the signature of MCP drift rather than a genuinely missing migration.

## What a new object needs

- **Table:** enable RLS, revoke the default grants, then grant select column by
  column. A table-wide select also exposes `xmax`, which shows that a bid was
  written.
- **Column:** its own select grant, or the app cannot read it.
- **View:** `security_invoker = true`, or it runs as its owner and skips RLS.
- **Function:** `set search_path = ''`, revoke execute from `public` and `anon`,
  then grant it to `authenticated`. A `security definer` function checks the
  caller itself, first.

A test guards the grants, so run `npm run test:db` after a migration.

## Querying

- **PostgREST nulls an embed rather than dropping the parent row.** A filter on
  an embedded resource returns the parent with `null` unless the embed is
  `!inner`.
- **Do not `config push` without a diff.** It overwrites hosted Auth settings,
  sign-ups and email included, with whatever `supabase/config.toml` says.

## Dev data

`npm run test:db` deletes every player, season and auth user in the dev project.
Ask before running it if someone may be using dev. Put the first commissioner
back with `npm run add:commissioner`, and get a sign-in link without sending
email with `npm run dev:sign-in -- <email>`.

Send test email only to `delivered@resend.dev`.
