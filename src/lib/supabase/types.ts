// Typed binding of the Supabase client. Import `SupabaseClient` from here, not
// from "@supabase/supabase-js": the unbound one accepts any table or RPC name
// and returns `any`.
//
// RPC arguments are widened with `| null` because every Postgres function
// argument is nullable and the generator cannot know which bodies accept NULL.
// An explicit null and an omitted argument are different requests (omitted
// takes the SQL default). Names, return types and enums stay as generated.
import type { SupabaseClient as UnboundSupabaseClient } from "@supabase/supabase-js";

import type { Database as GeneratedDatabase } from "./database.types";

type PublicSchema = GeneratedDatabase["public"];

type NullableArgs<F> = {
  [Fn in keyof F]: Omit<F[Fn], "Args"> & {
    Args: F[Fn] extends { Args: infer A } ? { [P in keyof A]: A[P] | null } : never;
  };
};

/** This project's schema, with RPC arguments as nullable as Postgres makes them. */
export type Database = Omit<GeneratedDatabase, "public"> & {
  public: Omit<PublicSchema, "Functions"> & {
    Functions: NullableArgs<PublicSchema["Functions"]>;
  };
};

/** A Supabase client that knows this project's schema. */
export type SupabaseClient = UnboundSupabaseClient<Database>;

/** A row as it is READ back — `Row<"bids">`. */
export type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

/** A database enum's union — `Enum<"week_status">`. */
export type Enum<T extends keyof Database["public"]["Enums"]> =
  Database["public"]["Enums"][T];
