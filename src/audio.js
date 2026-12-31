// 音はぜんぶ計算で作る。最初に使うときに波形を作っておき、鳴らすだけにする
const SR = 24000, TAU = Math.PI * 2; let sd = 3; const noise = () => (sd = sd * 16807 % 2147483647) / 1073741823.5 - 1;
const make = (sec, f) => { const n = Math.round(sec * SR), a = new Float32Array(n), s = {}; for (let i = 0; i < n; i++) { const t = i / SR; a[i] = f(t, s) * Math.min(1, i / 40) * Math.min(1, (n - i) / 200); } return a; };
const ex = (t, d) => Math.exp(-t / d), sin = p => Math.sin(TAU * p), lp = (s, k, x, a) => (s[k] = (s[k] || 0) + ((x - (s[k] || 0)) * a));
const bell = (f, d) => t => (sin(f * t) * ex(t, d) + 0.45 * sin(f * 3.93 * t) * ex(t, d * 0.3) + 0.2 * sin(f * 9.2 * t) * ex(t, d * 0.1)) * 0.42;
const sweep = (a, b, d) => t => a * t + (b - a) * t * t / (2 * d);
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
export const RECIPES = {
  tap: () => make(0.06, t => sin(900 * t) * ex(t, 0.012) * 0.4), open: () => make(0.14, t => sin(sweep(420, 760, 0.14)(t)) * ex(t, 0.06) * 0.35), no: () => make(0.2, t => (sin(196 * t) + 0.4 * sin(98 * t)) * ex(t, 0.07) * 0.35),
  snap: () => make(0.16, (t, s) => sin(sweep(300, 620, 0.1)(t)) * ex(t, 0.04) * 0.4 + lp(s, 'a', noise(), 0.4) * ex(t, 0.01) * 0.6), rub: () => make(0.16, (t, s) => lp(s, 'a', noise(), 0.22) * ex(t, 0.06) * 0.7), pop: () => make(0.12, t => sin(sweep(700, 240, 0.12)(t)) * ex(t, 0.03) * 0.5),
  drop: () => make(0.3, (t, s) => (sin(1850 * t) * ex(t, 0.05) + 0.6 * sin(3120 * t) * ex(t, 0.03) + lp(s, 'a', noise(), 0.6) * ex(t, 0.005)) * 0.35), click: () => make(0.14, t => (sin(2600 * t) * ex(t, 0.022) + 0.7 * sin(4200 * t) * ex(t, 0.012)) * 0.4),
  land: () => make(0.22, (t, s) => sin(190 * t) * ex(t, 0.045) * 0.6 + lp(s, 'a', noise(), 0.3) * ex(t, 0.02) * 0.8), thud: () => make(0.3, (t, s) => sin(sweep(120, 60, 0.3)(t)) * ex(t, 0.07) * 0.8 + lp(s, 'a', noise(), 0.12) * ex(t, 0.03)),
  boost: () => make(0.6, (t, s) => { const a = lp(s, 'a', noise(), 0.08 + t * 0.5); return (a * 0.8 + 0.2 * sin(sweep(260, 980, 0.6)(t))) * Math.sin(Math.PI * Math.min(1, t / 0.6)) * 0.7; }), zip: () => make(0.34, t => sin(sweep(340, 900, 0.34)(t)) * Math.sin(Math.PI * t / 0.34) * 0.22),
  jump: () => make(0.42, t => sin(sweep(320, 1100, 0.42)(t) + 0.02 * sin(18 * t)) * ex(t, 0.2) * 0.3), loop: () => make(0.8, (t, s) => { const w = Math.sin(Math.PI * t / 0.8); return lp(s, 'a', noise(), 0.05 + 0.22 * w) * w * 0.9; }), off: () => make(0.7, t => sin(sweep(980, 230, 0.7)(t)) * ex(t, 0.4) * 0.26),
  lift: () => make(0.5, t => (sin(sweep(300, 520, 0.5)(t)) + 0.3 * sin(sweep(600, 1040, 0.5)(t))) * Math.sin(Math.PI * t / 0.5) * 0.18), cup: () => make(0.4, t => (sin(sweep(420, 640, 0.09)(Math.min(t, 0.09)) + 640 * Math.max(0, t - 0.09)) * ex(t, 0.08) + 0.3 * sin(1290 * t) * ex(t, 0.05)) * 0.45),
  go: () => make(0.7, t => [0, 0.12, 0.24].reduce((q, o, i) => q + (t > o ? bell([523, 659, 784][i], 0.16)(t - o) : 0), 0) * 0.7), goal: () => make(1.5, t => [0, 0.1, 0.2, 0.34].reduce((q, o, i) => q + (t > o ? bell([523.25, 659.25, 783.99, 1046.5][i], 0.34)(t - o) : 0), 0) * 0.62), party: () => make(0.8, (t, s) => { const n = noise(); return lp(s, 'a', n, 0.7) * ex(t, 0.03) * 0.6 + (n > 0.985 ? 1 : 0) * ex(t, 0.3) * 0.5 + bell(1568, 0.1)(t) * 0.4; }), save: () => make(0.6, t => (bell(784, 0.14)(t) + (t > 0.12 ? bell(1175, 0.2)(t - 0.12) : 0)) * 0.6),
  roll: () => { const n = SR * 2, a = new Float32Array(n), s = {}; const r = i => { const x = noise(), l = lp(s, 'a', x, 0.16), m = lp(s, 'b', l, 0.05); return (l - m) * 1.7 * (0.8 + 0.2 * Math.sin(TAU * 7 * i / SR)); }; for (let i = 0; i < n; i++) a[i] = r(i); for (let i = 0; i < 2400; i++) { const k = i / 2400; a[i] = a[i] * k + r(n + i) * (1 - k); } return a; } // 端がつながるようにする
};
for (let i = 0; i < 8; i++) RECIPES['note' + i] = () => make(1, bell(SCALE[i], 0.3));
export class Audio {
  constructor(AC, vol = 2) { this.AC = AC; this.vol = vol; this.ctx = null; this.b = {}; this.last = {}; this.live = 0; this.bad = false; }
  unlock() { if (!this.AC || this.bad) return; try { if (!this.ctx) { const c = new this.AC(); this.out = c.createGain(); this.out.gain.value = this.level(); let d = c.destination; try { const k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.connect(c.destination); d = k; } catch (e) { /* なくてもよい */ } this.out.connect(d); this.ctx = c; } if (this.ctx.state !== 'running') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } } catch (e) { this.bad = true; this.ctx = null; } }
  level() { return [0, 0.42, 0.9][this.vol]; }
  setVol(v) { this.vol = v; if (this.out) this.out.gain.value = this.level(); }
  buf(n) { if (!this.b[n]) { const a = RECIPES[n](), q = this.ctx.createBuffer(1, a.length, SR); q.getChannelData(0).set(a); this.b[n] = q; } return this.b[n]; }
  play(n, g = 1, rate = 1, pan = 0, gap = 0.03) {
    const c = this.ctx; if (!c || !this.vol || this.bad) return; const now = performance.now() / 1000; if (now - (this.last[n] || 0) < gap || this.live > 26) return; this.last[n] = now;
    try { const s = c.createBufferSource(), v = c.createGain(); s.buffer = this.buf(n); s.playbackRate.value = rate; v.gain.value = g; s.connect(v); let o = v; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); v.connect(p); o = p; } o.connect(this.out); this.live++; s.onended = () => { this.live--; try { s.disconnect(); v.disconnect(); if (o !== v) o.disconnect(); } catch (e) { /* 片づけるだけ */ } }; s.start(); } catch (e) { /* 音が出なくても遊べる */ }
  }
  // 転がる音。v = 速さ（0で消える）
  roll(v) { const c = this.ctx; if (!c || this.bad) return; try { if (!this.r) { if (v <= 0) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf('roll'); s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.out); s.start(); this.r = { s, g, a: 0, p: 0.7 }; } const k = Math.min(1, v / 20), r = this.r; r.a += (k * 0.42 - r.a) * 0.15; r.p += (0.55 + k * 1.15 - r.p) * 0.15; r.g.gain.value = r.a < 0.004 ? 0 : r.a; r.s.playbackRate.value = r.p; if (v <= 0 && r.a < 0.004) { r.s.stop && r.s.stop(); r.s.disconnect(); r.g.disconnect(); this.r = null; } } catch (e) { this.r = null; } }
}
