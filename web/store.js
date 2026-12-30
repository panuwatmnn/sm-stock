// Two stores with the same methods: Supabase for real use, this browser for trial.
const newId = () => crypto.randomUUID ? crypto.randomUUID() :
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' });      // the warehouse's day, the same as the database, whatever the phone is set to

// A Lot is known by its number and the month it was made. Entries from before that was recorded count in the month they were received.
const monthOf = m => m.lot_month || m.move_date.slice(0, 7);
const holds = (list, l) => String(list || '').split(/[,\s]+/).some(p => { const r = p.match(/^(\d+)-(\d+)$/); return r && /^\d+$/.test(l) ? +l >= +r[1] && +l <= +r[2] : /^\d+$/.test(p) && /^\d+$/.test(l) ? +p === +l : !!p && p.toLowerCase() === l.toLowerCase(); });
const sameLot = (rows, lot, month, not) => lot ? rows.find(m => m.dir === 'IN' && m.qty > 0 && !m.reverses && m.id !== not && monthOf(m) === month && holds(m.lot, lot) && !rows.some(x => x.reverses === m.id)) : undefined;

class TrialStore {
  trial = true;
  key = 'sm-stock-trial-v1';
  async start() {
    const r = await fetch(CONFIG.TRIAL_DATA); if (!r.ok) throw Error('LOAD');
    const base = await r.json();
    let own = {}; try { own = JSON.parse(localStorage.getItem(this.key)) || {}; } catch {}
    this.own = { moves: own.moves || [], codes: own.codes || {}, counts: own.counts || [] };
    this.list = base.items; this.base = base.moves;
    const by = Object.fromEntries(this.list.map(i => [i.sku, i]));
    for (const m of this.own.moves) if (by[m.sku]) by[m.sku].balance += m.dir === 'IN' ? m.qty : -m.qty;
    return { name: 'Trial', role: 'staff', active: true };
  }
  save() { localStorage.setItem(this.key, JSON.stringify(this.own)); }
  async items() { return this.list; }
  async codes() { return this.own.codes; }
  async card(sku) { return [...this.base, ...this.own.moves].filter(m => m.sku === sku).reverse(); }
  async every(sku) { return [...this.base, ...this.own.moves].filter(m => !sku || m.sku === sku); }
  async recent() { return [...this.base, ...this.own.moves].slice(-300).reverse(); }
  async post(m) {
    const it = this.list.find(i => i.sku === m.sku); let { dir, qty } = m;
    if (dir === 'IN' && !m.again && sameLot(await this.card(m.sku), m.lot, m.lot_month)) throw Error('DUP_LOT');
    const bal = it.balance + (dir === 'IN' ? qty : -qty);
    if (dir === 'OUT' && bal < 0) throw Error('NOT_ENOUGH');
    return this.add(it, bal, [this.row({ ...m, balance_after: bal })]);
  }
  row(m) { const { again, ...r } = m; return { ...r, move_date: today(), created_at: new Date().toISOString(), by_name: 'Trial', source: 'app' }; }
  add(it, bal, rows) {
    const was = this.own.moves; this.own.moves = [...was, ...rows];
    try { this.save(); } catch { this.own.moves = was; throw Error('SAVE'); }
    it.balance = bal; return rows.at(-1);
  }
  async correct({ id, of, reason, next }) {      // the wrong entry stays: a reversal, then the right entry (or none: only cancelled)
    const o = this.own.moves.find(x => x.id === of); if (!o || o.reverses) throw Error('BAD_REVERSE');
    if (this.own.moves.some(x => x.reverses === of)) throw Error('ALREADY_REVERSED');
    const it = this.list.find(i => i.sku === o.sku), mid = it.balance - (o.dir === 'IN' ? o.qty : -o.qty), bal = next ? mid + (next.dir === 'IN' ? next.qty : -next.qty) : mid;
    if (next?.dir === 'IN' && !next.again && sameLot(await this.card(o.sku), next.lot, next.lot_month, of)) throw Error('DUP_LOT');
    if (bal < 0 && bal < it.balance) throw Error('NOT_ENOUGH');
    const rows = [this.row({ id, sku: o.sku, dir: o.dir === 'IN' ? 'OUT' : 'IN', qty: o.qty, balance_after: mid, doc_no: o.doc_no, lot: o.lot, lot_month: o.lot_month, car_no: o.car_no, shift: o.shift, made_on: o.made_on, reason, reverses: of })];
    if (next) rows.push(this.row({ ...next, sku: o.sku, balance_after: bal, reason, corrects: of }));
    return this.add(it, bal, rows);
  }
  all() { return this.every(); }
  async fixes() { return pairs(this.own.moves.filter(m => m.reverses || m.corrects), this.own.moves); }
  async between(from, to) { return (await this.every()).filter(m => m.move_date >= from && m.move_date <= to); }
  async receipts(from) { return [...this.base, ...this.own.moves].filter(m => m.move_date >= from); }
  async counts(from, to) { return this.own.counts.filter(c => c.count_date >= from && c.count_date <= to).reverse(); }
  async count({ id, sku, counted, note }) {
    const c = { id, sku, system: this.list.find(i => i.sku === sku).balance, counted, note, count_date: today(), created_at: new Date().toISOString(), by_name: 'Trial', adjusted_by: '' }, was = this.own.counts;
    this.own.counts = [...was, c]; try { this.save(); } catch { this.own.counts = was; throw Error('SAVE'); } return c;
  }
  async adjust(id) {
    const l = this.own.counts, c = l.find(x => x.id === id), done = this.own.moves.find(m => m.count_id === id); if (done) return done; if (l.findLast(x => x.sku === c.sku) !== c) throw Error('OLD_COUNT');
    const it = this.list.find(i => i.sku === c.sku), d = c.counted - c.system, bal = it.balance + d; if (!d) throw Error('NO_DIFF'); if (bal < 0) throw Error('NOT_ENOUGH');
    c.adjusted_by = 'Trial'; c.adjusted_at = new Date().toISOString(); try { return this.add(it, bal, [this.row({ id: newId(), sku: c.sku, dir: d > 0 ? 'IN' : 'OUT', qty: Math.abs(d), balance_after: bal, note: c.note, count_id: id })]); } catch (e) { c.adjusted_by = ''; throw e; }
  }
  async link(code, sku) { this.own.codes[code] = sku; this.save(); }
  reset() { localStorage.removeItem(this.key); }
}

