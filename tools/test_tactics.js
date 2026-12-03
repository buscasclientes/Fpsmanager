// Tácticas (v0.2): estadísticas por plan, umbrales de eco, roles, post-plant/retakes. node tools/test_tactics.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM;
// azar con semilla: las pruebas de comportamiento dan siempre lo mismo (SEED=n para probar otra)
const SEED = +process.env.SEED || 20261201; Math.random = CM.seeded(SEED); CM.rnd = Math.random;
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

// ---------------------------------------------------------------- perfiles por rol
{
  function pl(i, role) { const sk = {}; CM.SKILL_KEYS.forEach(k => sk[k] = 60); return { id: 'r' + i + Math.random(), nick: (role || 'x') + i, sk, favW: 'ak47', specials: [], talents: {}, pp: 0, traits: role ? [role] : [] }; }
  const roles = ['lurker', null, 'support', 'entry', 'anchor'];
  const order = CM.roleOrderT(roles.map((r, i) => pl(i, r)), null);
  t('Roles T: entry abre (hueco 0), soporte en el 1, lurker por la secundaria (4)', order[0] === 3 && order[1] === 2 && order[4] === 0 && order.slice().sort().join() === '0,1,2,3,4', JSON.stringify(order));
  const eco = [{}, {}, {}, { prim: 'awp' }, {}], o2 = CM.roleOrderT([0, 1, 2, 3, 4].map(i => pl(i)), eco);
  t('Roles T: la AWP va en el hueco 2 (detrás de la entrada)', o2[2] === 3, JSON.stringify(o2));
  const pre = CM.presetPlans(CM.MAPS.dust2), exec = pre.T.find(p => p.id === 'execA'), std = pre.CT.find(p => p.id === 'standard');
  let entryOk = 0, lurkWait = 0, lurkNoSync = 0, n = 0, anchorStay = 0, anchorB = 0, anchorN = 0;
  for (let k = 0; k < 12; k++) {
    const M = new CM.Match({ map: CM.MAPS.dust2, teams: [{ id: 'A', name: 'A', tag: 'A', players: roles.map((r, i) => pl(i, r)), tac: { T: [exec], CT: [std], eco: 'normal' } }, { id: 'B', name: 'B', tag: 'B', players: roles.map((r, i) => pl(i, r === 'lurker' ? null : r)), tac: { T: [exec], CT: [std], eco: 'normal' } }] });
    M.round = 2; M.resetMoney(10000);
    // espiar la ronda: se envuelve simRound a través de playRound con grabación
    const r = M.playRound(true); n++;
    const T = r.agents.filter(a => a.side === 'T'), C = r.agents.filter(a => a.side === 'CT');
    if (T[0].nick.startsWith('entry')) entryOk++;
    const lurk = T.find(a => a.nick.startsWith('lurker'));
    if (lurk && T.indexOf(lurk) === 4) lurkWait++;
    // ancla (CT, equipo B en ronda 2 = CT): ocupa el hueco 4 (B) y no rota
    const anc = C.find(a => a.nick.startsWith('anchor')); if (anc) { anchorN++; if (C.indexOf(anc) === 4) anchorB++; }
  }
  t('En partido, el entry ocupa el hueco que abre', entryOk === n, entryOk + '/' + n);
  t('En partido, el lurker va por la ruta secundaria', lurkWait === n, lurkWait + '/' + n);
  t('En partido, el ancla CT defiende B (hueco 4)', anchorN === n && anchorB === n, anchorB + '/' + anchorN);
  // comportamiento: el ancla no rota nunca (llamada «rotate»); el lurker llega más tarde que sus compañeros
  const dA = (x, y) => Math.hypot(x - CM.MAPS.dust2.pts.A[0], y - CM.MAPS.dust2.pts.A[1]);
  let rot = { true: 0, false: 0 }, ancRot = 0, rounds = 0, lurkLate = 0, lurkN = 0;
  for (let k = 0; k < 25; k++) {
    for (const withAnchor of [true, false]) {
      const R = withAnchor ? roles : roles.map(r => r === 'anchor' ? null : r);
      const M = new CM.Match({ map: CM.MAPS.dust2, teams: [{ id: 'A', name: 'A', tag: 'A', players: roles.map((r, i) => pl(i, r)), tac: { T: [exec], CT: [std], eco: 'normal' } }, { id: 'B', name: 'B', tag: 'B', players: R.map((r, i) => pl(i, r === 'lurker' ? null : r)), tac: { T: [exec], CT: [std], eco: 'normal' } }] });
      M.round = 2; M.resetMoney(10000); const r = M.playRound(true), F = r.frames;
      const C = r.agents.filter(a => a.side === 'CT'), rotIds = r.events.filter(e => e.k === 'call' && e.c === 'rotate').map(e => e.a);
      rot[withAnchor] += rotIds.length; if (withAnchor) { rounds++; if (rotIds.includes(C[4].id)) ancRot++; }
      if (withAnchor) {
        const T = r.agents.filter(a => a.side === 'T'), arrive = T.map(a => { for (let f = 0; f < F.length; f++) { const Q = F[f].a; if (!(Q[a.id * 6 + 4] & 1)) return null; if (dA(Q[a.id * 6], Q[a.id * 6 + 1]) < 8) return f; } return null; });
        const lu = arrive[4], oth = arrive.slice(0, 4).filter(x => x != null);
        if (lu != null && oth.length) { lurkN++; if (lu > Math.min(...oth)) lurkLate++; }
      }
    }
  }
  t('Hay rotaciones CT cuando atacan A', rot.false > 0 && rot.true > 0, 'rotan ' + rot.true + ' con ancla / ' + rot.false + ' sin ancla en ' + rounds + ' rondas');
  t('El ancla no rota nunca', ancRot === 0, ancRot + ' veces');
  t('El lurker llega al site después del primero que entra', lurkN < 3 || lurkLate / lurkN >= 0.8, lurkLate + '/' + lurkN);
  // la táctica propia no se reordena por roles
  const own = JSON.parse(JSON.stringify(exec)); own.custom = true; own.id = 'cX';
  const M2 = new CM.Match({ map: CM.MAPS.dust2, teams: [{ id: 'A', name: 'A', tag: 'A', players: roles.map((r, i) => pl(i, r)), tac: { T: [own], CT: [std], eco: 'normal' } }, { id: 'B', name: 'B', tag: 'B', players: roles.map((r, i) => pl(i)), tac: {} }] });
  M2.round = 2; M2.resetMoney(10000); const r2 = M2.playRound(false);
  t('Táctica propia: cada hueco es el jugador del editor', r2.agents.filter(a => a.side === 'T').every((a, i) => a.pi === i));
}

