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
create table public.counts (                         -- stock counts: what the system said and what was really there
  id uuid primary key, seq bigint generated always as identity, sku text not null references public.items,
  system numeric not null, counted numeric not null check (counted >= 0), count_date date not null, note text not null default '',
  created_by uuid references auth.users, by_name text not null default '', created_at timestamptz not null default now(),
  adjusted_by text not null default '', adjusted_at timestamptz
);
create index counts_sku_seq on public.counts (sku, seq desc);
create table public.moves (
  id uuid primary key, seq bigint generated always as identity,
  sku text not null references public.items, dir text not null check (dir in ('IN','OUT')),
  qty numeric not null, balance_after numeric not null, move_date date not null default current_date,
  doc_no text not null default '', lot text not null default '', car_no text not null default '',
  shift text not null default '', note text not null default '', approved_by text not null default '',
  lot_month text not null default '',             -- YYYY-MM the Lot was made: Lot numbers start again every month
  made_on date,                                   -- production date of the goods
  reason text not null default '',                -- why an entry was corrected
  corrects uuid unique references public.moves,   -- the wrong entry this one takes the place of
  reverses uuid unique references public.moves,   -- unique: an entry can be reversed only once
  count_id uuid unique references public.counts, -- an adjustment after a stock count: once for each count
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
    left(trim(coalesce(p_approved,'')), 80), p_made, auth.uid(), (select name from public.profiles where id = auth.uid()))
  returning * into mv;
  return mv;
end $$;
-- Correct an entry without deleting it: a reversal, then (unless it is only cancelled: p_new is null) the right entry, both or neither.
-- Everyone with access may correct any entry made in the app; who did it, when and why is always kept.
create function public.correct_move(p_id uuid, p_of uuid, p_reason text, p_new uuid default null, p_dir text default null, p_qty numeric default null, p_doc text default '',
  p_lot text default '', p_car text default '', p_shift text default '', p_note text default '', p_approved text default '', p_month text default '', p_again boolean default false, p_made date default null)
returns public.moves language plpgsql security definer set search_path = '' as $$
declare it public.items; org public.moves; mv public.moves; me public.profiles; mid numeric; bal numeric; d date := (now() at time zone 'Asia/Yangon')::date;
begin
  select * into me from public.profiles where id = auth.uid() and active;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  select * into org from public.moves where id = p_of;
  if not found or org.source <> 'app' or org.reverses is not null or org.count_id is not null then raise exception 'BAD_REVERSE'; end if;
  select * into it from public.items where sku = org.sku for update;
  if exists (select 1 from public.moves where id = p_id and reverses = p_of) then      -- a retry after a lost reply
    select * into mv from public.moves where id = coalesce(p_new, p_id); return mv;
  end if;
  if exists (select 1 from public.moves where reverses = p_of) then raise exception 'ALREADY_REVERSED'; end if;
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
      left(trim(coalesce(p_approved,'')), 80), p_made, left(trim(p_reason), 200), p_of, me.id, me.name)
    returning * into mv;
  end if;
  return mv;
end $$;

-- Stock count. The count and the balance at that moment are kept; stock changes only when someone adjusts it, by the difference found.
create function public.save_count(p_id uuid, p_sku text, p_counted numeric, p_note text default '') returns public.counts language plpgsql security definer set search_path = '' as $$
declare it public.items; c public.counts;
begin
  if not public.is_active() then raise exception 'NOT_ALLOWED'; end if;
  if p_counted is null or p_counted < 0 or p_counted <> trunc(p_counted) or p_counted > 100000000 then raise exception 'BAD_QTY'; end if;
  select * into it from public.items where sku = p_sku for update;
  if not found then raise exception 'NO_ITEM'; end if;
  select * into c from public.counts where id = p_id; if found then return c; end if;      -- a retry after a lost reply
  insert into public.counts (id, sku, system, counted, count_date, note, created_by, by_name)
  values (p_id, p_sku, it.balance, p_counted, (now() at time zone 'Asia/Yangon')::date, left(trim(coalesce(p_note,'')), 200), auth.uid(), (select name from public.profiles where id = auth.uid()))
  returning * into c;
  return c;
end $$;
create function public.adjust_count(p_id uuid) returns public.moves language plpgsql security definer set search_path = '' as $$
declare it public.items; c public.counts; mv public.moves; who text; diff numeric; bal numeric;
begin
  if not public.is_active() then raise exception 'NOT_ALLOWED'; end if;
  select * into it from public.items where sku = (select sku from public.counts where id = p_id) for update;
  if not found then raise exception 'NO_COUNT'; end if;
  select * into c from public.counts where id = p_id;
  select * into mv from public.moves where count_id = p_id; if found then return mv; end if;   -- only once
  if exists (select 1 from public.counts where sku = c.sku and seq > c.seq) then raise exception 'OLD_COUNT'; end if;
  diff := c.counted - c.system; bal := it.balance + diff;
  if diff = 0 then raise exception 'NO_DIFF'; end if;
  if bal < 0 then raise exception 'NOT_ENOUGH'; end if;
  select name into who from public.profiles where id = auth.uid();
  update public.items set balance = bal where sku = c.sku;
  update public.counts set adjusted_by = who, adjusted_at = now() where id = p_id;
  insert into public.moves (id, sku, dir, qty, balance_after, move_date, note, count_id, created_by, by_name)
  values (gen_random_uuid(), c.sku, case when diff > 0 then 'IN' else 'OUT' end, abs(diff), bal, (now() at time zone 'Asia/Yangon')::date, c.note, p_id, auth.uid(), who)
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
alter table public.counts enable row level security;
alter table public.barcodes enable row level security;
create policy read_own on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy read_items on public.items for select to authenticated using (public.is_active());
create policy read_moves on public.moves for select to authenticated using (public.is_active());
create policy read_counts on public.counts for select to authenticated using (public.is_active());
create policy read_codes on public.barcodes for select to authenticated using (public.is_active());
revoke all on public.profiles, public.items, public.moves, public.counts, public.barcodes from anon, authenticated;
grant select on public.profiles, public.items, public.moves, public.counts, public.barcodes to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_active(), public.approvers(), public.is_admin(), public.link_barcode(text,text),
  public.save_count(uuid,text,numeric,text), public.adjust_count(uuid),
  public.post_move(uuid,text,text,numeric,text,text,text,text,text,text,text,boolean,date),
  public.correct_move(uuid,uuid,text,uuid,text,numeric,text,text,text,text,text,text,text,boolean,date), public.set_user(uuid,text,text,boolean) to authenticated;
