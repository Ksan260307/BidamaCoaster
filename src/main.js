import { Course, BOARD, MAX_H, MAX_LEN, MAX_GIMS, SLOPE_NAMES, length } from './course.js';
import { GIMS, ORDER } from './gims.js';
import { Sim, MAX_BALLS } from './sim.js';
import { View, COLORS, COLOR_NAMES, MARBLES } from './view.js';
import { Audio } from './audio.js';
import { Library } from './library.js';
import { SAMPLES, sample } from './samples.js';
import { icon, GCOL } from './icons.js';
import { panels } from './panels.js';
export const VERSION = '1.0';
export const INK = '#1f3350', FONT = 'system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif';
const SLOP = 12, TOL = 18, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
const TOOLS = [['draw', 'なぞる', 'pen'], ['gim', '仕掛け', 'star'], ['erase', '消す', 'erase']], CAMS = [['eye', 'ビー玉目線', 'eye'], ['chase', '追いかけ', 'chase'], ['all', '全体', 'all']];
const HINT = { draw: 'なぞるとレール。先っぽから続きが描けます', gim: '仕掛けをレールの上まで運んで、はなします', erase: 'こすると消えます。さわるだけで1本まるごと' };

export class Game {
  constructor(o) {
    Object.assign(this, { hud: o.hud, mk: o.mk, store: o.store, full: o.full, field: o.field, info: o.info }); this.c = o.hud.getContext('2d'); this.ins = { t: 0, b: 0, l: 0, r: 0, fl: 0 };
    this.mode = 'edit'; this.tool = 'draw'; this.colr = 0; this.gt = 'loop'; this.panel = null; this.btns = []; this.ptr = new Map(); this.press = null; this.dirty = true; this.wake = 60; this.scroll = 0; this.vs = 0; this.thumbs = new Map(); this.toast = null; this.hold = false; this.touched = false; this.queue = 0;
    this.cam = ['eye', 'chase', 'all'].includes(this.get('cam')) ? this.get('cam') : 'eye'; const v = this.get('vol'); this.audio = new Audio(o.AC, v === null || !(+v >= 0 && +v <= 2) ? 2 : +v); this.lib = new Library(o.store); this.course = new Course();
    this.view = new View(o.gl); this.at = +this.get('autoat') || 0; const a = this.get('auto'); let ok = false; if (a) try { this.course.load(a); this.course.tag = this.get('cur') || null; ok = true; } catch (e) { this.say('前のコースを読めなかったので、はじめのコースを出しました', 5); }
    if (!ok) { this.course.load(sample('start')); this.at = 0; } this.resize(o.w, o.h, o.dpr); this.rebuild(); this.view.setMode('edit', true); this.view.settle();
  }
  get(k) { try { return this.store.getItem('marble.' + k); } catch (e) { return null; } }
  set(k, v) { try { this.store.setItem('marble.' + k, v); return true; } catch (e) { return false; } }
  say(text, sec = 2.6) { this.toast = { text, t: sec }; this.dirty = true; }

  // ---- 画面の大きさ ----
  setInset(t, b, l, r, fl = 0) { this.ins = { t: t || 0, b: b || 0, l: l || 0, r: r || 0, fl: fl || 0 }; this.layout(); }
  resize(w, h, d) { this.release(); this.w = w; this.h = h; this.dpr = d; this.layout(); }
  layout() {
    const { w, h } = this, W = this.wide = w > h * 1.05, d = Math.min(this.dpr, 3); this.hud.width = Math.round(w * d); this.hud.height = Math.round(h * d); this.hd = d; const I = this.ins;
    const g = this.gap = Math.min(w, h) < 500 ? 7 : 10; let bs;
    if (W) bs = clamp(Math.min((h - I.t - I.b - g * 8) / 6.3, w * 0.075), 40, 76); else bs = clamp((w - g * 6) / 7.2, 44, 72); this.bs = Math.round(bs);
    const cw = this.cw = this.bs * 2 + g * 3; if (W) this.pad = { t: I.t + 4, b: I.b + 4, l: Math.max(I.l, 0) + cw, r: I.r + cw }; else this.pad = { t: I.t + this.bs + g * 2 + 4, b: I.b + this.botH(), l: I.l, r: I.r };
    const pr = Math.min(this.dpr, 2, Math.sqrt(2.6e6 / (w * h))); this.view.resize(w, h, W, Math.max(0.8, this.low ? Math.min(pr, 1.2) : pr), this.pad); this.view.snapCam = true; this.dirty = true; this.wake = 40;
  }
  botH() { const g = this.gap; return this.bs * 2 + g * 3 + 26 + Math.round(this.bs * 0.95) + g; }

