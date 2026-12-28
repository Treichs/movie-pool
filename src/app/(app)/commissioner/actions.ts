"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { parsePlayer } from "./_components/player-input";
import { parseSeason } from "./_components/season-input";
import { type ActionResult, fail, ok } from "@/lib/action-result";
import { findAuthUser } from "@/lib/auth-users";
import { dbFailure } from "@/lib/db-failure";
import { GENERIC_FAILURE, serverAction } from "@/lib/server-action";
import { requireCommissioner } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/uuid";

const EMAIL_IN_USE = "That email is already in use. Try another.";

export const createSeason = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const season = parseSeason(form);
  if (!season.ok) return season;

  const { error } = await supabase.rpc("create_season", { p: season.data });
  if (error) return dbFailure(error);
  redirect("/commissioner/season");
});

/**
 * Puts someone on the allowlist: an Auth user they sign in as, then their
 * player row. Creating the user this way sends no email.
 */
export const addPlayer = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const input = parsePlayer(form);
  if (!input.ok) return input;
  const { name, email } = input.data;

  const { data: taken, error } = await supabase
    .from("players")
    .select("display_name")
    .eq("email", email)
    .maybeSingle();
  if (error) return dbFailure(error);
  if (taken) return fail(`${taken.display_name} already plays with that email.`, "email");

  const admin = createAdminClient();
  const result = await admin.auth.admin.createUser({ email, email_confirm: true });
  const created = !result.error;
  let user = result.data.user;
  if (result.error?.code === "email_address_invalid") {
    return fail("Enter an email like name@example.com.", "email");
  }
  if (result.error?.code === "email_exists") {
    // An Auth user left over with no player row, which the new player can have.
    user = await findAuthUser(admin, email);
  }
  if (!user) {
    console.error("Auth user not created", { code: result.error?.code });
    return fail(GENERIC_FAILURE);
  }

  const { error: insertError } = await admin
    .from("players")
    .insert({ user_id: user.id, email, display_name: name });
  if (insertError) {
    if (created) {
      const { error } = await admin.auth.admin.deleteUser(user.id);
      if (error) console.error("Auth user not removed after a failed add", { code: error.code });
    }
    if (insertError.code === "23505") return fail(EMAIL_IN_USE, "email");
    return dbFailure(insertError);
  }

  refresh();
  return ok(undefined, `${name} is on the list and can sign in.`);
});

/**
 * Renames a player, or changes their email both here and where they sign in.
 * The email of someone who has signed in stays with the project owner: a
 * commissioner who moved it to an address of their own could sign in as that
 * player and read their sealed bids.
 */
export const updatePlayer = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const id = String(form.get("id") ?? "");
  const input = parsePlayer(form);
  if (!input.ok) return input;
  const { name, email } = input.data;

  const { data: player, error } = isUuid(id)
    ? await supabase.from("players").select("user_id, email, display_name").eq("id", id).maybeSingle()
    : { data: null, error: null };
  if (error) return dbFailure(error);
  if (!player) return fail("That player no longer exists.");

  const admin = createAdminClient();
  const oldEmail = player.email.toLowerCase();
  const moved = email !== oldEmail && player.user_id !== null;
  if (email !== oldEmail) {
    const { data: taken, error } = await supabase
      .from("players")
      .select("display_name")
      .eq("email", email)
      .maybeSingle();
    if (error) return dbFailure(error);
    if (taken) return fail(`${taken.display_name} already plays with that email.`, "email");
  }
  if (moved) {
    const found = await admin.auth.admin.getUserById(player.user_id!);
    if (found.error) throw found.error;
    if (found.data.user.last_sign_in_at) {
      return fail(
        `${player.display_name} has signed in, so only the project owner can change their email.`,
        "email"
      );
    }
    // Auth answers a taken email with a bare 500, so ask it first.
    const holder = await findAuthUser(admin, email);
    if (holder && holder.id !== player.user_id) return fail(EMAIL_IN_USE, "email");
    const { error } = await admin.auth.admin.updateUserById(player.user_id!, {
      email,
      email_confirm: true,
    });
    if (error?.code === "email_exists") return fail(EMAIL_IN_USE, "email");
    if (error) {
      console.error("Auth email not changed", { code: error.code, status: error.status });
      return fail(GENERIC_FAILURE);
    }
  }

  const { error: saveError } = await supabase
    .from("players")
    .update({ display_name: name, email })
    .eq("id", id);
  if (saveError) {
    // Sign-in must keep matching the list.
    if (moved) {
      const { error } = await admin.auth.admin.updateUserById(player.user_id!, {
        email: oldEmail,
        email_confirm: true,
      });
      if (error) console.error("Auth email not put back", { code: error.code });
    }
    if (saveError.code === "23505") return fail(EMAIL_IN_USE, "email");
    return dbFailure(saveError);
  }

  refresh();
  return ok(undefined, "Saved");
});

/** Hands the role to another player. The caller loses these pages at once. */
export const handOver = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const playerId = String(form.get("player") ?? "");
  if (!isUuid(playerId)) return fail("Choose a player.", "player");

  const { error } = await supabase.rpc("transfer_commissioner", { player_id: playerId });
  if (error) return dbFailure(error);
  redirect("/");
});

/** Ends the season: films with no Tomatometer are refunded, and it goes read-only. */
export const endSeason = serverAction(async (form: FormData): Promise<ActionResult> => {
  const { supabase } = await requireCommissioner();
  const seasonId = String(form.get("season") ?? "");
  if (!isUuid(seasonId)) return fail("That season does not exist.");

  const { error } = await supabase.rpc("end_season", { season_id: seasonId });
  if (error) return dbFailure(error);

  refresh();
  return ok(undefined, "The season has ended.");
});
