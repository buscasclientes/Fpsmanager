// Economía de un club a varias temporadas: dinero semana a semana, ingresos y gastos por partida,
// números rojos, ventas forzosas y división, para distintas formas de gastar (con o sin patrocinadores).
// node tools/sim_economy.js [repeticiones=4] [temporadas=4] [estrategia]   (JSON_OUT=archivo)
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array, Float32Array }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM;
const REPS = +process.argv[2] || 6, SEASONS = +process.argv[3] || 1, ONLY = process.argv[4];

const first = S => CM.teamPlayers(S, S.userId).filter(p => !p.academy);
const skSum = S => first(S).reduce((s, p) => s + K().reduce((a, k) => a + p.sk[k], 0), 0);
const K = () => CM.SKILL_KEYS;
const avgStars = S => { const ps = CM.lineupPlayers(S, S.userId); return ps.reduce((s, p) => s + CM.stars(p), 0) / ps.length; };
const avgOvr = S => { const ps = first(S); return ps.reduce((s, p) => s + CM.avgSkill(p), 0) / ps.length; };

// ---------------------------------------------------------------- intensidad diaria
const INT = {
  suave: p => { p.int = 'light'; },
  normal: p => { p.int = 'normal'; },
  intensa: p => { p.int = 'hard'; },
  // Intensa con energía alta, Normal en medio, descanso cuando baja de 35
  gestion: p => { const e = CM.enOf(p); if (e < 35) rest(p); else { train(p); p.int = e >= 55 ? 'hard' : 'normal'; } },
  nada: p => rest(p)
};
function rest(p) { if (p.act === 'train') { p._room = p.room; p._focus = p.focus; } p.act = 'rest'; p.room = null; }
function train(p) { if (p.act !== 'train' && p._room) { CM.assignRoom(SS, p.id, p._room, p._focus); } }
let SS = null;

// ---------------------------------------------------------------- acciones opcionales
function invest(S) { // cada semana: salas, hardware y entrenador si sobra dinero (deja un colchón)
  const reserve = 15000;
  const tryRoom = k => { const lv = CM.roomLvl(S, k); if (lv >= CM.ROOM_MAX) return false; const c = CM.TROOMS[k].cost[lv + 1]; if (CM.freeMoney(S) - c < reserve) return false; return !CM.upgradeTRoom(S, k); };
  if (!(S.staff.coach > 0)) { const c = (S.staffCand.coach || []).slice().sort((a, b) => a.fee - b.fee)[0]; if (c && CM.freeMoney(S) - c.fee > reserve) CM.hireStaff(S, 'coach', c.id); }
  ['reflex', 'lounge', 'aimlab', 'tactic', 'gym', 'mental', 'teamroom'].some(tryRoom);
  // reubicar a quien esté descansando por falta de sala en una sala nueva con hueco
  first(S).forEach(p => { if (p.act === 'rest' && !p.inj && !p._room) { const k = CM.TROOM_KEYS.find(q => CM.TROOMS[q].sk.length && CM.roomLvl(S, q) && CM.roomUsers(S, q).length < CM.roomCap(S, q)); if (k) CM.assignRoom(S, p.id, k); } });
}
function sessions(S, n) { // n sesiones en tiempo real por jugador y día (las que permita la energía y el hueco)
  let t = 1e12 + absDay(S) * 1e7;
  for (let i = 0; i < n; i++) first(S).forEach(p => {
    if (p.inj) return;
    const ks = CM.TROOM_KEYS.filter(k => CM.TROOMS[k].sk.length && CM.roomLvl(S, k));
    let best = null; ks.forEach(k => CM.TROOMS[k].sk.forEach(sk => { if (p.sk[sk] < p.lim[sk] && CM.sessionsIn(S, k) < CM.roomCap(S, k)) { const pts = CM.sessPoints(S, p, k, sk, 'normal'); if (!best || pts > best[2]) best = [k, sk, pts]; } }));
    if (best && CM.enOf(p) >= 55) CM.startSession(S, p.id, best[0], best[1], 'normal', t);
  });
  CM.checkSessions(S, t + 1e6);
}
const absDay = S => S.season * 100 + S.day;
function scrim(S) {
  const opp = CM.scrimOpponent(S); const M = CM.createMatch(S, S.userId, opp); M.simulateRest(); CM.applyMatch(S, M, 'scrim'); S.scrimDay = absDay(S);
}
function talents(S) { first(S).forEach(p => { let guard = 20; while (p.tpts > 0 && guard--) { const k = ['calm', 'resilient', 'focus', 'runner', 'rifles', 'pistols', 'smgs', 'sniper'].find(k => CM.buyTalent(S, p, k)); if (!k) break; } }); }
function invest2(S, reserve) { // como invest() pero con el colchón que se pida
  const tryRoom = k => { const lv = CM.roomLvl(S, k); if (lv >= CM.ROOM_MAX) return false; const c = CM.TROOMS[k].cost[lv + 1]; if (CM.freeMoney(S) - c < reserve) return false; return !CM.upgradeTRoom(S, k); };
  if (!(S.staff.coach > 0)) { const c = (S.staffCand.coach || []).slice().sort((a, b) => a.fee - b.fee)[0]; if (c && CM.freeMoney(S) - c.fee > reserve) CM.hireStaff(S, 'coach', c.id); }
  ['reflex', 'lounge', 'aimlab', 'tactic', 'gym', 'mental', 'teamroom'].some(tryRoom);
  first(S).forEach(p => { if (p.act === 'rest' && !p.inj && !p._room) { const k = CM.TROOM_KEYS.find(q => CM.TROOMS[q].sk.length && CM.roomLvl(S, q) && CM.roomUsers(S, q).length < CM.roomCap(S, q)); if (k) CM.assignRoom(S, p.id, k); } });
}
function sponsors(S) { // firma la mejor oferta mientras haya hueco (lo que haría cualquier usuario)
  let guard = 5; while (guard-- && S.sponsors.length < 3 && S.offers && S.offers.length) { const o = S.offers.slice().sort((a, b) => b.fee * b.weeks - a.fee * a.weeks)[0]; if (CM.signSponsor(S, o.id)) break; }
}

