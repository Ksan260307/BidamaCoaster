// 仕掛け。レールの途中に置く。hl = レール方向の長さの半分、vm = 入口で保証する速さ
export const GIMS = {
  loop:    { name: '宙返り',     desc: 'ぐるっと1回転します',               hl: 4.0, vm: 16.8, shape: 1 },
  spiral:  { name: 'うずまき',   desc: 'ぐるぐる回りながら下ります',         hl: 3.4, shape: 1 },
  jump:    { name: 'ジャンプ',   desc: 'レールの切れ目を飛びこえます',       hl: 5.2, vm: 11.5, shape: 1 },
  hill:    { name: '山',         desc: 'のぼって、ふわっと下ります',         hl: 6.4, vm: 10.5, shape: 1 },
  boost:   { name: '加速',       desc: '通るとぐんと速くなります',           hl: 1.8 },
  tunnel:  { name: 'トンネル',   desc: 'ビー玉目線で通ると気持ちいいです',   hl: 3.8 },
  chime:   { name: '音の板',     desc: '通ると1枚ずつ音が鳴ります',          hl: 4.4 },
  party:   { name: '紙ふぶき',   desc: 'くぐると紙ふぶきが飛びます',         hl: 1.0 }
};
export const ORDER = Object.keys(GIMS);
export const LOOP_R = 2.3, SPIRAL_R = 2.15, SPIRAL_N = 2;
const ss = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export { ss };
// 高さの足し分。rel = 仕掛けの中心からの距離
export function lift(t, rel) {
  if (t === 'hill') return Math.abs(rel) < 6 ? 0.9 * (1 + Math.cos(Math.PI * rel / 6)) : 0;
  if (t === 'jump') {
    if (rel < -4.6 || rel > 5) return 0;
    if (rel < -2.2) { const u = (rel + 4.6) / 2.4; return 0.55 * u * u; }
    if (rel < 3) { const x = rel + 2.2; return 0.55 + 0.45 * x - 0.0884 * x * x; }
    const u = (rel - 3) / 2; return 0.5 * (1 - u) * (1 - u);
  }
  return 0;
}
