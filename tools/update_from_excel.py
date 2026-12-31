"""Entries added to the workbook since the first import, as SQL that is safe to run twice.
Usage: python3 -I update_from_excel.py FIRST/sm_data.json NEW/sm_data.json OUT.sql   (both json files from extract_sm.py)"""
import json, sys
old, new = (json.load(open(p)) for p in sys.argv[1:3])
F = ["sku", "dir", "qty", "move_date", "doc_no", "lot", "car_no", "shift", "note"]
was, now = ({m["id"]: m for m in d["moves"]} for d in (old, new))
changed = [i for i in was if i not in now or any(was[i][f] != now[i][f] for f in F)]
assert not changed, f"{len(changed)} old entries were changed or moved in the workbook: look at them by hand"
oi, ni = ({i["sku"]: i for i in d["items"]} for d in (old, new))
assert set(oi) == set(ni) and all(oi[k]["opening"] == ni[k]["opening"] for k in ni), "products or opening balances changed"
q = lambda v: str(v) if isinstance(v, (int, float)) else "'" + v.replace("'", "''") + "'"
add = [m for m in new["moves"] if m["id"] not in was]
packs = [(k, oi[k]["pack_size"], ni[k]["pack_size"]) for k in ni if oi[k]["pack_size"] != ni[k]["pack_size"]]
rows = ",\n".join(f"({n}," + ",".join(q(m[f]) for f in ["id"] + F) + ")" for n, m in enumerate(add, 1))
excel = ",\n".join(f"({q(k)},{q(ni[k]['balance'])})" for k in sorted({m["sku"] for m in add}))
open(sys.argv[3], "w").write(f"""-- {len(add)} entries added to the Excel file since the first import. Safe to run twice: an entry goes in only once.
reset role;
begin;
do $do$
declare r record; bal numeric;
begin
  for r in select * from (values
{rows}
  ) v(n, id, sku, dir, qty, move_date, doc_no, lot, car_no, shift, note) order by n loop
    select balance into strict bal from public.items where sku = r.sku for update;
    if exists (select 1 from public.moves where id = r.id::uuid) then continue; end if;
    bal := bal + case r.dir when 'IN' then r.qty else -r.qty end;
    insert into public.moves (id, sku, dir, qty, balance_after, move_date, doc_no, lot, car_no, shift, note, source)
    values (r.id::uuid, r.sku, r.dir, r.qty, bal, r.move_date::date, r.doc_no, r.lot, r.car_no, r.shift, r.note, 'excel');
    update public.items set balance = bal where sku = r.sku;
  end loop;
end $do$;
{"".join(f"update public.items set pack_size = {b} where sku = {q(k)} and pack_size = {a};" + chr(10) for k, a, b in packs)}commit;
-- The result: the difference is what was entered in the app itself.
select i.description as product, i.sku as code, e.b as excel_balance, i.balance as app_balance, i.balance - e.b as entered_in_app
from (values
{excel}
) e(sku, b) join public.items i using (sku) order by i.sku;
""")
print(len(add), "entries", packs)
