// Prueba de integración del modo online contra el Supabase real (necesita red). No va en npm test.
// Crea dos cuentas anónimas, sube los clubes, crea una liga privada, se une el segundo, la empieza y comprueba el calendario,
// las protecciones (columnas privadas, escritura directa prohibida, club imposible) y abandona.
// Uso: node tools/test_online.js   (deja una liga de prueba con nombre «zz prueba»; tools/online_cleanup.sql la borra)
const fs = require('fs'), vm = require('vm'), path = require('path');
const stores = [{}, {}]; let cur = 0;
const localStorage = { getItem: k => (k in stores[cur] ? stores[cur][k] : null), setItem: (k, v) => { stores[cur][k] = String(v); }, removeItem: k => { delete stores[cur][k]; } };
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array, Promise, fetch, localStorage, encodeURIComponent }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club', 'share', 'online'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM, ON = CM.online;
let ok = 0, bad = 0;
function t(name, cond, extra) { if (cond) { ok++; console.log('OK  ' + name + (extra ? ' — ' + extra : '')); } else { bad++; console.log('MAL ' + name + (extra ? ' — ' + extra : '')); } }
async function fails(p) { try { await p; return null; } catch (e) { return e.message || String(e); } }
const as = i => { cur = i; };

(async () => {
  const A = CM.newGame('Alfa Prueba', 'ALF', '#f0a830'), B = CM.newGame('Beta Prueba', 'BET', '#30a0f0');
  as(0); const ha = await ON.hello('ProbadorA'); t('Cuenta anónima + nick', ha && ha.nick === 'ProbadorA' && ON.sess().uid);
  const ua = await ON.upload(A); t('Subir club', ua && ua.club && ua.avg > 0, 'media ' + ua.avg);
  as(1); await ON.hello('ProbadorB'); const ub = await ON.upload(B); t('Segundo club', ub && ub.club && ub.club !== ua.club);

  // protecciones
  const cards = await fails(ON.get('clubs?select=card&limit=1'));
  t('La alineación y tácticas de los clubes no se pueden leer', !!cards, cards);
  const w = await fails(ON.token(false).then(tk => fetch(ON.URL + '/rest/v1/clubs?id=eq.' + ub.club, { method: 'PATCH', headers: { apikey: ON.KEY, Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify({ rating: 5000 }) }).then(async r => { const j = await r.json(); if (!r.ok || (Array.isArray(j) && j.length)) throw new Error(r.status + ' ' + JSON.stringify(j).slice(0, 80)); })));
  t('No se puede escribir directamente en las tablas', !!w, w);
  const cheat = JSON.parse(JSON.stringify(ON.card(B))); cheat.p.forEach(p => { p.s = p.s.map(() => 1000); });
  const ch = await fails(ON.rpc('online_save_club', { p_card: cheat }));
  t('Club imposible (todo a 100) rechazado', !!ch && /deprisa|media/.test(ch), ch);

  // liga privada
  as(0); const lg = await ON.create('zz prueba', false); t('Crear liga privada', lg && /^[A-Z2-9]{6}$/.test(lg.code), lg.code);
  as(1); const j = await ON.join(lg.code.toLowerCase()); t('Unirse con el código (minúsculas valen)', j && j.id === lg.id);
  const notOwner = await fails(ON.start(lg.id)); t('Solo el creador puede empezarla', !!notOwner, notOwner);
  as(0); await ON.start(lg.id);
  const L = await ON.league(lg.id);
  t('Liga en marcha con 2 clubes', L.lg.status === 'running' && L.ids.length === 2);
  t('Doble vuelta: 2 partidos', L.matches.length === 2 && L.matches[0].home === L.matches[1].away);
  const at = new Date(L.matches[0].at), madrid = at.toLocaleString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' });
  t('Jornada 1 a las 22:00 de Madrid', madrid === '22:00', L.matches[0].at + ' → ' + madrid);
  t('Jornada 2 al día siguiente', new Date(L.matches[1].at) - at === 86400000 || Math.abs(new Date(L.matches[1].at) - at - 86400000) <= 3600000);
  t('Mapas del pool', L.matches.every(m => ON.MAPS.includes(m.map)));
  const lv = await fails(ON.leave(lg.id)); t('No se puede abandonar una liga empezada', !!lv, lv);
  const mine = await ON.myLeagues(); t('Mis ligas la incluye', mine.some(x => x.id === lg.id));
  const tab = ON.table(L); t('Clasificación inicial', tab.length === 2 && tab.every(r => r.pts === 0));

  // liga rápida pública
  as(1); const q = await ON.quick(); t('Liga rápida (pública)', q && q.code, q.code);
  const open = await ON.openLeagues(); t('Aparece en las ligas abiertas', open.some(x => x.id === q.id));
  await ON.leave(q.id); // era la creadora: se cierra
  console.log('\nLiga de prueba:', lg.id);
  console.log(ok + ' bien, ' + bad + ' mal'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('ERROR', e.message || e); process.exit(1); });
