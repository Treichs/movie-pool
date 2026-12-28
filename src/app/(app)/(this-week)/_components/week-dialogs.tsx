"use client";

import { type ReactNode, useState } from "react";

import { parseDraft, readDraft, unsavedBids } from "../../_components/bid-draft";
import { closeWeek, setWeekClose } from "../actions";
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
import { Spinner } from "@/components/ui/spinner";
import { announced, useActionForm } from "@/components/use-action-form";
import type { ActionResult, Problems } from "@/lib/action-result";
import { torontoInput } from "@/lib/toronto-time";

/** The commissioner's own bids on the week, saved and typed. */
export type OwnBids = {
  /** Where the typed ones are kept. */
  draftKey: string;
  /** The saved ones, by film id. */
  saved: Record<string, number>;
  /** The films still up for bids. */
  filmIds: string[];
};

/**
 * A question with its form inside. It is open from the moment it is rendered and
 * calls `onClosed` once it is off the screen. Stop rendering it then, so asking
 * again starts with a fresh form.
 */
export function ConfirmDialog({
  title,
  description,
  submit,
  destructive = false,
  ids,
  action,
  check,
  focusTitle = false,
  onClosed,
  children,
}: {
  title: string;
  description: ReactNode;
  /** The label of the button that says yes. */
  submit: string;
  destructive?: boolean;
  /** What the question is about, by field name. */
  ids: Record<string, string>;
  action: (form: FormData) => Promise<ActionResult>;
  check?: (form: FormData) => Problems;
  /** For a yes that takes the control that asked off the page: the week's title gets the focus. */
  focusTitle?: boolean;
  onClosed: () => void;
  /** The fields to fill in, given what is wrong with each. */
  children?: (errorFor: (field: string) => string | null) => ReactNode;
}) {
  const form = useActionForm(announced(action), check);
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
          (done && focusTitle && document.getElementById("week-title")) || true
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
              disabled={form.pending}
              focusableWhenDisabled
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
      title={`Change when week ${week.number} closes`}
      description="The week closes by itself at this time. All times are Toronto time."
      submit="Save time"
      ids={{ week: week.id }}
      action={setWeekClose}
      check={weekCloseProblems}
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
      focusTitle
      onClosed={onClosed}
    />
  );
}
