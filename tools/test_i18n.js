// Pruebas de la capa de idiomas (src/js/i18n.js + src/js/lang_en.js). Uso: node tools/test_i18n.js
const path = require('path'), fs = require('fs');
let ok = 0, bad = 0;
const T = (n, c, x) => { if (c) { ok++; console.log('OK  ' + n + (x ? ' — ' + x : '')); } else { bad++; console.log('MAL ' + n + (x ? ' — ' + x : '')); } };
function load(lang) {
  for (const k of Object.keys(require.cache)) if (/src[\\/]js[\\/](i18n|lang_en)\.js$/.test(k)) delete require.cache[k];
  delete globalThis.CM;
  Object.defineProperty(globalThis, 'navigator', { value: { language: lang === 'en' ? 'en-US' : 'es-ES' }, configurable: true, writable: true });
  globalThis.localStorage = { getItem: () => null, setItem() {} };
  require('../src/js/i18n.js'); globalThis.CM = globalThis.CM; require('../src/js/lang_en.js');
  return globalThis.CM;
}
// diccionario: cada línea es JSON válido y los marcadores {n} coinciden
const lines = fs.readFileSync(path.join(__dirname, '../src/js/lang_en.js'), 'utf8').split('\n').filter(l => l.startsWith('CM.i18n.'));
let n = 0, ph = 0; const P = s => (s.match(/\{\d+\}/g) || []).sort().join();
for (const l of lines) { const o = JSON.parse(l.slice(l.indexOf('(') + 1, l.lastIndexOf(')'))); for (const [k, v] of Object.entries(o)) { n++; if (P(k) !== P(v)) ph++; } }
T('Diccionario legible', n > 3000, n + ' entradas');
T('Marcadores {n} iguales en todas las entradas', ph === 0, ph + ' distintos');
let C = load('es');
T('Navegador en español → español', C.i18n.lang === 'es');
T('En español no se cambia nada', C.t('Fichajes') === 'Fichajes' && C.t('Día 3 de 28') === 'Día 3 de 28');
C = load('en');
T('Navegador en inglés → inglés', C.i18n.lang === 'en');
T('Frase exacta', C.t('Fichajes') === 'Transfers', C.t('Fichajes'));
T('Plantilla con números', C.t('Día 3 de 28') === 'Day 3 of 28', C.t('Día 3 de 28'));
T('Espacios de los extremos', C.t('  Liga rápida ') === '  Quick league ', JSON.stringify(C.t('  Liga rápida ')));
T('Por trozos con « · »', C.t('Fichajes · Día 2 de 9') === 'Transfers · Day 2 of 9', C.t('Fichajes · Día 2 de 9'));
T('Signos en los extremos', C.t('(Fichajes)') === '(Transfers)');
T('Nombres propios se quedan', C.t('Medina') === 'Medina' && C.t('griez') === 'griez');
const x = C.t('Inscritos: ROCL, NESU + 3 invitados');
T('Frase con nombres en medio', /ROCL, NESU/.test(x) && !/invitados/.test(x), x);
T('Textos sin letras no se tocan', C.t('60.000 €') === '60.000 €');
console.log('\n' + ok + ' bien, ' + bad + ' mal'); process.exit(bad ? 1 : 0);
