// Sesiones de entrenamiento en tiempo real: empezar, terminar, ganancias, energía y trampas.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM;
let ok = 0, bad = 0;
function t(name, cond, extra) { if (cond) { ok++; console.log('OK  ' + name + (extra ? ' — ' + extra : '')); } else { bad++; console.log('MAL ' + name + (extra ? ' — ' + extra : '')); } }
function fresh() { const S = CM.newGame('Test', 'TST', '#f0a830'); S.money = 1e6; return S; }
const S = fresh(), P = CM.teamPlayers(S, S.userId).filter(p => !p.academy), p = P[0], q = P[1];
CM.SKILL_KEYS.forEach(k => { p.sk[k] = 40; p.lim[k] = 99; p.prog[k] = 0; q.sk[k] = 40; q.lim[k] = 99; q.prog[k] = 0; });
p.en = 100; q.en = 100;
const T0 = 1e12;
t('Sala sin construir: no deja', !!CM.startSession(S, p.id, 'mental', 'det', 'normal', T0));
t('Habilidad de otra sala: no deja', !!CM.startSession(S, p.id, 'aimlab', 'gs', 'normal', T0));
const est = CM.sessPoints(S, p, 'aimlab', 'aim', 'normal');
t('Empieza sesión normal en la sala de puntería', CM.startSession(S, p.id, 'aimlab', 'aim', 'normal', T0) === null, est + ' puntos previstos');
t('Gasta energía al empezar', p.en === 88, 'energía ' + p.en);
t('No deja dos sesiones a la vez', !!CM.startSession(S, p.id, 'aimlab', 'hand', 'light', T0));
t('Antes de tiempo no da nada', CM.checkSessions(S, T0 + 19 * 60000).length === 0 && p.prog.aim === 0);
const r = CM.checkSessions(S, T0 + 20 * 60000 + 1);
t('Al terminar suma los puntos', r.length === 1 && Math.abs((p.sk.aim - 40) * 100 + p.prog.aim - est) < 0.01, 'puntería ' + p.sk.aim + ' + ' + Math.round(p.prog.aim) + '%');
t('La sesión desaparece al terminar', !S.sess[p.id]);
const hard = CM.sessPoints(S, q, 'aimlab', 'aim', 'hard'), light = CM.sessPoints(S, q, 'aimlab', 'aim', 'light');
t('Intensa da más que suave', hard > light * 2, light + ' / ' + hard);
q.en = 15; t('Sin energía no deja la intensa', !!CM.startSession(S, q.id, 'aimlab', 'aim', 'hard', T0));
q.en = 100;
// sala llena
const cap = CM.roomCap(S, 'aimlab'); let n = 0;
P.forEach(x => { x.en = 100; if (!CM.startSession(S, x.id, 'aimlab', 'aim', 'light', T0)) n++; });
t('Respeta los puestos de la sala', n === cap, n + '/' + cap);
// trampas en la partida guardada
Object.keys(S.sess).forEach(id => { S.sess[id].end = S.sess[id].start + 1000; S.sess[id].pts = 99999; });
const d = CM.sanitizeSave(JSON.parse(JSON.stringify(S)));
const any = Object.values(d.sess)[0];
t('Guardado trucado: duración restaurada', any && any.end - any.start === 10 * 60000);
t('Guardado trucado: puntos limitados', any && any.pts < 2000, any && any.pts);
d.sess['no-existe'] = { k: 'aimlab', sk: 'aim', int: 'normal', pts: 50, start: 1, end: 2 };
t('Guardado trucado: jugador inventado fuera', !CM.sanitizeSave(JSON.parse(JSON.stringify(d))).sess['no-existe']);
// reloj hacia atrás no adelanta nada
const S2 = fresh(), z = CM.teamPlayers(S2, S2.userId).filter(p => !p.academy)[0]; z.en = 100;
CM.startSession(S2, z.id, 'aimlab', 'aim', 'normal', T0);
t('Reloj atrasado: no termina', CM.checkSessions(S2, T0 - 1e7).length === 0);
// cancelar no devuelve energía
const e0 = z.en; CM.cancelSession(S2, z.id); t('Cancelar no devuelve la energía', z.en === e0 && !S2.sess[z.id]);
console.log('\n' + ok + ' bien, ' + bad + ' mal'); if (bad) process.exitCode = 1;
