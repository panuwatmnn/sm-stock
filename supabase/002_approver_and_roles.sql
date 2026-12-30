-- Adds "Approved by" to an issue, the Manager role, and the pieces per Lot of an item. For a database made before it; safe to run twice. A new database needs only schema.sql.
begin;
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('staff','manager','admin'));
alter table public.items add column if not exists lot_size numeric not null default 0;   -- pieces per Lot
alter table public.moves add column if not exists approved_by text not null default '';
drop function if exists public.post_move(uuid,text,text,numeric,text,text,text,text,text,uuid);
drop function if exists public.post_move(uuid,text,text,numeric,text,text,text,text,text,uuid,text);
create function public.post_move(p_id uuid, p_sku text, p_dir text, p_qty numeric, p_doc text default '', p_lot text default '',
  p_car text default '', p_shift text default '', p_note text default '', p_reverses uuid default null, p_approved text default '')
returns public.moves language plpgsql security definer set search_path = '' as $$
declare it public.items; mv public.moves; org public.moves; bal numeric;
begin
  if not public.is_active() then raise exception 'NOT_ALLOWED'; end if;
  select * into it from public.items where sku = p_sku for update;
  if not found then raise exception 'NO_ITEM'; end if;
  select * into mv from public.moves where id = p_id;
  if found then return mv; end if;               -- a retry after a lost reply does not count twice
  if p_reverses is not null then
    select * into org from public.moves where id = p_reverses;
    if not found or org.source <> 'app' or org.reverses is not null or org.sku <> p_sku then raise exception 'BAD_REVERSE'; end if;
    if exists (select 1 from public.moves where reverses = p_reverses) then raise exception 'ALREADY_REVERSED'; end if;
    p_dir := case org.dir when 'IN' then 'OUT' else 'IN' end; p_qty := org.qty;
  end if;
  if p_dir is null or p_dir not in ('IN','OUT') then raise exception 'BAD_DIR'; end if;
  if p_qty is null or p_qty <= 0 or p_qty <> trunc(p_qty) or p_qty > 100000000 then raise exception 'BAD_QTY'; end if;
  bal := it.balance + case p_dir when 'IN' then p_qty else -p_qty end;
  if p_dir = 'OUT' and bal < 0 then raise exception 'NOT_ENOUGH'; end if;
  update public.items set balance = bal where sku = p_sku;
  insert into public.moves (id, sku, dir, qty, balance_after, move_date, doc_no, lot, car_no, shift, note, approved_by, reverses, created_by, by_name)
  values (p_id, p_sku, p_dir, p_qty, bal, (now() at time zone 'Asia/Yangon')::date, coalesce(p_doc,''), coalesce(p_lot,''),
    coalesce(p_car,''), coalesce(p_shift,''), coalesce(p_note,''), left(trim(coalesce(p_approved,'')), 80), p_reverses, auth.uid(),
    (select name from public.profiles where id = auth.uid()))
  returning * into mv;
  return mv;
end $$;
-- Names to choose from under "Approved by": the active Store Admins. Everyone may read these names, not the accounts.
create or replace function public.approvers() returns setof text language sql stable security definer set search_path = '' as
$$ select name from public.profiles where active and role = 'admin' and name <> '' and public.is_active() order by name $$;
revoke execute on function public.approvers() from public, anon;
grant execute on function public.approvers() to authenticated;
revoke execute on function public.post_move(uuid,text,text,numeric,text,text,text,text,text,uuid,text) from public, anon;
grant execute on function public.post_move(uuid,text,text,numeric,text,text,text,text,text,uuid,text) to authenticated;
commit;
