// ビー玉の運動。レールの上では「道のり」と「みぞの中の傾き」、外れたら空中と地面を、細かい時間きざみで計算する
import { RM, RI, LOOP, AIR, LIFT, RAIL } from './course.js';
export const G = 30, MAX_BALLS = 16; const H = 1 / 240, PHI = 1.45, hyp = Math.hypot, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export class Sim {
  constructor(built) { this.b = built; this.R = built.R; this.balls = []; this.events = []; this.time = 0; this.acc = 0; this.turn = 0; this.done = 0; this.full = new Map(); for (const r of this.R) { r.sw = 0; }
    this.grid = new Map(); for (const r of this.R) for (let i = 0; i < r.n; i++) { const p = r.P[i]; if (p.kind === AIR || p.kind === LIFT) continue; const k = this.key(p.x, p.z); let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push([r, i]); } }
  key(x, z) { return Math.floor(x / 2) * 4096 + Math.floor(z / 2); }
  start() { for (let i = 0; i < this.b.heads.length && this.balls.length < MAX_BALLS; i++) this.drop(this.b.heads[i]); return this.balls.length; }
  add() { const h = this.b.heads; if (!h.length || this.balls.length >= MAX_BALLS) return null; for (let k = 0; k < h.length; k++) { const r = h[this.turn++ % h.length]; if (!this.balls.some(b => b.st === 'rail' && b.r === r && b.s < 2.4)) return this.drop(r); } return null; }
  drop(r) { const b = { id: this.balls.length, r, i: 0, s: 0.9, v: 1.5, phi: 0, w: 0, off: [0, 1.6, 0], st: 'rail', t0: this.time, t: 0, laps: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, roll: 0, T: [1, 0, 0], U: [0, 1, 0], N: [0, 0, 1], T0: 0, top: 0, air: 0, no: null, still: 0, luck: 1 + (Math.random() - 0.5) * 0.05 }; this.balls.push(b); this.place(b); this.events.push({ t: 'drop', b }); return b; }
  update(dt) { this.acc += Math.min(dt, 0.1); while (this.acc >= H) { this.acc -= H; this.step(H); } }
  frameAt(b) { const r = b.r, s = r.s; let i = b.i; while (i < r.n - 2 && s[i + 1] <= b.s) i++; while (i > 0 && s[i] > b.s) i--; b.i = i; return Math.max(0, Math.min(1, (b.s - s[i]) / (s[i + 1] - s[i]))); }
  step(h) {
    this.time += h;
    for (const b of this.balls) { if (b.st === 'rail') this.rail(b, h); else if (b.st === 'fly') this.fly(b, h); else if (b.st === 'goal') this.cup(b, h); }
    this.bump();
  }
  rail(b, h) {
    const r = b.r, u = this.frameAt(b), p = r.P[b.i], q = r.P[b.i + 1], mix = k => { const a = p[k], c = q[k]; return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u, a[2] + (c[2] - a[2]) * u]; }; let T = mix('T'); { const l = hyp(...T) || 1; T = [T[0] / l, T[1] / l, T[2] / l]; }
    const kind = p.kind; b.t += h;
    if (kind === LIFT) { b.v += (10 - b.v) * Math.min(1, h * 6); b.phi *= 1 - 5 * h; b.w = 0; if (!b.up) { b.up = true; this.events.push({ t: 'lift', b }); } }
    else {
      b.up = false; const K = mix('K'), U = mix('U'), N = mix('N'), v = b.v;
      let a = 5 / 7 * -G * T[1]; if (kind !== AIR) a -= Math.sign(v) * 0.2 + v * 0.04 + v * Math.abs(v) * 0.012 + (v > 16 ? 0.07 * (v - 16) * (v - 16) : 0); else a = -G * T[1] * 0.85; const vm = p.vm; if (vm && v < vm) a += vm > 20 ? 46 : 95; b.v += a * h * b.luck; if (vm && !b.push) { b.push = true; this.events.push({ t: vm > 20 ? 'boost' : 'zip', b }); } else if (!vm) b.push = false;
      if (kind === AIR) { b.w *= 1 - 3 * h; b.phi *= 1 - 3 * h; if (!b.inAir) { b.inAir = true; this.events.push({ t: 'jump', b }); } }
      else { if (b.inAir) { b.inAir = false; this.events.push({ t: 'land', b, v: 1 }); }
        const F = [-K[0] * v * v, -G - K[1] * v * v, -K[2] * v * v], Fu = dot(F, U), Fn = dot(F, N), c = Math.cos(b.phi), s = Math.sin(b.phi); b.w += ((Fn * c + Fu * s) * 5 / 7 / RI - b.w * 7) * h; b.phi += b.w * h;
        if (kind !== LOOP) { const press = Fn * s - Fu * c; if (v > 18.5 && (Math.abs(b.phi) > PHI || press < -G)) { b.press = (b.press || 0) + h; if (Math.abs(b.phi) > PHI || b.press > 0.03) return this.leave(b); } else { b.press = 0; if (Math.abs(b.phi) > 1.4) { b.phi = 1.4 * Math.sign(b.phi); b.w = 0; } } } else b.phi = Math.max(-1.2, Math.min(1.2, b.phi)); }
      if (Math.abs(b.v) < 0.3) { b.still += h; if (b.still > 0.8) { b.v = 2.5; b.still = 0; } } else b.still = 0; // 止まりかけたら、そっと押す
    }
    const s0 = b.s; b.s += b.v * h; if (b.s < 0) { b.s = 0; b.v = Math.abs(b.v) * 0.4; }
    for (const o of r.outs) { const e = r.s[o.from.e]; if (s0 < e && b.s >= e) { o.sw = (o.sw || 0) ^ 1; this.events.push({ t: 'switch', b, r: o }); if (o.sw) { this.hop(b, o, b.s - e); this.gate(b); return; } } } // 分かれ道は交互に
    for (const g of r.g) if (g.t === 'chime') { const c = r.s[g.e]; for (let k = 0; k < 8; k++) { const e = c + (k - 3.5) * 1.0; if (s0 < e && b.s >= e) this.events.push({ t: 'note', k, b, g }); } } else if (g.t === 'party' || g.t === 'loop' || g.t === 'spiral' || g.t === 'tunnel') { const e = r.s[g.e]; if (s0 < e && b.s >= e) this.events.push({ t: g.t, b, g }); }
    if (b.s >= r.len) { if (r.to) { const o = b.s - r.len, l = r.to.lift; if (l) { b.laps++; b.v = Math.max(3, b.v * 0.5); this.events.push({ t: 'lap', b }); } else this.events.push({ t: 'land', b, v: 0.6 }); this.hop(b, r.to.q, r.to.q.s[r.to.e] + o); b.up = false; } else return this.goal(b); }
    this.place(b, h);
  }
  gate(b) { this.place(b, 0); }
  hop(b, r, s) { const x = b.x, y = b.y, z = b.z; b.r = r; b.s = Math.min(s, r.len - 0.01); b.i = 0; b.off = [0, 0, 0]; b.phi *= 0.3; b.w = 0; this.place(b, 0); b.off = [x - b.x, y - b.y, z - b.z]; this.place(b, 0); }
  place(b, h = 0) { const r = b.r, u = this.frameAt(b), p = r.P[b.i], q = r.P[b.i + 1], L = (a, c) => a + (c - a) * u, m = k => { const a = p[k], c = q[k], v = [L(a[0], c[0]), L(a[1], c[1]), L(a[2], c[2])], l = hyp(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }; b.T = m('T'); b.U = m('U'); b.N = m('N'); const s = Math.sin(b.phi) * RI, c = Math.cos(b.phi) * RI, k = Math.exp(-h * 13); for (let j = 0; j < 3; j++) b.off[j] *= k;
    b.x = L(p.x, q.x) + b.N[0] * s - b.U[0] * c + b.off[0]; b.y = L(p.y, q.y) + b.N[1] * s - b.U[1] * c + b.off[1]; b.z = L(p.z, q.z) + b.N[2] * s - b.U[2] * c + b.off[2]; if (b.y > b.top) b.top = b.y; }
  leave(b) { const vt = b.w * RI, c = Math.cos(b.phi), s = Math.sin(b.phi), D = [0, 1, 2].map(k => b.N[k] * c + b.U[k] * s); b.vx = b.T[0] * b.v + D[0] * vt; b.vy = b.T[1] * b.v + D[1] * vt + (Math.abs(b.phi) > PHI ? 2.5 : 0); b.vz = b.T[2] * b.v + D[2] * vt; b.st = 'fly'; b.air = 0; b.no = b.r; b.rest = 0; b.press = 0; this.events.push({ t: 'off', b }); }
  fly(b, h) {
    b.air += h; b.t += h; const g0 = b.y <= RM + 0.01; if (!g0) b.vy -= G * h; b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
    if (b.vy < 4 && b.y > 1) { const gx = Math.floor(b.x / 2), gz = Math.floor(b.z / 2); let best = null, bd = 1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [r, k] of this.grid.get((gx + i) * 4096 + gz + j) || []) { if (r === b.no && b.air < 0.12) continue; const p = r.P[k], d = [b.x - p.x, b.y - p.y, b.z - p.z], e = hyp(...d); if (e < bd) { bd = e; best = [r, k, d]; } }
      if (best && bd < 0.95) { const [r, k, d] = best, p = r.P[k], n = dot(d, p.N), u = dot(d, p.U); if (Math.abs(n) < 0.66 && u > -0.75 && u < 0.25 && p.kind === RAIL && k < r.n - 2) { const v = [b.vx, b.vy, b.vz], x = b.x, y = b.y, z = b.z, im = Math.abs(dot(v, p.U)); b.st = 'rail'; b.r = r; b.s = Math.max(0, r.s[k] + dot(d, p.T)); b.i = k; b.v = dot(v, p.T); b.phi = Math.asin(Math.max(-0.9, Math.min(0.9, n / 0.7))) * 0.7; b.w = 0; b.off = [0, 0, 0]; this.place(b); b.off = [x - b.x, y - b.y, z - b.z]; this.place(b); this.events.push({ t: 'land', b, v: Math.min(1.5, im / 8) }); return; } } }
    if (b.y < RM) { b.y = RM; if (b.vy < -1.5) { this.events.push({ t: 'thud', b, v: Math.min(1, -b.vy / 20) }); b.vy *= -0.42; } else b.vy = 0; }
    const sp = hyp(b.vx, b.vz); if (g0 && sp > 0) { const k = Math.max(0, sp - (3.2 + sp * 0.35) * h) / sp; b.vx *= k; b.vz *= k; }
    const l = hyp(b.vx, b.vy, b.vz); if (l > 0.5) { b.T = [b.vx / l, b.vy / l, b.vz / l]; b.U = [0, 1, 0]; const m = sp || 1; b.N = [-b.vz / m, 0, b.vx / m]; } b.v = l;
    if (g0 && sp < 0.15) { b.rest += h; if (b.rest > 0.25) { b.st = 'stop'; b.v = 0; this.done++; this.events.push({ t: 'stop', b }); } }
  }
  goal(b) { const r = b.r, e = r.P[r.n - 1], n = this.full.get(r) || 0; this.full.set(r, n + 1); b.st = 'goal'; b.gt = 0; b.rank = this.balls.filter(q => q.rank).length + 1; b.time = b.t; const a = n * 2.4, q = n % 7 ? 0.75 : 0, l = hyp(e.T[0], e.T[2]) || 1; b.to = [e.x + e.T[0] / l * 1.75 + Math.cos(a) * q, 0.62 + RM + Math.floor(n / 7) * 0.8, e.z + e.T[2] / l * 1.75 + Math.sin(a) * q]; b.fr = [b.x, b.y, b.z]; this.done++; this.events.push({ t: 'goal', b, r }); }
  cup(b, h) { b.gt += h; const k = Math.min(1, b.gt / 0.32); b.x = b.fr[0] + (b.to[0] - b.fr[0]) * k; b.z = b.fr[2] + (b.to[2] - b.fr[2]) * k; b.y = b.fr[1] + (b.to[1] - b.fr[1]) * k * k + 0.5 * Math.sin(Math.PI * k); b.v = k < 1 ? 5 : 0; if (k === 1 && !b.set) { b.set = true; this.events.push({ t: 'cup', b }); } }
  bump() { const L = this.balls; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.st !== 'rail' || b.st !== 'rail' || a.r !== b.r) continue; const f = a.s > b.s ? a : b, k = f === a ? b : a, d = f.s - k.s; if (d < 2 * RM) { const m = (2 * RM - d) / 2; f.s = Math.min(f.r.len - 1e-3, f.s + m); k.s = Math.max(0, k.s - m); if (k.v > f.v) { const v = k.v - f.v, c = (k.v + f.v) / 2, e = 0.8 * v / 2; k.v = c - e; f.v = c + e; if (v > 1) this.events.push({ t: 'click', b: f, v: Math.min(1, v / 8) }); } } } }
  get finished() { return this.balls.length > 0 && this.balls.every(b => (b.st === 'goal' && b.set) || b.st === 'stop'); }
}
