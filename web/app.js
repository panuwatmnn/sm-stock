{
const $ = i => document.getElementById(i), all = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), fmt = n => Number(n).toLocaleString('en-US');
let reset = /[#&]type=recovery(&|$)/.test(location.hash), badLink = !reset && /[#&]error(_code)?=/.test(location.hash);      // opened from the link in a password email; read before the sign-in library clears it
const cloud = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY), store = cloud ? new CloudStore() : new TrialStore();
const two = (en, th, my) => `${esc(en)}<i class="th">${esc(th)}</i><i class="my" lang="my">${esc(my)}</i>`;      // every text: English, Thai, Myanmar
const say = m => Array.isArray(m) ? two(...m) : esc(m), flat = (...m) => m.join(' · ');
const MSG = {
  ISSUED: ['These goods were already issued. Correct or cancel the issue first', 'ของที่รับเข้านี้ถูกจ่ายออกไปแล้ว ยอดจะติดลบ ให้แก้หรือยกเลิกรายการจ่ายออกก่อน', 'ဤပစ္စည်းကို ထုတ်ပေးပြီးပါပြီ။ အထွက်စာရင်းကို အရင် ပြင်ပါ သို့မဟုတ် ပယ်ဖျက်ပါ'],
  NOT_ENOUGH: ['Not enough stock', 'ยอดคงเหลือไม่พอจ่าย', 'လက်ကျန် မလုံလောက်ပါ'], NOT_ALLOWED: ['This account has no permission', 'บัญชีนี้ไม่มีสิทธิ์', 'ဤအကောင့်တွင် ခွင့်ပြုချက် မရှိပါ'],
  ALREADY_REVERSED: ['Already corrected', 'รายการนี้ถูกแก้ไขไปแล้ว', 'ဤစာရင်းကို ပြင်ပြီးပါပြီ'], BAD_REVERSE: ['This entry cannot be corrected', 'รายการนี้แก้ไขไม่ได้', 'ဤစာရင်းကို ပြင်၍ မရပါ'],
  BAD_QTY: ['Invalid quantity', 'จำนวนไม่ถูกต้อง', 'အရေအတွက် မမှန်ပါ'], CODE_USED: ['This code belongs to another product', 'โค้ดนี้ผูกกับสินค้าอื่นแล้ว', 'ဤကုဒ်ကို အခြားပစ္စည်းတွင် သုံးထားပါသည်'],
  LOGIN: ['Sign-in failed. Check the email and password', 'เข้าสู่ระบบไม่สำเร็จ ตรวจอีเมลและรหัสผ่าน', 'ဝင်ရောက်၍ မရပါ။ အီးမေးလ်နှင့် စကားဝှက်ကို စစ်ပါ'], SAVE: ['This browser cannot save data', 'เบราว์เซอร์นี้บันทึกข้อมูลไม่ได้', 'ဤဘရောက်ဇာတွင် ဒေတာ သိမ်း၍ မရပါ'],
  NOT_CONFIRMED: ['This email is not confirmed yet. Tell the Store Admin', 'บัญชีนี้ยังไม่ได้ยืนยันอีเมล แจ้ง Store Admin', 'ဤအီးမေးလ်ကို အတည်မပြုရသေးပါ။ Store Admin ကို ပြောပါ'],
  NO_MAIL: ['The email could not be sent. Tell the Store Admin', 'ส่งอีเมลไม่สำเร็จ แจ้ง Store Admin', 'အီးမေးလ် ပို့၍ မရပါ။ Store Admin ကို ပြောပါ'], TOO_MANY: ['Too many requests. Wait a while and try again', 'ขอบ่อยเกินไป รอสักพักแล้วลองใหม่', 'အကြိမ်များလွန်းသည်။ ခဏစောင့်ပြီး ထပ်ကြိုးစားပါ'],
  BAD_LINK: ['This link has expired or was already used. Ask for a new one', 'ลิงก์นี้หมดอายุหรือใช้ไปแล้ว ขอลิงก์ใหม่ได้เลย', 'ဤလင့်ခ် သက်တမ်းကုန်သွားပြီ သို့မဟုတ် သုံးပြီးပါပြီ။ လင့်ခ်အသစ် တောင်းပါ'],
  BAD_MADE: ['The production date is after today', 'วันที่ผลิตเป็นวันในอนาคต', 'ထုတ်လုပ်သည့်ရက်သည် ယနေ့ထက် နောက်ကျနေသည်'], 'Could not find the function': ['The database needs its update first. Tell the Store Admin', 'ต้องอัปเดตฐานข้อมูลใน Supabase ก่อน แจ้ง Store Admin', 'ဒေတာဘေ့စ်ကို အရင် အပ်ဒိတ်လုပ်ရမည်။ Store Admin ကို ပြောပါ'],
  WRONG_PASS: ['The current password is not correct', 'รหัสผ่านเดิมไม่ถูกต้อง', 'လက်ရှိ စကားဝှက် မမှန်ပါ'], SAME_PASS: ['Use a password different from the current one', 'รหัสผ่านใหม่ต้องไม่ซ้ำกับของเดิม', 'လက်ရှိ စကားဝှက်နှင့် မတူသည်ကို သုံးပါ'],
  WEAK_PASS: ['Too easy to guess. Use 8 characters or more, with letters and numbers', 'เดาง่ายเกินไป ใช้ 8 ตัวขึ้นไป มีทั้งตัวอักษรและตัวเลข', 'ခန့်မှန်းရ လွယ်လွန်းသည်။ စာလုံးနှင့် ဂဏန်းပါသော ၈ လုံးနှင့်အထက် သုံးပါ'], NOT_SAME: ['The two new passwords are not the same', 'รหัสผ่านใหม่สองช่องไม่ตรงกัน', 'စကားဝှက်အသစ် နှစ်ခု မတူပါ'],
  DUP_LOT: ['This Lot was already received', 'Lot นี้รับเข้าไปแล้ว', 'ဤ Lot ကို လက်ခံပြီးပါပြီ'], NO_REASON: ['Choose the reason', 'เลือกเหตุผลที่แก้', 'အကြောင်းရင်းကို ရွေးပါ'],
  OLD_COUNT: ['This product was counted again later. Use the latest count', 'สินค้านี้มีการนับใหม่แล้ว ให้ใช้ครั้งล่าสุด', 'ဤပစ္စည်းကို ထပ်မံ ရေတွက်ပြီးပါပြီ။ နောက်ဆုံး ရေတွက်မှုကို သုံးပါ'], NO_DIFF: ['The count is the same as the system', 'ยอดตรงกันอยู่แล้ว', 'လက်ကျန် တူညီပြီးသား'],
  'Could not find the table': ['The database needs its update first. Tell the Store Admin', 'ต้องอัปเดตฐานข้อมูลใน Supabase ก่อน แจ้ง Store Admin', 'ဒေတာဘေ့စ်ကို အရင် အပ်ဒိတ်လုပ်ရမည်။ Store Admin ကို ပြောပါ'],
  NOT_YOURS: ['The database needs its update first. Tell the Store Admin', 'ต้องอัปเดตฐานข้อมูลใน Supabase ก่อน แจ้ง Store Admin', 'ဒေတာဘေ့စ်ကို အရင် အပ်ဒိတ်လုပ်ရမည်။ Store Admin ကို ပြောပါ'],
  SELF: ['You cannot remove your own access', 'ลดสิทธิ์ของตัวเองไม่ได้', 'မိမိ၏ ခွင့်ပြုချက်ကို မလျှော့နိုင်ပါ'],
};
const why = e => { const k = Object.keys(MSG).find(k => String(e.message).includes(k)); return k ? MSG[k] : ['Connection failed. Try again', 'เชื่อมต่อไม่สำเร็จ ลองอีกครั้ง', 'ချိတ်ဆက်၍ မရပါ။ ထပ်ကြိုးစားပါ']; };
let me, items = [], codes = {}, dir = null, cur, pending, scan, downloads, logRows = [], cardRows = [], unknown, shown = [], way = '', cat = '', view = 'scan', fixing = null, voiding = false, fixes = [], fway = '', dups = [], olds = [], startDay, mcat = '', sumRows = [], counts = [], cway = '', cskus = null, toCount = false;

let tt; const toast = s => { const t = $('toast'); t.innerHTML = say(s); t.popover = 'manual'; t.hidePopover?.(); t.showPopover?.(); clearTimeout(tt); tt = setTimeout(() => $('toast').textContent = '', 3500); };
const match = q => { const w = q.trim().toLowerCase().split(/\s+/); return i => w.every(x => `${i.sku} ${i.old_code} ${i.description} ${i.customer} ${i.type_size}`.toLowerCase().includes(x)); };
const line = i => `<li><button data-sku="${esc(i.sku)}"><span><b>${esc(i.description)}</b><small>${esc(i.sku)} · ${esc(i.type_size)} · ${esc(i.customer)}</small></span><span class="n">${fmt(i.balance)}</span></button></li>`;
const none = `<li><p>${two('No products found', 'ไม่พบสินค้า', 'ပစ္စည်း မတွေ့ပါ')}</p></li>`;