function grow(S, reserve) { // club completo: sube RR. PP., ojeador, academia y hardware; ficha al mejor prospecto
  ['pr', 'scout'].forEach(k => { const cur = S.staff[k] || 0; const c = (S.staffCand[k] || []).filter(x => x.lvl > cur).sort((a, b) => b.lvl - a.lvl || a.fee - b.fee)[0]; if (c && CM.freeMoney(S) - c.fee - CM.severance(S, k) > reserve) CM.hireStaff(S, k, c.id); });
  ['academy', 'hardware'].forEach(k => { const R = CM.ROOMS[k], cur = S.rooms[k] || 1; if (cur < R.max && CM.freeMoney(S) - R.cost[cur + 1] > reserve) CM.upgradeRoom(S, k); });
  const limAvg = p => K().reduce((a, k) => a + p.lim[k], 0) / 8;
  const best = (S.tryouts || []).map(t => S.players[t.pid]).filter(Boolean).sort((a, b) => limAvg(b) - limAvg(a))[0];
  if (best && limAvg(best) >= 70) CM.signTryout(S, best.id);
  CM.teamPlayers(S, S.userId).forEach(p => { if (p.academy && p.age >= 20 && CM.teamPlayers(S, S.userId).filter(x => !x.academy).length < 10) CM.promote && CM.promote(S, p.id); });
}

function cups(S) { // se inscribe en todos los torneos de la semana
  CM.upcomingCups(S).forEach(u => { if (!u.reg && u.day > S.day) CM.cupRegister(S, u.day, true); });
}
function buy(S, reserve) { // ficha en las subastas a quien mejora el primer equipo; vende al peor si pasa de 7
  const mine = first(S), worst = Math.min(...mine.map(p => CM.avgSkill(p)));
  const winning = (S.trans || []).filter(a => a.bidder === 'user' && a.seller !== 'user');
  if (S.red || S.money < 0) return;
  for (const a of winning) return; // una puja a la vez
  const cand = (S.trans || []).filter(a => a.seller !== 'user' && a.bidder !== 'user' && S.players[a.pid]).map(a => ({ a, p: S.players[a.pid] }))
    .filter(x => x.p.age <= 27 && CM.avgSkill(x.p) >= worst + 4 && CM.minBid(x.a) <= Math.min(CM.freeMoney(S) - reserve, CM.valueOf(x.p) * 1.3))
    .sort((x, y) => CM.avgSkill(y.p) - CM.avgSkill(x.p));
  if (cand.length) CM.placeBid(S, cand[0].a.id);
  if (mine.length > 7) { const w = mine.filter(p => !p.listed).sort((a, b) => CM.avgSkill(a) - CM.avgSkill(b))[0]; if (w) CM.listForSale(S, w.id); }
}

