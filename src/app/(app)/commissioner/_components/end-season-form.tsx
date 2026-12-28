"use client";

import { useRef, useState } from "react";

import { endSeason } from "../actions";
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
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { announced, useActionForm } from "@/components/use-action-form";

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
              className="self-start"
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