function setDir(d) {                                // null = not chosen yet: the worker must choose every time
  dir = d; pending = null; all('[data-dir]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dir === d)); $('move').dataset.way = d || '';
  $('ask').hidden = !!d; $('entry').hidden = !d; $('sure').hidden = true; $('l-doc').hidden = $('l-car').hidden = d === 'IN'; $('made').max = today(); $('l-shift').hidden = $('l-month').hidden = d === 'OUT';
  if (d && cur) {
    unit(); const std = U.size > 0; $('l-pal').hidden = !std; $('t-many').innerHTML = two('Pallets', 'กี่พาเลท?', 'ပါလက် အရေအတွက်'); const q1 = fmt(U.size), lot = U.name === 'Lot'; $('t-pal').innerHTML = two(`1 ${U.name} = ${q1} pcs.`, `1 ${lot ? 'Lot' : 'พาเลท'} = ${q1} ชิ้น`, `1 ${lot ? 'Lot' : 'ပါလက်'} = ${q1} ခု`);
    if (!std) { oddOpen(true); $('pal').value = ''; } else if (!int('loose')) { oddOpen(false); if (d === 'IN' || !$('pal').value) $('pal').value = 1; } else if (d === 'IN') $('pal').value = '';
    $('t-loose').innerHTML = d === 'IN' || !std ? two('Quantity (pcs.)', `${d === 'IN' ? 'Lot นี้' : ''}กี่ชิ้น?`, 'အရေအတွက် (ခု)') : two('Loose (pcs.)', 'เศษ นับเป็นชิ้น', 'အပို (ခု)'); $('odd').innerHTML = d === 'IN' ? two('Other Quantity', `จำนวนไม่ใช่ ${fmt(U.size)}`, 'အခြား အရေအတွက်') : two('Add Loose Pieces', 'มีเศษไม่เต็มพาเลท', 'အပိုထည့်ရန်');
  }
  calc();
}
// Routing: #/scan #/stock #/history #/labels #/users #/item/<SKU>. After the #, so it works on any static host.
const PAGES = { scan: ['scan', 'Scan In / Out'], count: ['stockcount', 'Stock Count'], sum: ['summary', 'Summary'], month: ['monthly', 'Monthly Balance'], old: ['oldstock', 'Old Stock'], items: ['stock', 'Finished Goods Inventory'], log: ['history', 'Transaction History'], dup: ['duplicates', 'Duplicate Lots'], fix: ['corrections', 'Correction History'], flow: ['workflow', 'Workflow'], label: ['labels', 'QR Labels'], users: ['users', 'Users'], pass: ['password', 'Change Password'] };
const here = () => { let [, page, sku] = location.hash.match(/^#\/([a-z]+)(?:\/(.+))?$/) || []; try { sku = sku && decodeURIComponent(sku).toUpperCase(); } catch { sku = ''; } return page === 'item' ? { sku } : { v: Object.keys(PAGES).find(k => PAGES[k][0] === page) }; };
function address(path, replace, spare = false) {    // spare = left behind by a closed item: the next page takes its place, so Back never repeats a page
  try { if (location.hash !== '#/' + path || replace) history[replace || history.state?.spare ? 'replaceState' : 'pushState']({ spare }, '', '#/' + path); } catch {}
}
function follow() {                                 // open what the address says: first load, Back and Forward, a typed link
  if (!me?.active) return; const r = here(); if ($('link').open) $('link').close();
  if (r.sku && items.some(i => i.sku === r.sku)) { if (cur?.sku !== r.sku || !$('item').open) openItem(r.sku, true); return; }
  if ('sku' in r) toast(['No product at this link', 'ไม่พบสินค้าในลิงก์นี้', 'ဤလင့်ခ်တွင် ပစ္စည်း မတွေ့ပါ']);
  const v = r.v && (r.v !== 'users' || me.role === 'admin') && (r.v !== 'pass' || cloud) ? r.v : 'scan';
  if (v !== view || document.querySelector('.view:not([hidden])') === null) show(v, true); if (v !== r.v) address(PAGES[v][0], true);
  if ($('item').open) $('item').close();
}
addEventListener('popstate', follow);
const menu = o => { document.body.classList.toggle('menu', o); $('menu').setAttribute('aria-expanded', o); $('shade').hidden = !o; if (o) document.querySelector('nav [aria-current]')?.focus(); };   // the drawer on a phone; on a computer the menu is always open
$('menu').onclick = () => menu(!document.body.classList.contains('menu')); $('shade').onclick = () => menu(false); addEventListener('keydown', e => e.key === 'Escape' && document.body.classList.contains('menu') && (menu(false), $('menu').focus()));
function show(v, quiet) {
  if (!quiet) address(PAGES[v][0]); document.title = `${PAGES[v][1]} · Finished Goods Stock`;
  view = v; toCount = false; menu(false); stop(); all('.view').forEach(x => x.hidden = x.id !== 'v-' + v);
  all('nav button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  ({ count: drawCount, month: drawMonth, sum: drawSum, old: drawOld, items: drawStock, log: drawLog, dup: drawDups, fix: drawFixes, label: drawLabels, users: drawUsers })[v]?.(); scrollTo(0, 0);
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
  const undone = new Set(r.map(m => m.reverses).filter(Boolean)), first = m => { const o = m.corrects && r.find(x => x.id === m.corrects); return o ? first(o) : m; },      // a corrected entry counts on the day it first came in
    sum = d => r.filter(m => m.move_date === today() && m.dir === d && !m.count_id && !m.reverses && !undone.has(m.id) && !first(m).corrects && first(m).move_date === today()).reduce((a, m) => a + Number(m.qty), 0);
  $('d-in').textContent = fmt(sum('IN')); $('d-out').textContent = fmt(sum('OUT'));
}
const drawStock = () => { drawItems(); drawDay(); };
function drawHits() { const q = $('find').value; $('hits').innerHTML = q.trim() ? items.filter(match(q)).slice(0, 30).map(line).join('') || none : ''; }
// A date field in English on every phone (DD/MM/YYYY). The real field stays underneath and keeps the value.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function dress(el) {
  const base = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'), box = document.createElement('span'), b = document.createElement('button'); box.className = 'date'; b.type = 'button'; el.tabIndex = -1; el.setAttribute('aria-hidden', 'true');
  el.replaceWith(box); box.append(b, el); const paint = () => { const v = base.get.call(el); b.className = v ? '' : 'none'; b.innerHTML = `<span>${v ? v.split('-').reverse().join('/') : 'DD/MM/YYYY'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>`; };
  Object.defineProperty(el, 'value', { get: () => base.get.call(el), set: v => { base.set.call(el, v); paint(); } }); el.addEventListener('input', paint); el.addEventListener('change', paint); el.form?.addEventListener('reset', () => setTimeout(paint)); b.onclick = () => openCal(el); paint();
}
let calFor, calAt; const iso = (y, m, d) => `${y}-${String(m).padStart(2, 0)}-${String(d).padStart(2, 0)}`;
function openCal(el) { calFor = el; const [y, m] = (el.value || today()).split('-').map(Number); calAt = [y, m]; const now = +today().slice(0, 4), a = Math.min(2020, y), z = Math.max(now + 1, y); $('cal-y').innerHTML = Array.from({ length: z - a + 1 }, (_, n) => `<option>${z - n}</option>`).join(''); drawCal(); $('cal').showModal(); $('cal-days').querySelector('[aria-pressed=true],.now')?.focus(); }
function drawCal() {
  const [y, m] = calAt, first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), n = new Date(Date.UTC(y, m, 0)).getUTCDate(), min = calFor.min || '0', max = calFor.max || '9'; $('cal-m').value = m; $('cal-y').value = y;
  $('cal-days').innerHTML = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<span>${d}</span>`).join('') + '<i></i>'.repeat(first) + Array.from({ length: n }, (_, k) => { const v = iso(y, m, k + 1); return `<button type="button" data-day="${v}" aria-label="${k + 1} ${MONTHS[m - 1]} ${y}" aria-pressed="${v === calFor.value}" class="${v === today() ? 'now' : ''}" ${v < min || v > max ? 'disabled' : ''}>${k + 1}</button>`; }).join('');
  $('cal-back').disabled = $('cal-y').options.length && y === +$('cal-y').options[$('cal-y').options.length - 1].value && m === 1; $('cal-next').disabled = y === +$('cal-y').options[0].value && m === 12;
}
const setCal = v => { calFor.value = v; $('cal').close(); calFor.dispatchEvent(new Event('input', { bubbles: true })); calFor.dispatchEvent(new Event('change', { bubbles: true })); };
const turn = n => { const [y, m] = calAt, k = y * 12 + m - 1 + n; calAt = [Math.floor(k / 12), k % 12 + 1]; drawCal(); };
$('cal-m').innerHTML = MONTHS.map((m, n) => `<option value="${n + 1}">${m}</option>`).join(''); $('cal-m').onchange = $('cal-y').onchange = () => { calAt = [+$('cal-y').value, +$('cal-m').value]; drawCal(); };
$('cal-back').onclick = () => turn(-1); $('cal-next').onclick = () => turn(1); $('cal-close').onclick = () => $('cal').close(); $('cal-clear').onclick = () => setCal(''); $('cal-today').onclick = () => setCal(today());
$('cal-days').onclick = e => { const b = e.target.closest('[data-day]'); if (b) setCal(b.dataset.day); }; dress($('made'));
// Dates for the two histories, From and To.
const span = { log: null, fix: null, sum: null, count: null };
const spanText = r => !r ? '' : r.from === r.to ? mY(r.from) : `${mY(r.from)} – ${mY(r.to)}`;
function dates(id, draw) {
  const box = $(id + '-when'), field = (n, ...t) => `<label>${two(...t)}<input type="date" id="${id}-d${n}"></label>`;
  box.innerHTML = `<fieldset><legend>${two('Dates', 'ช่วงวันที่', 'ရက်စွဲ')}</legend>${field(0, 'From', 'จาก', 'မှ')}${field(1, 'To', 'ถึง', 'အထိ')}<button type="button" id="${id}-all" hidden>${two('Clear Dates', 'ล้างช่วงวันที่', 'ရက်စွဲ ဖျက်ရန်')}</button></fieldset>`;
  [0, 1].forEach(n => dress($(id + '-d' + n))); const f = n => $(id + '-d' + n), done = r => { span[id] = r; $(id + '-all').hidden = !r; box.firstChild.classList.toggle('on', !!r); draw(); };
  box.onchange = e => {
    const n = e.target === f(1) ? 1 : 0, v = e.target.value, o = f(1 - n);
    if (!v) { if (!o.value) return done(null); e.target.value = o.value; } else if (!o.value || (n ? o.value > v : o.value < v)) o.value = v;      // one date alone means that day only
    done({ from: f(0).value, to: f(1).value });
  };
  $(id + '-all').onclick = () => { f(0).value = f(1).value = ''; done(null); };
}
let logTurn = 0; async function drawLog() {
  const turn = ++logTurn, r = span.log; let l; try { l = r ? (await store.between(r.from, r.to)).reverse() : await store.recent(); } catch (e) { return toast(why(e)); }
  if (turn !== logTurn) return; logRows = l; drawRows();
}
const mark = m => m.count_id ? flat('Adjusted after a stock count', 'ปรับยอดจากการตรวจนับ', 'ရေတွက်ပြီးနောက် ညှိထားသည်') : m.reverses ? flat('Reversal', 'รายการกลับ', 'ပြန်ဖျက်စာရင်း') : m.corrects ? flat('Corrected entry', 'รายการที่แก้แล้ว', 'ပြင်ပြီး စာရင်း') : '';
function drawRows() {
  all('#ways button').forEach(b => b.setAttribute('aria-pressed', b.dataset.way === way));
  const by = Object.fromEntries(items.map(i => [i.sku, i]));
  const undone = new Set(logRows.map(m => m.reverses).filter(Boolean)); $('log-why').innerHTML = noFix(logRows);
  const rows = logRows.filter(m => !way || m.dir === way), pcs = d => fmt(rows.reduce((a, m) => a + (m.dir === d ? Number(m.qty) : 0), 0)), n = fmt(rows.length), top = 500, r = span.log, more = rows.length > top;
  $('log-sum').innerHTML = r ? `<b>${spanText(r)}</b> ` + two(`${n} entries · In ${pcs('IN')} · Out ${pcs('OUT')}${more ? `. Showing the latest ${top}; Excel has all` : ''}`, `${n} รายการ · รับ ${pcs('IN')} · จ่าย ${pcs('OUT')}${more ? ` แสดง ${top} รายการล่าสุด ครบทั้งหมดใน Excel` : ''}`, `စာရင်း ${n} ခု · အဝင် ${pcs('IN')} · အထွက် ${pcs('OUT')}${more ? `။ နောက်ဆုံး ${top} ခုသာ ပြထားသည်၊ Excel တွင် အားလုံးပါသည်` : ''}`) : two('Latest entries. Choose dates to see older ones', 'รายการล่าสุด เลือกวันที่เพื่อดูรายการเก่า', 'နောက်ဆုံး စာရင်းများ။ အဟောင်းများကြည့်ရန် ရက်စွဲ ရွေးပါ');
  $('log').innerHTML = rows.slice(0, top).map(m => `<li><button data-sku="${esc(m.sku)}"><span><b>${esc(by[m.sku]?.description || m.sku)}</b><small>${when(m)} · ${esc([mark(m), m.doc_no, lotText(m), m.by_name || (m.source !== 'app' && 'Excel')].filter(Boolean).join(' · '))}</small></span><span class="n ${m.dir}">${m.dir === 'IN' ? 'In' : 'Out'} ${fmt(m.qty)}<small>${m.dir === 'IN' ? 'รับ · အဝင်' : 'จ่าย · အထွက်'}</small></span></button>${canFix(m, undone) ? fixBtns(m, m.sku) : ''}</li>`).join('') || `<li><p>${r ? two('No entries in these dates', 'ไม่มีรายการในช่วงนี้', 'ဤရက်များတွင် စာရင်း မရှိပါ') : two('No transactions yet', 'ยังไม่มีรายการ', 'စာရင်း မရှိသေးပါ')}</p></li>`;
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
const sign = (d, n) => d === 'IN' ? Number(n) : -n;
const left = () => Number(cur.balance) - (fixing ? sign(fixing.dir, fixing.qty) : 0) + (voiding ? 0 : sign(dir, qty()));
const single = () => dir === 'IN';                  // receiving goes one Lot at a time
const mY = m => m.split('-').reverse().join('/'), lotText = m => m.lot ? `Lot ${m.lot}${m.lot_month && m.lot_month !== m.move_date.slice(0, 7) ? ` (${mY(m.lot_month)})` : ''}` : '';
const twin = () => single() ? sameLot(cardRows, $('lot').value.trim(), $('month').value, fixing?.id) : undefined;      // the same Lot of the same month, received before
const twice = () => { const m = twin(); if (!m) return ''; const l = `Lot ${$('lot').value.trim()} (${mY($('month').value)})`, on = `${when(m)}, ${fmt(m.qty)}`; return two(`${l} was already received: ${on} pcs.`, `${l} รับเข้าไปแล้วเมื่อ ${on} ชิ้น`, `${l} ကို လက်ခံပြီးပါပြီ- ${on} ခု`); };
// The months a Lot can come from: Lot numbers start again every month, and a Lot made last month may arrive this month.
const months = () => { const d = new Date(); return [0, 1, 2].map(n => { const x = new Date(d.getFullYear(), d.getMonth() - n, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, 0)}`; }); };
function fillMonths(id, more) { const l = months(); if (more && !l.includes(more)) l.push(more); $(id).innerHTML = l.map(m => `<option value="${m}">${mY(m)}</option>`).join(''); if (more) $(id).value = more; }
function calc() {
  if (!cur || !dir) return; if (voiding) return; const again = twin(); $('lots').innerHTML = twice(); $('l-again').hidden = !again; if (!again) $('again').checked = false; const n = qty(), std = U.size > 0;
  const bad = Number.isNaN(n) ? ['Enter a whole number', 'ใส่จำนวนเป็นตัวเลขเต็ม', 'ကိန်းပြည့် ထည့်ပါ'] : std && int('pal') > (U.name === 'Lot' ? 999 : 99) ? ['Enter pallets here, not pieces', 'ช่องนี้ใส่จำนวนพาเลท ไม่ใช่จำนวนชิ้น', 'ဤနေရာတွင် ပါလက်အရေအတွက် ထည့်ပါ၊ ခုအရေအတွက် မဟုတ်ပါ'] : std && int('loose') >= U.size && (dir === 'OUT' || cur.category === 'Food Can') ? [`Must be less than 1 pallet (${fmt(U.size)} pcs.)`, `ต้องน้อยกว่า 1 พาเลท (${fmt(U.size)} ชิ้น)`, `1 ပါလက် (${fmt(U.size)} ခု) ထက် နည်းရမည်`] : !(n > 0) ? ['Enter the quantity', 'ใส่จำนวน', 'အရေအတွက် ထည့်ပါ'] : single() && int('pal') && !$('lot').value.trim() ? ['Enter the Lot No.', 'ใส่เลข Lot', 'Lot အမှတ် ထည့်ပါ'] : single() && int('pal') && /^\d+\s*[-,]\s*\d+/.test($('lot').value.trim()) ? ['One Lot at a time', 'ใส่ทีละ 1 Lot', 'တစ်ကြိမ်လျှင် Lot တစ်ခုသာ ထည့်ပါ'] : val('made') > today() ? MSG.BAD_MADE : again && !$('again').checked ? MSG.DUP_LOT : left() < 0 && left() < cur.balance ? fixing ? fixing.dir === 'IN' ? MSG.ISSUED : MSG.NOT_ENOUGH : [`Not enough stock: only ${fmt(cur.balance)} pcs.`, `ยอดไม่พอ มีอยู่ ${fmt(cur.balance)} ชิ้น`, `လက်ကျန် မလုံလောက်ပါ၊ ${fmt(cur.balance)} ခုသာ ရှိသည်`] : fixing && !diff(fixing, filled()).length ? ['Nothing changed yet', 'ยังไม่ได้แก้อะไร', 'ဘာမှ မပြောင်းရသေးပါ'] : fixing && !$('why').value ? MSG.NO_REASON : '';
  $('calc').innerHTML = bad ? say(bad) : `= ${fmt(n)} pcs.`; $('calc').className = bad ? 'bad' : ''; $('save').disabled = !!bad; if (bad) $('sure').hidden = true, $('entry').hidden = false, $('fix').hidden = !fixing;
}
const oddOpen = o => { $('odd').hidden = o; $('l-loose').hidden = !o; };
async function openItem(sku, quiet) {
  cur = items.find(i => i.sku === sku); if (!cur) return; menu(false); if (!quiet) address('item/' + encodeURIComponent(sku)); document.title = `${cur.description} · Finished Goods Stock`; stop(); pending = null; endFix(); $('err').textContent = '';
  $('i-name').textContent = cur.description; $('i-size').textContent = cur.type_size || ''; $('i-sub').textContent = [cur.sku, cur.customer].filter(Boolean).join(' · ');
  const q = qrcode(0, 'M'); q.addData(cur.sku); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  cardRows = []; $('i-old').textContent = ''; bal(); setDir(null); const ways = all('#move [data-dir]'); ways.forEach(b => b.disabled = true); $('card').innerHTML = ''; if (!$('item').open) $('item').showModal(); $('item').scrollTop = 0; await drawCard(); if (cur?.sku === sku) ways.forEach(b => b.disabled = false);
}
const bal = () => $('i-bal').innerHTML = `${fmt(cur.balance)} <small>pcs.<i class="th">ชิ้นคงเหลือ</i><i class="my" lang="my">လက်ကျန် (ခု)</i></small>`;
async function drawCard() {
  const sku = cur.sku; let r; try { r = await store.card(sku); } catch (e) { $('err').innerHTML = say(why(e)); return; }
  if (cur?.sku !== sku) return; cardRows = r; warnOld(); const undone = new Set(r.map(m => m.reverses).filter(Boolean)); $('card-why').innerHTML = noFix(r);
  $('card').innerHTML = r.map(m => `<tr${undone.has(m.id) || m.reverses ? ' class="old"' : ''}><td>${when(m)}${canFix(m, undone) ? fixBtns(m, '') : ''}</td><td class="IN">${m.dir === 'IN' ? fmt(m.qty) : ''}</td><td class="OUT">${m.dir === 'OUT' ? fmt(m.qty) : ''}</td><td><b>${fmt(m.balance_after)}</b></td><td>${esc([mark(m), m.reason && flat(...whyText(m.reason).filter(Boolean)), m.doc_no, lotText(m), m.made_on && 'Made ' + mY(m.made_on), m.car_no, m.shift, m.note, m.approved_by && 'Approved by ' + m.approved_by, m.by_name].filter(Boolean).join(' · '))}${undone.has(m.id) ? ` <span class="tag">${r.some(x => x.corrects === m.id) ? flat('Corrected', 'แก้ไขแล้ว', 'ပြင်ပြီး') : flat('Cancelled', 'ยกเลิกแล้ว', 'ပယ်ဖျက်ပြီး')}</span>` : ''}</td></tr>`).join('') + (r.length < 1000 ? `<tr><td>${two('Opening', 'ยอดยกมา', 'စဖွင့်လက်ကျန်')}</td><td></td><td></td><td><b>${fmt(cur.opening)}</b></td><td></td></tr>` : '');
}
async function took(sku, p) { const row = await p, it = items.find(i => i.sku === sku); it.balance = Number(row.balance_after); return row; }
const fresh = async () => { items = (await store.items()).map(i => ({ ...i, balance: Number(i.balance), pack_size: Number(i.pack_size), lot_size: Number(i.lot_size || 0) })); codes = await store.codes(); if (cur) cur = items.find(i => i.sku === cur.sku); };

