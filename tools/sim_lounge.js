// ¿Cuánto aporta la zona de descanso? Juega una temporada con cargas muy altas para cada nivel de la sala (0–4)
// y mide energía (media y al jugar la liga), forma, sobrecargas, días parados, puntos de skill y victorias.
// node tools/sim_lounge.js [repeticiones=6] [temporadas=1]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array, Float32Array }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM;
const REPS = +process.argv[2] || 6, SEASONS = +process.argv[3] || 1, PHYSIO = +(process.env.PHYSIO || 0);
const first = S => CM.teamPlayers(S, S.userId).filter(p => !p.academy);
const skSum = S => first(S).reduce((s, p) => s + CM.SKILL_KEYS.reduce((a, k) => a + p.sk[k], 0), 0);
let SS;
function rest(p) { if (p.act === 'train') { p._room = p.room; p._focus = p.focus; } p.act = 'rest'; p.room = null; }
function train(p) { if (p.act !== 'train' && p._room) CM.assignRoom(SS, p.id, p._room, p._focus); }
const INT = {
  normal: p => { train(p); p.int = 'normal'; },
  intensa: p => { train(p); p.int = 'hard'; },
  gestion: p => { const e = CM.enOf(p); if (e < 35) rest(p); else { train(p); p.int = e >= 55 ? 'hard' : 'normal'; } }
};
const STRATS = {
  'Intensa': { int: 'intensa' },
  'Intensa+PCW': { int: 'intensa', scrim: 1 },
  'Intensa+PCW+interna': { int: 'intensa', scrim: 1, il: 1 },
  'Normal+PCW+interna': { int: 'normal', scrim: 1, il: 1 },
  'Gestión+PCW+interna': { int: 'gestion', scrim: 1, il: 1 },
  'Intensa+todo+amist.': { int: 'intensa', scrim: 1, il: 1, fr: 1 }
};
function run(cfg, L, seed) {
  const rnd0 = CM.rnd; CM.rnd = CM.seeded(seed);
  const S = CM.newGame('Sim', 'SIM'); SS = S; S.money = 1e7; S.club.rooms.lounge = L; if (PHYSIO) S.staff.physio = PHYSIO;
  const st = { sk0: skSum(S), en: 0, n: 0, enL: 0, nL: 0, fm: 0, inj: 0, injD: 0, w: 0, g: 0, pen: 0, low: 0 };
  const s0 = S.season;
  while (S.season < s0 + SEASONS) {
    first(S).forEach(p => { if (!p.inj) INT[cfg.int](p); });
    if (cfg.il) CM.playInternal(S, 3);
    if (cfg.fr) { const ids = first(S).map(p => p.id); for (let i = 0; i < 2; i++) try { CM.playCustom(S, ids.slice(0, 2), ids.slice(2, 4), 'aim'); } catch (e) {} }
    if (cfg.scrim) { const M = CM.createMatch(S, S.userId, CM.scrimOpponent(S)); M.simulateRest(); CM.applyMatch(S, M, 'scrim'); }
    if (CM.matchPending(S)) {
      const lu = CM.lineupPlayers(S, S.userId).slice(0, 5);
      lu.forEach(p => { st.enL += CM.enOf(p); st.nL++; st.pen += Math.min(0, CM.condMult(p)); });
      const f = CM.userFixture(S); const M = CM.createMatch(S, f.h, f.a); M.simulateRest(); CM.recordLeagueMatch(S, f, M); CM.applyMatch(S, M, 'league'); st.g++; if (M.winner === (M.teams[0].user ? 0 : 1)) st.w++;
    }
    const season = S.season, skB = skSum(S);
    const inj0 = first(S).filter(p => p.inj).length;
    const r = CM.advanceDay(S); if (r.blocked) { console.log('BLOQUEADO', r.blocked); break; }
    if (S.season !== season) { st.skEnd = (st.skEnd || 0) + skB - st.sk0; st.sk0 = skSum(S); continue; }
    st.inj += Math.max(0, first(S).filter(p => p.inj).length - inj0);
    first(S).forEach(p => { st.en += CM.enOf(p); st.fm += CM.fmOf(p); st.n++; if (p.inj) st.injD++; if (CM.enOf(p) < 30) st.low++; });
  }
  st.sk = st.skEnd || 0; CM.rnd = rnd0; return st;
}
const pad = (v, n) => String(v).padStart(n);
if (!process.env.NOHEAD) console.log(`Zona de descanso · ${REPS} partidas por fila · ${SEASONS} temporada(s)${PHYSIO ? ' · fisio nv ' + PHYSIO : ''}\n`);
if (!process.env.NOHEAD) console.log('carga                | nv | energía media | al jugar liga | % días <30 | forma | sobrecargas | días parados | penaliz. liga | +skill | % vict.');
for (const name in STRATS) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue;
  for (const L of (process.env.LV || '0,1,2,3,4').split(',').map(Number)) {
    const a = []; for (let r = 0; r < REPS; r++) a.push(run(STRATS[name], L, 4242 + r * 131));
    const m = f => a.reduce((s, x) => s + f(x), 0) / a.length;
    console.log(name.padEnd(20), '|', pad(L, 2), '|', pad(m(x => x.en / x.n).toFixed(0), 8), '     |', pad(m(x => x.enL / x.nL).toFixed(0), 8), '     |', pad(m(x => x.low / x.n * 100).toFixed(0) + '%', 7), '   |', pad(m(x => x.fm / x.n).toFixed(0), 4), ' |', pad(m(x => x.inj).toFixed(1), 7), '     |', pad(m(x => x.injD / 6).toFixed(1), 7), '      |', pad((m(x => x.pen / x.nL) * 100).toFixed(1) + '%', 8), '     |', pad(m(x => x.sk).toFixed(0), 5), ' |', pad(m(x => x.w / x.g * 100).toFixed(0), 5));
  }
  console.log('');
}
