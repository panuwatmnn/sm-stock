{
const $ = i => document.getElementById(i), all = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), fmt = n => Number(n).toLocaleString('en-US');
const cloud = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY), store = cloud ? new CloudStore() : new TrialStore();
const two = (en, th, my) => `${esc(en)}<i class="th">${esc(th)}</i><i class="my" lang="my">${esc(my)}</i>`;      // every text: English, Thai, Myanmar
const say = m => Array.isArray(m) ? two(...m) : esc(m), flat = (...m) => m.join(' · ');
const MSG = {
  NOT_ENOUGH: ['Not enough stock', 'ยอดคงเหลือไม่พอจ่าย', 'လက်ကျန် မလုံလောက်ပါ'], NOT_ALLOWED: ['This account has no permission', 'บัญชีนี้ไม่มีสิทธิ์', 'ဤအကောင့်တွင် ခွင့်ပြုချက် မရှိပါ'],
  ALREADY_REVERSED: ['Already reversed', 'รายการนี้ถูกทำรายการกลับไปแล้ว', 'ဤစာရင်းကို ပြန်ဖျက်ပြီးပါပြီ'], BAD_REVERSE: ['This entry cannot be reversed', 'รายการนี้ทำรายการกลับไม่ได้', 'ဤစာရင်းကို ပြန်ဖျက်၍ မရပါ'],
  BAD_QTY: ['Invalid quantity', 'จำนวนไม่ถูกต้อง', 'အရေအတွက် မမှန်ပါ'], CODE_USED: ['This code belongs to another product', 'โค้ดนี้ผูกกับสินค้าอื่นแล้ว', 'ဤကုဒ်ကို အခြားပစ္စည်းတွင် သုံးထားပါသည်'],
  LOGIN: ['Sign-in failed. Check the email and password', 'เข้าสู่ระบบไม่สำเร็จ ตรวจอีเมลและรหัสผ่าน', 'ဝင်ရောက်၍ မရပါ။ အီးမေးလ်နှင့် စကားဝှက်ကို စစ်ပါ'], SAVE: ['This browser cannot save data', 'เบราว์เซอร์นี้บันทึกข้อมูลไม่ได้', 'ဤဘရောက်ဇာတွင် ဒေတာ သိမ်း၍ မရပါ'],
  SELF: ['You cannot remove your own access', 'ลดสิทธิ์ของตัวเองไม่ได้', 'မိမိ၏ ခွင့်ပြုချက်ကို မလျှော့နိုင်ပါ'],
};
const why = e => { const k = Object.keys(MSG).find(k => String(e.message).includes(k)); return k ? MSG[k] : ['Connection failed. Try again', 'เชื่อมต่อไม่สำเร็จ ลองอีกครั้ง', 'ချိတ်ဆက်၍ မရပါ။ ထပ်ကြိုးစားပါ']; };
let me, items = [], codes = {}, dir = null, cur, pending, scan, downloads, logRows = [], cardRows = [], unknown, shown = [], way = '', cat = '', view = 'scan', armed;

let tt; const toast = s => { const t = $('toast'); t.innerHTML = say(s); t.popover = 'manual'; t.hidePopover?.(); t.showPopover?.(); clearTimeout(tt); tt = setTimeout(() => $('toast').textContent = '', 3500); };
const match = q => { const w = q.trim().toLowerCase().split(/\s+/); return i => w.every(x => `${i.sku} ${i.old_code} ${i.description} ${i.customer} ${i.type_size}`.toLowerCase().includes(x)); };
const line = i => `<li><button data-sku="${esc(i.sku)}"><span><b>${esc(i.description)}</b><small>${esc(i.sku)} · ${esc(i.type_size)} · ${esc(i.customer)}</small></span><span class="n">${fmt(i.balance)}</span></button></li>`;
const none = `<li><p>${two('No products found', 'ไม่พบสินค้า', 'ပစ္စည်း မတွေ့ပါ')}</p></li>`;

