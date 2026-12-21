---
name: vendor-intake
description: How a shadcn component enters this repo and how to compose it once it is here — previewing it, where a change belongs, and the form and trigger rules of the Base UI build. Use before any `shadcn add`, when a dry run reports an overwrite, and when building a form, a callout, an empty state or a custom trigger. Triggers on "add a component", "shadcn add", "registry", "overwrite", "form layout", "Field", "asChild", "render prop", "toast", "empty state".
---

# Taking a component in

CLAUDE.md owns the search-first rule, the one allowed registry and the pinned
version. This owns what comes after you have found a candidate.

## Preview, then add

```bash
npx shadcn add <item> --dry-run          # the plan, and the overwrite count
npx shadcn add <item> --diff <path>      # what an overwrite would change
npx shadcn add <item> --view <path>      # a new file's contents, writes nothing
```

- **Decline an overwrite you did not intend.** An item can bring its own copy of
  a component that is already here. A `cn` import line as the only difference is
  expected noise.
- **After an add, check the `cn` import** is `@/lib/utils`, like its siblings.
- **No new npm dependency without a reason.** If an item needs one, that is a
  decision for Chris.
- **Check the engine.** This repo is `@base-ui/react`. A file importing
  `@radix-ui/*` or using `asChild` came from the wrong style.

## Where a change goes

| The change is | It goes | Never |
|---|---|---|
| A colour, radius or spacing value | `src/app/globals.css` | Hardcoded in a component |
| A one-off layout | The route's `_components/`, around the stock part | Into `src/components/ui/` |
| A different component | A new `shadcn add` | Reshaping an unrelated one |

`src/components/ui/` stays stock, so an update is a plain overwrite. Where a file
there had to differ, a comment in it says why.

## Composing

- **A custom trigger is `render`, not `asChild`:** `<Button render={<Link
  href="/standings" />}>`. Style state off Base UI's own attributes, such as
  `data-open`, not `data-[state=open]`.
- **Toast is `sonner`:** `import { toast } from "sonner"`.
- **`FieldGroup` and `Field` own form layout**, never a `div` with a gap.
  `FieldSet` and `FieldLegend` group related controls.
- **Validation is two attributes:** `data-invalid` on the `Field`,
  `aria-invalid` on the control. Disabled is `data-disabled` and `disabled`.
- **Every dialog needs a title**, `sr-only` if it should not be seen.
- Reach for `Alert`, `Empty`, `Skeleton`, `Badge`, `Separator` and `AlertDialog`
  before a styled `div`. A missing one gets added, not imitated.

Then drive the first screen that uses it with the `ui-review` skill.
