import { Course } from '../src/course.js'; import * as R from './rails.mjs';
for (const n of [4]) { R.seed(100 + n * 977); const C = new Course(); for (let m = 0; m < 3; m++) { C.addStroke(R.hand(Math.floor(n * 7 + m * 3) % 6), m, 2); globalThis.DBG = {}; const B=C.build(); console.log(m,B.it,DBG); } }
