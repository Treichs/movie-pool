"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { payoutField, splitMessage, wholeNumber } from "./season-input";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ordinal } from "@/lib/format";
import { placeAmounts } from "@/lib/game/payouts";
import { cn } from "@/lib/utils";

/** The share of the pot each paid place gets, and the dollars it comes to. */
export function SplitFields({
  buyIn,
  players,
  errorFor,
}: {
  buyIn: string;
  players: number;
  errorFor: (field: string) => string | null;
}) {
  const [shares, setShares] = useState(["55", "25", "20"]);
  const addButton = useRef<HTMLButtonElement>(null);

  const splits = shares.map((typed, index) => ({
    place: index + 1,
    percent: wholeNumber(typed) || 0,
  }));
  const total = splits.reduce((sum, { percent }) => sum + percent, 0);
  const message = splitMessage(total);
  const pot = wholeNumber(buyIn) * players;
  const amounts = !message && Number.isInteger(pot) ? placeAmounts(pot, splits, players) : null;

  // A refused total is held against 1st place too, but it shows under the total.
  const shareError = (index: number) =>
    wholeNumber(shares[index]) <= 100 ? null : errorFor(payoutField(index + 1));
  const refused = !!message && !shareError(0) && !!errorFor(payoutField(1));

  function removePlace() {
    // The page is updated first, so the form no longer has the removed field
    // when it checks itself on focus.
    flushSync(() => setShares(shares.slice(0, -1)));
    // At one place the remove button is gone, and the keyboard focus with it.
    if (shares.length === 2) addButton.current?.focus();
  }

  return (
    <FieldSet>
      <FieldLegend variant="label">Split of the pot</FieldLegend>
      <div className="grid max-w-md grid-cols-[1fr_7rem_minmax(3.5rem,auto)] gap-x-4 gap-y-2">
        {shares.map((typed, index) => {
          const place = index + 1;
          const name = payoutField(place);
          const error = shareError(index);
          const invalid = !!error || (index === 0 && refused);
          return (
            <Field
              key={place}
              orientation="horizontal"
              data-invalid={invalid}
              className="col-span-full grid grid-cols-subgrid gap-x-4"
            >
              <FieldLabel htmlFor={name}>
                {/* The hidden text is whole, or it is read with a space before the comma. */}
                <span aria-hidden>{ordinal(place)} place</span>
                <span className="sr-only">{ordinal(place)} place, percent of the pot</span>
              </FieldLabel>
              <div className="relative">
                <Input
                  id={name}
                  name={name}
                  inputMode="numeric"
                  autoComplete="off"
                  value={typed}
                  onChange={(event) => setShares(shares.with(index, event.target.value))}
                  aria-invalid={invalid}
                  aria-describedby={error ? `${name}-error split-total` : "split-total"}
                  className="pr-9! text-right tabular-nums"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-muted-foreground"
                >
                  %
                </span>
              </div>
              <span className="text-right text-foreground tabular-nums">
                {amounts ? `$${amounts[index].amount}` : "–"}
              </span>
              <FieldError id={`${name}-error`} className="col-span-full">
                {error}
              </FieldError>
            </Field>
          );
        })}
        <div className="col-span-full mt-1 grid grid-cols-subgrid items-center gap-x-4 border-t pt-3 font-medium tabular-nums">
          <span className="text-sm">Paid out</span>
          {/* Inset like a field, so its digits line up with the shares above. */}
          <span className="flex justify-end pr-4">
            {total}
            <span className="w-5 text-right font-normal text-muted-foreground">%</span>
          </span>
          <span className="text-right">{amounts ? `$${pot}` : "–"}</span>
        </div>
        {refused ? (
          <FieldError id="split-total" className="col-span-full min-h-5 leading-5">
            {message}
          </FieldError>
        ) : (
          <FieldDescription
            id="split-total"
            aria-live="polite"
            className={cn("col-span-full min-h-5 leading-5", total > 100 && "text-destructive")}
          >
            {message}
          </FieldDescription>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          ref={addButton}
          type="button"
          variant="outline"
          onClick={() => setShares([...shares, ""])}
        >
          Add a paid place
        </Button>
        {shares.length > 1 && (
          <Button type="button" variant="outline" onClick={removePlace}>
            Remove {ordinal(shares.length)} place
          </Button>
        )}
      </div>
    </FieldSet>
  );
}
