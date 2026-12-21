"use client";

import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { requestCode, verifyCode } from "../actions";
import { clearPendingEmail, readPendingEmail, savePendingEmail } from "./pending-email";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { NOT_ON_LIST } from "@/lib/auth-message";

const neverChanges = () => () => {};

export function SignInForm({
  notOnList,
  linkFailed,
}: {
  /** The email of someone signed in who is not on the list. */
  notOnList: string | null;
  linkFailed: boolean;
}) {
  const [email, setEmail] = useState("");
  // Null while hydrating, so the first render matches the server's.
  const remembered = useSyncExternalStore(neverChanges, readPendingEmail, () => null);
  // Until the player moves between steps here, the remembered email decides.
  const [step, setStep] = useState<{ sentTo: string | null } | null>(null);
  const current = step ? step.sentTo : linkFailed ? null : remembered;
  // Already signed in with this email: another code would change nothing.
  const sentTo = current === notOnList ? null : current;

  if (sentTo) {
    return (
      <CodeStep
        sentTo={sentTo}
        onSignedIn={() => {
          setStep({ sentTo });
          clearPendingEmail();
        }}
        onChangeEmail={() => {
          setEmail(sentTo);
          setStep({ sentTo: null });
          clearPendingEmail();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {notOnList ? (
        <Alert variant="destructive">
          <AlertTitle className="break-all">{notOnList}</AlertTitle>
          <AlertDescription>{NOT_ON_LIST}</AlertDescription>
        </Alert>
      ) : (
        linkFailed && (
          <Alert variant="destructive">
            <AlertDescription>
              That sign-in link has expired or was already used. Enter your email to get
              a new one.
            </AlertDescription>
          </Alert>
        )
      )}
      <EmailStep
        email={email}
        setEmail={setEmail}
        autoFocus={step !== null}
        onSent={(address) => {
          setStep({ sentTo: address });
          savePendingEmail(address);
          // Drops ?error=link, which would hide the code step after a reload.
          window.history.replaceState(null, "", "/sign-in");
        }}
      />
    </div>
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
  onSignedIn,
  onChangeEmail,
}: {
  sentTo: string;
  onSignedIn: () => void;
  onChangeEmail: () => void;
}) {
  // A new email makes the old code useless, so each one gets a fresh code form.
  const [resends, setResends] = useState(0);
  const [resent, resend, resending] = useActionState(
    async (_previous: ActionResult<string> | null, form: FormData) => {
      const next = await requestCode(form);
      if (next.ok) {
        savePendingEmail(sentTo);
        setResends((count) => count + 1);
      }
      return next;
    },
    null
  );

  return (
    <div className="flex flex-col gap-4">
      <CodeForm key={resends} sentTo={sentTo} onSignedIn={onSignedIn} />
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

function CodeForm({ sentTo, onSignedIn }: { sentTo: string; onSignedIn: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [result, submit, verifying] = useActionState(
    async (_previous: ActionResult | null, form: FormData) => {
      const next = await verifyCode(form);
      if (next.ok) {
        onSignedIn();
        router.replace("/");
      }
      return next;
    },
    null
  );
  const input = useFocusOnError(result);
  const error = result && !result.ok ? result.error : null;
  // Stays busy while the next page loads.
  const pending = verifying || !!result?.ok;

  return (
    <form action={submit} noValidate>
      <input type="hidden" name="email" value={sentTo} />
      <FieldGroup>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="code">6-digit code</FieldLabel>
          <FieldDescription id="code-help" className="wrap-anywhere">
            We sent an email to {sentTo}. Type the code from it here, or open its link.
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
  );
}