  // ---- 編集 ----
  rebuild() { const B = this.course.build(); this.view.build(B); this.wake = 20; this.dirty = true; return B; }
  tooBig(B) { return B.maxH > MAX_H ? '高くなりすぎるので、これ以上つなげません。別の場所に描いてみてください' : this.course.total() > MAX_LEN ? 'レールが長くなりすぎました。どこか消してから描いてください' : null; }
  // fn がコースを変える。何も変わらなければ null を返すこと
  edit(fn) { const C = this.course; C.mark(); let r = null, why = null; try { r = fn(C); if (r) why = this.tooBig(C.build()); } catch (e) { why = 'その形にはできませんでした。少しちがう描き方でためしてください'; } if (why) { C.revert(); this.say(why, 4); this.audio.play('no'); this.rebuild(); return null; } if (!r) { C.unmark(); return null; } this.changed(); return r; }
  changed() { this.touched = true; this.rebuild(); this.at = Date.now(); this.saveT = 0.4; }
  keep() { if (!this.at || !(this.saveT > 0)) return; this.saveT = 0; const a = this.set('auto', this.course.serialize()); this.set('autoat', String(this.at)); this.set('cur', this.course.tag || ''); if (!a && !this.warned) { this.warned = true; this.say('この画面では、閉じるとコースが消えることがあります', 5); } if (this.cloud) this.cloud.pushAuto(); }
  autoState() { return { b: this.course.serialize(), at: this.at, tag: this.course.tag || '' }; }
  cloudReady(a) { this.hold = false; this.dirty = true; if (!a || typeof a.b !== 'string' || this.touched || !(a.at > this.at)) return; try { const c = new Course(); c.load(a.b); if (this.mode !== 'edit') return; this.course.load(a.b); this.course.tag = a.tag || null; this.course.hist = []; this.course.redoS = []; this.at = a.at; this.set('auto', a.b); this.set('autoat', String(a.at)); this.set('cur', a.tag || ''); this.rebuild(); } catch (e) { /* 読めないときは手元のまま */ } }
  undo() { if (this.course.undo()) { this.changed(); this.audio.play('rub'); } }
  redo() { if (this.course.redo()) { this.changed(); this.audio.play('snap'); } }
  open(b, tag, name) { const C = this.course; C.mark(); try { C.load(b); C.tag = tag; C.build(); } catch (e) { C.revert(); this.rebuild(); this.say('このコースは読めませんでした', 3); return false; } this.panel = null; this.view.edit = { x: 0, z: 0, zoom: 1 }; this.changed(); this.audio.play('open'); this.say('「' + name + '」を開きました'); return true; }
  save(fresh) { const C = this.course; if (!C.rails.length) return this.say('まだレールがありません'); const old = fresh ? null : this.lib.get(C.tag), id = this.lib.put({ id: old ? old.id : undefined, b: C.serialize(), n: C.rails.length, g: C.gims.length }); if (!id) return this.say('保存できませんでした。いらないコースを消してください', 4); C.tag = id; this.at = this.at || Date.now(); this.saveT = 0.01; this.keep(); this.audio.play('save'); this.say('「' + this.lib.get(id).name + '」に保存しました'); this.dirty = true; return id; }
  nameOk() { if (!this.panel || this.panel.k !== 'name') return; const v = this.field.value().trim().slice(0, 24), id = this.panel.id; if (v) this.lib.rename(id, v); this.show('boards'); }
  show(k, o) { if (this.panel && this.panel.k === 'name' && k !== 'name') this.field.hide(); const same = this.panel && this.panel.k === k && k === 'boards'; this.panel = k ? { k, ...o } : null; if (!same) { this.scroll = 0; this.vs = 0; } if (k === 'name') this.field.show(this.lib.get(o.id).name, true); this.dirty = true; }
  back() { if (this.panel) { this.show({ name: 'boards', item: 'boards', del: 'boards' }[this.panel.k] || null); return true; } if (this.mode === 'run') { this.stop(); return true; } return false; }

  // ---- 走らせる ----
  go(again) {
    if (this.hold) return; if (!this.course.rails.length) { this.say('先に、指でなぞってレールを描いてください'); this.audio.play('no'); return; } const B = this.course.build(); if (!B.heads.length) { this.say('ビー玉を置く始まりがありません'); return; }
    this.release(); this.panel = null; this.keep(); this.sim = new Sim(B); this.queue = again ? Math.max(0, this.count - Math.min(B.heads.length, MAX_BALLS)) : 0; this.qt = 0.5; this.wait = this.mode === 'run' ? 0.35 : 0.95; this.mode = 'run'; this.sim.start(); this.count = this.sim.balls.length + this.queue; this.sim.events.length = 0; this.result = false; this.closed = false; this.fi = 0; this.idle = 0; this.view.orb = { yaw: 0.5, pitch: 0.72, zoom: 1, x: 0, z: 0 }; this.view.chase = { yaw: 0, pitch: 0 }; this.view.follow = this.sim.balls[0]; this.view.setBalls(this.sim.balls); this.view.setMode(this.cam); this.audio.play('go'); this.dirty = true;
  }
  stop() { this.release(); this.mode = 'edit'; this.sim = null; this.queue = 0; this.view.follow = null; this.view.setBalls([]); this.view.setMode('edit'); this.audio.roll(0); this.audio.play('open'); this.wake = 80; this.dirty = true; }
  setCam(m) { this.cam = m; this.set('cam', m); this.view.setMode(m); this.dirty = true; }
  look(i) { this.fi = i; this.idle = 0; this.view.follow = this.sim.balls[i]; this.view.lastH = null; if (this.view.mode === 'eye') this.view.snapCam = true; this.dirty = true; }
  nextBall() { this.look((this.fi + 1) % this.sim.balls.length); }
  addBall() { if (this.sim.balls.length + this.queue >= MAX_BALLS) { this.say('ビー玉は' + MAX_BALLS + 'こまでです'); return; } this.queue++; this.count = Math.max(this.count, this.sim.balls.length + this.queue); this.qt = Math.min(this.qt, 0.05); this.result = false; this.closed = false; this.dirty = true; }
  events(E) {
    const f = this.view.follow, A = this.audio, near = b => { if (b === f || !f || this.view.mode === 'all') return 1; return 1 / (1 + hyp(b.x - f.x, b.y - f.y, b.z - f.z) / 10); };
    for (const e of E) { const b = e.b, n = b ? near(b) : 1, k = e.t;
      if (k === 'drop') A.play('drop', n * 0.8); else if (k === 'note') { this.view.hit(e.g, e.k); A.play('note' + e.k, n * 0.9, 1, 0, 0.02); } else if (k === 'boost') A.play('boost', n); else if (k === 'zip') A.play('zip', n); else if (k === 'jump') A.play('jump', n); else if (k === 'land') A.play('land', n * (e.v || 1) * 0.8); else if (k === 'click') A.play('click', n * 0.7, 0.92 + Math.random() * 0.2, 0, 0.05);
      else if (k === 'loop') A.play('loop', n); else if (k === 'lift') A.play('lift', n); else if (k === 'off') { A.play('off', n); this.view.burst(b.x, b.y, b.z, 8, 5); } else if (k === 'thud') A.play('thud', n * e.v); else if (k === 'party') { this.view.burst(b.x, b.y + 1, b.z, 46, 10); A.play('party', n); } else if (k === 'switch') A.play('click', n * 0.4, 0.7);
      else if (k === 'goal') { this.view.burst(b.x, b.y + 1.5, b.z, b.rank === 1 ? 90 : 26, 11); A.play('goal', b.rank === 1 ? 0.9 : 0.4 * n + 0.15, 1, 0, 0.2); this.flash = { b, t: 1.8 }; } else if (k === 'cup') A.play('cup', n); this.dirty = true; }
  }
  run(dt) {
    const s = this.sim; if (this.wait > 0) { this.wait -= dt; this.view.setBalls(s.balls); if (this.wait <= 0) this.audio.play('drop'); return; }
    if (this.queue > 0) { this.qt -= dt; if (this.qt <= 0) { if (s.add()) { this.queue--; this.qt = 0.55; } else this.qt = 0.1; } }
    s.update(dt); if (s.events.length) this.events(s.events.splice(0)); const f = this.view.follow = s.balls[this.fi] || s.balls[0], live = b => b.st === 'rail' || b.st === 'fly'; let r = 0; for (const b of s.balls) if (b.st === 'rail') r = Math.max(r, Math.abs(b.v) * (b === f ? 1 : 0.35)); this.audio.roll(r);
    if (live(f)) this.idle = 0; else if ((this.idle += dt) > 2.6 && this.view.mode !== 'all') { const i = s.balls.findIndex(live); if (i >= 0) this.look(i); } // 見ていた玉が着いたら、まだ走っている玉へ
    this.view.setBalls(s.balls); if (this.flash && (this.flash.t -= dt) <= 0) { this.flash = null; this.dirty = true; } if (!this.result && s.finished && !this.queue && this.idle > 1.1) { this.result = true; this.dirty = true; } this.ht = (this.ht || 0) + dt; if (this.ht > 0.1) { this.ht = 0; this.dirty = true; }
  }
  frame(dt) {
    dt = clamp(dt, 0, 0.1); if (dt > 0) { this.avg = (this.avg || 0.017) * 0.97 + dt * 0.03; if (this.mode === 'run' && this.avg > 0.036 && (this.slow = (this.slow || 0) + dt) > 3 && !this.low) { this.low = true; this.view.quality(0); this.layout(); this.view.snapCam = true; } else if (this.avg <= 0.036) this.slow = 0; } // 重いときは影を消して軽くする
    if (this.saveT > 0 && this.saveT - dt <= 0) this.keep(); else if (this.saveT > 0) this.saveT -= dt;
    if (this.toast) { this.toast.t -= dt; if (this.toast.t <= 0) { this.toast = null; this.dirty = true; } }
    if (this.lateB && (this.lateB -= dt) <= 0) { this.lateB = 0; const t = performance.now(); this.rebuild(); this.cost = (performance.now() - t) / 1000; }
    if (Math.abs(this.vs) > 4 && !this.scr) { this.scroll += this.vs * dt; this.vs *= Math.exp(-dt * 4); this.dirty = true; }
    if (this.mode === 'run') this.run(dt); if (this.mode === 'run' || this.wake > 0 || this.view.k > 0) { if (this.wake > 0) this.wake--; const was = this.view.k; this.view.frame(dt); if (this.mode === 'edit' && (this.wake > 0 || was > 0)) this.dirty = true; }
    if (this.dirty) { this.dirty = false; this.draw(); }
  }

