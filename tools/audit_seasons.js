// Auditoría: juega N temporadas como lo haría un usuario (alineación, energía, sesiones, scrims,
// torneos, patrocinadores, mercado, academia, salas, staff, talentos) y comprueba cada día que el
// estado sigue siendo coherente. node tools/audit_seasons.js [temporadas=4] [semilla=7] [perfil=activo|pasivo]
const fs = require('fs'), vm = require('vm'), path = require('path');
const store = {};
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array, Float32Array,
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM, K = CM.SKILL_KEYS;
const SEASONS = +process.argv[2] || 4, SEED = +process.argv[3] || 7, PROFILE = process.argv[4] || 'activo';
CM.rnd = CM.seeded(SEED);
let S = process.env.LOAD_IN ? CM.sanitizeSave(JSON.parse(fs.readFileSync(process.env.LOAD_IN, 'utf8'))) : CM.newGame('Auditores', 'AUD');
const issues = {}; const bug = (k, txt) => { (issues[k] = issues[k] || { n: 0, ej: [] }).n++; if (issues[k].ej.length < 3) issues[k].ej.push(`T${S.season}D${S.day}: ${txt}`); };
const first = () => CM.teamPlayers(S, S.userId).filter(p => !p.academy);
const ovr = () => { const ps = CM.lineupPlayers(S, S.userId); return ps.reduce((s, p) => s + CM.avgSkill(p), 0) / ps.length; };
const abs = () => S.season * 100 + S.day;
let tNow = 1.7e12, cnt = { liga: [0, 0], copa: [0, 0, 0], scrim: [0, 0], fich: 0, vent: 0, acad: 0, grad: 0, ses: 0, spons: 0, salas: 0, err: 0, ret: 0 };
const log = [];

// ------------------------------------------------------------------ comprobaciones diarias
function check() {
  const u = S.teams[S.userId];
  if (!u) return bug('equipo', 'el equipo del usuario ha desaparecido');
  if (!isFinite(S.money)) bug('dinero', 'dinero no numérico: ' + S.money);
  const fp = first(); if (fp.length < 5) bug('plantilla<5', fp.length + ' jugadores en el primer equipo');
  const lu = CM.lineupPlayers(S, S.userId); if (lu.length !== 5) bug('alineación', 'alineación con ' + lu.length);
  if (new Set(u.players).size !== u.players.length) bug('duplicados', 'jugador repetido en la plantilla');
  for (const tid in S.teams) { const t = S.teams[tid]; t.players.forEach(pid => { const p = S.players[pid]; if (!p) bug('huérfano', `equipo ${t.tag} apunta a jugador borrado ${pid}`); else if (p.teamId !== tid) bug('teamId', `${p.nick} en ${t.tag} pero teamId=${p.teamId}`); }); }
  S.league.teams.forEach(tid => { if (!S.teams[tid]) bug('liga', 'equipo de liga borrado ' + tid); else if (CM.teamPlayers(S, tid).filter(p => !p.academy).length < 5) bug('rival<5', S.teams[tid].tag + ' con menos de 5'); });
  for (const id in S.players) {
    const p = S.players[id];
    K.forEach(k => { if (!isFinite(p.sk[k]) || p.sk[k] < 1 || p.sk[k] > 100) bug('skill', `${p.nick}.${k}=${p.sk[k]}`); if (p.sk[k] > p.lim[k] + 0.05 && p.teamId === S.userId) bug('skill>límite', `${p.nick}.${k} ${p.sk[k]} > ${p.lim[k]}`); });
    if (p.teamId === S.userId) {
      const e = CM.enOf(p), f = CM.fmOf(p);
      if (!(e >= 0 && e <= 100)) bug('energía', `${p.nick} ${e}`); if (!(f >= 0 && f <= 100)) bug('forma', `${p.nick} ${f}`);
      if (p.age > 45 || p.age < 14) bug('edad', `${p.nick} ${p.age}`);
    }
  }
  (S.trans || []).forEach(a => { if (!S.players[a.pid]) bug('subasta', 'subasta de jugador borrado'); if (a.end < S.day - 1) bug('subasta caducada', `${(S.players[a.pid] || {}).nick} end=${a.end}`); });
  (S.tryouts || []).forEach(x => { if (!S.players[x.pid]) bug('prueba', 'prospecto borrado'); });
  (S.interviews || []).forEach(x => { if (!S.players[x.pid]) bug('entrevista', 'entrevistado borrado'); });
  (S.sessions || []).forEach(x => { const p = S.players[x.pid]; if (!p || p.teamId !== S.userId) bug('sesión', 'sesión de jugador que ya no está'); });
  if ((S.msgs || []).length > 400) bug('mensajes', 'bandeja con ' + S.msgs.length + ' mensajes');
}
function roundtrip() {
  const raw = JSON.stringify(S); const kb = raw.length / 1024;
  let L; try { L = CM.sanitizeSave(JSON.parse(raw)); if (CM.clubFix) CM.clubFix(L); } catch (e) { bug('guardado', 'no carga: ' + e.message); return kb; }
  if (Object.keys(L.players).length !== Object.keys(S.players).length) bug('guardado', `cargar borra jugadores ${Object.keys(S.players).length}→${Object.keys(L.players).length}`);
  if (L.money !== S.money) bug('guardado', 'cargar cambia el dinero');
  if (JSON.stringify(L.teams[S.userId].lineup) !== JSON.stringify(S.teams[S.userId].lineup)) bug('guardado', 'cargar cambia la alineación');
  S = L; return kb;   // seguimos jugando con la partida cargada, como al cerrar y abrir la app
}

