create extension if not exists citext with schema extensions;

-- Tables

create table public.players (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  email extensions.citext not null unique,
  display_name text not null,
  is_commissioner boolean not null default false,
  added_at timestamptz not null default now()
);

create unique index players_one_commissioner
  on public.players (is_commissioner) where is_commissioner;

create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  starts_on date not null check (extract(isodow from starts_on) = 5),
  week_count integer not null check (week_count > 0),
  bankroll integer not null default 100 check (bankroll > 0),
  min_bid integer not null default 1 check (min_bid > 0),
  tiers integer not null default 3 check (tiers > 0),
  open_dow integer not null default 1 check (open_dow between 1 and 7),
  open_time time not null default '12:00',
  close_dow integer not null default 4 check (close_dow between 1 and 7),
  close_time time not null default '12:00',
  reminder_hours integer not null default 24 check (reminder_hours > 0),
  previews_counted boolean not null,
  buy_in integer not null check (buy_in >= 0),
  best_prize integer not null check (best_prize >= 0),
  dessert_penalty integer not null check (dessert_penalty >= 0),
  ended_at timestamptz
);

create unique index seasons_one_open
  on public.seasons ((ended_at is null)) where ended_at is null;

create table public.season_payouts (
  season_id uuid not null references public.seasons (id),
  place integer not null check (place > 0),
  amount integer not null check (amount >= 0),
  primary key (season_id, place)
);

create table public.season_dues (
  season_id uuid not null references public.seasons (id),
  player_id uuid not null references public.players (id),
  paid boolean not null default false,
  primary key (season_id, player_id)
);

create index season_dues_player_id_idx on public.season_dues (player_id);

create table public.weeks (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons (id),
  number integer not null check (number > 0),
  weekend_of date not null,
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  unique (season_id, number),
  unique (season_id, id),
  check (opens_at < closes_at),
  constraint weeks_no_overlap
    exclude using gist (tstzrange(opens_at, closes_at) with &&)
);

create table public.films (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null,
  week_id uuid not null,
  tmdb_id integer not null,
  title text not null,
  poster_path text,
  release_date date,
  removed_at timestamptz,
  gross_m numeric(8, 2) check (gross_m >= 0),
  tomatometer integer check (tomatometer between 0 and 100),
  scored_at timestamptz,
  unique (week_id, id),
  foreign key (season_id, week_id) references public.weeks (season_id, id)
);

create index films_season_id_week_id_idx on public.films (season_id, week_id);
create unique index films_once_per_season
  on public.films (season_id, tmdb_id) where removed_at is null;

create table public.bids (
  id uuid primary key default gen_random_uuid(),
  week_id uuid not null,
  film_id uuid not null,
  player_id uuid not null references public.players (id),
  amount integer not null check (amount >= 0),
  placed_at timestamptz not null default now(),
  unique (film_id, player_id),
  foreign key (week_id, film_id) references public.films (week_id, id)
);

create index bids_week_id_film_id_idx on public.bids (week_id, film_id);
create index bids_player_id_idx on public.bids (player_id);

create table public.email_log (
  week_id uuid not null references public.weeks (id),
  kind text not null check (kind in ('opens', 'reminder')),
  player_id uuid not null references public.players (id),
  sent_at timestamptz not null default now(),
  primary key (week_id, kind, player_id)
);

create index email_log_player_id_idx on public.email_log (player_id);

-- Winners are derived: the top N distinct amounts, once the week has closed.

create view public.film_winners with (security_invoker = true) as
select season_id, week_id, film_id, player_id, amount
from (
  select
    f.season_id,
    f.week_id,
    b.film_id,
    b.player_id,
    b.amount,
    s.tiers,
    dense_rank() over (partition by b.film_id order by b.amount desc) as tier
  from public.bids b
  join public.films f on f.id = b.film_id
  join public.weeks w on w.id = f.week_id
  join public.seasons s on s.id = f.season_id
  where w.closes_at <= now()
    and f.removed_at is null
    and b.amount > 0
) ranked
where tier <= tiers;

-- Who is asking. SECURITY DEFINER so the players policies do not recurse.

create function public.current_player_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select id from public.players where user_id = (select auth.uid()) $$;

create function public.is_commissioner() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.players
    where user_id = (select auth.uid()) and is_commissioner
  )
$$;

revoke execute on function public.current_player_id(), public.is_commissioner()
  from public, anon;
grant execute on function public.current_player_id(), public.is_commissioner()
  to authenticated, service_role;

-- Grants

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant update (display_name, email) on public.players to authenticated;
grant insert, update on public.season_dues to authenticated;

-- Row level security

alter table public.players enable row level security;
alter table public.seasons enable row level security;
alter table public.season_payouts enable row level security;
alter table public.season_dues enable row level security;
alter table public.weeks enable row level security;
alter table public.films enable row level security;
alter table public.bids enable row level security;
alter table public.email_log enable row level security;

create policy "players read" on public.players for select to authenticated
  using ((select public.current_player_id()) is not null);
create policy "players read" on public.seasons for select to authenticated
  using ((select public.current_player_id()) is not null);
create policy "players read" on public.season_payouts for select to authenticated
  using ((select public.current_player_id()) is not null);
create policy "players read" on public.season_dues for select to authenticated
  using ((select public.current_player_id()) is not null);
create policy "players read" on public.weeks for select to authenticated
  using ((select public.current_player_id()) is not null);
create policy "players read" on public.films for select to authenticated
  using ((select public.current_player_id()) is not null);
create policy "players read" on public.email_log for select to authenticated
  using ((select public.current_player_id()) is not null);

-- No exception for the commissioner, who also bids.
create policy "own bids, everyone's after close" on public.bids for select to authenticated
  using (
    player_id = (select public.current_player_id())
    or (
      (select public.current_player_id()) is not null
      and exists (
        select 1 from public.weeks w
        where w.id = week_id and w.closes_at <= now()
      )
    )
  );

create policy "commissioner updates" on public.players for update to authenticated
  using ((select public.is_commissioner()))
  with check ((select public.is_commissioner()));
create policy "commissioner inserts" on public.season_dues for insert to authenticated
  with check ((select public.is_commissioner()));
create policy "commissioner updates" on public.season_dues for update to authenticated
  using ((select public.is_commissioner()))
  with check ((select public.is_commissioner()));
