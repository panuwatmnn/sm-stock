"""Excel product cards for General Can and Food Can: type a code or name, the cards for one A4 sheet appear (large: 2 of A5, small: 10). No macros, no internet: the QR is drawn in cells.
python3 card_excel.py CARDS.json SETTINGS.json LOGO.png OUT.xlsx large|small|food [search text]"""
import json, struct, sys
import xlsxwriter
from xlsxwriter.utility import xl_rowcol_to_cell as at, xl_col_to_name as col
src, settings, logo, out, which, *q0 = sys.argv[1:]
food = which == 'food'; big = which != 'small'; items = [i for i in json.load(open(src)) if i['big'] == big]; company = json.load(open(settings))['company']
query = q0[0] if q0 else items[0]['sku']; n = len(items); SHOW = 8
hits = [k for k, i in enumerate(items) if query.lower() in f"{i['sku']} {i['name']} {i['size']} {i['customer']}".lower()]
exact = [k for k, i in enumerate(items) if i['sku'].lower() == query.lower()]; pick = (exact or hits or [None])[0]; it = items[pick] if pick is not None else None
wb = xlsxwriter.Workbook(out); ws = wb.add_worksheet('Card'); da = wb.add_worksheet('Data')
m = 10 if big else 4
left, head, tag, val, sku_h, foot = (231, 64, 18, 58, 30, 92) if big else (127, 31, 13, 24, 15, 23)
FONT = dict(tag=11, co=17, free=24, qty=32, name=32, size=18, sku=14) if big else dict(tag=6.5, co=9.5, free=13, qty=17, name=13, size=10, sku=7.5)
if food: m, foot = 9, 58
sq = 4 if big else 3                                      # one QR square, in pixels; m is the size the layout was drawn with
up, below = (72, 63) if food else (98, 60) if big else (17, 15); lab_h = 18 if big else 12      # rows above and below the QR code
rows, gap = (2, 44) if big else (5, 13)
F = lambda **k: wb.add_format({'font_name': 'Arial', 'valign': 'vcenter', **k})
# --- Data: change quantities here
da.write_row(0, 0, ['Item Code', 'Product Name', 'Size', 'Customer', 'Quantity (pcs.)', 'QR (do not change)', 'Found'], F(bold=True, bg_color='#1D2D3E', font_color='#FFFFFF'))
for k, i in enumerate(items):
    da.write_row(k + 1, 0, [i['sku'], i['name'], i['size'], i['customer']], F())
    da.write(k + 1, 4, i['qty'] or '', F(num_format='#,##0', bg_color='#FFF2CC', locked=False)); da.write_string(k + 1, 5, i['bits'], F(font_color='#999999'))
    da.write_formula(k + 1, 6, f'=IF(ISNUMBER(SEARCH(Card!$B$2,A{k+2}&" "&B{k+2}&" "&C{k+2}&" "&D{k+2})),COUNT(G$1:G{k+1})+1,"")', F(font_color='#999999'), hits.index(k) + 1 if k in hits else '')
da.set_column(0, 0, 22); da.set_column(1, 1, 46); da.set_column(2, 3, 20); da.set_column(4, 4, 16); da.set_column(5, 5, 18); da.set_column(6, 6, 8); da.freeze_panes(1, 0); da.autofilter(0, 0, n, 4)
R = lambda c: f'Data!${c}$2:${c}${n+1}'
da.write(0, 8, 'Row shown', F(font_color='#999999'))
da.write_formula(0, 9, f'=IFERROR(MATCH(TRIM(Card!$B$2),{R("A")},0),IFERROR(MATCH(IF(N(Card!$B$3)<1,1,Card!$B$3),{R("G")},0),IFERROR(MATCH(1,{R("G")},0),0)))', F(font_color='#999999'), 0 if pick is None else pick + 1)
if food:
    da.write_row(0, 11, ['Can Size', '', '', 'Lacquer (Body)', 'Lacquer (End)'], F(bold=True)); da.set_column(14, 15, 26)
    for k, i in enumerate(items):
        for j, v in enumerate(i['parts']): da.write_string(k + 1, 11 + j, v, F())
