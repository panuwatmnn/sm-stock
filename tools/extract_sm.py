"""Read SM-CAN items and movements from the inventory workbook.
Usage: python3 -I extract_sm.py WORKBOOK.xlsx OUT_DIR   -> sm_data.json, seed_sm.sql"""
import json, sys, uuid, warnings
from pathlib import Path
import openpyxl
warnings.simplefilter("ignore")
src, out = sys.argv[1], Path(sys.argv[2])
wb = openpyxl.load_workbook(src, data_only=True)
num = lambda v: v if isinstance(v, (int, float)) and not isinstance(v, bool) else 0
txt = lambda v: "" if v is None or v == 0 else " ".join(str(v).split())
code = lambda v: txt(v).upper()          # Excel matches codes without regard to case
def whole(v):
    v = num(v)
    return int(v) if float(v).is_integer() else v

ws, items, sheet_bal = wb["SEMI PRODUCT"], {}, {}
for r in range(7, ws.max_row + 1):
    g = lambda c: ws.cell(r, c).value
    sku = code(g(3))
    if not sku.startswith("SM-"): continue
    items[sku] = dict(sku=sku, old_code=txt(g(2)), type_size=txt(g(4)), customer=txt(g(6)) or txt(g(5)),
        description=txt(g(8)) or txt(g(7)), category=txt(g(9)), pack_size=whole(g(13)) or whole(g(12)),
        uom="PCS", opening=whole(g(15)))
    sheet_bal[sku] = num(g(22))

moves = []
def read(name, head, direction, cols):
    w = wb[name]
    for r in range(head + 1, w.max_row + 1):
        g = lambda k: w.cell(r, cols[k]).value if k in cols else None
        if not g("sku") or g("date") is None or num(g("qty")) == 0: continue
        moves.append(dict(id=str(uuid.uuid5(uuid.NAMESPACE_URL, f"{name}/{r}")), sku=code(g("sku")), dir=direction,
            qty=whole(g("qty")), move_date=g("date").strftime("%Y-%m-%d"), doc_no=txt(g("doc")), lot=txt(g("lot")),
            car_no=txt(g("car")), shift=txt(g("shift")), note=txt(g("note")), row=r))
read("SM-IN", 12, "IN", dict(date=2, sku=4, qty=15, lot=16, shift=17, note=18))
read("SM-OUT", 13, "OUT", dict(date=2, sku=5, qty=15, car=4, doc=16, note=17))
unknown = {m["sku"] for m in moves} - set(items)
assert not unknown, f"codes missing from SEMI PRODUCT: {unknown}"
# Pallets pulled aside for hold are negative receipts in the workbook; they are kept as recorded.
assert all(m["qty"] > 0 or m["dir"] == "IN" for m in moves)
moves.sort(key=lambda m: (m["move_date"], m["dir"] != "IN", m["row"]))
bal = {k: v["opening"] for k, v in items.items()}
dips = set()
for m in moves:
    bal[m["sku"]] += m["qty"] if m["dir"] == "IN" else -m["qty"]
    m["balance_after"] = bal[m["sku"]]; del m["row"]
    if bal[m["sku"]] < 0: dips.add(m["sku"])
diff = {k: (bal[k], sheet_bal[k]) for k in items if abs(bal[k] - sheet_bal[k]) > .001}
assert not diff, f"balances differ from the workbook: {diff}"
for k, i in items.items(): i["balance"] = bal[k]
out.mkdir(parents=True, exist_ok=True)
(out / "sm_data.json").write_text(json.dumps(dict(items=list(items.values()), moves=moves), ensure_ascii=False))
q = lambda v: str(v) if isinstance(v, (int, float)) else "'" + v.replace("'", "''") + "'"
def insert(table, rows, extra=""):
    cols = list(rows[0])
    return f"insert into public.{table} ({','.join(cols)}{extra and ',source'}) values\n" + ",\n".join(
        "(" + ",".join(q(x[c]) for c in cols) + extra + ")" for x in rows) + "\non conflict do nothing;\n"
(out / "seed_sm.sql").write_text("begin;\n" + insert("items", list(items.values())) + insert("moves", moves, ",'excel'") + "commit;\n")
print(f"items {len(items)}  moves {len(moves)}  total {sum(bal.values()):,}  in stock {sum(v > 0 for v in bal.values())}")
print("negative:", [k for k in bal if bal[k] < 0], " dips below zero mid-month:", sorted(dips))
print("no pack size:", sum(not i["pack_size"] for i in items.values()), " blank description:", [k for k, i in items.items() if not i["description"]])
print("non-ascii:", [k for k, i in items.items() if not i["description"].isascii()])
