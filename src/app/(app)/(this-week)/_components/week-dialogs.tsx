"use client";

import { type ReactNode, useState } from "react";

import { parseDraft, readDraft, unsavedBids } from "../../_components/bid-draft";
import { closeWeek, moveFilm, removeFilm, setWeekClose } from "../actions";
import { weekCloseProblems } from "./week-input";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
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
import type { ActionResult, Problems } from "@/lib/action-result";
import { formatTorontoTime } from "@/lib/format";
import type { WeekState } from "@/lib/game/week";
import { torontoInput } from "@/lib/toronto-time";
import { cn } from "@/lib/utils";

/** The commissioner's own bids on the week, saved and typed. */
export type OwnBids = {
  /** Where the typed ones are kept. */
  draftKey: string;
  /** The saved ones, by film id. */
  saved: Record<string, number>;
  /** The films still up for bids. */
  filmIds: string[];
};

export type Film = { id: string; title: string };

/** The id of the button that opens a film's menu. */
export const filmMenuId = (film: Film) => `film-menu-${film.id}`;

/**
 * Puts the week on show in the address, if it isn't there. The plain address picks
 * its own week, and an answer can change its pick: removing a week's only film would
 * put another week under the next thing the commissioner does.
 */
function keepOnShow(week: { id: string }) {
  if (new URLSearchParams(window.location.search).has("week")) return;
  window.history.replaceState(null, "", `?week=${week.id}`);
}

/**
 * A question with its form inside. It is open from the moment it is rendered and
 * calls `onClosed` once it is off the screen. Stop rendering it then, so asking
 * again starts with a fresh form.
 */
