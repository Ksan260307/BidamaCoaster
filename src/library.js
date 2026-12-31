// 名前をつけて保存したコースの置き場。1つのコース = 1つのキー（marble.b.<id>）。
const P = 'marble.b.';
export class Library {
  constructor(store) { this.s = store; this.m = null; this.on = null; } // on(id, 'put'|'del')：保存先がほかにもあるとき（iPad用のページ）に知らせる
  keys() { const s = this.s, r = []; try { if (s.keys) return s.keys(); for (let i = 0; i < s.length; i++) r.push(s.key(i)); } catch (e) { /* 使えない端末 */ } return r; }
  all() { // こわれた1件があっても、ほかは読める
    if (this.m) return this.m; this.m = new Map();
    for (const k of this.keys()) if (k && k.startsWith(P)) try { const o = JSON.parse(this.s.getItem(k)); if (o && typeof o.b === 'string') this.m.set(k.slice(P.length), Object.assign(o, { id: k.slice(P.length) })); } catch (e) { /* 読めない1件は出さない */ }
    return this.m;
  }
  reload() { this.m = null; }
  list() { return [...this.all().values()].sort((a, b) => (b.at || 0) - (a.at || 0) || (a.id < b.id ? -1 : 1)); }
  get(id) { return id ? this.all().get(id) || null : null; }
  freeName() { let k = 0; for (const o of this.all().values()) { const m = /^コース (\d+)$/.exec(o.name || ''); if (m) k = Math.max(k, +m[1]); } return 'コース ' + (k + 1); }
  write(o, quiet) { const { id, ...v } = o; try { this.s.setItem(P + id, JSON.stringify(v)); } catch (e) { return false; } this.all().set(id, Object.assign(v, { id })); if (!quiet && this.on) this.on(id, 'put'); return true; }
  // id がなければ新しい1件。保存できたら id、できなければ null
  put({ id, name, b, n, g }) { const now = Date.now(), old = this.get(id); id = id || 'n' + now.toString(36) + Math.random().toString(36).slice(2, 6); return this.write({ id, name: name || (old && old.name) || this.freeName(), at: now, rev: Math.max(now, old ? (old.rev || 0) + 1 : 0), n, g, up: 0, b }) ? id : null; }
  rename(id, name) { const o = this.get(id); return !!o && this.write(Object.assign({}, o, { name, rev: Math.max(Date.now(), (o.rev || 0) + 1), up: 0 })); }
  remove(id, quiet) { try { this.s.removeItem(P + id); } catch (e) { return false; } this.all().delete(id); if (!quiet && this.on) this.on(id, 'del'); return true; }
}
