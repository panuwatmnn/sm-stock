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
    this.own = { moves: own.moves || [], codes: own.codes || {} };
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
  async fixes() { return pairs(this.own.moves.filter(m => m.reverses || m.corrects), this.own.moves); }
  async between(from, to) { return (await this.every()).filter(m => m.move_date >= from && m.move_date <= to); }
  async first() { return this.base[0]?.move_date || today(); }
  async receipts(from) { return [...this.base, ...this.own.moves].filter(m => m.move_date >= from); }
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
  between(from, to) { return this.every('', q => q.gte('move_date', from).lte('move_date', to)); }
  async first() { const r = await this.ask(this.db.from('moves').select('move_date').order('move_date').limit(1)); return r[0]?.move_date || today(); }
  receipts(from) { return this.every('', q => q.gte('move_date', from)); }
  args(m) { return { p_dir: m.dir, p_qty: m.qty, p_doc: m.doc_no || '', p_lot: m.lot || '', p_car: m.car_no || '', p_shift: m.shift || '', p_note: m.note || '', p_approved: m.approved_by || '', p_month: m.lot_month || '', p_again: !!m.again, ...(m.made_on && { p_made: m.made_on }) }; }
  correct({ id, of, reason, next }) { return this.ask(this.db.rpc('correct_move', { p_id: id, p_of: of, p_reason: reason, ...(next && { p_new: next.id, ...this.args(next) }) })); }
  recent() { return this.ask(this.db.from('moves').select('*').order('seq', { ascending: false }).limit(300)); }
  post(m) { return this.ask(this.db.rpc('post_move', { p_id: m.id, p_sku: m.sku, ...this.args(m) })); }
  link(code, sku) { return this.ask(this.db.rpc('link_barcode', { p_code: code, p_sku: sku })); }
  users() { return this.ask(this.db.from('profiles').select('*').order('created_at')); }
  setUser(u) { return this.ask(this.db.rpc('set_user', { p_id: u.id, p_name: u.name, p_role: u.role, p_active: u.active })); }
}
