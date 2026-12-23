-- Every 5 minutes, ask the app to send any weekly email now due. The job only
-- sends email: bidding opens and closes by the clock whether or not it runs.
--
-- The URL and secret live in Vault, never in this file. Until both secrets
-- exist the job selects no row, so it calls nothing and logs no error.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'weekly-emails',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := rtrim(s.app_url, '/') || '/api/emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || s.cron_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
  from (
    select
      (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') as app_url,
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret') as cron_secret
  ) s
  where s.app_url is not null and s.cron_secret is not null
  $$
);
