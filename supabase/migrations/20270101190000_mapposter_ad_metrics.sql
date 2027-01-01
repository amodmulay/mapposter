-- Figures for advertisers: regions, pin styles, and how sponsors' messages are seen and clicked.
-- Run after 20261229120000_mapposter_analytics.sql. The two tables move to the public schema, named
-- like those of the other apps in this project. Only this app's functions can reach them.
-- The mapposter schema stays for the private helpers limits() and overview().

alter table mapposter.events rename to mapposter_events;
alter index mapposter.events_pkey rename to mapposter_events_pkey;
alter index mapposter.events_at rename to mapposter_events_at;
alter index mapposter.events_visitor rename to mapposter_events_visitor;
alter sequence mapposter.events_id_seq rename to mapposter_events_id_seq;
alter table mapposter.mapposter_events set schema public;

alter table mapposter.daily_usage rename to mapposter_daily_usage;
alter index mapposter.daily_usage_pkey rename to mapposter_daily_usage_pkey;
alter table mapposter.mapposter_daily_usage set schema public;

-- Row level security stays on, with no policies.
revoke all on table public.mapposter_events, public.mapposter_daily_usage from public, anon, authenticated;
revoke all on sequence public.mapposter_events_id_seq from public, anon, authenticated;

alter table public.mapposter_events
  -- The part of the country, such as a federal state.
  add column region    text check (region ~ '^[A-Z0-9]{1,3}$'),
  add column pin       text check (length(pin) <= 10),
  add column placement text check (placement in ('intro', 'preview', 'editor', 'download')),
  add column sponsor   text check (length(sponsor) <= 60),
  drop constraint events_name_check,
  add constraint mapposter_events_name_check check (name in
    ('visit', 'search', 'place', 'design', 'export_start', 'export', 'export_failed', 'engaged', 'ad_view', 'ad_click'));

create or replace function public.mapposter_track(p_event jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'UTC')::date;
  used  integer;
begin
  insert into public.mapposter_daily_usage as u (day, n) values (today, 1)
    on conflict (day) do update set n = u.n + 1 where u.n < (select per_day from mapposter.limits())
    returning n into used;
  if used is null then return false; end if;
  if (select sum(n) from public.mapposter_daily_usage) > (select total from mapposter.limits()) then
    update public.mapposter_daily_usage set n = n - 1 where day = today;
    return false;
  end if;

  insert into public.mapposter_events
    (name, visit_id, visitor_id, country, device, os, browser, language, referrer, utm_source, utm_medium,
     utm_campaign, place, place_country, theme, layout, size, format, found, seconds, region, pin, placement, sponsor)
  select e.name, e.visit_id, e.visitor_id, e.country, e.device, e.os, e.browser, e.language, e.referrer, e.utm_source,
     e.utm_medium, e.utm_campaign, e.place, e.place_country, e.theme, e.layout, e.size, e.format, e.found, e.seconds,
     e.region, e.pin, e.placement, e.sponsor
  from jsonb_populate_record(null::public.mapposter_events, p_event) e;
  return true;
end $$;

create or replace function mapposter.overview(p_from timestamptz, p_to timestamptz, p_tz text, p_country text, p_device text)
returns json language sql stable set search_path = '' as $$
  with e as materialized (
    select * from public.mapposter_events
    where at >= p_from and at < p_to
      and (p_country is null or country = p_country) and (p_device is null or device = p_device)
  ),
  -- A returning visitor was here on an earlier day, in this period or before it.
  people as (
    select v.visitor_id, min(h.at at time zone p_tz)::date < max(h.at at time zone p_tz)::date as came_back
    from (select distinct visitor_id from e where visitor_id is not null) v
    join public.mapposter_events h on h.visitor_id = v.visitor_id and h.at < p_to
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
create or replace function public.mapposter_stats(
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
    select *, at at time zone tz as t from public.mapposter_events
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
    union all select 'pins', pin, count(*) from e where name = 'export' and pin is not null group by 2
    -- Regions with fewer than 5 visits are added up under an empty label, so that no small group shows.
    union all select 'regions', case when visits >= 5 then region_label else '' end, sum(visits)::bigint
      from (
        select country || '-' || region as region_label, count(*) as visits from e
        where name = 'visit' and country is not null and region is not null group by 1
      ) by_region
      group by 2
  ),
  ranked as (
    select *, row_number() over (partition by section order by n desc, label) as rank from parts
  )
  select json_build_object(
    'current',  mapposter.overview(starts, ends, tz, p_country, p_device),
    'previous', mapposter.overview((p_from - days)::timestamp at time zone tz, starts, tz, p_country, p_device),
    'first_day', (select min(at at time zone tz)::date from public.mapposter_events),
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
    'ads', (
      select coalesce(json_agg(x order by x.views desc, x.placement, x.sponsor), '[]') from (
        select placement, sponsor, count(*) filter (where name = 'ad_view') as views,
          count(*) filter (where name = 'ad_click') as clicks,
          count(distinct visit_id) filter (where name = 'ad_view') as visits
        from e where name in ('ad_view', 'ad_click') and placement is not null and sponsor is not null
        group by 1, 2) x),
    -- Not filtered, so that every country stays in the filter's list.
    'all_countries', (
      select coalesce(json_agg(distinct country order by country), '[]') from public.mapposter_events
      where at >= starts and at < ends and country is not null),
    'usage', json_build_object(
      'today', (select coalesce(max(n), 0) from public.mapposter_daily_usage where day = (now() at time zone 'UTC')::date),
      'per_day', (select per_day from mapposter.limits()),
      'stored', (select coalesce(sum(n), 0) from public.mapposter_daily_usage),
      'total', (select total from mapposter.limits()))
  ) into r;
  return r;
end $$;

revoke all on function public.mapposter_track(jsonb) from public, anon, authenticated;
revoke all on function public.mapposter_stats(date, date, text, text, text) from public, anon, authenticated;
grant execute on function public.mapposter_track(jsonb) to anon;
grant execute on function public.mapposter_stats(date, date, text, text, text) to authenticated;

-- The same job name replaces the earlier schedule.
select cron.schedule('mapposter-purge', '35 3 * * *', $$
  delete from public.mapposter_events where at < now() - interval '13 months';
  delete from public.mapposter_daily_usage where day < now() - interval '13 months';
$$);