const STRATS = {
  'ahorrador': { int: 'gestion', il: 1, d: 'Gestionado + liga interna, no gasta nada' },
  'ahorrador + patroc.': { int: 'gestion', il: 1, sp: 1, d: 'Igual pero firmando patrocinadores' },
  'inversor (sin patroc.)': { int: 'gestion', invest: 15000, d: 'Construye y ficha entrenador con colchón de 15k' },
  'inversor + patroc.': { int: 'gestion', invest: 15000, sp: 1, d: 'Igual pero firmando patrocinadores' },
  'inversor prudente': { int: 'gestion', invest: 30000, sp: 1, d: 'Colchón de 30k + patrocinadores' },
  'inversor a fondo': { int: 'gestion', invest: 2000, sp: 1, d: 'Gasta hasta quedarse con 2k + patrocinadores' },
  'todo + patroc.': { int: 'gestion', invest: 15000, sp: 1, scrim: 1, il: 1, sess: 2, tal: 1, d: 'Todo a la vez + patrocinadores' },
  'club completo': { int: 'gestion', invest: 15000, grow: 15000, sp: 1, scrim: 1, il: 1, sess: 2, tal: 1, d: 'Todo + patrocinadores + RR. PP., ojeador, academia y hardware' },
  'ahorrador + torneos': { int: 'gestion', il: 1, cup: 1, d: 'Ahorrador sin patrocinios, jugando los 3 torneos semanales' },
  'inversor + patroc. + torneos': { int: 'gestion', invest: 15000, sp: 1, cup: 1, d: 'Inversor con patrocinadores y torneos' },
  'fichador': { int: 'gestion', invest: 15000, sp: 1, cup: 1, buy: 20000, d: 'Patrocinadores + torneos + ficha en subastas (colchón 20k)' },
  'fichador sin patroc.': { int: 'gestion', cup: 1, buy: 15000, d: 'Sin patrocinadores: torneos y fichajes con el dinero de los premios' },
  'todo + patroc. + stream': { int: 'gestion', invest: 15000, sp: 1, scrim: 1, il: 1, sess: 2, tal: 1, stream: 1, d: 'Todo + patrocinadores + el peor en stream' }
};

// lo que el juego le ofrece al club cada día: patrocinios, mercado y prospectos (para ver si mejora con el club)
function snapshot(S, st) {
  const i = S.season, z = st.snap[i] = st.snap[i] || { fees: [], best: 0, media: 0, trOvr: [], trLim: [], tyLim: [], tyBest: 0, monsters: 0, pr: 0, scout: 0, div: S.league.div, mp: 0 };
  const limAvg = p => K().reduce((a, k) => a + p.lim[k], 0) / 8;
  (S.offers || []).forEach(o => { if (st.seen[o.id]) return; st.seen[o.id] = 1; z.fees.push(o.fee); z.best = Math.max(z.best, o.fee); });
  (S.trans || []).forEach(a => { const p = S.players[a.pid]; if (!p || a.seller === 'user' || st.seen[a.id]) return; st.seen[a.id] = 1; z.trOvr.push(CM.avgSkill(p)); z.trLim.push(limAvg(p)); });
  (S.tryouts || []).forEach(t => { const p = S.players[t.pid]; if (!p || st.seen[t.pid]) return; st.seen[t.pid] = 1; const l = limAvg(p); z.tyLim.push(l); z.tyBest = Math.max(z.tyBest, l); if (p.monster) z.monsters++; });
  z.media = CM.mediaLevel(S); z.mp = S.mp; z.pr = S.staff.pr || 0; z.scout = S.staff.scout || 0; z.div = S.league.div;
}