export function ConfirmDialog({
  week,
  title,
  description,
  submit,
  destructive = false,
  ids,
  action,
  check,
  incomplete = false,
  askedBy,
  focusTitle = false,
  onClosed,
  children,
}: {
  /** A week to keep on show after a yes, by writing it into the address. */
  week?: { id: string };
  title: string;
  description: ReactNode;
  /** The label of the button that says yes. */
  submit: string;
  destructive?: boolean;
  /** What the question is about, by field name. */
  ids: Record<string, string>;
  action: (form: FormData) => Promise<ActionResult>;
  check?: (form: FormData) => Problems;
  /** A choice is still missing, so nobody can say yes yet. */
  incomplete?: boolean;
  /** The id of the control that asked, which gets the focus back. */
  askedBy: string;
  /** For a yes that takes the control that asked off the page: the week's title gets the focus. */
  focusTitle?: boolean;
  onClosed: () => void;
  /** The fields to fill in, given what is wrong with each. */
  children?: (errorFor: (field: string) => string | null) => ReactNode;
}) {
  const form = useActionForm(
    announced((data: FormData) => {
      // Before the action: its answer brings the page at the address it was sent from.
      if (week) keepOnShow(week);
      return action(data);
    }),
    check
  );
  const [dismissed, setDismissed] = useState(false);
  const done = !!form.result?.ok;

  return (
    <AlertDialog
      open={!dismissed && !done}
      onOpenChange={(open) => {
        if (!form.pending) setDismissed(!open);
      }}
      onOpenChangeComplete={(open) => {
        if (!open) onClosed();
      }}
    >
      <AlertDialogContent
        finalFocus={() =>
          // The browser's Back button can drop the question while it still saves.
          document.getElementById((done || form.pending) && focusTitle ? "week-title" : askedBy) ??
          // The clock or another tab can take away the control that asked.
          document.getElementById("week-title")
        }
      >
        <form onSubmit={form.onSubmit} {...form.checks} noValidate className="grid gap-4">
          {Object.entries(ids).map(([name, id]) => (
            <input key={name} type="hidden" name={name} value={id} />
          ))}
          <AlertDialogHeader>
            <AlertDialogTitle className="wrap-anywhere">{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {children?.(form.errorFor)}
          <FieldError>{form.formError}</FieldError>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={form.pending}>Cancel</AlertDialogCancel>
            <Button
              type="submit"
              variant={destructive ? "destructive" : "default"}
              disabled={form.pending || incomplete}
              focusableWhenDisabled
              // The stock look of a disabled button, which one that keeps its focus misses.
              className={cn(incomplete && "pointer-events-none opacity-50")}
            >
              {form.pending && <Spinner />}
              {submit}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ChangeDialog({
  week,
  onClosed,
}: {
  week: { id: string; number: number; closes_at: string };
  onClosed: () => void;
}) {
  // Kept from the moment it opens, so a refresh never changes the field.
  const [closes] = useState(() => torontoInput(week.closes_at));

  return (
    <ConfirmDialog
      week={week}
      title={`Change when week ${week.number} closes`}
      description="The week closes by itself at this time. All times are Toronto time."
      submit="Save time"
      ids={{ week: week.id }}
      action={setWeekClose}
      check={weekCloseProblems}
      askedBy="change-close"
      onClosed={onClosed}
    >
      {(errorFor) => {
        const error = errorFor("closes_at");
        return (
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor="closes_at">Closes</FieldLabel>
            <Input
              id="closes_at"
              name="closes_at"
              type="datetime-local"
              defaultValue={closes}
              aria-invalid={!!error}
              aria-describedby={error ? "closes_at-error" : undefined}
            />
            <FieldError id="closes_at-error">{error}</FieldError>
          </Field>
        );
      }}
    </ConfirmDialog>
  );
}

export function CloseDialog({
  week,
  bids,
  onClosed,
}: {
  week: { id: string; number: number };
  bids: OwnBids;
  onClosed: () => void;
}) {
  const [unsaved] = useState(() =>
    unsavedBids(parseDraft(readDraft(bids.draftKey)), bids.saved, bids.filmIds)
  );

  // No `week`: writing the address would let the close overtake a save that is still
  // running, and closing must wait for it. The plain address keeps a week just closed.
  return (
    <ConfirmDialog
      title={`Close week ${week.number} now?`}
      description={
        <>
          Every bid is revealed to everyone, and this can&apos;t be undone.{" "}
          {unsaved && (
            <span className="mt-3 block text-foreground">
              Your own bids on this week aren&apos;t saved. Cancel and save them first, or they
              won&apos;t count.
            </span>
          )}
        </>
      }
      submit="Close now"
      destructive
      ids={{ week: week.id }}
      action={closeWeek}
      askedBy="close-now"
      focusTitle
      onClosed={onClosed}
    />
  );
}

export function MoveDialog({
  week,
  film,
  weeks,
  onClosed,
}: {
  week: { id: string };
  film: Film;
  /** The weeks it can go to. */
  weeks: { id: string; number: number; closes_at: string }[];
  onClosed: () => void;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  // A refreshed page may no longer list the chosen week.
  const target = weeks.find(({ id }) => id === chosen)?.id ?? null;
  const items = weeks.map(({ id, number, closes_at }) => ({
    value: id,
    label: `Week ${number}, closes ${formatTorontoTime(closes_at)}`,
  }));

  return (
    <ConfirmDialog
      week={week}
      title={`Move ${film.title}?`}
      description="Any bids on it move too. Players can change them until the new week closes."
      submit="Move film"
      ids={{ film: film.id, week: target ?? "" }}
      action={moveFilm}
      incomplete={!target}
      askedBy={filmMenuId(film)}
      focusTitle
      onClosed={onClosed}
    >
      {() => (
        <Field>
          <FieldLabel htmlFor="new-week">New week</FieldLabel>
          <Select value={target} onValueChange={setChosen} items={items}>
            <SelectTrigger id="new-week" className="w-full">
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
      )}
    </ConfirmDialog>
  );
}

/** Removing only flags the film, which is the refund. */
export function RemoveDialog({
  week,
  film,
  onClosed,
}: {
  week: { id: string; state: WeekState };
  film: Film;
  onClosed: () => void;
}) {
  return (
    <ConfirmDialog
      week={week}
      title={`Remove ${film.title}?`}
      description={
        week.state === "open"
          ? "Any bids on it are cancelled. You can add it again, but bidding on it starts over."
          : "It scores for no one, and every winner is refunded their bid in full. This can't be undone."
      }
      submit="Remove"
      destructive
      ids={{ film: film.id }}
      action={removeFilm}
      askedBy={filmMenuId(film)}
      focusTitle
      onClosed={onClosed}
    />
  );
}
