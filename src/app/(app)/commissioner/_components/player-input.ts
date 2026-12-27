import { type Problems, settle } from "@/lib/action-result";

function readPlayer(form: FormData) {
  const problems: Problems = {};
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!name) problems.name = "Enter a name.";
  if (name.length > 50) problems.name = "Keep the name to 50 characters.";
  if (!/^\S+@\S+\.\S+$/.test(email)) problems.email = "Enter an email like name@example.com.";
  return { problems, data: { name, email } };
}

/** A name and email from a player form, or the refusal for the first bad one. */
export const parsePlayer = (form: FormData) => settle(readPlayer(form));

export const playerProblems = (form: FormData) => readPlayer(form).problems;
