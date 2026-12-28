@AGENTS.md

# CLAUDE.md

## What this is

**The Movie Pool**: a season-long, fake-money game for one private group of
friends. Players submit blind sealed bids to own films opening each weekend;
owned films score `opening box office ($M) × (Tomatometer / 100)`.

**The rulebook is the source of truth for how the game works:**
[Docs/movie_pool_official_rules.md](Docs/movie_pool_official_rules.md). If a rule
question is not answered there, surface it — do not invent an answer.

## Working with Chris

- **No coding background**, strong agentic-workflow experience. Explain concepts
  and vernacular in plain language before asking him to decide.
- **Do not assume.** Check the codebase or ask. A guess that compiles is still a guess.

## How the game maps to the app

- **One league, one open season.** Everyone on the allowlist plays every season,
  and an ended season is read-only. There is no league table and no roster.
- **One commissioner, who also bids** and gets no early sight of anything.
- **The clock decides open and closed.** A week stores one timestamp, its close,
  and every check compares it with the time now. Never store a status, and never
  make a scheduled job responsible for closing.
- **Winners, money and standings are derived, never stored.** The database decides
  winners and remaining budget; `src/lib/game` computes points, awards and
  payouts from them. Never add a second calculation of either. Removing a film
  only flags it; that is the refund.

## Secrecy

Before a week closes, nobody may learn an amount, a bidder, or how many bids
exist. A count, an error or a loading state that hints at one is a defect.

- **Read bids only through `season_bids()`.** Signed-in users have no select on
  `bids` or `film_winners`, even though RLS would hide the rows: a planned row
  count and row metadata such as `xmax` still show that a bid exists.
- **Select is granted by column.** A new column or table needs its own column
  grant. A table-wide grant brings the leak back.
- **New tables, sequences and functions start with no grants** to `anon`,
  `authenticated` or `public`: Supabase's defaults would open each one to the
  API before a forgotten revoke was noticed. Grant each the one role that needs
  it, in the migration that creates it. Still revoke execute explicitly: the
  defaults cover only objects that `postgres` creates.

## Reads and writes

- **Every page composer, route handler and server action, sign-in aside, calls
  `requirePlayer()` or `requireCommissioner()` itself**, before it reads or writes. The proxy lets
  server actions through, so it protects none of them, and for the rest it checks only that
  someone is signed in. Routes under `/api` check their own secret instead.
- **A write of several steps is a SQL function**, so it happens whole or not at
  all. A simple save is a server action under RLS.
- **A rule refusal raises `P0001` with a sentence a player can read.** Those are
  the only database errors the UI shows; anything else gets a generic message.
- **The API returns at most 1000 rows per call and says nothing about the rest.**
  Page through any read that can grow past that.

## Components and theme

- `src/components/ui/` is stock shadcn on Base UI, so a custom trigger is
  `render`, not `asChild`. Everything else starts in its route's `_components/`
  and moves to `src/components/` when a second route needs it, not before.
- Search before writing UI: `npx shadcn search @shadcn -q "<thing>"`, then
  `npx shadcn add <name> --dry-run`. Use the `@shadcn` registry only, and never
  `shadcn@latest`: it ignores the version this repo pins.
- The theme is dark only; [DESIGN.md](DESIGN.md) is its guide. White `--primary`
  is the action colour. Amber `--you` marks the signed-in player and nothing
  else. Change values in `src/app/globals.css`, never colours in a component.
- For anything DESIGN.md does not cover, follow the `design-principles` skill.
  Where the two disagree, DESIGN.md wins: suggest the change, don't make it.

## Database and tests

- `npm test` needs no database. **`npm run test:db` wipes the project it points
  at**, and refuses to run unless `TEST_SUPABASE_REF` matches that project.
- Apply migrations with `npm run db:push`, then run `npm run types:gen`. Never
  apply one another way: the migration history stops matching the files. It
  reaches the test project only, by design.
- `npm run verify` does not run the tests, and its build breaks a dev server
  running from the same folder.

## A screen is done when

1. It has been driven in a browser at 390×844, 768×1024 and 1440×900: console clean,
   one `<main>`, every control named, no sideways page scroll.
2. Its segment has an `error.tsx`.
3. `npm run verify` and `npm test` are green.