// Scanning
function found(text) {
  const t = text.trim(), sku = items.find(i => i.sku === t.toUpperCase())?.sku || (Object.hasOwn(codes, t) ? codes[t] : null);
  stop(); navigator.vibrate?.(80);
  if (sku) return toCount || view === 'count' ? pickCount(sku) : openItem(sku);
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
  else if (b.dataset.sku) b.closest('#k-hits') ? linkTo(b.dataset.sku) : b.closest('#c-hits') || b.dataset.count ? pickCount(b.dataset.sku) : openItem(b.dataset.sku);
  else if (b.dataset.fix || b.dataset.void) fixOne(b.dataset.fix || b.dataset.void, b.dataset.of, !!b.dataset.void); else if (b.dataset.fw) fixWay(b.dataset.fw === 'void'); else if ('cat' in b.dataset) { cat = b.dataset.cat; drawItems(); }
});
async function linkTo(sku) { try { await store.link(unknown, sku); codes[unknown] = sku; $('link').close(); toast(['Code linked', 'ผูกโค้ดแล้ว', 'ကုဒ် ချိတ်ဆက်ပြီးပါပြီ']); openItem(sku); } catch (e) { toast(why(e)); } }
// Corrections: the wrong entry stays, a reversal takes it out, and the right entry goes in (unless it is only cancelled).
const WHY = [['Wrong quantity', 'จำนวนผิด', 'အရေအတွက် မှား'], ['Wrong Lot No.', 'เลข Lot ผิด', 'Lot အမှတ် မှား'], ['Wrong document or vehicle', 'เลขเอกสารหรือทะเบียนรถผิด', 'စာရွက် သို့မဟုတ် ယာဉ်အမှတ် မှား'], ['Receive and issue mixed up', 'สลับรับเข้ากับจ่ายออก', 'အဝင်နှင့် အထွက် မှား'], ['Wrong product', 'ผิดสินค้า', 'ပစ္စည်း မှား'], ['Entered twice', 'คีย์ซ้ำ', 'နှစ်ကြိမ် ထည့်မိ'], ['Other', 'อื่น ๆ', 'အခြား']];
$('why').innerHTML = '<option value="">Choose · เลือก · ရွေးပါ</option>' + WHY.map(w => `<option value="${w[0]}">${flat(...w)}</option>`).join('');
const whyText = r => WHY.find(w => w[0] === r) || [r, '', ''], WAY = { IN: ['Receive', 'รับเข้า', 'အဝင်'], OUT: ['Issue', 'จ่ายออก', 'အထွက်'] };
const FIELD = [['dir', 'Type', 'ประเภท', 'အမျိုးအစား'], ['qty', 'Quantity', 'จำนวน', 'အရေအတွက်'], ['lot', 'Lot No.', 'เลข Lot', 'Lot အမှတ်'], ['lot_month', 'Production Month', 'เดือนผลิต', 'ထုတ်လုပ်သည့်လ'], ['made_on', 'Production Date', 'วันที่ผลิต', 'ထုတ်လုပ်သည့်ရက်'], ['doc_no', 'GIN / STN No.', 'เลขที่เอกสาร', 'စာရွက်စာတမ်း အမှတ်'], ['car_no', 'Vehicle No.', 'ทะเบียนรถ', 'ယာဉ်အမှတ်'], ['shift', 'Shift', 'กะ', 'အဆိုင်း'], ['approved_by', 'Approved by', 'ผู้อนุมัติ', 'ခွင့်ပြုသူ'], ['note', 'Remark', 'หมายเหตุ', 'မှတ်ချက်']];
const diff = (a, b) => FIELD.filter(([k]) => String(a[k] ?? '') !== String(b[k] ?? '') && !(k === 'qty' && Number(a.qty) === Number(b.qty)));
const show1 = (k, v) => !v ? '–' : k === 'qty' ? fmt(v) : k === 'dir' ? WAY[v][0] : k === 'lot_month' || k === 'made_on' ? mY(v) : v;
const diffHtml = (a, b) => diff(a, b).map(([k, ...t]) => `<p class="diff"><span>${two(...t)}</span><span><s>${esc(show1(k, a[k]))}</s> → <b>${esc(show1(k, b[k]))}</b></span></p>`).join('');
const brief = m => [WAY[m.dir][0], `${fmt(m.qty)} pcs.`, lotText(m), m.doc_no].filter(Boolean).join(' · ');
const canFix = (m, undone) => m.source === 'app' && !m.reverses && !m.count_id && !undone.has(m.id);      // everyone may; the name of who did it is always kept
const val = i => $(i).closest('label').hidden ? '' : $(i).value.trim();
const filled = () => ({ dir, qty: qty(), doc_no: val('doc'), lot: val('lot'), lot_month: val('lot') ? val('month') : '', car_no: val('car'), made_on: val('made'), approved_by: dir === 'OUT' && fixing?.approved_by || '', shift: val('shift'), note: $('note').value.trim() });
const fixBtns = (m, of) => `<span class="fixes"><button type="button" data-fix="${esc(m.id)}" data-of="${esc(of)}">${two('Correct', 'แก้ไข', 'ပြင်ရန်')}</button><button type="button" data-void="${esc(m.id)}" data-of="${esc(of)}">${two('Cancel', 'ยกเลิก', 'ပယ်ဖျက်ရန်')}</button></span>`;
async function fixOne(id, sku, gone) {                     // from the Stock Card, or straight from Transaction History
  if (sku) await openItem(sku); const m = cardRows.find(m => m.id === id); if (!m || sku && cur?.sku !== sku) return;
  if (canFix(m, new Set(cardRows.map(x => x.reverses).filter(Boolean)))) { startFix(m); if (gone) fixWay(true); } else toast(MSG.ALREADY_REVERSED);
}
// Says why entries have no Correct button, so nobody looks for one.
function noFix(rows) {
  return rows.some(m => m.source !== 'app') ? two('Entries from the Excel file cannot be corrected here', 'รายการที่มาจากไฟล์ Excel แก้ในแอปไม่ได้', 'Excel ဖိုင်မှ စာရင်းများကို ဤနေရာတွင် ပြင်၍ မရပါ') : '';
}
function startFix(m) {
  if (!m) return; $('toast').textContent = ''; fixing = m; $('move').reset(); fillMonths('month', m.lot_month); $('err').textContent = ''; setDir(m.dir);
  const n = Number(m.qty), one = U.size && m.dir === 'IN' ? +(n === U.size) : U.size ? Math.floor(n / U.size) : 0, rest = n - one * U.size;
  $('pal').value = one || ''; $('loose').value = rest || ''; oddOpen(!U.size || rest > 0);
  for (const [i, k] of [['doc', 'doc_no'], ['lot', 'lot'], ['car', 'car_no'], ['shift', 'shift'], ['made', 'made_on'], ['note', 'note']]) $(i).value = m[k] || '';
  $('f-old').innerHTML = `${two('Correcting this entry', 'กำลังแก้รายการนี้', 'ဤစာရင်းကို ပြင်နေသည်')}<b>${esc(brief(m))}</b><small>${when(m)} · ${esc(m.by_name)}</small>`;
  $('fix').hidden = false; fixWay(false); $('item').scrollTop = 0;
}
function fixWay(v) {
  const gone = v && fixing.dir === 'IN' && Number(cur.balance) - Number(fixing.qty) < 0;      // the goods already left: say so before anything is tapped
  voiding = v; all('[data-fw]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.fw === 'void') === v)); $('dirs').hidden = v; $('edit').hidden = v; $('entry').hidden = v; $('sure').hidden = !v; $('err').textContent = '';
  if (v) { $('s-dir').innerHTML = two('Cancel This Entry', 'ยกเลิกรายการนี้', 'ဤစာရင်းကို ပယ်ဖျက်မည်'); $('s-qty').textContent = `${fmt(fixing.qty)} pcs.`; $('s-how').textContent = $('s-twice').textContent = $('s-diff').textContent = ''; $('s-lot').textContent = lotText(fixing); nameIt(); $('s-bal').innerHTML = change(); $('yes').innerHTML = two('Confirm Cancel', 'ยืนยันยกเลิก', 'ပယ်ဖျက်ရန် အတည်ပြုပါ'); } else calc();
  $('yes').disabled = gone; if (gone) $('err').innerHTML = say(MSG.ISSUED);
}
function endFix() { fixing = null; voiding = false; $('yes').disabled = false; $('fix').hidden = true; $('dirs').hidden = $('edit').hidden = false; $('s-diff').textContent = ''; $('move').reset(); fillMonths('month'); }
$('f-stop').onclick = () => { endFix(); $('err').textContent = ''; setDir(null); };
const nameIt = () => $('s-item').innerHTML = `<b>${esc(cur.description)}</b><span>${esc(cur.type_size || '')}</span><span>${esc(cur.sku)}</span>`;
// Receive or Issue: an entry that was changed from one to the other is in both lists.
const shownFixes = () => fixes.filter(c => (!fway || c.was.dir === fway || c.now?.dir === fway) && (!span.fix || c.by.move_date >= span.fix.from && c.by.move_date <= span.fix.to));      // by the day of the correction
async function drawFixes() { try { fixes = await store.fixes(); } catch (e) { return toast(why(e)); } listFixes(); }
dates('log', drawLog); dates('sum', drawSum); dates('count', drawCount); dates('fix', () => listFixes()); $('fways').onclick = e => { const b = e.target.closest('button'); if (b) { fway = b.dataset.fway; listFixes(); } };
function listFixes() {
  const by = Object.fromEntries(items.map(i => [i.sku, i])); all('#fways button').forEach(b => b.setAttribute('aria-pressed', b.dataset.fway === fway));
  const n = fmt(shownFixes().length), r = span.fix; $('fix-sum').innerHTML = (r ? `<b>${spanText(r)}</b> ` : '') + two(`${n} corrections, by the day they were made`, `แก้ไข ${n} รายการ (นับตามวันที่แก้)`, `ပြင်ဆင်မှု ${n} ခု (ပြင်သည့်ရက်အလိုက်)`);
  $('fixes').innerHTML = shownFixes().map(c => `<li><button data-sku="${esc(c.was.sku)}"><span><b>${esc(by[c.was.sku]?.description || c.was.sku)}</b><small>${esc([by[c.was.sku]?.type_size, c.was.sku].filter(Boolean).join(' · '))}</small>
<span class="tag ${c.now ? '' : 'OUT'}">${c.now ? two('Corrected', 'แก้ไข', 'ပြင်ဆင်ပြီး') : two('Cancelled', 'ยกเลิก', 'ပယ်ဖျက်ပြီး')}</span>${c.now ? `<p class="was">${esc(brief(c.was))}</p>` + diffHtml(c.was, c.now) : `<p class="was"><s>${esc(brief(c.was))}</s></p>`}
<p class="why">${two(...whyText(c.by.reason).map((t, n) => t && [`Reason: ${t}`, `เหตุผล: ${t}`, `အကြောင်းရင်း- ${t}`][n]))}</p><small>${flat('Entered by', 'คีย์โดย', 'ထည့်သူ')}: <b>${esc(c.was.by_name)}</b> ${when(c.was)}</small><small>${flat('Changed by', 'แก้โดย', 'ပြင်သူ')}: <b>${esc(c.by.by_name)}</b> ${when(c.by)}</small></span></button></li>`).join('') || `<li><p>${r || fway ? two('No corrections in this choice', 'ไม่มีการแก้ไขในช่วงที่เลือก', 'ရွေးထားသည်တွင် ပြင်ဆင်မှု မရှိပါ') : two('No corrections yet', 'ยังไม่มีการแก้ไข', 'ပြင်ဆင်မှု မရှိသေးပါ')}</p></li>`;
}
// Lots received more than once: the entries of one product that share a Lot No. of the same production month.
function findDups(rows, month) {
  const gone = new Set(rows.map(m => m.reverses).filter(Boolean)), lots = new Map(), sets = new Map();
  for (const m of rows) if (m.dir === 'IN' && m.qty > 0 && !m.reverses && !gone.has(m.id) && monthOf(m) === month) for (const p of String(m.lot || '').split(/[,\s]+/).filter(Boolean)) {
    const r = p.match(/^(\d+)-(\d+)$/), l = r && r[2] - r[1] >= 0 && r[2] - r[1] < 3000 ? Array.from({ length: r[2] - r[1] + 1 }, (_, n) => +r[1] + n) : [/^\d+$/.test(p) ? +p : p.toLowerCase()];
    for (const n of l) { const k = m.sku + '|' + n; if (!lots.has(k)) lots.set(k, { sku: m.sku, lot: n, rows: new Set() }); lots.get(k).rows.add(m); }
  }
  for (const d of lots.values()) if (d.rows.size > 1) { const k = d.sku + '|' + [...d.rows].map(m => rows.indexOf(m)); if (!sets.has(k)) sets.set(k, { sku: d.sku, lots: [], rows: [...d.rows] }); sets.get(k).lots.push(d.lot); }
  return [...sets.values()].sort((a, b) => a.sku.localeCompare(b.sku) || String(a.lots[0]).localeCompare(String(b.lots[0]), 'en', { numeric: true }));
}
const runs = l => { const o = []; for (const n of [...l].sort((a, b) => a - b)) { const r = o.at(-1); if (r && n === r[1] + 1) r[1] = n; else o.push([n, n]); } return o.map(([a, b]) => a === b ? a : `${a}-${b}`).join(', '); };
async function countDups() { try { const m = months()[0], n = findDups(await store.receipts(m + '-01'), m).reduce((a, d) => a + d.lots.length, 0); $('n-dup').hidden = !n; $('n-dup').textContent = fmt(n); $('n-dup').title = `${n} Lots`; } catch {} }
async function drawDups() {
  const m = $('dmon').value; try { dups = findDups(await store.receipts(m + '-01'), m); } catch (e) { return toast(why(e)); } if (m === months()[0]) countDups();
  const by = Object.fromEntries(items.map(i => [i.sku, i]));
  $('dups').innerHTML = dups.map(d => `<li><button data-sku="${esc(d.sku)}"><span><b>${esc(by[d.sku]?.description || d.sku)}</b><small>${esc([by[d.sku]?.type_size, d.sku].filter(Boolean).join(' · '))}</small><span class="tag OUT">Lot ${esc(runs(d.lots))}</span>${d.rows.map(r => `<p class="was">${when(r)} · Lot ${esc(r.lot)} · <b>${fmt(r.qty)} pcs.</b> · ${esc(r.by_name || 'Excel')}</p>`).join('')}</span></button></li>`).join('') || `<li><p>${two('No duplicate Lots in this month', 'เดือนนี้ไม่มี Lot ซ้ำ', 'ဤလတွင် Lot ထပ်နေခြင်း မရှိပါ')}</p></li>`;
}
$('dmon').onchange = drawDups;
$('made').onchange = () => { const m = $('made').value.slice(0, 7); if (dir === 'IN' && m) { fillMonths('month', m); calc(); } };      // the Lot belongs to the month it was made
$('month').onchange = () => { if (dir === 'IN' && $('made').value && $('made').value.slice(0, 7) !== $('month').value) $('made').value = ''; calc(); };
// Goods still here that were made more than 2 months ago.
const isOld = x => x.made < cutoff(2), age = x => Math.round((day(today()) - day(x.made)) / 864e5);
const madeText = x => x.sure === 'day' ? [`Made ${mY(x.made)}`, `ผลิต ${mY(x.made)}`, `ထုတ်လုပ် ${mY(x.made)}`] : x.sure === 'month' ? [`Made in ${mY(x.made.slice(0, 7))}`, `ผลิตเดือน ${mY(x.made.slice(0, 7))}`, `ထုတ်လုပ်သည့်လ ${mY(x.made.slice(0, 7))}`] : x.sure === 'in' ? [`Received ${mY(x.made)}, production date not recorded`, `รับเข้า ${mY(x.made)} ไม่ได้ระบุวันผลิต`, `အဝင် ${mY(x.made)}၊ ထုတ်လုပ်သည့်ရက် မမှတ်ထားပါ`] : [`Opening stock, from before ${mY(x.made)}`, `ยอดยกมา ผลิตก่อน ${mY(x.made)}`, `စဖွင့်လက်ကျန်၊ ${mY(x.made)} မတိုင်မီ`];
async function findOld() {
  const rows = await store.all(), of = new Map(); startDay = rows.reduce((a, m) => m.move_date < a ? m.move_date : a, today()); for (const m of rows) of.has(m.sku) ? of.get(m.sku).push(m) : of.set(m.sku, [m]);
  olds = items.filter(i => i.balance > 0).map(i => ({ i, l: onHand(of.get(i.sku) || [], i.balance, startDay).filter(isOld) })).filter(o => o.l.length).sort((a, b) => a.l[0].made < b.l[0].made ? -1 : a.l[0].made > b.l[0].made ? 1 : a.i.sku.localeCompare(b.i.sku));
  $('n-old').hidden = !olds.length; $('n-old').textContent = fmt(olds.length); $('n-old').title = `${olds.length} products`;
}
const countOld = () => findOld().then(() => cur && warnOld()).catch(() => {});
const left1 = l => l.reduce((a, x) => a + x.left, 0);
async function drawOld() {
  try { await findOld(); } catch (e) { return toast(why(e)); } const n = fmt(olds.length), q = fmt(olds.reduce((a, o) => a + left1(o.l), 0)), c = mY(cutoff(2));
  $('old-sum').innerHTML = two(`Made before ${c}: ${q} pcs. Products: ${n}`, `ผลิตก่อน ${c}: ${n} สินค้า ${q} ชิ้น`, `${c} မတိုင်မီ ထုတ်လုပ်- ${n} မျိုး၊ ${q} ခု`);
  $('olds').innerHTML = olds.map(({ i, l }) => `<li><button data-sku="${esc(i.sku)}"><span><b>${esc(i.description)}</b><small>${esc([i.type_size, i.sku, i.customer].filter(Boolean).join(' · '))}</small>${l.map(x => `<p class="was"><b>${fmt(x.left)} pcs.</b>${x.lot ? ` · Lot ${esc(x.lot)}` : ''} · ${flat(...madeText(x))} · <span class="tag OUT">${x.sure === 'day' ? '' : '≥ '}${flat(`${fmt(age(x))} days`, 'วัน', 'ရက်')}</span></p>`).join('')}</span></button></li>`).join('') || `<li><p>${two('Nothing in stock is older than 2 months', 'ไม่มีของที่ผลิตเกิน 2 เดือน', '၂ လကျော်သော ပစ္စည်း မရှိပါ')}</p></li>`;
  const s = mY(startDay); $('old-note').innerHTML = startDay < cutoff(2) ? '' : two(`Stock from before ${s} has no production date, so it is not listed yet. Check it by hand`, `ของที่มีอยู่ก่อน ${s} ไม่มีวันที่ผลิตในระบบ จึงยังไม่ขึ้นในหน้านี้ ให้ตรวจที่ของจริง`, `${s} မတိုင်မီ လက်ကျန်တွင် ထုတ်လုပ်သည့်ရက် မရှိသဖြင့် ဤနေရာတွင် မပေါ်သေးပါ။ ကိုယ်တိုင် စစ်ဆေးပါ`);
}
function warnOld() {                                // in the product itself, so the old goods leave first
  const l = olds.find(o => o.i.sku === cur?.sku)?.l || [], q = fmt(left1(l)), t = l.slice(0, 3).map(x => [x.lot && `Lot ${x.lot}`, x.sure === 'day' ? mY(x.made) : x.sure === 'month' ? mY(x.made.slice(0, 7)) : '', `${fmt(x.left)} pcs.`].filter(Boolean).join(' · ')).join(' | ') + (l.length > 3 ? ' …' : '');
  $('i-old').innerHTML = l.length ? two(`Older than 2 months: ${q} pcs. Issue these first`, `ผลิตเกิน 2 เดือน ${q} ชิ้น ให้จ่ายของนี้ก่อน`, `၂ လကျော် ${q} ခု။ အရင် ထုတ်ပေးပါ`) + `<b>${esc(t)}</b>` : '';
}
// Summary: what came in and went out by day (by month when the dates cover more than 2 months), and the products that move most.
// One month as in the workbook: opening, in, out, adjusted after a count, closing.
let bcat = '', bAll = [], bRows = [], bTurn = 0; const BAL = ['opening', 'in', 'out', 'adjust', 'closing'];
function monthly(rows, mon) {
  const by = new Map(items.map(i => [i.sku, { i, opening: Number(i.opening), in: 0, out: 0, adjust: 0, closing: 0 }])); let first = today().slice(0, 7);
  for (const m of real(rows)) { const o = by.get(m.sku), k = m.day.slice(0, 7), q = m.dir === 'IN' ? m.qty : -m.qty; if (k < first) first = k; if (!o || k > mon) continue; if (k < mon) o.opening += q; else if (m.count_id) o.adjust += q; else o[m.dir === 'IN' ? 'in' : 'out'] += m.qty; }
  const l = [...by.values()]; for (const o of l) o.closing = o.opening + o.in - o.out + o.adjust; return { first, l };
}
const cells = o => BAL.map(k => `<span>${two(...COL[k][0])}<b class="${k === 'closing' ? 'end' : ''}">${k === 'adjust' ? gapText(o[k]) : fmt(o[k])}</b></span>`).join('');
async function drawMonth(keep) {                    // keep = true: only the filters changed, nothing new to ask for
  const turn = ++bTurn; if (keep !== true) { let l; try { [l] = await Promise.all([store.all(), fresh().catch(() => {})]); } catch (e) { return toast(why(e)); } if (turn !== bTurn) return; bAll = l; } const rows = bAll;
  const now = today().slice(0, 7), mon = $('b-mon').value || now, { first, l } = monthly(rows, mon), list = []; for (let [y, m] = now.split('-').map(Number); ;) { const k = `${y}-${String(m).padStart(2, 0)}`; list.push(k); if (k <= first) break; if (!--m) { m = 12; y--; } }
  $('b-mon').innerHTML = list.map(k => `<option value="${k}">${MONTHS[k.slice(5) - 1].slice(0, 3)} ${k.slice(0, 4)}</option>`).join(''); $('b-mon').value = mon;
  $('b-cats').innerHTML = ['', ...new Set(items.map(i => i.category).filter(Boolean))].map(c => `<button data-bcat="${esc(c)}" aria-pressed="${c === bcat}">${c ? esc(c) : two('All', 'ทั้งหมด', 'အားလုံး')}</button>`).join('');
  const hit = match($('b-find').value); bRows = l.filter(o => (!bcat || o.i.category === bcat) && hit(o.i) && BAL.some(k => o[k]));
  $('b-sum').innerHTML = cells(Object.fromEntries(BAL.map(k => [k, bRows.reduce((a, o) => a + o[k], 0)])));
  $('b-list').innerHTML = bRows.map(o => `<li><button data-sku="${esc(o.i.sku)}"><span><b>${esc(o.i.description)}</b><small>${esc([o.i.type_size, o.i.sku, o.i.customer].filter(Boolean).join(' · '))}</small><span class="cmp five">${cells(o)}</span></span></button></li>`).join('') || `<li><p>${two('No stock or movement in this month', 'ไม่มียอดหรือรายการในเดือนนี้', 'ဤလတွင် လက်ကျန် သို့မဟုတ် စာရင်း မရှိပါ')}</p></li>`;
}
$('b-mon').onchange = $('b-find').oninput = () => drawMonth(true); $('b-cats').onclick = e => { const b = e.target.closest('button'); if (b) { bcat = b.dataset.bcat; drawMonth(true); } };
let sumTurn = 0; const sumSpan = () => span.sum || { from: today().slice(0, 8) + '01', to: today() };
async function drawSum() {
  const turn = ++sumTurn; let rows; try { rows = await store.all(); } catch (e) { return toast(why(e)); } if (turn !== sumTurn) return;
  const r = sumSpan(), by = new Map(items.map(i => [i.sku, i])), names = [...new Set(items.map(i => i.category).filter(Boolean))], l = real(rows).filter(m => !m.count_id && m.day >= r.from && m.day <= r.to && (!mcat || by.get(m.sku)?.category === mcat)), long = day(r.to) - day(r.from) > 62 * 864e5;
  $('sum-cats').innerHTML = ['', ...names].map(c => `<button data-mcat="${esc(c)}" aria-pressed="${c === mcat}">${c ? esc(c) : two('All', 'ทั้งหมด', 'အားလုံး')}</button>`).join('');
  const add = (m, k, x) => { const o = m.get(k) || { IN: 0, OUT: 0, n: 0 }; o[x.dir] += x.qty; o.n++; m.set(k, o); }, days = new Map(), prod = new Map(); for (const m of l) { add(days, long ? m.day.slice(0, 7) : m.day, m); add(prod, m.sku, m); }
  const total = d => l.reduce((a, m) => a + (m.dir === d ? m.qty : 0), 0), bar = (d, n, top) => `${fmt(n)}<i class="b ${d}" aria-hidden="true" style="width:${Math.max(0, n) / top * 100}%"></i>`, most = m => Math.max(1, ...[...m.values()].flatMap(o => [o.IN, o.OUT]));
  sumRows = [...days].sort((a, b) => a[0] < b[0] ? 1 : -1); const top = most(days), best = [...prod].sort((a, b) => b[1].IN + b[1].OUT - a[1].IN - a[1].OUT).slice(0, 10), top2 = most(new Map(best));
  $('sum-sum').innerHTML = `<b>${spanText(r)}</b> ` + (span.sum ? '' : two('This month', 'เดือนนี้', 'ဤလ')) + two('Pieces. Without cancelled entries and stock count adjustments', 'หน่วยเป็นชิ้น ไม่รวมรายการที่ยกเลิกและการปรับยอดจากการตรวจนับ', 'ခုဖြင့်။ ပယ်ဖျက်ထားသော စာရင်းများနှင့် ရေတွက်ပြီး ညှိမှုများ မပါပါ');
  $('m-in').textContent = fmt(total('IN')); $('m-out').textContent = fmt(total('OUT')); $('m-bal').textContent = fmt(items.filter(i => !mcat || i.category === mcat).reduce((a, i) => a + i.balance, 0));
  $('m-by').innerHTML = long ? two('Each Month', 'แต่ละเดือน', 'လအလိုက်') : two('Each Day', 'แต่ละวัน', 'ရက်အလိုက်');
  $('m-days').innerHTML = sumRows.map(([k, o]) => `<tr><td>${mY(k)}</td><td>${bar('IN', o.IN, top)}</td><td>${bar('OUT', o.OUT, top)}</td></tr>`).join('') || `<tr><td colspan="3">${two('No entries in these dates', 'ไม่มีรายการในช่วงนี้', 'ဤရက်များတွင် စာရင်း မရှိပါ')}</td></tr>`;
  $('m-top').innerHTML = best.map(([k, o], n) => `<li><button data-sku="${esc(k)}"><span><b>${n + 1}. ${esc(by.get(k)?.description || k)}</b><small>${esc([by.get(k)?.type_size, k].filter(Boolean).join(' · '))}</small></span><span class="two"><span>${flat('In', 'รับ', 'အဝင်')} ${bar('IN', o.IN, top2)}</span><span>${flat('Out', 'จ่าย', 'အထွက်')} ${bar('OUT', o.OUT, top2)}</span></span></button></li>`).join('') || none;
}
// Stock count. The balance in the system shows only after the count is saved, so nobody just copies it.
const countSpan = () => span.count || { from: today().slice(0, 8) + '01', to: today() };
const cint = i => { const v = $(i).value.replace(/[,\s]/g, ''); return v === '' ? null : /^\d+$/.test(v) ? Number(v) : NaN; };
let ctwin; function pickCount(sku) {
  if (view !== 'count') show('count'); toCount = false; const i = items.find(x => x.sku === sku); cskus = i; ctwin = null; $('c-form').reset(); $('c-err').textContent = ''; $('c-find').value = ''; $('c-hits').innerHTML = ''; $('c-form').hidden = !i; if (!i) return;
  $('c-item').innerHTML = `<b>${esc(i.description)}</b><span>${esc([i.type_size, i.sku, i.customer].filter(Boolean).join(' · '))}</span>`; $('l-cpal').hidden = !(i.pack_size > 0);
  $('c-tpal').innerHTML = two(`Full pallets (${fmt(i.pack_size)} pcs.)`, `พาเลทเต็ม (${fmt(i.pack_size)} ชิ้น)`, `ပါလက်အပြည့် (${fmt(i.pack_size)} ခု)`); $('c-tloose').innerHTML = i.pack_size > 0 ? two('Loose (pcs.)', 'เศษ นับเป็นชิ้น', 'အပို (ခု)') : two('Quantity (pcs.)', 'นับได้กี่ชิ้น?', 'အရေအတွက် (ခု)');
  ccalc(); $('c-form').scrollIntoView({ block: 'center' }); $(i.pack_size > 0 ? 'c-pal' : 'c-loose').focus({ preventScroll: true });
}
const cqty = () => { const p = cskus?.pack_size > 0 ? cint('c-pal') : null, l = cint('c-loose'); return p === null && l === null ? null : (p || 0) * (cskus?.pack_size || 0) + (l || 0) + (Number.isNaN(p) || Number.isNaN(l) ? NaN : 0); };
function ccalc() { const n = cqty(); $('c-calc').innerHTML = Number.isNaN(n) ? two('Enter a whole number', 'ใส่จำนวนเป็นตัวเลขเต็ม', 'ကိန်းပြည့် ထည့်ပါ') : n === null ? two('Enter 0 if there is none', 'ถ้าไม่มีของ ใส่ 0', 'မရှိလျှင် 0 ထည့်ပါ') : `= ${fmt(n)} pcs.`; $('c-save').disabled = n === null || Number.isNaN(n); }
$('c-form').oninput = ccalc; $('c-stop').onclick = () => { cskus = null; $('c-form').hidden = true; };
$('c-find').oninput = () => { const q = $('c-find').value; $('c-hits').innerHTML = q.trim() ? items.filter(match(q)).slice(0, 20).map(i => `<li><button type="button" data-sku="${esc(i.sku)}"><span><b>${esc(i.description)}</b><small>${esc(i.sku)} · ${esc(i.type_size)} · ${esc(i.customer)}</small></span></button></li>`).join('') || none : ''; };
$('c-scan').onclick = () => { show('scan'); toCount = true; start(); };
$('c-form').onsubmit = async e => {
  e.preventDefault(); const i = cskus, n = cqty(), note = $('c-note').value.trim(); if (!i || n === null || Number.isNaN(n)) return; const same = JSON.stringify([i.sku, n, note]); if (ctwin?.same !== same) ctwin = { same, id: newId() };      // same id on a retry
  $('c-save').disabled = true; $('c-err').textContent = '';
  try { const c = await store.count({ id: ctwin.id, sku: i.sku, counted: n, note }), d = c.counted - c.system; i.balance = Number(c.system); $('c-form').hidden = true; cskus = null; if (cway === 'left' || cway && !d) cway = ''; toast(d ? [`Different: ${gapText(d)} pcs.`, `ไม่ตรง ต่าง ${gapText(d)} ชิ้น`, `ကွာခြား ${gapText(d)} ခု`] : ['The count matches', 'ยอดตรงกัน', 'လက်ကျန် ကိုက်ညီသည်']); drawCount(); }
  catch (x) { $('c-err').innerHTML = say(why(x)); $('c-save').disabled = false; }
};
const gapText = d => (d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d)), shownCounts = () => counts.filter(c => cway !== 'diff' || Number(c.counted) !== Number(c.system)), notCounted = () => { const s = new Set(counts.map(c => c.sku)); return items.filter(i => i.balance > 0 && !s.has(i.sku)); };
let countTurn = 0; async function drawCount() {
  const turn = ++countTurn, r = countSpan(); let l; try { l = await store.counts(r.from, r.to); } catch (e) { return toast(why(e)); } if (turn !== countTurn) return; counts = l;
  const by = Object.fromEntries(items.map(i => [i.sku, i])), newest = new Set(), last = new Set(); for (const c of l) if (!newest.has(c.sku)) { newest.add(c.sku); last.add(c.id); }
  all('#c-ways button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cway === cway)); const n = fmt(newest.size), left = notCounted(), k = fmt(left.length), d = fmt(l.filter(c => last.has(c.id) && !c.adjusted_by && Number(c.counted) !== Number(c.system)).length);
  $('c-sum').innerHTML = `<b>${spanText(r)}</b> ` + two(`Products counted: ${n} · Different: ${d} · In stock but not counted: ${k}`, `นับแล้ว ${n} สินค้า · ไม่ตรง ${d} · มียอดแต่ยังไม่นับ ${k}`, `ရေတွက်ပြီး ${n} မျိုး · ကွာခြား ${d} · မရေတွက်ရသေး ${k}`);
  if (cway === 'left') return $('counts').innerHTML = left.map(i => `<li><button data-sku="${esc(i.sku)}" data-count="1"><span><b>${esc(i.description)}</b><small>${esc([i.type_size, i.sku, i.customer].filter(Boolean).join(' · '))}</small></span></button></li>`).join('') || `<li><p>${two('Everything in stock is counted', 'นับครบทุกสินค้าที่มียอดแล้ว', 'လက်ကျန်ရှိ ပစ္စည်းအားလုံး ရေတွက်ပြီးပါပြီ')}</p></li>`;
  $('counts').innerHTML = shownCounts().map(c => { const g = c.counted - c.system, m = { ...c, move_date: c.count_date, source: 'app' }; return `<li><button data-sku="${esc(c.sku)}"><span><b>${esc(by[c.sku]?.description || c.sku)}</b><small>${esc([by[c.sku]?.type_size, c.sku].filter(Boolean).join(' · '))}</small>
<span class="cmp"><span>${two('System', 'ในระบบ', 'စနစ်')}<b>${fmt(c.system)}</b></span><span>${two('Counted', 'นับได้', 'ရေတွက်ရရှိ')}<b>${fmt(c.counted)}</b></span><span>${two('Difference', 'ต่าง', 'ကွာခြားချက်')}<b class="${g ? 'OUT' : ''}">${gapText(g)}</b></span></span>
<span class="tag ${g && !c.adjusted_by ? 'OUT' : 'IN'}">${!g ? two('Match', 'ตรงกัน', 'ကိုက်ညီ') : c.adjusted_by ? two(`Adjusted by ${c.adjusted_by}`, `ปรับยอดแล้ว โดย ${c.adjusted_by}`, `ညှိပြီး- ${c.adjusted_by}`) : two('Different', 'ไม่ตรง', 'ကွာခြား')}</span><small>${flat('Counted by', 'นับโดย', 'ရေတွက်သူ')}: <b>${esc(c.by_name)}</b> ${when(m)}${c.note ? ' · ' + esc(c.note) : ''}</small></span></button>${g && !c.adjusted_by && last.has(c.id) ? `<span class="fixes"><button type="button" data-adjust="${esc(c.id)}">${two('Adjust Stock', 'ปรับยอดตามที่นับ', 'လက်ကျန် ညှိရန်')}</button></span>` : ''}</li>`; }).join('') || `<li><p>${cway ? two('No differences', 'ไม่มีรายการที่ไม่ตรง', 'ကွာခြားမှု မရှိပါ') : two('Nothing counted in these dates', 'ยังไม่มีการนับในช่วงนี้', 'ဤရက်များတွင် ရေတွက်မှု မရှိသေးပါ')}</p></li>`;
}
$('c-ways').onclick = e => { const b = e.target.closest('button'); if (b) { cway = b.dataset.cway; drawCount(); } };
$('counts').onclick = async e => {                   // two taps: the first shows what the balance becomes
  const b = e.target.closest('[data-adjust]'); if (!b) return; const c = counts.find(x => x.id === b.dataset.adjust), i = items.find(x => x.sku === c.sku), to = `${fmt(i.balance)} → ${fmt(i.balance + (c.counted - c.system))}`;
  if (!b.dataset.sure) { b.dataset.sure = 1; b.classList.add('main'); b.innerHTML = two(`Tap again: ${to} pcs.`, `กดอีกครั้งเพื่อปรับ ${to} ชิ้น`, `ထပ်နှိပ်ပါ- ${to} ခု`); return; }
  b.disabled = true; try { await took(c.sku, store.adjust(c.id)); toast(['Stock adjusted', 'ปรับยอดแล้ว', 'လက်ကျန် ညှိပြီးပါပြီ']); countOld(); } catch (x) { toast(why(x)); try { await fresh(); } catch {} } drawCount();
};
$('sum-cats').onclick = e => { const b = e.target.closest('button'); if (b) { mcat = b.dataset.mcat; drawSum(); } };
$('move').onsubmit = e => {                          // first show what will be saved, in full
  e.preventDefault(); calc(); if (!dir || $('save').disabled || !$('sure').hidden) return; const n = qty(), w = dir === 'IN' ? 'รับเข้า' : 'จ่ายออก'; $('err').textContent = '';
  const en = dir === 'IN' ? 'Receive' : 'Issue'; const my = dir === 'IN' ? 'အဝင်' : 'အထွက်'; $('s-dir').innerHTML = two(en, w, my); nameIt(); $('fix').hidden = true; $('s-diff').innerHTML = fixing ? diffHtml(fixing, filled()) + `<p class="why">${two(...whyText($('why').value))}</p>` : ''; $('s-qty').textContent = `${fmt(n)} pcs.`; $('s-how').textContent = how(); $('s-lot').textContent = [$('lot').value.trim() && `Lot ${$('lot').value.trim()}`, val('made') && `Made ${mY(val('made'))}`].filter(Boolean).join(' · '); $('s-twice').innerHTML = twice(); $('s-bal').innerHTML = change(); $('yes').innerHTML = two('Confirm ' + en, 'ยืนยัน' + w, my + ' အတည်ပြုရန်'); if (fixing) $('yes').innerHTML = two('Confirm Correction', 'ยืนยันการแก้ไข', 'ပြင်ဆင်မှု အတည်ပြုရန်');
  $('entry').hidden = true; $('sure').hidden = false; $('sure').focus({ preventScroll: true }); $('item').scrollTop = 0;                          // not on the button: a stray Enter must not save
};
$('edit').onclick = () => { $('sure').hidden = true; $('entry').hidden = false; $('fix').hidden = !fixing; };
$('yes').onclick = async () => {
  const f = fixing, gone = voiding, body = gone ? null : { ...filled(), again: $('again').checked }, d = dir, reason = $('why').value; $('err').textContent = '';
  if (f && !reason) { $('err').innerHTML = say(MSG.NO_REASON); return $('why').focus(); } $('yes').disabled = true;
  const same = JSON.stringify([cur.sku, f?.id, reason, body]); if (pending?.same !== same) pending = { same, id: newId(), next: newId() };   // same id on a retry, so it cannot count twice
  try {
    const { id, next } = pending, sku = cur.sku; await took(sku, f ? store.correct({ id, of: f.id, reason, next: body && { id: next, ...body } }) : store.post({ id, sku, ...body })); countDups(); countOld(); if (!cur) return;
    const more = !f && d === 'IN', keep = [$('shift').value, $('month').value, $('made').value]; if (f) endFix(); else $('move').reset(); bal(); $('sure').hidden = true;
    if (f) toast(gone ? ['Entry cancelled', 'ยกเลิกรายการแล้ว', 'စာရင်း ပယ်ဖျက်ပြီးပါပြီ'] : ['Entry corrected', 'แก้ไขรายการแล้ว', 'စာရင်း ပြင်ပြီးပါပြီ']);
    else { const got = `${body.lot ? `Lot ${body.lot} · ` : ''}${fmt(body.qty)}`; toast(d === 'IN' ? [`Received ${got} pcs.`, `รับเข้า ${got} ชิ้นแล้ว`, `${got} ခု လက်ခံပြီးပါပြီ`] : [`Issued ${got} pcs.`, `จ่ายออก ${got} ชิ้นแล้ว`, `${got} ခု ထုတ်ပေးပြီးပါပြီ`]); }
    $('item').scrollTop = 0; await drawCard(); if (!cur) return; setDir(more ? 'IN' : null); if (more) { [$('shift').value, $('month').value, $('made').value] = keep; calc(); $('lot').focus({ preventScroll: true }); }
  } catch (x) { $('err').innerHTML = say(why(x)); try { await fresh(); if (!cur) return; bal(); await drawCard(); } catch {} calc(); $('s-bal').innerHTML = change(); }
  finally { $('yes').disabled = false; }
};
const bump = k => () => { const n = int('pal') || 0; $('pal').value = Math.max(0, n + k); calc(); }; $('less').onclick = bump(-1); $('more').onclick = bump(1);
$('odd').onclick = () => { oddOpen(true); if (single()) $('pal').value = ''; calc(); $('loose').focus(); };
$('move').oninput = e => { $('toast').textContent = ''; if (e.target === $('lot') || e.target === $('month')) $('again').checked = false; if (e.target === $('why') && !$('yes').disabled) $('err').textContent = ''; calc(); }; $('open').onclick = start; $('close').onclick = stop; $('find').oninput = drawHits;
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
    ['type', ['Enter the Lot No.', 'ใส่เลข Lot', 'Lot အမှတ် ထည့်ပါ'], ['One Lot at a time. Check the month and quantity. A red box means the Lot was already received', 'ทีละ 1 Lot ดูเดือนผลิตและจำนวนให้ตรง ถ้าขึ้นกรอบแดงคือ Lot นี้รับไปแล้ว', 'တစ်ကြိမ်လျှင် Lot တစ်ခု။ လနှင့် အရေအတွက်ကို စစ်ပါ။ အနီရောင်ဘောင် ပေါ်လျှင် ထို Lot ကို လက်ခံပြီးဖြစ်သည်']],
    ['check', ['Review, then Confirm', 'ตรวจสอบ แล้วกดยืนยัน', 'စစ်ဆေးပြီး အတည်ပြုပါ'], ['The stock goes up', 'ยอดในคลังเพิ่มขึ้น', 'လက်ကျန် တိုးလာမည်']]]],
  ['OUT', ['Issue', 'จ่ายออก', 'အထွက်'], [
    ['doc', ['Get the GIN / STN', 'รับเอกสาร GIN / STN', 'GIN / STN စာရွက် ယူပါ'], ['Pick the product it names', 'หยิบสินค้าให้ตรงกับเอกสาร', 'စာရွက်ပါ ပစ္စည်းကို ယူပါ']], SCAN,
    ['out', ['Tap Issue (−)', 'กด Issue (−)', 'Issue (−) ကို နှိပ်ပါ'], ['The red button', 'ปุ่มสีแดง', 'အနီရောင် ခလုတ်']],
    ['type', ['Enter the pallets', 'ใส่จำนวนพาเลท', 'ပါလက် အရေအတွက် ထည့်ပါ'], ['Then Production Date, Lot No., GIN / STN No. and Vehicle No.', 'แล้วใส่วันที่ผลิต เลข Lot เลขที่เอกสาร และทะเบียนรถ', 'ပြီးလျှင် ထုတ်လုပ်သည့်ရက်၊ Lot အမှတ်၊ စာရွက်အမှတ်နှင့် ယာဉ်အမှတ် ထည့်ပါ']],
    ['check', ['Review, then Confirm', 'ตรวจสอบ แล้วกดยืนยัน', 'စစ်ဆေးပြီး အတည်ပြုပါ'], ['The stock goes down', 'ยอดในคลังลดลง', 'လက်ကျန် လျော့သွားမည်']]]],
  ['FIX', ['Red box: Lot Already Received', 'ขึ้นกรอบแดง: Lot ซ้ำ', 'အနီရောင်ဘောင်- Lot ထပ်နေသည်'], [
    ['list', ['Stop and read the red box', 'หยุดก่อน อ่านกรอบแดง', 'ရပ်ပြီး အနီရောင်ဘောင်ကို ဖတ်ပါ'], ['It shows when the Lot was received and how many', 'บอกว่ารับไปเมื่อไร กี่ชิ้น', 'ဘယ်အချိန်၊ ဘယ်နှစ်ခု လက်ခံခဲ့သည်ကို ပြသည်']],
    ['doc', ['Compare the Lot No.', 'เทียบเลข Lot', 'Lot အမှတ်ကို တိုက်စစ်ပါ'], ['With the Product Card on the pallet', 'กับ Product Card บนพาเลท', 'ပါလက်ပေါ်ရှိ Product Card နှင့်']],
    ['type', ['Check the Production Month', 'ดูเดือนผลิต', 'ထုတ်လုပ်သည့်လကို စစ်ပါ'], ['Lots start again every month. Keyed wrong: change it here', 'Lot เริ่มนับใหม่ทุกเดือน ถ้าคีย์ผิดให้แก้ตรงนี้', 'Lot အမှတ် လတိုင်း ပြန်စသည်။ မှားလျှင် ဒီမှာ ပြင်ပါ']],
    ['scan', ['Still red? Ask the Store Admin', 'ยังแดงอยู่ ให้ถาม Store Admin', 'အနီရောင် ရှိနေသေးလျှင် Store Admin ကို မေးပါ'], ['Do not receive the same pallet twice', 'อย่ารับพาเลทเดิมซ้ำ', 'ပါလက်တစ်ခုတည်းကို နှစ်ကြိမ် မလက်ခံပါနှင့်']],
    ['check', ['Really another pallet: tick the box', 'เป็นของอีกพาเลทจริง ให้ติ๊กยืนยัน', 'တကယ် အခြားပါလက်ဖြစ်လျှင် အမှန်ခြစ်ပါ'], ['Then Review and Confirm. It stays listed in Duplicate Lots', 'แล้วตรวจสอบและยืนยัน รายการจะอยู่ในเมนู Lot ซ้ำ', 'ထို့နောက် စစ်ဆေး၍ အတည်ပြုပါ။ Duplicate Lots တွင် ပြနေမည်']]]],
  ['FIX', ['Correct a Receive', 'แก้ไขรับเข้า', 'အဝင်စာရင်း ပြင်ရန်'], [
    ['scan', ['Open the product', 'เปิดสินค้านั้น', 'ပစ္စည်းကို ဖွင့်ပါ'], ['Scan it again or search', 'สแกนอีกครั้งหรือค้นหา', 'ပြန်စကန်ဖတ်ပါ သို့မဟုတ် ရှာပါ']],
    ['list', ['Find the entry, tap Correct', 'หารายการที่ผิด แล้วกด "แก้ไข"', 'မှားသော စာရင်းကို ရှာပြီး Correct ကို နှိပ်ပါ'], ['In the Stock Card or Transaction History. Your name is recorded', 'ในสต็อกการ์ดหรือประวัติรายการ ระบบบันทึกชื่อคนแก้ไว้', 'စတော့ကတ် သို့မဟုတ် စာရင်းမှတ်တမ်းတွင်။ ပြင်သူ၏ အမည်ကို မှတ်တမ်းတင်သည်']],
    ['doc', ['Choose the reason', 'เลือกเหตุผล', 'အကြောင်းရင်း ရွေးပါ'], ['Wrong product: tap Cancel instead, then scan the right one', 'ผิดสินค้า: กด "ยกเลิก" แทน แล้วสแกนสินค้าที่ถูก', 'ပစ္စည်းမှားလျှင် Cancel ကို နှိပ်ပြီး အမှန်ကို စကန်ဖတ်ပါ']],
    ['type', ['Fix only what is wrong', 'แก้เฉพาะช่องที่ผิด', 'မှားသည်ကိုသာ ပြင်ပါ'], ['Lot No., Production Month, quantity or Shift', 'เลข Lot เดือนผลิต จำนวน หรือกะ', 'Lot အမှတ်၊ ထုတ်လုပ်သည့်လ၊ အရေအတွက် သို့မဟုတ် အဆိုင်း']],
    ['check', ['Review, then Confirm', 'ตรวจสอบ แล้วกดยืนยัน', 'စစ်ဆေးပြီး အတည်ပြုပါ'], ['The old entry is kept. See Correction History', 'รายการเดิมไม่หาย ดูได้ที่ประวัติการแก้ไข', 'စာရင်းဟောင်း မပျောက်ပါ။ ပြင်ဆင်မှု မှတ်တမ်းတွင် ကြည့်ပါ']]]],
  ['FIX', ['Correct an Issue', 'แก้ไขจ่ายออก', 'အထွက်စာရင်း ပြင်ရန်'], [
    ['scan', ['Open the product', 'เปิดสินค้านั้น', 'ပစ္စည်းကို ဖွင့်ပါ'], ['Scan it again or search', 'สแกนอีกครั้งหรือค้นหา', 'ပြန်စကန်ဖတ်ပါ သို့မဟုတ် ရှာပါ']],
    ['list', ['Find the entry, tap Correct', 'หารายการที่ผิด แล้วกด "แก้ไข"', 'မှားသော စာရင်းကို ရှာပြီး Correct ကို နှိပ်ပါ'], ['In the Stock Card or Transaction History. Your name is recorded', 'ในสต็อกการ์ดหรือประวัติรายการ ระบบบันทึกชื่อคนแก้ไว้', 'စတော့ကတ် သို့မဟုတ် စာရင်းမှတ်တမ်းတွင်။ ပြင်သူ၏ အမည်ကို မှတ်တမ်းတင်သည်']],
    ['doc', ['Choose the reason', 'เลือกเหตุผล', 'အကြောင်းရင်း ရွေးပါ'], ['Wrong product: tap Cancel instead, then scan the right one', 'ผิดสินค้า: กด "ยกเลิก" แทน แล้วสแกนสินค้าที่ถูก', 'ပစ္စည်းမှားလျှင် Cancel ကို နှိပ်ပြီး အမှန်ကို စကန်ဖတ်ပါ']],
    ['type', ['Fix only what is wrong', 'แก้เฉพาะช่องที่ผิด', 'မှားသည်ကိုသာ ပြင်ပါ'], ['Pallets, Production Date, Lot No., GIN / STN No. or Vehicle No.', 'จำนวนพาเลท วันที่ผลิต เลข Lot เลขที่เอกสาร หรือทะเบียนรถ', 'ပါလက်၊ ထုတ်လုပ်သည့်ရက်၊ Lot အမှတ်၊ GIN / STN အမှတ် သို့မဟုတ် ယာဉ်အမှတ်']],
    ['check', ['Review, then Confirm', 'ตรวจสอบ แล้วกดยืนยัน', 'စစ်ဆေးပြီး အတည်ပြုပါ'], ['The old entry is kept. See Correction History', 'รายการเดิมไม่หาย ดูได้ที่ประวัติการแก้ไข', 'စာရင်းဟောင်း မပျောက်ပါ။ ပြင်ဆင်မှု မှတ်တမ်းတွင် ကြည့်ပါ']]]],
  ['', ['Count the Stock', 'ตรวจนับสต็อก', 'လက်ကျန် ရေတွက်ရန်'], [
    ['list', ['Open Stock Count', 'เปิดเมนูตรวจนับสต็อก', 'Stock Count ကို ဖွင့်ပါ'], ['Count while no goods are moving', 'นับตอนที่ไม่มีของเข้าออก', 'ပစ္စည်း အဝင်အထွက် မရှိချိန်တွင် ရေတွက်ပါ']],
    ['scan', ['Scan the Product Card', 'สแกน Product Card', 'Product Card ကို စကန်ဖတ်ပါ'], ['Or search by code or name', 'หรือค้นหาด้วยรหัสหรือชื่อ', 'သို့မဟုတ် ကုဒ် သို့မဟုတ် အမည်ဖြင့် ရှာပါ']],
    ['type', ['Enter what is really there', 'ใส่จำนวนที่นับได้จริง', 'တကယ်ရှိသော အရေအတွက် ထည့်ပါ'], ['Full pallets and loose pieces', 'พาเลทเต็ม และเศษเป็นชิ้น', 'ပါလက်အပြည့်နှင့် အပိုခုရေ']],
    ['doc', ['Different? Find out why', 'ไม่ตรง ให้หาสาเหตุก่อน', 'ကွာခြားလျှင် အကြောင်းရင်း ရှာပါ'], ['Correct a wrong or missing entry first', 'แก้รายการที่คีย์ผิดหรือลืมคีย์ก่อน', 'မှားသော သို့မဟုတ် ကျန်ခဲ့သော စာရင်းကို အရင်ပြင်ပါ']],
    ['check', ['Still different: Adjust Stock', 'ยังต่างจริง ให้กดปรับยอด', 'ကွာခြားနေသေးလျှင် Adjust Stock'], ['Your name is recorded', 'ระบบบันทึกชื่อคนปรับไว้', 'သင့်အမည်ကို မှတ်တမ်းတင်သည်']]]],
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
$('i-close').onclick = () => $('item').close(); $('item').onclose = () => { if ($('item').open) return; cur = null; if ('sku' in here()) address(PAGES[view][0], true, true); document.title = `${PAGES[view][1]} · Finished Goods Stock`; drawHits(); if (view !== 'scan') ({ count: drawCount, month: drawMonth, sum: drawSum, old: drawOld, items: drawStock, log: drawLog, dup: drawDups, fix: drawFixes, label: drawLabels })[view]?.(); };
$('k-close').onclick = () => $('link').close(); $('kq').oninput = () => $('k-hits').innerHTML = $('kq').value.trim() ? items.filter(match($('kq').value)).slice(0, 20).map(line).join('') || none : '';
$('q').oninput = $('cust').onchange = $('size').onchange = $('instock').onchange = drawItems; $('lq').oninput = $('lstock').onchange = drawLabels; $('pdf').onclick = pdf;
// Excel files: what is on the page now, all transactions, or one product's stock card. The library loads on first use.
let excel; const loadExcel = () => excel ??= new Promise((yes, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js'; s.onload = () => yes(window.ExcelJS); s.onerror = () => { excel = null; s.remove(); no(Error('EXCEL')); }; document.head.append(s); });
const day = d => new Date(d + 'T00:00:00Z');
const COL = {
  opening: [['Opening', 'ยอดยกมา', 'အစလက်ကျန်'], 13, '#,##0', 1], adjust: [['Adjusted', 'ปรับจากการนับ', 'ညှိမှု'], 13, '+#,##0;-#,##0;0', 1], closing: [['Closing', 'ยอดปิด', 'အဆုံးလက်ကျန်'], 13, '#,##0', 1],
  system: [['In the system', 'ยอดในระบบ', 'စနစ်ရှိ လက်ကျန်'], 15, '#,##0'], counted: [['Counted', 'นับได้', 'ရေတွက်ရရှိ'], 13, '#,##0'], gap: [['Difference', 'ต่าง', 'ကွာခြားချက်'], 13, '+#,##0;-#,##0;0'], adjusted: [['Adjusted by', 'ปรับยอดโดย', 'ညှိသူ'], 16],
  age: [['Days since production', 'อายุ (วัน)', 'ရက်ပေါင်း'], 16, '#,##0'], since: [['Production date', 'วันที่ผลิต', 'ထုတ်လုပ်သည့်ရက်'], 44], left: [['Pcs. left', 'เหลือ (ชิ้น)', 'ကျန် (ခု)'], 14, '#,##0', 1], period: [['Date', 'วันที่', 'ရက်စွဲ'], 14],
  date: [['Date', 'วันที่', 'ရက်စွဲ'], 12, 'dd/mm/yyyy'], product: [['Product', 'สินค้า', 'ကုန်ပစ္စည်း'], 38], sku: [['Code', 'รหัส', 'ကုဒ်'], 20], size: [['Size', 'ขนาด', 'အရွယ်အစား'], 24], customer: [['Customer', 'ลูกค้า', 'ဖောက်သည်'], 20], group: [['Group', 'กลุ่ม', 'အုပ်စု'], 13],
  pack: [['Pcs. per pallet', 'ชิ้นต่อพาเลท', 'ပါလက်တစ်ခုလျှင် (ခု)'], 19, '#,##0'], pallets: [['Full pallets', 'พาเลทเต็ม', 'ပါလက် အပြည့်'], 15, '#,##0'], loose: [['Loose (pcs.)', 'เศษ (ชิ้น)', 'အပို (ခု)'], 12, '#,##0'], balance: [['Balance (pcs.)', 'คงเหลือ (ชิ้น)', 'လက်ကျန် (ခု)'], 15, '#,##0', 1],
  in: [['In', 'รับ', 'အဝင်'], 12, '#,##0', 1], out: [['Out', 'จ่าย', 'အထွက်'], 12, '#,##0', 1], after: [['Balance', 'คงเหลือ', 'လက်ကျန်'], 13, '#,##0'], doc: [['Document No.', 'เลขที่เอกสาร', 'စာရွက်စာတမ်း အမှတ်'], 18], lot: [['Lot No.', 'เลข Lot', 'Lot အမှတ်'], 12], lotm: [['Production month', 'เดือนผลิต', 'ထုတ်လုပ်သည့်လ'], 16], was: [['Before', 'ก่อนแก้', 'မပြင်မီ'], 40], became: [['After', 'หลังแก้', 'ပြင်ပြီး'], 40], reason: [['Reason', 'เหตุผล', 'အကြောင်းရင်း'], 26], first: [['Entered by', 'คีย์โดย', 'ထည့်သူ'], 16], fixer: [['Changed by', 'แก้โดย', 'ပြင်သူ'], 16],
  car: [['Vehicle No.', 'ทะเบียนรถ', 'ယာဉ်အမှတ်'], 14], shift: [['Shift', 'กะ', 'အဆိုင်း'], 14], made: [['Production date', 'วันที่ผลิต', 'ထုတ်လုပ်သည့်ရက်'], 14, 'dd/mm/yyyy'], approved: [['Approved by', 'ผู้อนุมัติ', 'ခွင့်ပြုသူ'], 18], note: [['Remark', 'หมายเหตุ', 'မှတ်ချက်'], 28], by: [['Recorded by', 'ผู้บันทึก', 'မှတ်တမ်းတင်သူ'], 16],
};
const moveRow = (m, i = {}) => ({ date: day(m.move_date), product: i.description, sku: m.sku, customer: i.customer, in: m.dir === 'IN' ? +m.qty : null, out: m.dir === 'OUT' ? +m.qty : null, after: +m.balance_after, doc: m.doc_no, lot: m.lot, lotm: m.lot_month && mY(m.lot_month), car: m.car_no, shift: m.shift, made: m.made_on ? day(m.made_on) : null, approved: m.approved_by, note: [m.count_id && 'Stock count adjustment', m.reverses && 'Reversal', m.corrects && 'Corrected entry', m.reason, m.note, m.approved_by && 'Approved by ' + m.approved_by].filter(Boolean).join(' · '), by: m.by_name || (m.source === 'app' ? '' : 'Excel') });
async function book(file, title, sub, keys, rows) {
  const X = await loadExcel(), wb = new X.Workbook(), ws = wb.addWorksheet(title, { views: [{ state: 'frozen', ySplit: 5 }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '5:5', margins: { left: .4, right: .4, top: .5, bottom: .5, header: .2, footer: .2 } } });
  const now = new Date(), font = { name: 'Tahoma', size: 10 }, line = { style: 'thin', color: { argb: 'FFD5DBE1' } }, last = 5 + rows.length, end = ws.getColumn(keys.length).letter;
  ws.columns = keys.map(k => ({ key: k, width: COL[k][1] }));
  [[CONFIG.COMPANY || '', 11], [title, 16], [[sub, `As of ${today().split('-').reverse().join('/')} ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`].filter(Boolean).join(' · '), 10]].forEach(([t, size], n) => { const c = ws.getCell(n + 1, 1); c.value = t; c.font = { ...font, size, bold: n < 2 }; });
  const sums = keys.filter(k => COL[k][3]); if (rows.length && sums.length) { const r = ws.getRow(4); keys.forEach((k, n) => { if (COL[k][3]) { const L = ws.getColumn(n + 1).letter, c = r.getCell(n + 1); c.value = { formula: `SUBTOTAL(109,${L}6:${L}${last})`, result: rows.reduce((a, x) => a + (x[k] || 0), 0) }; c.numFmt = '#,##0'; c.font = { ...font, bold: true }; } }); const n = keys.findIndex(k => COL[k][3]); if (n) { r.getCell(n).value = 'Total'; r.getCell(n).font = { ...font, bold: true }; r.getCell(n).alignment = { horizontal: 'right' }; } }
  const head = ws.getRow(5); head.height = 52; keys.forEach((k, n) => { const c = head.getCell(n + 1); c.value = COL[k][0].join('\n'); c.font = { ...font, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D2D3E' } }; c.alignment = { wrapText: true, vertical: 'middle', horizontal: COL[k][2]?.startsWith('#') ? 'right' : 'left' }; });
  for (const x of rows) { const r = ws.addRow(keys.map(k => x[k] === '' || x[k] == null ? null : x[k])); keys.forEach((k, n) => { const c = r.getCell(n + 1); c.font = font; c.border = { bottom: line }; if (COL[k][2]) c.numFmt = COL[k][2]; if (k === 'date' || k === 'made') c.alignment = { horizontal: 'left' }; }); }
  ws.autoFilter = `A5:${end}${last}`;
  await save(`${file}-${today()}.xlsx`, new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
const EXPORT = {
  items() {
    const f = [cat, $('cust').value, $('size').value && $('size').selectedOptions[0].textContent, $('q').value.trim() && `"${$('q').value.trim()}"`, $('instock').checked && 'In stock only'].filter(Boolean).join(' · ');
    return book('Finished-Goods-Inventory', 'Finished Goods Inventory', f, ['product', 'sku', 'size', 'customer', 'group', 'pack', 'pallets', 'loose', 'balance'], shown.map(i => { const p = i.pack_size > 0 ? +i.pack_size : 0, n = p ? Math.floor(i.balance / p) : null; return { product: i.description, sku: i.sku, size: i.type_size, customer: i.customer, group: i.category, pack: p || null, pallets: n, loose: p ? i.balance - n * p : null, balance: +i.balance }; }));
  },
  async log() {      // Receive or Issue alone leaves out the columns that belong to the other
    const by = Object.fromEntries(items.map(i => [i.sku, i])), r = span.log, l = (await (r ? store.between(r.from, r.to) : store.every())).filter(m => !way || m.dir === way), skip = { IN: ['out', 'car'], OUT: ['in', 'shift', 'lotm'] }[way] || [], name = { IN: 'Receive', OUT: 'Issue' }[way] || 'Transaction History';
    return book(name.replace(' ', '-'), name, spanText(r), ['date', 'product', 'sku', 'customer', 'in', 'out', 'after', 'made', 'lot', 'lotm', 'doc', 'car', 'shift', 'note', 'by'].filter(k => !skip.includes(k)), l.map(m => moveRow(m, by[m.sku])));
  },
  async fix() { const by = Object.fromEntries(items.map(i => [i.sku, i])); await drawFixes(); const name = { IN: 'Receive', OUT: 'Issue' }[fway]; return book('Correction-History' + (name ? '-' + name : ''), 'Correction History', [name, spanText(span.fix)].filter(Boolean).join(' · '), ['date', 'product', 'sku', 'was', 'became', 'reason', 'first', 'fixer'], shownFixes().map(c => ({ date: day(c.by.move_date), product: by[c.was.sku]?.description, sku: c.was.sku, was: brief(c.was), became: c.now ? brief(c.now) : 'Cancelled', reason: c.by.reason, first: c.was.by_name, fixer: c.by.by_name }))); },
  async dup() { const by = Object.fromEntries(items.map(i => [i.sku, i])); await drawDups(); return book('Duplicate-Lots', 'Duplicate Lots', `Production month ${mY($('dmon').value)}`, ['product', 'sku', 'lotm', 'lot', 'date', 'note', 'by'], dups.flatMap(d => d.rows.map(m => ({ product: by[d.sku]?.description, sku: d.sku, lotm: mY(monthOf(m)), lot: runs(d.lots), date: day(m.move_date), note: brief(m), by: m.by_name || 'Excel' })))); },
  async count() {
    await drawCount(); const by = Object.fromEntries(items.map(i => [i.sku, i])), r = countSpan(), sub = [{ diff: 'Different', left: 'Not counted' }[cway], spanText(r)].filter(Boolean).join(' · ');
    if (cway === 'left') return book('Stock-Count-Not-Counted', 'Stock Count', sub, ['product', 'sku', 'size', 'customer', 'balance'], notCounted().map(i => ({ product: i.description, sku: i.sku, size: i.type_size, customer: i.customer, balance: i.balance })));
    return book('Stock-Count', 'Stock Count', sub, ['date', 'product', 'sku', 'size', 'system', 'counted', 'gap', 'adjusted', 'note', 'by'], shownCounts().map(c => ({ date: day(c.count_date), product: by[c.sku]?.description, sku: c.sku, size: by[c.sku]?.type_size, system: +c.system, counted: +c.counted, gap: c.counted - c.system, adjusted: c.adjusted_by, note: c.note, by: c.by_name })));
  },
  async old() { await drawOld(); return book('Old-Stock', 'Old Stock', `Made before ${mY(cutoff(2))}`, ['product', 'sku', 'size', 'customer', 'lot', 'since', 'age', 'left'], olds.flatMap(({ i, l }) => l.map(x => ({ product: i.description, sku: i.sku, size: i.type_size, customer: i.customer, lot: x.lot, since: madeText(x)[0], age: age(x), left: x.left })))); },
  async month() { await drawMonth(); const m = $('b-mon'); return book('Monthly-Balance-' + m.value, 'Monthly Balance', [m.selectedOptions[0].textContent, bcat, $('b-find').value.trim()].filter(Boolean).join(' · '), ['product', 'sku', 'size', 'customer', 'group', ...BAL], bRows.map(o => ({ product: o.i.description, sku: o.i.sku, size: o.i.type_size, customer: o.i.customer, group: o.i.category, ...Object.fromEntries(BAL.map(k => [k, o[k]])) }))); },
  async sum() { await drawSum(); return book('Summary', 'Summary', [mcat, spanText(sumSpan())].filter(Boolean).join(' · '), ['period', 'in', 'out'], sumRows.map(([k, o]) => ({ period: mY(k), in: o.IN, out: o.OUT }))); },
  async card() { const i = cur, l = await store.every(i.sku); return book(`Stock-Card-${i.sku}`, 'Stock Card', [i.description, i.sku, i.type_size, i.customer].filter(Boolean).join(' · '), ['date', 'in', 'out', 'after', 'made', 'lot', 'lotm', 'doc', 'car', 'shift', 'note', 'by'], [{ after: +i.opening, note: 'Opening' }, ...l.map(m => moveRow(m))]); },
};
$('ways').onclick = e => { const b = e.target.closest('button'); if (b) { way = b.dataset.way; drawRows(); } };
all('[data-xls]').forEach(b => b.onclick = async () => { b.disabled = true; try { await EXPORT[b.dataset.xls](); } catch (e) { toast(why(e)); } finally { b.disabled = false; } });
$('users').onclick = async e => { const li = e.target.closest('button')?.closest('li'); if (!li) return; const r = li.querySelector('select').value; try { await store.setUser({ id: li.dataset.id, name: li.querySelector('input').value.trim(), role: r === 'off' ? 'staff' : r, active: r !== 'off' }); toast(['Saved', 'บันทึกแล้ว', 'သိမ်းပြီးပါပြီ']); } catch (x) { toast(why(x)); } };
$('s-see').onchange = () => $('password').type = $('s-see').checked ? 'text' : 'password';
$('login').onsubmit = async e => { e.preventDefault(); $('s-err').textContent = ''; try { await store.login($('email').value.trim(), $('password').value); $('password').value = ''; $('s-see').checked = false; $('s-see').onchange(); boot(); } catch (x) { $('s-err').innerHTML = say(why(x)); } };
// Forgot password: the answer is the same whether or not the email has an account, so nobody can test addresses.
const lost = (o, m) => { $('login').hidden = o; $('lost').hidden = !o; $('l-msg').className = m ? 'bad' : ''; $('l-msg').innerHTML = m ? say(m) : ''; if (o) { $('l-mail').value = $('email').value; $('l-mail').focus(); } };
$('forgot').onclick = () => lost(true); $('l-back').onclick = () => lost(false);
$('lost').onsubmit = async e => {
  e.preventDefault(); $('l-go').disabled = true; $('l-msg').textContent = ''; let m = ['If this email has an account, the link is on its way. Check the Spam folder too', 'ถ้าอีเมลนี้มีบัญชี ระบบส่งลิงก์ให้แล้ว ดูในโฟลเดอร์สแปมด้วย', 'ဤအီးမေးလ်တွင် အကောင့်ရှိလျှင် လင့်ခ် ပို့ပြီးပါပြီ။ Spam ဖိုင်တွဲကိုလည်း ကြည့်ပါ'], bad = '';
  try { await store.forgot($('l-mail').value.trim()); } catch (x) { m = why(x); bad = 'bad'; } $('l-msg').className = bad; $('l-msg').innerHTML = say(m); $('l-go').disabled = false;
};
function resetView(on) { reset = on; const o = $('p-old'); o.required = !on; o.closest('label').hidden = on; $('p-hi').hidden = !on; $('p-hi').querySelector('b').textContent = on ? me.email || '' : ''; $('p-mail').value = me.email || ''; $('v-pass').hidden = !on; }
$('p-see').onchange = () => ['p-old', 'p-new', 'p-two'].forEach(i => $(i).type = $('p-see').checked ? 'text' : 'password');
$('pass').onsubmit = async e => {
  e.preventDefault(); const [old, now, two2] = ['p-old', 'p-new', 'p-two'].map((i, n) => reset && !n ? null : $(i).value), bad = now.length < 8 ? 'WEAK_PASS' : now !== two2 ? 'NOT_SAME' : now === old ? 'SAME_PASS' : ''; $('p-err').textContent = '';
  if (bad) return $('p-err').innerHTML = say(MSG[bad]); $('p-go').disabled = true;
  try { await store.password(old, now); $('pass').reset(); if (reset) { resetView(false); boot(); } $('p-see').onchange(); $('p-mail').value = me.email || ''; toast(['Password changed', 'เปลี่ยนรหัสผ่านแล้ว', 'စကားဝှက် ပြောင်းပြီးပါပြီ']); }
  catch (x) { $('p-err').innerHTML = say(why(x)); } finally { $('p-go').disabled = false; }
};
$('github').onclick = () => store.github().catch(x => toast(why(x)));
const out = async () => { await store.logout(); location.reload(); }; $('logout1').onclick = out; $('who').onclick = out;
$('reset').onclick = () => { const b = $('reset'); if (b.dataset.sure) { store.reset(); location.reload(); } else { b.dataset.sure = 1; b.innerHTML = two('Tap again to clear', 'กดอีกครั้งเพื่อล้าง', 'ဖျက်ရန် ထပ်နှိပ်ပါ'); } };
document.addEventListener('visibilitychange', async () => { if (document.hidden) stop(); else if (cloud && me?.active) { try { await fresh(); if (cur) { bal(); calc(); drawCard(); } } catch {} } });

async function boot() {
  $('loading').hidden = false; $('login').hidden = true;
  try {
    me = await store.start(); if (!me) { if (badLink || reset) { reset = badLink = false; lost(true, MSG.BAD_LINK); } else $('login').hidden = false; return; }
    if (reset) return resetView(true);
    if (cloud) { $('who').hidden = false; $('who').innerHTML = `${esc(me.name)}<small>${flat('Sign Out', 'ออก', 'ထွက်ရန်')}</small>`; }
    if (!me.active) { $('wait').hidden = false; return; }
    await fresh(); $('trial').hidden = cloud; document.querySelector('nav').hidden = $('menu').hidden = false; document.querySelector('[data-v=users]').hidden = me.role !== 'admin'; document.querySelector('[data-v=pass]').hidden = !cloud; $('p-mail').value = me.email || '';
    fillMonths('month'); fillMonths('dmon'); countDups(); countOld(); setDir(null); show('scan', true); follow();
  } catch (e) { toast(why(e)); $('loading').innerHTML = two('Could not load the data. Refresh to try again', 'โหลดข้อมูลไม่สำเร็จ รีเฟรชเพื่อลองใหม่', 'ဒေတာ ဖွင့်၍ မရပါ။ Refresh လုပ်ပြီး ထပ်ကြိုးစားပါ'); return; }
  finally { if (me !== undefined) $('loading').hidden = true; }
}
$('github').hidden = !CONFIG.GITHUB_LOGIN; boot(); window.claude?.use?.('downloads').then(d => downloads = d);
}
