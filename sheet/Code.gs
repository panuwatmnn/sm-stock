/**
 * Finished Goods Stock: copies the stock from the app into this Google Sheet. It only reads; nothing here changes the app.
 * Paste in Extensions > Apps Script, save, reload the sheet, then menu "FG Stock" > "1. Set up".
 * @OnlyCurrentDoc
 */
const URL_ = 'https://fmiilzahxzlphdtlmajk.supabase.co/rest/v1/rpc/sheet_data';
const PUBLIC_KEY = 'sb_publishable_RE-9kiIOT78y6At6PEXONg_K5YOWWj_';   // the same public key as in the app; the sheet's own key is not written here

const DAY = 'dd/mm/yyyy', TIME = 'dd/mm/yyyy hh:mm', NUM = '#,##0', TEXT = '@';
const way = d => d === 'IN' ? 'Receive' : d === 'OUT' ? 'Issue' : '';
const my = m => m ? m.split('-').reverse().join('/') : '';
// A date as the sheet's own day number, so no language or time zone setting can move it.
const serial = s => { if (!s) return ''; const n = s.match(/\d+/g).map(Number); return Date.UTC(n[0], n[1] - 1, n[2], n[3] || 0, n[4] || 0) / 864e5 + 25569; };
// Text that begins with = would be read as a formula.
const safe = v => v == null ? '' : typeof v === 'string' && /^[=+]/.test(v) ? ' ' + v : v;

const H = {
  day: ['Date', 'วันที่', 'ရက်စွဲ'], product: ['Product', 'สินค้า', 'ကုန်ပစ္စည်း'], sku: ['Code', 'รหัส', 'ကုဒ်'], size: ['Size', 'ขนาด', 'အရွယ်အစား'], customer: ['Customer', 'ลูกค้า', 'ဖောက်သည်'],
  group: ['Group', 'กลุ่ม', 'အုပ်စု'], lot: ['Lot No.', 'เลข Lot', 'Lot အမှတ်'], made: ['Production date', 'วันที่ผลิต', 'ထုတ်လုပ်သည့်ရက်'], month: ['Production month', 'เดือนผลิต', 'ထုတ်လုပ်သည့်လ'],
  qty: ['Quantity (pcs.)', 'จำนวน (ชิ้น)', 'အရေအတွက် (ခု)'], doc: ['Document No.', 'เลขที่เอกสาร', 'စာရွက်စာတမ်း အမှတ်'], car: ['Vehicle No.', 'ทะเบียนรถ', 'ယာဉ်အမှတ်'], shift: ['Shift', 'กะ', 'အဆိုင်း'],
  note: ['Remark', 'หมายเหตุ', 'မှတ်ချက်'], by: ['Recorded by', 'ผู้บันทึก', 'မှတ်တမ်းတင်သူ'], opening: ['Opening', 'ยอดยกมา', 'အစလက်ကျန်'], in: ['In', 'รับ', 'အဝင်'], out: ['Out', 'จ่าย', 'အထွက်'],
  adjust: ['Stock count adjustment', 'ปรับจากการตรวจนับ', 'ရေတွက်ပြီး ညှိမှု'], balance: ['Balance (pcs.)', 'คงเหลือ (ชิ้น)', 'လက်ကျန် (ခု)'], at: ['Changed on', 'แก้เมื่อ', 'ပြင်သည့်အချိန်'],
  result: ['Corrected or Cancelled', 'แก้ไข หรือ ยกเลิก', 'ပြင်ဆင် / ပယ်ဖျက်'], what: ['What changed', 'แก้อะไร', 'ပြောင်းလဲချက်'], reason: ['Reason', 'เหตุผล', 'အကြောင်းရင်း'],
  first: ['Entered by', 'คีย์โดย', 'ထည့်သူ'], firstDay: ['Entered on', 'คีย์วันที่', 'ထည့်သည့်ရက်'], fixer: ['Changed by', 'แก้โดย', 'ပြင်သူ'], dir: ['In / Out', 'รับ / จ่าย', 'အဝင် / အထွက်'],
};
const before = h => ['Before: ' + h[0], 'ก่อนแก้: ' + h[1], 'မပြင်မီ- ' + h[2]], after = h => ['After: ' + h[0], 'หลังแก้: ' + h[1], 'ပြင်ပြီး- ' + h[2]];