// ---------------------------------------------------------------- tras plantar (T) y retakes (CT)
{
  function pl(i, lv) { const sk = {}; CM.SKILL_KEYS.forEach(k => sk[k] = lv); return { id: 'q' + i + Math.random(), nick: 'q' + i, sk, favW: 'ak47', specials: [], talents: {}, pp: 0, traits: [] }; }
  const pre = CM.presetPlans(CM.MAPS.dust2), ex = pre.T.find(p => p.id === 'execA'), std = pre.CT.find(p => p.id === 'standard');
  t('Valores por defecto: posiciones del mapa / cada uno a la bomba', CM.postOf(ex) === 'map' && CM.retakeOf(std) === 'rush' && CM.postOf({ custom: true }) === 'own' && CM.postOf({ post: 'xx' }) === 'map');
  function run(post, retake, n) {
    const T = Object.assign(JSON.parse(JSON.stringify(ex)), { post }), C = Object.assign(JSON.parse(JSON.stringify(std)), { retake });
    const out = { planted: 0, near: 0, nearN: 0, calls: 0, early: 0, saves: 0, saveCase: 0 };
    for (let k = 0; k < n; k++) {
      const M = new CM.Match({ map: CM.MAPS.dust2, teams: [{ id: 'A', name: 'A', tag: 'A', players: [0, 1, 2, 3, 4].map(i => pl(i, 72)), tac: { T: [T], CT: [C], eco: 'normal' } }, { id: 'B', name: 'B', tag: 'B', players: [0, 1, 2, 3, 4].map(i => pl(i, 48)), tac: { T: [T], CT: [C], eco: 'normal' } }] });
      M.round = 2; M.resetMoney(10000); const r = M.playRound(true); const F = r.frames, pe = r.events.find(e => e.k === 'plant'); if (!pe) continue;
      out.planted++; const f0 = F.findIndex(f => f.t >= pe.t) >= 0 ? F.findIndex(f => f.t >= pe.t) : Math.round(pe.t * 10), f1 = Math.min(F.length - 1, f0 + 60);
      r.agents.filter(a => a.side === 'T' && a.id !== pe.a).forEach(a => { const Q = F[f1].a; if (Q[a.id * 6 + 4] & 1) { out.nearN++; if (Math.hypot(Q[a.id * 6] - pe.x, Q[a.id * 6 + 1] - pe.y) < 7) out.near++; } });
      const rc = r.events.filter(e => e.k === 'call' && e.c === 'retake'); out.calls += rc.length;
      const tGo = rc.length ? rc[0].t : 999;
      r.agents.filter(a => a.side === 'CT').forEach(a => { const Q0 = F[f0].a; if ((Q0[a.id * 6 + 4] & 1) && Math.hypot(Q0[a.id * 6] - pe.x, Q0[a.id * 6 + 1] - pe.y) < 6) return; /* ya estaba junto a la bomba al plantar */ for (let f = f0; f < F.length; f++) { const Q = F[f].a; if (!(Q[a.id * 6 + 4] & 1)) break; if (Math.hypot(Q[a.id * 6] - pe.x, Q[a.id * 6 + 1] - pe.y) < 2 && (f - f0) / 10 + pe.t < tGo - 0.5) { out.early++; break; } } });
      out.saves += r.events.filter(e => e.k === 'call' && e.c === 'save' && Math.abs(e.t - pe.t) < 0.3).length;
    }
    return out;
  }
  const a = run('map', 'rush', 25), b = run('bomb', 'group', 25);
  t('Tras plantar «Cerca de la bomba»: los T se quedan junto a ella', b.nearN > 5 && b.near / b.nearN > a.near / Math.max(1, a.nearN) + 0.2, Math.round(100 * b.near / Math.max(1, b.nearN)) + ' % cerca frente a ' + Math.round(100 * a.near / Math.max(1, a.nearN)) + ' % con posiciones del mapa (' + b.planted + '/' + a.planted + ' rondas plantadas)');
  t('Retake «Reagrupar»: avisan «¡Entramos!» y nadie llega antes a la bomba', b.calls > 0 && b.early === 0, b.calls + ' avisos · llegan antes: ' + b.early);
  t('Retake «Cada uno a la bomba»: sin reagrupar', a.calls === 0);
  const c = run('map', 'save', 30);
  t('Retake «Salvar si van perdiendo»: salvan al plantar en clara inferioridad', c.saves > 0, c.saves + ' salvadas en ' + c.planted + ' plantes');
}

