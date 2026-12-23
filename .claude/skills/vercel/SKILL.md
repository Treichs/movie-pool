---
name: vercel
description: Deploying and operating Movie Pool on Vercel — which project is real, why `vercel ls --prod` will roll you back, why a merge can leave production on the old build, how environment variables reach a running deployment, and how to prove a deploy landed. Use before any deploy, promotion, rollback, environment-variable change, or cron investigation. Triggers on "deploy", "push to production", "redeploy", "roll back", "set an env var", "is it live", "check the deployment", "cron".
---

# Deploying Movie Pool

## The CLI

There is no global `vercel`. Use `npx --yes vercel@latest <cmd>`; the machine is
already signed in. The Vercel plugin's MCP tools read deployments and logs but
cannot read or write environment variables. Only the CLI can.

## The project is `movie-pool-app`, and the name is a trap

It serves `https://www.moviepool.app`. The repo is `Treichs/movie-pool`: **the
names do not match.**

**`vercel link --yes --project <name>` CREATES the project when the name does
not exist**, without warning, and the new one truthfully reports no environment
variables. Run `npx --yes vercel@latest project ls` before linking. The real project is the row
with a Latest Production URL.

## `vercel ls --prod` will roll production back if you trust it

It prints bare URLs with no commit and no dependable order, and the list still
contains deployments from a retired repo, `movie_pool_app`, that look
legitimate. **Pick a deployment by commit SHA, never by list position.** Use the
MCP `list_deployments` and match `meta.githubCommitSha`. Never promote one whose
`githubCommitRepo` is `movie_pool_app`.

GitHub answers "what is live" too. It returns every environment, so filter, and
match a prefix because Vercel renames the environment:

```bash
gh api repos/Treichs/movie-pool/deployments \
  --jq '.[] | select(.environment | startswith("Production")) | {sha: .sha[0:7], created: .created_at}'
```

## A normal merge can leave production on the old build

Production deploys from `master`. A merge whose files are identical to a preview
Vercel already built has been seen to produce **no production deployment**, with
nothing failing: the PR merges, GitHub is green, and the old build stays live.
It was seen on a rebase merge; assume a normal merge can do it too.

Merges here are normal merges, never squash, so **check after every merge** that
a Production deployment exists for the new `master` SHA. If none appears, deploy
explicitly. **This uploads the local folder, whatever is in it**, so first check:

1. `git status` is clean and `HEAD` is `origin/master`.
2. `.vercel/project.json` exists and names `movie-pool-app`. A new worktree has
   no such file, and `--yes` would then link or create a project by folder name.

The scope flag is required:

```bash
npx --yes vercel@latest --prod --yes --scope treichs1
```

## Environment variables do not reach a running deployment

A variable is picked up by the **next** deployment:

1. `npx --yes vercel@latest env add NAME production`. Chris enters secret values
   at the prompt; they never go in chat or on a command line.
2. `npx --yes vercel@latest redeploy <url-of-the-deployment-built-from-the-commit-you-want>`.

## Prove the deploy, do not trust "Ready"

"Ready" is true of the wrong commit too. Match the live deployment's SHA to
`master`, then check something in the response that changed in this release. The
stylesheet is public and content-hashed: a changed hash means a new build, but an
unchanged one proves nothing.

```bash
curl -sL https://www.moviepool.app/ | grep -oE '/_next/static/[^"]*\.css'
```

It proves nothing about server code, so also open the screen that changed.

## Scheduled email

Scheduling belongs in the database (`pg_cron`), not in Vercel. The job calls a
route in the app with a shared secret, so the secret must match in both places.
A request to that route with a bad `Authorization` header must come back
**401**; that check needs no secret and is always worth sending.
