// Pruebas del club: salas, intensidad, energía, forma, sobrecargas, estrellas, personal y ligas internas.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM;
let ok = 0, bad = 0;
function t(name, cond, extra) { if (cond) { ok++; console.log('OK  ' + name + (extra ? ' — ' + extra : '')); } else { bad++; console.log('MAL ' + name + (extra ? ' — ' + extra : '')); } }
function fresh() { const S = CM.newGame('Test', 'TST', '#f0a830'); S.money = 1e6; return S; }
function mine(S) { return CM.teamPlayers(S, S.userId).filter(p => !p.academy); }
function flat(p, v) { CM.SKILL_KEYS.forEach(k => { p.sk[k] = v; p.lim[k] = 99; p.prog[k] = 0; }); }

// 1. estado inicial
{
  const S = fresh();
  t('Partida nueva: sala de puntería y táctica construidas', CM.roomLvl(S, 'aimlab') === 1 && CM.roomLvl(S, 'tactic') === 1 && CM.roomLvl(S, 'reflex') === 0);
  t('Partida nueva: todos los jugadores con energía 100 y forma 50', mine(S).every(p => p.en === 100 && p.fm === 50));
  const inRooms = mine(S).filter(p => p.act === 'train' && p.room).length;
  t('Partida nueva: jugadores repartidos en salas sin pasar el aforo', CM.roomUsers(S, 'aimlab').length <= CM.roomCap(S, 'aimlab') && CM.roomUsers(S, 'tactic').length <= CM.roomCap(S, 'tactic'), inRooms + ' entrenando');
}
// 2. cada sala solo sube sus skills
{
  const S = fresh(), P = mine(S); P.forEach(p => { p.act = 'rest'; p.room = null; });
  const p = P[0]; flat(p, 40); p.age = 20; CM.assignRoom(S, p.id, 'aimlab', 'aim');
  const before = JSON.stringify(p.sk);
  for (let d = 0; d < 6; d++) { CM.clubTrainDay(S, p); CM.clubRecoverDay(S); }
  const up = CM.SKILL_KEYS.filter(k => p.sk[k] > 40);
  t('Sala de puntería solo sube Puntería/Control', up.length > 0 && up.every(k => k === 'aim' || k === 'hand'), 'suben: ' + up.join(',') + ' (antes ' + before.length + ' chars)');
  const e = CM.assignRoom(S, P[1].id, 'reflex');
  t('No se puede entrenar en una sala sin construir', !!e, e);
  CM.upgradeTRoom(S, 'reflex');
  t('Construir la sala de reflejos la activa', CM.roomLvl(S, 'reflex') === 1 && !CM.assignRoom(S, P[1].id, 'reflex'));
}
// 3. aforo
{
  const S = fresh(), P = mine(S); P.forEach(p => { p.act = 'rest'; p.room = null; });
  const cap = CM.roomCap(S, 'aimlab'); let err = null;
  for (let i = 0; i < P.length; i++) { err = CM.assignRoom(S, P[i].id, 'aimlab'); if (err) break; }
  t('Aforo: no entran más jugadores que plazas', CM.roomUsers(S, 'aimlab').length === cap && !!err, cap + ' plazas · ' + err);
}
// 4. intensidad: más progreso y más cansancio
{
  function run(int, days) {
    // misma semilla en las tres: mismo jugador y mismo azar, solo cambia la intensidad (antes fallaba ~1 de 30 por azar)
    const rnd0 = CM.rnd; CM.rnd = CM.seeded(4242);
    try { return run0(int, days); } finally { CM.rnd = rnd0; }
  }
  function run0(int, days) {
    const S = fresh(), P = mine(S); P.forEach(p => { p.act = 'rest'; p.room = null; });
    const p = P[0]; flat(p, 40); p.age = 20; p.int = int; CM.assignRoom(S, p.id, 'aimlab', 'aim');
    let minEn = 100; for (let d = 0; d < days; d++) { CM.clubTrainDay(S, p); minEn = Math.min(minEn, p.en); CM.clubRecoverDay(S); }
    return { gain: p.sk.aim + p.sk.hand - 80, en: p.en, minEn };
  }
  const L = run('light', 7), N = run('normal', 7), H = run('hard', 7);
  t('Intensa progresa más que normal y normal más que suave (1 semana)', H.gain > N.gain && N.gain > L.gain, 'suave ' + L.gain.toFixed(1) + ' · normal ' + N.gain.toFixed(1) + ' · intensa ' + H.gain.toFixed(1));
  t('Intensa cansa más que normal', H.en < N.en, 'energía final: normal ' + N.en.toFixed(0) + ' · intensa ' + H.en.toFixed(0));
  const H4 = run('hard', 28), N4 = run('normal', 28);
  t('A largo plazo, intensa sin descanso pierde eficacia (energía baja)', H4.minEn < 40, 'energía mínima ' + H4.minEn.toFixed(0) + ' · progreso 4 semanas intensa ' + H4.gain.toFixed(1) + ' vs normal ' + N4.gain.toFixed(1));
}
// 5. descanso recupera; sobrecarga solo entrenando fuerte agotado
{
  const S = fresh(), p = mine(S)[0]; p.en = 20; p.act = 'rest';
  CM.clubRecoverDay(S);
  t('Descansar recupera mucha energía', p.en >= 50, '20 → ' + p.en);
  let inj = 0, injLow = 0;
  for (let i = 0; i < 400; i++) {
    const S2 = fresh(), q = mine(S2)[0]; q.int = 'hard'; CM.assignRoom(S2, q.id, 'aimlab'); q.en = 80; CM.clubTrainDay(S2, q); if (q.inj) inj++;
    const S3 = fresh(), r = mine(S3)[0]; r.int = 'hard'; CM.assignRoom(S3, r.id, 'aimlab'); r.en = 12; CM.clubTrainDay(S3, r); if (r.inj) injLow++;
  }
  t('Sin sobrecargas con energía alta', inj === 0, inj + '/400');
  t('Con energía muy baja y entrenamiento intenso hay sobrecargas', injLow > 20 && injLow < 200, injLow + '/400');
  const S4 = fresh(), q4 = mine(S4)[0]; q4.inj = 2; q4.act = 'rest'; const sk0 = JSON.stringify(q4.sk);
  CM.clubTrainDay(S4, q4); CM.clubTrainDay(S4, q4);
  t('Un jugador sobrecargado no entrena hasta recuperarse', JSON.stringify(q4.sk) === sk0 && q4.inj === 0);
}
// 6. energía y forma afectan al partido
{
  const p = { sk: {}, lim: {}, specials: [], pp: 0 }; CM.SKILL_KEYS.forEach(k => { p.sk[k] = 60; });
  const base = CM.effSkills(p, {}).aim;
  p.en = 10; const tired = CM.effSkills(p, {}).aim; p.en = 100;
  p.fm = 90; const hot = CM.effSkills(p, {}).aim; p.fm = 10; const cold = CM.effSkills(p, {}).aim;
  t('Energía baja resta rendimiento', tired < base, base.toFixed(1) + ' → ' + tired.toFixed(1));
  t('Buena forma suma y mala forma resta', hot > base && cold < base, cold.toFixed(1) + ' / ' + base.toFixed(1) + ' / ' + hot.toFixed(1));
  // efecto real en partidas: equipo cansado y en baja forma contra equipo fresco
  function pl(i, en, fm) { const sk = {}; CM.SKILL_KEYS.forEach(k => sk[k] = 60); return { id: 'x' + i + Math.random(), nick: 'n' + i, sk, favW: 'ak47', specials: [], talents: {}, pp: 0, en, fm }; }
  let w = 0, R = 0, rw = 0;
  for (let i = 0; i < 30; i++) {
    const M = new CM.Match({ map: CM.MAPS.dust2, teams: [{ id: 'A', name: 'A', tag: 'A', players: [0, 1, 2, 3, 4].map(j => pl(j, 100, 75)), tac: {} }, { id: 'B', name: 'B', tag: 'B', players: [0, 1, 2, 3, 4].map(j => pl(j, 15, 25)), tac: {} }] });
    while (!M.over) { const r = M.playRound(false); R++; if (r.winTeam === 0) rw++; } if (M.winner === 0) w++;
  }
  t('Equipo fresco y en forma gana más a uno agotado (mismas skills)', rw / R > 0.55, 'rondas ' + (rw / R * 100).toFixed(0) + '% · partidos ' + w + '/30');
}
// 7. estrellas
{
  const p = { sk: {}, lim: {} };
  const st = v => { CM.SKILL_KEYS.forEach(k => { p.sk[k] = v; p.lim[k] = v; }); return CM.stars(p); };
  t('Estrellas: media 25 = ½, media 60 ≈ 3, media 95 = 5', st(25) === 0.5 && st(60) >= 2.5 && st(60) <= 3 && st(95) === 5, '25→' + st(25) + ' 45→' + st(45) + ' 60→' + st(60) + ' 75→' + st(75) + ' 95→' + st(95));
  let mono = true, prev = 0; for (let v = 20; v <= 100; v += 2) { const s = st(v); if (s < prev) mono = false; prev = s; }
  t('Estrellas nunca bajan al subir la media', mono);
  t('HTML de estrellas con 5 iconos', (CM.starsHtml(3.5).match(/<i /g) || []).length === 5);
}
// 8. personal: fichar y despedir cuesta dinero (sin bucles de dinero gratis)
{
  const S = fresh(); S.money = 100000;
  const c = S.staffCand.coach[0], m0 = S.money;
  t('Contratar entrenador cobra su cuota', !CM.hireStaff(S, 'coach', c.id) && S.money === m0 - c.fee && S.staff.coach === c.lvl && S.staffP.coach.name === c.name, c.name + ' nivel ' + c.lvl + ' por ' + c.fee);
  t('El candidato contratado desaparece de la lista', !S.staffCand.coach.some(x => x.id === c.id));
  t('No se puede contratar dos veces al mismo', !!CM.hireStaff(S, 'coach', c.id));
  const m1 = S.money, sev = CM.severance(S, 'coach');
  t('Despedir cobra indemnización', !CM.fireStaff(S, 'coach') && S.money === m1 - sev && S.staff.coach === 0 && sev > 0, CM.money(sev));
  const S2 = fresh(); S2.money = 10;
  t('Sin dinero no se puede contratar', !!CM.hireStaff(S2, 'coach', S2.staffCand.coach[0].id));
  t('El personal tiene cara generada', !!S.staffCand.analyst[0].face && typeof CM.genFace === 'function');
}
// 9. liga interna
{
  const S = fresh(); mine(S).forEach(p => { p.en = 100; });
  const r1 = CM.playInternal(S, 1);
  t('Liga interna 1vs1 se juega y da clasificación', !r1.err && r1.teams.length >= 2 && r1.games.length >= 1, r1.err || (r1.teams.length + ' jugadores, ' + r1.games.length + ' duelos'));
  const r2 = CM.playInternal(S, 2);
  t('Solo una liga interna al día', !!r2.err, r2.err);
  t('La liga interna gasta energía', mine(S).every(p => p.en <= 94));
  S.day++; const r3 = CM.playInternal(S, 3);
  t('Al día siguiente se puede jugar 3vs3', !r3.err && r3.teams.every(x => x.length === 3), r3.err || r3.teams.length + ' equipos');
  // el mejor jugador debería ganar más 1vs1
  let topWins = 0;
  for (let i = 0; i < 60; i++) {
    const S5 = fresh(), P = mine(S5); P.forEach((p, j) => { flat(p, j === 0 ? 85 : 55); p.en = 100; });
    const r = CM.playInternal(S5, 1); if (r.teams[r.order[0]][0] === P[0].id) topWins++;
  }
  t('En 1vs1 el más hábil gana la mayoría de ligas', topWins > 35, topWins + '/60');
}
// 10. guardado manipulado
{
  const S = fresh(); const P = mine(S);
  P[0].en = 9999; P[0].fm = -50; P[0].room = '__proto__'; P[0].int = 'turbo'; S.club.rooms.aimlab = 99; S.staff.coach = 50; S.staffCand.coach[0].fee = 1;
  const d = CM.sanitizeSave(JSON.parse(JSON.stringify(S)));
  const q = d.players[P[0].id];
  t('Guardado: energía y forma acotadas', q.en === 100 && q.fm === 0);
  t('Guardado: sala e intensidad inválidas se limpian', q.room !== '__proto__' && q.int === 'normal');
  t('Guardado: nivel de sala y staff acotados', d.club.rooms.aimlab === CM.ROOM_MAX && d.staff.coach === 5);
  t('Guardado: cuota de candidato no se puede abaratar', d.staffCand.coach[0].fee >= CM.STAFF.coach.wage[d.staffCand.coach[0].lvl] * 2 * 0.8 - 1, 'cuota ' + d.staffCand.coach[0].fee);
}
// 11. temporada completa: el club no se arruina con gestión pasiva y los jóvenes progresan
{
  const S = CM.newGame('Liga', 'LIG', '#47d18c'), P = mine(S), young = P.filter(p => p.age <= 21), ts0 = young.map(p => CM.totalSkill(p));
  let guard = 0;
  while (S.season === 1 && guard++ < 60) {
    if (CM.matchPending(S)) { const f = CM.userFixture(S), M = CM.createMatch(S, f.h, f.a); M.simulateRest(); CM.applyMatch(S, M, 'league'); CM.recordLeagueMatch(S, f, M); }
    // gestión mínima: descansar a quien está muy cansado
    mine(S).forEach(p => { if (p.en < 30 && p.act === 'train') { p._r = p.room; p.act = 'rest'; } else if (p.en > 80 && p.act === 'rest' && p._r && !p.inj) { CM.assignRoom(S, p.id, p._r); } });
    CM.advanceDay(S);
  }
  const ts1 = young.map(p => CM.totalSkill(p));
  t('Temporada completa sin errores', S.season === 2);
  t('Los jóvenes progresan en una temporada', ts1.every((v, i) => v > ts0[i]), ts0.join(',') + ' → ' + ts1.join(','));
  t('Energías dentro de rango tras la temporada', mine(S).every(p => p.en >= 0 && p.en <= 100 && p.fm >= 0 && p.fm <= 100));
}
// prestigio: el personal bueno y los mejores prospectos van a clubes con división y fama
{
  const S = fresh(), seen = lvl => { const o = {}; for (let i = 0; i < 150; i++) { CM.refreshStaffCandidates(S); S.staffCand.coach.forEach(c => o[c.lvl] = 1); } return o; };
  S.staff.coach = 3; S.league.div = 7; S.mp = 0;
  t('Club sin prestigio: no le ofrecen personal por encima de nivel 2', CM.clubPrestige(S) === 0 && CM.staffMaxLvl(S) === 2 && !seen()[4] && !seen()[5]);
  S.league.div = 1; S.mp = 700;
  t('Club de Master famoso: le ofrecen personal de nivel 5', CM.clubPrestige(S) === 12 && CM.staffMaxLvl(S) === 5 && seen()[5]);
  const limOf = (div, mp) => { S.league.div = div; S.mp = mp; let a = 0, n = 0; for (let i = 0; i < 200; i++) { S.tryouts = []; CM.refreshTryouts(S); S.tryouts.forEach(x => { const p = S.players[x.pid]; a += CM.SKILL_KEYS.reduce((s, k) => s + p.lim[k], 0) / 8; n++; delete S.players[x.pid]; }); } return a / n; };
  const lo = limOf(7, 0), hi = limOf(1, 700);
  t('Los prospectos de un club con prestigio tienen más límite', hi > lo + 15, lo.toFixed(1) + ' → ' + hi.toFixed(1));
}
// plazos al cambiar de temporada: el mercado no se congela con subastas que acababan después del día 28
{
  const S = fresh(); S.day = CM.SEASON_DAYS;
  S.trans.forEach(a => a.end = CM.SEASON_DAYS + 3); S.tryouts.forEach(x => x.until = CM.SEASON_DAYS + 5);
  CM.shiftDeadlines(S, () => true);
  t('Al cambiar de temporada los plazos se reajustan', S.trans.every(a => a.end === 3) && S.tryouts.every(x => x.until === 5));
  const d = JSON.parse(JSON.stringify(S)); d.day = 10; d.trans.forEach(a => a.end = 31);
  t('Partida guardada con el mercado congelado se arregla al cargar', CM.sanitizeSave(d).trans.every(a => a.end === 3));
}
// torneos semanales: inscripción previa, cuadro de 8, premios para los 3 primeros y los invitados se van
{
  const S = fresh(); S.day = 1;
  t('Torneos: miércoles, sábado y domingo', CM.cupOn(3) === 'wed' && CM.cupOn(6) === 'sat' && CM.cupOn(7) === 'sun' && !CM.cupOn(1) && CM.cupOn(10) === 'wed');
  t('Torneos: no se puede inscribir el mismo día ni un día sin torneo', CM.cupRegister(S, 1) && CM.cupRegister(S, 4) && !CM.cupRegister(S, 3));
  const teams0 = Object.keys(S.teams).length, players0 = Object.keys(S.players).length;
  S.day = 6; S.cupReg[CM.cupId(S, 6)] = true; CM._startCup(S);
  t('Torneo del sábado: 8 equipos con 4 invitados en Hierro', S.cup && S.cup.rounds[0].length === 4 && S.cup.guests.length === 4 && Object.keys(S.teams).length === teams0 + 4);
  const m0 = (S.wkFin.inc || {})['Torneos'] || 0; let guard = 0;
  while (CM.cupMatch(S) && guard++ < 5) { const cm = CM.cupMatch(S), M = CM.createMatch(S, cm.h, cm.a); M.simulateRest(); CM.recordCupMatch(S, M); CM.applyMatch(S, M, 'cup'); }
  const c = S.cup, pz = c.prizes;
  t('Torneo terminado con final y tercer puesto', c.done && c.rounds.length === 3 && c.rounds[2].length === 2 && c.rounds[2][1].t === 1);
  t('Premio según el puesto', ((S.wkFin.inc || {})['Torneos'] || 0) - m0 === (c.place ? pz[c.place - 1] : 0), 'puesto ' + c.place);
  t('Los invitados se van al acabar', Object.keys(S.teams).length === teams0 && c.guests.length === 0 && Object.keys(S.players).length === players0);
  const d = CM.sanitizeSave(JSON.parse(JSON.stringify(S)));
  t('El torneo se conserva al guardar', d.cup && d.cup.done && d.cup.rounds.length === 3 && d.cup.names[S.userId]);
  const bad = JSON.parse(JSON.stringify(S)); bad.cup.rounds = 'x'; bad.cupReg = { '<img>': true, s1d10: true };
  const d2 = CM.sanitizeSave(bad);
  t('Guardado trucado: torneo descartado e inscripciones filtradas', d2.cup === null && Object.keys(d2.cupReg).join() === 's1d10');
}
// los equipos de la IA se anotan solos a los PCW y a los torneos, y juegan PCW entre ellos
{
  const S = fresh(); S.day = 2;
  const b1 = CM.pcwBoard(S), b2 = CM.pcwBoard(S);
  t('PCW: hay equipos de la IA anotados y la lista no cambia al recargar', b1.length > 0 && JSON.stringify(b1) === JSON.stringify(b2) && b1.every(x => x.t !== S.userId && /^\d\d:00$/.test(x.h)));
  let days = 0; for (let d = 1; d <= 28; d++) if (JSON.stringify(CM.pcwBoard(S, d)) !== JSON.stringify(b1)) days++;
  t('PCW: cada día se anotan otros equipos', days >= 20, days + ' días distintos');
  const ent = CM.cupEntrants(S, 6);
  t('Torneos: los equipos de la IA se inscriben solos en Hierro (3 + 4 invitados el sábado, 5 + 2 el miércoles)', ent.length === 3 && CM.cupEntrants(S, 3).length === 5 && !CM.cupEntrants(S, 4).length && ent.indexOf(S.userId) < 0);
  S.day = 6; S.cupReg[CM.cupId(S, 6)] = true; CM._startCup(S);
  const ids = S.cup.rounds[0].flatMap(m => [m.a, m.b]);
  t('El torneo se juega con los inscritos que se veían antes', ent.every(x => ids.indexOf(x) >= 0));
  S.cup = null; S.day = 2; while (CM.pcwBoard(S).length < 3 && S.day < 28) S.day++;
  const opp = CM.pcwBoard(S)[0].t, M = CM.createMatch(S, S.userId, opp); M.simulateRest(); S.scrimDay = S.season * 100 + S.day; CM.applyMatch(S, M, 'scrim');
  const xp0 = {}; Object.keys(S.players).forEach(k => { xp0[k] = S.players[k].xp + S.players[k].lvl * 1e4; });
  CM._aiPcws(S);
  const R = S.pcwRes, played = R.list.flatMap(m => [m.a, m.b]);
  t('PCW entre equipos de la IA: sin tu rival de hoy y con resultado', R.d === S.day && R.list.length >= 1 && played.indexOf(opp) < 0 && played.indexOf(S.userId) < 0 && R.list.every(m => Math.max(m.sa, m.sb) >= 13));
  t('Los equipos de la IA ganan experiencia en sus PCW', CM.lineupPlayers(S, R.list[0].a).every(p => p.xp + p.lvl * 1e4 > xp0[p.id]));
  const d = CM.sanitizeSave(JSON.parse(JSON.stringify(S)));
  t('El resultado de los PCW y tu rival se conservan al guardar', d.pcwRes.list.length === R.list.length && d.scrimOpp === opp);
}
// mercado: renovación cada 12 h reales; se quedan las subastas con pujas y las tuyas
{
  const S = fresh(), H = 3600 * 1000, t0 = 1e12;
  t('Mercado: la primera vez solo empieza la cuenta', CM.marketTick(S, t0) === 0 && S.mkt === t0);
  t('Mercado: antes de 12 h no cambia nada', CM.marketTick(S, t0 + 11 * H) === 0);
  const kept = S.trans[0]; kept.bid = kept.start; kept.bidder = 'user';
  const old = S.trans.slice(1).map(a => a.pid), n0 = Object.keys(S.players).length;
  const got = CM.marketTick(S, t0 + 12 * H + 1);
  t('Mercado: a las 12 h se cambian las subastas sin pujas', got === old.length && S.trans.length === 14 && old.every(pid => !S.players[pid]) && S.trans.indexOf(kept) >= 0, got + ' nuevos');
  t('Mercado: los jugadores viejos se borran (sin basura en el guardado)', Object.keys(S.players).length === n0);
  t('Mercado: si el reloj va hacia atrás, solo se reinicia la cuenta', CM.marketTick(S, t0) === 0 && S.mkt === t0);
  t('Mercado: una espera de varios días da una sola renovación', CM.marketTick(S, t0 + 100 * H) > 0 && CM.marketTick(S, t0 + 100 * H + 1) === 0);
  t('Copa del miércoles: campeón 1,5 victorias de liga', CM.cupPrizes(S, 'wed')[0] === Math.round(CM.DIVS[S.league.div].win * 1.5 / 50) * 50);
}
// subastas: se ve quién pujó las 3 últimas veces (clubes de tu división, no «IA»)
{
  const S = fresh(), a = S.trans.find(x => x.seller !== 'user');
  a.aiMax = 1e7; CM.MKT.aiNow = 1; let n = 0;
  for (let i = 0; i < 4; i++) if (CM.placeBid(S, a.id) === 'ai') n++;
  CM.MKT.aiNow = 0.3;
  const clubs = a.hist.filter(x => x.by !== 'user');
  t('Subastas: cada puja lleva su hora, en orden, y se sabe cuándo termina', a.hist.every((x, i) => x.h >= 0 && x.h < 24 && (!i || x.h >= a.hist[i - 1].h)) && a.nb === 8 && /al cerrar el día/.test(CM.aucEnds(S, a)) && /^hoy \d\d:\d\d$/.test(CM.aucWhen(S, a.hist[0])), CM.aucEnds(S, a) + ' · ' + a.hist.map(x => CM.aucWhen(S, x)).join(', '));
  t('Subastas: el historial guarda las 3 últimas pujas', a.hist.length === 3 && a.hist[2].v === a.bid && a.hist[1].v < a.hist[2].v, a.hist.map(x => (x.by === 'user' ? 'Tú' : x.n) + ' ' + x.v).join(' > '));
  t('Subastas: pujan clubes de tu división con nombre', n === 4 && clubs.length && clubs.every(x => S.league.teams.indexOf(x.by) >= 0 && x.n === S.teams[x.by].name) && CM.aucLeader(S, a) === S.teams[a.by].name);
  const ids = new Set(); S.trans.forEach(b => CM.aucClubs(S, b).forEach(id => ids.add(id)));
  t('Subastas: cada subasta tiene hasta 3 clubes interesados y cambian entre subastas', CM.aucClubs(S, a).length === 3 && ids.size > 3, ids.size + ' clubes distintos');
  const d = JSON.parse(JSON.stringify(S)); d.trans[0].hist = [{ by: '<b>', n: 'x'.repeat(99), v: 'z' }, 5, null, { by: 'user', v: 100 }];
  const c = CM.sanitizeSave(d).trans[0].hist;
  t('Subastas: el historial se limpia al cargar', c.length === 2 && c[0].n.length === 40 && c[0].v === 0 && c[1].by === 'user');
}
// trayectoria: temporadas anteriores, títulos y debut
{
  const S = fresh(), ps = Object.values(S.players), acad = ps.filter(p => p.academy);
  t('Trayectoria: los jugadores traen temporadas anteriores con equipo, puesto y partidos', ps.filter(p => p.hist.length).length > ps.length / 2 && ps.every(p => p.hist.every(e => e.s < S.season && e.t && e.dv >= 1 && e.dv <= 7 && e.pos >= 1 && e.w + e.l === 14)));
  t('Trayectoria: la carrera suma las temporadas anteriores', ps.every(p => p.car.m === p.hist.reduce((x, e) => x + e.m, 0) && p.car.titles === p.hist.reduce((x, e) => x + e.ti.length, 0)));
  t('Trayectoria: hay jóvenes sin debutar y los canteranos no han debutado', ps.some(p => !CM.debuted(p) && !p.academy) && acad.every(p => !CM.debuted(p)), ps.filter(p => !CM.debuted(p)).length + ' sin debutar');
  t('Trayectoria: los campeones llevan su título', ps.every(p => p.hist.every(e => (e.pos === 1) === e.ti.some(x => /^Campeón de /.test(x)))));
  const r0 = CM.rnd; let calls = 0; CM.rnd = () => { calls++; return r0(); }; const h2 = CM._genBackground(S, ps.find(p => p.hist.length), null, true); CM.rnd = r0;
  t('Trayectoria: no consume el azar del juego (las simulaciones no cambian)', calls === 0 && h2.length > 0);
  const tab = S.league.table; S.league.teams.forEach((id, i) => { tab[id].w = 14 - i; tab[id].l = i; tab[id].pts = (14 - i) * 3; });
  const u = mine(S); u[0].ss.m = 9; u[0].ss.k = 120; u[0].ss.d = 100; const champ = CM.sortedTable(S)[0], cp = CM.lineupPlayers(S, champ)[0];
  CM.endSeason(S);
  const last = u[0].hist[u[0].hist.length - 1];
  t('Trayectoria: al cerrar la temporada se apunta el equipo, el puesto y el balance', last.s === 1 && last.me === 1 && last.m === 9 && last.k === 120 && last.pos >= 1 && last.w + last.l === 14, JSON.stringify(last));
  t('Trayectoria: el campeón de liga gana el título', champ !== S.userId ? !S.players[cp.id] || S.players[cp.id].hist.slice(-1)[0].ti[0] === 'Campeón de Hierro' : true);
  const d = JSON.parse(JSON.stringify(S)); Object.values(d.players).forEach(p => delete p.hist); const k0 = Object.keys(d.players)[0]; d.players[k0].hist = [{ s: 'x', t: '<b>', ti: [1] }, null];
  const r = CM.sanitizeSave(d);
  t('Trayectoria: partidas antiguas reciben pasado y se limpia lo raro', Object.values(r.players).every(p => Array.isArray(p.hist)) && r.players[k0].hist.length === 1 && r.players[k0].hist[0].s === 0);
}
// auditoría: prospectos caducados, jugadores sueltos e instalaciones trucadas
{
  const S = fresh(); const n0 = Object.keys(S.players).length;
  for (let w = 0; w < 6; w++) { S.day += 7; CM.refreshTryouts(S); }
  t('Los prospectos que caducan se borran (sin jugadores sueltos)', Object.keys(S.players).length <= n0 + S.tryouts.length, Object.keys(S.players).length + ' jugadores');
  const junk = CM.genPlayer(S, 30, 20); const d = JSON.parse(JSON.stringify(S)); d.rooms = { hardware: 999, chairs: 3, foo: 1 };
  const D = CM.sanitizeSave(d);
  t('Guardado: se limpian los jugadores sueltos', !D.players[junk.id]);
  t('Guardado: instalaciones solo conocidas y en su rango', JSON.stringify(D.rooms) === JSON.stringify({ hardware: 3, screen: 1, academy: 1, interview: 1 }), JSON.stringify(D.rooms));
}
// progresión: oficiales pesan más que la liga interna, comienzo más rápido, declive suave hasta 31
{
  const S = fresh(), p = CM.teamPlayers(S, S.userId).find(q => !q.academy);
  const sum = q => CM.SKILL_KEYS.reduce((a, k) => a + q.sk[k] * 100 + (q.prog[k] || 0), 0);
  const pts = (q, f) => { const b = sum(q); f(); return sum(q) - b; };
  // liga interna: máximo 30 puntos por jugador (ganador)
  const il = pts(p, () => CM.playInternal(S, 1));
  t('Liga interna: como mucho 30 puntos de progreso por jugador', il <= 30 + 1e-6, il.toFixed(1));
  t('Partido oficial: reparte más del doble que la liga interna', CM.MATCH_SP.official * 3 * 0.6 > 30 * 2 && CM.MATCH_SP.official > CM.MATCH_SP.scrim * 2);
  const q = { age: 20, sk: { aim: 30 }, specials: [], academy: false, id: 'x' };
  t('Entreno: una skill baja (<39) sube más rápido que una media', CM.trainPoints(S, q, 'aim') > CM.trainPoints(S, Object.assign({}, q, { sk: { aim: 45 } }), 'aim'));
  t('Declive: nada antes de 28, suave hasta 31 y creciente después', CM.declinePts(27) === 0 && CM.declinePts(28) === 8 && CM.declinePts(31) === 32 && CM.declinePts(33) === 62 && CM.declinePts(36) > CM.declinePts(35));
}
// la IA progresa como un club normal: entrena cada día y mejora con los partidos, con sus propias instalaciones
{
  const S = fresh(), tid = S.league.teams.find(t => t !== S.userId), ai = CM.lineupPlayers(S, tid);
  const tot = ps => ps.reduce((s, p) => s + CM.SKILL_KEYS.reduce((a, k) => a + p.sk[k] * 100 + (p.prog[k] || 0), 0), 0);
  const q = ai[0], hw0 = CM.trainPoints(S, q, 'aim'); S.rooms.hardware = 3; S.staff.coach = 5;
  t('IA: no usa tu hardware ni tu entrenador', CM.trainPoints(S, q, 'aim') === hw0);
  const b = tot(ai); CM._aiMatchSP(S, q, true, true);
  t('IA: gana progreso por partido oficial (la mitad que tú)', Math.abs(tot(ai) - b - CM.MATCH_SP.official * 1.1 * (q.age < 25 ? 1.15 : q.age < 30 ? 1 : 0.8) * 3 * CM.AI_MATCH) < 1);
  const old = ai.filter(p => p.age >= 28).length, b2 = tot(ai), r = CM.advanceDay(S);
  t('IA: entrena todos los días', !r.blocked && tot(ai) - b2 > ai.length * 25 - old * 40, Math.round(tot(ai) - b2) + ' puntos en 1 día');
}
// cambiar el nombre de tus jugadores
{
  const S = fresh(), mine = CM.teamPlayers(S, S.userId), other = CM.lineupPlayers(S, S.league.teams.find(t => t !== S.userId))[0];
  t('Renombrar: cambia el nombre de tu jugador', CM.renamePlayer(S, mine[0].id, '  El  Mago_7 ') === null && mine[0].nick === 'El Mago_7', mine[0].nick);
  t('Renombrar: quita símbolos peligrosos', CM.renamePlayer(S, mine[0].id, '<b>x"y</b>') === null && mine[0].nick === 'bxyb', mine[0].nick);
  t('Renombrar: no repite el nombre de un compañero', !!CM.renamePlayer(S, mine[1].id, mine[0].nick.toUpperCase()));
  t('Renombrar: mínimo 2 caracteres', !!CM.renamePlayer(S, mine[1].id, '!'));
  t('Renombrar: no se puede con jugadores de otro equipo', !!CM.renamePlayer(S, other.id, 'Nuevo'));
  const d = JSON.parse(JSON.stringify(S)); d.players[mine[1].id].nick = '<img src=x onerror=alert(1)>';
  t('Guardado: el nombre se limpia al cargar', !/[<>="]/.test(CM.sanitizeSave(d).players[mine[1].id].nick));
}
// liga interna en mapas propios: Arena (puntería) para 1v1/2v2 y Patio (bomba) para 3v3; repetición idéntica
{
  const S = fresh();
  const r1 = CM.playInternal(S, 2);
  t('Liga interna 2v2: partidos de verdad en Arena (gana quien llega a 5)', !r1.err && r1.games.every(g => Math.max(g.sa, g.sb) >= 5) && CM._ilReps.every(r => r.map === 'aim'), JSON.stringify(r1.games.map(g => g.sa + '-' + g.sb)));
  const g = r1.games[0], M = CM.replayFull(CM._ilReps[g.rep]); M.simulateRest();
  t('Liga interna: la repetición del partido sale idéntica', M.score[0] === g.sa && M.score[1] === g.sb, M.score.join('-') + ' vs ' + g.sa + '-' + g.sb);
  S.day++; const r3 = CM.playInternal(S, 3);
  t('Liga interna 3v3: se juega en Patio con bomba', !r3.err && CM._ilReps[0].map === 'patio' && r3.games.length === 1);
  const n0 = CM.presetPlans(CM.MAPS.patio, 3).CT[0].players.slice(0, 3).map(p => CM.siteOfPoint(CM.MAPS.patio, p.wps[0].p[0], p.wps[0].p[1]));
  S.day++; const r4 = CM.playInternal(S, 1, 'plaza');
  t('Liga interna 1v1: se puede elegir el mapa Plaza', !r4.err && r4.map === 'plaza' && CM._ilReps.every(r => r.map === 'plaza'));
  t('3v3: la defensa estándar cubre A y B con los 3 primeros', n0.indexOf('A') >= 0 && n0.indexOf('B') >= 0, JSON.stringify(n0));
}
// partido a medida: tú eliges equipos y mapa
{
  const S = fresh(), P = mine(S); P.forEach(p => { p.en = 100; });
  const ids = P.map(p => p.id), xp0 = P.map(p => p.xp), sk0 = P.map(p => CM.totalSkill(p)); const m0 = S.money;
  t('Partido a medida: equipos desiguales no valen', !!CM.playCustom(S, ids.slice(0, 2), ids.slice(2, 3), 'aim').err);
  t('Partido a medida: el mismo jugador en los dos equipos no vale', !!CM.playCustom(S, [ids[0]], [ids[0]], 'aim').err);
  t('Partido a medida: Dust II solo en 5 contra 5', !!CM.playCustom(S, ids.slice(0, 3), ids.slice(3, 6), 'dust2').err && CM.customMaps(5).indexOf('dust2') >= 0);
  const r = CM.playCustom(S, ids.slice(0, 3), ids.slice(3, 6), 'patio');
  t('Partido a medida 3v3 en Patio con los equipos elegidos', !r.err && r.map === 'patio' && Math.max(r.sa, r.sb) >= 7 && CM._ilcRep && CM._ilcRep.teams[0].players.map(p => p.id).join() === ids.slice(0, 3).join(), r.err || r.sa + '-' + r.sb);
  const M = CM.replayFull(CM._ilcRep); M.simulateRest();
  t('Partido a medida: la repetición sale idéntica', M.score[0] === r.sa && M.score[1] === r.sb);
  t('Amistoso: 75 % menos de energía y 25 % menos de experiencia que la liga interna, sin skill ni dinero', CM.CUSTOM.en === 1.5 && CM.CUSTOM.xp === 3.75 && P.every((p, i) => p.en === 98.5 && CM.totalSkill(p) === sk0[i]) && P.every((p, i) => p.xp !== xp0[i]) && S.money === m0, P.map(p => p.en).join(','));
  const r2 = CM.playCustom(S, [ids[0]], [ids[1]], 'plaza');
  t('Amistoso: se puede repetir el mismo día y no gasta la liga interna', !r2.err && !CM.ileagueAvailable(S));
  t('Amistoso: como mucho 3 al día', CM.customLeft(S) === 1 && !CM.playCustom(S, [ids[0]], [ids[1]], 'aim').err && /3 amistosos/.test(CM.playCustom(S, [ids[0]], [ids[1]], 'aim').err || ''));
  S.day++; t('Amistoso: al día siguiente vuelven a ser 3', CM.customLeft(S) === 3);
  P[2].en = 5; t('Partido a medida: sin energía no puede jugar', !!CM.playCustom(S, [ids[2]], [ids[3]], 'aim').err);
  S.ilc.a = ['nadie']; const S2 = CM.sanitizeSave(S); t('Guardado: un partido a medida con jugadores borrados se descarta', !S2.ilc);
}
// jornada programada de la liga interna: tú eliges los enfrentamientos
{
  const S = fresh(), P = mine(S); P.forEach(p => { p.en = 100; });
  const ids = P.map(p => p.id), xp0 = P.map(p => p.xp);
  t('Jornada programada: lados con distinto número no valen', !!CM.playInternalPlan(S, 2, 'aim', [{ a: ids.slice(0, 2), b: ids.slice(2, 3) }]).err);
  t('Jornada programada: sin partidos no vale', !!CM.playInternalPlan(S, 1, 'aim', []).err);
  const plan = [{ a: [ids[0]], b: [ids[1]] }, { a: [ids[0]], b: [ids[2]] }, { a: [ids[3]], b: [ids[4]] }];
  const r = CM.playInternalPlan(S, 1, 'plaza', plan);
  t('Jornada programada 1v1: se juegan justo los partidos elegidos', !r.err && r.games.length === 3 && r.map === 'plaza' && r.plan && CM._ilReps.length === 3, r.err || r.games.map(g => g.sa + '-' + g.sb).join(' '));
  const g0 = r.games[0], same = r.teams[g0.a][0] === ids[0] && r.teams[g0.b][0] === ids[1];
  const M = CM.replayFull(CM._ilReps[g0.rep]); M.simulateRest();
  t('Jornada programada: enfrentamiento correcto y repetición idéntica', same && M.score[0] === g0.sa && M.score[1] === g0.sb);
  const R = S.il.rank[1], played = ids.slice(0, 5);
  t('Jornada programada: cuenta para el ranking (victorias y derrotas por partido)', played.every(id => R[id] && R[id].w + R[id].l === (id === ids[0] ? 2 : 1)) && !R[ids[5]]);
  t('Jornada programada: dos partidos gastan más energía que uno', P[0].en === 100 - 8 && P[1].en === 94 && P[5].en === 100);
  t('Jornada programada: da experiencia a los que juegan', played.every(id => S.players[id].xp > xp0[ids.indexOf(id)]) && P[5].xp === xp0[5]);
  t('Jornada programada: gasta la liga interna del día', !!CM.ileagueAvailable(S) && !!CM.playInternalPlan(S, 1, 'aim', plan).err);
  S.day++; const r3 = CM.playInternalPlan(S, 3, 'aim', [{ a: ids.slice(0, 3), b: ids.slice(3, 6) }]);
  t('Jornada programada 3v3: siempre en Patio', !r3.err && r3.map === 'patio');
}
// agenda del día: cada partido a su hora, sin coincidir con liga, torneos ni PCW
{
  const S = fresh(), P = mine(S); P.forEach(p => { p.en = 100; }); const ids = P.map(p => p.id);
  S.day = 2; // día de liga
  t('Agenda: el partido de liga ocupa las 22:00', /Partido de liga/.test(CM.slotClash(S, 22) || ''));
  t('Agenda: la liga interna no puede ser a la hora de la liga', !!CM.playInternal(S, 1, 'aim', 22).err);
  const r = CM.playInternal(S, 1, 'aim', 18);
  t('Agenda: liga interna a la hora elegida y queda reservada', !r.err && r.h === 18 && /Liga interna/.test(CM.slotClash(S, 18) || ''));
  t('Agenda: un amistoso no puede ir a la misma hora que la liga interna', !!CM.playCustom(S, [ids[0]], [ids[1]], 'aim', 18).err && !CM.playCustom(S, [ids[0]], [ids[1]], 'aim', 19).err);
  t('Agenda: sin hora se coge la primera libre', CM.playCustom(S, [ids[0]], [ids[1]], 'aim').h === 9);
  S.day = 3; S.agenda = null;
  const plan = [{ a: [ids[0]], b: [ids[1]], h: 20 }, { a: [ids[2]], b: [ids[3]], h: 20 }];
  t('Jornada programada: dos partidos a la misma hora no valen', /misma|dos partidos/i.test(CM.playInternalPlan(S, 1, 'aim', plan).err || ''));
  plan[1].h = 12; const rp = CM.playInternalPlan(S, 1, 'aim', plan);
  t('Jornada programada: se juega por orden de hora y reserva cada hora', !rp.err && rp.games[0].h === 12 && rp.games[1].h === 20 && !!CM.slotClash(S, 12) && !!CM.slotClash(S, 20));
  // torneo de hoy: ocupa 3 horas desde su hora
  const S2 = fresh(); S2.day = 5; CM.cupRegister(S2, 6, true); S2.day = 6; CM._startCup(S2);
  t('Agenda: el torneo ocupa sus 3 horas', !!CM.slotClash(S2, 18) && !!CM.slotClash(S2, 20) && !CM.slotClash(S2, 21) && /Torneo/.test(CM.slotClash(S2, 19)));
  t('Agenda: la liga interna no puede ir durante el torneo', !!CM.playInternal(S2, 1, 'aim', 19).err);
  S2.scrimDay = S2.season * 100 + S2.day; S2.scrimH = 15;
  t('Agenda: el PCW jugado ocupa su hora', /PCW/.test(CM.slotClash(S2, 15) || ''));
}
// horas con minutos y partidos que esperan su hora real (para verlos en directo)
{
  const S = fresh(), P = mine(S); P.forEach(p => { p.en = 100; }); const ids = P.map(p => p.id);
  S.day = 2; S.agenda = null;
  t('Hora con minutos: 18:15 se escribe y se lee igual', CM.hh(18.25) === '18:15' && CM.parseHH('18:15') === 18.25 && CM.hh(CM.parseHH('07:05')) === '07:05' && CM.parseHH('25:00') === null);
  t('Hora con minutos: cualquier hora del día vale (también 00:30 y 23:45)', !CM.slotClash(S, 0.5) && !CM.slotClash(S, 23.75) && !!CM.slotClash(S, 24));
  t('Hora con minutos: un partido a las 21:30 choca con la liga de las 22:00 (dura una hora)', /Partido de liga/.test(CM.slotClash(S, 21.5) || '') && !CM.slotClash(S, 21) && !CM.slotClash(S, 23));
  const base = new Date(2026, 11, 3, 18, 0, 0).getTime(); // las 18:00 en el reloj del móvil
  t('Hora real: realAt da el momento de hoy', CM.realAt(18.25, base) === base + 15 * 60000);
  const w = CM.schedCustom(S, [ids[0]], [ids[1]], 'aim', 18.25, base);
  t('Programar: un amistoso a las 18:15 espera y ocupa su hora', !w.err && w.at === base + 15 * 60000 && /Amistoso/.test(CM.slotClash(S, 18.5) || '') && CM.customLeft(S) === CM.CUSTOM.max - 1);
  t('Programar: antes de su hora no se juega', CM.schedTick(S, base + 14 * 60000).length === 0 && !S.ilc && S.sched.length === 1);
  const e1 = CM.schedTick(S, base + 15 * 60000);
  t('Programar: a su hora se juega (para verlo en directo)', e1.length === 1 && e1[0].k === 'ilc' && e1[0].res && S.ilc && S.ilc.h === 18.25 && !S.sched.length && /Amistoso/.test(CM.slotClash(S, 18.25) || ''));
  const wl = CM.schedIL(S, 1, 'aim', 17, base);
  t('Programar: una hora que ya pasó se juega al momento', !wl.err && CM.schedTick(S, base)[0].k === 'il' && !!S.il.last && S.il.last.h === 17);
  S.day = 3; S.agenda = null; S.sched = [];
  const run = CM.ilPlanStart(S, 1, 'aim', [{ a: [ids[0]], b: [ids[1]], h: 18.5 }, { a: [ids[2]], b: [ids[3]], h: 20.75 }], base);
  t('Jornada a su hora: empieza sin jugar nada y bloquea otra liga interna', !run.err && S.il.run && S.il.last.games.length === 0 && S.il.last.live && !!CM.ileagueAvailable(S));
  const e2 = CM.schedTick(S, base + 31 * 60000);
  t('Jornada a su hora: a las 18:30 solo se juega el primer partido', e2.length === 1 && e2[0].k === 'plan' && S.il.last.games.length === 1 && S.il.run.todo.length === 1);
  const sv = CM.sanitizeSave(JSON.parse(JSON.stringify(S)));
  t('Jornada a su hora: sobrevive al guardado', sv.il.run && sv.il.run.todo.length === 1 && sv.agenda.list.some(x => x.wait));
  CM.schedNow(S, 'plan0', base + 32 * 60000);
  const e3 = CM.schedTick(S, base + 32 * 60000);
  t('Jugar ya: adelanta lo que queda de la jornada y la cierra', e3.length === 1 && e3[0].done && !S.il.run && S.il.last.games.length === 2 && !S.il.last.live);
  const c = CM.schedCustom(S, [ids[4]], [ids[5]], 'aim', 22.5, base);
  t('Cancelar: quita el partido y libera la hora', !c.err && CM.schedCancel(S, c.id) && !CM.slotClash(S, 22.5) && !S.sched.length);
  CM.schedCustom(S, [ids[4]], [ids[5]], 'aim', 23, base);
  const st = CM.advanceDay(S);
  t('Avanzar de día juega lo que esperaba su hora', !st.blocked && !S.sched.length && S.ilc && S.ilc.h === 23);
}
// entrenamiento diario: lo que promete la ficha es lo que sube, y las salas nunca pasan de sus plazas
{
  let n = 0, bad = 0;
  for (let g = 0; g < 12; g++) {
    const S = fresh(); mine(S).forEach((p, i) => { p.en = 20 + (i * 13 + g * 7) % 80; p.fm = (i * 29 + g * 11) % 100; p.int = ['light', 'normal', 'hard'][g % 3]; });
    mine(S).forEach(p => {
      if (p.sk[p.focus] >= p.lim[p.focus]) return;
      const I = CM.INTENSITY[p.int], ef = p.en >= 50 ? 1 : 0.35 + 0.65 * p.en / 50, f = p.focus;
      const est = CM.trainPoints(S, p, f) * CM.roomMult(S, p.room) * I.mult * ef * (1 + (CM.fmOf(p) - 50) / 50 * 0.1);
      const pr0 = p.prog[f], sk0 = p.sk[f]; const r0 = CM.rnd; CM.rnd = () => 0.99; CM.clubTrainDay(S, p); CM.rnd = r0;
      const real = (p.sk[f] - sk0) * 100 + (p.prog[f] - pr0); n++; if (p.sk[f] < p.lim[f] && Math.abs(real - est) > 0.5) bad++;
    });
  }
  t('Entrenamiento: lo que sube al avanzar el día es lo que se estima en la ficha', n > 50 && bad === 0, n + ' casos');
  const S = fresh(), P = mine(S), a = P.find(p => p.room === 'aimlab'), cap = CM.roomCap(S, 'aimlab');
  a.inj = 1; a.act = 'rest';
  const other = P.find(p => p.room !== 'aimlab'); CM.assignRoom(S, other.id, 'aimlab', 'aim');
  CM.clubTrainDay(S, a);
  t('Sobrecarga: al volver no se mete en su sala si otro ocupó su plaza', CM.roomUsers(S, 'aimlab').length <= cap && (a.act === 'rest' || a.room !== 'aimlab'), a.act + ' ' + a.room);
  const d = JSON.parse(JSON.stringify(S)); mine(S).forEach(p => { const q = d.players[p.id]; q.act = 'train'; q.room = 'aimlab'; q.focus = 'aim'; });
  const r = CM.sanitizeSave(d);
  t('Salas: al cargar, una sala con más gente que plazas se arregla', CM.roomUsers(r, 'aimlab').length === CM.roomCap(r, 'aimlab'));
  const S2 = fresh(); let lv0 = mine(S2).map(p => p.lvl + ':' + p.xp).join(); mine(S2).forEach(p => CM.clubTrainDay(S2, p));
  t('Entrenamiento: entrenar en sala sube skills, no da experiencia ni nivel', mine(S2).map(p => p.lvl + ':' + p.xp).join() === lv0);
}
// volver a programar: la jornada en marcha y los amistosos de hoy no se pierden
{
  const S = fresh(), P = mine(S); P.forEach(p => { p.en = 100; }); const ids = P.map(p => p.id);
  S.day = 2; S.agenda = null;
  const base = new Date(2026, 11, 3, 12, 0, 0).getTime();
  const run = CM.ilPlanStart(S, 1, 'aim', [{ a: [ids[0]], b: [ids[1]], h: 13 }, { a: [ids[2]], b: [ids[3]], h: 14 }], base);
  const add = CM.ilPlanAdd(S, [{ a: [ids[4]], b: [ids[0]], h: 15 }], base);
  t('Reprogramar: se añaden partidos a la jornada en marcha sin borrar los anteriores', !run.err && !add.err && S.il.run.todo.length === 3 && S.il.last.todo.length === 3 && /Liga interna/.test(CM.slotClash(S, 15) || ''));
  t('Reprogramar: no deja dos partidos a la misma hora ni otro modo', !!CM.ilPlanAdd(S, [{ a: [ids[1]], b: [ids[2]], h: 13.5 }], base).err && !!CM.ilPlanAdd(S, [{ a: [ids[1], ids[2]], b: [ids[3], ids[4]], h: 17 }], base).err);
  const f1 = CM.schedCustom(S, [ids[0]], [ids[1]], 'aim', 16, base), f2 = CM.schedCustom(S, [ids[2]], [ids[3]], 'aim', 17, base);
  t('Reprogramar: programar amistosos no toca la jornada', !f1.err && !f2.err && S.il.run.todo.length === 3 && CM.schedPending(S).length === 5);
  t('Reprogramar: quitar un partido pendiente de la jornada libera su hora', CM.ilPlanDel(S, 2) && S.il.run.todo.length === 2 && !CM.slotClash(S, 15));
  CM.schedTick(S, base + 6 * 3600000);
  t('Reprogramar: se ven todos los amistosos del día, no solo el último', S.ilcList.list.length === 2 && S.ilcList.list[0].h === 16 && S.ilcList.list[1].h === 17 && CM._ilcReps.length === 2);
  t('Reprogramar: la jornada se juega entera', !S.il.run && S.il.last.games.length === 2);
  const S2 = fresh(); mine(S2).forEach(p => { p.en = 100; }); const i2 = mine(S2).map(p => p.id); S2.day = 2; S2.agenda = null;
  CM.ilPlanStart(S2, 1, 'aim', [{ a: [i2[0]], b: [i2[1]], h: 13 }], base); CM.ilPlanDel(S2, 0);
  t('Reprogramar: si quitas todos antes de jugar, puedes volver a programar la liga hoy', !S2.il.run && !CM.ileagueAvailable(S2) && !CM.slotClash(S2, 13));
  const sv = CM.sanitizeSave(JSON.parse(JSON.stringify(S)));
  t('Reprogramar: los amistosos de hoy sobreviven al guardado', sv.ilcList && sv.ilcList.list.length === 2);
}
// auditoría: mercado con más jóvenes, la IA puja menos, divisiones más cercanas y concentración
{
  const S = fresh(); S.trans = []; CM.refreshTransfers(S);
  const ages = S.trans.map(a => S.players[a.pid].age);
  t('Mercado: al menos 4 de 14 jóvenes (≤21) y como mucho 5 de 30 o más', ages.filter(a => a <= 21).length >= 4 && ages.filter(a => a >= 30).length <= 5, JSON.stringify(ages));
  t('Mercado: la IA no paga más de 1,1× el valor', S.trans.every(a => a.aiMax <= CM.valueOf(S.players[a.pid]) * 1.1 + 1));
  t('Divisiones: de Plata a Oro hay 7 de nivel (antes 8) y de Hierro a Bronce 6', CM.DIVS[4].lvl - CM.DIVS[5].lvl === 7 && CM.DIVS[6].lvl - CM.DIVS[7].lvl === 6);
  const p = CM.lineupPlayers(S, S.userId)[0], before = CM.trainPoints(S, p, 'aim'), m0 = S.money, c = CM.bootCost(S);
  t('Concentración: cuesta 3 victorias de liga y se cobra', CM.startBoot(S) === null && S.money === m0 - c && c === CM.DIVS[S.league.div].win * 3, c);
  t('Concentración: entrena un 30 % más', Math.abs(CM.trainPoints(S, p, 'aim') / before - 1.3) < 1e-9);
  t('Concentración: no se puede repetir mientras dura', !!CM.startBoot(S));
  S.day = S.boot.until + 1;
  t('Concentración: termina a los 7 días', !CM.bootOn(S) && Math.abs(CM.trainPoints(S, p, 'aim') - before) < 1e-9);
  const ai = CM.lineupPlayers(S, S.league.teams.find(x => x !== S.userId))[0]; S.day = 1; S.boot = { s: S.season, until: 7 };
  const aiB = CM.trainPoints(S, ai, 'aim'); S.boot = null;
  t('Concentración: no afecta a la IA', CM.trainPoints(S, ai, 'aim') === aiB);
}
// auditoría 5–8: torneos con más invitados abajo, contratos que vencen, vacaciones entre temporadas
{
  const S = fresh();
  t('Torneos: en Hierro la copa del miércoles tiene 2 invitados y los del fin de semana 4', CM.cupGuests(S, 'wed') === 2 && CM.cupGuests(S, 'sat') === 4 && CM.cupEntrants(S, 3).length === 5, CM.cupGuests(S, 'wed') + '/' + CM.cupGuests(S, 'sat'));
  S.league.div = 4; t('Torneos: en Oro, 1 y 3 invitados', CM.cupGuests(S, 'wed') === 1 && CM.cupGuests(S, 'sun') === 3); S.league.div = 7;
  const P = CM.teamPlayers(S, S.userId).filter(p => !p.academy);
  t('Contratos: al empezar, unos acaban en la T1 y otros más tarde', P.some(p => CM.ctrEnd(S, p) === 1) && P.some(p => CM.ctrEnd(S, p) > 1), JSON.stringify(P.map(p => p.ctr)));
  const a = P.filter(p => CM.ctrExpiring(S, p)), b = P.find(p => !CM.ctrExpiring(S, p));
  t('Contratos: no se renueva antes de la última temporada', !!CM.renewPlayer(S, b.id));
  const m0 = S.money, c = CM.renewCost(S, a[0]);
  t('Contratos: renovar cobra la prima y alarga 2 temporadas', CM.renewPlayer(S, a[0].id) === null && S.money === m0 - c && a[0].ctr === 3 && c > 0, c);
  // fichamos uno más para que el que no renueva pueda irse sin dejar menos de 5
  const extra = CM.genPlayer(S, 34, 22); extra.teamId = S.userId; extra.ctr = 3; S.teams[S.userId].players.push(extra.id);
  const leaver = a[1]; P.forEach(p => { p.en = 20; });
  S.day = CM.SEASON_DAYS; CM.endSeason(S);
  t('Contratos: quien no renueva se va libre al acabar la temporada', !S.players[leaver.id]);
  t('Contratos: el renovado sigue', S.players[a[0].id] && S.players[a[0].id].teamId === S.userId);
  t('Vacaciones: la temporada nueva empieza con la energía al máximo', CM.teamPlayers(S, S.userId).every(p => CM.enOf(p) === 100));
  // con solo 5, el que acaba contrato renueva a la fuerza
  const S2 = fresh(), Q = CM.teamPlayers(S2, S2.userId).filter(p => !p.academy);
  while (Q.length > 5) { const x = Q.pop(); CM.removeFromTeam(S2, x); delete S2.players[x.id]; }
  Q.forEach(p => { p.ctr = 1; }); S2.day = CM.SEASON_DAYS; CM.endSeason(S2);
  t('Contratos: nunca te deja con menos de 5 (renovación obligada)', CM.teamPlayers(S2, S2.userId).filter(p => !p.academy).length === 5 && Q.every(p => p.ctr === 3));
  const d = JSON.parse(JSON.stringify(S2)); Object.values(d.players).forEach(p => { if (p.teamId === d.userId) delete p.ctr; });
  const L = CM.sanitizeSave(d); t('Guardado antiguo: los contratos sin fecha acaban la temporada siguiente', Object.values(L.players).filter(p => p.teamId === L.userId && !p.academy).every(p => p.ctr === L.season + 1));
}
{ // entrevistas por horas reales
  const S = fresh(), x = S.tryouts[0], p = S.players[x.pid], H = 3600000, T = 1e12;
  Object.keys(p.revealed).forEach(k => delete p.revealed[k]);
  S.staff.scout = 1; t('Entrevistas: 6 h con el ojeador inicial', CM.ivHours(S) === 6);
  t('Entrevistas: empieza', CM.startInterview(S, p.id, T) === null);
  CM.interviewTick(S, T + 3 * H); const half = Object.keys(p.revealed).length;
  t('Entrevistas: a mitad de tiempo, la mitad de límites', half === 4, half);
  S.staff.scout = 4; CM.interviewTick(S, T + 3 * H + 1000);
  t('Entrevistas: mejorar el ojeador (3 h) acaba la que está en marcha', Object.keys(p.revealed).length === 8 && !S.interviews.length);
  t('Entrevistas: aviso en Noticias con el límite', /límite de .* \d+/.test(S.inbox[0].x), S.inbox[0].x);
  t('Entrevistas: ojeador nivel 5 = 2 h', (S.staff.scout = 5, CM.ivHours(S)) === 2);
  const d = JSON.parse(JSON.stringify(S)); d.interviews = [{ pid: S.tryouts[1].pid, next: 9 }];
  const L = CM.sanitizeSave(d); t('Entrevistas: guardado antiguo (por días) pasa a horas', L.interviews.length === 1 && L.interviews[0].t0 > 0);
}
{ // liderazgo: skill aparte, solo sube jugando de líder, cuesta la mitad
  const S = fresh(), u = S.teams[S.userId], P = CM.lineupPlayers(S, S.userId), L = P[0], O = P[1];
  t('Liderazgo: todos los jugadores lo tienen (0-100 con límite)', Object.values(S.players).every(p => p.sk.lead >= 1 && p.sk.lead <= p.lim.lead && p.lim.lead <= 100));
  t('Liderazgo: no cuenta en la media de skills', CM.SKILL_KEYS.indexOf('lead') < 0 && CM.totalSkill(L) === Math.round(CM.SKILL_KEYS.reduce((a, k) => a + L.sk[k], 0)));
  L.lim.lead = 100; L.sk.lead = 20; L.prog.lead = 0; O.lim.lead = 100; const o0 = O.sk.lead;
  const opp = Object.keys(S.teams).find(k => k !== S.userId), M = CM.createMatch(S, S.userId, opp); M.simulateRest(); CM.applyMatch(S, M, 'league');
  const g = L.sk.lead * 100 + L.prog.lead - 2000, nb = L.specials.indexOf('leader') >= 0 ? 1.25 : 1;
  t('Liderazgo: el líder sube ~+1 por partido oficial (cuesta la mitad)', Math.abs(g - 100 * nb) < 1, g);
  t('Liderazgo: quien no es líder no lo sube', O.sk.lead === o0);
  const base = CM.effSkills(O, {}), hi = CM.effSkills(O, { lead: 100 }), mid = CM.effSkills(O, { lead: 40 });
  t('Liderazgo: líder con 100 = +5 % a las skills del equipo, con 40 = +2 %', Math.abs(hi.aim / base.aim - 1.05) < 0.002 && Math.abs(mid.aim / base.aim - 1.02) < 0.002, (hi.aim / base.aim).toFixed(3));
  const d = JSON.parse(JSON.stringify(S)); const q = Object.values(d.players)[0]; delete q.sk.lead; delete q.lim.lead; q.leadLvl = 10;
  const D = CM.sanitizeSave(d), q2 = D.players[q.id];
  t('Liderazgo: guardado antiguo (nivel 0-15) pasa a skill', q2.sk.lead >= 1 && q2.lim.lead >= q2.sk.lead && q2.leadLvl === undefined, q2.sk.lead + '/' + q2.lim.lead);
}
{ // misma nacionalidad: +3 % a Equipo
  const S = fresh(), P = CM.lineupPlayers(S, S.userId).slice(0, 5);
  P.forEach(p => { p.country = 'ES'; }); t('Nacionalidad: los 5 del mismo país', CM.sameNation(P) === 'ES');
  P[4].country = 'FR'; t('Nacionalidad: con uno distinto no cuenta', CM.sameNation(P) === null);
  const a = CM.effSkills(P[0], {}), b = CM.effSkills(P[0], { nat: true });
  t('Nacionalidad: +3 % solo a Equipo', Math.abs(b.tp / a.tp - 1.03) < 0.001 && b.aim === a.aim, (b.tp / a.tp).toFixed(3));
  P.forEach(p => { p.country = 'ES'; }); const opp = Object.keys(S.teams).find(k => k !== S.userId), M = CM.createMatch(S, S.userId, opp);
  const tu = M.teams.find(x => x.id === S.userId); t('Nacionalidad: el partido aplica el bono', tu && tu._eff[0].tp > P[0].sk.tp * 1.0 && Math.abs(tu._eff[0].tp / CM.effSkills(tu.players[0], { lead: tu.players[0] === tu.players[0] ? (tu.players[0].sk.lead || 0) : 0 }).tp - 1.03) < 0.002);
}
console.log('\n' + ok + ' bien, ' + bad + ' mal');
process.exit(bad ? 1 : 0);
