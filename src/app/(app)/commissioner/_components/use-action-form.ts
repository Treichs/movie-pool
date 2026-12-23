"use client";

import { unstable_rethrow } from "next/navigation";
import { type FormEvent, startTransition, useActionState, useEffect, useRef } from "react";

import { toast } from "sonner";

import { type ActionResult, fail } from "@/lib/action-result";

/**
 * Runs a server action from a form without React's reset after a submit, so a
 * refused form keeps what was typed. A refusal naming a field focuses it.
 */
export function useActionForm<T = void>(action: (form: FormData) => Promise<ActionResult<T>>) {
  // The form last submitted, for focusing the field a refusal names.
  const submitted = useRef<HTMLFormElement | null>(null);
  const [result, run, pending] = useActionState(
    async (_previous: ActionResult<T> | null, data: FormData): Promise<ActionResult<T>> => {
      try {
        return await action(data);
      } catch (error) {
        unstable_rethrow(error);
        return fail("We couldn't confirm that save. Check your connection, then try again.");
      }
    },
    null
  );

  useEffect(() => {
    if (!result || result.ok || !result.field) return;
    const control = submitted.current?.elements.namedItem(result.field);
    if (control instanceof HTMLElement) control.focus();
  }, [result]);

  const refusal = result && !result.ok ? result : null;
  return {
    result,
    pending,
    onSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      submitted.current = event.currentTarget;
      const data = new FormData(event.currentTarget);
      startTransition(() => run(data));
    },
    /** The refusal for this field, if it names it. */
    errorFor: (field: string) => (refusal?.field === field ? refusal.error : null),
    /** A refusal that names no field. */
    formError: refusal && !refusal.field ? refusal.error : null,
  };
}

/** Shows a success notice, then runs `then`; a refusal shows in the form. */
export const announced =
  <T>(action: (form: FormData) => Promise<ActionResult<T>>, then?: () => void) =>
  async (form: FormData) => {
    const result = await action(form);
    if (result.ok) {
      if (result.notice) toast.success(result.notice);
      then?.();
    }
    return result;
  };
