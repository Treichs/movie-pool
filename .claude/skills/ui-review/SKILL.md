---
name: ui-review
description: The standard browser drive for Movie Pool UI work — run the app, sign in on the dev project, capture at 390x844, 768x1024 and 1440x900 with Playwright MCP, check the console, and report with evidence. Use after building or changing any page, component or style, and before calling a screen done. Triggers on "review the UI", "check how it looks", "screenshot it", "did it render", "visual check", "drive the page", "verify the screen".
---

# The drive

CLAUDE.md says when a screen is done. This is how to prove it.

## Before the browser

- `npm run dev` -> http://localhost:3000. **A dev server that predates your new
  files is stale**: it throws "Jest worker encountered N child process
  exceptions" 500s. Stop the one you started and restart it. That is server rot,
  not an app bug. Next also refuses a second instance for the same directory.
- **Never build while `npm run dev` is running**, `npm run verify` included. It
  corrupts the dev server's chunks and every route 500s.
- **CSS-edit rot (Turbopack persistent cache).** Edits to `globals.css` can
  silently never reach the browser, and a plain restart does NOT fix it. Stop
  the server, delete `.next`, restart. Diagnose by fetching the page's
  stylesheet and searching it for your new selector.
- **Sign in with `npm run dev:sign-in -- <email>`.** It prints a link and a code
  for a player on the dev project and sends no email. Drive both roles when the
  screen differs for the commissioner.

## Browser facts

The Playwright browser is shared with Chris's other work and holds his sign-ins.
**Clear only this app's cookies** (`sb-` names on localhost), never all of them.
Run artifacts land in `.playwright-mcp/`: gitignored, delete what you generate.

- **Screenshots need `caret: "initial"`.** Playwright's default caret hiding
  edits the page before React hydrates, and Next's overlay then reports a
  hydration error the app does not have.
- **fullPage screenshots paint sticky elements at the current scroll offset.**
  Run `window.scrollTo(0, 0)` before each one, or a sticky bar appears mid-page.

## The loop, per screen

1. **Resize first**, to 390x844. Resizing after navigation re-lays-out
   mid-capture.
2. **Navigate**, then wait a beat so React settles.
3. **Screenshot.**
4. **Console**, error level. Zero is the bar.
5. **Landmarks and labels, by hand.** Exactly one `<main>`, every control with
   an accessible name. Nothing automated checks this.
6. **Phone defects:** the page body must never pan sideways (`scrollWidth >
   clientWidth` on `documentElement`), though a table inside its own scroll area
   may. Also controls that only had a hover state, and text that overflows
   rather than wraps.
7. **Tap sizes, measured.** Buttons and inputs are 48px tall, and any other
   target 44px, counting an invisible `::after`. DESIGN.md names the exception.
8. **Interact if the change is behavioural.** Re-snapshot before every click and
   verify the *effect*: an attribute, the text, the URL. Never trust the click.
9. **Repeat at 768x1024**, where the menu and the name share one row, **then at
   1440x900.**

**While a week is open, look for a leak.** Sign in as a second player and as the
commissioner: no amount, bidder, count or difference in wording may show that a
bid exists.

## Judging

- **Broken beats ugly.** A blank screen or a console error is reported first.
- **Look at the pixels, not the build.** A class name that does not exist passes
  typecheck, lint and build in silence.
- A hand-rolled visual where a shadcn component exists is a finding.
- Finish with the review checklist in the `design-principles` skill, skipping the
  groups that don't apply. An exception recorded in DESIGN.md is not a finding.

## Reporting

Give the screenshot, findings ordered by severity, and what was **not driven**:
roles, states and branches. Clean up what the drive wrote to dev.

## One React 19 gotcha that reads as a bug

Uncontrolled form fields **reset after a server-action submit**. Following a
failed validation the form shows its defaults again; re-fill before retrying.