  // ---- 指 ----
  drawing(id) { const p = this.ptr.get(id); return !!p && (p.k === 'stroke' || p.k === 'rub'); }
  release() { for (const id of [...this.ptr.keys()]) this.up(id, -1, -1, true); this.ptr.clear(); this.press = null; this.scr = false; }
  hitBtn(x, y, m = 0) { for (let i = this.btns.length - 1; i >= 0; i--) { const b = this.btns[i]; if (x >= b.x - m && x <= b.x + b.w + m && y >= b.y - m && y <= b.y + b.h + m) return b; } return null; }
  tolW() { return this.view.upp(); }
  at2(x, y) { return this.view.ground(x, y) || [0, 0]; }
  down(id, x, y, prim) {
    if (prim && this.ptr.size) this.release(); if (this.ptr.has(id)) this.up(id, x, y, true); let b = this.hitBtn(x, y) || this.hitBtn(x, y, 5); const lb = this.panel && this.listBox, inl = lb && x >= lb[0] - 8 && x <= lb[0] + lb[2] + 8 && y >= lb[1] && y <= lb[1] + lb[3]; if (inl && b && !b.list) b = null; const P = { k: 'none', x0: x, y0: y, x, y, far: 0 }; this.ptr.set(id, P); this.dirty = true;
    if (b) { if (this.press && !b.list) { P.k = 'none'; return; } P.k = b.drag && !this.off(b) ? 'pal' : 'btn'; P.b = b.id; P.list = b.list; if (P.k === 'pal') P.t = b.drag; this.press = b.id; if (b.list) { this.scr = true; this.vs = 0; P.t0 = performance.now(); } return; }
    if (this.panel) { if (inl) { P.k = 'btn'; P.list = true; P.b = null; this.scr = true; this.vs = 0; P.t0 = performance.now(); } return; }
    const world = [...this.ptr.values()].filter(q => ['stroke', 'rub', 'place', 'cam', 'hold'].includes(q.k)); if (world.length) { for (const q of world) { this.drop(q); q.k = 'cam'; q.x0 = q.x; q.y0 = q.y; } P.k = 'cam'; this.pinch = null; return; } // 2本目の指：描きかけはやめて、カメラを動かす
    if (this.mode === 'run') { P.k = 'cam'; P.tap = true; this.pinch = null; return; }
    if (this.hold) return; const w = this.at2(x, y); if (this.tool === 'draw') { P.k = 'stroke'; P.pts = [w]; P.scr = [[x, y]]; } else if (this.tool === 'erase') { P.k = 'rub'; P.w = w; } else { const g = this.badge(x, y); P.k = 'place'; if (g) { P.g = g; P.t = g.t; } else P.t = this.gt; P.touch = true; P.lift = 0; this.aimAt(P); }
  }
  off(b) { return !!b.off; }
  drop(q) { if (q.k === 'rub') this.rubEnd(q); q.pts = null; }
  move(id, x, y) {
    const P = this.ptr.get(id); if (!P) return; const dx = x - P.x, dy = y - P.y; P.x = x; P.y = y; P.far = Math.max(P.far, hyp(x - P.x0, y - P.y0)); if (!dx && !dy) return;
    if (P.k === 'btn') { if (P.list && (P.sc || Math.abs(y - P.y0) > SLOP)) { if (!P.sc) { P.sc = true; this.press = null; } this.scroll -= dy; const t = performance.now(), e = Math.max(4, t - P.t0); P.t0 = t; this.vs = this.vs * 0.5 - dy / e * 500; } this.dirty = true; return; }
    if (P.k === 'pal') { const b = this.btns.find(q => q.id === P.b); if (b && P.far > SLOP && (x < b.x - 8 || x > b.x + b.w + 8 || y < b.y - 8 || y > b.y + b.h + 8)) { P.k = 'place'; P.lift = 46; P.pal = true; this.press = null; this.gt = P.t; } else return; }
    if (P.k === 'place') { if (P.g && P.far > SLOP) P.lift = 40; this.aimAt(P); this.dirty = true; return; }
    if (P.k === 'stroke') { const w = this.at2(x, y), l = P.pts[P.pts.length - 1]; if (hyp(w[0] - l[0], w[1] - l[1]) > 0.12 && P.pts.length < 4000) { P.pts.push(w); P.scr.push([x, y]); } if (P.far > SLOP) P.snap = this.course.snap(clamp(w[0], -BOARD.hx, BOARD.hx), clamp(w[1], -BOARD.hz, BOARD.hz), this.snapTol()); this.dirty = true; return; }
    if (P.k === 'rub') { if (P.far > SLOP) { const w = this.at2(x, y), n = Math.max(1, Math.ceil(hyp(w[0] - P.w[0], w[1] - P.w[1]) / 0.6)); for (let i = 1; i <= n; i++) this.rub(P, P.w[0] + (w[0] - P.w[0]) * i / n, P.w[1] + (w[1] - P.w[1]) * i / n); P.w = w; } this.dirty = true; return; }
    if (P.k === 'cam') this.camMove(P, dx, dy);
  }
  up(id, x, y, cancel) {
    const P = this.ptr.get(id); if (!P) return; if (!cancel) { this.move(id, x, y); } this.ptr.delete(id); this.dirty = true;
    if (P.k === 'btn' || P.k === 'pal') { const b = P.b; if (this.press === b) this.press = null; if (P.list) this.scr = false; if (cancel || P.sc || !b) return; const q = this.btns.find(o => o.id === b); if (!q || x < q.x - TOL || x > q.x + q.w + TOL || y < q.y - TOL || y > q.y + q.h + TOL) return; if (q.off) { if (q.why) this.say(q.why); return; } if (!q.quiet) this.audio.play('tap'); q.act(); return; }
    if (P.k === 'cam') { this.pinch = null; if (P.tap && P.far < SLOP && !cancel && this.mode === 'run') this.pick(x, y); return; }
    if (P.k === 'rub') { if (!cancel && P.far <= SLOP) this.tapErase(P); this.rubEnd(P); return; } if (cancel) return;
    if (P.k === 'stroke') { if (P.far <= SLOP) return this.tapRail(P); const tol = this.snapTol(), r = this.edit(C => C.addStroke(P.pts, this.colr, tol)); if (r) { this.audio.play('snap'); } else if (!this.toast) this.say('もう少し長くなぞってください'); return; }
    if (P.k === 'place') this.place(P);
  }
  snapTol() { return clamp(26 * this.tolW(), 1.8, 3.4); }
  tapRail(P) { const w = P.pts[0], n = this.course.nearest(w[0], w[1], clamp(20 * this.tolW(), 1.3, 3)); if (!n) return this.say('指でなぞると、レールになります'); if (n.r.p.every(q => q[2] === this.colr)) return; if (this.edit(() => { for (const q of n.r.p) q[2] = this.colr; this.course.built = null; return true; })) { this.audio.play('pop'); this.say('色を「' + COLOR_NAMES[this.colr] + '」に変えました', 1.6); } }
  // 消しゴム
  rubR() { return clamp(16 * this.tolW(), 0.9, 2); }
  rub(P, x, z) { const C = this.course; if (!P.m) { if (!C.nearest(x, z, this.rubR()) ) return; C.mark(); P.m = true; } const rr = this.rubR(); const n = C.gims.length; if (C.erase(x, z, rr)) { P.hit = true; this.lateB = this.lateB || Math.max(0.05, Math.min(0.5, (this.cost || 0.03) * 4)); this.touched = true; this.audio.play('rub', 0.6, 1, 0, 0.12); } if (C.gims.length < n) this.audio.play('pop'); }
  rubEnd(P) { if (!P.m) return; P.m = false; if (P.hit) { this.lateB = 0; let why = null; try { why = this.tooBig(this.course.build()); } catch (e) { why = 'x'; } if (why) { this.course.revert(); this.say('その形にはできませんでした'); this.rebuild(); } else this.changed(); } else this.course.unmark(); }
  tapErase(P) { const g = this.badge(P.x0, P.y0); if (g) { this.edit(C => { C.delGim(g); return true; }); this.audio.play('pop'); return; } const w = this.at2(P.x0, P.y0), n = this.course.nearest(w[0], w[1], clamp(20 * this.tolW(), 1.2, 3)); if (!n) return this.say('消したいレールか仕掛けをさわってください'); if (this.edit(C => { C.removeRail(n.r); return true; })) this.audio.play('pop'); }
  // 仕掛け
  badgePos(g) { const y = this.view.yAt(g.top[1]), q = this.view.toScreen(g.top[0], y, g.top[2]); return q; }
  badge(x, y) { let best = null, bd = this.br() + 14; for (const g of this.course.build().gims) { if (!g.top) continue; const q = this.badgePos(g), d = hyp(q.x - x, q.y - y); if (d < bd) { bd = d; best = g.src; } } return best; }
  br() { return clamp(Math.min(this.w, this.h) * 0.042, 15, 24); }
  over(P) { const p = this.pad, y = P.y - P.lift; return P.x > p.l - 6 && P.x < this.w - p.r + 6 && y > p.t - 10 && P.y < this.h - p.b + 20; }
  aimAt(P) { const w = this.at2(P.x, P.y - P.lift); P.s = this.over(P) ? this.course.findSlot(P.t, w[0], w[1], Math.max(5, 40 * this.tolW()), P.g || null) : null; P.w = w; }
  place(P) {
    if (P.g) { if (P.far <= SLOP) return this.say(GIMS[P.t].name + '：押したまま動かせます。レールから遠くではなすと外れます', 3); const g = P.g; if (P.s) { if (this.edit(C => C.moveGim(g, P.w[0], P.w[1], Math.max(5, 40 * this.tolW())))) this.audio.play('snap'); } else if (this.edit(C => { C.delGim(g); return true; })) { this.audio.play('pop'); this.say(GIMS[P.t].name + 'を外しました'); } return; }
    if (this.course.gims.length >= MAX_GIMS) return this.say('仕掛けは' + MAX_GIMS + 'こまでです'); if (!P.s) { if (P.pal && !this.over(P)) return; const near = this.course.nearest(P.w[0], P.w[1], 5); this.say(near ? 'ここには入りません。もっと長くてまっすぐなところに置いてください' : 'レールの上ではなしてください', 3); this.audio.play('no'); return; }
    if (this.edit(C => C.addGim(P.t, P.w[0], P.w[1], Math.max(5, 40 * this.tolW())))) { this.audio.play('snap'); }
  }
  // カメラ
  camMove(P, dx, dy) {
    const q = [...this.ptr.values()].filter(o => o.k === 'cam'), V = this.view; this.wake = 30; this.dirty = true;
    if (q.length >= 2) { const [a, b] = q, d = Math.max(20, hyp(a.x - b.x, a.y - b.y)), m = [(a.x + b.x) / 2, (a.y + b.y) / 2]; for (const o of q) o.tap = false; if (this.pinch) { const k = d / this.pinch.d, mx = m[0] - this.pinch.m[0], my = m[1] - this.pinch.m[1]; if (this.mode === 'edit') { const e = V.edit, B = V.basis(), u = V.upp(), z = clamp(e.zoom * k, 1, 5); const c0 = this.at2(m[0], m[1]), f = 1 - e.zoom / z; e.x += (c0[0] - e.x) * f - (B.r[0] * mx + B.d[0] * my) * u; e.z += (c0[1] - e.z) * f - (B.r[1] * mx + B.d[1] * my) * u; e.zoom = z; const s = 1 - 1 / z; e.x = clamp(e.x, -BOARD.hx * s, BOARD.hx * s); e.z = clamp(e.z, -BOARD.hz * s, BOARD.hz * s); V.snapCam = true; } else { V.orb.zoom = clamp(V.orb.zoom * k, 0.6, 3.5); this.turn(mx, my); } } this.pinch = { d, m }; return; }
    if (this.mode === 'run' && P.far > SLOP) this.turn(dx, dy);
  }
  turn(dx, dy) { const V = this.view, k = 3.2 / Math.min(this.w, this.h); if (V.mode === 'chase') { V.chase.yaw -= dx * k; V.chase.pitch = clamp(V.chase.pitch + dy * k * 0.7, -0.42, 0.85); } else if (V.mode === 'all') { V.orb.yaw -= dx * k; V.orb.pitch = clamp(V.orb.pitch + dy * k * 0.7, 0.12, 1.45); } }
  pick(x, y) { let best = -1, bd = 46; this.sim.balls.forEach((b, i) => { const q = this.view.toScreen(b.x, b.y, b.z), d = hyp(q.x - x, q.y - y); if (q.on && d < bd && !(i === this.fi && this.view.mode === 'eye')) { bd = d; best = i; } }); if (best >= 0) { this.look(best); this.audio.play('tap'); } }

