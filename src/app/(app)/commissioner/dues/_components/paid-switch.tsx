"use client";

import { useRef, useState } from "react";

import { setPaid } from "../actions";
import { announced, useActionForm } from "../../_components/use-action-form";
import { FieldError } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";

/** Saves as soon as it is flipped; a refusal flips it back. */
export function PaidSwitch({
  seasonId,
  player,
}: {
  seasonId: string;
  player: { id: string; name: string; paid: boolean };
}) {
  const [checked, setChecked] = useState(player.paid);
  const form = useActionForm(
    announced(async (data: FormData) => {
      const result = await setPaid(data);
      if (!result.ok) setChecked(player.paid);
      return result;
    })
  );
  const formElement = useRef<HTMLFormElement>(null);
  const label = `${player.id}-paid`;

  return (
    <form
      ref={formElement}
      onSubmit={form.onSubmit}
      noValidate
      className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1"
    >
      <input type="hidden" name="season" value={seasonId} />
      <input type="hidden" name="player" value={player.id} />
      {/* What a flip saves: the form is read before the flip re-renders it. */}
      <input type="hidden" name="paid" value={String(!checked)} />
      <span id={label} className="min-w-0 flex-1 wrap-anywhere">
        {player.name}
        <span className="sr-only"> has paid</span>
      </span>
      <Switch
        checked={checked}
        disabled={form.pending}
        // Base UI's switch is a span, which a label's htmlFor doesn't name.
        aria-labelledby={label}
        onCheckedChange={(paid) => {
          formElement.current?.requestSubmit();
          setChecked(paid);
        }}
      />
      <FieldError className="basis-full">{form.formError}</FieldError>
    </form>
  );
}
