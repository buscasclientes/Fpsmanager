// Mapas de 5 contra 5: se juegan enteros, rotan en liga/torneo/PCW, tácticas por mapa y retos en cada mapa.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array, Float32Array, Error }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club', 'share'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM, SH = CM.share;
let ok = 0, bad = 0;
function t(name, cond, extra) { if (cond) ok++; else bad++; console.log((cond ? 'OK  ' : 'MAL ') + name + (extra != null ? ' — ' + extra : '')); }

t('Hay tres mapas de 5 contra 5', CM.MAP_POOL.length === 3 && CM.MAP_POOL.every(k => CM.MAPS[k] && !CM.MAPS[k].small && !CM.MAPS[k].mode));
CM.MAP_POOL.forEach(id => {
  const def = CM.MAPS[id], m = CM.compileMap(def), P = def.pts;
  const mid = r => [r[0] + (r[2] >> 1), r[1] + (r[3] >> 1)], sT = mid(def.spawnT);
  const lost = Object.keys(P).filter(k => !CM.isFloor(m, P[k][0], P[k][1]) || CM.pathDist(m, sT[0], sT[1], P[k][0], P[k][1]) >= 1e8);
  t(def.name + ': todos los puntos en el suelo y alcanzables', !lost.length, lost.join(','));
  t(def.name + ': sin nombres de zonas (solo bases y A/B)', (def.labels || []).every(l => /^(Base T|Base CT|A|B)$/.test(l[0])));
  const pr = CM.presetPlans(def);
  t(def.name + ': tácticas de serie (7 T, 4 CT)', pr.T.length === 7 && pr.CT.length === 4);
  function pl(i) { const sk = {}; CM.SKILL_KEYS.forEach(k => sk[k] = 60); return { id: id + i, nick: 'n' + i, sk, favW: i ? 'ak47' : 'awp', specials: [], talents: {}, pp: 0 }; }
  const team = n => ({ id: n, name: n, tag: n, players: [0, 1, 2, 3, 4].map(pl), tac: {} });
  let rounds = 0, tw = 0, plant = 0;
  for (let k = 0; k < 4; k++) { const M = new CM.Match({ map: def, teams: [team('A'), team('B')] }); while (!M.over) { const r = M.playRound(false); rounds++; if (r.winSide === 'T') tw++; if (r.planted) plant++; } }
  // comprobación de que se juega con normalidad; el equilibrio fino se mide con `node tools/stats.js 40 <mapa>` (~50 %)
  t(def.name + ': 4 partidos completos, T gana entre 20 y 80 % y planta en más del 30 %', tw / rounds > 0.2 && tw / rounds < 0.8 && plant / rounds > 0.3, Math.round(tw / rounds * 100) + ' % · plantan ' + Math.round(plant / rounds * 100) + ' %');
});

// rotación
const S = CM.newGame('Test', 'TST');
const lg = {}; S.league.fixtures.forEach((f, md) => { lg[CM.mapFor(S, 'league', md)] = 1; });
t('La liga pasa por los tres mapas', Object.keys(lg).length === 3, Object.keys(lg).join(','));
t('El mapa de liga de una jornada es siempre el mismo', CM.mapFor(S, 'league', 4) === CM.mapFor(S, 'league', 4));
const days = {}; for (let d = 1; d <= 6; d++) { S.day = d; days[CM.mapFor(S, 'scrim')] = 1; } S.day = 1;
t('El PCW cambia de mapa según el día', Object.keys(days).length === 3);

// tácticas por mapa
const tb = CM.userTac(S, 'borgo'), td = CM.userTac(S, 'deposito');
t('Tácticas propias por mapa', S.tac.borgo === tb && S.tac.deposito === td && tb !== td && tb.T[1].players[0].wps[0].p.join() !== CM.userTac(S, 'dust2').T[1].players[0].wps[0].p.join());
const opp = Object.keys(S.teams).find(k => k !== S.userId), M = CM.createMatch(S, S.userId, opp, 'borgo');
t('El partido usa el mapa y las tácticas de ese mapa', M.def.id === 'borgo' && JSON.stringify(M.teams.find(x => x.user).tac.T) === JSON.stringify(S.tac.borgo.T));
M.simulateRest(); t('Partido de liga en Borgo termina', M.over && Math.max(M.score[0], M.score[1]) >= 16, M.score.join('-'));
const D = CM.sanitizeSave(JSON.parse(JSON.stringify(S)));
t('Guardar y cargar conserva las tácticas de cada mapa', D.tac.borgo && D.tac.deposito && D.tac.borgo.T.length === S.tac.borgo.T.length);

// retos en los mapas nuevos: el mismo enlace da el mismo partido
['borgo', 'deposito'].forEach(mp => {
  const r = SH.newChallenge(S, mp), d = { k: 'x', v: SH.V, id: r.id, s: r.s, m: r.m, t: 1, o: r.o, a: r.a, b: SH.cleanCard(SH.card(S, mp)) };
  const a = SH.play(d), b = SH.play(JSON.parse(JSON.stringify(d)));
  t('Reto en ' + CM.MAPS[mp].name + ': mapa correcto y mismo resultado al repetirlo', r.m === mp && a.M.def.id === mp && a.sc.join() === b.sc.join() && !a.plain, a.sc.join('-'));
});

console.log('\n' + ok + ' bien, ' + bad + ' mal');
process.exit(bad ? 1 : 0);
