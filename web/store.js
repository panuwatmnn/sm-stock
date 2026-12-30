// Two stores with the same methods: Supabase for real use, this browser for trial.
const newId = () => crypto.randomUUID ? crypto.randomUUID() :
  '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`; };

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
    if (m.reverses) {
      const o = this.own.moves.find(x => x.id === m.reverses);
      if (!o || o.reverses) throw Error('BAD_REVERSE');
      if (this.own.moves.some(x => x.reverses === o.id)) throw Error('ALREADY_REVERSED');
      dir = o.dir === 'IN' ? 'OUT' : 'IN'; qty = o.qty;
    }
    const bal = it.balance + (dir === 'IN' ? qty : -qty);
    if (dir === 'OUT' && bal < 0) throw Error('NOT_ENOUGH');
    const row = { ...m, dir, qty, balance_after: bal, move_date: today(), created_at: new Date().toISOString(), by_name: 'Trial', source: 'app' };
    this.own.moves.push(row);
    try { this.save(); } catch { this.own.moves.pop(); throw Error('SAVE'); }
    it.balance = bal; return row;
  }
  async link(code, sku) { this.own.codes[code] = sku; this.save(); }
  reset() { localStorage.removeItem(this.key); }
}

class CloudStore {
  constructor() { this.db = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY, { auth: { flowType: 'pkce' } }); }
  async ask(q) { const { data, error } = await q; if (error) throw Error(error.message); return data; }
  async start() {
    const { data } = await this.db.auth.getSession(); if (!data.session) return null;
    return this.ask(this.db.from('profiles').select('*').eq('id', data.session.user.id).single());
  }
  async login(email, password) { const { error } = await this.db.auth.signInWithPassword({ email, password }); if (error) throw Error('LOGIN'); }
  async github() { const { error } = await this.db.auth.signInWithOAuth({ provider: 'github', options: { redirectTo: location.origin + location.pathname } }); if (error) throw Error('LOGIN'); }
  logout() { return this.db.auth.signOut(); }
  items() { return this.ask(this.db.from('items').select('*').order('sku')); }
  async codes() { return Object.fromEntries((await this.ask(this.db.from('barcodes').select('code,sku'))).map(c => [c.code, c.sku])); }
  card(sku) { return this.ask(this.db.from('moves').select('*').eq('sku', sku).order('seq', { ascending: false }).limit(1000)); }
  async every(sku) {      // oldest first, all of it: the database answers 1,000 rows at a time
    const l = []; for (;;) { let q = this.db.from('moves').select('*').order('seq').limit(1000); if (l.length) q = q.gt('seq', l.at(-1).seq); if (sku) q = q.eq('sku', sku); const r = await this.ask(q); l.push(...r); if (r.length < 1000) return l; }
  }
  recent() { return this.ask(this.db.from('moves').select('*').order('seq', { ascending: false }).limit(300)); }
  post(m) { return this.ask(this.db.rpc('post_move', { p_id: m.id, p_sku: m.sku, p_dir: m.dir ?? null, p_qty: m.qty ?? null, p_doc: m.doc_no || '', p_lot: m.lot || '', p_car: m.car_no || '', p_shift: m.shift || '', p_note: m.note || '', p_reverses: m.reverses || null, ...(m.approved_by && { p_approved: m.approved_by }) })); }
  link(code, sku) { return this.ask(this.db.rpc('link_barcode', { p_code: code, p_sku: sku })); }
  users() { return this.ask(this.db.from('profiles').select('*').order('created_at')); }
  approvers() { return this.ask(this.db.rpc('approvers')); }
  setUser(u) { return this.ask(this.db.rpc('set_user', { p_id: u.id, p_name: u.name, p_role: u.role, p_active: u.active })); }
}
