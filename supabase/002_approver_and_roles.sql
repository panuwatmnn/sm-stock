-- Adds the production date and "Approved by" to an issue, the Manager role, the pieces per Lot of an item, corrections with their history, and the check for a Lot keyed twice. For a database made before it; safe to run twice. A new database needs only schema.sql.
begin;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('staff','manager','admin'));
alter table public.items add column if not exists lot_size numeric not null default 0;   -- pieces per Lot
alter table public.moves add column if not exists approved_by text not null default '';
alter table public.moves add column if not exists lot_month text not null default '';          -- YYYY-MM the Lot was made
alter table public.moves add column if not exists made_on date;                                 -- production date of the goods issued
alter table public.moves add column if not exists reason text not null default '';             -- why an entry was corrected
alter table public.moves add column if not exists corrects uuid unique references public.moves; -- the wrong entry this one takes the place of
drop function if exists public.post_move(uuid,text,text,numeric,text,text,text,text,text,uuid);
drop function if exists public.post_move(uuid,text,text,numeric,text,text,text,text,text,uuid,text);
drop function if exists public.post_move(uuid,text,text,numeric,text,text,text,text,text,text,text,boolean);
drop function if exists public.post_move(uuid,text,text,numeric,text,text,text,text,text,text,text,boolean,date);
drop function if exists public.correct_move(uuid,uuid,text,uuid,text,numeric,text,text,text,text,text,text,text,boolean);
drop function if exists public.correct_move(uuid,uuid,text,uuid,text,numeric,text,text,text,text,text,text,text,boolean,date);
drop function if exists public.check_entry(text,text,numeric,text,text,boolean,uuid);
drop function if exists public.lot_in(text,text);
-- Lots start again every month, so a Lot is known by its number and its production month.
-- True when a list such as "1-5, 9" holds this Lot; 07 and 7 are the same Lot.
create function public.lot_in(p_list text, p_lot text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(bool_or(case
    when p ~ '^\d{1,9}-\d{1,9}$' and p_lot ~ '^\d{1,9}$' then p_lot::int between split_part(p,'-',1)::int and split_part(p,'-',2)::int
    when p ~ '^\d{1,9}$' and p_lot ~ '^\d{1,9}$' then p::int = p_lot::int
    else lower(p) = lower(p_lot) end), false)
  from regexp_split_to_table(trim(p_list), '[,\s]+') p where p <> '' $$;
create function public.check_entry(p_sku text, p_dir text, p_qty numeric, p_lot text, p_month text, p_again boolean, p_not uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_dir is null or p_dir not in ('IN','OUT') then raise exception 'BAD_DIR'; end if;
  if p_qty is null or p_qty <= 0 or p_qty <> trunc(p_qty) or p_qty > 100000000 then raise exception 'BAD_QTY'; end if;
  if p_month <> '' and p_month !~ '^20\d\d-(0[1-9]|1[0-2])$' then raise exception 'BAD_MONTH'; end if;
  if p_dir = 'IN' and p_lot <> '' and not coalesce(p_again, false) and exists (
    select 1 from public.moves m where m.sku = p_sku and m.dir = 'IN' and m.qty > 0 and m.reverses is null and m.id is distinct from p_not
      and coalesce(nullif(m.lot_month,''), to_char(m.move_date,'YYYY-MM')) = p_month and public.lot_in(m.lot, p_lot)
      and not exists (select 1 from public.moves r where r.reverses = m.id)) then raise exception 'DUP_LOT'; end if;
end $$;
-- The only way to change stock. Locks the item, so two phones cannot take the same pallet or receive the same Lot.
create function public.post_move(p_id uuid, p_sku text, p_dir text, p_qty numeric, p_doc text default '', p_lot text default '',
  p_car text default '', p_shift text default '', p_note text default '', p_approved text default '', p_month text default '', p_again boolean default false, p_made date default null)
returns public.moves language plpgsql security definer set search_path = '' as $$
declare it public.items; mv public.moves; bal numeric; d date := (now() at time zone 'Asia/Yangon')::date;
begin
  if not public.is_active() then raise exception 'NOT_ALLOWED'; end if;
  select * into it from public.items where sku = p_sku for update;
  if not found then raise exception 'NO_ITEM'; end if;
  select * into mv from public.moves where id = p_id;
  if found then return mv; end if;               -- a retry after a lost reply does not count twice
  p_lot := trim(coalesce(p_lot,'')); p_month := case when p_dir = 'IN' and p_lot <> '' then coalesce(nullif(p_month,''), to_char(d,'YYYY-MM')) else '' end;
  perform public.check_entry(p_sku, p_dir, p_qty, p_lot, p_month, p_again, null);
  if p_made > d then raise exception 'BAD_MADE'; end if;
  bal := it.balance + case p_dir when 'IN' then p_qty else -p_qty end;
  if p_dir = 'OUT' and bal < 0 then raise exception 'NOT_ENOUGH'; end if;
  update public.items set balance = bal where sku = p_sku;
  insert into public.moves (id, sku, dir, qty, balance_after, move_date, doc_no, lot, lot_month, car_no, shift, note, approved_by, made_on, created_by, by_name)
  values (p_id, p_sku, p_dir, p_qty, bal, d, coalesce(p_doc,''), p_lot, p_month, coalesce(p_car,''), coalesce(p_shift,''), coalesce(p_note,''),
    left(trim(coalesce(p_approved,'')), 80), case when p_dir = 'OUT' then p_made end, auth.uid(), (select name from public.profiles where id = auth.uid()))
  returning * into mv;
  return mv;
end $$;
-- Correct an entry without deleting it: a reversal, then (unless it is only cancelled: p_new is null) the right entry, both or neither.
-- A Storekeeper: own entries, on the same day. A Store Admin: any entry made in the app. A Manager: none.
create function public.correct_move(p_id uuid, p_of uuid, p_reason text, p_new uuid default null, p_dir text default null, p_qty numeric default null, p_doc text default '',
  p_lot text default '', p_car text default '', p_shift text default '', p_note text default '', p_approved text default '', p_month text default '', p_again boolean default false, p_made date default null)
returns public.moves language plpgsql security definer set search_path = '' as $$
declare it public.items; org public.moves; mv public.moves; me public.profiles; mid numeric; bal numeric; d date := (now() at time zone 'Asia/Yangon')::date;
begin
  select * into me from public.profiles where id = auth.uid() and active;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  select * into org from public.moves where id = p_of;
  if not found or org.source <> 'app' or org.reverses is not null then raise exception 'BAD_REVERSE'; end if;
  select * into it from public.items where sku = org.sku for update;
  if exists (select 1 from public.moves where id = p_id and reverses = p_of) then      -- a retry after a lost reply
    select * into mv from public.moves where id = coalesce(p_new, p_id); return mv;
  end if;
  if exists (select 1 from public.moves where reverses = p_of) then raise exception 'ALREADY_REVERSED'; end if;
  if me.role <> 'admin' and not (me.role = 'staff' and org.created_by = me.id and org.move_date = d) then raise exception 'NOT_YOURS'; end if;
  if trim(coalesce(p_reason,'')) = '' then raise exception 'NO_REASON'; end if;
  mid := it.balance - case org.dir when 'IN' then org.qty else -org.qty end; bal := mid;
  if p_new is not null then
    p_lot := trim(coalesce(p_lot,'')); p_month := case when p_dir = 'IN' and p_lot <> '' then coalesce(nullif(p_month,''), nullif(org.lot_month,''), to_char(d,'YYYY-MM')) else '' end;
    perform public.check_entry(org.sku, p_dir, p_qty, p_lot, p_month, p_again, p_of);
    if p_made > d then raise exception 'BAD_MADE'; end if;
    bal := mid + case p_dir when 'IN' then p_qty else -p_qty end;
  end if;
  if bal < 0 and bal < it.balance then raise exception 'NOT_ENOUGH'; end if;
  update public.items set balance = bal where sku = org.sku;
  insert into public.moves (id, sku, dir, qty, balance_after, move_date, doc_no, lot, lot_month, car_no, shift, made_on, reason, reverses, created_by, by_name)
  values (p_id, org.sku, case org.dir when 'IN' then 'OUT' else 'IN' end, org.qty, mid, d, org.doc_no, org.lot, org.lot_month, org.car_no, org.shift, org.made_on, left(trim(p_reason), 200), p_of, me.id, me.name)
  returning * into mv;
  if p_new is not null then
    insert into public.moves (id, sku, dir, qty, balance_after, move_date, doc_no, lot, lot_month, car_no, shift, note, approved_by, made_on, reason, corrects, created_by, by_name)
    values (p_new, org.sku, p_dir, p_qty, bal, d, coalesce(p_doc,''), p_lot, p_month, coalesce(p_car,''), coalesce(p_shift,''), coalesce(p_note,''),
      left(trim(coalesce(p_approved,'')), 80), case when p_dir = 'OUT' then p_made end, left(trim(p_reason), 200), p_of, me.id, me.name)
    returning * into mv;
  end if;
  return mv;
end $$;
-- Names to choose from under "Approved by": the active Store Admins. Everyone may read these names, not the accounts.
create or replace function public.approvers() returns setof text language sql stable security definer set search_path = '' as
$$ select name from public.profiles where active and role = 'admin' and name <> '' and public.is_active() order by name $$;
revoke execute on function public.approvers() from public, anon;
grant execute on function public.approvers() to authenticated;
revoke execute on function public.lot_in(text,text), public.check_entry(text,text,numeric,text,text,boolean,uuid), public.post_move(uuid,text,text,numeric,text,text,text,text,text,text,text,boolean,date),
  public.correct_move(uuid,uuid,text,uuid,text,numeric,text,text,text,text,text,text,text,boolean,date) from public, anon, authenticated;
grant execute on function public.post_move(uuid,text,text,numeric,text,text,text,text,text,text,text,boolean,date), public.correct_move(uuid,uuid,text,uuid,text,numeric,text,text,text,text,text,text,text,boolean,date) to authenticated;
commit;
notify pgrst, 'reload schema';
