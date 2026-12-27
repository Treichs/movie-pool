"use client";

import { unstable_rethrow } from "next/navigation";
import {
  type FocusEvent,
  type FormEvent,
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";

import { toast } from "sonner";

import { type ActionResult, fail, type Problems } from "@/lib/action-result";

/**
 * Runs a server action from a form without React's reset after a submit, so a
 * refused form keeps what was typed. A refusal naming a field focuses it.
 *
 * `check` finds what is wrong without the server. Spread `checks` on the form to
 * run it when a field is left; saving runs it on every field. The action must
 * make the same checks itself.
 */
export function useActionForm<T = void>(
  action: (form: FormData) => Promise<ActionResult<T>>,
  check?: (form: FormData) => Problems
) {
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

  // The problems on show.
  const [problems, setProblems] = useState<Problems>({});
  // The result the refused field has since been edited over.
  const [dismissed, setDismissed] = useState<ActionResult<T> | null>(null);

  useEffect(() => {
    if (!result || result.ok || !result.field) return;
    focusField(submitted.current, result.field);
  }, [result]);

  const refusal = result && !result.ok && result !== dismissed ? result : null;

  /** Brings the problems on show up to date, and adds the one in the field just left. */
  function recheck(form: HTMLFormElement, left?: string) {
    if (!check) return;
    const found = Object.entries(check(new FormData(form)));
    setProblems((shown) =>
      Object.fromEntries(found.filter(([field]) => field === left || field in shown))
    );
  }

  return {
    result,
    pending,
    onSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      submitted.current = event.currentTarget;
      const data = new FormData(event.currentTarget);
      const found = check?.(data) ?? {};
      setProblems(found);
      const [first] = Object.keys(found);
      if (first) {
        setDismissed(result);
        focusField(event.currentTarget, first);
        return;
      }
      startTransition(() => run(data));
    },
    checks: {
      onBlur({ currentTarget, target }: FocusEvent<HTMLFormElement>) {
        if (!(target instanceof HTMLInputElement)) return;
        // An empty field waits for the save, so passing through one is never a
        // mistake. A half-typed date reads as empty but counts as bad input.
        if (target.value || target.validity.badInput) recheck(currentTarget, target.name);
      },
      onInput({ currentTarget, target }: FormEvent<HTMLFormElement>) {
        recheck(currentTarget);
        if (target instanceof HTMLInputElement && refusal?.field === target.name) {
          setDismissed(result);
        }
      },
      // Choosing from a list sends no input event, but focus comes back after it.
      onFocus({ currentTarget }: FocusEvent<HTMLFormElement>) {
        recheck(currentTarget);
      },
    },
    /** What is wrong with this field: a problem found here, or the refusal that names it. */
    errorFor: (field: string) =>
      problems[field] ?? (refusal?.field === field ? refusal.error : null),
    /** A refusal that names no field. */
    formError: refusal && !refusal.field ? refusal.error : null,
  };
}

function focusField(form: HTMLFormElement | null, field: string) {
  const control = form?.elements.namedItem(field);
  if (control instanceof HTMLElement) control.focus();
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
