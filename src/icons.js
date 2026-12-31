// ボタンの絵。(x, y) が中心、s が半分の大きさ
const T = Math.PI * 2;
const P = {
  menu(c, s) { for (const y of [-0.5, 0, 0.5]) { c.moveTo(-0.62 * s, y * s); c.lineTo(0.62 * s, y * s); } c.stroke(); },
  book(c, s) { c.rect(-0.7 * s, -0.5 * s, 1.4 * s, 1.05 * s); c.moveTo(-0.7 * s, -0.5 * s); c.lineTo(-0.7 * s, -0.72 * s); c.lineTo(-0.1 * s, -0.72 * s); c.lineTo(0.08 * s, -0.5 * s); c.stroke(); },
  undo(c, s) { c.arc(0.08 * s, 0.12 * s, 0.5 * s, -2.5, 1.9); c.stroke(); c.beginPath(); c.moveTo(-0.78 * s, -0.1 * s); c.lineTo(-0.2 * s, -0.66 * s); c.lineTo(-0.1 * s, 0.1 * s); c.fill(); },
  redo(c, s) { c.scale(-1, 1); P.undo(c, s); },
  pen(c, s) { c.moveTo(-0.65 * s, 0.5 * s); c.bezierCurveTo(-0.3 * s, -0.9 * s, 0.2 * s, 1.1 * s, 0.65 * s, -0.5 * s); c.lineWidth = s * 0.34; c.stroke(); },
  star(c, s) { for (let i = 0; i < 10; i++) { const a = i * T / 10 - T / 4, r = (i % 2 ? 0.36 : 0.8) * s; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); },
  erase(c, s) { c.rotate(-0.6); c.rect(-0.75 * s, -0.36 * s, 1.5 * s, 0.76 * s); c.stroke(); c.beginPath(); c.rect(-0.75 * s, -0.36 * s, 0.62 * s, 0.76 * s); c.fill(); },
  play(c, s) { c.moveTo(-0.42 * s, -0.62 * s); c.lineTo(0.68 * s, 0); c.lineTo(-0.42 * s, 0.62 * s); c.closePath(); c.fill(); },
  back(c, s) { c.moveTo(0.3 * s, -0.6 * s); c.lineTo(-0.35 * s, 0); c.lineTo(0.3 * s, 0.6 * s); c.stroke(); }, close(c, s) { c.moveTo(-0.5 * s, -0.5 * s); c.lineTo(0.5 * s, 0.5 * s); c.moveTo(0.5 * s, -0.5 * s); c.lineTo(-0.5 * s, 0.5 * s); c.stroke(); },
  plus(c, s) { c.arc(0, 0, 0.72 * s, 0, T); c.moveTo(-0.36 * s, 0); c.lineTo(0.36 * s, 0); c.moveTo(0, -0.36 * s); c.lineTo(0, 0.36 * s); c.stroke(); }, again(c, s) { c.arc(0, 0, 0.58 * s, -0.7, 4.2); c.stroke(); c.beginPath(); c.moveTo(0.12 * s, -0.5 * s); c.lineTo(0.78 * s, -0.62 * s); c.lineTo(0.62 * s, 0.05 * s); c.fill(); },
  eye(c, s) { c.arc(0, 0, 0.72 * s, 0, T); c.stroke(); c.beginPath(); c.arc(0.18 * s, -0.08 * s, 0.32 * s, 0, T); c.fill(); }, chase(c, s) { c.arc(0.28 * s, 0.12 * s, 0.42 * s, 0, T); c.fill(); c.beginPath(); for (const y of [-0.22, 0.12, 0.46]) { c.moveTo(-0.8 * s, y * s); c.lineTo(-0.32 * s, y * s); } c.stroke(); }, all(c, s) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(a * 0.7 * s, b * 0.25 * s); c.lineTo(a * 0.7 * s, b * 0.62 * s); c.lineTo(a * 0.3 * s, b * 0.62 * s); } c.stroke(); },
  next(c, s) { c.moveTo(-0.6 * s, -0.5 * s); c.lineTo(0.1 * s, 0); c.lineTo(-0.6 * s, 0.5 * s); c.closePath(); c.fill(); c.beginPath(); c.arc(0.48 * s, 0, 0.27 * s, 0, T); c.fill(); }, full(c, s) { P.all(c, s); },
  // 仕掛け
  loop(c, s) { c.arc(0, -0.12 * s, 0.5 * s, 0, T); c.stroke(); c.beginPath(); c.moveTo(-0.85 * s, 0.42 * s); c.lineTo(0.85 * s, 0.42 * s); c.stroke(); },
  spiral(c, s) { for (let i = 0; i <= 40; i++) { const a = i / 40 * T * 2.2, r = (0.12 + 0.62 * i / 40) * s; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.stroke(); },
  jump(c, s) { c.moveTo(-0.85 * s, 0.5 * s); c.quadraticCurveTo(-0.5 * s, 0.5 * s, -0.3 * s, 0.1 * s); c.moveTo(0.45 * s, 0.5 * s); c.lineTo(0.88 * s, 0.5 * s); c.stroke(); c.beginPath(); c.arc(0.12 * s, -0.38 * s, 0.24 * s, 0, T); c.fill(); },
  hill(c, s) { c.moveTo(-0.85 * s, 0.45 * s); c.bezierCurveTo(-0.35 * s, 0.45 * s, -0.35 * s, -0.5 * s, 0, -0.5 * s); c.bezierCurveTo(0.35 * s, -0.5 * s, 0.35 * s, 0.45 * s, 0.85 * s, 0.45 * s); c.stroke(); },
  boost(c, s) { for (const x of [-0.6, -0.05, 0.5]) { c.moveTo(x * s, -0.5 * s); c.lineTo((x + 0.36) * s, 0); c.lineTo(x * s, 0.5 * s); } c.stroke(); },
  tunnel(c, s) { c.moveTo(-0.66 * s, 0.5 * s); c.lineTo(-0.66 * s, 0); c.arc(0, 0, 0.66 * s, Math.PI, 0); c.lineTo(0.66 * s, 0.5 * s); c.closePath(); c.stroke(); c.beginPath(); c.arc(0, 0.1 * s, 0.34 * s, Math.PI, 0); c.lineTo(0.34 * s, 0.5 * s); c.lineTo(-0.34 * s, 0.5 * s); c.fill(); },
  chime(c, s) { [0.62, 0.5, 0.38, 0.26].forEach((h, i) => { c.rect((-0.72 + i * 0.4) * s, -h * s, 0.27 * s, h * 2 * s); }); c.fill(); },
  party(c, s) { [[-0.5, -0.4], [0.1, -0.62], [0.55, -0.25], [-0.15, 0], [-0.6, 0.3], [0.35, 0.3], [-0.1, 0.6]].forEach(([x, y], i) => { c.save(); c.translate(x * s, y * s); c.rotate(i); c.rect(-0.14 * s, -0.09 * s, 0.28 * s, 0.18 * s); c.restore(); }); c.fill(); }
};
export function icon(c, n, x, y, s, col, lw = 0.2) { c.save(); c.translate(x, y); c.strokeStyle = c.fillStyle = col; c.lineWidth = Math.max(1.6, s * lw); c.lineCap = c.lineJoin = 'round'; c.beginPath(); P[n](c, s); c.restore(); }
export const GCOL = { loop: '#ff5a5f', spiral: '#8b6dff', jump: '#ff9f1c', hill: '#2fb673', boost: '#e8a800', tunnel: '#ff7a59', chime: '#2f9bff', party: '#ff5fb7' };
