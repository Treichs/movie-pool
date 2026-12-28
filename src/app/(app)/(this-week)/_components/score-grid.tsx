"use client";

import { unstable_rethrow } from "next/navigation";
import { type FormEvent, useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { toast } from "sonner";

import { useDraft } from "../../_components/use-draft";
import { saveScores } from "../actions";
import { scoreProblems, typedPoints, unsavedScores } from "./score-input";
import { useWeekControls } from "./week-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { announced, useActionForm } from "@/components/use-action-form";
import { formatPoints } from "@/lib/format";

/** The film, its two fields and its points in one line from 768px. */
const COLUMNS = "md:grid-cols-[1fr_10rem_10rem_5rem] md:gap-x-4";

/** A closed week's films, scored together. */
export function ScoreGrid({ onHide }: { onHide: () => void }) {
  const {
    week,
    scores: { draftKey, previewsCounted, films },
    setPanelOpen,
  } = useWeekControls();
  const { draft, edit, settle } = useDraft(draftKey);
  const grid = useRef<HTMLFormElement>(null);

  // A failure the grid has not shown yet, in words that make sense without it: it
  // can be hidden, or its week left, while a save is running.
  const unseen = useRef<string | null>(null);
  const sayIfGone = (message: string) => {
    if (grid.current) unseen.current = message;
    else toast.error(message);
  };

  const form = useActionForm(
    async (data: FormData) => {
      try {
        const save = announced(saveScores, () => settle((field) => data.get(field)));
        const result = await save(data);
        if (!result.ok) sayIfGone(`Week ${week.number}'s scores weren't saved. ${result.error}`);
        return result;
      } catch (error) {
        unstable_rethrow(error);
        sayIfGone(
          `Week ${week.number}'s scores may not be saved. Check your connection, then save again.`
        );
        throw error;
      }
    },
    (data) =>
      scoreProblems(
        data,
        new Set(films.filter((film) => film.gross_m !== null).map((film) => film.id))
      )
  );
  const { result } = form;

  useEffect(() => {
    unseen.current = null;
  }, [result]);
  useEffect(
    () => () => {
      if (unseen.current) toast.error(unseen.current);
    },
    []
  );

  // With every gross in and nothing typed since, the results take over again.
  const onSaved = useEffectEvent(() => {
    if (films.some((film) => film.gross_m === null) || unsavedScores(draft, films)) return;
    const { activeElement } = document;
    // Not when they have moved on, to a film's menu say.
    if (activeElement === document.body || grid.current!.contains(activeElement)) {
      document.getElementById("week-title")?.focus();
    }
    setPanelOpen(false);
  });
  useLayoutEffect(() => {
    if (result?.ok) onSaved();
  }, [result]);

  const rows = films.map((film) => {
    const gross = draft[`gross-${film.id}`] ?? film.gross_m?.toFixed(2) ?? "";
    const meter = draft[`meter-${film.id}`] ?? film.tomatometer?.toString() ?? "";
    return { film, gross, meter, points: typedPoints(gross, meter) };
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    // From here on only "Hide" or a finished save closes it, not the last gross coming in.
    setPanelOpen(true);
    form.onSubmit(event);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Scores for week {week.number}</h2>
        </CardTitle>
        <CardDescription>
          {previewsCounted
            ? "Previews count this season: include preview showings from Thursday, never earlier ones."
            : "Previews don't count this season: enter the gross without preview showings."}{" "}
          Enter the gross in millions of dollars, as of Monday morning.
        </CardDescription>
        <CardAction>
          <Button type="button" variant="outline" onClick={onHide}>
            Hide
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <form
          ref={grid}
          onSubmit={onSubmit}
          {...form.checks}
          noValidate
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="week" value={week.id} />
          <div>
            {/* Each field has a label of its own, which a phone shows. */}
            <div
              aria-hidden
              className={`hidden border-b pb-2 text-xs font-medium tracking-wider text-muted-foreground uppercase md:grid ${COLUMNS}`}
            >
              <span>Film</span>
              <span className="text-right">Gross ($M)</span>
              <span className="text-right">Tomatometer (%)</span>
              <span className="text-right">Points</span>
            </div>
            <ul className="divide-y border-b">
              {rows.map(({ film, gross, meter, points }) => (
                <li
                  key={film.id}
                  className={`grid grid-cols-2 gap-x-3 gap-y-2 py-4 md:items-start md:py-2 ${COLUMNS}`}
                >
                  <div className="col-span-2 flex items-start justify-between gap-3 md:contents">
                    <h3 className="min-w-0 font-medium wrap-anywhere md:flex md:min-h-12 md:items-center">
                      {film.title}
                    </h3>
                    <p className="flex shrink-0 justify-end tabular-nums md:order-last md:h-12 md:items-center">
                      {points === "pending" ? (
                        <Badge variant="outline">Pending</Badge>
                      ) : (
                        points !== null && (
                          <>
                            {formatPoints(points)}
                            <span className="md:sr-only">&nbsp;points</span>
                          </>
                        )
                      )}
                    </p>
                  </div>
                  {[
                    { name: `gross-${film.id}`, label: "Gross ($M)", value: gross, decimals: true },
                    { name: `meter-${film.id}`, label: "Tomatometer (%)", value: meter },
                  ].map(({ name, label, value, decimals }) => {
                    const error = form.errorFor(name);
                    return (
                      <Field key={name} data-invalid={!!error}>
                        <FieldLabel htmlFor={name} className="block md:sr-only">
                          {label}
                          <span className="sr-only"> for {film.title}</span>
                        </FieldLabel>
                        <Input
                          id={name}
                          name={name}
                          inputMode={decimals ? "decimal" : "numeric"}
                          autoComplete="off"
                          value={value}
                          onChange={(event) => {
                            edit(name, event.target.value);
                            setPanelOpen(true);
                          }}
                          aria-invalid={!!error}
                          aria-describedby={error ? `${name}-error` : undefined}
                          className="text-right tabular-nums"
                        />
                        <FieldError id={`${name}-error`}>{error}</FieldError>
                      </Field>
                    );
                  })}
                </li>
              ))}
            </ul>
          </div>
          <FieldError>{form.formError}</FieldError>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground tabular-nums">
              {rows.filter((row) => row.gross.trim()).length} of {rows.length} filled in
            </p>
            <Button type="submit" disabled={form.pending} focusableWhenDisabled>
              {form.pending && <Spinner />}
              Save scores
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