/** The four tabs: each column is [heading, width, format, value]. */
function tabs(d) {
  const item = {}; d.items.forEach(i => item[i.sku] = i); const of = (r, k) => (item[r.sku] || {})[k];
  const goods = [[H.product, 270, TEXT, r => of(r, 'product')], [H.sku, 170, TEXT, r => r.sku]], more = [[H.size, 170, TEXT, r => of(r, 'size')], [H.customer, 150, TEXT, r => of(r, 'customer')]];
  const note = r => [r.count && 'Stock count adjustment', r.fixed && 'Corrected entry', r.note].filter(Boolean).join(' · ');
  const start = [[H.day, 95, DAY, r => serial(r.day)], ...goods, ...more, [H.lot, 90, TEXT, r => r.lot], [H.made, 110, DAY, r => serial(r.made)]], qty = [H.qty, 110, NUM, r => Number(r.qty)];
  const end = [[H.note, 220, TEXT, note], [H.by, 120, TEXT, r => r.by || (r.source === 'excel' ? 'Excel' : '')]], side = (n, f) => [
    [f(H.dir), 90, TEXT, r => r[n] ? way(r[n].dir) : ''], [f(H.lot), 90, TEXT, r => r[n] && r[n].lot], [f(H.qty), 110, NUM, r => r[n] ? Number(r[n].qty) : ''], [f(H.made), 110, DAY, r => r[n] ? serial(r[n].made) : '']];
  const what = r => { if (!r.now) return 'Cancelled'; const n = { dir: 'In / Out', lot: 'Lot', month: 'Production month', qty: 'Quantity', made: 'Production date', doc: 'Document No.', car: 'Vehicle No.', shift: 'Shift', note: 'Remark' };
    const show = (k, v) => k === 'dir' ? way(v) : k === 'qty' ? Number(v).toLocaleString('en-US') : k === 'made' || k === 'month' ? my(v) : v;
    return Object.keys(n).filter(k => String(r.was[k] == null ? '' : r.was[k]) !== String(r.now[k] == null ? '' : r.now[k])).map(k => n[k] + ': ' + (show(k, r.was[k]) || '-') + ' → ' + (show(k, r.now[k]) || '-')).join('\n') || 'No difference'; };
  return [
    { name: 'Receive', color: '#1e6b2e', rows: d.moves.filter(m => m.dir === 'IN'), cols: [...start, [H.month, 110, TEXT, r => my(r.month)], qty, [H.shift, 80, TEXT, r => r.shift], [H.doc, 130, TEXT, r => r.doc], ...end] },
    { name: 'Issue', color: '#b3261e', rows: d.moves.filter(m => m.dir === 'OUT'), cols: [...start, qty, [H.doc, 130, TEXT, r => r.doc], [H.car, 110, TEXT, r => r.car], ...end] },
    { name: 'Balance', color: '#0057bd', rows: d.items, cols: [...goods, ...more, [H.group, 100, TEXT, r => r.group], ...['opening', 'in', 'out', 'adjust', 'balance'].map(k => [H[k], 115, NUM, r => Number(r[k])])] },
    { name: 'Corrections', color: '#8a5a00', rows: d.fixes, cols: [[H.at, 130, TIME, r => serial(r.at)], [H.result, 120, TEXT, r => r.now ? 'Corrected' : 'Cancelled'], ...goods, ...side('was', before), ...side('now', after),
      [H.what, 260, TEXT, what], [H.reason, 180, TEXT, r => r.reason], [H.first, 120, TEXT, r => r.first_by], [H.firstDay, 95, DAY, r => serial(r.first_day)], [H.fixer, 120, TEXT, r => r.by]] },
  ];
}

function fetch_(key) {
  const r = UrlFetchApp.fetch(URL_, { method: 'post', contentType: 'application/json', headers: { apikey: PUBLIC_KEY }, payload: JSON.stringify({ p_key: key }), muteHttpExceptions: true }), t = r.getContentText();
  if (r.getResponseCode() === 200) return JSON.parse(t);
  if (t.includes('BAD_KEY')) throw new Error('The key is not right. Run "1. Set up" again with the newest key. รหัสไม่ถูกต้อง');
  if (t.includes('PGRST202')) throw new Error('Run 007_google_sheet.sql in Supabase first. ต้องรันไฟล์ 007 ใน Supabase ก่อน');
  throw new Error('Could not read the stock (' + r.getResponseCode() + '). The old numbers stay. ' + t.slice(0, 200));
}

