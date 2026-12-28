-- A week stores one time, its close, and is open until then.
drop function public.set_week_times(uuid, timestamptz, timestamptz);
-- The open-before-close check goes with the column.
alter table public.weeks drop constraint weeks_no_overlap, drop column opens_at;
alter table public.seasons drop column open_dow, drop column open_time;

-- A film that moves to another week takes its bids along.
alter table public.bids drop constraint bids_week_id_film_id_fkey;
alter table public.bids add constraint bids_week_id_film_id_fkey
  foreign key (week_id, film_id) references public.films (week_id, id) on update cascade;

-- Existing rows carry over, so nobody is emailed twice about a week.
alter table public.email_log drop constraint email_log_kind_check;
update public.email_log set kind = 'monday' where kind = 'opens';
alter table public.email_log
  add constraint email_log_kind_check check (kind in ('monday', 'reminder'));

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
  insert into public.weeks (season_id, number, weekend_of, closes_at)
  select
    season.id,
    n,
    friday,
    (friday - ((11 - season.close_dow) % 7 + 1) + season.close_time)
      at time zone 'America/Toronto'
  from generate_series(1, season.week_count) as n
  cross join lateral (select season.starts_on + 7 * (n - 1) as friday) as weekend;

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

create function public.set_week_close(week_id uuid, closes_at timestamptz) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  season public.seasons;
  week public.weeks;
  neighbour public.weeks;
begin
  if not public.is_commissioner() then
    raise exception 'Only the commissioner can do this.';
  end if;

  select s.* into season
  from public.seasons s join public.weeks w on w.season_id = s.id
  where w.id = set_week_close.week_id
  for no key update of s;
  if not found then
    raise exception 'That week does not exist.';
  end if;
  if season.ended_at is not null then
    raise exception 'This season has ended.';
  end if;

  if set_week_close.closes_at <= clock_timestamp() then
    raise exception 'The close must be in the future.';
  end if;
  if set_week_close.closes_at is null then
    raise exception 'Enter a closing time.';
  end if;
  select w.* into week from public.weeks w where w.id = set_week_close.week_id;
  if week.closes_at <= clock_timestamp() then
    raise exception 'Bidding for this week has closed, so its time can''t change.';
  end if;

  select w.* into neighbour from public.weeks w
  where w.season_id = season.id
    and w.number < week.number
    and w.closes_at >= set_week_close.closes_at
  order by w.closes_at desc
  limit 1;
  if found then
    raise exception 'Week % closes %. This week must close after that.', neighbour.number,
      to_char(neighbour.closes_at at time zone 'America/Toronto', 'Dy, Mon FMDD, FMHH12:MI AM');
  end if;
  select w.* into neighbour from public.weeks w
  where w.season_id = season.id
    and w.number > week.number
    and w.closes_at <= set_week_close.closes_at
  order by w.closes_at
  limit 1;
  if found then
    raise exception 'Week % closes %. This week must close before that.', neighbour.number,
      to_char(neighbour.closes_at at time zone 'America/Toronto', 'Dy, Mon FMDD, FMHH12:MI AM');
  end if;

  update public.weeks w set closes_at = set_week_close.closes_at where w.id = week.id;
end
$$;

