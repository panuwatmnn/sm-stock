-- Run after test.sql in the same local database (PGDATABASE set). Prints ok or FAIL lines.
\i supabase/007_google_sheet.sql
\set copy_this_key `psql -tA -f supabase/007_google_sheet.sql 2>/dev/null | grep -E '^[0-9a-f]{64}$'`
create function pg_temp.t(n text, b boolean) returns text language sql as $$ select case when b then 'ok   ' else 'FAIL ' end || n $$;
create function pg_temp.fails(q text, m text) returns text language plpgsql as $$ begin execute q; return 'FAIL no error: '||q; exception when others then return case when sqlerrm like '%'||m||'%' then 'ok   refused '||m else 'FAIL '||sqlerrm end; end $$;
select pg_temp.t('one key, only its fingerprint', count(*)=1 and bool_and(hash<>:'copy_this_key')) from public.sheet_key;
set role anon;
select pg_temp.fails($$select public.sheet_data('')$$,'BAD_KEY'); select pg_temp.fails($$select public.sheet_data(null)$$,'BAD_KEY'); select pg_temp.fails($$select public.sheet_data('abc')$$,'BAD_KEY');
select pg_temp.fails($$select * from public.sheet_key$$,'permission denied'); select pg_temp.fails($$select * from public.moves$$,'permission denied');
\o sheet.json
select public.sheet_data(:'copy_this_key');
\o
create temp table d as select public.sheet_data(:'copy_this_key') j;
reset role;
select pg_temp.t('every balance adds up', bool_and((i->>'opening')::numeric+(i->>'in')::numeric-(i->>'out')::numeric+(i->>'adjust')::numeric=(i->>'balance')::numeric) and count(*)>=181) from d, jsonb_array_elements(j->'items') i where i->>'sku' not in ('T1');
select pg_temp.t('every correction is there', jsonb_array_length(j->'fixes')=(select count(*) from public.moves where reverses is not null) and jsonb_array_length(j->'fixes')>0) from d;
select pg_temp.t('no cancelled entries among the moves', jsonb_array_length(j->'moves')=(select count(*) from public.moves m where reverses is null and not exists (select 1 from public.moves r where r.reverses=m.id))) from d;
set role authenticated; select pg_temp.fails($$select * from public.sheet_key$$,'permission denied'); reset role;
