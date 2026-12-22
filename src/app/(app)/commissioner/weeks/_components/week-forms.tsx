"use client";

import { useRef, useState } from "react";

import { removeFilm, setWeekTimes } from "../actions";
import { torontoInput } from "@/lib/toronto-time";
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

/** A week's open and close, in Toronto time. */
export function WeekTimesForm({
  week,
}: {
  week: { id: string; number: number; opens_at: string; closes_at: string };
}) {
  const form = useActionForm(announced(setWeekTimes));
  const fields = [
    { name: "opens_at", label: "Bidding opens", value: week.opens_at },
    { name: "closes_at", label: "Bidding closes", value: week.closes_at },
  ];

  return (
    <form onSubmit={form.onSubmit} noValidate>
      <input type="hidden" name="week" value={week.id} />
      <FieldGroup className="gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map(({ name, label, value }) => {
            const error = form.errorFor(name);
            const control = `${week.id}-${name}`;
            return (
              <Field key={name} data-invalid={!!error}>
                <FieldLabel htmlFor={control}>
                  {label}
                  <span className="sr-only"> for week {week.number}</span>
                </FieldLabel>
                <Input
                  id={control}
                  name={name}
                  type="datetime-local"
                  defaultValue={torontoInput(value)}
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
          Save times<span className="sr-only"> for week {week.number}</span>
        </Button>
      </FieldGroup>
    </form>
  );
}

/** Removing only flags the film, which is the refund. */
export function RemoveFilmForm({ film }: { film: { id: string; title: string } }) {
  const form = useActionForm(announced(removeFilm));
  const formElement = useRef<HTMLFormElement>(null);
  const [confirming, setConfirming] = useState(false);

  return (
    <form ref={formElement} onSubmit={form.onSubmit} noValidate className="flex flex-col gap-1">
      <input type="hidden" name="film" value={film.id} />
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="h-11 self-start"
              disabled={form.pending}
            />
          }
        >
          {form.pending && <Spinner />}
          Remove<span className="sr-only"> {film.title}</span>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="wrap-anywhere">Remove {film.title}?</AlertDialogTitle>
            <AlertDialogDescription>
              It scores for no one, and every winner is refunded their bid in full. This
              can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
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
              Remove
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <FieldError>{form.formError}</FieldError>
    </form>
  );
}
