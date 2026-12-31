-- Lets one Google Sheet READ the stock with its own key. The key cannot change anything, and only its fingerprint is kept here.
-- Run after 006. The result shows the key: copy it into the Google Sheet. Running this again makes a new key, and the old one stops working.
reset role;
begin;
create table if not exists public.sheet_key (one boolean primary key default true check (one), hash text not null, made_at timestamptz not null default now());
alter table public.sheet_key enable row level security;
revoke all on public.sheet_key from public, anon, authenticated;

create or replace function public.sheet_data(p_key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.sheet_key where hash = encode(sha256(convert_to(coalesce(p_key,''), 'UTF8')), 'hex')) then raise exception 'BAD_KEY'; end if;
  return (
    with recursive root as (                         -- a corrected entry counts on the day of the entry it replaced, as in the app
      select id, move_date as day from public.moves where corrects is null
      union all select m.id, r.day from public.moves m join root r on m.corrects = r.id
    ), live as (                                     -- without cancelled entries and their reversals
      select m.*, r.day from public.moves m join root r using (id)
      where m.reverses is null and not exists (select 1 from public.moves x where x.reverses = m.id)
    )
    select jsonb_build_object(
      'at', to_char(now() at time zone 'Asia/Yangon', 'YYYY-MM-DD HH24:MI'),
      'items', (select coalesce(jsonb_agg(jsonb_build_object('sku', i.sku, 'product', i.description, 'size', i.type_size, 'customer', i.customer, 'group', i.category,
          'opening', i.opening, 'in', coalesce(t.i, 0), 'out', coalesce(t.o, 0), 'adjust', coalesce(t.a, 0), 'balance', i.balance) order by i.sku), '[]')
        from public.items i left join (select sku, sum(qty) filter (where dir = 'IN' and count_id is null) i, sum(qty) filter (where dir = 'OUT' and count_id is null) o,
          sum(case dir when 'IN' then qty else -qty end) filter (where count_id is not null) a from live group by sku) t using (sku)),
      'moves', (select coalesce(jsonb_agg(jsonb_build_object('dir', dir, 'day', day, 'sku', sku, 'lot', lot, 'made', made_on, 'month', lot_month, 'qty', qty, 'doc', doc_no, 'car', car_no,
          'shift', shift, 'note', note, 'count', count_id is not null, 'fixed', corrects is not null, 'by', by_name, 'source', source) order by day desc, seq desc), '[]') from live),
      'fixes', (select coalesce(jsonb_agg(jsonb_build_object('at', to_char(r.created_at at time zone 'Asia/Yangon', 'YYYY-MM-DD HH24:MI'), 'reason', r.reason, 'by', r.by_name, 'sku', o.sku,
          'first_by', o.by_name, 'first_day', o.move_date,
          'was', jsonb_build_object('dir', o.dir, 'lot', o.lot, 'month', o.lot_month, 'qty', o.qty, 'made', o.made_on, 'doc', o.doc_no, 'car', o.car_no, 'shift', o.shift, 'note', o.note),
          'now', case when n.id is not null then jsonb_build_object('dir', n.dir, 'lot', n.lot, 'month', n.lot_month, 'qty', n.qty, 'made', n.made_on, 'doc', n.doc_no, 'car', n.car_no, 'shift', n.shift, 'note', n.note) end)
          order by r.seq desc), '[]')
        from public.moves r join public.moves o on o.id = r.reverses left join public.moves n on n.corrects = o.id)));
end $$;
revoke execute on function public.sheet_data(text) from public, authenticated;
grant execute on function public.sheet_data(text) to anon;
commit;
notify pgrst, 'reload schema';
with k as materialized (select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as key),
 s as (insert into public.sheet_key (one, hash) select true, encode(sha256(convert_to(key, 'UTF8')), 'hex') from k
       on conflict (one) do update set hash = excluded.hash, made_at = now() returning 1)
select key as copy_this_key from k, s;
