"use client";

import { useRef, useState } from "react";

import { addPlayer, handOver, updatePlayer } from "../actions";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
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
import { announced, useActionForm } from "@/components/use-action-form";

type ErrorFor = (field: string) => string | null;

/**
 * Name and email fields. `id` keeps the fields of each form apart. A locked
 * email is shown as text and sent unchanged.
 */
function NameAndEmail({
  id,
  who,
  name,
  email,
  emailLocked = false,
  errorFor,
}: {
  id: string;
  /** Added to each label for a screen reader, so each player's fields differ. */
  who?: string;
  name?: string;
  email?: string;
  emailLocked?: boolean;
  errorFor: ErrorFor;
}) {
  return (
    <>
      {(emailLocked ? (["name"] as const) : (["name", "email"] as const)).map((field) => {
        const error = errorFor(field);
        const control = `${id}-${field}`;
        return (
          <Field key={field} data-invalid={!!error}>
            <FieldLabel htmlFor={control}>
              {field === "name" ? "Name" : "Email"}
              {who && <span className="sr-only"> of {who}</span>}
            </FieldLabel>
            <Input
              id={control}
              name={field}
              type={field === "email" ? "email" : "text"}
              autoComplete="off"
              defaultValue={field === "name" ? name : email}
              aria-invalid={!!error}
              aria-describedby={error ? `${control}-error` : undefined}
              className="h-11"
            />
            <FieldError id={`${control}-error`}>{error}</FieldError>
          </Field>
        );
      })}
      {emailLocked && (
        <div className="flex flex-col gap-1 text-sm">
          <input type="hidden" name="email" value={email} />
          <p className="wrap-anywhere">{email}</p>
          <p className="text-muted-foreground">
            Has signed in, so only the project owner can change this email.
          </p>
        </div>
      )}
    </>
  );
}

export function AddPlayerForm() {
  // A new form after each add, so the fields start empty again.
  const [round, setRound] = useState(0);
  return <AddPlayerFields key={round} onAdded={() => setRound((now) => now + 1)} />;
}

function AddPlayerFields({ onAdded }: { onAdded: () => void }) {
  const form = useActionForm(announced(addPlayer, onAdded));
  return (
    <form onSubmit={form.onSubmit} noValidate>
      <FieldGroup>
        <NameAndEmail id="new" errorFor={form.errorFor} />
        <FieldError>{form.formError}</FieldError>
        <Button type="submit" size="lg" className="h-11" disabled={form.pending}>
          {form.pending && <Spinner />}
          Add player
        </Button>
      </FieldGroup>
    </form>
  );
}

export function EditPlayerForm({
  player,
  emailLocked,
}: {
  player: { id: string; name: string; email: string };
  emailLocked: boolean;
}) {
  const form = useActionForm(announced(updatePlayer));
  return (
    <form onSubmit={form.onSubmit} noValidate>
      <input type="hidden" name="id" value={player.id} />
      <FieldGroup className="gap-3">
        <NameAndEmail
          id={player.id}
          who={player.name}
          name={player.name}
          email={player.email}
          emailLocked={emailLocked}
          errorFor={form.errorFor}
        />
        <FieldError>{form.formError}</FieldError>
        <Button
          type="submit"
          variant="outline"
          size="lg"
          className="h-11 self-start"
          disabled={form.pending}
        >
          {form.pending && <Spinner />}
          Save<span className="sr-only"> {player.name}</span>
        </Button>
      </FieldGroup>
    </form>
  );
}

export function HandOverForm({ players }: { players: { id: string; name: string }[] }) {
  const form = useActionForm(handOver);
  const formElement = useRef<HTMLFormElement>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const name = players.find((player) => player.id === chosen)?.name;
  const error = form.errorFor("player") ?? form.formError;

  return (
    <form ref={formElement} onSubmit={form.onSubmit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="player">New commissioner</FieldLabel>
          <Select
            name="player"
            value={chosen}
            onValueChange={setChosen}
            items={players.map(({ id, name }) => ({ value: id, label: name }))}
          >
            <SelectTrigger
              id="player"
              className="w-full data-[size=default]:h-11"
              aria-invalid={!!error}
              aria-describedby={error ? "player-error" : "player-description"}
            >
              <SelectValue placeholder="Choose a player" />
            </SelectTrigger>
            <SelectContent>
              {players.map((player) => (
                <SelectItem key={player.id} value={player.id}>
                  {player.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription id="player-description">
            Only players who have signed in can be chosen. You keep playing.
          </FieldDescription>
          <FieldError id="player-error">{error}</FieldError>
        </Field>
        <AlertDialog open={confirming} onOpenChange={setConfirming}>
          <AlertDialogTrigger
            render={
              <Button
                type="button"
                size="lg"
                className="h-11"
                disabled={!chosen || form.pending}
              />
            }
          >
            {form.pending && <Spinner />}
            Hand over
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="wrap-anywhere">
                Make {name} the commissioner?
              </AlertDialogTitle>
              <AlertDialogDescription>
                You lose the commissioner pages at once. Only {name} can hand the role
                back.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <Button
                type="button"
                onClick={() => {
                  // The dialog sits outside the form, in a portal.
                  formElement.current?.requestSubmit();
                  setConfirming(false);
                }}
              >
                Hand over
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </FieldGroup>
    </form>
  );
}