// ------------------------------------------------------------------ acciones del usuario
function play(kind) {
  let fx = null, opp;
  if (kind === 'league') { fx = CM.userFixture(S); opp = fx.h === S.userId ? fx.a : fx.h; }
  else if (kind === 'cup') { fx = CM.cupMatch(S); opp = fx.opp; }
  else opp = CM.scrimOpponent(S);
  const M = CM.createMatch(S, fx ? fx.h : S.userId, fx ? fx.a : opp, 'dust2'); M.simulateRest();
  if (kind === 'league') CM.recordLeagueMatch(S, fx, M); else if (kind === 'cup') CM.recordCupMatch(S, M); else S.scrimDay = abs();
  const res = CM.applyMatch(S, M, kind);
  try { const D = CM.matchSummary ? CM.matchSummary(M, res, kind) : null; if (D && CM.cleanSummary) S.lastRes = CM.cleanSummary(JSON.parse(JSON.stringify(D))); } catch (e) { bug('resumen', e.message); }
  const ut = M.teams[0].user ? 0 : 1, won = M.winner === ut;
  if (M.score[0] + M.score[1] < 13) bug('marcador', M.score.join('-'));
  return won;
}
function manageEnergy() {
  first().forEach(p => {
    if (p.inj || p.act === 'stream') return;
    const e = CM.enOf(p);
    if (e < 30 && p.act === 'train') { p._room = p.room; p._focus = p.focus; p.act = 'rest'; p.room = null; }
    else if (e > 70 && p.act === 'rest' && p._room) CM.assignRoom(S, p.id, p._room, p._focus);
    else if (p.act === 'train') p.int = e > 60 ? 'hard' : 'normal';
  });
}
function lineup() { // los 5 mejores por media × condición
  const u = S.teams[S.userId]; const best = first().filter(p => !p.inj).sort((a, b) => CM.avgSkill(b) * CM.condMult(b) - CM.avgSkill(a) * CM.condMult(a)).slice(0, 5).map(p => p.id);
  if (best.length === 5) u.lineup = best;
}
function sessions() {
  first().forEach(p => {
    if (p.inj || CM.enOf(p) < 60 || (S.sessions || []).some(x => x.pid === p.id)) return;
    let best = null; CM.TROOM_KEYS.forEach(k => (CM.TROOMS[k].sk || []).forEach(sk => { if (CM.roomLvl(S, k) && p.sk[sk] < p.lim[sk] && CM.sessionsIn(S, k) < CM.roomCap(S, k)) { const v = CM.sessPoints(S, p, k, sk, 'normal'); if (!best || v > best[2]) best = [k, sk, v]; } }));
    if (best) { const r = CM.startSession(S, p.id, best[0], best[1], 'normal', tNow); if (!r || typeof r !== 'string') cnt.ses++; }
  });
  tNow += 25 * 60 * 1000; CM.checkSessions(S, tNow);
}
function weekly() {
  // patrocinador: el mejor que se pueda firmar
  (S.offers || []).slice().sort((a, b) => b.fee - a.fee).some(o => { const r = CM.signSponsor(S, o.id); if (!r) { cnt.spons++; return true; } return false; });
  // staff y salas con colchón
  const reserve = 20000;
  if (!(S.staff.coach > 0)) { const c = ((S.staffCand || {}).coach || []).slice().sort((a, b) => a.fee - b.fee)[0]; if (c && CM.freeMoney(S) - c.fee > reserve) CM.hireStaff(S, 'coach', c.id); }
  CM.TROOM_KEYS.some(k => { const lv = CM.roomLvl(S, k); if (lv >= CM.ROOM_MAX) return false; const c = CM.TROOMS[k].cost[lv + 1]; if (CM.freeMoney(S) - c < reserve) return false; if (!CM.upgradeTRoom(S, k)) { cnt.salas++; return true; } return false; });
  // mercado: pujar por alguien mejor que el peor titular si hay dinero
  const worst = Math.min(...CM.lineupPlayers(S, S.userId).map(p => CM.avgSkill(p)));
  const a = (S.trans || []).filter(a => a.seller !== 'user' && a.bidder !== 'user' && S.players[a.pid] && CM.avgSkill(S.players[a.pid]) > worst + 3 && S.players[a.pid].age < 27).sort((x, y) => CM.minBid(x) - CM.minBid(y))[0];
  cnt.mk = cnt.mk || []; const av = (S.trans || []).filter(x => x.seller !== 'user' && S.players[x.pid]).map(x => [CM.avgSkill(S.players[x.pid]), CM.minBid(x), S.players[x.pid].age]); if (S.day === 1) cnt.mk.push({ s: S.season, peor: +worst.toFixed(1), n: av.length, mejor: av.length ? +Math.max(...av.map(x => x[0])).toFixed(1) : 0, mejoresQueTitular: av.filter(x => x[0] > worst + 3).length, jovenesMejores: av.filter(x => x[0] > worst + 3 && x[2] < 27).length, precioMed: av.length ? Math.round(av.map(x => x[1]).sort((a, b) => a - b)[av.length >> 1]) : 0, libre: Math.round(CM.freeMoney(S)) });
  if (a) cnt.cand = (cnt.cand || 0) + 1;
  if (a && CM.freeMoney(S) - CM.minBid(a) > reserve) { cnt.pujas = (cnt.pujas || 0) + 1; a.mine = 1; const r = CM.placeBid(S, a.id); if (r && r !== 'ai' && typeof r === 'string' && !/dinero|Máximo|rojos/.test(r)) bug('puja', r); }
  // contratos: en la última semana renueva a los titulares y al mejor suplente; deja ir a los demás
  if (CM.renewPlayer && S.day >= 15) { const lu = CM.lineupPlayers(S, S.userId).map(p => p.id); const keepIds = new Set(lu.concat(first().filter(p => lu.indexOf(p.id) < 0).sort((a, b) => CM.avgSkill(b) - CM.avgSkill(a)).slice(0, 1).map(p => p.id)));
    first().filter(p => CM.ctrExpiring(S, p) && keepIds.has(p.id)).forEach(p => { if (!CM.renewPlayer(S, p.id)) cnt.renov = (cnt.renov || 0) + 1; }); }
  // concentración si sobra dinero (salas ya pagadas y con colchón)
  if (CM.startBoot && !CM.bootOn(S) && CM.freeMoney(S) - CM.bootCost(S) > reserve && !CM.startBoot(S)) cnt.boot = (cnt.boot || 0) + 1;
  // vender al peor si sobran (más de 7 en el primer equipo)
  const fp = first().filter(p => !p.listed); if (fp.length > 7) { const w = fp.sort((x, y) => CM.avgSkill(x) - CM.avgSkill(y))[0]; if (!CM.listForSale(S, w.id, Math.round(CM.valueOf(w) * 0.8))) cnt.vent++; }
  // academia
  if (CM.refreshTryouts) { (S.tryouts || []).slice(0, 1).forEach(x => { if (!CM.signTryout(S, x.pid)) cnt.acad++; }); }
  CM.teamPlayers(S, S.userId).filter(p => p.academy && p.age >= 20).forEach(p => { if (first().length < 9) { CM.promote(S, p.id); cnt.grad++; } else { CM.releasePlayer(S, p.id); } });
  // límites y talentos
  CM.teamPlayers(S, S.userId).forEach(p => { let g = 20; while (p.limPts > 0 && g--) { const k = K.slice().sort((x, y) => p.lim[x] - p.lim[y])[0]; CM.assignLimit(S, p.id, k); } g = 20; while (p.tpts > 0 && g--) { if (!['calm', 'resilient', 'focus', 'runner', 'rifles', 'pistols', 'smgs', 'sniper'].some(k => !CM.buyTalent(S, p, k))) break; } });
}