function setDir(d) {                                // null = not chosen yet: the worker must choose every time
  dir = d; pending = null; all('[data-dir]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dir === d)); $('move').dataset.way = d || '';
  $('ask').hidden = !!d; $('entry').hidden = !d; $('sure').hidden = true; $('l-doc').hidden = $('l-car').hidden = $('l-boss').hidden = d === 'IN'; $('l-shift').hidden = d === 'OUT';
  if (d && cur) {
    unit(); const std = U.size > 0; $('l-pal').hidden = !std; $('t-many').innerHTML = two('Pallets', 'กี่พาเลท?', 'ပါလက် အရေအတွက်'); const q1 = fmt(U.size), lot = U.name === 'Lot'; $('t-pal').innerHTML = two(`1 ${U.name} = ${q1} pcs.`, `1 ${lot ? 'Lot' : 'พาเลท'} = ${q1} ชิ้น`, `1 ${lot ? 'Lot' : 'ပါလက်'} = ${q1} ခု`);
    if (!std) { oddOpen(true); $('pal').value = ''; } else if (!int('loose')) { oddOpen(false); if (d === 'IN' || !$('pal').value) $('pal').value = 1; } else if (d === 'IN') $('pal').value = '';
    $('t-loose').innerHTML = d === 'IN' || !std ? two('Quantity (pcs.)', `${d === 'IN' ? 'Lot นี้' : ''}กี่ชิ้น?`, 'အရေအတွက် (ခု)') : two('Loose (pcs.)', 'เศษ นับเป็นชิ้น', 'အပို (ခု)'); $('odd').innerHTML = d === 'IN' ? two('Other Quantity', `จำนวนไม่ใช่ ${fmt(U.size)}`, 'အခြား အရေအတွက်') : two('Add Loose Pieces', 'มีเศษไม่เต็มพาเลท', 'အပိုထည့်ရန်');
  }
  calc();
}
// Routing: #/scan #/stock #/history #/labels #/users #/item/<SKU>. After the #, so it works on any static host.
const PAGES = { scan: ['scan', 'Scan In / Out'], items: ['stock', 'Finished Goods Inventory'], log: ['history', 'Transaction History'], flow: ['workflow', 'Workflow'], label: ['labels', 'QR Labels'], users: ['users', 'Users'] };
const here = () => { let [, page, sku] = location.hash.match(/^#\/([a-z]+)(?:\/(.+))?$/) || []; try { sku = sku && decodeURIComponent(sku).toUpperCase(); } catch { sku = ''; } return page === 'item' ? { sku } : { v: Object.keys(PAGES).find(k => PAGES[k][0] === page) }; };
function address(path, replace, spare = false) {    // spare = left behind by a closed item: the next page takes its place, so Back never repeats a page
  try { if (location.hash !== '#/' + path || replace) history[replace || history.state?.spare ? 'replaceState' : 'pushState']({ spare }, '', '#/' + path); } catch {}
}
function follow() {                                 // open what the address says: first load, Back and Forward, a typed link
  if (!me?.active) return; const r = here(); if ($('link').open) $('link').close();
  if (r.sku && items.some(i => i.sku === r.sku)) { if (cur?.sku !== r.sku || !$('item').open) openItem(r.sku, true); return; }
  if ('sku' in r) toast(['No product at this link', 'ไม่พบสินค้าในลิงก์นี้', 'ဤလင့်ခ်တွင် ပစ္စည်း မတွေ့ပါ']);
  const v = r.v && (r.v !== 'users' || me.role === 'admin') ? r.v : 'scan';
  if (v !== view || document.querySelector('.view:not([hidden])') === null) show(v, true); if (v !== r.v) address(PAGES[v][0], true);
  if ($('item').open) $('item').close();
}
addEventListener('popstate', follow);
const menu = o => { document.body.classList.toggle('menu', o); $('menu').setAttribute('aria-expanded', o); $('shade').hidden = !o; if (o) document.querySelector('nav [aria-current]')?.focus(); };   // the drawer on a phone; on a computer the menu is always open
$('menu').onclick = () => menu(!document.body.classList.contains('menu')); $('shade').onclick = () => menu(false); addEventListener('keydown', e => e.key === 'Escape' && document.body.classList.contains('menu') && (menu(false), $('menu').focus()));
function show(v, quiet) {
  if (!quiet) address(PAGES[v][0]); document.title = `${PAGES[v][1]} · Finished Goods Stock`;
  view = v; menu(false); stop(); all('.view').forEach(x => x.hidden = x.id !== 'v-' + v);
  all('nav button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  ({ items: drawStock, log: drawLog, label: drawLabels, users: drawUsers })[v]?.(); scrollTo(0, 0);
}
const pallets = i => { const n = i.pack_size > 0 ? Math.floor(i.balance / i.pack_size) : 0, r = i.balance - n * i.pack_size; return n ? `${fmt(n)} pallet${n > 1 ? 's' : ''}${r ? ` + ${fmt(r)}` : ''}` : ''; };
const sizeKey = i => String(i.type_size || '').toLowerCase().replace(/[\s.]/g, '').replace(/litres?$/, 'lit');      // "1 Lb. Round" and "1LB. Round" are one size
const inCat = i => !cat || i.category === cat, isCust = i => !$('cust').value || i.customer === $('cust').value, isSize = i => !$('size').value || sizeKey(i) === $('size').value;
// Each list offers only what exists with the other choices; a choice that no longer exists goes back to All.
function choices() {
  const fill = (id, all, l, key, name) => { const m = new Map(); l.forEach(i => key(i) && !m.has(key(i)) && m.set(key(i), name(i))); const was = $(id).value; $(id).innerHTML = `<option value="">${all}</option>` + [...m].sort((a, b) => a[1].localeCompare(b[1], 'en', { numeric: true })).map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join(''); $(id).value = m.has(was) ? was : ''; };
  const g = items.filter(inCat); if (!g.some(i => isCust(i) && isSize(i))) $('size').value = '';
  fill('cust', 'All · ทุกลูกค้า · အားလုံး', g.filter(isSize), i => i.customer, i => i.customer); fill('size', 'All · ทุกขนาด · အားလုံး', g.filter(isCust), sizeKey, i => i.type_size);
}
function drawItems() {                              // the dashboard: totals, today, then each item with a bar
  const total = l => l.reduce((a, i) => a + i.balance, 0), names = [...new Set(items.map(i => i.category).filter(Boolean))];
  if (!names.includes(cat)) cat = '';
  const has = fmt(items.filter(i => i.balance > 0).length), of = fmt(items.length); $('t-all').textContent = `${fmt(total(items))} pcs.`; $('t-more').innerHTML = two(`${has} of ${of} products in stock`, `มีของ ${has} จาก ${of} สินค้า`, `ပစ္စည်း ${of} မျိုးအနက် ${has} မျိုး လက်ကျန်ရှိ`);
  $('cats').innerHTML = ['', ...names].map(c => `<button data-cat="${esc(c)}" aria-pressed="${c === cat}">${c ? esc(c) : 'All<i class="th">ทั้งหมด</i><i class="my" lang="my">အားလုံး</i>'}<small>${fmt(total(c ? items.filter(i => i.category === c) : items))}</small></button>`).join('');
  choices();
  const l = items.filter(match($('q').value)).filter(i => inCat(i) && isCust(i) && isSize(i) && (!$('instock').checked || i.balance > 0)).sort((a, b) => b.balance - a.balance), max = Math.max(1, ...l.map(i => i.balance)); shown = l;
  $('sum').innerHTML = two(`${fmt(l.length)} products, total ${fmt(total(l))} pcs.`, `${fmt(l.length)} รายการ รวม ${fmt(total(l))} ชิ้น`, `${fmt(l.length)} မျိုး၊ စုစုပေါင်း ${fmt(total(l))} ခု`);
  $('items').innerHTML = l.map(i => `<li><button data-sku="${esc(i.sku)}"><span><b>${esc(i.description)}</b><small>${esc([i.customer, i.sku].filter(Boolean).join(' · '))}</small></span><span class="w">${esc(i.sku)}</span><span class="w">${esc(i.type_size)}</span><span class="w">${esc(i.customer)}</span><span class="n">${fmt(i.balance)}<small>${pallets(i) || (i.balance ? 'pcs.' : flat('Empty', 'หมด', 'ကုန်'))}</small></span><i class="bar" aria-hidden="true"><i style="width:${i.balance / max * 100}%"></i></i></button></li>`).join('') || none;
}
async function drawDay() {
  let r; try { r = await store.recent(); } catch (e) { return toast(why(e)); }
  const undone = new Set(r.map(m => m.reverses).filter(Boolean)), sum = d => r.filter(m => m.move_date === today() && m.dir === d && !m.reverses && !undone.has(m.id)).reduce((a, m) => a + Number(m.qty), 0);
  $('d-in').textContent = fmt(sum('IN')); $('d-out').textContent = fmt(sum('OUT'));
}
const drawStock = () => { drawItems(); drawDay(); };
function drawHits() { const q = $('find').value; $('hits').innerHTML = q.trim() ? items.filter(match(q)).slice(0, 30).map(line).join('') || none : ''; }
async function drawLog() {
  try { logRows = await store.recent(); } catch (e) { return toast(why(e)); }
  drawRows();
}
function drawRows() {
  all('#ways button').forEach(b => b.setAttribute('aria-pressed', b.dataset.way === way));
  const by = Object.fromEntries(items.map(i => [i.sku, i]));
  $('log').innerHTML = logRows.filter(m => !way || m.dir === way).map(m => `<li><button data-sku="${esc(m.sku)}"><span><b>${esc(by[m.sku]?.description || m.sku)}</b><small>${when(m)} · ${esc([m.doc_no, m.lot && 'Lot ' + m.lot, m.by_name || (m.source !== 'app' && 'Excel')].filter(Boolean).join(' · '))}</small></span><span class="n ${m.dir}">${m.dir === 'IN' ? 'In' : 'Out'} ${fmt(m.qty)}<small>${m.dir === 'IN' ? 'รับ · အဝင်' : 'จ่าย · အထွက်'}</small></span></button></li>`).join('') || `<li><p>${two('No transactions yet', 'ยังไม่มีรายการ', 'စာရင်း မရှိသေးပါ')}</p></li>`;
}
const when = m => { const [y, mo, d] = m.move_date.split('-'); const t = m.source === 'app' && m.created_at ? ' ' + new Date(m.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''; return `${d}/${mo}/${y}${t}`; };

const int = i => { const v = $(i).value.replace(/[,\s]/g, ''); return v === '' ? 0 : /^\d+$/.test(v) ? Number(v) : NaN; };
let U = { size: 0, name: '' };
const lotCount = l => { const r = String(l || '').trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/); return r ? (r[2] ? r[2] - r[1] + 1 : 1) : 0; };
function unit() {                                   // goods leave by the pallet; a Food Can Lot is a pallet, other Lots can be a roll or pack: take the size kept with the item, else learn it from past receipts
  U = { size: cur.pack_size > 0 ? cur.pack_size : 0, name: 'pallet' }; if (cur.category === 'Food Can' || dir !== 'IN') return;
  if (cur.lot_size > 0) { U = { size: cur.lot_size, name: 'Lot' }; return; }
  const c = {}; let all = 0; const undone = new Set(cardRows.map(m => m.reverses).filter(Boolean));
  for (const m of cardRows) if (m.dir === 'IN' && m.qty > 0 && !m.reverses && !undone.has(m.id)) { const n = lotCount(m.lot), q = m.qty / n; if (n) all++; if (n && Number.isInteger(q)) c[q] = (c[q] || 0) + 1; }
  const best = Object.entries(c).sort((x, y) => y[1] - x[1])[0];
  if (best && best[1] >= all / 2) U = { size: Number(best[0]), name: 'Lot' }; else U = { size: 0, name: 'Lot' };
}
const qty = () => cur ? (U.size ? int('pal') * U.size : 0) + int('loose') : 0;
const how = () => [U.size && int('pal') && `${fmt(int('pal'))} ${U.name}${int('pal') > 1 ? 's' : ''} × ${fmt(U.size)}`, int('loose') && (U.size && !single() ? `${fmt(int('loose'))} loose` : `${fmt(int('loose'))} pcs.`)].filter(Boolean).join(' + ');
const change = () => { const c = `${fmt(cur.balance)} → ${fmt(left())}`; return two(`Balance ${c} pcs.`, `คงเหลือ ${c} ชิ้น`, `လက်ကျန် ${c} ခု`); };
const left = () => Number(cur.balance) + (dir === 'IN' ? 1 : -1) * qty();
const single = () => dir === 'IN';                  // receiving goes one Lot at a time
const twice = () => { const l = $('lot').value.trim(), m = single() && l && cardRows.find(m => m.dir === 'IN' && m.qty > 0 && !m.reverses && !cardRows.some(x => x.reverses === m.id) && m.move_date.slice(0, 7) === today().slice(0, 7) && holds(m.lot, l)); return m ? two(`Lot ${l} was already received on ${when(m)}`, `Lot ${l} รับเข้าไปแล้วเมื่อ ${when(m)}`, `Lot ${l} ကို ${when(m)} တွင် လက်ခံပြီးပါပြီ`) : ''; };
const holds = (list, l) => String(list || '').split(/[,\s]+/).some(p => { const r = p.match(/^(\d+)-(\d+)$/); return r && /^\d+$/.test(l) ? +l >= +r[1] && +l <= +r[2] : p === l || /^\d+$/.test(p) && /^\d+$/.test(l) && +p === +l; });
function calc() {
  if (!cur || !dir) return; $('lots').innerHTML = twice(); const n = qty(), std = U.size > 0;
  const bad = Number.isNaN(n) ? ['Enter a whole number', 'ใส่จำนวนเป็นตัวเลขเต็ม', 'ကိန်းပြည့် ထည့်ပါ'] : std && int('pal') > (U.name === 'Lot' ? 999 : 99) ? ['Enter pallets here, not pieces', 'ช่องนี้ใส่จำนวนพาเลท ไม่ใช่จำนวนชิ้น', 'ဤနေရာတွင် ပါလက်အရေအတွက် ထည့်ပါ၊ ခုအရေအတွက် မဟုတ်ပါ'] : std && int('loose') >= U.size && (dir === 'OUT' || cur.category === 'Food Can') ? [`Must be less than 1 pallet (${fmt(U.size)} pcs.)`, `ต้องน้อยกว่า 1 พาเลท (${fmt(U.size)} ชิ้น)`, `1 ပါလက် (${fmt(U.size)} ခု) ထက် နည်းရမည်`] : !(n > 0) ? ['Enter the quantity', 'ใส่จำนวน', 'အရေအတွက် ထည့်ပါ'] : single() && int('pal') && !$('lot').value.trim() ? ['Enter the Lot No.', 'ใส่เลข Lot', 'Lot အမှတ် ထည့်ပါ'] : single() && int('pal') && /^\d+\s*[-,]\s*\d+/.test($('lot').value.trim()) ? ['One Lot at a time', 'ใส่ทีละ 1 Lot', 'တစ်ကြိမ်လျှင် Lot တစ်ခုသာ ထည့်ပါ'] : left() < 0 && dir === 'OUT' ? [`Not enough stock: only ${fmt(cur.balance)} pcs.`, `ยอดไม่พอ มีอยู่ ${fmt(cur.balance)} ชิ้น`, `လက်ကျန် မလုံလောက်ပါ၊ ${fmt(cur.balance)} ခုသာ ရှိသည်`] : '';
  $('calc').innerHTML = bad ? say(bad) : `= ${fmt(n)} pcs.`; $('calc').className = bad ? 'bad' : ''; $('save').disabled = !!bad; if (bad) $('sure').hidden = true, $('entry').hidden = false;
}
const oddOpen = o => { $('odd').hidden = o; $('l-loose').hidden = !o; };
async function openItem(sku, quiet) {
  cur = items.find(i => i.sku === sku); if (!cur) return; menu(false); if (!quiet) address('item/' + encodeURIComponent(sku)); document.title = `${cur.description} · Finished Goods Stock`; stop(); pending = null; $('move').reset(); $('err').textContent = '';
  $('i-name').textContent = cur.description; $('i-size').textContent = cur.type_size || ''; $('i-sub').textContent = [cur.sku, cur.customer].filter(Boolean).join(' · ');
  const q = qrcode(0, 'M'); q.addData(cur.sku); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  cardRows = []; bal(); setDir(null); const ways = all('#move [data-dir]'); ways.forEach(b => b.disabled = true); $('card').innerHTML = ''; if (!$('item').open) $('item').showModal(); $('item').scrollTop = 0; await drawCard(); if (cur?.sku === sku) ways.forEach(b => b.disabled = false);
}
const bal = () => $('i-bal').innerHTML = `${fmt(cur.balance)} <small>pcs.<i class="th">ชิ้นคงเหลือ</i><i class="my" lang="my">လက်ကျန် (ခု)</i></small>`;
async function drawCard() {
  const sku = cur.sku; let r; try { r = await store.card(sku); } catch (e) { $('err').innerHTML = say(why(e)); return; }
  if (cur?.sku !== sku) return; cardRows = r; armed = null; const undone = new Set(r.map(m => m.reverses).filter(Boolean));
  $('card').innerHTML = r.map(m => `<tr><td>${when(m)}</td><td class="IN">${m.dir === 'IN' ? fmt(m.qty) : ''}</td><td class="OUT">${m.dir === 'OUT' ? fmt(m.qty) : ''}</td><td><b>${fmt(m.balance_after)}</b></td><td>${esc([m.reverses && flat('Reversal', 'รายการกลับ', 'ပြန်ဖျက်စာရင်း'), m.doc_no, m.lot && 'Lot ' + m.lot, m.car_no, m.shift, m.note, m.approved_by && 'Approved by ' + m.approved_by, m.by_name].filter(Boolean).join(' · '))}${undone.has(m.id) ? ` (${flat('Reversed', 'ทำรายการกลับแล้ว', 'ပြန်ဖျက်ပြီး')})` : m.source === 'app' && !m.reverses ? ` <button data-undo="${esc(m.id)}">${two('Reverse', 'ทำรายการกลับ', 'ပြန်ဖျက်ရန်')}</button>` : ''}</td></tr>`).join('') + (r.length < 1000 ? `<tr><td>${two('Opening', 'ยอดยกมา', 'စဖွင့်လက်ကျန်')}</td><td></td><td></td><td><b>${fmt(cur.opening)}</b></td><td></td></tr>` : '');
}
async function post(m) {
  const row = await store.post(m), it = items.find(i => i.sku === m.sku); it.balance = Number(row.balance_after); return row;
}
const fresh = async () => { items = (await store.items()).map(i => ({ ...i, balance: Number(i.balance), pack_size: Number(i.pack_size), lot_size: Number(i.lot_size || 0) })); codes = await store.codes(); if (cur) cur = items.find(i => i.sku === cur.sku); };

// Scanning
function found(text) {
  const t = text.trim(), sku = items.find(i => i.sku === t.toUpperCase())?.sku || (Object.hasOwn(codes, t) ? codes[t] : null);
  stop(); navigator.vibrate?.(80);
  if (sku) return openItem(sku);
  unknown = t; $('k-code').textContent = t; $('kq').value = ''; $('k-hits').innerHTML = ''; $('link').showModal();
}
const codeReader = new ZXing.MultiFormatReader(), canvas = document.createElement('canvas');
codeReader.setHints(new Map([[ZXing.DecodeHintType.TRY_HARDER, true], [ZXing.DecodeHintType.POSSIBLE_FORMATS, ['CODE_128', 'CODE_39', 'CODE_93', 'EAN_13', 'EAN_8', 'UPC_A', 'UPC_E', 'ITF', 'CODABAR', 'DATA_MATRIX'].map(f => ZXing.BarcodeFormat[f])]]));
function read(src, w, h) {                        // text of the code in the picture, or null
  const k = Math.min(1, 1280 / Math.max(w, h)); canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  const x = canvas.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, canvas.width, canvas.height);
  const p = x.getImageData(0, 0, canvas.width, canvas.height), qr = jsQR(p.data, p.width, p.height);
  if (qr?.data) return qr.data;                   // jsQR for QR: ZXing misses large, sharp ones. ZXing for line barcodes.
  try { return codeReader.decodeWithState(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(canvas)))).getText(); } catch { return null; }
}
async function start() {
  if (!navigator.mediaDevices?.getUserMedia) return toast(['The camera cannot open here. Use "Take a Photo"', 'เปิดกล้องไม่ได้ในหน้านี้ ใช้ "ถ่ายรูปโค้ดแทน"', 'ဤနေရာတွင် ကင်မရာ ဖွင့်၍ မရပါ။ "ဓာတ်ပုံရိုက်ရန်" ကို သုံးပါ']);
  stop(); const run = scan = { stream: null }, v = $('video');
  v.hidden = $('close').hidden = false; $('idle').hidden = true;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
    if (scan !== run) return s.getTracks().forEach(t => t.stop());
    run.stream = v.srcObject = s; await v.play();
    const tick = () => { if (scan !== run) return; const t = v.videoWidth ? read(v, v.videoWidth, v.videoHeight) : null; t ? found(t) : setTimeout(tick, 120); }; tick();
  } catch (e) { if (scan === run) { stop(); toast(e.name === 'NotFoundError' ? ['No camera found', 'ไม่พบกล้องในเครื่องนี้', 'ကင်မရာ မတွေ့ပါ'] : ['The camera is not available. Use "Take a Photo", or open in Chrome / Safari', 'กล้องใช้ไม่ได้ที่นี่ ใช้ "ถ่ายรูปโค้ดแทน" หรือเปิดใน Chrome / Safari', 'ကင်မရာ သုံး၍ မရပါ။ "ဓာတ်ပုံရိုက်ရန်" ကို သုံးပါ သို့မဟုတ် Chrome / Safari တွင် ဖွင့်ပါ']); } }
}
function stop() { scan?.stream?.getTracks().forEach(t => t.stop()); scan = null; $('video').srcObject = null; $('video').hidden = $('close').hidden = true; $('idle').hidden = false; }
$('photo').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; const u = URL.createObjectURL(f), im = new Image();
  try { im.src = u; await im.decode(); const t = read(im, im.naturalWidth, im.naturalHeight); if (!t) throw 0; found(t); } catch { toast(['Cannot read the code. Move closer and keep it sharp', 'อ่านโค้ดในรูปไม่ได้ ถ่ายใกล้ขึ้นและให้โค้ดชัด', 'ကုဒ်ကို ဖတ်၍ မရပါ။ ပိုနီးကပ်၍ ကြည်လင်စွာ ရိုက်ပါ']); } finally { URL.revokeObjectURL(u); }
};