function run(name, cfg, seed) {
  const rnd0 = CM.rnd; CM.rnd = CM.seeded(seed);
  const S = CM.newGame('Sim', 'SIM'); SS = S;
  const st = { snap: {}, seen: {}, money0: S.money, seasons: [], inc: {}, exp: {}, red: 0, maxRed: 0, forced: 0, cuts: 0, minMoney: S.money, curve: [], ovr0: avgOvr(S) };
  const streamers = cfg.stream ? first(S).sort((a, b) => CM.totalSkill(a) - CM.totalSkill(b)).slice(0, cfg.stream).map(p => p.id) : [];
  streamers.forEach(id => { const p = S.players[id]; rest(p); p.act = 'stream'; });
  const s0 = S.season; let lastFin = S.fin[S.fin.length - 1], seasonStart = { money: S.money, div: S.league.div }, w = 0, g = 0;
  while (S.season < s0 + SEASONS) {
    if (cfg.invest != null && S.day % 7 === 1 && !S.red) invest2(S, cfg.invest);
    if (cfg.grow != null && S.day % 7 === 1 && !S.red) grow(S, cfg.grow);
    if (cfg.sp) sponsors(S);
    if (cfg.cup) cups(S);
    if (cfg.buy != null) buy(S, cfg.buy);
    snapshot(S, st);
    if (cfg.int) first(S).forEach(p => { if (p.inj || streamers.includes(p.id)) return; INT[cfg.int](p); });
    if (cfg.sess) sessions(S, cfg.sess);
    if (cfg.il) CM.playInternal(S, 3);
    if (cfg.scrim) scrim(S);
    if (CM.matchPending(S)) { const f = CM.userFixture(S); const M = CM.createMatch(S, f.h, f.a); M.simulateRest(); CM.recordLeagueMatch(S, f, M); CM.applyMatch(S, M, 'league'); g++; if (M.winner === (M.teams[0].user ? 0 : 1)) w++; }
    if (cfg.tal) talents(S);
    let pos = null; if (S.day === CM.SEASON_DAYS) pos = CM.sortedTable(S).indexOf(S.userId) + 1;
    const season = S.season, inbox0 = S.inbox[0];
    const r = CM.advanceDay(S); if (r.blocked) { console.log('BLOQUEADO', r.blocked); break; }
    for (const m of S.inbox) { if (m === inbox0) break; if (m.t === 'Venta forzosa') st.forced++; if (m.t === 'Recorte de personal') st.cuts++; if (/^(Copa|Torneo|Open)/.test(m.t) && !/^Hoy/.test(m.x)) { st.cup = st.cup || [0, 0, 0, 0]; st.cup[/campeones/.test(m.t) ? 1 : /2º/.test(m.t) ? 2 : /3º/.test(m.t) ? 3 : 0]++; } if (m.t === 'Fichaje cerrado') st.buys = (st.buys || 0) + 1; }
    const fin = S.fin[S.fin.length - 1];
    if (fin && fin !== lastFin) { lastFin = fin; for (const k in fin.inc) st.inc[k] = (st.inc[k] || 0) + fin.inc[k]; for (const k in fin.exp) st.exp[k] = (st.exp[k] || 0) + fin.exp[k]; st.curve.push(Math.round(S.money)); }
    if (S.money < 0) { st.red++; } st.maxRed = Math.max(st.maxRed, S.red || 0); st.minMoney = Math.min(st.minMoney, S.money);
    if (S.season !== season) { st.seasons.push({ pos, div0: seasonStart.div, div1: S.league.div, money: Math.round(S.money - seasonStart.money), end: Math.round(S.money), win: g ? Math.round(w / g * 100) : 0 }); seasonStart = { money: S.money, div: S.league.div }; w = g = 0; }
  }
  // lo que queda en la última semana sin cerrar
  for (const k in S.wkFin.inc) st.inc[k] = (st.inc[k] || 0) + S.wkFin.inc[k]; for (const k in S.wkFin.exp) st.exp[k] = (st.exp[k] || 0) + S.wkFin.exp[k];
  st.money1 = S.money; st.ovr1 = avgOvr(S); st.rooms = Object.assign({}, S.club && S.club.rooms); st.coach = S.staff.coach || 0; st.nplayers = first(S).length;
  CM.rnd = rnd0; return st;
}