got = lambda c, v: (f'=IF(Data!$J$1=0,"",INDEX({R(c)},Data!$J$1)&"")', v if it else '')
da.write(1, 8, 'QR', F(font_color='#999999')); da.write_formula(1, 9, *((lambda f, v: (f, F(font_color='#999999'), v))(*got('F', it['bits'] if it else ''))))
if food: da.write(2, 8, 'Can height', F(font_color='#999999')); da.write_formula(2, 9, *((lambda f, v: (f, F(font_color='#999999'), v))(*got('M', it['parts'][1] if it else ''))))
# --- columns: per card Lot | Quantity | quiet x3 | 21 squares | quiet x3
N = 3 if food else 2                                      # columns left of the QR box
W = N + 3 + 21 + 3; cards = [0] if big else [0, W + 2]; last = cards[-1] + W - 1
for c0 in cards:
    [ws.set_column_pixels(c0 + k, c0 + k, w) for k, w in enumerate((183, 183, 123) if food else (left, left))]; ws.set_column_pixels(c0 + N, c0 + W - 1, sq)
    side = 6 * m + 21 * (m - sq)                          # the white space left and right of the QR code
    for k, x in enumerate((0, 1, 2, 24, 25, 26)): ws.set_column_pixels(c0 + N + x, c0 + N + x, side * (k + 1) // 6 - side * k // 6)
    if c0: ws.set_column_pixels(c0 - 2, c0 - 1, 8)        # half of the gap on each side of the cutting line
# --- search panel (not printed)
yellow = F(bold=True, font_size=16, bg_color='#FFF2CC', border=2, border_color='#0064D9', locked=False, align='left', indent=1)
ws.set_row_pixels(0, 30); ws.merge_range(0, 0, 0, last, f"Product Card · {'Food Can · 2 cards (A5) on A4' if food else 'General Can · LARGE (pallet), 2 cards (A5) on A4' if big else 'General Can · SMALL, 10 cards on A4'}", F(bold=True, font_size=14, font_color='#FFFFFF', bg_color='#1D2D3E', indent=1))
lab = F(bold=True, font_size=9, text_wrap=True); end = last; mid = N if big else W + 2                    # where the size column of the list starts
ws.set_row_pixels(1, 44); ws.write(1, 0, 'Search code / name\nค้นหา · ရှာဖွေရန်', lab); ws.merge_range(1, 1, 1, end, '', yellow); ws.write_string(1, 1, query, yellow)
ws.data_validation(1, 1, 1, 1, {'validate': 'list', 'source': '=' + R('A'), 'error_type': 'information', 'show_error': False})
ws.set_row_pixels(2, 44); ws.write(2, 0, 'If several, type No.\nใส่ลำดับ · နံပါတ်', lab); ws.write(2, 1, '', yellow)
ws.merge_range(2, 2, 2, end, '', F()); ws.write_formula(2, 2, f'=IF(MAX({R("G")})=0,"Not found · ไม่พบ · မတွေ့ပါ",MAX({R("G")})&" found · พบ")', F(bold=True, font_color='#B5121B', font_size=10, indent=1), f'{len(hits)} found · พบ' if hits else 'Not found · ไม่พบ · မတွေ့ပါ')
for k in range(SHOW):
    r = 3 + k; ws.set_row_pixels(r, 19); h = hits[k] if k < len(hits) else None; f = F(font_size=9, bottom=4, bottom_color='#BBBBBB')
    g = lambda c, v: (f'=IFERROR(INDEX({R(c)},MATCH({k+1},{R("G")},0)),"")', f, v if h is not None else '')
    a, _, v = g('A', f"{k+1}. {items[h]['sku']}" if h is not None else ''); ws.write_formula(r, 0, f'=IFERROR("{k+1}. "&INDEX({R("A")},MATCH({k+1},{R("G")},0)),"")', f, v)
    if mid > 2: ws.merge_range(r, 1, r, mid - 1, '', f)
    ws.write_formula(r, 1, *g('B', items[h]['name'] if h is not None else '')); ws.merge_range(r, mid, r, end, '', f); ws.write_formula(r, mid, *g('C', items[h]['size'] if h is not None else ''))
    ws.conditional_format(r, 0, r, end, {'type': 'formula', 'criteria': f'=AND(Data!$J$1>0,N(INDEX({R("G")},Data!$J$1))={k+1})', 'format': wb.add_format({'bold': True, 'bg_color': '#E6F1FD'})})
r = 3 + SHOW; ws.set_row_pixels(r, 34); ws.merge_range(r, 0, r, last, 'Then print: Ctrl + P. Only the cards print. Quantity is changed on the Data sheet.\nพิมพ์: Ctrl + P ออกเฉพาะการ์ด · แก้จำนวนได้ที่ชีต Data', F(font_size=9, text_wrap=True, font_color='#52667A'))
# --- cards
top = r + 1; ROWS = 1 + 2 + 2 + 21 + 1 + 2 + (2 if food else 0); iw, ih = struct.unpack('>II', open(logo, 'rb').read()[16:24])
boxes = []                                                # the outlined areas of the card being drawn
def sides(r1, c1, r2, c2):                                # border lines for cells that touch the edge of an area
    b = next((b for b in boxes if b[0] <= r1 and b[1] <= c1 and b[2] >= r2 and b[3] >= c2), None)
    return {k: 1 for k, on in zip(('top', 'left', 'bottom', 'right'), (b[0] == r1, b[1] == c1, b[2] == r2, b[3] == c2)) if on} if b else {}
def block(r1, c1, r2, c2, text='', formula=None, **k):
    f = F(**k, **sides(r1, c1, r2, c2)); (ws.merge_range(r1, c1, r2, c2, '', f) if (r1, c1) != (r2, c2) else None)
    ws.write_formula(r1, c1, formula[0], f, formula[1]) if formula else ws.write(r1, c1, text, f)
hidden = F(num_format=';;;', font_size=1); black = wb.add_format({'bg_color': '#000000', 'pattern': 1})
for s in range(rows):
    t = top + s * (ROWS + 2)
    if s:                                                 # dashed line to cut along, in the middle of the gap
        ws.set_row_pixels(t - 2, gap // 2); ws.set_row_pixels(t - 1, gap - gap // 2)
        for cc in range(last + 1): ws.write_blank(t - 2, cc, None, F(bottom=3, bottom_color='#666666', **(dict(right=3, right_color='#666666') if cc == W and not big else {})))
        if not big: ws.write_blank(t - 1, W, None, F(right=3, right_color='#666666'))
    if not big:
        for rr in range(t, t + ROWS): ws.write_blank(rr, W, None, F(right=3, right_color='#666666'))
    for k, h in enumerate([head, tag, val, lab_h, up] + [sq] * 21 + [below, tag] + ([32, tag] if food else []) + [foot]): ws.set_row_pixels(t + k, h)
    for c0 in cards:
        a, b, q, e = c0, c0 + 1, c0 + N, c0 + W - 1; c = q - 1; small = dict(font_size=FONT['tag'], indent=1, align='left')
        y = t + 5; z = y + 22
        boxes[:] = [(t, a, t, e), (t + 1, a, t + 2, a), (t + 1, b, t + 2, b), (t + 1, q, t + 2, e), (t + 3, a, y + 21, b), (t + 3, q, y + 21, e), (z, a, z + 1, b), (z, q, z + 1, e)]
        if food: boxes[:] = [(t, a, t, e), (t + 1, a, t + 2, a), (t + 1, b, t + 2, b), (t + 1, c, t + 2, c), (t + 1, q, t + 2, e), (t + 3, a, y + 21, c), (t + 3, q, y + 21, e), (z, a, z + 1, b), (z, c, z + 1, e), (z + 2, a, z + 3, b), (z + 2, c, z + 3, e)]
        for rr in range(t + 3, y + 21):                   # the white border round the QR code carries the lines of its box
            for cc in range(q, e + 1):
                if not (y <= rr <= y + 20 and q + 3 <= cc <= q + 23) and sides(rr, cc, rr, cc): ws.write_blank(rr, cc, None, F(**sides(rr, cc, rr, cc)))
        top_f = dict(align='center', text_wrap=True); block(t, a, t, e, company, **top_f)
        ws.write_rich_string(t, a, F(bold=True, font_size=FONT['co']), company, F(font_size=FONT['tag']), '\nProduct Card', F(**top_f, **sides(t, a, t, e)))
        hh = head * .7
        ws.insert_image(t, a, logo, {'x_scale': hh / ih, 'y_scale': hh / ih, 'x_offset': left * .06, 'y_offset': head * .15, 'object_position': 1, 'decorative': True})
        for c1, c2, name in (((a, a, 'Pallet No.'), (b, b, 'Quantity (Pcs/Pallet)'), (c, c, 'Time'), (q, e, 'QC Inspector')) if food else ((a, a, 'Lot No.'), (b, b, 'Quantity (pcs.)'), (q, e, 'Time'))): block(t + 1, c1, t + 1, c2, name, **small)
        free = dict(font_size=FONT['free'], indent=1, align='left', locked=False); block(t + 2, a, t + 2, a, **free); block(t + 2, q, t + 2, e, **free)
        if food: block(t + 2, c, t + 2, c, **free)
        block(t + 2, b, t + 2, b, formula=(f'=IF(Data!$J$1=0,"",IF(N(INDEX({R("E")},Data!$J$1))=0,"",INDEX({R("E")},Data!$J$1)))', (it['qty'] or '') if it else ''), font_size=FONT['qty'], indent=1, align='left', num_format='#,##0')
        if food:
            p = it['parts'] if it else [''] * 5; plain = dict(align='left', indent=1)
            block(t + 3, a, t + 3, c, 'Can Size', **small); block(t + 4, b, y + 12, b)      # the big number is a text box that shows Data!J3, drawn as an outline to save ink
            ws.insert_textbox(t + 4, b, p[1], {'textlink': '=Data!$J$3', 'width': 183, 'height': up + 13 * sq, 'object_position': 1, 'fill': {'none': True}, 'line': {'none': True}, 'font': {'name': 'Arial', 'bold': True, 'size': 72, 'color': '#FFFFFF'}, 'align': {'vertical': 'middle', 'horizontal': 'center'}})
            for c1, col_, v, side in ((a, 'L', p[0], 'right'), (c, 'N', p[2], 'left')): block(t + 4, c1, y + 9, c1, formula=got(col_, v), font_size=27 if c1 == a else 20, align=side, valign='bottom'); block(y + 10, c1, y + 12, c1)
            block(y + 13, a, y + 16, c, 'Product', **small); block(y + 17, a, y + 21, c, formula=got('B', it['name'] if it else ''), font_size=15, valign='top', **plain)
            for c1, c2, name, col_, v in ((a, b, 'Lacquer (Body)', 'O', p[3]), (c, e, 'Lacquer (End)', 'P', p[4])): block(z, c1, z, c2, name, **small); block(z + 1, c1, z + 1, c2, formula=got(col_, v), font_size=14, **plain)
            for c1, c2, name in ((a, b, 'Date'), (c, e, 'Remark')): block(z + 2, c1, z + 2, c2, name, **small); block(z + 3, c1, z + 3, c2, **free)
        else:
            n1, n2, n3 = (t + 4, y + 16, y + 20) if big else (t + 4, y + 15, y + 19)      # last rows of: label, name, label
            block(t + 3, a, n1 - 1, b, 'Product Name', **small); block(n1, a, n2, b, formula=got('B', it['name'] if it else ''), align='left', font_size=FONT['name'], text_wrap=True, indent=1)
            block(n2 + 1, a, n3, b, 'Size', **small); block(n3 + 1, a, y + 21, b, formula=got('C', it['size'] if it else ''), align='left', font_size=FONT['size'], indent=1)
        for i in range(21):
            for j in range(21): ws.write_formula(y + i, q + 3 + j, f'=MID(Data!$J$2,{i * 21 + j + 1},1)', hidden, it['bits'][i * 21 + j] if it else '')
        ws.conditional_format(y, q + 3, y + 20, q + 23, {'type': 'formula', 'criteria': f'={at(y, q + 3)}="1"', 'format': black})
        block(y + 21, q, y + 21, e, formula=got('A', it['sku'] if it else ''), font_size=FONT['sku'], align='center', valign='vcenter' if big else 'top')
        if not food: block(z, a, z, b, 'Date', **small); block(z, q, z, e, 'QC PASS', **small); block(z + 1, a, z + 1, b, **free); block(z + 1, q, z + 1, e, **free)
ws.print_area(top, 0, top + rows * (ROWS + 2) - 3, last); ws.set_paper(9); ws.set_portrait()
ws.set_margins(.3, .3, .3, .3); ws.set_header('', {'margin': 0}); ws.set_footer('', {'margin': 0}); ws.fit_to_pages(1, 1); ws.center_horizontally(); ws.center_vertically(); ws.hide_gridlines(2)
ws.protect('', {'select_locked_cells': True, 'format_cells': True}); ws.set_selection(1, 1, 1, 1); ws.set_zoom(90); wb.close()
if food:                                                  # the outline of the letters: xlsxwriter has no setting for it
    import re, shutil, zipfile
    with zipfile.ZipFile(out) as z, zipfile.ZipFile(out + '.tmp', 'w', zipfile.ZIP_DEFLATED) as o:
        for f in z.infolist():
            d = z.read(f)
            if f.filename.startswith('xl/drawings/drawing'):
                t, k = re.subn(r'(<a:(?:rPr|endParaRPr)\b[^>]*sz="7200"[^>]*>)(<a:solidFill>)', r'\1<a:ln w="15875"><a:solidFill><a:srgbClr val="000000"/></a:solidFill></a:ln>\2', d.decode()); assert k >= 2, k
                t = re.sub(r'<a:bodyPr [^>]*?/?>', lambda m: re.sub(r' (?:lIns|rIns|tIns|bIns)="\d+"', '', m[0]).replace('<a:bodyPr', '<a:bodyPr lIns="0" rIns="0" tIns="0" bIns="0"'), t); d = t.encode()
            o.writestr(f, d)
    shutil.move(out + '.tmp', out)
print(which, n, 'items; shown:', it and it['sku'])
