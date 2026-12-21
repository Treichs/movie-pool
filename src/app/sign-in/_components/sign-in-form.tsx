"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { requestCode, verifyCode } from "../actions";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { ActionResult } from "@/lib/action-result";

export function SignInForm() {
  const [email, setEmail] = useState("");
  // null: asking for the email. A step the player moved to takes the focus.
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [returned, setReturned] = useState(false);

  return sentTo ? (
    <CodeStep
      sentTo={sentTo}
      onChangeEmail={() => {
        setReturned(true);
        setSentTo(null);
      }}
    />
  ) : (
    <EmailStep email={email} setEmail={setEmail} onSent={setSentTo} autoFocus={returned} />
  );
}

/** Puts the cursor back in the field each time an answer comes back refused. */
function useFocusOnError(result: ActionResult<unknown> | null) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (result && !result.ok) ref.current?.focus();
  }, [result]);
  return ref;
}

function EmailStep({
  email,
  setEmail,
  onSent,
  autoFocus,
}: {
  email: string;
  setEmail: (email: string) => void;
  onSent: (email: string) => void;
  autoFocus: boolean;
}) {
  const [result, submit, pending] = useActionState(
    async (_previous: ActionResult<string> | null, form: FormData) => {
      const next = await requestCode(form);
      if (next.ok) onSent(next.data);
      return next;
    },
    null
  );
  const input = useFocusOnError(result);
  const error = result && !result.ok ? result.error : null;

  return (
    <form action={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            ref={input}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            autoFocus={autoFocus}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? "email-error" : undefined}
          />
          <FieldError id="email-error">{error}</FieldError>
        </Field>
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Spinner />}
          Email me a code
        </Button>
      </FieldGroup>
    </form>
  );
}

function CodeStep({
  sentTo,
  onChangeEmail,
}: {
  sentTo: string;
  onChangeEmail: () => void;
}) {
  const [code, setCode] = useState("");
  const [result, submit, pending] = useActionState(verifyCode, null);
  const [resent, resend, resending] = useActionState(
    (_previous: ActionResult<string> | null, form: FormData) => requestCode(form),
    null
  );
  const input = useFocusOnError(result);
  const error = result && !result.ok ? result.error : null;

  return (
    <div className="flex flex-col gap-4">
      <form action={submit} noValidate>
        <input type="hidden" name="email" value={sentTo} />
        <FieldGroup>
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor="code">6-digit code</FieldLabel>
            <FieldDescription id="code-help" className="wrap-anywhere">
              We sent an email to {sentTo}. Type the code from it here, or open its
              link.
            </FieldDescription>
            <Input
              ref={input}
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              value={code}
              onChange={(event) => setCode(event.target.value)}
              aria-invalid={!!error}
              aria-describedby={error ? "code-error code-help" : "code-help"}
            />
            <FieldError id="code-error">{error}</FieldError>
          </Field>
          <Button type="submit" size="lg" disabled={pending}>
            {pending && <Spinner />}
            Sign in
          </Button>
        </FieldGroup>
      </form>
      <form action={resend} className="flex flex-col gap-2">
        <input type="hidden" name="email" value={sentTo} />
        <Button
          type="submit"
          variant="outline"
          size="lg"
          disabled={resending}
          focusableWhenDisabled
        >
          {resending && <Spinner />}
          Resend
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {!resending && resent?.ok && "Sent again. Use the newest email."}
        </p>
        <FieldError>{!resending && resent && !resent.ok && resent.error}</FieldError>
      </form>
      <Button variant="link" onClick={onChangeEmail}>
        Use a different email
      </Button>
    </div>
  );
}