create function public.close_week(week_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  season public.seasons;
  week public.weeks;
  sooner public.weeks;
begin
  if not public.is_commissioner() then
    raise exception 'Only the commissioner can do this.';
  end if;

  select s.* into season
  from public.seasons s join public.weeks w on w.season_id = s.id
  where w.id = close_week.week_id
  for no key update of s;
  if not found then
    raise exception 'That week does not exist.';
  end if;
  if season.ended_at is not null then
    raise exception 'This season has ended.';
  end if;

  select w.* into week from public.weeks w where w.id = close_week.week_id;
  if week.closes_at <= clock_timestamp() then
    raise exception 'Bidding for this week has closed.';
  end if;
  select w.* into sooner from public.weeks w
  where w.season_id = season.id
    and w.closes_at > clock_timestamp()
    and w.closes_at < week.closes_at
  order by w.closes_at
  limit 1;
  if found then
    raise exception 'Week % closes first.', sooner.number;
  end if;

  -- The start of this second, so an app server whose clock is slightly behind
  -- still reads the week as closed.
  update public.weeks w set closes_at = date_trunc('second', clock_timestamp())
  where w.id = week.id;
end
$$;

create function public.move_film(film_id uuid, week_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  season public.seasons;
  film public.films;
  old_week public.weeks;
  new_week public.weeks;
begin
  if not public.is_commissioner() then
    raise exception 'Only the commissioner can do this.';
  end if;

  select s.* into season
  from public.seasons s join public.films f on f.season_id = s.id
  where f.id = move_film.film_id
  for no key update of s;
  if not found then
    raise exception 'That film does not exist.';
  end if;
  if season.ended_at is not null then
    raise exception 'This season has ended.';
  end if;

  select f.* into film from public.films f where f.id = move_film.film_id;
  if film.removed_at is not null then
    raise exception '% was removed, so it can''t be moved.', film.title;
  end if;
  select w.* into old_week from public.weeks w where w.id = film.week_id;
  if old_week.closes_at <= clock_timestamp() then
    raise exception 'Bidding for week % has closed, so its films can''t change.', old_week.number;
  end if;

  select w.* into new_week from public.weeks w where w.id = move_film.week_id;
  if not found then
    raise exception 'That week does not exist.';
  end if;
  if new_week.season_id <> season.id then
    raise exception '% can only move to a week of its own season.', film.title;
  end if;
  if new_week.id = old_week.id then
    raise exception '% is already on week %.', film.title, new_week.number;
  end if;
  if new_week.closes_at <= clock_timestamp() then
    raise exception 'Bidding for week % has closed, so no film can move to it.', new_week.number;
  end if;

  -- The foreign key moves the bids.
  update public.films f set week_id = new_week.id where f.id = film.id;
end
$$;

-- `bids` is every film the player was shown, as { film_id, amount }. A null
-- amount is no bid.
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

  if jsonb_typeof(place_bids.bids) is distinct from 'array' then
    raise exception 'Bids must be a list.';
  end if;
  for bid in select value from jsonb_array_elements(place_bids.bids) loop
    amount := 0;
    if jsonb_typeof(bid->'amount') is distinct from 'null' then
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
    end if;

    -- A blank for a film that has since moved or been removed is ignored.
    select f.* into film from public.films f
    where f.week_id = week.id and f.id::text = bid->>'film_id';
    if not found or (film.removed_at is not null and jsonb_typeof(bid->'amount') = 'null') then
      continue when jsonb_typeof(bid->'amount') = 'null';
      raise exception 'The films on this week just changed. Check your bids and save again.';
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

  -- The caller has a bid here that their page didn't show: its film moved in.
  if exists (
    select 1 from public.bids b join public.films f on f.id = b.film_id
    where b.player_id = me and f.week_id = week.id and f.removed_at is null
      and b.film_id <> all (film_ids)
  ) then
    raise exception 'The films on this week just changed. Check your bids and save again.';
  end if;

  -- The budget reads now(), as film_winners does, so the two agree on which weeks
  -- have closed. One that closed while this call waited for the lock counts as
  -- open, with its bids held in full.
  available := public.available_budget(week.id);
  if total > available then
    raise exception 'You can bid up to $% on this week; these bids add up to $%.', available, trunc(total);
  end if;

  delete from public.bids b using public.films f
  where f.id = b.film_id and f.removed_at is null and b.week_id = week.id and b.player_id = me;
  insert into public.bids (week_id, film_id, player_id, amount)
  select week.id, (value->>'film_id')::uuid, me, (value->>'amount')::numeric::integer
  from jsonb_array_elements(place_bids.bids)
  where jsonb_typeof(value->'amount') = 'number';
end
$$;

revoke execute on function
  public.set_week_close(uuid, timestamptz),
  public.close_week(uuid),
  public.move_film(uuid, uuid)
  from public, anon, authenticated;
grant execute on function
  public.set_week_close(uuid, timestamptz),
  public.close_week(uuid),
  public.move_film(uuid, uuid)
  to authenticated;