// Handheld scanners type the code like a keyboard, very fast, then press Enter. e.code is the physical key,
// so a code still reads right when the keyboard is set to Thai.
let burst = '', last = 0, before = null;
const typed = e => e.key.length === 1 && e.key.charCodeAt(0) < 128 ? e.key : /^Key[A-Z]$/.test(e.code) ? (e.shiftKey ? e.code[3] : e.code[3].toLowerCase()) : /^(Digit|Numpad)\d$/.test(e.code) ? e.code.slice(-1) : { Minus: e.shiftKey ? '_' : '-', NumpadSubtract: '-', Slash: '/', Period: '.', Space: ' ' }[e.code] || '';
document.addEventListener('keydown', e => {
  if (!me?.active || e.ctrlKey || e.altKey || e.metaKey || e.key === 'Shift' || e.key === 'CapsLock') return;
  const gap = e.timeStamp - last; last = e.timeStamp;
  if (e.key === 'Enter' || e.key === 'Tab') {
    const code = burst, was = before; burst = ''; before = null;
    if (code.length >= 5 && gap < 60) {
      e.preventDefault(); e.stopPropagation(); if (was) was.el.value = was.value;   // take the code back out of the field it landed in
      if (document.querySelector('dialog[open]')) { calc(); return toast(['Close this page first, then scan again', 'ปิดหน้านี้ก่อน แล้วสแกนใหม่', 'ဤစာမျက်နှာကို ပိတ်ပြီး ပြန်စကန်ဖတ်ပါ']); }
      $('find').value = ''; drawHits(); found(code);
    } else if (e.key === 'Enter' && e.target === $('find') && e.target.value.trim()) {   // Android scanners that fill the box without key presses
      e.preventDefault(); const t = e.target.value.trim(), l = items.filter(match(t));
      if (items.some(i => i.sku === t.toUpperCase()) || Object.hasOwn(codes, t)) { e.target.value = ''; drawHits(); found(t); } else if (l.length === 1) openItem(l[0].sku);
    }
    return;
  }
  const c = typed(e); if (!c) { burst = ''; return; }
  if (gap > 60 || !burst) { burst = ''; const el = e.target; before = el.matches?.('input:not([type=checkbox]):not([type=file])') ? { el, value: el.value } : null; }
  burst += c;
}, true);

