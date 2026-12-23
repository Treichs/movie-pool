-- Every rule refusal raises P0001 with a sentence written for players; the app
-- shows no other error text.
--
-- Every write to a season first locks its season row, so writes run one at a
-- time and each reads what the one before it committed. Without the lock, two
-- calls at once could both pass a check that only one of them should.
--
-- now() is when the call started; clock_timestamp() is the time after waiting
-- for the lock. A deadline is checked against clock_timestamp(), so a call that
-- waited past the close is refused.

create function public.create_season(p jsonb) returns uuid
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

  return season.id;
end
$$;

create function public.set_week_times(
  week_id uuid, opens_at timestamptz, closes_at timestamptz
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  season public.seasons;
  week public.weeks;
begin
  if not public.is_commissioner() then
    raise exception 'Only the commissioner can do this.';
  end if;

  select s.* into season
  from public.seasons s join public.weeks w on w.season_id = s.id
  where w.id = set_week_times.week_id
  for no key update of s;
  if not found then
    raise exception 'That week does not exist.';
  end if;
  if season.ended_at is not null then
    raise exception 'This season has ended.';
  end if;

  select w.* into week from public.weeks w where w.id = set_week_times.week_id;
  if week.closes_at <= clock_timestamp() then
    raise exception 'Bidding for this week has closed, so its times can''t change.';
  end if;
  if set_week_times.opens_at is null or set_week_times.closes_at is null then
    raise exception 'Enter both an opening and a closing time.';
  end if;
  if set_week_times.closes_at <= clock_timestamp() then
    raise exception 'The close must be in the future.';
  end if;
  if set_week_times.closes_at <= set_week_times.opens_at then
    raise exception 'Bidding must open before it closes.';
  end if;

  update public.weeks w
  set opens_at = set_week_times.opens_at, closes_at = set_week_times.closes_at
  where w.id = week.id;
exception when exclusion_violation then
  raise exception 'That overlaps another week''s bidding.';
end
$$;

create function public.add_film(
  week_id uuid, tmdb_id integer, title text, poster_path text, release_date date
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  season public.seasons;
  week public.weeks;
  new_id uuid;
begin
  if not public.is_commissioner() then
    raise exception 'Only the commissioner can do this.';
  end if;

  select s.* into season
  from public.seasons s join public.weeks w on w.season_id = s.id
  where w.id = add_film.week_id
  for no key update of s;
  if not found then
    raise exception 'That week does not exist.';
  end if;
  if season.ended_at is not null then
    raise exception 'This season has ended.';
  end if;

  select w.* into week from public.weeks w where w.id = add_film.week_id;
  if week.closes_at <= clock_timestamp() then
    raise exception 'Bidding for this week has closed, so its films can''t change.';
  end if;

  insert into public.films (season_id, week_id, tmdb_id, title, poster_path, release_date)
  values (
    season.id, week.id, add_film.tmdb_id, add_film.title, add_film.poster_path,
    add_film.release_date
  )
  returning id into new_id;
  return new_id;
exception when unique_violation then
  raise exception '% is already in this season.', add_film.title;
end
$$;

create function public.remove_film(film_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  season public.seasons;
begin
  if not public.is_commissioner() then
    raise exception 'Only the commissioner can do this.';
  end if;

  select s.* into season
  from public.seasons s join public.films f on f.season_id = s.id
  where f.id = remove_film.film_id
  for no key update of s;
  if not found then
    raise exception 'That film does not exist.';
  end if;
  if season.ended_at is not null then
    raise exception 'This season has ended.';
  end if;

  update public.films f set removed_at = now()
  where f.id = remove_film.film_id and f.removed_at is null;
  if not found then
    raise exception 'That film has already been removed.';
  end if;
end
$$;

create function public.record_score(
  film_id uuid, gross_m numeric, tomatometer integer
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  season public.seasons;
  film public.films;
begin
  if not public.is_commissioner() then
    raise exception 'Only the commissioner can do this.';
  end if;

  select s.* into season
  from public.seasons s join public.films f on f.season_id = s.id
  where f.id = record_score.film_id
  for no key update of s;
  if not found then
    raise exception 'That film does not exist.';
  end if;
  if season.ended_at is not null then
    raise exception 'This season has ended.';
  end if;

  select f.* into film from public.films f where f.id = record_score.film_id;
  if film.removed_at is not null then
    raise exception '% was removed, so it can''t be scored.', film.title;
  end if;
  if exists (
    select 1 from public.weeks w where w.id = film.week_id and w.closes_at > now()
  ) then
    raise exception 'Bidding for this week hasn''t closed yet.';
  end if;
  if record_score.gross_m is null then
    raise exception 'Enter the opening weekend gross.';
  end if;

  update public.films f
  set gross_m = record_score.gross_m,
      tomatometer = record_score.tomatometer,
      scored_at = case when record_score.tomatometer is not null then now() end
  where f.id = film.id;
end
$$;

create function public.remaining_budget(season_id uuid, player_id uuid) returns integer
language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.current_player_id() is null then
    raise exception 'Only players can do this.';
  end if;

  -- film_winners holds closed weeks only, so an open week's bids never show.
  return (
    select s.bankroll - coalesce((
      select sum(fw.amount) from public.film_winners fw
      where fw.season_id = s.id and fw.player_id = remaining_budget.player_id
    ), 0)
    from public.seasons s
    where s.id = remaining_budget.season_id
  );
end
$$;

-- The only way a signed-in user reads bids. A direct select, even one that RLS
-- empties, lets a client ask for a planned row count, and the planner's guess
-- gives away which films and players have bids. The planner cannot see inside
-- this function. The RLS policy on bids stays as a second lock.
create function public.season_bids(p_season_id uuid)
returns table (week_id uuid, film_id uuid, player_id uuid, amount integer, won boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := public.current_player_id();
begin
  if me is null then
    raise exception 'Only players can do this.';
  end if;

  return query
  select b.week_id, b.film_id, b.player_id, b.amount, fw.film_id is not null
  from public.bids b
  join public.weeks w on w.id = b.week_id
  left join public.film_winners fw
    on fw.film_id = b.film_id and fw.player_id = b.player_id
  where w.season_id = p_season_id
    and (b.player_id = me or w.closes_at <= now())
  order by b.film_id, b.player_id;
end
$$;

-- Select is granted by column because a table-level grant includes xmax, which
-- shows the film, player and season rows a sealed bid has locked. This also
-- takes away bids and film_winners. A new column needs its own grant.
revoke select on all tables in schema public from authenticated;
grant select (id, user_id, email, display_name, is_commissioner, added_at)
  on public.players to authenticated;
grant select (
  id, name, starts_on, week_count, bankroll, min_bid, tiers, open_dow, open_time,
  close_dow, close_time, reminder_hours, previews_counted, buy_in, best_prize,
  dessert_penalty, ended_at
) on public.seasons to authenticated;
grant select (season_id, place, amount) on public.season_payouts to authenticated;
grant select (season_id, player_id, paid) on public.season_dues to authenticated;
grant select (id, season_id, number, weekend_of, opens_at, closes_at)
  on public.weeks to authenticated;
grant select (
  id, season_id, week_id, tmdb_id, title, poster_path, release_date, removed_at,
  gross_m, tomatometer, scored_at
) on public.films to authenticated;
grant select (week_id, kind, player_id, sent_at) on public.email_log to authenticated;

create function public.place_bids(week_id uuid, bids jsonb) returns void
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

  -- A week can be opened, bid on, then postponed. The caller's own bids there
  -- can still win, so they are held back too.
  select public.remaining_budget(season.id, me) - coalesce(sum(b.amount), 0)
  into available
  from public.bids b
  join public.films f on f.id = b.film_id
  join public.weeks w on w.id = b.week_id
  where b.player_id = me
    and w.season_id = season.id
    and w.id <> week.id
    and w.closes_at > now()
    and f.removed_at is null;
  if total > available then
    raise exception 'You have $% left; these bids add up to $%.', available, trunc(total);
  end if;

  delete from public.bids b where b.week_id = week.id and b.player_id = me;
  insert into public.bids (week_id, film_id, player_id, amount)
  select week.id, (value->>'film_id')::uuid, me, (value->>'amount')::numeric::integer
  from jsonb_array_elements(place_bids.bids);
end
$$;

create function public.transfer_commissioner(player_id uuid) returns void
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
  if target.user_id is null then
    raise exception '% hasn''t signed in yet.', target.display_name;
  end if;

  update public.players p set is_commissioner = true where p.id = target.id;
end
$$;

create function public.end_season(season_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  season public.seasons;
begin
  if not public.is_commissioner() then
    raise exception 'Only the commissioner can do this.';
  end if;

  select s.* into season from public.seasons s
  where s.id = end_season.season_id
  for no key update;
  if not found then
    raise exception 'That season does not exist.';
  end if;
  if season.ended_at is not null then
    raise exception 'This season has ended.';
  end if;
  if exists (
    select 1 from public.weeks w where w.season_id = season.id and w.closes_at > now()
  ) then
    raise exception 'The season can''t end before its last week closes.';
  end if;

  -- A film with no Tomatometer by now counts as removed, which refunds it.
  update public.films f set removed_at = now()
  where f.season_id = season.id and f.removed_at is null and f.tomatometer is null;
  update public.seasons s set ended_at = now() where s.id = season.id;
end
$$;

revoke execute on function
  public.create_season(jsonb),
  public.set_week_times(uuid, timestamptz, timestamptz),
  public.add_film(uuid, integer, text, text, date),
  public.remove_film(uuid),
  public.record_score(uuid, numeric, integer),
  public.remaining_budget(uuid, uuid),
  public.season_bids(uuid),
  public.place_bids(uuid, jsonb),
  public.transfer_commissioner(uuid),
  public.end_season(uuid)
  from public, anon;
grant execute on function
  public.create_season(jsonb),
  public.set_week_times(uuid, timestamptz, timestamptz),
  public.add_film(uuid, integer, text, text, date),
  public.remove_film(uuid),
  public.record_score(uuid, numeric, integer),
  public.remaining_budget(uuid, uuid),
  public.season_bids(uuid),
  public.place_bids(uuid, jsonb),
  public.transfer_commissioner(uuid),
  public.end_season(uuid)
  to authenticated;
