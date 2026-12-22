"use client";

import { useRef, useState } from "react";

import { endSeason, recordScore } from "../actions";
import { announced, useActionForm } from "../../_components/use-action-form";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

/** A film's opening gross and Tomatometer. Saving again corrects a locked score. */
export function ScoreForm({
  film,
}: {
  film: { id: string; title: string; gross_m: number | null; tomatometer: number | null };
}) {
  const form = useActionForm(announced(recordScore));
  const fields = [
    {
      name: "gross_m",
      label: "Opening gross ($M)",
      value: film.gross_m?.toFixed(2),
      inputMode: "decimal" as const,
    },
    {
      name: "tomatometer",
      label: "Tomatometer (%)",
      value: film.tomatometer?.toString(),
      inputMode: "numeric" as const,
    },
  ];

  return (
    <form onSubmit={form.onSubmit} noValidate>
      <input type="hidden" name="film" value={film.id} />
      <FieldGroup className="gap-3">
        <div className="grid grid-cols-2 gap-3">
          {fields.map(({ name, label, value, inputMode }) => {
            const error = form.errorFor(name);
            const control = `${film.id}-${name}`;
            return (
              <Field key={name} data-invalid={!!error}>
                <FieldLabel htmlFor={control}>
                  {label}
                  <span className="sr-only"> for {film.title}</span>
                </FieldLabel>
                <Input
                  id={control}
                  name={name}
                  type="text"
                  inputMode={inputMode}
                  autoComplete="off"
                  defaultValue={value}
                  aria-invalid={!!error}
                  aria-describedby={error ? `${control}-error` : undefined}
                  className="h-11"
                />
                <FieldError id={`${control}-error`}>{error}</FieldError>
              </Field>
            );
          })}
        </div>
        <FieldError>{form.formError}</FieldError>
        <Button
          type="submit"
          variant="outline"
          size="lg"
          className="h-11 self-start"
          disabled={form.pending}
        >
          {form.pending && <Spinner />}
          Save<span className="sr-only"> the score for {film.title}</span>
        </Button>
      </FieldGroup>
    </form>
  );
}

/** Ending is final; the dialog names every film it refunds. */
export function EndSeasonForm({
  season,
  refunded,
}: {
  season: { id: string; name: string };
  refunded: { id: string; title: string; week: number }[];
}) {
  const form = useActionForm(announced(endSeason));
  const formElement = useRef<HTMLFormElement>(null);
  const [confirming, setConfirming] = useState(false);

  return (
    <form ref={formElement} onSubmit={form.onSubmit} noValidate className="flex flex-col gap-1">
      <input type="hidden" name="season" value={season.id} />
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogTrigger
          render={
            <Button
              type="button"
              variant="destructive"
              size="lg"
              className="h-11 self-start"
              disabled={form.pending}
            />
          }
        >
          {form.pending && <Spinner />}
          End the season
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="wrap-anywhere">End {season.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              The standings become final and the season becomes read-only, apart from dues.
              This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {refunded.length === 0 ? (
            <p className="text-sm">Every film has a Tomatometer, so nothing is refunded.</p>
          ) : (
            <div className="flex flex-col gap-2 text-sm">
              <p>
                {refunded.length === 1 ? "This film has" : "These films have"} no Tomatometer,
                so {refunded.length === 1 ? "it scores" : "they score"} for no one and every
                winner is refunded:
              </p>
              <ul className="max-h-48 list-disc overflow-y-auto pl-5">
                {refunded.map((film) => (
                  <li key={film.id} className="wrap-anywhere">
                    {film.title} (week {film.week})
                  </li>
                ))}
              </ul>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                // The dialog sits outside the form, in a portal.
                formElement.current?.requestSubmit();
                setConfirming(false);
              }}
            >
              End the season
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <FieldError>{form.formError}</FieldError>
    </form>
  );
}