// ------------------------------------------------------------------ bucle
const t0 = Date.now(), s0 = S.season, rows = [];
let season = { s: S.season, div: CM.DIVS[S.league.div].n, ovr0: ovr(), money0: S.money, minMoney: S.money, redDays: 0, kb: 0, ms: 0 };
let guard = 0;
while (S.season < s0 + SEASONS && guard++ < 400) {
  const dt = Date.now();
  try {
    if (PROFILE === 'activo') {
      if (S.day % 7 === 1) weekly();
      manageEnergy(); lineup(); sessions();
      CM.upcomingCups(S).forEach(c => { if (!c.reg && c.day > S.day) CM.cupRegister(S, c.day, true); });
      while (CM.cupMatch(S)) { const w = play('cup'); cnt.copa[w ? 0 : 1]++; }
      if (S.cup && S.cup.day === S.day && S.cup.done && S.cup._seen !== 1) { S.cup._seen = 1; if (S.cup.place === 1) cnt.copa[2]++; }
      if (S.scrimDay !== abs() && first().every(p => CM.enOf(p) > 40)) { const w = play('scrim'); cnt.scrim[w ? 0 : 1]++; }
    }
    if (PROFILE === 'activo') (S.trans || []).forEach(a => { if (!a.mine || a.bidder === 'user' || a.seller === 'user' || !S.players[a.pid]) return; const cap = CM.valueOf(S.players[a.pid]) * 1.3; if (CM.minBid(a) <= cap && CM.freeMoney(S) - CM.minBid(a) > 15000) { cnt.repujas = (cnt.repujas || 0) + 1; CM.placeBid(S, a.id); } });
    S.inbox.forEach(m => { if (m.t === 'Fichaje cerrado' && !m._c) { m._c = 1; cnt.fich++; } if (m.t === 'Retirada' && !m._c) { m._c = 1; cnt.ret++; } if (m.t === 'Venta forzosa' && !m._c) { m._c = 1; bug('venta forzosa', m.x); } });
    if (CM.matchPending(S)) { lineup(); const w = play('league'); cnt.liga[w ? 0 : 1]++; }
    const pos = CM.sortedTable(S).indexOf(S.userId) + 1, day = S.day, ss = S.season;
    if (day === CM.SEASON_DAYS) season.pos = pos;
    const r = CM.advanceDay(S); if (r.blocked) { bug('bloqueado', r.blocked); break; }
    if (S.money < season.minMoney) season.minMoney = S.money; if (S.money < 0) season.redDays++;
    if (S.season !== ss) {
      season.ovr1 = ovr(); season.money1 = S.money; season.trofeos = S.trophies.filter(t => t.s === ss).length;
      season.next = CM.DIVS[S.league.div].n; season.ages = first().map(p => p.age).sort((a, b) => a - b).join(','); season.n = first().length; season.acad = CM.teamPlayers(S, S.userId).length - first().length;
      season.kb = roundtrip(); rows.push(season);
      season = { s: S.season, div: CM.DIVS[S.league.div].n, ovr0: ovr(), money0: S.money, minMoney: S.money, redDays: 0, kb: 0, ms: 0 };
    } else if (S.day % 5 === 0) roundtrip();
    check();
  } catch (e) { cnt.err++; bug('excepción', e.stack.split('\n').slice(0, 3).join(' | ')); if (cnt.err > 5) break; }
  season.ms += Date.now() - dt;
}
const retirados = (S.msgs || []).filter(m => /Retirada/.test(m.t || m.title || '')).length;
console.log(`\nAUDITORÍA ${SEASONS} temporadas · perfil ${PROFILE} · semilla ${SEED} · ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
console.log('temp | división          | pos | media jug.   | dinero inicio→fin (mín)        | días rojo | trofeos | plantilla edades       | acad | guardado | ms/día');
rows.forEach(r => console.log(String(r.s).padStart(4), '|', (r.div + (r.next !== r.div ? ' → ' + r.next : '')).padEnd(17), '|', String(r.pos).padStart(3), '|', r.ovr0.toFixed(1), '→', r.ovr1.toFixed(1), ' |', String(Math.round(r.money0)).padStart(7), '→', String(Math.round(r.money1)).padStart(7), `(${Math.round(r.minMoney)})`.padStart(10), '|', String(r.redDays).padStart(5), '    |', String(r.trofeos).padStart(4), '    |', r.ages.padEnd(22), '|', String(r.acad).padStart(3), ' |', r.kb.toFixed(0).padStart(5), ' KB |', (r.ms / CM.SEASON_DAYS).toFixed(0)));
console.log('\nLiga', cnt.liga.join('V/') + 'D', '· Torneos', cnt.copa[0] + 'V/' + cnt.copa[1] + 'D', cnt.copa[2], 'títulos · Scrims', cnt.scrim.join('V/') + 'D');
console.log('Sesiones', cnt.ses, '· patrocinios', cnt.spons, '· mejoras de sala', cnt.salas, '· concentraciones', cnt.boot || 0, '· renovaciones', cnt.renov || 0, '· ventas puestas', cnt.vent, '· academia', cnt.acad, 'fichados', cnt.grad, 'subidos · mensajes en bandeja', (S.msgs || []).length);
console.log('Mercado al empezar cada temporada:'); (cnt.mk || []).forEach(m => console.log('  ', JSON.stringify(m))); console.log('Candidatos', cnt.cand || 0, '· pujas', cnt.pujas || 0, '· repujas', cnt.repujas || 0, '· fichajes', cnt.fich, '· retiradas', cnt.ret, '· trofeos', JSON.stringify(S.trophies.slice(-6)));
console.log('\nPROBLEMAS:', Object.keys(issues).length ? '' : 'ninguno');
for (const k in issues) console.log(' -', k, '×' + issues[k].n, '\n     ', issues[k].ej.join('\n      '));
if (process.env.JSON_OUT) fs.writeFileSync(process.env.JSON_OUT, JSON.stringify({ rows, cnt, issues }, null, 1));

if (process.env.SAVE_OUT) fs.writeFileSync(process.env.SAVE_OUT, JSON.stringify(S));
