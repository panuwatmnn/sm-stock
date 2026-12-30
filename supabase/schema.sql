-- SM stock: run once in the Supabase SQL Editor, before the seed file.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text, name text not null default '',
  role text not null default 'staff' check (role in ('staff','manager','admin')),  -- Storekeeper, Manager, Store Admin (only admin manages users)
  active boolean not null default false,          -- nobody sees stock until an admin turns this on
  created_at timestamptz not null default now()
);
create table public.items (
  sku text primary key, old_code text, type_size text, customer text, description text, category text,
  pack_size numeric not null default 0, lot_size numeric not null default 0,  -- pieces per pallet; pieces per Lot when a Lot is not a pallet
  uom text not null default 'PCS',
  opening numeric not null default 0, balance numeric not null default 0
);
create table public.moves (
  id uuid primary key, seq bigint generated always as identity,
  sku text not null references public.items, dir text not null check (dir in ('IN','OUT')),
  qty numeric not null, balance_after numeric not null, move_date date not null default current_date,
  doc_no text not null default '', lot text not null default '', car_no text not null default '',
  shift text not null default '', note text not null default '', approved_by text not null default '',
  reverses uuid unique references public.moves,   -- unique: an entry can be reversed only once
  source text not null default 'app' check (source in ('app','excel')),
  created_by uuid references auth.users, by_name text not null default '', created_at timestamptz not null default now(),
  check (qty > 0 or source = 'excel')
);
create index moves_sku_seq on public.moves (sku, seq desc);
create table public.barcodes (code text primary key, sku text not null references public.items, created_at timestamptz not null default now());

create function public.on_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, name) values (new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'user_name', split_part(new.email,'@',1), ''));
  return new;
end $$;
create trigger on_new_user after insert on auth.users for each row execute function public.on_new_user();

create function public.is_active() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and active) $$;
create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profiles where id = auth.uid() and active and role = 'admin') $$;

-- The only way to change stock. Locks the item, so two phones cannot take the same pallet.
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

create function public.link_barcode(p_code text, p_sku text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active() then raise exception 'NOT_ALLOWED'; end if;
  if coalesce(trim(p_code),'') = '' or length(p_code) > 300 then raise exception 'BAD_CODE'; end if;
  insert into public.barcodes (code, sku) values (p_code, p_sku);
exception when unique_violation then raise exception 'CODE_USED';
end $$;

-- Names to choose from under "Approved by": the active Store Admins. Everyone may read these names, not the accounts.
create or replace function public.approvers() returns setof text language sql stable security definer set search_path = '' as
$$ select name from public.profiles where active and role = 'admin' and name <> '' and public.is_active() order by name $$;

create function public.set_user(p_id uuid, p_name text, p_role text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  if p_id = auth.uid() and (p_role <> 'admin' or not p_active) then raise exception 'SELF'; end if;
  update public.profiles set name = p_name, role = p_role, active = p_active where id = p_id;
end $$;

alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.moves enable row level security;
alter table public.barcodes enable row level security;
create policy read_own on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy read_items on public.items for select to authenticated using (public.is_active());
create policy read_moves on public.moves for select to authenticated using (public.is_active());
create policy read_codes on public.barcodes for select to authenticated using (public.is_active());
revoke all on public.profiles, public.items, public.moves, public.barcodes from anon, authenticated;
grant select on public.profiles, public.items, public.moves, public.barcodes to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_active(), public.approvers(), public.is_admin(), public.link_barcode(text,text),
  public.post_move(uuid,text,text,numeric,text,text,text,text,text,uuid,text), public.set_user(uuid,text,text,boolean) to authenticated;
