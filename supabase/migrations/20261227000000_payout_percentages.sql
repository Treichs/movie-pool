-- Payouts are shares of the pot. The app works out the dollars from the players.
-- A rename keeps the column's select grant.
alter table public.season_payouts rename column amount to percent;
alter table public.season_payouts drop constraint season_payouts_amount_check;

-- Old dollar amounts become their nearest whole share; 1st takes the rest of 100.
with shares as (
  select season_id, place,
    coalesce(
      round(100.0 * percent / nullif(sum(percent) over (partition by season_id), 0)), 0
    )::integer as share
  from public.season_payouts
)
update public.season_payouts p
set percent = case
  when p.place = 1 then 100 - (
    select coalesce(sum(s.share), 0) from shares s
    where s.season_id = p.season_id and s.place > 1
  )
  else (
    select s.share from shares s
    where s.season_id = p.season_id and s.place = p.place
  )
end;

alter table public.season_payouts
  add constraint season_payouts_percent_check check (percent between 0 and 100);

-- The Dessert penalty pays the Best Efficiency prize.
alter table public.seasons drop column best_prize;

create or replace function public.create_season(p jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  season public.seasons;
begin
  if not public.is_commissioner() then
    raise exception 'Only the commissioner can do this.';
  end if;

  begin
    insert into public.seasons (
      name, starts_on, week_count, previews_counted, buy_in, dessert_penalty
    )
    values (
      p->>'name',
      (p->>'starts_on')::date,
      (p->>'week_count')::integer,
      (p->>'previews_counted')::boolean,
      (p->>'buy_in')::integer,
      (p->>'dessert_penalty')::integer
    )
    returning * into season;
  exception when unique_violation then
    raise exception 'A season is still open. End it before starting a new one.';
  end;

  -- A second step, so a setting left out keeps its column default.
  update public.seasons s
  set bankroll = coalesce((p->>'bankroll')::integer, s.bankroll),
      min_bid = coalesce((p->>'min_bid')::integer, s.min_bid),
      tiers = coalesce((p->>'tiers')::integer, s.tiers),
      open_dow = coalesce((p->>'open_dow')::integer, s.open_dow),
      open_time = coalesce((p->>'open_time')::time, s.open_time),
      close_dow = coalesce((p->>'close_dow')::integer, s.close_dow),
      close_time = coalesce((p->>'close_time')::time, s.close_time),
      reminder_hours = coalesce((p->>'reminder_hours')::integer, s.reminder_hours)
  where s.id = season.id
  returning * into season;

  insert into public.season_payouts (season_id, place, percent)
  select season.id, payout.place, payout.percent
  from jsonb_to_recordset(nullif(p->'payouts', 'null')) as payout (place integer, percent integer);
  if (
    select coalesce(sum(sp.percent), 0) from public.season_payouts sp
    where sp.season_id = season.id
  ) <> 100 then
    raise exception 'The paid places must add up to 100%%.';
  end if;

  -- (11 - dow) % 7 + 1 is the days from a weekday to the Friday after it:
  -- Thursday 1, Monday 4, Friday 7.
  begin
    insert into public.weeks (season_id, number, weekend_of, opens_at, closes_at)
    select
      season.id,
      n,
      friday,
      (friday - ((11 - season.open_dow) % 7 + 1) + season.open_time)
        at time zone 'America/Toronto',
      (friday - ((11 - season.close_dow) % 7 + 1) + season.close_time)
        at time zone 'America/Toronto'
    from generate_series(1, season.week_count) as n
    cross join lateral (select season.starts_on + 7 * (n - 1) as friday) as weekend;
  exception
    when check_violation then
      raise exception 'Bidding must open before it closes.';
    when exclusion_violation then
      raise exception 'These weeks overlap a week of an earlier season.';
  end;

  -- A first week nobody could bid on would start the season a week short.
  if exists (
    select 1 from public.weeks w
    where w.season_id = season.id and w.number = 1 and w.closes_at <= clock_timestamp()
  ) then
    raise exception 'Bidding for that weekend has already closed. Choose a later Friday.';
  end if;

  return season.id;
end
$$;
