"use client";

import { useRef, useState } from "react";

import { removeFilm, setWeekClose } from "../actions";
import { weekCloseProblems } from "./week-input";
import { torontoInput } from "@/lib/toronto-time";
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
import { announced, useActionForm } from "@/components/use-action-form";

/** A week's close, in Toronto time. */
export function WeekCloseForm({ week }: { week: { id: string; closes_at: string } }) {
  const form = useActionForm(announced(setWeekClose), weekCloseProblems);
  const error = form.errorFor("closes_at");

  return (
    <form onSubmit={form.onSubmit} {...form.checks} noValidate>
      <input type="hidden" name="week" value={week.id} />
      <FieldGroup className="gap-3">
        <Field data-invalid={!!error} className="sm:max-w-xs">
          <FieldLabel htmlFor="closes_at">Closes</FieldLabel>
          <Input
            id="closes_at"
            name="closes_at"
            type="datetime-local"
            defaultValue={torontoInput(week.closes_at)}
            aria-invalid={!!error}
            aria-describedby={error ? "closes_at-error" : undefined}
          />
          <FieldError id="closes_at-error">{error}</FieldError>
        </Field>
        <FieldError>{form.formError}</FieldError>
        <Button
          type="submit"
          variant="outline"
          className="self-start"
          disabled={form.pending}
        >
          {form.pending && <Spinner />}
          Save time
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
              className="self-start"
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