// ---------------------------------------------------------------- repetición de rondas
{
  const S = fresh(); S.money = 1e6;
  const opp = Object.keys(S.teams).find(id => id !== S.userId), M = CM.createMatch(S, S.userId, opp);
  const real = []; while (!M.over) { if (M.round === 8) { M.coach[0] = 'aggr'; M.teams[0].tac.eco = 'force'; } const r = M.playRound(M.round % 5 === 0); real.push({ w: r.winSide, why: r.reason, dur: r.dur.toFixed(1), k: r.events.filter(e => e.k === 'kill').map(e => e.a + '>' + e.b).join(',') }); }
  let same = 0, frames = true;
  for (let n = 1; n <= real.length; n++) {
    const R = CM.replayMatch(JSON.parse(JSON.stringify(M.rep)), n), x = R.playRound(true);
    if (x.r === n && x.winSide === real[n - 1].w && x.reason === real[n - 1].why && x.dur.toFixed(1) === real[n - 1].dur && x.events.filter(e => e.k === 'kill').map(e => e.a + '>' + e.b).join(',') === real[n - 1].k) same++;
    if (!x.frames || !x.frames.length) frames = false;
  }
  t('Repetición: todas las rondas salen idénticas a las originales', same === real.length, same + '/' + real.length + ' rondas (con cambio de coach y economía a mitad)');
  t('Repetición: con fotogramas para el visor', frames);
  const kb = JSON.stringify(M.rep).length / 1024; t('Repetición: tamaño razonable', kb < 400, kb.toFixed(0) + ' KB por partido');
  t('Repetición: ronda inexistente → null', CM.replayMatch(M.rep, 99) === null && CM.replayMatch(null, 1) === null);
  // usar Math.random fuera de la ronda no la altera
  const R1 = CM.replayMatch(M.rep, 3).playRound(false); Math.random(); CM.rnd(); const R2 = CM.replayMatch(M.rep, 3).playRound(false);
  t('Repetición: no depende de lo que pase fuera de la ronda', R1.dur === R2.dur && R1.winSide === R2.winSide);
}

// ---------------------------------------------------------------- varias granadas desde el mismo punto
{
  const S = fresh(); S.tac.dust2 = CM.defaultTac();
  const pl = JSON.parse(JSON.stringify(S.tac.dust2.T.find(p => p.id === 'execA'))); pl.id = 'todas'; pl.custom = true; pl.name = 'Todas';
  const w = pl.players[0].wps.find(q => q.nade); w.more = [{ k: 'molo', p: [52, 10] }, { k: 'flash', p: [53, 12] }, { k: 'he', p: [54, 11] }];
  t('Varias granadas: CM.wpNades las lista en orden', CM.wpNades(w).map(n => n.k).join() === 'smoke,molo,flash,he');
  S.tac.dust2.T = [pl]; const opp = Object.keys(S.teams).find(id => id !== S.userId);
  let best = [];
  for (let k = 0; k < 8 && best.length < 4; k++) {
    const M = CM.createMatch(S, S.userId, opp); M.round = M.sideOf(0, 2) === 'T' ? 1 : M.mr + 1; M.resetMoney(16000);
    const res = M.playRound(true), me = res.agents.find(a => a.ti === 0 && a.pi === 0);
    const th = res.events.filter(e => e.k === 'throw' && e.a === me.id).slice(0, 4); // las 4 del punto (después puede improvisar con una recogida del suelo)
    if (th.length > best.length) best = th;
  }
  t('Varias granadas: un jugador tira humo, molotov, flash y HE desde el mismo punto', best.map(e => e.n).join() === 'smoke,molo,flash,he', best.map(e => e.n + '@' + e.t).join(' '));
  t('Varias granadas: las tira seguidas, no a la vez', best.length === 4 && best.every((e, i) => !i || e.t > best[i - 1].t));
}

console.log('\nsemilla ' + SEED + ' · ' + ok + '/' + (ok + bad) + (bad ? ' — HAY FALLOS' : ''));
process.exit(bad ? 1 : 0);
