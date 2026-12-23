"use client";

import { useState } from "react";

import { createSeason } from "../actions";
import { DAYS, payoutField } from "./season-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useActionForm } from "@/components/use-action-form";

const DAY_ITEMS = DAYS.map((label, index) => ({ value: String(index + 1), label }));
const ordinal = (place: number) =>
  `${place}${["th", "st", "nd", "rd"][place % 100 >= 11 && place % 100 <= 13 ? 0 : place % 10] ?? "th"}`;

type ErrorFor = (field: string) => string | null;

export function SeasonForm({ startsOn }: { startsOn: string }) {
  const form = useActionForm(createSeason);
  const [places, setPlaces] = useState(3);

  return (
    <form onSubmit={form.onSubmit} noValidate>
      <Card>
        <CardContent>
          <FieldGroup>
            <FieldSet>
              <FieldLegend>Season</FieldLegend>
              <TextField name="name" label="Name" errorFor={form.errorFor} />
              <TextField
                name="starts_on"
                label="First release weekend"
                type="date"
                defaultValue={startsOn}
                description="The Friday of week 1. Weeks follow on, one per weekend."
                errorFor={form.errorFor}
              />
              <TextField
                name="week_count"
                label="Number of weeks"
                numeric
                errorFor={form.errorFor}
              />
            </FieldSet>

            <FieldSeparator />

            <FieldSet>
              <FieldLegend>Bidding</FieldLegend>
              <TextField
                name="bankroll"
                label="Bankroll"
                numeric
                defaultValue="100"
                description="Dollars each player starts the season with."
                errorFor={form.errorFor}
              />
              <TextField
                name="min_bid"
                label="Minimum bid"
                numeric
                defaultValue="1"
                errorFor={form.errorFor}
              />
              <TextField
                name="tiers"
                label="Winning tiers"
                numeric
                defaultValue="3"
                description="How many of the highest different amounts win each film."
                errorFor={form.errorFor}
              />
              <FieldDescription>
                Times are Toronto time, in the week before each release weekend.
              </FieldDescription>
              <DayAndTime
                prefix="open"
                label="Bidding opens"
                day="1"
                errorFor={form.errorFor}
              />
              <DayAndTime
                prefix="close"
                label="Bidding closes"
                day="4"
                errorFor={form.errorFor}
              />
              <TextField
                name="reminder_hours"
                label="Reminder, hours before the close"
                numeric
                defaultValue="24"
                errorFor={form.errorFor}
              />
            </FieldSet>

            <FieldSeparator />

            <FieldSet>
              <FieldLegend>Scores</FieldLegend>
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel id="previews-label" htmlFor="previews_counted">
                    Previews count
                  </FieldLabel>
                  <FieldDescription id="previews-description">
                    Thursday previews are part of the opening weekend gross.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  id="previews_counted"
                  name="previews_counted"
                  defaultChecked
                  // Base UI's switch is a span, which a label's htmlFor doesn't name.
                  aria-labelledby="previews-label"
                  aria-describedby="previews-description"
                />
              </Field>
            </FieldSet>

            <FieldSeparator />

            <FieldSet>
              <FieldLegend>Money</FieldLegend>
              <FieldDescription>Whole dollars, paid outside the game.</FieldDescription>
              <TextField
                name="buy_in"
                label="Buy-in"
                numeric
                description="What each player pays in. The pot is the buy-in times the players."
                errorFor={form.errorFor}
              />
              {Array.from({ length: places }, (_, index) => (
                <TextField
                  key={index}
                  name={payoutField(index + 1)}
                  label={`Payout for ${ordinal(index + 1)} place`}
                  numeric
                  errorFor={form.errorFor}
                />
              ))}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => setPlaces(places + 1)}>
                  Add a paid place
                </Button>
                {places > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPlaces(places - 1)}
                  >
                    Remove {ordinal(places)} place
                  </Button>
                )}
              </div>
              <TextField
                name="best_prize"
                label="Best Efficiency prize"
                numeric
                description="Paid from the pot."
                errorFor={form.errorFor}
              />
              <TextField
                name="dessert_penalty"
                label="Dessert penalty"
                numeric
                description="Paid into the pot."
                errorFor={form.errorFor}
              />
            </FieldSet>
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex-col items-stretch gap-3">
          <FieldDescription>
            These settings are fixed once the season starts.
          </FieldDescription>
          <FieldError>{form.formError}</FieldError>
          <Button type="submit" size="lg" className="h-11" disabled={form.pending}>
            {form.pending && <Spinner />}
            Start the season
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}

function TextField({
  name,
  label,
  description,
  defaultValue,
  numeric,
  type,
  errorFor,
}: {
  name: string;
  label: string;
  description?: string;
  defaultValue?: string;
  numeric?: boolean;
  type?: "date";
  errorFor: ErrorFor;
}) {
  const error = errorFor(name);
  const describedBy = [description && `${name}-description`, error && `${name}-error`]
    .filter(Boolean)
    .join(" ");
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input
        id={name}
        name={name}
        type={type}
        inputMode={numeric ? "numeric" : undefined}
        autoComplete="off"
        defaultValue={defaultValue}
        aria-invalid={!!error}
        aria-describedby={describedBy || undefined}
        className={numeric ? "h-11 tabular-nums" : "h-11"}
      />
      {description && (
        <FieldDescription id={`${name}-description`}>{description}</FieldDescription>
      )}
      <FieldError id={`${name}-error`}>{error}</FieldError>
    </Field>
  );
}

function DayAndTime({
  prefix,
  label,
  day,
  errorFor,
}: {
  prefix: "open" | "close";
  label: string;
  day: string;
  errorFor: ErrorFor;
}) {
  const [dayField, timeField] = [`${prefix}_dow`, `${prefix}_time`];
  const error = errorFor(dayField) ?? errorFor(timeField);
  return (
    <FieldSet data-invalid={!!error}>
      <FieldLegend variant="label">{label}</FieldLegend>
      <div className="flex gap-2">
        <Field className="w-auto">
          <FieldLabel htmlFor={dayField} className="sr-only">
            {label}, day
          </FieldLabel>
          <Select name={dayField} defaultValue={day} items={DAY_ITEMS}>
            <SelectTrigger id={dayField} className="w-36 data-[size=default]:h-11" aria-invalid={!!error}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DAY_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field className="w-auto">
          <FieldLabel htmlFor={timeField} className="sr-only">
            {label}, time
          </FieldLabel>
          <Input
            id={timeField}
            name={timeField}
            type="time"
            defaultValue="12:00"
            aria-invalid={!!error}
            aria-describedby={error ? `${prefix}-error` : undefined}
            className="h-11 w-32"
          />
        </Field>
      </div>
      <FieldError id={`${prefix}-error`}>{error}</FieldError>
    </FieldSet>
  );
}
