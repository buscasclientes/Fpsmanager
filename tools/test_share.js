// Pruebas de los retos entre amigos (share.js): enlace de ida y vuelta, mismo partido en los dos lados y limpieza de enlaces manipulados.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array, CompressionStream, DecompressionStream, Blob, Response, TextEncoder, TextDecoder, btoa, atob, Promise }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club', 'share'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM, SH = CM.share;
let ok = 0, bad = 0;
function t(name, cond, extra) { if (cond) { ok++; console.log('OK  ' + name + (extra ? ' — ' + extra : '')); } else { bad++; console.log('MAL ' + name + (extra ? ' — ' + extra : '')); } }
function club(n, tag) { const S = CM.newGame(n, tag, '#f0a830'); S.tac.dust2 = CM.defaultTac(); return S; }

(async () => {
  const A = club('Alfa', 'ALF'), B = club('Beta', 'BET');
  const r = SH.newChallenge(A, 'dust2');
  t('Reto: lleva 5 jugadores y la táctica de Dust II', r.a.p.length === 5 && r.a.tc.T.length > 0 && r.a.tc.CT.length > 0);
  const code = await SH.encode(r), link = SH.linkFor(r, code, 'https://x.test/');
  t('Reto: enlace comprimido y corto', code[0] === 'z' && link.length < 4000, link.length + ' caracteres');
  const L = SH.parseLink('Mira esto: ' + link + ' venga');
  t('Enlace: se reconoce dentro de un texto', L && L.kind === 'reto' && L.code === code);
  const r2 = await SH.decode(L.code);
  t('Limpieza: conserva todos los planes de la táctica', SH.cleanCard(r.a).tc.T.length === r.a.tc.T.length && SH.cleanCard(r.a).tc.CT.length === r.a.tc.CT.length, r.a.tc.T.length + ' T / ' + r.a.tc.CT.length + ' CT');
  t('Enlace: se decodifica igual (tras limpiar)', r2 && JSON.stringify(r2.a) === JSON.stringify(SH.cleanCard(r.a)) && r2.s === r.s && r2.m === 'dust2');
  const acc = SH.accept(B, r2);
  t('Aceptar: hay ganador', acc.d.sc[0] !== acc.d.sc[1] && Math.max(...acc.d.sc) >= 13 && !acc.plain, acc.d.sc.join('–'));
  const back = await SH.decode(await SH.encode(acc.d));
  const re = SH.play(back);
  t('Resultado: el retador ve el mismo partido', re.sc[0] === acc.d.sc[0] && re.sc[1] === acc.d.sc[1], re.sc.join('–'));
  const twice = SH.accept(B, r2);
  t('Aceptar dos veces con la misma alineación: mismo marcador', twice.d.sc.join() === acc.d.sc.join());
  // el visor juega ronda a ronda grabando fotogramas: mismo marcador que la simulación rápida
  const M = SH.match(back); while (!M.over) M.playRound(true);
  t('Ver el partido (con fotogramas) da el mismo marcador', M.score.join() === acc.d.sc.join());
  for (const m of SH.MAPS) { const x = SH.play(Object.assign({}, back, { m })); t('Mapa ' + m + ': se juega 5 contra 5', x.sc[0] !== x.sc[1] && !x.plain, x.sc.join('–')); }
  t('Estado de los clubes intacto (exhibición)', CM.teamPlayers(B, B.userId).every(p => p.en === 100) && B.money === 60000);
  // origen: reconoce tu propio reto
  t('Club de origen: estable y propio', SH.clubId(A) === r.o && SH.clubId(B) !== r.o);
  const S2 = CM.sanitizeSave(JSON.parse(JSON.stringify(A)));
  t('El identificador del club sobrevive al guardado', SH.clubId(S2) === r.o);
  // manipulados
  const evil = JSON.parse(JSON.stringify(r));
  evil.a.n = '<img src=x onerror=alert(1)>'; evil.a.c = 'red;background:url(x)'; evil.a.p[0].n = '"><script>'; evil.a.p[0].s = [9999, -5, 'a', 50, 50, 50, 50, 50];
  evil.a.p[1].tr = ['__proto__', 'anchor', 'nope']; evil.a.p[1].ta = { hawk: 99, constructor: 1 }; evil.a.tc.T[0].name = '<b>x</b>'; evil.a.tc.T[0]['__proto__'] = { polluted: 1 };
  const ec = SH.clean(evil);
  t('Manipulado: textos sin < > ni comillas', !/[<>"]/.test(ec.a.n + ec.a.p[0].n + ec.a.tc.T[0].name), ec.a.n + ' / ' + ec.a.p[0].n);
  t('Manipulado: color inválido → gris', ec.a.c === '#888888');
  t('Manipulado: skills acotadas', ec.a.p[0].s[0] === 1100 && ec.a.p[0].s[1] === 10 && ec.a.p[0].s[2] === 300);
  t('Manipulado: rasgos y talentos solo válidos', ec.a.p[1].tr.join() === 'anchor' && ec.a.p[1].ta.hawk === CM.TALENTS.hawk.max && !Object.keys(ec.a.p[1].ta).includes('constructor'));
  t('Manipulado: sin contaminar prototipos', ({}).polluted === undefined);
  t('Manipulado: 4 jugadores → inválido', SH.clean(Object.assign({}, r, { a: Object.assign({}, r.a, { p: r.a.p.slice(0, 4) }) })) === null);
  t('Basura: código roto → null', (await SH.decode('zAAAA')) === null && (await SH.decode('hola')) === null && SH.parseLink('https://google.com') === null);
  const broken = JSON.parse(JSON.stringify(back)); broken.a.tc.T = [{ players: [{ wps: [{ p: 'x', k: 5 }] }] }];
  const br = SH.play(SH.clean(broken));
  t('Táctica rota: se juega igual (con las de serie si hace falta)', br.sc[0] !== br.sc[1], br.sc.join('–') + (br.plain ? ' (de serie)' : ''));
  console.log('\n' + ok + ' bien, ' + bad + ' mal'); process.exit(bad ? 1 : 0);
})();
