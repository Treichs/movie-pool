"use client";

import { CircleCheckIcon } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";

import { saveBids } from "../actions";
import { type Draft, parseDraft, readDraft, saveDraft, unsavedBids } from "./bid-draft";
import { Poster } from "@/components/poster";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { type ActionResult, fail } from "@/lib/action-result";
import { belowMinimum, NOT_WHOLE, parseBid } from "@/lib/game/bid";
import { cn } from "@/lib/utils";

export type BidFilm = {
  id: string;
  title: string;
  posterPath: string | null;
  inTheatres: string | null;
  /** Sits at the end of the title's line. */
  menu?: ReactNode;
};

const neverChanges = () => () => {};

const tooLow = (minBid: number) => `Enter $0, or $${minBid} or more.`;

/** What is wrong with a bid as typed, or null. */
function problemWith(typed: string, minBid: number) {
  const bid = parseBid(typed);
  if (!bid.ok) return NOT_WHOLE;
  return belowMinimum(bid.amount, minBid) ? tooLow(minBid) : null;
}

export function BidForm({
  weekId,
  weekNumber,
  minBid,
  remaining,
  held,
  films,
  myBids,
  draftKey,
}: {
  weekId: string;
  weekNumber: number;
  minBid: number;
  remaining: number;
  /** What this player's bids on other weeks hold, in words. */
  held: string | null;
  films: BidFilm[];
  /** Saved bids by film id. */
  myBids: Record<string, number>;
  /** Where unsaved bids are kept, so a page that fails to load can't lose them. */
  draftKey: string;
}) {
  // Null while hydrating, so the first render matches the server's.
  const stored = useSyncExternalStore(neverChanges, () => readDraft(draftKey), () => null);
  const restored = useMemo(() => parseDraft(stored), [stored]);
  // Only what the player has typed, so a refresh never overwrites it. Null until
  // they type here; until then a draft from before the page reloaded counts.
  const [edits, setEdits] = useState<Draft | null>(null);
  const typed = edits ?? restored;
  useEffect(() => {
    if (edits) saveDraft(draftKey, edits);
  }, [draftKey, edits]);
  // The result the player has since typed over. An edit made while a save is
  // still running marks the old result, never the one about to arrive.
  const [dismissed, setDismissed] = useState<ActionResult | null>(null);
  // Films whose bid was wrong when its field was left. Fixing the bid clears it,
  // so a new one isn't called wrong while it is still being typed.
  const [wrong, setWrong] = useState<Record<string, boolean>>({});
  const form = useRef<HTMLFormElement>(null);
  // A failure the form has not shown yet, in words that make sense without it.
  // React holds back a week tapped during a save until the save has its result,
  // so the form can leave in the same step that would have shown it.
  const unseen = useRef<string | null>(null);
  const sayIfGone = (message: string) => {
    if (form.current) unseen.current = message;
    else toast.error(message);
  };

  const [result, submit, pending] = useActionState(
    async (_previous: ActionResult | null, data: FormData): Promise<ActionResult> => {
      const low = films.find(({ id }) => {
        const bid = parseBid(String(data.get(`bid-${id}`)));
        return bid.ok && belowMinimum(bid.amount, minBid);
      });
      if (low) return fail(tooLow(minBid), `bid-${low.id}`);

      try {
        const next = await saveBids(data);
        if (next.ok) {
          // Saved values come from the server from now on. Anything typed while
          // the save was running stays.
          const unsent = (draft: Draft) =>
            Object.fromEntries(
              Object.entries(draft).filter(([id, value]) => value !== data.get(`bid-${id}`))
            );
          startTransition(() => setEdits((now) => unsent(now ?? restored)));
          // Also at once, in case the page that comes back fails to load.
          saveDraft(draftKey, unsent(parseDraft(readDraft(draftKey))));
        } else {
          const message = `Week ${weekNumber} wasn't saved. ${next.error}`;
          // The form is about to give way to the results, and the message with it.
          if (next.field === "week") toast.error(message);
          else sayIfGone(message);
        }
        return next;
      } catch (error) {
        unstable_rethrow(error);
        // The save may have gone through before the connection dropped.
        sayIfGone(
          `Week ${weekNumber} may not be saved. Check your connection, then save again.`
        );
        return fail(
          "We couldn't confirm that save. Check your connection, then save again."
        );
      }
    },
    null
  );

  useEffect(() => {
    unseen.current = null;
  }, [result]);
  useEffect(
    () => () => {
      if (unseen.current) toast.error(unseen.current);
    },
    []
  );

  const current = result === dismissed ? null : result;
  const refusal = current && !current.ok ? current : null;
  useEffect(() => {
    if (!result || result.ok || !result.field) return;
    const control = form.current?.elements.namedItem(result.field);
    if (control instanceof HTMLElement) control.focus();
  }, [result]);

  const rows = films.map((film) => {
    const value = typed[film.id] ?? myBids[film.id]?.toString() ?? "";
    const bid = parseBid(value);
    return { film, value, amount: (bid.ok && bid.amount) || 0 };
  });
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const over = total - remaining;
  const unsaved = unsavedBids(typed, myBids, films.map((film) => film.id));
  const hasSavedBids = films.some((film) => film.id in myBids);

  return (
    <form ref={form} action={submit} noValidate className="flex flex-col gap-6">
      <input type="hidden" name="week" value={weekId} />
      <FieldDescription>
        Whole dollars, ${minBid} or more. Leave a film blank for no bid. A $0 bid is allowed
        but never wins.
      </FieldDescription>
      <FieldGroup className="gap-0 divide-y border-y md:grid md:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] md:gap-x-7 md:gap-y-10 md:divide-y-0 md:border-y-0">
        {rows.map(({ film, value }) => {
          const name = `bid-${film.id}`;
          const error =
            (wrong[film.id] && problemWith(value, minBid)) ||
            (refusal?.field === name ? refusal.error : null);
          const title = (
            <FieldLabel
              htmlFor={name}
              className="block text-xl leading-tight font-bold tracking-tight wrap-anywhere"
            >
              <span className="sr-only">Your bid on </span>
              {film.title}
            </FieldLabel>
          );
          return (
            <Field
              key={film.id}
              orientation="horizontal"
              data-invalid={!!error}
              className="items-center gap-4 py-4 md:flex-col md:items-stretch md:gap-4 md:py-0"
            >
              <Poster path={film.posterPath} size="card" title={film.title} />
              <FieldContent className="min-w-0 gap-1 md:flex-1">
                {film.menu ? (
                  <div className="flex items-start justify-between gap-2">
                    {title}
                    {film.menu}
                  </div>
                ) : (
                  title
                )}
                {film.inTheatres && (
                  <FieldDescription>In theatres {film.inTheatres}</FieldDescription>
                )}
                <div className="relative mt-2 md:mt-auto md:pt-2">
                  <span
                    aria-hidden
                    className="pointer-events-none absolute bottom-0 left-4 flex h-13 items-center text-xl text-muted-foreground"
                  >
                    $
                  </span>
                  <Input
                    id={name}
                    name={name}
                    inputMode="numeric"
                    autoComplete="off"
                    value={value}
                    onChange={(event) => {
                      const { value } = event.target;
                      setEdits((now) => ({ ...(now ?? restored), [film.id]: value }));
                      setDismissed(result);
                      if (!problemWith(value, minBid)) {
                        setWrong((now) => ({ ...now, [film.id]: false }));
                      }
                    }}
                    onBlur={() =>
                      setWrong((now) => ({
                        ...now,
                        [film.id]: problemWith(value, minBid) !== null,
                      }))
                    }
                    aria-invalid={!!error}
                    aria-describedby={error ? `${name}-error` : undefined}
                    className="h-13 pl-9! text-right text-xl! font-bold tabular-nums"
                  />
                </div>
                <FieldError id={`${name}-error`}>{error}</FieldError>
              </FieldContent>
            </Field>
          );
        })}
      </FieldGroup>
      {/* Stays in reach above the menu on a phone, however long the week is. */}
      <div className="sticky bottom-17 z-30 mx-auto flex w-full max-w-xl flex-col gap-2 rounded-4xl bg-secondary py-0.5 pr-0.5 pl-5 md:bottom-6 md:py-2 md:pr-2 md:pl-6">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 py-1 leading-tight tabular-nums">
            <p className={cn("font-semibold", over > 0 && "text-destructive")}>
              Total ${total} of your ${remaining}
              {over > 0 && `, $${over} too much`}
            </p>
            <p
              role="status"
              className="flex items-center gap-1 text-sm text-muted-foreground [&_svg]:size-4"
            >
              {unsaved ? (
                "Not saved"
              ) : current?.ok ? (
                <>
                  <CircleCheckIcon aria-hidden />
                  Bids saved
                </>
              ) : hasSavedBids ? (
                "Saved"
              ) : (
                "No bids"
              )}
            </p>
            {held && <p className="text-sm text-muted-foreground">{held}</p>}
          </div>
          <Button type="submit" disabled={pending} focusableWhenDisabled>
            {pending && <Spinner />}
            Save bids
          </Button>
        </div>
        {!refusal?.field && refusal && (
          <FieldError className="pr-4 pb-2">{refusal.error}</FieldError>
        )}
      </div>
    </form>
  );
}