// Corrections, newest first: what was entered, what took its place (nothing if only cancelled), who changed it and why.
const pairs = (rows, olds) => { const was = Object.fromEntries(olds.map(m => [m.id, m])), now = Object.fromEntries(rows.filter(m => m.corrects).map(m => [m.corrects, m])); return rows.filter(m => m.reverses).reverse().map(by => ({ by, was: was[by.reverses], now: now[by.reverses] })).filter(c => c.was); };

class CloudStore {
  // implicit: a reset link asked for on a computer must also open on a phone
  constructor() { this.db = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY, { auth: { flowType: 'implicit' } }); }
  async ask(q) { const { data, error } = await q; if (error) throw Error(error.message); return data; }
  async start() {
    const { data } = await this.db.auth.getSession(); if (!data.session) return null;
    return this.ask(this.db.from('profiles').select('*').eq('id', data.session.user.id).single());
  }
  async login(email, password) { const { error } = await this.db.auth.signInWithPassword({ email, password }); if (error) throw Error(error.code === 'email_not_confirmed' ? 'NOT_CONFIRMED' : error.status === 429 ? 'TOO_MANY' : error.status === 400 ? 'LOGIN' : error.message); }
  async github() { const { error } = await this.db.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: location.origin + location.pathname } }); if (error) throw Error('LOGIN'); }
  async password(old, now) {       // the current password first: a phone may be left signed in
    if (old !== null) {               // null: came from the link in the email
      const { data } = await this.db.auth.getUser(), a = await this.db.auth.signInWithPassword({ email: data.user?.email, password: old });
      if (a.error) throw Error(a.error.status === 400 ? 'WRONG_PASS' : a.error.message);
    }
    const { error } = await this.db.auth.updateUser({ password: now });
    if (error) throw Error({ weak_password: 'WEAK_PASS', same_password: 'SAME_PASS' }[error.code] || error.message);
    try { await this.db.auth.signOut({ scope: 'others' }); } catch {}
  }
  async forgot(email) { const { error } = await this.db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }); if (error) throw Error(error.status === 429 ? 'TOO_MANY' : /not authorized|sending/i.test(error.message) ? 'NO_MAIL' : error.message); }
  logout() { return this.db.auth.signOut(); }
  items() { return this.ask(this.db.from('items').select('*').order('sku')); }
  async codes() { return Object.fromEntries((await this.ask(this.db.from('barcodes').select('code,sku'))).map(c => [c.code, c.sku])); }
  card(sku) { return this.ask(this.db.from('moves').select('*').eq('sku', sku).order('seq', { ascending: false }).limit(1000)); }
  async every(sku, only = q => q) {      // oldest first, all of it: the database answers 1,000 rows at a time
    const l = []; for (;;) { let q = only(this.db.from('moves').select('*')).order('seq').limit(1000); if (l.length) q = q.gt('seq', l.at(-1).seq); if (sku) q = q.eq('sku', sku); const r = await this.ask(q); l.push(...r); if (r.length < 1000) return l; }
  }
  async fixes() {
    const l = await this.every('', q => q.or('reverses.not.is.null,corrects.not.is.null')), ids = l.map(m => m.reverses).filter(Boolean), olds = [];
    for (let n = 0; n < ids.length; n += 100) olds.push(...await this.ask(this.db.from('moves').select('*').in('id', ids.slice(n, n + 100))));
    return pairs(l, olds);
  }
  // Every entry, kept in memory: entries never change, so later only the new ones are asked for (and the last few again, in case two were saved at the same moment).
  all() {
    return this.busy = (this.busy || Promise.resolve()).catch(() => {}).then(async () => {
      const k = this.kept ??= [], from = k.at(-50)?.seq ?? 0, l = await this.every('', q => q.gt('seq', from)), have = new Set(k.slice(-50).map(m => m.id));
      const add = l.filter(m => !have.has(m.id)); if (add.length) this.kept = [...k, ...add].sort((a, b) => a.seq - b.seq); return this.kept;
    });
  }
  between(from, to) { return this.every('', q => q.gte('move_date', from).lte('move_date', to)); }
  receipts(from) { return this.every('', q => q.gte('move_date', from)); }
  args(m) { return { p_dir: m.dir, p_qty: m.qty, p_doc: m.doc_no || '', p_lot: m.lot || '', p_car: m.car_no || '', p_shift: m.shift || '', p_note: m.note || '', p_approved: m.approved_by || '', p_month: m.lot_month || '', p_again: !!m.again, ...(m.made_on && { p_made: m.made_on }) }; }
  correct({ id, of, reason, next }) { return this.ask(this.db.rpc('correct_move', { p_id: id, p_of: of, p_reason: reason, ...(next && { p_new: next.id, ...this.args(next) }) })); }
  recent() { return this.ask(this.db.from('moves').select('*').order('seq', { ascending: false }).limit(300)); }
  post(m) { return this.ask(this.db.rpc('post_move', { p_id: m.id, p_sku: m.sku, ...this.args(m) })); }
  async counts(from, to) { const l = []; for (;;) { let q = this.db.from('counts').select('*').gte('count_date', from).lte('count_date', to).order('seq', { ascending: false }).limit(1000); if (l.length) q = q.lt('seq', l.at(-1).seq); const r = await this.ask(q); l.push(...r); if (r.length < 1000) return l; } }
  count(c) { return this.ask(this.db.rpc('save_count', { p_id: c.id, p_sku: c.sku, p_counted: c.counted, p_note: c.note })); }
  adjust(id) { return this.ask(this.db.rpc('adjust_count', { p_id: id })); }
  link(code, sku) { return this.ask(this.db.rpc('link_barcode', { p_code: code, p_sku: sku })); }
  users() { return this.ask(this.db.from('profiles').select('*').order('created_at')); }
  setUser(u) { return this.ask(this.db.rpc('set_user', { p_id: u.id, p_name: u.name, p_role: u.role, p_active: u.active })); }
}

