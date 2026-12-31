import { Course } from '../src/course.js'; import { hand } from './rails.mjs';
// 1本ずつ、種類ごとの高さ
import * as R from './rails.mjs';
for (const slope of [0,1,2]) for (let k = 0; k < 6; k++) { const hs = [], ls = []; for (let n = 0; n < 40; n++) { R.seed(100 + n * 77); const C = new Course(); C.slope = slope; if (!C.addStroke(R.hand(k), 0, 2)) continue; const B = C.build(); hs.push(B.maxH); ls.push(C.total()); } hs.sort((a, b) => a - b); console.log(slope, k, 'maxH 中央', hs[20]?.toFixed(1), '90%', hs[35]?.toFixed(1), '最大', hs.at(-1)?.toFixed(1), '長さ平均', (ls.reduce((a, b) => a + b, 0) / ls.length).toFixed(0)); }
