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
insert into items(sku,opening,balance) values ('T1',100,100),('T2',0,0);
create function pg_temp.fails(q text, want text) returns text language plpgsql as $$
begin execute q; return 'FAIL no error: '||want; exception when others then
  return case when sqlerrm like '%'||want||'%' then 'ok   '||want else 'FAIL '||want||' got '||sqlerrm end; end $$;
set role authenticated; set app.uid='00000000-0000-0000-0000-00000000000c';
select case when count(*)=0 then 'ok   inactive user sees nothing' else 'FAIL inactive sees items' end from items where sku='T1';
select pg_temp.fails($$select post_move(gen_random_uuid(),'T1','IN',5)$$,'NOT_ALLOWED');
select case when count(*)=0 then 'ok   no names for inactive' else 'FAIL names leak' end from approvers();
set app.uid='00000000-0000-0000-0000-00000000000a';
select set_user('00000000-0000-0000-0000-00000000000b','b','manager',true);
select pg_temp.fails($$select set_user('00000000-0000-0000-0000-00000000000b','b','boss',true)$$,'profiles_role_check');
select set_user('00000000-0000-0000-0000-00000000000b','b','staff',true);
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
select 'back '||balance_after from correct_move(gen_random_uuid(),'22222222-2222-2222-2222-222222222222','test');
select 'retry '||balance_after from post_move('11111111-1111-1111-1111-111111111111','T1','OUT',30);
select pg_temp.fails($$select correct_move(gen_random_uuid(),'11111111-1111-1111-1111-111111111111',' ')$$,'NO_REASON');
select 'reverse '||dir||' '||balance_after from correct_move(gen_random_uuid(),'11111111-1111-1111-1111-111111111111','test');
select pg_temp.fails($$select correct_move(gen_random_uuid(),'11111111-1111-1111-1111-111111111111','test')$$,'ALREADY_REVERSED');
select link_barcode('885','T1'); select pg_temp.fails($$select link_barcode('885','T1')$$,'CODE_USED');
select case balance when 100 then 'ok   final 100' else 'FAIL '||balance end from items where sku='T1';
-- Lots and corrections, on an item of their own. b is a Storekeeper from here on.
create function pg_temp.t(name text, good boolean) returns text language sql as $$ select case when good then 'ok   ' else 'FAIL ' end||name $$;
create function pg_temp.u(n int) returns uuid language sql as $$ select ('aaaaaaaa-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid $$;
set app.uid='00000000-0000-0000-0000-00000000000a'; select set_user('00000000-0000-0000-0000-00000000000b','b','staff',true); select set_user('00000000-0000-0000-0000-00000000000c','c','staff',true);
set app.uid='00000000-0000-0000-0000-00000000000b';
select pg_temp.t('month set for a Lot', lot_month=to_char(now() at time zone 'Asia/Yangon','YYYY-MM')) from post_move(pg_temp.u(1),'T2','IN',300,p_lot=>'7');
select pg_temp.fails($$select post_move(gen_random_uuid(),'T2','IN',300,p_lot=>'07')$$,'DUP_LOT');
select pg_temp.t('same number, another month', balance_after=600) from post_move(pg_temp.u(2),'T2','IN',300,p_lot=>'7',p_month=>'2020-01');
select pg_temp.fails($$select post_move(gen_random_uuid(),'T2','IN',300,p_lot=>'7',p_month=>'2020-01')$$,'DUP_LOT');
select pg_temp.fails($$select post_move(gen_random_uuid(),'T2','IN',300,p_lot=>'8',p_month=>'2020-13')$$,'BAD_MONTH');
select pg_temp.t('allowed when said so', balance_after=650) from post_move(pg_temp.u(3),'T2','IN',50,p_lot=>'7',p_again=>true);
select pg_temp.t('issue is not a Lot', balance_after=150 and lot_month='') from post_move(pg_temp.u(4),'T2','OUT',500,p_lot=>'7');
select pg_temp.t('correct 300 to 250 though most is issued', balance_after=100 and corrects=pg_temp.u(1) and lot='7') from correct_move(pg_temp.u(11),pg_temp.u(1),'Wrong quantity',pg_temp.u(12),'IN',250,p_lot=>'7',p_again=>true);
select pg_temp.t('retry counts once', balance_after=100 and id=pg_temp.u(12)) from correct_move(pg_temp.u(11),pg_temp.u(1),'Wrong quantity',pg_temp.u(12),'IN',250,p_lot=>'7',p_again=>true);
select pg_temp.t('old entry kept, reason and name kept', count(*)=1) from moves o join moves r on r.reverses=o.id join moves n on n.corrects=o.id where o.id=pg_temp.u(1) and o.qty=300 and r.reason='Wrong quantity' and r.by_name='b' and r.dir='OUT' and n.qty=250;
select pg_temp.fails($$select correct_move(gen_random_uuid(),pg_temp.u(12),'x',gen_random_uuid(),'IN',10)$$,'NOT_ENOUGH');
select pg_temp.fails($$select correct_move(gen_random_uuid(),pg_temp.u(11),'x')$$,'BAD_REVERSE');
select pg_temp.fails($$select correct_move(gen_random_uuid(),pg_temp.u(2),'x',gen_random_uuid(),'IN',300,p_lot=>'7',p_month=>to_char(now() at time zone 'Asia/Yangon','YYYY-MM'))$$,'DUP_LOT');
select pg_temp.t('a corrected entry can be corrected again', balance_after=130) from correct_move(gen_random_uuid(),pg_temp.u(12),'x',gen_random_uuid(),'IN',280,p_lot=>'9');
select pg_temp.t('issue corrected', balance_after=30 and doc_no='G2') from correct_move(gen_random_uuid(),pg_temp.u(4),'x',gen_random_uuid(),'OUT',600,p_doc=>'G2');
select pg_temp.t('production date saved', made_on='2020-01-05') from post_move(pg_temp.u(21),'T2','OUT',1,p_made=>'2020-01-05');
select pg_temp.fails($$select post_move(gen_random_uuid(),'T2','OUT',1,p_made=>current_date+2)$$,'BAD_MADE');
select pg_temp.t('production date corrected', made_on='2020-01-06') from correct_move(pg_temp.u(22),pg_temp.u(21),'x',pg_temp.u(23),'OUT',1,p_made=>'2020-01-06');
select pg_temp.fails($$select correct_move(gen_random_uuid(),pg_temp.u(23),'x',gen_random_uuid(),'OUT',1,p_made=>current_date+2)$$,'BAD_MADE');
select pg_temp.t('reversal keeps the date', made_on='2020-01-05') from moves where id=pg_temp.u(22);
select pg_temp.t('cancelled, stock back', balance_after=30) from correct_move(gen_random_uuid(),pg_temp.u(23),'x');
select pg_temp.t('kept for a receive too', made_on='2020-01-05') from post_move(pg_temp.u(24),'T2','IN',1,p_lot=>'77',p_made=>'2020-01-05');
select pg_temp.t('put back', balance_after=30) from correct_move(gen_random_uuid(),pg_temp.u(24),'x');
set app.uid='00000000-0000-0000-0000-00000000000c';
select pg_temp.t('another person may correct, by name', by_name='c' and balance_after=31) from correct_move(pg_temp.u(31),pg_temp.u(2),'x',pg_temp.u(32),'IN',301,p_lot=>'1');
select pg_temp.t('who entered it is kept', by_name='b') from moves where id=pg_temp.u(2);
select pg_temp.fails($$select lot_in('1','1')$$,'permission denied'); select pg_temp.fails($$select check_entry('T2','IN',1,'','',false,null)$$,'permission denied');
reset role; update moves set move_date=move_date-1 where id=pg_temp.u(32); set role authenticated; set app.uid='00000000-0000-0000-0000-00000000000b';
select pg_temp.t('an older entry too', balance_after=30) from correct_move(gen_random_uuid(),pg_temp.u(32),'x',pg_temp.u(33),'IN',300,p_lot=>'1');
set app.uid='00000000-0000-0000-0000-00000000000a'; select set_user('00000000-0000-0000-0000-00000000000b','b','manager',true); set app.uid='00000000-0000-0000-0000-00000000000b';
select pg_temp.t('a Manager too', balance_after=40) from correct_move(gen_random_uuid(),pg_temp.u(3),'x',gen_random_uuid(),'IN',60,p_lot=>'5');
set app.uid='00000000-0000-0000-0000-00000000000a';
select pg_temp.t('Store Admin corrects any day', balance_after=50) from correct_move(gen_random_uuid(),pg_temp.u(33),'x',gen_random_uuid(),'IN',310,p_lot=>'1');
select set_user('00000000-0000-0000-0000-00000000000c','c','staff',false); set app.uid='00000000-0000-0000-0000-00000000000c';
select pg_temp.fails($$select correct_move(gen_random_uuid(),pg_temp.u(24),'x')$$,'NOT_ALLOWED'); set app.uid='00000000-0000-0000-0000-00000000000a';
-- stock count
select pg_temp.t('count kept, stock unchanged', system=50 and counted=45 and by_name<>'' and (select balance from items where sku='T2')=50) from save_count(pg_temp.u(41),'T2',45,'c');
select pg_temp.t('count retry', count(*)=1) from (select save_count(pg_temp.u(41),'T2',45)) x, counts where sku='T2';
select pg_temp.fails($$select save_count(gen_random_uuid(),'T2',-1)$$,'BAD_QTY'); select pg_temp.fails($$select save_count(gen_random_uuid(),'T2',1.5)$$,'BAD_QTY'); select pg_temp.fails($$select save_count(gen_random_uuid(),'NO',1)$$,'NO_ITEM');
select pg_temp.t('goods move after the count', balance_after=60) from post_move(pg_temp.u(42),'T2','IN',10,p_lot=>'88');
select pg_temp.t('adjusted by the difference', balance_after=55 and dir='OUT' and qty=5 and count_id=pg_temp.u(41)) from adjust_count(pg_temp.u(41));
select pg_temp.t('adjusted once', balance_after=55 and (select balance from items where sku='T2')=55) from adjust_count(pg_temp.u(41));
select pg_temp.t('who adjusted is kept', adjusted_by<>'' and adjusted_at is not null) from counts where id=pg_temp.u(41);
select pg_temp.fails($$select correct_move((gen_random_uuid()),(select id from moves where count_id=pg_temp.u(41)),'x')$$,'BAD_REVERSE');
select pg_temp.t('second count', system=55) from save_count(pg_temp.u(43),'T2',50); select pg_temp.t('third count', system=55) from save_count(pg_temp.u(44),'T2',57);
select pg_temp.fails($$select adjust_count(pg_temp.u(43))$$,'OLD_COUNT');
select pg_temp.t('more than the system', balance_after=57 and dir='IN') from adjust_count(pg_temp.u(44));
select pg_temp.t('same', system=57) from save_count(pg_temp.u(45),'T2',57); select pg_temp.fails($$select adjust_count(pg_temp.u(45))$$,'NO_DIFF'); select pg_temp.fails($$select adjust_count(gen_random_uuid())$$,'NO_COUNT');
select pg_temp.fails($$insert into counts(id,sku,system,counted,count_date) values(gen_random_uuid(),'T2',1,1,current_date)$$,'permission denied');
set app.uid='00000000-0000-0000-0000-00000000000c'; select pg_temp.fails($$select save_count(gen_random_uuid(),'T2',1)$$,'NOT_ALLOWED'); select pg_temp.fails($$select adjust_count(pg_temp.u(45))$$,'NOT_ALLOWED'); select pg_temp.t('hidden without access', count(*)=0) from counts; set app.uid='00000000-0000-0000-0000-00000000000a';
reset role; select pg_temp.t('T2 adds up', balance=(select sum(case dir when 'IN' then qty else -qty end) from moves where sku='T2')) from items where sku='T2';
select pg_temp.t('Lot lists', lot_in('1-5, 9','03') and lot_in('01,39,40,37','40') and not lot_in('1-5, 9','6') and lot_in('A1','a1') and not lot_in('','1'));
reset role; set role anon; select pg_temp.fails($$select * from items$$,'permission denied');
reset role;
\i private/seed_sm.sql
select 'seed items '||count(*)||' total '||sum(balance) from items where sku not in ('T1','T2');
select case when count(*)=0 then 'ok   balance = opening + moves' else 'FAIL mismatch '||count(*) end from (
 select i.sku from items i left join moves m using(sku) where i.sku not in ('T1','T2') group by i.sku having i.opening+coalesce(sum(case dir when 'IN' then qty else -qty end),0)<>i.balance) x;