const t0 = Date.now(), out = [];
const f0 = v => Math.round(v).toLocaleString('es-ES');
console.log(`Economía · ${SEASONS} temporadas · ${REPS} partidas por estrategia\n`);
for (const [name, cfg] of Object.entries(STRATS)) {
  if (ONLY && name !== ONLY) continue;
  const acc = []; for (let i = 0; i < REPS; i++) acc.push(run(name, cfg, 1000 + i));
  const m = f => acc.reduce((s, x) => s + f(x), 0) / acc.length;
  console.log(`== ${name} — ${cfg.d}`);
  for (let s = 0; s < SEASONS; s++) {
    const xs = acc.map(x => x.seasons[s]).filter(Boolean); if (!xs.length) continue;
    const mm = f => xs.reduce((a, x) => a + f(x), 0) / xs.length;
    console.log(`  T${s + 1}: Δdinero ${f0(mm(x => x.money)).padStart(8)} · caja final ${f0(mm(x => x.end)).padStart(8)} · pos ${mm(x => x.pos).toFixed(1)} · vict ${f0(mm(x => x.win))}% · divisiones ${xs.map(x => CM.DIVS[x.div1].n).join(',')}`);
  }
  const cats = (o) => { const all = {}; acc.forEach(x => { for (const k in x[o]) all[k] = (all[k] || 0) + x[o][k] / acc.length; }); return Object.entries(all).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${f0(v / SEASONS)}`).join(' · '); };
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  for (let s = 0; s < SEASONS; s++) {
    const zs = acc.map(x => Object.values(x.snap)[s]).filter(Boolean); if (!zs.length) continue;
    const mz = f => zs.reduce((a, z) => a + f(z), 0) / zs.length;
    console.log(`  T${s + 1} oferta: medios ${CM.MEDIA[Math.round(mz(z => z.media))].n} (${f0(mz(z => z.mp))} pts) · RRPP ${mz(z => z.pr).toFixed(1)} · patrocinio medio ${f0(mz(z => avg(z.fees)))}/sem (mejor ${f0(mz(z => z.best))}) · mercado: media ${mz(z => avg(z.trOvr)).toFixed(1)} límite ${mz(z => avg(z.trLim)).toFixed(1)} · ojeador ${mz(z => z.scout).toFixed(1)} · prospectos ${f0(mz(z => z.tyLim.length))}: límite medio ${mz(z => avg(z.tyLim)).toFixed(1)} mejor ${mz(z => z.tyBest).toFixed(1)} · monstruos ${mz(z => z.monsters).toFixed(2)}`);
  }
  console.log(`  Ingresos/temporada: ${cats('inc')}`);
  console.log(`  Gastos/temporada:   ${cats('exp')}`);
  if (acc.some(x => x.cup || x.buys)) console.log(`  Torneos/temporada: jugados ${(m(x => x.cup ? x.cup.reduce((a, b) => a + b, 0) : 0) / SEASONS).toFixed(1)} · campeón ${(m(x => x.cup ? x.cup[1] : 0) / SEASONS).toFixed(1)} · 2º ${(m(x => x.cup ? x.cup[2] : 0) / SEASONS).toFixed(1)} · 3º ${(m(x => x.cup ? x.cup[3] : 0) / SEASONS).toFixed(1)} · fichajes ${m(x => x.buys || 0).toFixed(1)}`);
  console.log(`  Días en rojo ${f0(m(x => x.red))} · racha máx ${f0(m(x => x.maxRed))} · caja mínima ${f0(m(x => x.minMoney))} · ventas forzosas ${m(x => x.forced).toFixed(1)} · despidos ${m(x => x.cuts).toFixed(1)} · jugadores al final ${m(x => x.nplayers).toFixed(1)} · media ${m(x => x.ovr0).toFixed(1)}→${m(x => x.ovr1).toFixed(1)} · entrenador nv ${m(x => x.coach).toFixed(1)}`);
  console.log(`  Salas: ${JSON.stringify(acc[0].rooms)} · caja semanal (1.ª partida): ${acc[0].curve.join(' ')}\n`);
  out.push({ name, acc });
}
if (process.env.JSON_OUT) fs.writeFileSync(process.env.JSON_OUT, JSON.stringify(out));
console.log('tiempo', Math.round((Date.now() - t0) / 1000) + ' s');
