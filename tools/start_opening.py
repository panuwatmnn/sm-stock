"""Starts the app from a closed month of the workbook: its closing balance becomes the opening balance.
Usage: python3 -I start_opening.py CLOSED/sm_data.json FIRST_DAY(yyyy-mm-01) OUT.sql   (the json from extract_sm.py)
Old entries are copied to the schema "backup" first. A second run stops at that copy and changes nothing."""
import json, re, sys
d, day = json.load(open(sys.argv[1])), sys.argv[2]
assert re.fullmatch(r"20\d\d-(0[1-9]|1[0-2])-01", day)
assert all(m["move_date"] < day for m in d["moves"]) and all(i["balance"] >= 0 for i in d["items"])
q = lambda v: str(v) if isinstance(v, (int, float)) else "'" + v.replace("'", "''") + "'"
F, tag = ["sku", "old_code", "type_size", "customer", "description", "category", "pack_size", "uom"], "before_" + day[:7].replace("-", "_")
rows = ",\n".join("(" + ",".join(q(i[f]) for f in F) + f",{i['balance']})" for i in d["items"])
total = sum(i["balance"] for i in d["items"])
open(sys.argv[3], "w").write(f"""-- Start the app at {day}: the closing balance in Excel becomes the opening balance ({total:,} pcs.).
-- Everything entered before is copied to backup.*_{tag} and then taken out of the app. Run once.
reset role;
begin;
lock table public.moves, public.counts, public.items in exclusive mode;
do $do$ begin
  if to_regclass('backup.moves_{tag}') is not null then raise exception 'ALREADY DONE: the opening balance for {day} is set. Nothing was changed.'; end if;
  if exists (select 1 from public.moves where move_date >= '{day}') or exists (select 1 from public.counts where count_date >= '{day}') then
    raise exception 'STOP: something is already entered in the app from {day} on. Nothing was changed.'; end if;
end $do$;
create schema if not exists backup;
revoke all on schema backup from public, anon, authenticated;
create table backup.items_{tag} as table public.items;
create table backup.counts_{tag} as table public.counts;
create table backup.moves_{tag} as table public.moves;
delete from public.moves;
delete from public.counts;
update public.items set opening = 0, balance = 0;
insert into public.items ({",".join(F)},opening,balance)
select {",".join("v." + f for f in F)}, v.closing, v.closing from (values
{rows}
) v({",".join(F)},closing)
on conflict (sku) do update set opening = excluded.opening, balance = excluded.balance;
commit;
-- The result: app_total must be the same as excel_total.
select (select sum(balance) from public.items) as app_total, {total} as excel_total, (select count(*) from public.items where balance > 0) as products_in_stock,
  (select count(*) from backup.moves_{tag}) as old_entries_kept_in_backup, (select count(*) from public.moves) as entries_in_app;
""")
print(f"closing {total:,} pcs., {sum(i['balance'] > 0 for i in d['items'])} products in stock")
