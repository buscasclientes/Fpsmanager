// Comprueba un mapa: dibujo en texto, puntos en el suelo y alcanzables, rutas y distancias base → sitio.
// Uso: node tools/map_check.js [mapId] [--draw]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array, Float32Array }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM, id = process.argv[2] || 'dust2', def = CM.MAPS[id];
if (!def) { console.log('No existe el mapa', id); process.exit(1); }
const m = CM.compileMap(def);
let bad = 0;
function err(t) { bad++; console.log('MAL ', t); }
function d(a, b) { return CM.pathDist(m, a[0], a[1], b[0], b[1]) / 10; }
const P = def.pts, mid = r => [r[0] + (r[2] >> 1), r[1] + (r[3] >> 1)];
const sT = mid(def.spawnT), sC = mid(def.spawnCT);
// celdas de aparición en el suelo
[['spawnT', def.spawnT], ['spawnCT', def.spawnCT], ['site A', def.sites.A], ['site B', def.sites.B]].forEach(([n, r]) => {
  let f = 0; for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) if (CM.isFloor(m, x, y)) f++;
  if (f < 5) err(n + ': solo ' + f + ' celdas de suelo');
});
Object.keys(P).forEach(k => { const p = P[k]; if (!CM.isFloor(m, p[0], p[1])) err('punto ' + k + ' no está en el suelo ' + p); else if (d(sT, p) >= 1e8 || d(sC, p) >= 1e8) err('punto ' + k + ' inalcanzable'); });
const names = [];
['A', 'B'].forEach(s => (def.routes[s] || []).forEach(r => r.forEach(n => names.push(n))));
names.concat(def.tDefault, def.postplant.A, def.postplant.B).forEach(n => { if (!P[n]) err('falta el punto ' + n); });
['A', 'B', 'mid'].forEach(s => (def.ct[s] || []).forEach(pr => pr.forEach(n => { if (!P[n]) err('ct: falta ' + n); })));
['A', 'B', 'mid'].forEach(s => (def.ct.push[s] || []).forEach(n => { if (!P[n]) err('push: falta ' + n); }));
let floor = 0; for (let i = 0; i < m.g.length; i++) if (m.g[i] === 1) floor++;
console.log(def.name + ' (' + id + ') ' + def.w + 'x' + def.h + ' · suelo ' + floor + ' celdas');
console.log('T → A ' + d(sT, P.A).toFixed(0) + ' · T → B ' + d(sT, P.B).toFixed(0) + ' · CT → A ' + d(sC, P.A).toFixed(0) + ' · CT → B ' + d(sC, P.B).toFixed(0) + ' · A ↔ B ' + d(P.A, P.B).toFixed(0) + ' (celdas)');
['A', 'B'].forEach(s => def.routes[s].forEach((r, i) => { let L = d(sT, P[r[0]]); for (let k = 1; k < r.length; k++) L += d(P[r[k - 1]], P[r[k]]); console.log('ruta ' + s + i + ': ' + L.toFixed(0) + ' (' + r.join(' > ') + ')'); }));
if (process.argv.includes('--draw')) {
  const mark = {}; Object.keys(P).forEach((k, i) => { mark[P[k][0] + ',' + P[k][1]] = k === 'A' || k === 'B' ? k : String.fromCharCode(97 + (i % 26)); });
  for (let y = 0; y < def.h; y++) { let s = ''; for (let x = 0; x < def.w; x++) { const k = mark[x + ',' + y], v = m.g[y * def.w + x]; s += k || (v === 1 ? (CM.inRect && 0 ? '' : '.') : v === 2 ? '-' : '#'); } console.log(s); }
}
console.log(bad ? bad + ' problemas' : 'OK');
process.exit(bad ? 1 : 0);
