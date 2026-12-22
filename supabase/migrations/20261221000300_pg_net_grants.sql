-- Supabase grants pg_net to the API roles when the extension is created. This
-- takes back the grants postgres made. PUBLIC keeps execute, granted by
-- supabase_admin, which postgres cannot revoke; the net schema is not exposed
-- by the API, so no request can reach these functions.
revoke usage on schema net from public, anon, authenticated;
revoke execute on all functions in schema net from public, anon, authenticated;