// Files
async function save(filename, blob) {
  if (downloads) { try { await downloads.save({ filename, data: blob }); } catch (e) { if (e.code !== 'declined') toast(['Cannot save the file here. Open in a browser', 'บันทึกไฟล์ไม่ได้ในหน้านี้ ลองเปิดในเบราว์เซอร์', 'ဤနေရာတွင် ဖိုင်သိမ်း၍ မရပါ။ ဘရောက်ဇာတွင် ဖွင့်ပါ']); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9999);
}
const labelItems = () => items.filter(match($('lq').value)).filter(i => !$('lstock').checked || i.balance > 0);
function drawLabels() { const l = labelItems(); $('pdf').innerHTML = two('Create PDF', `สร้างป้าย ${fmt(l.length)} รายการ`, 'PDF ထုတ်ရန်'); $('pdf').disabled = !l.length; $('lprev').innerHTML = l.map(line).join('') || none; }
function pdf() {
  const d = new jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  labelItems().forEach((i, n) => {
    if (n && n % 21 === 0) d.addPage(); const k = n % 21, x = 7 + k % 3 * 66, y = 15 + Math.floor(k / 3) * 38.1;
    const q = qrcode(0, 'M'); q.addData(i.sku); q.make(); const c = q.getModuleCount(), s = 25 / c; d.setFillColor(0);
    for (let r = 0; r < c; r++) for (let t = 0; t < c; t++) if (q.isDark(r, t)) d.rect(x + 3 + t * s, y + 3 + r * s, s + .02, s + .02, 'F');
    d.setFont('helvetica', 'bold'); d.setFontSize(9); d.text(i.sku, x + 3, y + 33);
    d.setFont('helvetica', 'normal'); d.setFontSize(8); d.text(d.splitTextToSize(i.description, 31).slice(0, 5), x + 30, y + 7); d.setFontSize(7); d.text(d.splitTextToSize(i.customer || '', 31).slice(0, 1), x + 30, y + 27);
  });
  save('sm-qr-labels.pdf', d.output('blob'));
}
async function drawUsers() {
  try { $('users').innerHTML = (await store.users()).map(u => `<li class="user" data-id="${esc(u.id)}"><label>${esc(u.email)}<input value="${esc(u.name)}" aria-label="Name"></label><label>${two('Role', 'สิทธิ์', 'ခွင့်ပြုချက်')}<select><option value="off">Off · ปิด · ပိတ်</option>${[['staff', 'Storekeeper · พนักงานสโตร์ · စတိုထိန်း'], ['manager', 'Manager · ผู้จัดการ · မန်နေဂျာ'], ['admin', 'Store Admin · แอดมินสโตร์ · စတိုအက်ဒမင်']].map(([r, t]) => `<option value="${r}" ${u.active && u.role === r ? 'selected' : ''}>${t}</option>`).join('')}</select></label><button>${two('Save', 'บันทึก', 'သိမ်းရန်')}</button></li>`).join(''); } catch (e) { toast(why(e)); }
}

// Events
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.dir) setDir(b.dataset.dir); else if (b.dataset.v) show(b.dataset.v);
  else if (b.dataset.sku) b.closest('#k-hits') ? linkTo(b.dataset.sku) : openItem(b.dataset.sku);
  else if (b.dataset.undo) undo(b); else if ('cat' in b.dataset) { cat = b.dataset.cat; drawItems(); }
});
async function linkTo(sku) { try { await store.link(unknown, sku); codes[unknown] = sku; $('link').close(); toast(['Code linked', 'ผูกโค้ดแล้ว', 'ကုဒ် ချိတ်ဆက်ပြီးပါပြီ']); openItem(sku); } catch (e) { toast(why(e)); } }
async function undo(b) {
  if (armed !== b) { if (armed) armed.innerHTML = two('Reverse', 'ทำรายการกลับ', 'ပြန်ဖျက်ရန်'); armed = b; b.innerHTML = two('Tap again to confirm', 'กดอีกครั้งเพื่อยืนยัน', 'အတည်ပြုရန် ထပ်နှိပ်ပါ'); return; }
  b.disabled = true; b.mid ||= newId();
  try { await post({ id: b.mid, sku: cur.sku, reverses: b.dataset.undo }); bal(); calc(); toast(['Reversed', 'ทำรายการกลับแล้ว', 'ပြန်ဖျက်ပြီးပါပြီ']); await drawCard(); } catch (e) { b.disabled = false; $('err').innerHTML = say(why(e)); toast(why(e)); }
}
$('move').onsubmit = e => {                          // first show what will be saved, in full
  e.preventDefault(); calc(); if (!dir || $('save').disabled || !$('sure').hidden) return; const n = qty(), w = dir === 'IN' ? 'รับเข้า' : 'จ่ายออก'; $('err').textContent = '';
  const en = dir === 'IN' ? 'Receive' : 'Issue'; const my = dir === 'IN' ? 'အဝင်' : 'အထွက်'; $('s-dir').innerHTML = two(en, w, my); $('s-item').innerHTML = `<b>${esc(cur.description)}</b><span>${esc(cur.type_size || '')}</span><span>${esc(cur.sku)}</span>`; $('s-qty').textContent = `${fmt(n)} pcs.`; $('s-how').textContent = how(); $('s-lot').textContent = [$('lot').value.trim() && `Lot ${$('lot').value.trim()}`, dir === 'OUT' && $('boss').value.trim() && `Approved by ${$('boss').value.trim()}`].filter(Boolean).join(' · '); $('s-twice').innerHTML = twice(); $('s-bal').innerHTML = change(); $('yes').innerHTML = two('Confirm ' + en, 'ยืนยัน' + w, my + ' အတည်ပြုရန်');
  $('entry').hidden = true; $('sure').hidden = false; $('sure').focus({ preventScroll: true }); $('item').scrollTop = 0;                          // not on the button: a stray Enter must not save
};
$('edit').onclick = () => { $('sure').hidden = true; $('entry').hidden = false; };
$('yes').onclick = async () => {
  const n = qty(), d = dir; $('yes').disabled = true; $('err').textContent = '';
  const v = i => $(i).closest('label').hidden ? '' : $(i).value.trim(), body = { sku: cur.sku, dir, qty: n, doc_no: v('doc'), lot: v('lot'), car_no: v('car'), approved_by: v('boss'), shift: v('shift'), note: v('note') };
  const same = JSON.stringify(body); if (pending?.same !== same) pending = { same, id: newId() };   // same id on a retry, so it cannot count twice
  try { await post({ id: pending.id, ...body }); const next = single(), shift = $('shift').value; $('move').reset(); bal(); $('sure').hidden = true; const got = `${body.lot ? `Lot ${body.lot} · ` : ''}${fmt(n)}`; toast(d === 'IN' ? [`Received ${got} pcs.`, `รับเข้า ${got} ชิ้นแล้ว`, `${got} ခု လက်ခံပြီးပါပြီ`] : [`Issued ${got} pcs.`, `จ่ายออก ${got} ชิ้นแล้ว`, `${got} ခု ထုတ်ပေးပြီးပါပြီ`]); $('item').scrollTop = 0; await drawCard(); if (!cur) return; setDir(next ? 'IN' : null); if (next) $('shift').value = shift; if (next) $('lot').focus({ preventScroll: true }); }
  catch (x) { $('err').innerHTML = say(why(x)); try { await fresh(); bal(); } catch {} calc(); $('s-bal').innerHTML = change(); }
  finally { $('yes').disabled = false; }
};
const bump = k => () => { const n = int('pal') || 0; $('pal').value = Math.max(0, n + k); calc(); }; $('less').onclick = bump(-1); $('more').onclick = bump(1);
$('odd').onclick = () => { oddOpen(true); if (single()) $('pal').value = ''; calc(); $('loose').focus(); };
$('move').oninput = calc; $('open').onclick = start; $('close').onclick = stop; $('find').oninput = drawHits;
// Workflow page: the steps as the app really works. [picture, heading, what to do], each in English, Thai, Myanmar.
const PIC = {
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"/>',
  in: '<path d="M12 3v11M7.5 9.5 12 14l4.5-4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>', out: '<path d="M12 14V3M7.5 7.5 12 3l4.5 4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  type: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>', check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5.5-6"/>', doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', back: '<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3"/>',
};
const SCAN = ['scan', ['Scan the QR code', 'สแกน QR', 'QR ကို စကန်ဖတ်ပါ'], ['On the Product Card, with the phone or the handheld scanner', 'บน Product Card ใช้มือถือหรือเครื่องสแกน', 'Product Card ပေါ်ရှိ QR ကို ဖုန်း သို့မဟုတ် စကန်နာဖြင့်']];
const FLOW = [
  ['IN', ['Receive', 'รับเข้า', 'အဝင်'], [
    ['doc', ['Get the Finished Goods Transfer', 'รับเอกสาร Finished Goods Transfer', 'Finished Goods Transfer စာရွက် ယူပါ'], ['From Production. Check that it matches the pallet', 'จาก Production แล้วเทียบกับของบนพาเลทให้ตรง', 'ထုတ်လုပ်ရေးဌာနမှ။ ပါလက်နှင့် ကိုက်ညီမှု စစ်ပါ']], SCAN,
    ['in', ['Tap Receive (+)', 'กด Receive (+)', 'Receive (+) ကို နှိပ်ပါ'], ['The green button', 'ปุ่มสีเขียว', 'အစိမ်းရောင် ခလုတ်']],
    ['type', ['Enter the Lot No.', 'ใส่เลข Lot', 'Lot အမှတ် ထည့်ပါ'], ['One Lot at a time. Check the quantity', 'ทีละ 1 Lot แล้วดูจำนวนให้ตรง', 'တစ်ကြိမ်လျှင် Lot တစ်ခု။ အရေအတွက်ကို စစ်ပါ']],
    ['check', ['Review, then Confirm', 'ตรวจสอบ แล้วกดยืนยัน', 'စစ်ဆေးပြီး အတည်ပြုပါ'], ['The stock goes up', 'ยอดในคลังเพิ่มขึ้น', 'လက်ကျန် တိုးလာမည်']]]],
  ['OUT', ['Issue', 'จ่ายออก', 'အထွက်'], [
    ['doc', ['Get the GIN / STN', 'รับเอกสาร GIN / STN', 'GIN / STN စာရွက် ယူပါ'], ['Pick the product it names', 'หยิบสินค้าให้ตรงกับเอกสาร', 'စာရွက်ပါ ပစ္စည်းကို ယူပါ']], SCAN,
    ['out', ['Tap Issue (−)', 'กด Issue (−)', 'Issue (−) ကို နှိပ်ပါ'], ['The red button', 'ปุ่มสีแดง', 'အနီရောင် ခလုတ်']],
    ['type', ['Enter the pallets', 'ใส่จำนวนพาเลท', 'ပါလက် အရေအတွက် ထည့်ပါ'], ['Then GIN / STN No., Vehicle No. and who approved it', 'แล้วใส่เลขที่เอกสาร ทะเบียนรถ และ Store Admin ผู้อนุมัติ', 'ပြီးလျှင် စာရွက်အမှတ်၊ ယာဉ်အမှတ်နှင့် ခွင့်ပြုသူ ထည့်ပါ']],
    ['check', ['Review, then Confirm', 'ตรวจสอบ แล้วกดยืนยัน', 'စစ်ဆေးပြီး အတည်ပြုပါ'], ['The stock goes down', 'ยอดในคลังลดลง', 'လက်ကျန် လျော့သွားမည်']]]],
  ['FIX', ['Entered it wrong?', 'บันทึกผิด?', 'မှားထည့်မိပါသလား?'], [
    ['scan', ['Open the product', 'เปิดสินค้านั้น', 'ပစ္စည်းကို ဖွင့်ပါ'], ['Scan it again or search', 'สแกนอีกครั้งหรือค้นหา', 'ပြန်စကန်ဖတ်ပါ သို့မဟုတ် ရှာပါ']],
    ['list', ['Find the entry', 'หารายการที่ผิด', 'မှားသော စာရင်းကို ရှာပါ'], ['In the Stock Card, lower on the page', 'ในสต็อกการ์ด ด้านล่างของหน้า', 'စာမျက်နှာအောက်ပိုင်း စတော့ကတ်တွင်']],
    ['back', ['Tap Reverse twice', 'กด Reverse 2 ครั้ง', 'Reverse ကို ၂ ကြိမ် နှိပ်ပါ'], ['Then enter it again correctly', 'แล้วบันทึกใหม่ให้ถูก', 'ပြီးလျှင် မှန်ကန်စွာ ပြန်ထည့်ပါ']]]],
];
$('flow').innerHTML = FLOW.map(([k, name, steps]) => `<section class="lane ${k}"><h3>${two(...name)}</h3><ol>${steps.map(([pic, head, what], n) => `<li><span class="pic"><svg viewBox="0 0 24 24" aria-hidden="true">${PIC[pic]}</svg></span><div><b><span class="no">${n + 1}.</span> ${two(...head)}</b><p>${two(...what)}</p></div></li>`).join('')}</ol></section>`).join('') + `<button type="button" class="main">${two('Start Scanning', 'เริ่มสแกน', 'စကန် စတင်ရန်')}</button>`;
$('flow').querySelector('button').onclick = () => show('scan');
// Company logo and name in the bar: only where config.js gives them (the public code carries neither).
if (window.CONFIG.COMPANY) { $('company').textContent = window.CONFIG.COMPANY; $('company').hidden = false; document.documentElement.classList.add('named'); }
if (window.CONFIG.DESIGNER) { $('credit').innerHTML = `${two('Designed by', 'ออกแบบโดย', 'ဒီဇိုင်းရေးဆွဲသူ')}<b>${esc(window.CONFIG.DESIGNER)}</b>`; $('credit').hidden = false; }
if (window.CONFIG.LOGO) { $('logo').onload = () => { $('logo').hidden = false; }; $('logo').src = window.CONFIG.LOGO; }
// Day / night: follows the device until someone picks; the pick is kept on this device.
const device = matchMedia('(prefers-color-scheme: dark)'), night = () => (document.documentElement.dataset.theme || (device.matches ? 'dark' : 'light')) === 'dark';
function drawTheme() { const n = night(), b = $('theme'); b.classList.toggle('night', n); b.title = n ? 'Day mode · โหมดกลางวัน · နေ့မုဒ်' : 'Night mode · โหมดกลางคืน · ညမုဒ်'; b.setAttribute('aria-label', b.title); }
$('theme').onclick = () => { const t = night() ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('theme', t); } catch {} drawTheme(); };
device.addEventListener('change', drawTheme); drawTheme();
$('i-close').onclick = () => $('item').close(); $('item').onclose = () => { if ($('item').open) return; cur = null; if ('sku' in here()) address(PAGES[view][0], true, true); document.title = `${PAGES[view][1]} · Finished Goods Stock`; drawHits(); if (view !== 'scan') ({ items: drawStock, log: drawLog, label: drawLabels })[view]?.(); };
$('k-close').onclick = () => $('link').close(); $('kq').oninput = () => $('k-hits').innerHTML = $('kq').value.trim() ? items.filter(match($('kq').value)).slice(0, 20).map(line).join('') || none : '';
$('q').oninput = $('cust').onchange = $('size').onchange = $('instock').onchange = drawItems; $('lq').oninput = $('lstock').onchange = drawLabels; $('pdf').onclick = pdf;
// Excel files: what is on the page now, all transactions, or one product's stock card. The library loads on first use.
let excel; const loadExcel = () => excel ??= new Promise((yes, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'; s.onload = () => yes(window.ExcelJS); s.onerror = () => { excel = null; s.remove(); no(Error('EXCEL')); }; document.head.append(s); });
const day = d => new Date(d + 'T00:00:00Z');
const COL = {
  date: [['Date', 'วันที่', 'ရက်စွဲ'], 12, 'dd/mm/yyyy'], product: [['Product', 'สินค้า', 'ကုန်ပစ္စည်း'], 38], sku: [['Code', 'รหัส', 'ကုဒ်'], 20], size: [['Size', 'ขนาด', 'အရွယ်အစား'], 24], customer: [['Customer', 'ลูกค้า', 'ဖောက်သည်'], 20], group: [['Group', 'กลุ่ม', 'အုပ်စု'], 13],
  pack: [['Pcs. per pallet', 'ชิ้นต่อพาเลท', 'ပါလက်တစ်ခုလျှင် (ခု)'], 19, '#,##0'], pallets: [['Full pallets', 'พาเลทเต็ม', 'ပါလက် အပြည့်'], 15, '#,##0'], loose: [['Loose (pcs.)', 'เศษ (ชิ้น)', 'အပို (ခု)'], 12, '#,##0'], balance: [['Balance (pcs.)', 'คงเหลือ (ชิ้น)', 'လက်ကျန် (ခု)'], 15, '#,##0', 1],
  in: [['In', 'รับ', 'အဝင်'], 12, '#,##0', 1], out: [['Out', 'จ่าย', 'အထွက်'], 12, '#,##0', 1], after: [['Balance', 'คงเหลือ', 'လက်ကျန်'], 13, '#,##0'], doc: [['Document No.', 'เลขที่เอกสาร', 'စာရွက်စာတမ်း အမှတ်'], 18], lot: [['Lot No.', 'เลข Lot', 'Lot အမှတ်'], 12],
  car: [['Vehicle No.', 'ทะเบียนรถ', 'ယာဉ်အမှတ်'], 14], shift: [['Shift', 'กะ', 'အဆိုင်း'], 14], approved: [['Approved by', 'ผู้อนุมัติ', 'ခွင့်ပြုသူ'], 18], note: [['Remark', 'หมายเหตุ', 'မှတ်ချက်'], 28], by: [['Recorded by', 'ผู้บันทึก', 'မှတ်တမ်းတင်သူ'], 16],
};
const moveRow = (m, i = {}) => ({ date: day(m.move_date), product: i.description, sku: m.sku, customer: i.customer, in: m.dir === 'IN' ? +m.qty : null, out: m.dir === 'OUT' ? +m.qty : null, after: +m.balance_after, doc: m.doc_no, lot: m.lot, car: m.car_no, shift: m.shift, approved: m.approved_by, note: [m.reverses && 'Reversal', m.note].filter(Boolean).join(' · '), by: m.by_name || (m.source === 'app' ? '' : 'Excel') });
async function book(file, title, sub, keys, rows) {
  const X = await loadExcel(), wb = new X.Workbook(), ws = wb.addWorksheet(title, { views: [{ state: 'frozen', ySplit: 5 }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '5:5', margins: { left: .4, right: .4, top: .5, bottom: .5, header: .2, footer: .2 } } });
  const now = new Date(), font = { name: 'Tahoma', size: 10 }, line = { style: 'thin', color: { argb: 'FFD5DBE1' } }, last = 5 + rows.length, end = ws.getColumn(keys.length).letter;
  ws.columns = keys.map(k => ({ key: k, width: COL[k][1] }));
  [[CONFIG.COMPANY || '', 11], [title, 16], [[sub, `As of ${today().split('-').reverse().join('/')} ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`].filter(Boolean).join(' · '), 10]].forEach(([t, size], n) => { const c = ws.getCell(n + 1, 1); c.value = t; c.font = { ...font, size, bold: n < 2 }; });
  const sums = keys.filter(k => COL[k][3]); if (rows.length && sums.length) { const r = ws.getRow(4); keys.forEach((k, n) => { if (COL[k][3]) { const L = ws.getColumn(n + 1).letter, c = r.getCell(n + 1); c.value = { formula: `SUBTOTAL(109,${L}6:${L}${last})`, result: rows.reduce((a, x) => a + (x[k] || 0), 0) }; c.numFmt = '#,##0'; c.font = { ...font, bold: true }; } }); const n = keys.findIndex(k => COL[k][3]); if (n) { r.getCell(n).value = 'Total'; r.getCell(n).font = { ...font, bold: true }; r.getCell(n).alignment = { horizontal: 'right' }; } }
  const head = ws.getRow(5); head.height = 52; keys.forEach((k, n) => { const c = head.getCell(n + 1); c.value = COL[k][0].join('\n'); c.font = { ...font, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D2D3E' } }; c.alignment = { wrapText: true, vertical: 'middle', horizontal: COL[k][2]?.startsWith('#') ? 'right' : 'left' }; });
  for (const x of rows) { const r = ws.addRow(keys.map(k => x[k] === '' || x[k] == null ? null : x[k])); keys.forEach((k, n) => { const c = r.getCell(n + 1); c.font = font; c.border = { bottom: line }; if (COL[k][2]) c.numFmt = COL[k][2]; if (k === 'date') c.alignment = { horizontal: 'left' }; }); }
  ws.autoFilter = `A5:${end}${last}`;
  await save(`${file}-${today()}.xlsx`, new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
const EXPORT = {
  items() {
    const f = [cat, $('cust').value, $('size').value && $('size').selectedOptions[0].textContent, $('q').value.trim() && `"${$('q').value.trim()}"`, $('instock').checked && 'In stock only'].filter(Boolean).join(' · ');
    return book('Finished-Goods-Inventory', 'Finished Goods Inventory', f, ['product', 'sku', 'size', 'customer', 'group', 'pack', 'pallets', 'loose', 'balance'], shown.map(i => { const p = i.pack_size > 0 ? +i.pack_size : 0, n = p ? Math.floor(i.balance / p) : null; return { product: i.description, sku: i.sku, size: i.type_size, customer: i.customer, group: i.category, pack: p || null, pallets: n, loose: p ? i.balance - n * p : null, balance: +i.balance }; }));
  },
  async log() {      // Receive or Issue alone leaves out the columns that belong to the other
    const by = Object.fromEntries(items.map(i => [i.sku, i])), l = (await store.every()).filter(m => !way || m.dir === way), skip = { IN: ['out', 'car', 'approved'], OUT: ['in', 'shift'] }[way] || [], name = { IN: 'Receive', OUT: 'Issue' }[way] || 'Transaction History';
    return book(name.replace(' ', '-'), name, '', ['date', 'product', 'sku', 'customer', 'in', 'out', 'after', 'doc', 'lot', 'car', 'shift', 'approved', 'note', 'by'].filter(k => !skip.includes(k)), l.map(m => moveRow(m, by[m.sku])));
  },
  async card() { const i = cur, l = await store.every(i.sku); return book(`Stock-Card-${i.sku}`, 'Stock Card', [i.description, i.sku, i.type_size, i.customer].filter(Boolean).join(' · '), ['date', 'in', 'out', 'after', 'doc', 'lot', 'car', 'shift', 'approved', 'note', 'by'], [{ after: +i.opening, note: 'Opening' }, ...l.map(m => moveRow(m))]); },
};
$('ways').onclick = e => { const b = e.target.closest('button'); if (b) { way = b.dataset.way; drawRows(); } };
all('[data-xls]').forEach(b => b.onclick = async () => { b.disabled = true; try { await EXPORT[b.dataset.xls](); } catch (e) { toast(why(e)); } finally { b.disabled = false; } });
$('users').onclick = async e => { const li = e.target.closest('button')?.closest('li'); if (!li) return; const r = li.querySelector('select').value; try { await store.setUser({ id: li.dataset.id, name: li.querySelector('input').value.trim(), role: r === 'off' ? 'staff' : r, active: r !== 'off' }); toast(['Saved', 'บันทึกแล้ว', 'သိမ်းပြီးပါပြီ']); } catch (x) { toast(why(x)); } };
$('login').onsubmit = async e => { e.preventDefault(); try { await store.login($('email').value, $('password').value); $('password').value = ''; boot(); } catch (x) { toast(why(x)); } };
$('github').onclick = () => store.github().catch(x => toast(why(x)));
const out = async () => { await store.logout(); location.reload(); }; $('logout1').onclick = out; $('who').onclick = out;
$('reset').onclick = () => { const b = $('reset'); if (b.dataset.sure) { store.reset(); location.reload(); } else { b.dataset.sure = 1; b.innerHTML = two('Tap again to clear', 'กดอีกครั้งเพื่อล้าง', 'ဖျက်ရန် ထပ်နှိပ်ပါ'); } };
document.addEventListener('visibilitychange', async () => { if (document.hidden) stop(); else if (cloud && me?.active) { try { await fresh(); if (cur) { bal(); calc(); drawCard(); } } catch {} } });

// Signed in, "Approved by" is chosen from the Store Admins' names; with no names to offer it stays a box to type in.
async function drawBosses() {
  let l = []; try { l = await store.approvers(); } catch {} if (!l.length) return;
  const s = document.createElement('select'); s.id = 'boss'; s.innerHTML = '<option value="">None · ไม่ระบุ · မသတ်မှတ်</option>' + l.map(n => `<option>${esc(n)}</option>`).join(''); $('boss').replaceWith(s);
}
async function boot() {
  $('loading').hidden = false; $('login').hidden = true;
  try {
    me = await store.start(); if (!me) { $('login').hidden = false; return; }
    if (cloud) { $('who').hidden = false; $('who').innerHTML = `${esc(me.name)}<small>${flat('Sign Out', 'ออก', 'ထွက်ရန်')}</small>`; }
    if (!me.active) { $('wait').hidden = false; return; }
    await fresh(); if (cloud) drawBosses(); $('trial').hidden = cloud; document.querySelector('nav').hidden = $('menu').hidden = false; document.querySelector('[data-v=users]').hidden = me.role !== 'admin';
    setDir(null); show('scan', true); follow();
  } catch (e) { toast(why(e)); $('loading').innerHTML = two('Could not load the data. Refresh to try again', 'โหลดข้อมูลไม่สำเร็จ รีเฟรชเพื่อลองใหม่', 'ဒေတာ ဖွင့်၍ မရပါ။ Refresh လုပ်ပြီး ထပ်ကြိုးစားပါ'); return; }
  finally { if (me !== undefined) $('loading').hidden = true; }
}
$('github').hidden = !CONFIG.GITHUB_LOGIN; boot(); window.claude?.use?.('downloads').then(d => downloads = d);
}
