-- New objects start with no grants to the API roles. Supabase's defaults give
-- anon and authenticated every privilege on a new table or sequence, and
-- Postgres gives PUBLIC execute on every new function, so a forgotten revoke
-- would open the object to anyone with the publishable key. Each object now
-- grants what it needs in the migration that creates it. service_role keeps
-- its defaults: it bypasses RLS and is used only on the server.
--
-- The PUBLIC execute default is global, and a per-schema default can only add
-- to a global one, so that revoke names no schema.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;
alter default privileges for role postgres
  revoke execute on functions from public;

-- What the caller may still bid on a week: their remaining budget, less their
-- bids in other weeks of the season that have not closed. One exists when a
-- week was bid on and then postponed. place_bids enforces this number and the
-- week page shows it, so the two can't disagree. It reads only the caller's
-- own bids.
create function public.available_budget(week_id uuid) returns integer
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := public.current_player_id();
  week public.weeks;
begin
  if me is null then
    raise exception 'Only players can do this.';
  end if;

  select w.* into week from public.weeks w where w.id = available_budget.week_id;
  if not found then
    raise exception 'That week does not exist.';
  end if;

  return public.remaining_budget(week.season_id, me) - coalesce((
    select sum(b.amount)
    from public.bids b
    join public.films f on f.id = b.film_id
    join public.weeks w on w.id = b.week_id
    where b.player_id = me
      and w.season_id = week.season_id
      and w.id <> week.id
      and w.closes_at > now()
      and f.removed_at is null
  ), 0);
end
$$;

revoke execute on function public.available_budget(uuid) from public, anon, authenticated;
grant execute on function public.available_budget(uuid) to authenticated;

create or replace function public.place_bids(week_id uuid, bids jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.current_player_id();
  season public.seasons;
  week public.weeks;
  film public.films;
  bid jsonb;
  amount numeric;
  total numeric := 0;
  film_ids uuid[] := '{}';
  available integer;
begin
  if me is null then
    raise exception 'Only players can do this.';
  end if;

  select s.* into season
  from public.seasons s join public.weeks w on w.season_id = s.id
  where w.id = place_bids.week_id
  for no key update of s;
  if not found then
    raise exception 'That week does not exist.';
  end if;
  if season.ended_at is not null then
    raise exception 'This season has ended.';
  end if;

  select w.* into week from public.weeks w where w.id = place_bids.week_id;
  if week.closes_at <= clock_timestamp() then
    raise exception 'Bidding for this week has closed.';
  end if;
  -- now(), because film_winners uses it: an earlier week that closed is then
  -- always counted in the budget below.
  if week.opens_at > now() then
    raise exception 'Bidding for this week has not opened yet.';
  end if;

  if jsonb_typeof(place_bids.bids) is distinct from 'array' then
    raise exception 'Bids must be a list.';
  end if;
  for bid in select value from jsonb_array_elements(place_bids.bids) loop
    if jsonb_typeof(bid->'amount') is distinct from 'number' then
      raise exception 'Bids must be whole dollars.';
    end if;
    amount := (bid->>'amount')::numeric;
    if amount < 0 or amount <> trunc(amount) then
      raise exception 'Bids must be whole dollars.';
    end if;
    if amount > 0 and amount < season.min_bid then
      raise exception 'A bid must be $0 or at least $%.', season.min_bid;
    end if;

    select f.* into film from public.films f
    where f.week_id = week.id and f.id::text = bid->>'film_id';
    if not found then
      raise exception 'That film is not in this week.';
    end if;
    if film.removed_at is not null then
      raise exception '% was removed from this week.', film.title;
    end if;
    if film.id = any (film_ids) then
      raise exception 'Place one bid per film.';
    end if;

    film_ids := film_ids || film.id;
    total := total + amount;
  end loop;

  available := public.available_budget(week.id);
  if total > available then
    raise exception 'You have $% left; these bids add up to $%.', available, trunc(total);
  end if;

  delete from public.bids b where b.week_id = week.id and b.player_id = me;
  insert into public.bids (week_id, film_id, player_id, amount)
  select week.id, (value->>'film_id')::uuid, me, (value->>'amount')::numeric::integer
  from jsonb_array_elements(place_bids.bids);
end
$$;

-- A player row always has a sign-in, so "has signed in" is read from Auth: a
-- mistyped address never signs in, and the role must not go to it.
create or replace function public.transfer_commissioner(player_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.current_player_id();
  target public.players;
begin
  -- Step down first: only one row may hold the role, and of two handovers at
  -- once the second waits here and then finds the role already gone.
  update public.players p set is_commissioner = false
  where p.id = me and p.is_commissioner;
  if not found then
    raise exception 'Only the commissioner can do this.';
  end if;

  if transfer_commissioner.player_id = me then
    raise exception 'You are already the commissioner.';
  end if;
  select p.* into target from public.players p
  where p.id = transfer_commissioner.player_id
  for update;
  if not found then
    raise exception 'That player does not exist.';
  end if;
  if not exists (
    select 1 from auth.users u
    where u.id = target.user_id and u.last_sign_in_at is not null
  ) then
    raise exception '% hasn''t signed in yet.', target.display_name;
  end if;

  update public.players p set is_commissioner = true where p.id = target.id;
end
$$;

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
      name, starts_on, week_count, previews_counted, buy_in, best_prize, dessert_penalty
    )
    values (
      p->>'name',
      (p->>'starts_on')::date,
      (p->>'week_count')::integer,
      (p->>'previews_counted')::boolean,
      (p->>'buy_in')::integer,
      (p->>'best_prize')::integer,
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

  insert into public.season_payouts (season_id, place, amount)
  select season.id, payout.place, payout.amount
  from jsonb_to_recordset(nullif(p->'payouts', 'null')) as payout (place integer, amount integer);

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
