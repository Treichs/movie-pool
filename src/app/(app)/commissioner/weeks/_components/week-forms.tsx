"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

import { closeWeek, moveFilm, removeFilm, setWeekClose } from "../../../(this-week)/actions";
import { weekCloseProblems } from "../../../(this-week)/_components/week-input";
import { formatTorontoTime } from "@/lib/format";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { announced, useActionForm } from "@/components/use-action-form";

/**
 * For a success that takes the pressed button off the page: once its form has
 * gone, keyboard focus that went with it moves to the heading of its card
 * instead of dropping to the top. Call what it returns on success.
 */
function useFocusHeading(id: string) {
  const succeeded = useRef(false);
  useEffect(
    () => () => {
      if (succeeded.current && document.activeElement === document.body) {
        document.getElementById(id)?.focus({ preventScroll: true });
      }
    },
    [id]
  );
  return () => {
    succeeded.current = true;
  };
}

/** A week's close, in Toronto time. `children` sit beside its save button. */
export function WeekCloseForm({
  week,
  children,
}: {
  week: { id: string; closes_at: string };
  children?: ReactNode;
}) {
  const form = useActionForm(announced(setWeekClose), weekCloseProblems);
  const error = form.errorFor("closes_at");

  return (
    <div className="flex flex-col gap-3">
      <form id="week-close" onSubmit={form.onSubmit} {...form.checks} noValidate>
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
        </FieldGroup>
      </form>
      {/* Outside the form: what sits beside it has a form of its own. */}
      <div className="flex flex-wrap items-start gap-2">
        <Button type="submit" form="week-close" variant="outline" disabled={form.pending}>
          {form.pending && <Spinner />}
          Save time
        </Button>
        {children}
      </div>
    </div>
  );
}

export function CloseWeekForm({ week }: { week: { id: string; number: number } }) {
  const form = useActionForm(announced(closeWeek, useFocusHeading("bidding")));
  const formElement = useRef<HTMLFormElement>(null);
  const [confirming, setConfirming] = useState(false);

  return (
    <form
      ref={formElement}
      onSubmit={form.onSubmit}
      noValidate
      className="flex flex-1 flex-col gap-1"
    >
      <input type="hidden" name="week" value={week.id} />
      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogTrigger
          render={
            <Button
              type="button"
              variant="outline"
              className="self-start"
              disabled={form.pending}
              focusableWhenDisabled
            />
          }
        >
          {form.pending && <Spinner />}
          Close now
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Close week {week.number} now?</AlertDialogTitle>
            <AlertDialogDescription>
              Every bid is revealed to everyone, and this can&apos;t be undone.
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
              Close now
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <FieldError>{form.formError}</FieldError>
    </form>
  );
}

export function MoveFilmForm({
  film,
  weeks,
}: {
  film: { id: string; title: string };
  weeks: { id: string; number: number; closes_at: string }[];
}) {
  const form = useActionForm(announced(moveFilm, useFocusHeading("on-this-week")));
  const formElement = useRef<HTMLFormElement>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  // A refreshed page may no longer list the chosen week.
  const target = weeks.find(({ id }) => id === chosen)?.id ?? null;
  const items = weeks.map(({ id, number, closes_at }) => ({
    value: id,
    label: `Week ${number}, closes ${formatTorontoTime(closes_at)}`,
  }));
  const select = `new-week-${film.id}`;

  return (
    <form ref={formElement} onSubmit={form.onSubmit} noValidate className="flex flex-col gap-1">
      <input type="hidden" name="film" value={film.id} />
      <input type="hidden" name="week" value={target ?? ""} />
      <AlertDialog
        open={confirming}
        onOpenChange={(open) => {
          if (open) setChosen(null);
          setConfirming(open);
        }}
      >
        <AlertDialogTrigger
          render={
            <Button
              type="button"
              variant="outline"
              className="self-start"
              disabled={form.pending}
              focusableWhenDisabled
            />
          }
        >
          {form.pending && <Spinner />}
          Move to another week<span className="sr-only"> {film.title}</span>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="wrap-anywhere">Move {film.title}?</AlertDialogTitle>
            <AlertDialogDescription>
              Any bids on it move too. Players can change them until the new week closes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Field>
            <FieldLabel htmlFor={select}>New week</FieldLabel>
            <Select value={target} onValueChange={setChosen} items={items}>
              <SelectTrigger id={select} className="w-full">
                <SelectValue placeholder="Choose a week" />
              </SelectTrigger>
              <SelectContent>
                {items.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              type="button"
              disabled={!target}
              onClick={() => {
                // The dialog sits outside the form, in a portal.
                formElement.current?.requestSubmit();
                setConfirming(false);
              }}
            >
              Move film
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <FieldError>{form.formError}</FieldError>
    </form>
  );
}

/** Removing only flags the film, which is the refund. */
export function RemoveFilmForm({ film }: { film: { id: string; title: string } }) {
  const form = useActionForm(announced(removeFilm, useFocusHeading("on-this-week")));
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
              focusableWhenDisabled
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
