// Junta las traducciones (archivos {español: inglés}) en src/js/lang_en.js, comprobando los marcadores {n}.
// Uso: node tools/i18n/merge.js full a.en.json b.en.json ... [frag c.en.json ...]
//   «full» = frases enteras de pantalla (CM.i18n.add); «frag» = trozos del código (CM.i18n.addFrag).
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '../../src/js/lang_en.js');
const cur = { add: {}, addFrag: {} };
if (fs.existsSync(OUT)) for (const line of fs.readFileSync(OUT, 'utf8').split('\n')) {
  const m = /^CM\.i18n\.(add|addFrag)\((\{.*\})\);$/.exec(line); if (m) Object.assign(cur[m[1]], JSON.parse(m[2]));
}
let mode = 'add', bad = 0, n = 0;
const ph = s => (String(s).match(/\{\d+\}/g) || []).sort().join(',');
for (const a of process.argv.slice(2)) {
  if (a === 'full') { mode = 'add'; continue; }
  if (a === 'frag') { mode = 'addFrag'; continue; }
  const o = JSON.parse(fs.readFileSync(a, 'utf8'));
  for (const [k, v] of Object.entries(o)) {
    if (typeof v !== 'string' || !v.trim()) { bad++; continue; }
    if (ph(k) !== ph(v)) { console.warn('marcadores distintos:', k, '→', v); bad++; continue; }
    if (k === v) continue; // sin cambios: no hace falta guardarlo
    cur[mode][k] = v; n++;
  }
}
const lines = ['/* Diccionario español → inglés (lo usa src/js/i18n.js). Lo genera tools/i18n/merge.js: no editar a mano las líneas largas,', '   añadir o corregir con un archivo {"español": "inglés"} y volver a ejecutar merge.js. Un objeto JSON por línea. */'];
for (const kind of ['add', 'addFrag']) {
  const keys = Object.keys(cur[kind]).sort();
  for (let i = 0; i < keys.length; i += 150) {
    const o = {}; keys.slice(i, i + 150).forEach(k => { o[k] = cur[kind][k]; });
    lines.push('CM.i18n.' + kind + '(' + JSON.stringify(o) + ');');
  }
}
fs.writeFileSync(OUT, lines.join('\n') + '\n');
console.log('lang_en.js:', Object.keys(cur.add).length, 'frases y', Object.keys(cur.addFrag).length, 'trozos;', n, 'añadidas,', bad, 'descartadas');
