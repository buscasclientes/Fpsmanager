// Simula una temporada completa (28 días, 14 partidos de liga) con distintas formas de llevar el club
// y mide cuánto mejora el primer equipo, de dónde sale la mejora (entrenamiento, partidos, scrims,
// liga interna, sesiones) y qué pasa con la clasificación, el dinero, la energía y la forma.
// node tools/sim_season.js [repeticiones=6] [temporadas=1] [estrategia]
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

// ---------------------------------------------------------------- estrategias (lo que haría un usuario)
const STRATS = {
  'solo partidos': { int: 'nada', d: 'Nadie entrena: solo juega la liga (mide lo que dan los partidos)' },
  'sin tocar nada': { int: null, d: 'Deja todo como viene (salas iniciales, Normal)' },
  'suave': { int: 'suave', d: 'Todos en Suave' },
  'intensa siempre': { int: 'intensa', d: 'Todos en Intensa sin mirar la energía' },
  'gestionado': { int: 'gestion', d: 'Intensa ≥55 de energía, Normal 35-55, descanso <35' },
  '+ scrim diario': { int: 'gestion', scrim: 1, d: 'Gestionado + un scrim al día' },
  '+ liga interna': { int: 'gestion', il: 1, d: 'Gestionado + liga interna 3v3 al día' },
  '+ 2 sesiones/día': { int: 'gestion', sess: 2, d: 'Gestionado + 2 sesiones Normal por jugador y día' },
  'inversor': { int: 'gestion', invest: 1, d: 'Gestionado + construye salas y ficha entrenador' },
  'streamer (2 jug.)': { int: 'gestion', stream: 2, d: 'Gestionado, los 2 peores en stream' },
  'todo a la vez': { int: 'gestion', invest: 1, scrim: 1, il: 1, sess: 2, tal: 1, d: 'Inversor + scrim + interna + sesiones + talentos' },
  'todo + intensa': { int: 'intensa', invest: 1, scrim: 1, il: 1, sess: 2, tal: 1, d: 'Igual pero en Intensa siempre' }
};

function run(name, cfg, seed) {
  const rnd0 = CM.rnd; CM.rnd = CM.seeded(seed);
  const S = CM.newGame('Sim', 'SIM'); SS = S;
  const st = { sk0: skSum(S), ovr0: avgOvr(S), st0: avgStars(S), lvl0: first(S).reduce((s, p) => s + p.lvl, 0), src: { entreno: 0, liga: 0, scrim: 0, interna: 0, sesiones: 0, declive: 0 }, w: 0, g: 0, en: 0, fm: 0, n: 0, inj: 0, money0: S.money, pos: [] };
  const streamers = cfg.stream ? first(S).sort((a, b) => CM.totalSkill(a) - CM.totalSkill(b)).slice(0, cfg.stream).map(p => p.id) : [];
  streamers.forEach(id => { const p = S.players[id]; rest(p); p.act = 'stream'; });
  const s0 = S.season;
  const delta = (k, f) => { const a = skSum(S); f(); st.src[k] += skSum(S) - a; };
  while (S.season < s0 + SEASONS) {
    if (cfg.invest && S.day % 7 === 1) invest(S);
    if (cfg.int) first(S).forEach(p => { if (p.inj || streamers.includes(p.id)) return; INT[cfg.int](p); });
    if (cfg.sess) delta('sesiones', () => sessions(S, cfg.sess));
    if (cfg.il) delta('interna', () => CM.playInternal(S, 3));
    if (cfg.scrim) delta('scrim', () => scrim(S));
    if (CM.matchPending(S)) delta('liga', () => { const f = CM.userFixture(S); const M = CM.createMatch(S, f.h, f.a); M.simulateRest(); CM.recordLeagueMatch(S, f, M); CM.applyMatch(S, M, 'league'); st.g++; if (M.winner === (M.teams[0].user ? 0 : 1)) st.w++; });
    if (cfg.tal) talents(S);
    const inj0 = first(S).filter(p => p.inj).length, season = S.season;
    if (S.day === CM.SEASON_DAYS) st.pos.push(CM.sortedTable(S).indexOf(S.userId) + 1);
    // entrenamiento del día (y el declive por edad, que va dentro de advanceDay: lo separamos)
    const before = {}; first(S).forEach(p => before[p.id] = K().reduce((a, k) => a + p.sk[k], 0));
    const trainedBefore = first(S).map(p => [p, p.act]);
    const r = CM.advanceDay(S); if (r.blocked) { console.log('BLOQUEADO', r.blocked); break; }
    let g = 0; (r.gained || []).forEach(x => { const p = first(S).find(q => q.nick === x[0]); if (p) g += x[2]; });
    let tot = 0; first(S).forEach(p => { if (before[p.id] != null) tot += K().reduce((a, k) => a + p.sk[k], 0) - before[p.id]; });
    st.src.entreno += g; st.src.declive += tot - g;
    st.inj += Math.max(0, first(S).filter(p => p.inj).length - inj0);
    first(S).forEach(p => { if (streamers.includes(p.id)) return; st.en += CM.enOf(p); st.fm += CM.fmOf(p); st.n++; });
  }
  st.sk1 = skSum(S); st.ovr1 = avgOvr(S); st.st1 = avgStars(S); st.lvl1 = first(S).reduce((s, p) => s + p.lvl, 0); st.money1 = S.money; st.div = CM.DIVS[S.league.div].n;
  CM.rnd = rnd0; return st;
}

