-- A week's scores save together: one refused row leaves every film as it was.

drop function public.record_score(uuid, numeric, integer);

create function public.record_scores(week_id uuid, scores jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  season public.seasons;
  entry record;
  film public.films;
begin
  if not public.is_commissioner() then
    raise exception 'Only the commissioner can do this.';
  end if;

  select s.* into season
  from public.seasons s join public.weeks w on w.season_id = s.id
  where w.id = record_scores.week_id
  for no key update of s;
  if not found then
    raise exception 'That week does not exist.';
  end if;
  if season.ended_at is not null then
    raise exception 'This season has ended.';
  end if;
  if exists (
    select 1 from public.weeks w
    where w.id = record_scores.week_id and w.closes_at > clock_timestamp()
  ) then
    raise exception 'Bidding for this week hasn''t closed yet.';
  end if;

  -- The column's own type, so an unchanged number compares as unchanged.
  for entry in
    select * from jsonb_to_recordset(record_scores.scores)
      as r (film_id uuid, gross_m numeric(8, 2), tomatometer integer)
  loop
    select f.* into film from public.films f
    where f.id = entry.film_id and f.week_id = record_scores.week_id;
    if not found then
      raise exception 'That film isn''t on this week.';
    end if;
    if film.removed_at is not null then
      raise exception '% was removed, so it can''t be scored.', film.title;
    end if;
    -- A blank row never wipes a score saved since the page was loaded.
    if entry.gross_m is null and entry.tomatometer is null and film.gross_m is null then
      continue;
    end if;
    if entry.gross_m is null then
      raise exception 'Enter the opening weekend gross.';
    end if;

    update public.films f
    set gross_m = entry.gross_m,
        tomatometer = entry.tomatometer,
        scored_at = case when entry.tomatometer is not null then now() end
    where f.id = film.id
      and (f.gross_m, f.tomatometer)
        is distinct from (entry.gross_m, entry.tomatometer);
  end loop;
end
$$;

revoke execute on function public.record_scores(uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.record_scores(uuid, jsonb) to authenticated;
