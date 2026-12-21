"use client";

import { unstable_rethrow } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { saveBids } from "../actions";
import { Poster } from "./poster";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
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
import { parseBid } from "@/lib/game/bid";
import { cn } from "@/lib/utils";

export type BidFilm = {
  id: string;
  title: string;
  posterPath: string | null;
  inTheatres: string | null;
};

export function BidForm({
  weekId,
  minBid,
  remaining,
  films,
  myBids,
}: {
  weekId: string;
  minBid: number;
  remaining: number;
  films: BidFilm[];
  /** Saved bids by film id. */
  myBids: Record<string, number>;
}) {
  // Only what the player has typed, so a refresh never overwrites it.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [editedSinceSave, setEditedSinceSave] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const [result, submit, pending] = useActionState(
    async (_previous: ActionResult | null, data: FormData): Promise<ActionResult> => {
      setEditedSinceSave(false);
      try {
        const next = await saveBids(data);
        if (next.ok) toast.success("Bids saved");
        // The form is about to give way to the results, and the message with it.
        else if (next.field === "week") toast.error(next.error);
        return next;
      } catch (error) {
        unstable_rethrow(error);
        return fail(
          "We couldn't confirm that save. Check your connection, then save again."
        );
      }
    },
    null
  );

  const refusal = result && !result.ok && !editedSinceSave ? result : null;
  useEffect(() => {
    if (!result || result.ok || !result.field) return;
    const control = form.current?.elements.namedItem(result.field);
    if (control instanceof HTMLElement) control.focus();
  }, [result]);

  const rows = films.map((film) => {
    const saved = film.id in myBids ? myBids[film.id] : null;
    const value = typed[film.id] ?? saved?.toString() ?? "";
    const bid = parseBid(value);
    return {
      film,
      value,
      amount: (bid.ok && bid.amount) || 0,
      changed: !bid.ok || bid.amount !== saved,
    };
  });
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const over = total - remaining;
  const unsaved = rows.some((row) => row.changed);
  const hasSavedBids = films.some((film) => film.id in myBids);

  return (
    <form ref={form} action={submit} noValidate>
      <input type="hidden" name="week" value={weekId} />
      <Card>
        <CardContent>
          <FieldGroup>
            <FieldDescription>
              Whole dollars, ${minBid} or more. Leave a film blank for no bid. A $0 bid is
              allowed but never wins.
            </FieldDescription>
            {rows.map(({ film, value }) => {
              const name = `bid-${film.id}`;
              const error = refusal?.field === name ? refusal.error : null;
              return (
                <Field
                  key={film.id}
                  orientation="horizontal"
                  data-invalid={!!error}
                  className="gap-3"
                >
                  <Poster path={film.posterPath} />
                  <FieldContent className="min-w-0">
                    <FieldLabel htmlFor={name} className="block wrap-anywhere">
                      <span className="sr-only">Your bid on </span>
                      {film.title}
                    </FieldLabel>
                    {film.inTheatres && (
                      <FieldDescription>In theatres {film.inTheatres}</FieldDescription>
                    )}
                    <FieldError id={`${name}-error`}>{error}</FieldError>
                  </FieldContent>
                  <span aria-hidden className="self-center text-muted-foreground">
                    $
                  </span>
                  <Input
                    id={name}
                    name={name}
                    inputMode="numeric"
                    autoComplete="off"
                    value={value}
                    onChange={(event) => {
                      setTyped({ ...typed, [film.id]: event.target.value });
                      setEditedSinceSave(true);
                    }}
                    aria-invalid={!!error}
                    aria-describedby={error ? `${name}-error` : undefined}
                    className="h-11 w-20 self-center text-right tabular-nums"
                  />
                </Field>
              );
            })}
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex-col items-stretch gap-3">
          <div className="flex items-baseline justify-between gap-4 tabular-nums">
            <p className={cn("font-medium", over > 0 && "text-destructive")}>
              Total ${total} of your ${remaining}
              {over > 0 && `, $${over} too much`}
            </p>
            <p className="text-muted-foreground">
              {unsaved ? "Not saved" : hasSavedBids ? "Saved" : "No bids"}
            </p>
          </div>
          {!refusal?.field && <FieldError>{refusal?.error}</FieldError>}
          <Button
            type="submit"
            size="lg"
            className="h-11"
            disabled={pending}
            focusableWhenDisabled
          >
            {pending && <Spinner />}
            Save bids
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