// What really came in and went out: cancelled entries and their reversals are left out, and a corrected entry counts on the day it first came in.
function real(rows) {
  const gone = new Set(rows.map(m => m.reverses).filter(Boolean)), by = new Map(rows.map(m => [m.id, m])), day = m => by.has(m.corrects) ? day(by.get(m.corrects)) : m.move_date;
  return rows.filter(m => !m.reverses && !gone.has(m.id)).map(m => ({ ...m, day: day(m), qty: Number(m.qty) }));
}
const cutoff = (n, d = today()) => { const [y, m, x] = d.split('-').map(Number), last = new Date(Date.UTC(y, m - n, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 - n, Math.min(x, last))).toISOString().slice(0, 10); };
const endOf = m => { const [y, n] = m.split('-').map(Number); return new Date(Date.UTC(y, n, 0)).toISOString().slice(0, 10); };
const lotSet = s => { const o = new Set(); for (const p of String(s || '').toLowerCase().split(/[,\s]+/).filter(Boolean)) { const r = p.match(/^(\d+)-(\d+)$/); if (r && r[2] - r[1] >= 0 && r[2] - r[1] < 3000) for (let n = +r[1]; n <= +r[2]; n++) o.add(String(n)); else o.add(/^\d+$/.test(p) ? String(+p) : p); } return o; };
// What one product still has, by production date, oldest first. An issue takes from its own Lot, then from its own production date or month,
// and what is left from the oldest goods. made: the production date, or the latest day it can be when only the month or the day of receiving is known (sure = 'month', 'in').
// Stock from before the first entry has no date at all (sure = 'open'): it was made before `start`.
function onHand(rows, balance, start) {
  const list = real(rows), sum = list.reduce((a, m) => a + (m.dir === 'IN' ? m.qty : -m.qty), 0), l = [];
  if (balance - sum > 0) l.push({ made: start, sure: 'open', lot: '', left: balance - sum, lots: new Set() });
  let spare = Math.min(0, balance - sum);
  for (const m of list) if (m.dir === 'IN' ? m.qty > 0 : m.qty < 0) { const end = m.lot_month && endOf(m.lot_month), old = end && end < m.day; l.push({ made: m.made_on || (old ? end : m.day), sure: m.made_on ? 'day' : old ? 'month' : 'in', lot: m.lot || '', left: Math.abs(m.qty), lots: lotSet(m.lot) }); }
  l.sort((a, b) => a.made < b.made ? -1 : a.made > b.made ? 1 : 0);
  const take = (n, ok) => { for (const x of l) { if (!n) break; if (x.left && ok(x)) { const k = Math.min(n, x.left); x.left -= k; n -= k; } } return n; };
  const outs = list.filter(m => m.dir === 'OUT' ? m.qty > 0 : m.qty < 0).map(m => ({ n: Math.abs(m.qty), made: m.made_on, lots: lotSet(m.lot) }));
  const same = (x, o) => [...o.lots].some(k => x.lots.has(k)), month = (x, o) => x.made.slice(0, 7) === o.made.slice(0, 7);
  for (const o of outs) if (o.lots.size && o.made) o.n = take(o.n, x => same(x, o) && month(x, o));      // the surest matches first, for all issues
  for (const o of outs) if (o.lots.size) o.n = take(o.n, x => same(x, o));
  for (const o of outs) if (o.made) { o.n = take(o.n, x => x.made === o.made); o.n = take(o.n, x => month(x, o)); }
  for (const o of outs) spare -= o.n; take(-spare, () => true);
  return l.filter(x => x.left > 0);
}
