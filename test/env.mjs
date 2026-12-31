// 画面のない場所で WebGL2 と 2D の canvas を用意する
import createGL from 'gl'; import { createCanvas, GlobalFonts } from '@napi-rs/canvas'; import fs from 'fs';
for (const f of ['/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']) if (fs.existsSync(f)) GlobalFonts.registerFromPath(f);
export function makeGL(w, h) {
  const gl = createGL(w, h, { antialias: true, preserveDrawingBuffer: true }, { contextType: 'webgl2' }); if (!gl) throw new Error('gl なし');
  let flip = false; const ps = gl.pixelStorei.bind(gl); gl.pixelStorei = (k, v) => { if (k === 0x9240) { flip = !!v; return; } if (k === 0x9241 || k === 0x9243) return; ps(k, v); };
  const px = s => { const c = s.getContext('2d').getImageData(0, 0, s.width, s.height).data, W = s.width * 4, o = new Uint8Array(c.length); if (!flip) o.set(c); else for (let y = 0; y < s.height; y++) o.set(c.subarray(y * W, y * W + W), (s.height - 1 - y) * W); return o; };
  const ti = gl.texImage2D.bind(gl), ts = gl.texSubImage2D.bind(gl); gl.texImage2D = (...a) => a.length === 6 ? ti(a[0], a[1], a[2], a[5].width, a[5].height, 0, a[3], a[4], px(a[5])) : ti(...a); gl.texSubImage2D = (...a) => a.length === 7 ? ts(a[0], a[1], a[2], a[3], a[6].width, a[6].height, a[4], a[5], px(a[6])) : ts(...a);
  if (!gl.getContextAttributes) gl.getContextAttributes = () => ({}); return gl;
}
export function readGL(gl, w, h) { const b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); const c = createCanvas(w, h), g = c.getContext('2d'), d = g.createImageData(w, h); for (let y = 0; y < h; y++) d.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; g.putImageData(d, 0, 0); return c; }
export { createCanvas };
