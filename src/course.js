// コース（レールと仕掛け）のデータと、そこから立体の道すじを作るところ
import { GIMS, LOOP_R, SPIRAL_R, SPIRAL_N, lift, ss } from './gims.js';
export const BOARD = { hx: 20, hz: 28 };           // 描ける広さ（半分の長さ）
export const DS = 0.5, RM = 0.5, RC = 0.78, RI = RC - RM; // 点の間隔、ビー玉の半径、レールの内がわの半径
export const MAX_LEN = 720, MAX_H = 60, MAX_GIMS = 30, MIN_R = 1.9;
export const SLOPES = [0.065, 0.1, 0.15], SLOPE_NAMES = ['ゆるい', 'ふつう', 'きつい'];
const CLEAR = 2.45, H0 = 1.75, MAXS = 0.5, NEAR = 1.75, HIST = 80;
export const RAIL = 0, LOOP = 1, AIR = 2, LIFT = 3;
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = v => Math.round(v * 100) / 100;

// ---- 線の下ごしらえ ----
export function length(p) { let l = 0; for (let i = 1; i < p.length; i++) l += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; }
export function resample(p, ds) { // 等しい間隔に打ち直す。[x, z, 色]
  const L = length(p); if (p.length < 2 || L < 1e-6) return p.slice(0, 1).map(q => q.slice()); const n = Math.max(1, Math.round(L / ds)), st = L / n, r = [p[0].slice()]; let i = 1, acc = 0, seg = hyp(p[1][0] - p[0][0], p[1][1] - p[0][1]);
  for (let k = 1; k < n; k++) { const t = k * st; while (acc + seg < t && i < p.length - 1) { acc += seg; i++; seg = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); } const u = seg > 0 ? clamp((t - acc) / seg, 0, 1) : 0, a = p[i - 1], b = p[i]; r.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, u < 0.5 ? a[2] : b[2]]); }
  r.push(p[p.length - 1].slice()); return r;
}
function blur(p, n) { for (let k = 0; k < n; k++) { let a = p[0]; for (let i = 1; i < p.length - 1; i++) { const b = p[i], c = p[i + 1], q = [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4, b[2]]; a = b; p[i] = q; } } return p; }
function radius(a, b, c) { const x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = c[0] - b[0], y2 = c[1] - b[1], cr = x1 * y2 - y1 * x2, l1 = hyp(x1, y1), l2 = hyp(x2, y2), l3 = hyp(c[0] - a[0], c[1] - a[1]); if (x1 * x2 + y1 * y2 < 0) return 0; return Math.abs(cr) < 1e-9 ? 1e9 : l1 * l2 * l3 / (2 * Math.abs(cr)); }
// 急すぎる曲がりを、ビー玉が通れる丸さまで広げる。まず角を丸め、それでも残る折り返しは「車」に線を追わせて、ふくらんだ折り返しにする
const tight = (p, min) => { for (let i = 2; i < p.length - 2; i++) if (radius(p[i - 2], p[i], p[i + 2]) < min) return true; return false; };
export function relax(p, min = MIN_R, pin = 0, chase = true) {
  const p0 = p;
  for (let it = 0; it < 30; it++) {
    const n = p.length; if (n < 7) break; const m = new Uint8Array(n); let any = false;
    for (let i = 2; i < n - 2; i++) if (radius(p[i - 2], p[i], p[i + 2]) < min) { any = true; for (let k = -4; k <= 4; k++) if (i + k > pin && i + k < n - 1 - pin) m[i + k] = 1; }
    if (!any) break; for (let w = 0; w < 2; w++) { const q = p.map((o, i) => m[i] ? [(p[i - 1][0] + p[i + 1][0]) / 2, (p[i - 1][1] + p[i + 1][1]) / 2, o[2]] : o); p = q; }
    if (it % 6 === 5) p = resample(p, DS);
  }
  p = resample(p, DS); if (chase && p.length > 6 && tight(p, min * 0.97)) p = resample(blur(pursue(p0, min * 1.12), 2), DS); return p;
}
export function pursue(p, rad) {
  p = resample(p, 0.25); const n = p.length, st = 0.25, LD = 1.7, r = [p[0].slice()]; let u = Math.min(n - 1, 8), x = p[0][0], z = p[0][1], a = Math.atan2(p[u][1] - z, p[u][0] - x), last = 1e9;
  for (let k = 0; k < n * 4 + 400; k++) {
    const inside = q => { const dx = q[0] - x, dz = q[1] - z, sd = Math.sign(Math.cos(a) * dz - Math.sin(a) * dx) || 1; return hyp(dx + Math.sin(a) * sd * rad, dz - Math.cos(a) * sd * rad) < rad * 0.98; }; // いまの向きから、丸さを守って届かない点は飛ばす
    while (u < n - 1 && (hyp(p[u][0] - x, p[u][1] - z) < LD || inside(p[u]))) u++; const q = p[u], dx = q[0] - x, dz = q[1] - z, d = hyp(dx, dz); if (u === n - 1 && (d < 0.35 || inside(q) || (d < rad * 1.6 && d > last))) break; last = u === n - 1 ? d : 1e9;
    let e = Math.atan2(dz, dx) - a; e = Math.atan2(Math.sin(e), Math.cos(e)); const c = clamp(Math.abs(e) > 1.57 ? Math.sign(e) * 9 : 2 * Math.sin(e) / Math.max(0.5, d), -1 / rad, 1 / rad); a += c * st; x += Math.cos(a) * st; z += Math.sin(a) * st; r.push([x, z, q[2]]);
  } return r;
}
export function smooth(raw) { // 指のぶれをとる
  const q = [raw[0]]; for (const p of raw) { const a = q[q.length - 1]; if (hyp(p[0] - a[0], p[1] - a[1]) > 0.05) q.push(p); }
  if (q.length < 2) return q; return relax(blur(resample(q, DS), 7));
}
// 向きつきの2点を、決まった丸さの曲線でむすぶ（かならず見つかる）
export function dubins(a, ta, b, tb, R = 2.15) {
  const dx = b[0] - a[0], dz = b[1] - a[1], D = hyp(dx, dz) / R, th = Math.atan2(dz, dx), M = v => { v %= 2 * Math.PI; return v < 0 ? v + 2 * Math.PI : v; }, A = M(Math.atan2(ta[1], ta[0]) - th), B = M(Math.atan2(tb[1], tb[0]) - th), sa = Math.sin(A), sb = Math.sin(B), ca = Math.cos(A), cb = Math.cos(B), cab = Math.cos(A - B); let best = null; const put = (w, t, p, q) => { if (![t, p, q].every(Number.isFinite)) return; t = M(t); q = M(q); if (t > 6.2831) t = 0; if (q > 6.2831) q = 0; const c = t + p + q; if (!best || c < best[0]) best = [c, w, t, p, q]; };
  let q = 2 + D * D - 2 * cab + 2 * D * (sa - sb); if (q >= 0) { const m = Math.atan2(cb - ca, D + sa - sb); put('LSL', -A + m, Math.sqrt(q), B - m); }
  q = 2 + D * D - 2 * cab + 2 * D * (sb - sa); if (q >= 0) { const m = Math.atan2(ca - cb, D - sa + sb); put('RSR', A - m, Math.sqrt(q), -B + m); }
  q = -2 + D * D + 2 * cab + 2 * D * (sa + sb); if (q >= 0) { const p = Math.sqrt(q), m = Math.atan2(-ca - cb, D + sa + sb) - Math.atan2(-2, p); put('LSR', -A + m, p, -M(B) + m); }
  q = -2 + D * D + 2 * cab - 2 * D * (sa + sb); if (q >= 0) { const p = Math.sqrt(q), m = Math.atan2(ca + cb, D - sa - sb) - Math.atan2(2, p); put('RSL', A - m, p, B - m); }
  if (!best) return hermite(a, ta, b, tb); const r = [[a[0], a[1], a[2]]]; let x = a[0], z = a[1], h = Math.atan2(ta[1], ta[0]); [[best[1][0], best[2]], [best[1][1], best[3]], [best[1][2], best[4]]].forEach(([w, l]) => { const n = Math.ceil(l * R / 0.2), d = l / Math.max(1, n), k = w === 'S' ? 0 : w === 'L' ? 1 : -1; for (let i = 0; i < n; i++) { const m = h + k * d / 2, c = k ? 2 * Math.sin(d / 2) : d; x += Math.cos(m) * c * R; z += Math.sin(m) * c * R; h += k * d; r.push([x, z, a[2]]); } });
  r[r.length - 1] = [b[0], b[1], b[2]]; for (let i = Math.floor(r.length / 2); i < r.length; i++) r[i][2] = b[2]; return resample(r, DS);
}
function join(a, ta, b, tb) { const h = resample(hermite(a, ta, b, tb), DS); return h.length < 5 || !tight([[a[0] - ta[0], a[1] - ta[1]], [a[0] - ta[0] * DS, a[1] - ta[1] * DS], ...h, [b[0] + tb[0] * DS, b[1] + tb[1] * DS], [b[0] + tb[0], b[1] + tb[1]]], MIN_R) ? h : dubins(a, ta, b, tb); }
const tan2 = (p, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
function hermite(a, ta, b, tb, k = 1) { const L = hyp(b[0] - a[0], b[1] - a[1]) * 1.1 * k, n = Math.max(3, Math.ceil(L / DS * 1.2)), r = []; for (let i = 0; i <= n; i++) { const t = i / n, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = 3 * t2 - 2 * t3, h4 = t3 - t2; r.push([h1 * a[0] + h2 * L * ta[0] + h3 * b[0] + h4 * L * tb[0], h1 * a[1] + h2 * L * ta[1] + h3 * b[1] + h4 * L * tb[1], t < 0.5 ? a[2] : b[2]]); } return r; }

export class Course {
  constructor() { this.clear(); this.hist = []; this.redoS = []; this.tag = null; this.nid = 1; }
  clear() { this.rails = []; this.gims = []; this.slope = 1; this.name = null; this.built = null; }
  // rails: {id, p:[[x,z,色]], from:{r,x,z,u}|null, to:{r,x,z,u}|null}   gims: {t, r, x, z, u}
  serialize() { return JSON.stringify({ v: 1, k: this.slope, n: this.name || undefined, r: this.rails.map(r => ({ i: r.id, p: r.p.map(q => r2(q[0]) + ',' + r2(q[1])).join(' '), c: this.packCols(r.p), f: this.ref(r.from), t: this.ref(r.to) })), g: this.gims.map(g => ({ t: g.t, ...this.ref(g) })) }); }
  ref(o) { return o ? { r: o.r, x: r2(o.x), z: r2(o.z), u: Math.round(o.u * 10) / 10 } : undefined; }
  packCols(p) { const r = []; for (const q of p) { const l = r[r.length - 1]; if (l && l[0] === q[2]) l[1]++; else r.push([q[2], 1]); } return r; }
  load(s) {
    const o = JSON.parse(s); if (!o || !Array.isArray(o.r)) throw new Error('形がちがう'); const num = v => { v = +v; if (!Number.isFinite(v)) throw new Error('数がこわれている'); return v; };
    const rf = f => f && o.r.some(r => r.i === f.r) ? { r: f.r, x: num(f.x), z: num(f.z), u: num(f.u) } : null;
    const rails = o.r.map(r => { const cs = []; for (const [c, n] of r.c || []) for (let i = 0; i < n && cs.length < 5000; i++) cs.push(c | 0); const p = String(r.p).split(' ').map((q, i) => { const [x, z] = q.split(','); return [clamp(num(x), -BOARD.hx - 9, BOARD.hx + 9), clamp(num(z), -BOARD.hz - 9, BOARD.hz + 9), cs[i] || 0]; }); if (p.length < 2) throw new Error('短すぎる'); return { id: num(r.i), p, from: rf(r.f), to: rf(r.t) }; });
    const gims = (o.g || []).filter(g => GIMS[g.t] && o.r.some(r => r.i === g.r)).map(g => ({ t: g.t, r: g.r, x: num(g.x), z: num(g.z), u: num(g.u) }));
    this.rails = rails; this.gims = gims; this.slope = clamp(o.k === undefined ? 1 : o.k | 0, 0, 2); this.name = o.n || null; this.nid = 1 + rails.reduce((m, r) => Math.max(m, r.id), 0); this.built = null;
  }
  // ---- もどす・やり直す ----
  mark() { this.hist.push(this.serialize() + '\u0001' + (this.tag || '')); if (this.hist.length > HIST) this.hist.shift(); this.kept = this.redoS; this.redoS = []; }
  unmark() { this.hist.pop(); this.redoS = this.kept || []; }
  revert() { const s = this.hist.pop(); this.redoS = this.kept || []; this.put(s); }
  put(s) { const [a, t] = s.split('\u0001'); this.load(a); this.tag = t || null; }
  undo() { if (!this.hist.length) return false; this.redoS.push(this.serialize() + '\u0001' + (this.tag || '')); this.put(this.hist.pop()); return true; }
  redo() { if (!this.redoS.length) return false; this.hist.push(this.serialize() + '\u0001' + (this.tag || '')); this.put(this.redoS.pop()); return true; }
  get(id) { return this.rails.find(r => r.id === id) || null; }
  total() { return this.rails.reduce((s, r) => s + length(r.p), 0); }

  // ---- つなぎ目をさがす ----
  // 近くにある「端」か「途中」。端が優先
  snap(x, z, tol, skip) {
    let best = null, bd = tol; const fed = new Set(this.rails.filter(r => r.to && this.isStart(r.to)).map(r => r.to.r));
    for (const r of this.rails) { if (r === skip) continue; const n = r.p.length, a = r.p[0], b = r.p[n - 1];
      if (!r.to) { const d = hyp(b[0] - x, b[1] - z); if (d < bd) { bd = d; best = { r, at: 'end', x: b[0], z: b[1], u: length(r.p) }; } }
      if (!r.from && !fed.has(r.id)) { const d = hyp(a[0] - x, a[1] - z); if (d < bd) { bd = d; best = { r, at: 'start', x: a[0], z: a[1], u: 0 }; } } }
    if (best) return best; bd = Math.min(tol * 0.62, 1.7);
    for (const r of this.rails) { if (r === skip) continue; const q = this.closest(r, x, z); if (q.d < bd && q.L > 7) { bd = q.d; const u = clamp(q.u, 3, q.L - 3), e = this.pointAt(r, u); best = { r, at: 'mid', x: e[0], z: e[1], u }; } }
    return best;
  }
  isStart(f) { const r = this.get(f.r); return !!r && f.u < 0.8 && hyp(r.p[0][0] - f.x, r.p[0][1] - f.z) < 1; }
  closest(r, x, z) { let bd = 1e9, bu = 0, u = 0; const p = r.p; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], dx = b[0] - a[0], dz = b[1] - a[1], l = hyp(dx, dz) || 1e-9, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (l * l), 0, 1), d = hyp(a[0] + dx * t - x, a[1] + dz * t - z); if (d < bd) { bd = d; bu = u + l * t; } u += l; } return { d: bd, u: bu, L: u }; }
  pointAt(r, u) { const p = r.p; let s = 0; for (let i = 1; i < p.length; i++) { const l = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s + l >= u) { const t = l ? (u - s) / l : 0; return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; } s += l; } return p[p.length - 1]; }
  nearest(x, z, tol) { let best = null, bd = tol; for (const r of this.rails) { const q = this.closest(r, x, z); if (q.d < bd) { bd = q.d; best = { r, u: q.u, d: q.d }; } } return best; }

  // ---- なぞった線をレールにする ---- 返り値：null（短い）か、できたレール
  addStroke(raw, col, tol = 2) {
    const lim = q => [clamp(q[0], -BOARD.hx, BOARD.hx), clamp(q[1], -BOARD.hz, BOARD.hz), col]; let p = raw.map(lim); if (p.length < 2 || length(p) < 3) return null;
    let a = this.snap(p[0][0], p[0][1], tol), b = this.snap(p[p.length - 1][0], p[p.length - 1][1], tol);
    if (a && b && a.r === b.r && a.at === b.at && a.at !== 'mid') b = null; // 同じ端から出て、同じ端にもどった
    const rev = () => { p.reverse(); [a, b] = [b, a]; }, mid = (o, u) => { const L = length(o.r.p); if (L < 7) return null; const e = this.pointAt(o.r, u < 0 ? L + u : u); return { r: o.r, at: 'mid', x: e[0], z: e[1], u: u < 0 ? L + u : u }; };
    if (a && a.at === 'start' && !(b && b.at === 'start')) rev(); else if (b && b.at === 'end' && !(a && a.at === 'end')) rev();
    if (a && a.at === 'start') a = mid(a, 3); if (b && b.at === 'end') b = mid(b, -3);
    if (a) p[0] = [a.x, a.z, col]; if (b) p[p.length - 1] = [b.x, b.z, col];
    const ring = !a && !b && length(p) > 14 && hyp(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < Math.max(3.2, tol * 1.3);
    if (ring) { while (p.length > 8 && hyp(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 2.2) p.pop(); }
    p = smooth(p); if (p.length < 4 || length(p) < 2.5) return null; let r;
    if (a && a.at === 'end') { r = a.r; r.p = smooth(r.p.concat(p.slice(1))); } else { r = { id: this.nid++, p, from: a ? { r: a.r.id, x: a.x, z: a.z, u: a.u } : null, to: null }; this.rails.push(r); }
    if (ring) r.to = { r: r.id, x: r.p[0][0], z: r.p[0][1], u: 0 };
    else if (b) {
      if (b.at === 'start' && b.r !== r && !this.flows(b.r, r)) { // 相手の始まりにつながった：1本にする
        const o = b.r, add = length(r.p); r.p = smooth(r.p.concat(o.p.slice(1))); const sh = f => { if (f && f.r === o.id) { f.r = r.id; f.u += add; } }; for (const q of this.rails) { sh(q.from); sh(q.to); } for (const g of this.gims) sh(g); r.to = o.to; this.rails = this.rails.filter(q => q !== o);
      } else r.to = { r: b.r.id, x: b.x, z: b.z, u: b.at === 'start' ? 0 : b.u };
    }
    r.p = this.thin(r.p); this.tidy(); return r;
  }
  thin(p) { const q = resample(p, 1); return q.map(o => [r2(o[0]), r2(o[1]), o[2]]); }
  // a から流れて b にたどり着くか（レールの単位で）
  flows(a, b) { const seen = new Set(), st = [a]; while (st.length) { const r = st.pop(); if (r === b) return true; if (seen.has(r)) continue; seen.add(r); for (const q of this.rails) if (q.from && q.from.r === r.id) st.push(q); if (r.to) { const q = this.get(r.to.r); if (q) st.push(q); } } return false; }

  // ---- 消す ----
  erase(x, z, rad) {
    let hit = 0; const next = [], born = new Map();
    for (const r of this.rails) {
      if (this.closest(r, x, z).d > rad) { next.push(r); continue; } hit++;
      const f = resample(r.p, 0.25); let run = []; const runs = []; f.forEach((q, i) => { if (hyp(q[0] - x, q[1] - z) > rad) run.push([q, i]); else { if (run.length) runs.push(run); run = []; } }); if (run.length) runs.push(run);
      const parts = runs.filter(q => q.length > 12).map((q, i) => ({ id: i ? this.nid++ : r.id, p: this.thin(q.map(o => o[0])), from: q[0][1] === 0 ? r.from : null, to: q[q.length - 1][1] === f.length - 1 ? r.to : null, at: q[0][1] * 0.25 })); born.set(r.id, parts); next.push(...parts);
    }
    if (!hit) return 0; this.rails = next;
    const fix = f => { if (!f || !born.has(f.r)) return f; let best = null, bd = 1.1; for (const p of born.get(f.r)) { const q = this.closest(p, f.x, f.z), c = q.d + 0.01 * Math.abs(q.u + p.at - f.u); if (c < bd) { bd = c; best = { ...f, r: p.id, u: q.u }; } } return best; };
    for (const r of this.rails) { r.from = fix(r.from); r.to = fix(r.to); } this.gims = this.gims.map(fix).filter(Boolean); for (const r of this.rails) delete r.at; this.tidy(); return hit;
  }
  removeRail(r) { this.rails = this.rails.filter(q => q !== r); for (const q of this.rails) { if (q.from && q.from.r === r.id) q.from = null; if (q.to && q.to.r === r.id) q.to = null; } this.gims = this.gims.filter(g => g.r !== r.id); this.tidy(); }
  tidy() { // はまらなくなった仕掛けを片づける
    const keep = []; for (const g of this.gims) { const r = this.get(g.r); if (!r) continue; const u = this.slot(r, g.t, this.where(r, g), keep, 2.5); if (u === null) continue; const e = this.pointAt(r, u); g.u = u; g.x = e[0]; g.z = e[1]; keep.push(g); } this.gims = keep; this.built = null;
  }
  where(r, f) { let best = 0, bc = 1e9, u = 0; const p = r.p; for (let i = 0; i < p.length; i++) { if (i) u += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const c = hyp(p[i][0] - f.x, p[i][1] - f.z) + 0.02 * Math.abs(u - f.u); if (c < bc) { bc = c; best = u; } } const q = this.closestNear(r, f, best); return q; }
  closestNear(r, f, u0) { let b = u0, bd = 1e9; for (let u = u0 - 1.2; u <= u0 + 1.2; u += 0.1) { const e = this.pointAt(r, Math.max(0, u)), d = hyp(e[0] - f.x, e[1] - f.z); if (d < bd) { bd = d; b = Math.max(0, u); } } return b; }
  // u の近くで、その仕掛けが入る場所。なければ null
  slot(r, t, u, gims = this.gims, reach = 1e9, not = null) {
    const L = length(r.p), h = GIMS[t].hl, lo = h + 1.6, hi = L - h - 1.6; if (hi < lo) return null;
    const no = []; for (const g of gims) if (g !== not && g.r === r.id) { const d = GIMS[g.t].hl + h + 0.3; no.push([g.u - d, g.u + d]); }
    if (GIMS[t].shape || t === 'tunnel') { for (const q of this.rails) for (const [f, a, b] of [[q.from, 2, 4.5], [q.to, 2, 4.5]]) if (f && f.r === r.id && !(q.to === f && this.isStart(f))) { const s = this.where(r, f); no.push([s - h - a, s + h + b]); } if (r.from) no.push([0, h + 5]); if (r.to) no.push([L - h - 5, L]); }
    const ok = v => v >= lo - 1e-6 && v <= hi + 1e-6 && no.every(([a, b]) => v <= a + 1e-6 || v >= b - 1e-6), c = [clamp(u, lo, hi), lo, hi]; for (const [a, b] of no) c.push(a, b); let best = null; for (const v of c) if (ok(v) && Math.abs(v - u) <= reach && (best === null || Math.abs(v - u) < Math.abs(best - u))) best = v; return best;
  }
  findSlot(t, x, z, tol = 6, not = null) { // いちばん近いレールで、入るところ。入らなければ、ほかのレールもためす
    const c = this.rails.map(r => ({ r, ...this.closest(r, x, z) })).filter(q => q.d < tol).sort((a, b) => a.d - b.d); for (const q of c) { const u = this.slot(q.r, t, q.u, this.gims, 1e9, not); if (u === null) continue; const e = this.pointAt(q.r, u); return { r: q.r.id, u, x: e[0], z: e[1] }; } return null;
  }
  addGim(t, x, z, tol = 6) { const s = this.findSlot(t, x, z, tol); if (!s) return null; const g = { t, ...s }; this.gims.push(g); this.built = null; return g; }
  moveGim(g, x, z, tol = 6) { const s = this.findSlot(g.t, x, z, tol, g); if (!s) return false; Object.assign(g, s); this.built = null; return true; }
  delGim(g) { this.gims = this.gims.filter(q => q !== g); this.built = null; }

  // ==== 立体の道すじを作る ====
  build() { if (!this.built) this.built = buildPaths(this); return this.built; }
}

function buildPaths(C) {
  const R = C.rails.map((r, i) => ({ i, id: r.id, src: r, b: relax(blur(resample(r.p, DS), 1)), from: null, to: null, outs: [], ins: [] })), by = new Map(R.map(r => [r.id, r]));
  const find = f => { const q = by.get(f.r); if (!q) return null; let best = 0, bc = 1e9; for (let i = 0; i < q.b.length; i++) { const c = hyp(q.b[i][0] - f.x, q.b[i][1] - f.z) + 0.02 * Math.abs(i * DS - f.u); if (c < bc) { bc = c; best = i; } } return { q, k: best }; };
  const midk = (q, k) => q.b.length > 18 ? clamp(k, 6, q.b.length - 7) : clamp(k, 1, q.b.length - 2);
  for (const r of R) { const f = r.src.from; if (f) { const o = find(f); if (o && o.q !== r) { r.from = { q: o.q, k: midk(o.q, o.k) }; } } }
  // 下流から上流へもどるつなぎは、エレベーターにする
  const reach = (q, k, t) => { const seen = new Set(), st = [[q, k]]; while (st.length) { const [a, i] = st.pop(); if (a === t) return true; const key = a.i * 1e5 + i; if (seen.has(key)) continue; seen.add(key); for (const o of R) if (o.from && o.from.q === a && o.from.k >= i) st.push([o, 0]); if (a.to && !a.to.lift) st.push([a.to.q, a.to.k]); } return false; };
  for (const r of R) { const f = r.src.to; if (!f) continue; const o = find(f); if (!o) continue; const st = o.k < 3 && !o.q.from, k = st ? 0 : midk(o.q, o.k); r.to = { q: o.q, k, start: st, lift: reach(o.q, k, r) || st }; }
  // つなぎ目の形をなめらかにする
  for (const r of R) {
    let b = r.b; const cut = [6, 10, 16, 24].filter((m, i) => !i || m < b.length / 2.2);
    if (r.from) { const A = r.from.q.b, k = r.from.k, a = A[k]; let best = null; for (const m0 of cut) { const m = Math.min(m0, b.length - 1), j = join([a[0], a[1], b[0][2]], tan2(A, k), b[m], tan2(b, m)), c = length(j) - m * DS + m * 0.1; if (!best || c < best.c) best = { c, m, j }; } b = best.j.slice(0, -1).concat(b.slice(best.m)); }
    if (r.to) { const B = r.to.q.b, k = r.to.k, t = tan2(B, k), c = b[b.length - 1][2]; let best = null; if (!r.to.lift) r.to.k = Math.min(B.length - 2, k + 3);
      for (const m of cut) { const e = Math.max(0, b.length - 1 - m), a = b[e]; let g, tg;
        if (r.to.lift) { if (r.to.start) g = [B[0][0] - t[0] * 1.9, B[0][1] - t[1] * 1.9]; else { const sd = Math.sign((a[0] - B[k][0]) * -t[1] + (a[1] - B[k][1]) * t[0]) || 1; g = [B[k][0] - t[1] * sd * 1.95, B[k][1] + t[0] * sd * 1.95]; } const dx = g[0] - a[0], dz = g[1] - a[1], l = hyp(dx, dz) || 1; tg = [dx / l, dz / l]; const h = tan2(b, e); if (h[0] * tg[0] + h[1] * tg[1] < 0.5) tg = h; }
        else { g = B[r.to.k]; tg = tan2(B, r.to.k); }
        const j = join(a, tan2(b, e), [g[0], g[1], c], tg), w = length(j) - m * DS + m * 0.1; if (!best || w < best.w) best = { w, e, j, g }; }
      if (r.to.lift) r.to.col = best.g; b = b.slice(0, best.e).concat(best.j); }
    if (r.from || r.to) b = relax(resample(b, DS), MIN_R, 2, false); r.nb = b;
  }
  for (const r of R) { // 長さが変わったので、つなぎ先の番号を合わせ直す
    if (r.nb.length !== r.b.length || r.from || r.to) { const old = r.b, nb = r.nb; for (const o of R) for (const l of [o.from, o.to]) if (l && l.q === r && !(l.start)) { const p = old[l.k]; let best = 0, bc = 1e9; for (let i = 0; i < nb.length; i++) { const c = hyp(nb[i][0] - p[0], nb[i][1] - p[1]) + 0.01 * Math.abs(i - l.k); if (c < bc) { bc = c; best = i; } } l.nk = best; } }
  }
  for (const r of R) { r.b = r.nb; for (const l of [r.from, r.to]) if (l && l.nk !== undefined) l.k = l.nk; }
  // 仕掛けの形を道すじに入れる
  for (const r of R) expand(C, r);
  const gimAt = []; for (const r of R) for (const g of r.g) gimAt.push(g);
  for (const r of R) { if (r.from) { r.from.e = r.from.q.map[Math.min(r.from.k, r.from.q.map.length - 1)]; r.from.q.outs.push(r); } if (r.to) { r.to.e = r.to.q.map[Math.min(r.to.k, r.to.q.map.length - 1)]; r.to.q.ins.push(r); } }
  const maxH = heights(C, R);
  for (const r of R) solid(r);
  for (const r of R) r.outs.sort((a, b) => a.from.e - b.from.e);
  return { R, it: C.it, gims: gimAt, maxH, heads: R.filter(r => !r.from && r.n > 3), ends: R.filter(r => !r.to) };
}

// r.e = [{x,z,yo,w,kind,c,vm,ms}]、r.map = もとの番号 → e の番号
function expand(C, r) {
  const b = r.b, n = b.length, st = length(b) / Math.max(1, n - 1), L = st * (n - 1), G = C.gims.filter(g => g.r === r.id).map(g => { let best = 0, bc = 1e9; for (let i = 0; i < n; i++) { const c = hyp(b[i][0] - g.x, b[i][1] - g.z) + 0.02 * Math.abs(i * st - g.u); if (c < bc) { bc = c; best = i; } } return { src: g, t: g.t, k: best, r }; }).sort((a, q) => a.k - q.k);
  const e = [], map = new Array(n); r.g = G; const w0 = st;
  for (let i = 0; i < n; i++) {
    const [tx, tz] = tan2(b, i), o = { x: b[i][0], z: b[i][1], yo: 0, w: w0, kind: RAIL, c: b[i][2], vm: 0, ms: 0, tx, tz };
    for (const g of G) { const rel = (i - g.k) * st, d = GIMS[g.t]; if (Math.abs(rel) > d.hl + 0.6) continue;
      if (g.t === 'loop') { const side = rel < 0 ? -ss((rel + 3.9) / 3.6) : ss((3.9 - rel) / 3.6); o.x += -tz * side * 0.95; o.z += tx * side * 0.95; if (rel < 0.3) o.vm = d.vm; }
      else { o.yo += lift(g.t, rel); if (g.t === 'jump' && rel > -2.2 && rel < 3) o.kind = AIR; if (d.vm && rel < (g.t === 'hill' ? -2.5 : -2.4)) o.vm = Math.max(o.vm, d.vm); if (g.t === 'boost') o.vm = 22; } }
    map[i] = e.length; const lp = G.find(g => g.k === i && g.t === 'loop'), sp = G.find(g => g.k === i && g.t === 'spiral');
    for (const g of G) if (g.k === i) g.e = e.length;
    if (lp) { const m = 34, x = b[i][0], z = b[i][1]; lp.C = [x, z, tx, tz]; for (let j = 0; j <= m; j++) { const a = j / m * Math.PI * 2, s = Math.sin(a) * LOOP_R, sd = -0.95 + 1.9 * j / m; e.push({ x: x + tx * s - tz * sd, z: z + tz * s + tx * sd, yo: LOOP_R * (1 - Math.cos(a)), w: 0, kind: LOOP, c: o.c, vm: j < 4 ? 16.8 : 0, ms: 0, tx, tz, lc: 1 }); } lp.e2 = e.length - 1; }
    else if (sp) { // 曲がりの内がわ、まっすぐなら盤の真ん中のがわへ
      const q0 = tan2(b, Math.max(0, i - 6)), q1 = tan2(b, Math.min(n - 1, i + 6)), cr = q0[0] * q1[1] - q0[1] * q1[0], sd = Math.abs(cr) > 0.15 ? Math.sign(cr) : (Math.sign(-tz * -o.x + tx * -o.z) || 1), N = [-tz * sd, tx * sd], cx = o.x + N[0] * SPIRAL_R, cz = o.z + N[1] * SPIRAL_R, m = Math.round(SPIRAL_N * 2 * Math.PI * SPIRAL_R / DS); sp.C = [cx, cz]; for (let j = 0; j <= m; j++) { const a = j / m * SPIRAL_N * Math.PI * 2; e.push({ x: cx - N[0] * SPIRAL_R * Math.cos(a) + tx * SPIRAL_R * Math.sin(a), z: cz - N[1] * SPIRAL_R * Math.cos(a) + tz * SPIRAL_R * Math.sin(a), yo: 0, w: DS, kind: RAIL, c: o.c, vm: 0, ms: 0.19, tx, tz }); } sp.e2 = e.length - 1; }
    else e.push(o);
  }
  r.e = e; r.map = map; r.L2 = L;
}

// 高さを決める：いつも下り坂。レールが重なるところは、上流の（または後から描いた）ほうを上にする
function heights(C, R) {
  const off = []; let N = 0; for (const r of R) { off.push(N); N += r.e.length; } const E = [], own = new Int32Array(N); R.forEach((r, k) => r.e.forEach((q, i) => { own[E.length] = k; E.push(q); }));
  const S = new Float64Array(N); for (let i = 1; i < N; i++) S[i] = own[i] === own[i - 1] ? S[i - 1] + E[i].w : 0;
  let longest = 0; { const len = r => { if (r.lg !== undefined) return r.lg; r.lg = 0; let m = r.to && !r.to.lift ? len(r.to.q) : 0; for (const o of R) if (o.from && o.from.q === r) m = Math.max(m, len(o)); return r.lg = r.L2 + m; }; for (const r of R) longest = Math.max(longest, len(r)); }
  const MS = Math.max(0.045, Math.min(SLOPES[C.slope], 24 / Math.max(1, longest)));
  // 近い点の組をさがす
  const grid = new Map(), key = (x, z) => Math.floor(x / 2) * 1000 + Math.floor(z / 2); for (let i = 0; i < N; i++) { const k = key(E[i].x, E[i].z); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); }
  const pairs = [], skip = (i, j) => { // つなぎ目のすぐ近くは、重なりと数えない
    const a = R[own[i]], b = R[own[j]], ia = i - off[own[i]], jb = j - off[own[j]];
    if (a === b) return Math.abs(S[i] - S[j]) < 5.2; const t = (p, ip, q, iq) => { const f = p.from; if (f && f.q === q && ip < 12 && Math.abs(iq - f.e) < 14) return true; const g = p.to; if (g && g.q === q && ip > p.e.length - 13 && Math.abs(iq - g.e) < 14) return true; if (f && q.from && f.q === q.from.q && Math.abs(f.e - q.from.e) < 12 && ip < 12 && iq < 12) return true; return !!(g && q.to && g.q === q.to.q && Math.abs(g.e - q.to.e) < 12 && ip > p.e.length - 13 && iq > q.e.length - 13); }; return t(a, ia, b, jb) || t(b, jb, a, ia); };
  for (let i = 0; i < N; i++) { const gx = Math.floor(E[i].x / 2), gz = Math.floor(E[i].z / 2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = grid.get((gx + a) * 1000 + gz + b); if (l) for (const j of l) if (j > i && hyp(E[i].x - E[j].x, E[i].z - E[j].z) < NEAR && !(E[i].kind === LOOP && E[j].kind === LOOP && own[i] === own[j] && Math.abs(i - j) < 36) && !skip(i, j)) pairs.push([i, j]); } }
  // どちらが上か。流れでつながっているなら上流が上。無関係なら、後から描いたほうが上（つじつまが合わないときは逆）
  // 「上にする」つながりが輪になると高さが決まらないので、輪にならない向きだけを選ぶ
  const down = R.map(() => []), add = (a, b) => { const l = down[own[a]]; for (const q of l) if (q[0] >= a && q[1] <= b && own[q[1]] === own[b]) return; l.push([a, b]); }, end = k => off[k] + R[k].e.length - 1, fork = [], meet = [];
  R.forEach((r, k) => { if (r.from) { const p = off[r.from.q.i] + r.from.e; add(p, off[k]); add(off[k], p); fork.push([own[p], p, k, off[k]]); } if (r.to && !r.to.lift) { add(end(k), off[r.to.q.i] + r.to.e); meet.push([k, end(k), r.to.q.i, off[r.to.q.i] + r.to.e]); } });
  const seen = new Int32Array(R.length), reach = (a, b) => { seen.fill(1e9); const st = [a], kb = own[b]; while (st.length) { const i = st.pop(), k = own[i]; if (k === kb && b >= i) return true; if (seen[k] <= i) continue; const was = seen[k]; seen[k] = i; for (const [p, q] of down[k]) if (p >= i && p < was) st.push(q); else if (p >= i && was === 1e9) st.push(q); } return false; };
  const near = i => { let d = 1e9, at = -1; const k = own[i]; for (const [pk, p, ck, c] of fork) { if (k === ck && i - c < d) { d = i - c; at = p; } if (k === pk && i >= p && i - p < d) { d = i - p; at = p; } } return [d, at]; };
  const cons = [], groups = new Map(); for (const [i, j] of pairs) { if (own[i] === own[j]) { cons.push([i, j]); continue; } const k = own[i] * 1e4 + own[j]; let l = groups.get(k); if (!l) groups.set(k, l = []); let g = null; for (let q = l.length - 1; q >= 0 && !g; q--) for (let w = l[q].length - 1; w >= 0; w--) if (Math.abs(l[q][w][0] - i) < 5 && Math.abs(l[q][w][1] - j) < 5) { g = l[q]; break; } if (!g) l.push(g = []); g.push([i, j]); }
  for (const [i, j] of cons) add(i, j);
  const G = []; for (const [, l] of groups) for (const g of l) { let i0 = 1e9, i1 = 0, j0 = 1e9, j1 = 0; for (const [i, j] of g) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); } G.push({ g, i0, i1, j0, j1 }); }
  let gid = 0; const put = (g, up) => { gid++; for (const [i, j] of g) { const u = up ? i : j, d = up ? j : i, a = near(u), b = near(d); if (a[1] >= 0 && a[1] === b[1] && b[0] < 11) continue; cons.push([u, d, gid]); add(u, d); } };
  const joinUp = o => { for (const [ck, c, pk, p] of meet) { const t = (k, j0, j1) => own[k] === ck && own[j0] === pk && j1 > p - 24 && j0 < p + 6 && c - k < 90; if (t(o.i1, o.j0)) return true; if (t(o.j1, o.i0)) return false; } return null; }; // 合流の手前では、入ってくるほうを上に
  const rest = []; for (const o of G) { const ju = joinUp(o); if (ju !== null && !(ju ? reach(o.j0, o.i1) : reach(o.i0, o.j1))) { put(o.g, ju); continue; } const iUp = reach(o.i0, o.j1), jUp = reach(o.j0, o.i1); if (iUp && !jUp) put(o.g, true); else if (jUp && !iUp) put(o.g, false); else rest.push(o); }
  for (const o of rest) { const a = near(o.i0), b = near(o.j0); let up = a[1] >= 0 && a[1] === b[1] && Math.min(a[0], b[0]) < 30 ? (Math.abs(a[0] - b[0]) < 9 && R[own[o.i0]].from !== R[own[o.j0]].from ? !!(R[own[o.i0]].from && off[R[own[o.i0]].from.q.i] + R[own[o.i0]].from.e === a[1]) : a[0] < b[0]) : R[own[o.i0]].id > R[own[o.j0]].id;
    if (up ? reach(o.j0, o.i1) : reach(o.i0, o.j1)) up = !up; if (up ? !reach(o.j0, o.i1) : !reach(o.i0, o.j1)) put(o.g, up); else for (const q of o.g) put([q], !reach(q[1], q[0])); }
  const h = new Float64Array(N), low = new Map(); const drop = new Set(); for (const [u, d, g] of cons) { let l = low.get(u); if (!l) low.set(u, l = []); l.push([d, g || 0]); }
  for (let tr = 0; tr < 9; tr++) { h.fill(H0); const maxs = tr ? tr < 8 ? 0.75 : 2 : MAXS; let ch = 1, it = 0, hot = [];
    for (; it < (tr < 8 ? 25 : 90) && ch; it++) { ch = 0; if (it < 19) hot = []; const up = (i, v) => { if (v > h[i] + 1e-3) { h[i] = v; ch = 1; return true; } return false; };
      for (let k = R.length - 1; k >= 0; k--) { const r = R[k], a = off[k], z = end(k); if (r.to && !r.to.lift) up(z, h[off[r.to.q.i] + r.to.e] + 0.75);
        for (let i = z; i >= a; i--) { if (i < z) up(i, h[i + 1] + Math.max(MS, E[i].ms) * E[i].w); const l = low.get(i); if (l) for (const [d, g] of l) if (!drop.has(g) && up(i, h[d] + E[d].yo + CLEAR) && g) hot.push([d, g]); }
        for (let i = a; i < z; i++) up(i + 1, h[i] - maxs * E[i].w);
        if (r.from) { const p = off[r.from.q.i] + r.from.e, m = Math.max(h[a], h[p]); up(a, m); up(p, m); } } }
    C.it = it + tr * 100; C.hot = drop.size; if (!ch) break;
if (tr) { const c = new Map(); for (const [d, g] of hot) c.set(g, Math.min(c.has(g) ? c.get(g) : 1e9, near(d)[0])); const l = [...c].sort((a, b) => a[1] - b[1]); for (const [g] of tr < 5 ? l.slice(0, 1) : l) drop.add(g); } // どうしても両立しない重なりは、あきらめる
  }
  let max = 0; R.forEach((r, k) => { const a = off[k], n = r.e.length, H = h.slice(a, a + n); for (let s = 0; s < 10; s++) { let p = H[0]; for (let i = 1; i < n - 1; i++) { const c = H[i]; if (r.e[i].kind !== LOOP) H[i] = (p + 2 * c + H[i + 1]) / 4; p = c; } }
    for (let i = 1; i < n; i++) if (r.e[i].kind === LOOP && r.e[i - 1].kind === LOOP) H[i] = H[i - 1]; for (let i = n - 2; i >= 0; i--) H[i] = Math.max(H[i], H[i + 1]); r.H = H; for (let i = 0; i < n; i++) max = Math.max(max, H[i] + r.e[i].yo); });
  return max;
}