function write_(ss, t, at) {
  let s = ss.getSheetByName(t.name); const made = !s, n = t.cols.length, need = t.rows.length + 2; if (made) s = ss.insertSheet(t.name, ss.getSheets().length);
  if (s.getMaxColumns() < n) s.insertColumnsAfter(s.getMaxColumns(), n - s.getMaxColumns());
  const grow = s.getMaxRows() < need; if (grow) s.insertRowsAfter(s.getMaxRows(), need - s.getMaxRows() + 500);
  const max = s.getMaxRows(), values = t.rows.map(r => t.cols.map(c => safe(c[3](r))));
  if (made || grow) {
    t.cols.forEach((c, i) => { s.setColumnWidth(i + 1, c[1]); s.getRange(3, i + 1, max - 2, 1).setNumberFormat(c[2]).setHorizontalAlignment(c[2] === NUM ? 'right' : 'left'); });
    s.getRange(3, 1, max - 2, n).setVerticalAlignment('top').setWrap(true);
    if (s.getFilter()) s.getFilter().remove(); s.getRange(2, 1, max - 1, n).createFilter();
  }
  if (made) {
    s.setTabColor(t.color); s.setFrozenRows(2); s.getRange(1, 1).setFontWeight('bold').setWrap(false); s.setRowHeight(2, 62);
    s.getRange(2, 1, 1, n).setValues([t.cols.map(c => c[0].join('\n'))]).setFontWeight('bold').setFontColor('#ffffff').setBackground('#1d2d3e').setWrap(true).setVerticalAlignment('middle');
    s.protect().setWarningOnly(true).setDescription('Comes from the app. Changes here are overwritten.');
  }
  s.getRange(3, 1, max - 2, n).clearContent(); if (values.length) s.getRange(3, 1, values.length, n).setValues(values);
  s.getRange(1, 1).setValue(t.name + ' · Updated ' + my(at.slice(0, 10)) + ' ' + at.slice(11) + ' (Myanmar time) · Do not edit here, use the app · แก้ในแอปเท่านั้น');
}

/** Copies everything from the app. Runs every hour, and from the menu. */
function refresh() {
  const key = PropertiesService.getScriptProperties().getProperty('KEY'); if (!key) throw new Error('Run "1. Set up" first. กด "1. Set up" ก่อน');
  const lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return;      // another refresh is already running
  try { const d = fetch_(key), ss = SpreadsheetApp.getActive(); tabs(d).forEach(t => write_(ss, t, d.at)); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
}

function setUp() {
  const ui = SpreadsheetApp.getUi(), a = ui.prompt('FG Stock', 'Paste the key from Supabase (007_google_sheet.sql)\nวางรหัสที่ได้จาก Supabase', ui.ButtonSet.OK_CANCEL); if (a.getSelectedButton() !== ui.Button.OK) return;
  const key = a.getResponseText().replace(/[^0-9a-f]/gi, '').toLowerCase(); fetch_(key);                        // a wrong key stops here and is not kept
  PropertiesService.getScriptProperties().setProperty('KEY', key);
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'refresh').forEach(t => ScriptApp.deleteTrigger(t)); ScriptApp.newTrigger('refresh').timeBased().everyHours(1).create();
  refresh(); const ss = SpreadsheetApp.getActive(); ss.getSheets().filter(s => /^(Sheet|ชีต|แผ่น)\s*1$/.test(s.getName()) && s.getLastRow() === 0).forEach(s => ss.deleteSheet(s));
  ui.alert('Ready. The stock comes in every hour.\nเรียบร้อย ข้อมูลจะอัปเดตเองทุก 1 ชั่วโมง');
}
function onOpen() { SpreadsheetApp.getUi().createMenu('FG Stock').addItem('Refresh now · ดึงข้อมูลล่าสุด', 'refresh').addSeparator().addItem('1. Set up · ตั้งค่าครั้งแรก', 'setUp').addToUi(); }
