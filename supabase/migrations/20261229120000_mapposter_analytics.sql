-- MapPoster audience statistics.
--
-- The Supabase project is shared with other apps, so everything lives in its own schema, which
-- the API does not expose. The only ways in are the two public functions at the end:
--   mapposter_track  adds one event (called by the app's /api/events route)
--   mapposter_stats  returns the dashboard's figures, for accounts in public.admins only
-- It relies on public._require_admin(), which already exists in that project.
--
-- To undo: drop schema mapposter cascade; drop the two public functions;
--          select cron.unschedule('mapposter-purge');

create schema mapposter;
revoke all on schema mapposter from public;

create table mapposter.events (
  id            bigint generated always as identity primary key,
  at            timestamptz not null default now(),
  name          text not null check (name in
                  ('visit', 'search', 'place', 'design', 'export_start', 'export', 'export_failed', 'engaged')),
  -- Random, made for one page load and never stored in the browser.
  visit_id      uuid not null,
  -- Random, stored in the browser. Only present if the visitor agreed.
  visitor_id    uuid,
  country       text check (country ~ '^[A-Z]{2}$'),
  device        text check (device in ('desktop', 'mobile', 'tablet')),
  os            text check (length(os) <= 20),
  browser       text check (length(browser) <= 20),
  language      text check (language ~ '^[a-z]{2,3}$'),
  referrer      text check (length(referrer) <= 100),
  utm_source    text check (length(utm_source) <= 60),
  utm_medium    text check (length(utm_medium) <= 60),
  utm_campaign  text check (length(utm_campaign) <= 60),
  -- City or region, never an address or coordinates.
  place         text check (length(place) <= 80),
  place_country text check (place_country ~ '^[A-Z]{2}$'),
  theme         text check (length(theme) <= 40),
  layout        text check (length(layout) <= 40),
  size          text check (length(size) <= 40),
  format        text check (length(format) <= 10),
  found         boolean,
  seconds       integer check (seconds between 1 and 1800)
);
create index events_at on mapposter.events (at);
create index events_visitor on mapposter.events (visitor_id, at) where visitor_id is not null;
alter table mapposter.events enable row level security;

-- Counts events per day, so that nobody can fill the shared database through the public key.
create table mapposter.daily_usage (
  day date primary key,
  n   integer not null
);
alter table mapposter.daily_usage enable row level security;

create function mapposter.limits(out per_day integer, out total integer)
language sql immutable set search_path = '' as $$ select 20000, 400000 $$;
revoke all on function mapposter.limits() from public;

create function public.mapposter_track(p_event jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  used  integer;
begin
  insert into mapposter.daily_usage as u (day, n) values (today, 1)
    on conflict (day) do update set n = u.n + 1 where u.n < (select per_day from mapposter.limits())
    returning n into used;
  if used is null then return false; end if;
  if (select sum(n) from mapposter.daily_usage) > (select total from mapposter.limits()) then
    update mapposter.daily_usage set n = n - 1 where day = today;
    return false;
  end if;

  insert into mapposter.events
    (name, visit_id, visitor_id, country, device, os, browser, language, referrer, utm_source, utm_medium,
     utm_campaign, place, place_country, theme, layout, size, format, found, seconds)
  select e.name, e.visit_id, e.visitor_id, e.country, e.device, e.os, e.browser, e.language, e.referrer, e.utm_source,
     e.utm_medium, e.utm_campaign, e.place, e.place_country, e.theme, e.layout, e.size, e.format, e.found, e.seconds
  from jsonb_populate_record(null::mapposter.events, p_event) e;
  return true;
end $$;

create function mapposter.overview(p_from timestamptz, p_to timestamptz, p_tz text, p_country text, p_device text)
returns json language sql stable set search_path = '' as $$
  with e as materialized (
    select * from mapposter.events
    where at >= p_from and at < p_to
      and (p_country is null or country = p_country) and (p_device is null or device = p_device)
  ),
  -- A returning visitor was here on an earlier day, in this period or before it.
  people as (
    select v.visitor_id, min(h.at at time zone p_tz)::date < max(h.at at time zone p_tz)::date as came_back
    from (select distinct visitor_id from e where visitor_id is not null) v
    join mapposter.events h on h.visitor_id = v.visitor_id and h.at < p_to
    group by 1
  )
  select json_build_object(
    'visits',           (select count(*) from e where name = 'visit'),
    'consented_visits', (select count(*) from e where name = 'visit' and visitor_id is not null),
    'visitors',         (select count(*) from people),
    'returning',        (select count(*) from people where came_back),
    'searches',         (select count(*) from e where name = 'search'),
    'searches_found',   (select count(*) from e where name = 'search' and found),
    'places',           (select count(*) from e where name = 'place'),
    'export_starts',    (select count(*) from e where name = 'export_start'),
    'exports',          (select count(*) from e where name = 'export'),
    'export_failures',  (select count(*) from e where name = 'export_failed'),
    'seconds',          (select coalesce(sum(seconds), 0) from e),
    'visits_searched',  (select count(distinct visit_id) from e where name = 'place'),
    'visits_designed',  (select count(distinct visit_id) from e where name = 'design'),
    'visits_exported',  (select count(distinct visit_id) from e where name = 'export')
  )
$$;
revoke all on function mapposter.overview(timestamptz, timestamptz, text, text, text) from public;

-- p_from and p_to are whole days in p_tz, both included.
create function public.mapposter_stats(
  p_from date, p_to date, p_tz text default 'UTC', p_country text default null, p_device text default null
) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  tz     text := case when exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then p_tz else 'UTC' end;
  days   integer := p_to - p_from + 1;
  starts timestamptz := p_from::timestamp at time zone tz;
  ends   timestamptz := (p_to + 1)::timestamp at time zone tz;
  r      json;
begin
  perform public._require_admin();
  if days is null or days < 1 or days > 400 then
    raise exception 'choose 1 to 400 days' using errcode = '22023';
  end if;

  with e as materialized (
    select *, at at time zone tz as t from mapposter.events
    where at >= starts and at < ends
      and (p_country is null or country = p_country) and (p_device is null or device = p_device)
  ),
  -- Every breakdown as (section, label, n), so that they share one shape.
  parts as (
    select 'countries' as section, coalesce(country, '?') as label, count(*) as n from e where name = 'visit' group by 2
    union all select 'devices', coalesce(device, '?'), count(*) from e where name = 'visit' group by 2
    union all select 'systems', coalesce(os, '?'), count(*) from e where name = 'visit' group by 2
    union all select 'browsers', coalesce(browser, '?'), count(*) from e where name = 'visit' group by 2
    union all select 'languages', coalesce(language, '?'), count(*) from e where name = 'visit' group by 2
    union all select 'referrers', coalesce(referrer, ''), count(*) from e where name = 'visit' group by 2
    union all select 'campaigns', concat_ws(' / ', utm_source, utm_medium, utm_campaign), count(*) from e
      where name = 'visit' and coalesce(utm_source, utm_medium, utm_campaign) is not null group by 2
    union all select 'places', concat_ws(', ', place, place_country), count(*) from e
      where name = 'place' and place is not null group by 2
    union all select 'destinations', place_country, count(*) from e where name = 'place' and place_country is not null group by 2
    union all select 'poster_places', concat_ws(', ', place, place_country), count(*) from e
      where name = 'export' and place is not null group by 2
    union all select 'themes', theme, count(*) from e where name = 'export' and theme is not null group by 2
    union all select 'layouts', layout, count(*) from e where name = 'export' and layout is not null group by 2
    union all select 'sizes', size, count(*) from e where name = 'export' and size is not null group by 2
    union all select 'formats', format, count(*) from e where name = 'export' and format is not null group by 2
  ),
  ranked as (
    select *, row_number() over (partition by section order by n desc, label) as rank from parts
  )
  select json_build_object(
    'current',  mapposter.overview(starts, ends, tz, p_country, p_device),
    'previous', mapposter.overview((p_from - days)::timestamp at time zone tz, starts, tz, p_country, p_device),
    'first_day', (select min(at at time zone tz)::date from mapposter.events),
    'daily', (
      select json_agg(json_build_object('day', d::date, 'visits', coalesce(x.visits, 0), 'visitors', coalesce(x.visitors, 0),
        'searches', coalesce(x.searches, 0), 'exports', coalesce(x.exports, 0)) order by d)
      from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d
      left join (
        select t::date as day, count(*) filter (where name = 'visit') as visits, count(distinct visitor_id) as visitors,
          count(*) filter (where name = 'search') as searches, count(*) filter (where name = 'export') as exports
        from e group by 1
      ) x on x.day = d::date),
    'hours', (
      select coalesce(json_agg(x), '[]') from (
        select extract(isodow from t)::int as weekday, extract(hour from t)::int as hour, count(*) as visits
        from e where name = 'visit' group by 1, 2) x),
    'breakdowns', (
      select coalesce(json_object_agg(section, rows), '{}') from (
        select section, json_agg(json_build_object('label', label, 'n', n) order by rank) as rows
        from ranked where rank <= 100 group by section) s),
    -- Not filtered, so that every country stays in the filter's list.
    'all_countries', (
      select coalesce(json_agg(distinct country order by country), '[]') from mapposter.events
      where at >= starts and at < ends and country is not null),
    'usage', json_build_object(
      'today', (select coalesce(max(n), 0) from mapposter.daily_usage where day = (now() at time zone 'UTC')::date),
      'per_day', (select per_day from mapposter.limits()),
      'stored', (select coalesce(sum(n), 0) from mapposter.daily_usage),
      'total', (select total from mapposter.limits()))
  ) into r;
  return r;
end $$;

-- Supabase grants new public functions to every role, so take that back first.
revoke all on function public.mapposter_track(jsonb) from public, anon, authenticated;
revoke all on function public.mapposter_stats(date, date, text, text, text) from public, anon, authenticated;
grant execute on function public.mapposter_track(jsonb) to anon;
grant execute on function public.mapposter_stats(date, date, text, text, text) to authenticated;

select cron.schedule('mapposter-purge', '35 3 * * *', $$
  delete from mapposter.events where at < now() - interval '13 months';
  delete from mapposter.daily_usage where day < now() - interval '13 months';
$$);