const t0 = Date.now(), rows = [];
console.log(`Temporada${SEASONS > 1 ? 's: ' + SEASONS : ' completa'} · ${REPS} partidas por estrategia (mismas plantillas iniciales en cada estrategia)\n`);
for (const name in STRATS) {
  if (ONLY && name !== ONLY) continue;
  const acc = []; for (let r = 0; r < REPS; r++) acc.push(run(name, STRATS[name], 1000 + r * 77));
  const m = f => acc.reduce((s, x) => s + f(x), 0) / acc.length;
  rows.push({ name, d: STRATS[name].d, sk: m(x => x.sk1 - x.sk0), ovr0: m(x => x.ovr0), ovr: m(x => x.ovr1 - x.ovr0), st: m(x => x.st1 - x.st0), lvl: m(x => x.lvl1 - x.lvl0) / 6,
    src: Object.fromEntries(Object.keys(acc[0].src).map(k => [k, m(x => x.src[k])])), win: m(x => x.w / x.g * 100), pos: m(x => x.pos.reduce((a, b) => a + b, 0) / x.pos.length),
    asc: acc.filter(x => x.pos[x.pos.length - 1] <= 2).length / acc.length * 100, money: m(x => x.money1 - x.money0), en: m(x => x.en / x.n), fm: m(x => x.fm / x.n), inj: m(x => x.inj) });
}
const pad = (s, n) => String(s).padStart(n), f0 = v => v.toFixed(0), f1 = v => v.toFixed(1);
console.log('estrategia          | +puntos skill (equipo) | media jug. | estrellas | niv./jug | entreno liga scrim intern. sesión declive | % vict. | pos. | asciende | dinero    | energía forma | sobrecargas');
rows.forEach(r => console.log(r.name.padEnd(19), '|', pad(f0(r.sk), 10), '            |', pad('+' + f1(r.ovr), 6), '    |', pad((r.st >= 0 ? '+' : '') + r.st.toFixed(2), 7), '  |', pad(f1(r.lvl), 5), '   |',
  pad(f0(r.src.entreno), 6), pad(f0(r.src.liga), 5), pad(f0(r.src.scrim), 5), pad(f0(r.src.interna), 6), pad(f0(r.src.sesiones), 6), pad(f0(r.src.declive), 7), ' |', pad(f0(r.win), 5), '  |', pad(f1(r.pos), 4), ' |', pad(f0(r.asc) + '%', 6), '   |', pad(f0(r.money), 8), ' |', pad(f0(r.en), 5), pad(f0(r.fm), 6), ' |', pad(f1(r.inj), 6)));
console.log('\nMedia inicial de los jugadores:', f1(rows[0].ovr0), '· 6 jugadores × 8 skills · tiempo', ((Date.now() - t0) / 1000).toFixed(0), 's');
if (process.env.JSON_OUT) fs.writeFileSync(process.env.JSON_OUT, JSON.stringify(rows, null, 1));