  // ==== 描く ====
  rr(x, y, w, h, r) { const c = this.c; r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  text(s, x, y, size, col = INK, o = {}) { const c = this.c; c.fillStyle = col; c.textAlign = o.a || 'center'; c.textBaseline = 'middle'; const f = z => { c.font = (o.w || 700) + ' ' + z + 'px ' + FONT; }; f(size); if (o.max) { const m = c.measureText(s).width; if (m > o.max) { const z = Math.max(o.min || 9, size * o.max / m); f(z); if (c.measureText(s).width > o.max + 1) { while (s.length > 1 && c.measureText(s + '…').width > o.max) s = s.slice(0, -1); s += '…'; } } } c.fillText(s, x, y); return c.measureText(s).width; }
  wrap(s, size, max) { const c = this.c; c.font = '600 ' + size + 'px ' + FONT; const out = []; let l = ''; for (const ch of s) { if (l && c.measureText(l + ch).width > max && !'。、）」ー'.includes(ch)) { out.push(l); l = ''; } l += ch; } if (l) out.push(l); return out; }
  btn(id, x, y, w, h, o, act) { // o: ic 絵, t 文字, on 選ばれている, col 地の色, fg 文字の色, off, small
    const c = this.c, b = { id, x, y, w, h, act, off: o.off, why: o.why, drag: o.drag, quiet: o.quiet, list: o.list }; this.btns.push(b); const down = this.press === id; const bg = o.on ? '#1f3350' : o.col || '#ffffff', fg = o.on ? '#ffffff' : o.fg || INK, r = o.r || Math.min(16, h * 0.3);
    c.save(); if (o.off) c.globalAlpha = 0.45; if (!o.flat) { this.rr(x, y + 3, w, h, r); c.fillStyle = 'rgba(31,51,80,.2)'; c.fill(); } const d = down && !o.off ? 2 : 0; this.rr(x, y + d, w, h, r); c.fillStyle = bg; c.fill(); if (down && !o.off) { c.fillStyle = 'rgba(31,51,80,.14)'; c.fill(); }
    const cx = x + w / 2, cy = y + d + h / 2; if (o.ic && o.t) { if (w > h * 1.7) { const s = h * 0.27, gp = h * 0.13, tw = Math.min(w - s * 2 - gp - (w > 130 ? 20 : 13), this.meas(o.t, o.fs || h * 0.34)), x0 = cx - (tw + s * 2 + gp) / 2; icon(c, o.ic, x0 + s, cy, s, o.ico || fg); this.text(o.t, x0 + s * 2 + gp, cy + 1, o.fs || h * 0.34, fg, { a: 'left', max: tw + 0.5, min: 10 }); } else { icon(c, o.ic, cx, y + d + h * 0.4, h * 0.24, o.on ? fg : o.ico || fg); this.text(o.t, cx, y + d + h * 0.8, clamp(h * 0.2, 9.5, 13), fg, { max: w - 5, min: 8 }); } } else if (o.ic) icon(c, o.ic, cx, cy, Math.min(w, h) * 0.3, o.ico || fg); else if (o.t) this.text(o.t, cx, cy + 1, o.fs || Math.min(18, h * 0.36), fg, { max: w - 12 }); c.restore(); return b;
  }
  meas(s, z) { this.c.font = '700 ' + z + 'px ' + FONT; return this.c.measureText(s).width; }
  draw() {
    const c = this.c; c.setTransform(this.hd, 0, 0, this.hd, 0, 0); c.clearRect(0, 0, this.w, this.h); this.btns = []; this.listBox = null; if (this.mode === 'edit') { if (this.view.k < 0.35) this.marks(); this.drawEdit(); this.fingers(); } else this.drawRun(); if (this.panel) { this.btns = []; panels(this); } this.drawToast();
  }
  drawToast() { const T = this.toast; if (!T && !this.hold) return; const c = this.c, s = T ? T.text : '前のコースを読みこんでいます', max = Math.min(this.w - 32, this.wide ? this.w - this.pad.l - this.pad.r - 20 : 460), z = this.w < 500 ? 15 : 18, L = this.wrap(s, z, max - 32), h = L.length * z * 1.45 + 18, w = Math.min(max, Math.max(...L.map(q => this.meas(q, z))) + 36), y = this.wide ? this.ins.t + 14 : this.pad.t + 6, x = this.w / 2 - w / 2; c.globalAlpha = T ? Math.min(1, T.t * 4) : 1; this.rr(x, y, w, h, 16); c.fillStyle = 'rgba(31,51,80,.92)'; c.fill(); L.forEach((q, i) => this.text(q, this.w / 2, y + 9 + z * 1.45 * (i + 0.5), z, '#fff')); c.globalAlpha = 1; }
  // 端の輪、はじまりの印、仕掛けの印
  marks() {
    const c = this.c, V = this.view, B = this.course.build(), P = [...this.ptr.values()], st = P.find(p => p.k === 'stroke'), pl = P.find(p => p.k === 'place'), rad = this.br();
    if (this.tool === 'draw') { for (const r of B.R) { const f = (p, col) => { const q = V.toScreen(p.x, V.yAt(p.y), p.z); c.beginPath(); c.arc(q.x, q.y, rad * 0.72, 0, 7); c.lineWidth = 3.5; c.strokeStyle = '#fff'; c.stroke(); c.lineWidth = 2; c.strokeStyle = col; c.stroke(); return q; }; if (!r.to) f(r.P[r.n - 1], '#1677dd'); if (!r.from && r.n > 3) { const q = f(r.P[0], '#e0314f'); this.pill('スタート', q.x, q.y - rad - 11, '#e0314f'); } }
      if (st && st.snap) { const s = st.snap, q = V.toScreen(s.x, 0.6, s.z); c.beginPath(); c.arc(q.x, q.y, rad * 1.25, 0, 7); c.fillStyle = 'rgba(47,182,115,.35)'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#1f9d5c'; c.stroke(); this.pill('つながる', q.x, q.y - rad * 1.25 - 14, '#1f9d5c'); } }
    if (this.tool === 'gim' || this.tool === 'erase' || pl) for (const g of B.gims) { if (!g.top || (pl && pl.g === g.src && pl.far > SLOP)) continue; const q = this.badgePos(g); this.bad(g.t, q.x, q.y, rad); }
  }
  bad(t, x, y, r, a = 1) { const c = this.c; c.save(); c.globalAlpha = a; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = GCOL[t]; c.stroke(); icon(c, t, x, y, r * 0.62, GCOL[t]); c.restore(); }
  pill(s, x, y, col, z = 12) { const c = this.c, w = this.meas(s, z) + 14; x = clamp(x, w / 2 + 4, this.w - w / 2 - 4); this.rr(x - w / 2, y - z * 0.85, w, z * 1.7, z); c.fillStyle = col; c.fill(); this.text(s, x, y + 0.5, z, '#fff'); }
  swatch(i, x, y, r) { const c = this.c; c.beginPath(); c.arc(x, y, r, 0, 7); if (i) { c.fillStyle = COLORS[i]; c.fill(); if (i === 8) { c.lineWidth = 2; c.strokeStyle = '#b9c7d9'; c.stroke(); } } else for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, k / 7 * 6.284 - 1.57, (k + 1) / 7 * 6.284 - 1.55); c.fillStyle = 'hsl(' + k * 51 + ',92%,58%)'; c.fill(); } }
  fingers() {
    const c = this.c; for (const P of this.ptr.values()) {
      if (P.k === 'stroke' && P.scr.length > 1) { const q = P.scr, w = Math.max(8, 1.5 / this.tolW()); c.lineCap = c.lineJoin = 'round'; c.beginPath(); q.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.lineWidth = w + 5; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); if (this.colr) { c.lineWidth = w; c.strokeStyle = COLORS[this.colr]; c.stroke(); } else { let s = 0; c.lineWidth = w; for (let i = 1; i < q.length; i++) { s += hyp(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); c.beginPath(); c.moveTo(q[i - 1][0], q[i - 1][1]); c.lineTo(q[i][0], q[i][1]); c.strokeStyle = 'hsl(' + (s * 0.9 % 360) + ',92%,56%)'; c.stroke(); } } }
      if (P.k === 'rub' && P.far > SLOP) { c.beginPath(); c.arc(P.x, P.y, this.rubR() / this.tolW(), 0, 7); c.fillStyle = 'rgba(255,255,255,.45)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#e0314f'; c.stroke(); }
      if (P.k === 'place' && !(P.g && P.far <= SLOP)) { const r = this.br() * 1.25, y = P.y - P.lift; if (P.s) { const q = this.view.toScreen(P.s.x, 0.6, P.s.z); c.beginPath(); c.arc(q.x, q.y, r * 1.1, 0, 7); c.fillStyle = 'rgba(47,182,115,.4)'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#1f9d5c'; c.stroke(); } this.bad(P.t, P.x, y, r, P.s ? 1 : 0.75); this.pill(P.s ? GIMS[P.t].name : P.g ? 'はなすと外れる' : 'レールの上へ', P.x, y - r - 13, P.s ? '#1f9d5c' : P.g ? '#e0314f' : INK); }
    }
  }
  bar(x, y, w, h, r = 18) { const c = this.c; this.rr(x, y, w, h, r); c.fillStyle = 'rgba(255,255,255,.72)'; c.fill(); }
  palette(x, y, w, cols, s, vert) { // 色か仕掛け
    const g = this.gap, c = this.c; if (this.tool === 'gim') { ORDER.forEach((t, i) => { const X = x + (i % cols) * (s.w + g), Y = y + Math.floor(i / cols) * (s.h + g); this.btn('g-' + t, X, Y, s.w, s.h, { ic: t, t: GIMS[t].name, ico: GCOL[t], drag: t, on: this.gt === t }, () => { this.gt = t; this.say(GIMS[t].name + '：' + GIMS[t].desc, 2.4); }); }); }
    else if (this.tool === 'draw') { const n = COLORS.length, cc = vert ? 2 : 5, sw = vert ? s.w : (w - g * 4) / 5; for (let i = 0; i < n; i++) { const X = x + (i % cc) * (sw + g), Y = y + Math.floor(i / cc) * ((vert ? s.h * 0.8 : s.h) + g), hh = vert ? s.h * 0.8 : s.h, r = Math.min(sw, hh) * 0.34; const b = { id: 'c-' + i, x: X, y: Y, w: sw, h: hh, act: () => { this.colr = i; } }; this.btns.push(b); const on = this.colr === i; this.rr(X, Y, sw, hh, 14); c.fillStyle = on ? '#1f3350' : '#fff'; c.fill(); this.swatch(i, X + sw / 2, Y + hh / 2, r); if (on) { c.beginPath(); c.arc(X + sw / 2, Y + hh / 2, r + 2, 0, 7); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); } } }
  }
  drawEdit() {
    const { w, h, gap: g, bs, wide: W, ins: I } = this, C = this.course, zoomed = this.view.edit.zoom > 1.02, top = [['menu', 'メニュー', 'menu', () => this.show('menu')], ['boards', 'コース', 'book', () => this.show('boards', { tab: this.tab || (this.lib.list().length ? 'mine' : 'sample') })], ['undo', 'もどす', 'undo', () => this.undo(), !C.hist.length], ['redo', 'やり直す', 'redo', () => this.redo(), !C.redoS.length]];
    const tool = (q, x, y, ww, hh) => this.btn('t-' + q[0], x, y, ww, hh, { ic: q[2], t: q[1], on: this.tool === q[0] }, () => { this.tool = q[0]; }), start = (x, y, ww, hh) => this.btn('go', x, y, ww, hh, { ic: 'play', t: 'ころがす', col: '#ff6b2c', fg: '#fff', fs: Math.min(hh * 0.4, ww * 0.15, 26), quiet: true, r: 20 }, () => this.go());
    if (W) {
      const x = I.l + g, y0 = I.t + g, R = w - I.r - this.cw + g, ph = h - I.t - I.b - g * 2; this.bar(I.l + g / 2, I.t + g / 2, this.cw - g, ph + g); this.bar(R - g / 2, I.t + g / 2, this.cw - g, ph + g);
      const skip = Math.max(0, I.fl ? 30 : 0); top.forEach((q, i) => this.btn(q[0], x + (i % 2) * (bs + g), y0 + skip + Math.floor(i / 2) * (bs + g), bs, bs, { ic: q[2], t: q[1], off: q[4] }, q[3]));
      const th = Math.min(bs * 1.05, (ph - skip - bs * 2 - g * 5) / 3), ty = h - I.b - g - th * 3 - g * 2; TOOLS.forEach((q, i) => tool(q, x, ty + i * (th + g), bs * 2 + g, th));
      const sh = Math.min(bs * 1.35, 92), n = 5; this.palette(R, y0, 0, 2, { w: bs, h: this.tool === 'gim' ? Math.min(bs * 1.05, (ph - sh - g * 5) / 4) : Math.min(bs * 1.15, (ph - sh - g * (n + 1)) / n / 0.8) }, true);
      if (this.tool === 'erase') { const L = this.wrap(HINT.erase, 14, bs * 2 + g - 8); L.forEach((s, i) => this.text(s, R + bs + g / 2, y0 + 20 + i * 21, 14, INK, { w: 600 })); } else { const s = HINT[this.tool]; if (h > 500) this.pill2(s, w / 2, h - I.b - 18); }
      start(R, h - I.b - g - sh, bs * 2 + g, sh); if (zoomed) this.btn('fit', w - I.r - this.cw - 74, h - I.b - 58 - g, 66, 48, { t: '全体', ic: 'all' }, () => { this.view.edit = { x: 0, z: 0, zoom: 1 }; this.wake = 40; });
    } else {
      const y0 = I.t + g, bw = Math.min(bs * 1.12, (w - I.l - I.r - g * 5) / 4); top.forEach((q, i) => this.btn(q[0], i < 2 ? I.l + g + i * (bw + g) : w - I.r - g - (4 - i) * bw - (3 - i) * g, y0, bw, bs, { ic: q[2], t: q[1], off: q[4] }, q[3]));
      const H = this.botH() + I.b, y = h - H, x = I.l + g, iw = w - I.l - I.r - g * 2, c = this.c; this.rr(0, y + 4, w, H + 30, 22); c.fillStyle = 'rgba(255,255,255,.82)'; c.fill(); this.text(HINT[this.tool], w / 2, y + 19, 13, INK, { w: 600, max: iw });
      const py = y + 32, pw = (iw - g * 3) / 4; if (this.tool === 'erase') { icon(c, 'erase', w / 2, py + bs, bs * 0.5, '#9fb0c6'); } this.palette(x, py, iw, 4, { w: pw, h: bs - 2 }, false);
      const ty = py + bs * 2 + g * 2 - 2, th = Math.round(bs * 0.95), sw = Math.min(iw * 0.4, 250), tw = (iw - sw - g * 3) / 3; TOOLS.forEach((q, i) => tool(q, x + i * (tw + g), ty, tw, th)); start(x + iw - sw, ty, sw, th); if (zoomed) this.btn('fit', w - 74, y - 56, 64, 48, { t: '全体', ic: 'all' }, () => { this.view.edit = { x: 0, z: 0, zoom: 1 }; this.wake = 40; });
    }
    if (!C.rails.length && !this.ptr.size) { const x = (this.pad.l + w - this.pad.r) / 2, y = (this.pad.t + h - this.pad.b) / 2; this.pill('ここを指でなぞってください', x, y, 'rgba(31,51,80,.8)', w < 500 ? 17 : 22); }
  }
  pill2(s, x, y) { const c = this.c, z = 14, w = this.meas(s, z) + 26; this.rr(x - w / 2, y - 14, w, 28, 14); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); this.text(s, x, y + 0.5, z, INK, { w: 600 }); }
  drawRun() {
    const { w, h, gap: g, wide: W, ins: I } = this, s = this.sim, f = s.balls[this.fi], c = this.c, bs = clamp(this.bs, 46, 66), top = I.t + g, lx = Math.max(I.l + g, W && I.fl ? I.fl + g : 0);
    this.btn('edit', lx, top, bs * 1.9, bs, { ic: 'back', t: 'なおす' }, () => this.stop());
    // 時間と速さ
    const ks = Math.round(Math.abs(f.v) * 3.6), loop = s.R.some(r => r.to && r.to.lift), tx = f.st === 'goal' ? 'ゴール ' + f.time.toFixed(1) + '秒' : f.st === 'stop' ? 'コースの外' : f.t.toFixed(1) + '秒', cwid = Math.min(W ? 260 : 190, w - lx - bs * 1.9 - g * 3), x = W ? w / 2 - cwid / 2 : w - I.r - g - cwid; this.rr(x, top, cwid, bs, 16); c.fillStyle = 'rgba(31,51,80,.86)'; c.fill(); c.beginPath(); c.arc(x + 22, top + bs / 2, 11, 0, 7); c.fillStyle = MARBLES[f.id % MARBLES.length]; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); this.text(tx, x + 42, top + bs / 2 - (f.st === 'rail' ? bs * 0.15 : 0), bs * 0.32, '#fff', { a: 'left', max: cwid - 52 }); if (f.st === 'rail' || f.st === 'fly') this.text('時速 ' + ks + 'キロ' + (loop && f.laps ? '  ' + f.laps + '周' : ''), x + 42, top + bs * 0.75, bs * 0.22, '#cfe0f5', { a: 'left', max: cwid - 52, w: 600 });
    // 下のボタン
    const n = s.balls.length + this.queue, act = [['add', '玉を足す', 'plus', () => this.addBall(), n >= MAX_BALLS], ['next', 'つぎの玉', 'next', () => this.nextBall(), s.balls.length < 2], ['again', 'もう一度', 'again', () => this.go(true)]];
    if (W) { const y = h - I.b - g - bs; CAMS.forEach((q, i) => this.btn('cam-' + q[0], I.l + g + i * (bs * 1.35 + g), y, bs * 1.35, bs, { ic: q[2], t: q[1], on: this.view.mode === q[0] }, () => this.setCam(q[0]))); act.forEach((q, i) => this.btn(q[0], w - I.r - g - (3 - i) * (bs * 1.35 + g) + g, y, bs * 1.35, bs, { ic: q[2], t: q[1], off: q[4], col: i === 0 ? '#ffd23f' : null }, q[3])); }
    else { const bw = (w - I.l - I.r - g * 4) / 3, y = h - I.b - g - bs; act.forEach((q, i) => this.btn(q[0], I.l + g + i * (bw + g), y, bw, bs, { ic: q[2], t: q[1], off: q[4], col: i === 0 ? '#ffd23f' : null }, q[3])); CAMS.forEach((q, i) => this.btn('cam-' + q[0], I.l + g + i * (bw + g), y - bs - g, bw, bs, { ic: q[2], t: q[1], on: this.view.mode === q[0] }, () => this.setCam(q[0]))); }
    if (this.flash && !this.result) { const b = this.flash.b, y = h * 0.3; this.pill(b.rank === 1 ? 'ゴール！' : b.rank + 'こめ ゴール', w / 2, y, MARBLES[b.id % MARBLES.length], b.rank === 1 ? 34 : 24); }
    if (this.result && !this.closed) this.drawResult(s, bs);
  }
  drawResult(s, bs) {
    const { w, h, gap: g, wide: W, ins: I } = this, c = this.c, L = s.balls.filter(b => b.rank).sort((a, b) => a.time - b.time || a.rank - b.rank), out = s.balls.filter(b => b.st === 'stop').length, max = Math.max(1, Math.min(L.length, Math.floor((h * 0.5 - 120) / 30), 6)), cw = Math.min(320, w - 40), rows = L.length ? max : 0, ch = 62 + rows * 30 + (L.length > rows || out ? 24 : 0) + bs * 0.9 + g, x = W ? w - I.r - cw - g : w / 2 - cw / 2, y = W ? Math.max(I.t + g, h / 2 - ch / 2 - bs * 0.4) : Math.max(I.t + bs + g * 3, h * 0.42 - ch / 2);
    this.btns.push({ id: 'card', x, y, w: cw, h: ch, act() {}, quiet: true }); this.rr(x, y, cw, ch, 22); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill(); this.text(L.length ? 'ゴール！' : 'ゴールできませんでした', x + cw / 2, y + 30, L.length ? 24 : 18, L.length ? '#ff6b2c' : INK, { max: cw - 90 }); this.btn('close', x + cw - 46, y + 8, 38, 38, { ic: 'close', col: '#e8eef6', flat: true, r: 19 }, () => { this.closed = true; });
    L.slice(0, rows).forEach((b, i) => { const Y = y + 68 + i * 30; this.text(i + 1 + '位', x + 26, Y, 16, INK, { a: 'left' }); c.beginPath(); c.arc(x + 90, Y - 1, 10, 0, 7); c.fillStyle = MARBLES[b.id % MARBLES.length]; c.fill(); this.text(b.time.toFixed(2) + '秒', x + cw - 26, Y, 17, INK, { a: 'right' }); }); const m = []; if (L.length > rows) m.push('ほか' + (L.length - rows) + 'こ'); if (out) m.push('コースの外 ' + out + 'こ'); if (m.length) this.text(m.join('、'), x + cw / 2, y + 62 + rows * 30 + 6, 14, '#5b6f8c', { w: 600 });
    const bw = (cw - g * 3) / 2, by = y + ch - bs * 0.85 - g; this.btn('r-edit', x + g, by, bw, bs * 0.85, { t: 'コースをなおす', fs: 15, col: '#e8eef6' }, () => this.stop()); this.btn('r-again', x + g * 2 + bw, by, bw, bs * 0.85, { t: 'もう一度', fs: 16, col: '#ff6b2c', fg: '#fff' }, () => this.go(true));
  }
  // コースの小さな絵
  thumb(key, b) { const k = key + (this.wide ? 'w' : 'p'); let t = this.thumbs.get(k); if (t) return t; const W = this.wide, w = W ? 200 : 144, h = W ? 144 : 200, cv = this.mk(w, h), c = cv.getContext('2d'); if (this.thumbs.size > 120) this.thumbs.clear(); this.thumbs.set(k, cv); if (!c) return cv; c.fillStyle = '#c9f0e2'; c.fillRect(0, 0, w, h); try { const C = new Course(); C.load(b); const s = 3.2, f = (x, z) => W ? [w / 2 - z * s, h / 2 + x * s] : [w / 2 + x * s, h / 2 + z * s]; c.lineCap = c.lineJoin = 'round'; for (const pass of [0, 1]) for (const r of C.rails) { let u = 0; for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], q = r.p[i]; u += hyp(q[0] - a[0], q[1] - a[1]); c.beginPath(); c.moveTo(...f(a[0], a[1])); c.lineTo(...f(q[0], q[1])); c.lineWidth = pass ? 5.5 : 9; c.strokeStyle = pass ? (q[2] ? COLORS[q[2]] : 'hsl(' + (u * 7.8 % 360) + ',92%,56%)') : '#fff'; c.stroke(); } } for (const g of C.gims) { const [x, y] = f(g.x, g.z); c.beginPath(); c.arc(x, y, 6, 0, 7); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(x, y, 4, 0, 7); c.fillStyle = GCOL[g.t]; c.fill(); } } catch (e) { c.fillStyle = '#9fb0c6'; c.fillRect(0, 0, w, h); } return cv; }
}
