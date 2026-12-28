import Link from "next/link";

import { cn } from "@/lib/utils";

/** How a text link looks, for a button that reads as one too. */
export const textLinkClass = (inline = false) =>
  cn(
    "underline decoration-current/40 underline-offset-4 hover:decoration-current",
    inline ? "-my-2 inline-block py-2" : "-my-3 inline-flex min-h-12 items-center"
  );

/**
 * An underlined link that takes a tap well above and below its text without
 * moving anything around it. Stacked ones need `gap-5`, so their areas don't
 * overlap. `inline` is for one inside a sentence, where the lines sit closer.
 */
export function TextLink({
  inline = false,
  className,
  ...props
}: React.ComponentProps<typeof Link> & { inline?: boolean }) {
  return <Link className={cn(textLinkClass(inline), className)} {...props} />;
}