// 点・向き・上の向き・曲がり具合。エレベーターのところは、ここで足す
function solid(r) {
  const P = r.e.map((q, i) => ({ x: q.x, y: r.H[i] + q.yo, z: q.z, kind: q.kind, c: q.c, vm: q.vm, bh: r.H[i] }));
  if (r.to && r.to.lift) { const B = r.to.q, t = r.to.e, ty = B.H[t] + B.e[t].yo + 0.35, a = P[P.length - 1]; r.liftFrom = P.length - 1; const n = Math.max(2, Math.ceil((ty - a.y) / DS)); for (let i = 1; i <= n; i++) P.push({ x: a.x, y: a.y + (ty - a.y) * i / n, z: a.z, kind: LIFT, c: a.c, vm: 0, bh: 0 }); const b = { x: B.e[t].x, y: ty - 0.35, z: B.e[t].z }; for (let i = 1; i <= 4; i++) P.push({ x: a.x + (b.x - a.x) * i / 4, y: ty + (b.y - ty) * i / 4, z: a.z + (b.z - a.z) * i / 4, kind: LIFT, c: a.c, vm: 0, bh: 0 }); r.liftTop = r.liftFrom + n; }
  const n = P.length, s = new Float64Array(n), V = (a, b) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = hyp(x, y, z) || 1; return [x / l, y / l, z / l]; };
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.max(1e-4, hyp(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y, P[i].z - P[i - 1].z));
  for (let i = 0; i < n; i++) P[i].T = V(P[Math.max(0, i - 1)], P[Math.min(n - 1, i + 1)]);
  const K = P.map((p, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), d = s[b] - s[a]; return [0, 1, 2].map(k => (P[b].T[k] - P[a].T[k]) / d); });
  const kh = P.map((p, i) => { let v = 0, w = 0; for (let j = Math.max(0, i - 5); j <= Math.min(n - 1, i + 5); j++) { if (P[j].kind === LOOP || P[j].kind === LIFT) continue; const g = 6 - Math.abs(i - j), t = P[j].T, l = hyp(t[0], t[2]) || 1; v += g * (K[j][0] * -t[2] + K[j][2] * t[0]) / l; w += g; } return w ? v / w : 0; }); // 横の曲がり（なめらかに）
  for (let i = 0; i < n; i++) { const p = P[i], T = p.T; let u;
    if (p.kind === LOOP) { const g = r.g.find(q => q.t === 'loop' && i >= q.e && i <= q.e2), a = (i - g.e) / (g.e2 - g.e) * Math.PI * 2; u = [-Math.sin(a) * g.C[2], Math.cos(a), -Math.sin(a) * g.C[3]]; }
    else if (p.kind === LIFT) u = [0, 1, 0]; else { const l = hyp(T[0], T[2]) || 1, bank = -clamp(Math.atan(Math.abs(kh[i]) * 121 / 30) * 0.6, 0, 0.72) * Math.sign(kh[i]), nx = -T[2] / l, nz = T[0] / l; u = [-nx * Math.sin(bank), Math.cos(bank), -nz * Math.sin(bank)]; }
    let d = u[0] * T[0] + u[1] * T[1] + u[2] * T[2]; if (Math.abs(d) > 0.98) { u = [T[1] || 1, -T[0], 0]; d = u[0] * T[0] + u[1] * T[1]; } u = [u[0] - d * T[0], u[1] - d * T[1], u[2] - d * T[2]]; const l = hyp(...u) || 1; p.U = [u[0] / l, u[1] / l, u[2] / l]; p.N = [T[1] * p.U[2] - T[2] * p.U[1], T[2] * p.U[0] - T[0] * p.U[2], T[0] * p.U[1] - T[1] * p.U[0]];
    p.K = K[i]; }
  for (let i = 1; i < n - 1; i++) P[i].K = [0, 1, 2].map(k => (K[i - 1][k] + 2 * K[i][k] + K[i + 1][k]) / 4);
  r.P = P; r.s = s; r.n = n; r.len = s[n - 1];
}
