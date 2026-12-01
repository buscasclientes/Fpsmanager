// Tácticas (v0.2): estadísticas por plan, umbrales de eco, roles, post-plant/retakes. node tools/test_tactics.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM;
let ok = 0, bad = 0;
function t(name, cond, extra) { if (cond) { ok++; console.log('OK  ' + name + (extra ? ' — ' + extra : '')); } else { bad++; console.log('MAL ' + name + (extra ? ' — ' + extra : '')); } }
function fresh() { return CM.newGame('Test', 'TST', '#f0a830'); }
function playUser(S, kind) { const f = CM.userFixture(S); const opp = f ? (f.h === S.userId ? f.a : f.h) : Object.keys(S.teams).find(id => id !== S.userId); const M = CM.createMatch(S, S.userId, opp); M.simulateRest(); CM.applyMatch(S, M, kind || 'scrim'); return M; }

// ---------------------------------------------------------------- estadísticas por táctica
{
  const S = fresh(); const M = playUser(S);
  const ts = S.tacStats && S.tacStats.dust2, sum = side => Object.values(ts[side]).reduce((a, x) => a + x.r, 0);
  t('Estadísticas por táctica: cuenta todas las rondas', ts && sum('T') + sum('CT') === M.history.length, sum('T') + ' T + ' + sum('CT') + ' CT de ' + M.history.length);
  const ut = M.teams[0].user ? 0 : 1, won = M.history.filter(h => h.w === ut).length, w = Object.values(ts.T).concat(Object.values(ts.CT)).reduce((a, x) => a + x.w, 0);
  t('Estadísticas por táctica: rondas ganadas', w === won, w + ' / ' + won);
  const plT = M.history.filter(h => h.tI === ut && h.planted).length;
  t('Estadísticas por táctica: plantes como T', Object.values(ts.T).reduce((a, x) => a + x.pl, 0) === plT, plT + ' plantes');
  const ids = S.tac.dust2.T.map(p => p.id).concat(S.tac.dust2.CT.map(p => p.id));
  t('Estadísticas por táctica: solo planes propios', Object.keys(ts.T).concat(Object.keys(ts.CT)).every(id => ids.includes(id)));
  playUser(S); t('Se acumulan entre partidos', sum('T') + sum('CT') > M.history.length);
  const d = JSON.parse(JSON.stringify(S)); d.tacStats.dust2.T.default = { r: 5, w: 999, pl: -3 }; d.tacStats.dust2.T['<x>'] = { r: 1, w: 1, pl: 0 }; d.tacStats.nomap = { T: {} };
  const L = CM.sanitizeSave(d);
  t('Partida cargada: estadísticas acotadas', L.tacStats.dust2.T.default.w === 5 && L.tacStats.dust2.T.default.pl === 0 && !L.tacStats.dust2.T['<x>'] && !L.tacStats.nomap);
  const d2 = JSON.parse(JSON.stringify(S)); delete d2.tacStats; t('Partida antigua sin estadísticas: carga', !!CM.sanitizeSave(d2).tacStats);
}

// ---------------------------------------------------------------- umbrales de eco
{
  const S = fresh(), M = CM.createMatch(S, S.userId, Object.keys(S.teams).find(id => id !== S.userId)), ti = M.teams[0].user ? 0 : 1;
  const money = v => M.eco[ti].forEach((e, i) => { e.money = v[i]; e.prim = null; e.arm = 0; });
  M.teams[ti].tac.eco = 'custom'; M.round = 5;
  M.teams[ti].tac.ecoTh = { full: 3, force: 0, crit: false };
  money([5000, 5000, 5000, 1000, 1000]); t('Eco personalizada: compra completa si pueden 3 de 5', M.buyKind(ti, 'T', 5) === 'full');
  M.teams[ti].tac.ecoTh = { full: 4, force: 0, crit: false }; t('… y no si se exige 4 de 5', M.buyKind(ti, 'T', 5) === 'eco');
  money([2200, 2200, 2200, 2200, 2200]); M.teams[ti].tac.ecoTh = { full: 5, force: 2000, crit: false };
  t('Forzar a partir del dinero medio elegido', M.buyKind(ti, 'T', 5) === 'force');
  M.teams[ti].tac.ecoTh = { full: 5, force: 2500, crit: false }; t('… y eco por debajo', M.buyKind(ti, 'T', 5) === 'eco');
  M.score[1 - ti] = M.target - 2; M.teams[ti].tac.ecoTh = { full: 5, force: 0, crit: true }; t('Forzar en ronda decisiva si se marca', M.buyKind(ti, 'T', 5) === 'force');
  M.teams[ti].tac.ecoTh = { full: 5, force: 0, crit: false }; t('… y no si se desmarca', M.buyKind(ti, 'T', 5) === 'eco');
  M.teams[ti].tac.ecoTh = { full: 'x', force: -50 }; money([6000, 6000, 6000, 6000, 100]); t('Umbrales no válidos: valores por defecto (4 de 5)', M.buyKind(ti, 'T', 5) === 'full');
  t('Pistolas en la ronda 1 aunque sea personalizada', M.buyKind(ti, 'T', 1) === 'pistol');
}

console.log('\n' + ok + '/' + (ok + bad) + (bad ? ' — HAY FALLOS' : ''));
process.exit(bad ? 1 : 0);
