"use client";

import { useState } from "react";

import { savePassword } from "../actions";
import { passwordProblems } from "./password-check";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { announced, useActionForm } from "@/components/use-action-form";

export function PasswordForm({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const form = useActionForm(
    announced(savePassword, () => setPassword("")),
    passwordProblems
  );
  const error = form.errorFor("password");

  return (
    <form onSubmit={form.onSubmit} {...form.checks} noValidate>
      {/* Tells a password manager whose password this is. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <FieldGroup>
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="password">New password</FieldLabel>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={!!error}
            aria-describedby={error ? "password-error password-help" : "password-help"}
          />
          <FieldDescription id="password-help">
            At least 8 characters. You sign in with it as{" "}
            <span className="wrap-anywhere">{email}</span>.
          </FieldDescription>
          <FieldError id="password-error">{error}</FieldError>
        </Field>
        <FieldError>{form.formError}</FieldError>
        <Button type="submit" disabled={form.pending}>
          {form.pending && <Spinner />}
          Save password
        </Button>
      </FieldGroup>
    </form>
  );
}
