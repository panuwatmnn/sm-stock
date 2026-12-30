-- Local check of the rules, against a stand-in for Supabase's auth schema.
\set ON_ERROR_STOP 1
\set QUIET 1
create role anon; create role authenticated;
create schema auth; grant usage on schema auth to authenticated, anon;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true),'')::uuid $$;
\i supabase/schema.sql
insert into auth.users(id,email) values ('00000000-0000-0000-0000-00000000000a','a@x'),('00000000-0000-0000-0000-00000000000b','b@x'),('00000000-0000-0000-0000-00000000000c','c@x');
update profiles set active=true, role=case email when 'a@x' then 'admin' else 'staff' end where email in ('a@x','b@x');
insert into items(sku,opening,balance) values ('T1',100,100);
create function pg_temp.fails(q text, want text) returns text language plpgsql as $$
begin execute q; return 'FAIL no error: '||want; exception when others then
  return case when sqlerrm like '%'||want||'%' then 'ok   '||want else 'FAIL '||want||' got '||sqlerrm end; end $$;
set role authenticated; set app.uid='00000000-0000-0000-0000-00000000000c';
select case when count(*)=0 then 'ok   inactive user sees nothing' else 'FAIL inactive sees items' end from items;
select pg_temp.fails($$select post_move(gen_random_uuid(),'T1','IN',5)$$,'NOT_ALLOWED');
select case when count(*)=0 then 'ok   no names for inactive' else 'FAIL names leak' end from approvers();
set app.uid='00000000-0000-0000-0000-00000000000a';
select set_user('00000000-0000-0000-0000-00000000000b','b','manager',true);
select pg_temp.fails($$select set_user('00000000-0000-0000-0000-00000000000b','b','boss',true)$$,'profiles_role_check');
set app.uid='00000000-0000-0000-0000-00000000000b';
select case when string_agg(a,',')='a' then 'ok   approvers are the admins' else 'FAIL approvers' end from approvers() a;
select pg_temp.fails($$update items set balance=999$$,'permission denied');
select pg_temp.fails($$insert into moves(id,sku,dir,qty,balance_after) values (gen_random_uuid(),'T1','IN',1,1)$$,'permission denied');
select pg_temp.fails($$select set_user('00000000-0000-0000-0000-00000000000b','b','admin',true)$$,'NOT_ALLOWED');
select pg_temp.fails($$select post_move(gen_random_uuid(),'T1','OUT',101)$$,'NOT_ENOUGH');
select pg_temp.fails($$select post_move(gen_random_uuid(),'T1','OUT',-5)$$,'BAD_QTY');
select pg_temp.fails($$select post_move(gen_random_uuid(),'T1','OUT',1.5)$$,'BAD_QTY');
select 'out '||balance_after from post_move('11111111-1111-1111-1111-111111111111','T1','OUT',30);
select case approved_by when 'Boss' then 'ok   approver kept' else 'FAIL approver' end from post_move('22222222-2222-2222-2222-222222222222','T1','OUT',1,p_approved=>' Boss ');
select 'back '||balance_after from post_move(gen_random_uuid(),'T1',null,null,p_reverses=>'22222222-2222-2222-2222-222222222222');
select 'retry '||balance_after from post_move('11111111-1111-1111-1111-111111111111','T1','OUT',30);
select 'reverse '||dir||' '||balance_after from post_move(gen_random_uuid(),'T1',null,null,p_reverses=>'11111111-1111-1111-1111-111111111111');
select pg_temp.fails($$select post_move(gen_random_uuid(),'T1',null,null,p_reverses=>'11111111-1111-1111-1111-111111111111')$$,'ALREADY_REVERSED');
select link_barcode('885','T1'); select pg_temp.fails($$select link_barcode('885','T1')$$,'CODE_USED');
select case balance when 100 then 'ok   final 100' else 'FAIL '||balance end from items;
reset role; set role anon; select pg_temp.fails($$select * from items$$,'permission denied');
reset role;
\i private/seed_sm.sql
select 'seed items '||count(*)||' total '||sum(balance) from items where sku<>'T1';
select case when count(*)=0 then 'ok   balance = opening + moves' else 'FAIL mismatch '||count(*) end from (
 select i.sku from items i left join moves m using(sku) where i.sku<>'T1' group by i.sku having i.opening+coalesce(sum(case dir when 'IN' then qty else -qty end),0)<>i.balance) x;
