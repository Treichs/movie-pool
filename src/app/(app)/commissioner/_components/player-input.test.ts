import { expect, test } from "vitest";

import { parsePlayer, playerProblems } from "./player-input";

const form = (name: string, email: string) => {
  const data = new FormData();
  data.set("name", name);
  data.set("email", email);
  return data;
};

test("trims both and lower-cases the email", () => {
  expect(parsePlayer(form(" Fiona ", " Fiona@Example.com "))).toMatchObject({
    ok: true,
    data: { name: "Fiona", email: "fiona@example.com" },
  });
});

test("a bad name doesn't hide a bad email", () => {
  const bad = form("x".repeat(51), "fiona@example");
  expect(playerProblems(bad)).toEqual({
    name: "Keep the name to 50 characters.",
    email: "Enter an email like name@example.com.",
  });
  expect(parsePlayer(bad)).toMatchObject({ ok: false, field: "name" });
});
