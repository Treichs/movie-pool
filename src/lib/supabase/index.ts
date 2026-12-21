// `Database` comes from ./types, not ./database.types: the generated one types
// every RPC argument as non-null, but Postgres arguments are always nullable.
export type { Database } from "./types";
export type { Tables, Enums, TablesInsert, TablesUpdate } from "./database.types";
export { Constants } from "./database.types";
export type { SupabaseClient } from "./types";
