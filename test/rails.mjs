// たくさんの手がきの線でレールを作り、ビー玉を流す
import { Course, BOARD, MIN_R, LIFT, LOOP, AIR } from '../src/course.js'; import { Sim } from '../src/sim.js'; import { ORDER } from '../src/gims.js';
let sd = 1; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, N = +process.argv[2] || 400;
export const seed = v => { sd = v; };
const wob = a => (rnd() - 0.5) * 2 * a;
export function hand(kind) { // 人の指に似せた線：ぶれ、速さのむら、角ばり、行ったり来たり
  const p = [], X = BOARD.hx, Z = BOARD.hz, w = rnd() * 0.5; let x = wob(X * 0.8), z = wob(Z * 0.8), a = rnd() * 6.28;
  if (kind === 0) { let k = 0; const n = 40 + rnd() * 260; for (let i = 0; i < n; i++) { p.push([x + wob(w), z + wob(w)]); k += wob(0.12); k *= 0.95; a += k; const st = 0.1 + rnd() * 1.1; x += Math.cos(a) * st; z += Math.sin(a) * st; if (Math.abs(x) > X || Math.abs(z) > Z) { a += 1.2; x = Math.max(-X, Math.min(X, x)); z = Math.max(-Z, Math.min(Z, z)); } } }
  if (kind === 1) { const n = 3 + rnd() * 9; let q = [x, z]; for (let i = 0; i < n; i++) { const e = [wob(X), wob(Z)], m = 6 + rnd() * 30; for (let j = 0; j < m; j++) p.push([q[0] + (e[0] - q[0]) * j / m + wob(w), q[1] + (e[1] - q[1]) * j / m + wob(w)]); q = e; } } // 角ばった折れ線
  if (kind === 2) { const c = [wob(6), wob(8)], t = 2 + rnd() * 5, r0 = 6 + rnd() * 12, r1 = rnd() * 6, n = 60 + t * 40, d = rnd() < 0.5 ? 1 : -1; for (let i = 0; i < n; i++) { const u = i / n, r = r0 + (r1 - r0) * u; p.push([c[0] + Math.cos(d * u * t * 6.28) * r + wob(w), c[1] + Math.sin(d * u * t * 6.28) * r + wob(w)]); } } // うずまき
  if (kind === 3) { const n = 30 + rnd() * 200; for (let i = 0; i < n; i++) { p.push([x, z]); x = Math.max(-X, Math.min(X, x + wob(2.4))); z = Math.max(-Z, Math.min(Z, z + wob(2.4))); } } // 子どものぐちゃぐちゃがき
  if (kind === 4) { const n = 60; for (let i = 0; i < n; i++) p.push([-X * 0.8 + 1.6 * X * i / n + wob(w), (i % 20 < 10 ? 1 : -1) * 3 + wob(w)]); for (let i = 0; i < 30; i++) p.push([X * 0.7 - i, 0.2 + wob(0.4)]); } // 行ってもどる
  if (kind === 5) { const n = 50 + rnd() * 30, r = 5 + rnd() * 12; for (let i = 0; i <= n; i++) p.push([Math.cos(i / n * 6.28) * r + wob(w), Math.sin(i / n * 6.28) * r * (0.7 + rnd() * 0.02) + wob(w)]); } // 丸（終わりと始まりが重なる）
  return p;
}
if (process.argv[1].endsWith('rails.mjs')) {
  const S = { ok: 0, none: 0, goal: 0, off: 0, stop: 0, lost: 0, loop: 0, balls: 0, high: 0 }, kinds = {}, bad = []; let tb = 0, tbm = 0, steep = 0, minr = 9, vmax = 0;
  for (let n = 0; n < N; n++) {
    sd = 7919 * (n + 1) % 2147483647; const C = new Course(), m = 1 + (n % 4), ks = []; C.slope = n % 3;
    for (let i = 0; i < m; i++) { const k = Math.floor(rnd() * 6); ks.push(k); const h = hand(k); if (rnd() < 0.5 && C.rails.length) { const r = C.rails[Math.floor(rnd() * C.rails.length)], e = rnd() < 0.5 ? r.p[r.p.length - 1] : C.pointAt(r, rnd() * 30); h.unshift([e[0], e[1]]); } if (rnd() < 0.4 && C.rails.length) { const r = C.rails[Math.floor(rnd() * C.rails.length)], e = C.pointAt(r, rnd() * 60); h.push([e[0], e[1]]); } C.addStroke(h, i, 2); }
    if (n % 2) for (let i = 0; i < 4; i++) C.addGim(ORDER[Math.floor(rnd() * ORDER.length)], wob(18), wob(25), 30);
    if (!C.rails.length) { S.none++; continue; } const s0 = C.serialize(), t0 = performance.now(); let B; try { B = C.build(); } catch (e) { bad.push([n, 'build ' + e.stack.split('\n').slice(0, 3).join(' ')]); continue; } const dt = performance.now() - t0; tb += dt; tbm = Math.max(tbm, dt);
    const D = new Course(); D.load(s0); if (D.serialize() !== s0) bad.push([n, 'もどらない']);
    if (B.maxH > 60) { S.high++; continue; }
    for (const r of B.R) { for (let i = 0; i < r.n; i++) { const p = r.P[i]; if (![p.x, p.y, p.z, ...p.T, ...p.U, ...p.N, ...p.K].every(Number.isFinite)) { bad.push([n, 'NaN']); break; } if (p.y < 1.4) bad.push([n, '低い' + p.y]); if (p.kind === 0 && i) { const d = Math.hypot(p.x - r.P[i - 1].x, p.z - r.P[i - 1].z); if (d > 0.2) steep = Math.max(steep, (r.P[i - 1].y - p.y) / d); } } }
    const sim = new Sim(B); sim.start(); sim.add(); S.balls += sim.balls.length; let t = 0; while (t < 200 && !sim.finished) { sim.update(0.05); t += 0.05; for (const b of sim.balls) { vmax = Math.max(vmax, Math.abs(b.v)); if (![b.x, b.y, b.z, b.v].every(Number.isFinite)) { bad.push([n, 'NaN ball']); t = 999; break; } } for (const e of sim.events) if (e.t === 'off') { S.off++; if (process.argv[3]) { const b = e.b, r = b.r, i = b.i, p = r.P[i], sl = Math.max(...r.P.slice(Math.max(0, i - 8), i + 2).map(q => -q.T[1])); console.log(n, 'it' + B.it, 'v', b.v.toFixed(1), 'phi', b.phi.toFixed(2), 'press', (b.press || 0).toFixed(2), '坂', sl.toFixed(2), 'i', i + '/' + r.n, 'kind', p.kind, r.from ? 'from' + r.from.e : '', r.to ? 'to' + r.to.e : '', 'g', r.g.map(g => g.t + g.e).join(), 'K', Math.hypot(...p.K).toFixed(2), 'off', Math.hypot(...b.off).toFixed(1)); } } sim.events.length = 0; if (sim.balls.every(b => b.laps > 1 || b.st !== 'rail')) break; }
    for (const b of sim.balls) if (b.st === 'goal') S.goal++; else if (b.st === 'stop' || b.st === 'fly') { S.stop++; for (const k of ks) kinds[k] = (kinds[k] || 0) + 1; bad.length < 60 && bad.push([n, 'コースの外 ' + ks + ' ' + b.x.toFixed(1) + ',' + b.z.toFixed(1)]); } else if (b.laps > 0) S.loop++; else { S.lost++; bad.push([n, 'まだ途中 v=' + b.v.toFixed(2) + ' ' + ks]); } S.ok++;
  }
  console.log(S, '作る時間 平均', (tb / S.ok).toFixed(1), '最大', tbm.toFixed(1), 'ms 急な坂', steep.toFixed(2), '最高速', vmax.toFixed(1)); console.log(kinds); console.log(bad.slice(0, 25).map(b => b.join(' ')).join('\n'));
}
