create schema test;
grant usage on schema test to anon, authenticated;
create function test.fails(command text, code text) returns void language plpgsql as $$
begin
  execute command;
  raise exception 'should have failed: %', command;
exception when others then
  if sqlstate <> code then raise exception '% gave % (%)', command, sqlstate, sqlerrm; end if;
end $$;

insert into public.admins values ('00000000-0000-0000-0000-00000000000a');

-- The public key can add events, and nothing else.
set role anon;
select public.mapposter_track('{"name":"visit","visit_id":"00000000-0000-0000-0000-000000000001","visitor_id":"00000000-0000-0000-0000-0000000000f1","country":"DE","device":"mobile","referrer":"example.com","at":"2001-01-01","id":5}');
select public.mapposter_track('{"name":"place","visit_id":"00000000-0000-0000-0000-000000000001","country":"DE","device":"mobile","place":"Rome","place_country":"IT"}');
select public.mapposter_track('{"name":"export","visit_id":"00000000-0000-0000-0000-000000000001","country":"DE","device":"mobile","theme":"coral","size":"a4","format":"png","place":"Rome","place_country":"IT"}');
select public.mapposter_track('{"name":"engaged","visit_id":"00000000-0000-0000-0000-000000000001","country":"DE","device":"mobile","seconds":90}');
select public.mapposter_track('{"name":"visit","visit_id":"00000000-0000-0000-0000-000000000002","country":"FR","device":"desktop"}');
select test.fails($$select public.mapposter_track('{"name":"other","visit_id":"00000000-0000-0000-0000-000000000001"}')$$, '23514');
select test.fails($$select public.mapposter_track('{"name":"visit"}')$$, '23502');
select test.fails('select * from public.mapposter_events', '42501');
select test.fails('select * from public.mapposter_daily_usage', '42501');
select test.fails($$select public.mapposter_stats(current_date, current_date)$$, '42501');

-- Signed-in accounts that are not admins see nothing.
set role authenticated;
set test.uid = '00000000-0000-0000-0000-00000000000b';
select test.fails($$select public.mapposter_stats(current_date, current_date)$$, '42501');
select test.fails('select * from public.mapposter_events', '42501');
select test.fails('select * from public.mapposter_daily_usage', '42501');
reset role;

-- One visitor came back: the same browser, ten days ago.
insert into public.mapposter_events (name, at, visit_id, visitor_id, country, device)
  values ('visit', now() - interval '10 days', gen_random_uuid(), '00000000-0000-0000-0000-0000000000f1', 'DE', 'mobile');

set role authenticated;
set test.uid = '00000000-0000-0000-0000-00000000000a';
do $$
declare
  today date := (now() at time zone 'UTC')::date;
  s json := public.mapposter_stats(today - 6, today);
  de json := public.mapposter_stats(today - 6, today, 'Europe/Berlin', 'DE', 'mobile');
begin
  assert (s->'current'->>'visits')::int = 2, 'visits';
  assert (s->'current'->>'visitors')::int = 1, 'visitors';
  assert (s->'current'->>'returning')::int = 1, 'returning';
  assert (s->'current'->>'exports')::int = 1, 'exports';
  assert (s->'current'->>'seconds')::int = 90, 'seconds';
  assert (s->'previous'->>'visits')::int = 1, 'previous period';
  assert json_array_length(s->'daily') = 7, 'one row per day';
  assert (s->'daily'->6->>'visits')::int = 2, 'client cannot choose the time';
  assert s->'breakdowns'->'places'->0->>'label' = 'Rome, IT', 'places';
  assert (de->'current'->>'visits')::int = 1, 'filters';
  assert json_array_length(de->'all_countries') = 2, 'country list ignores the filter';
  assert (s->'usage'->>'stored')::int = 5, 'failed events are not counted';
end $$;
select test.fails($$select public.mapposter_stats(current_date, current_date - 1)$$, '22023');
reset role;

-- Regions, pins and sponsor results.
set role anon;
select public.mapposter_track(json_build_object('name', 'visit', 'visit_id', gen_random_uuid(), 'country', 'DE', 'region', 'BY')::jsonb)
  from generate_series(1, 5);
select public.mapposter_track(json_build_object('name', 'visit', 'visit_id', gen_random_uuid(), 'country', 'DE', 'region', 'BE')::jsonb)
  from generate_series(1, 2);
select public.mapposter_track('{"name":"export","visit_id":"00000000-0000-0000-0000-000000000002","pin":"heart"}');
select public.mapposter_track('{"name":"ad_view","visit_id":"00000000-0000-0000-0000-000000000001","placement":"editor","sponsor":"Frame Shop"}');
select public.mapposter_track('{"name":"ad_view","visit_id":"00000000-0000-0000-0000-000000000001","placement":"editor","sponsor":"Frame Shop"}');
select public.mapposter_track('{"name":"ad_view","visit_id":"00000000-0000-0000-0000-000000000002","placement":"editor","sponsor":"Frame Shop"}');
select public.mapposter_track('{"name":"ad_click","visit_id":"00000000-0000-0000-0000-000000000001","placement":"editor","sponsor":"Frame Shop"}');
select test.fails($$select public.mapposter_track('{"name":"ad_view","visit_id":"00000000-0000-0000-0000-000000000001","placement":"x"}')$$, '23514');
select test.fails($$select public.mapposter_track('{"name":"visit","visit_id":"00000000-0000-0000-0000-000000000001","region":"Bavaria"}')$$, '23514');

set role authenticated;
do $$
declare
  today date := (now() at time zone 'UTC')::date;
  s json := public.mapposter_stats(today - 6, today);
begin
  assert (s->'breakdowns'->'regions')::jsonb = '[{"label":"DE-BY","n":5},{"label":"","n":2}]', 'small regions are hidden';
  assert s->'breakdowns'->'pins'->0->>'label' = 'heart', 'pins';
  assert (s->'ads')::jsonb = '[{"placement":"editor","sponsor":"Frame Shop","views":3,"clicks":1,"visits":2}]', 'sponsor results';
end $$;
reset role;

-- The limits hold.
update public.mapposter_daily_usage set n = 20000;
do $$ begin
  assert not public.mapposter_track('{"name":"visit","visit_id":"00000000-0000-0000-0000-000000000003"}'), 'daily limit';
  update public.mapposter_daily_usage set n = 10;
  insert into public.mapposter_daily_usage values ('2020-01-01', 400000);
  assert not public.mapposter_track('{"name":"visit","visit_id":"00000000-0000-0000-0000-000000000003"}'), 'total limit';
  assert (select n from public.mapposter_daily_usage where n < 1000) = 10, 'refused events are not counted';
end $$;
