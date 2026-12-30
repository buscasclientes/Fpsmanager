// Junta los textos para traducir: lo recogido en pantalla (crawl.py) + los trozos de texto de las cadenas del código.
// Uso: node tools/i18n/extract.js salida.json crawl1.json [crawl2.json ...]
// Quita lo que ya está en src/js/lang_en.js, los nombres propios (nicks, equipos) y lo que no lleva letras.
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '../../src/js');
const [out, ...crawls] = process.argv.slice(2);
const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js') && !/^lang_|^i18n/.test(f));
const code = files.map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n');
const tpl = s => s.replace(/\d+(?:[.,]\d+)*/g, '{n}');
// nombres propios que no se traducen
const names = new Set();
const data = fs.readFileSync(path.join(SRC, 'data.js'), 'utf8');
for (const m of data.matchAll(/var (?:ST|SA|SB) = \[([^\]]*)\]/g)) for (const x of m[1].matchAll(/'([^']+)'/g)) names.add(x[1].toLowerCase());
for (const m of code.matchAll(/TEAM_NAMES\s*=\s*\[([\s\S]*?)\]/g)) for (const x of m[1].matchAll(/'([^']+)'/g)) names.add(x[1].toLowerCase());
const keep = new Set(), full = new Set();
const ES = /[áéíóúñ¿¡]|\b(de|del|la|las|el|los|que|en|con|para|por|un|una|al|se|tu|tus|sin|más|día|hoy|ya|y|o|no|es|son|su|sus|lo|le|les|cada|hasta|desde|todo|todos|equipo|partido|jugador|jugadores|ronda|liga|mapa)\b/i;
function add(t) {
  t = String(t).replace(/\s+/g, ' ').trim();
  if (!t || t.length < 2 || !/[A-Za-zÁ-ú]{2}/.test(t)) return;
  if (names.has(t.toLowerCase())) return;
  if (/^[A-Z0-9 .\-_]{1,6}$/.test(t) && !/^(PUN|RAP|LEC|EQP|LID|PER|CTL|DET|MOV)$/.test(t)) return; // siglas y códigos
  if (/^(https?:|#|\.|[a-z]+-[a-z-]+$)/.test(t)) return;                                     // urls, clases css
  if (!ES.test(t) && !/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+$/.test(t)) return;                         // inglés o código
  keep.add(t); return t;
}
let n0 = 0; const num = s => { n0 = 0; return s.replace(/\d+(?:[.,]\d+)*/g, () => '{' + (n0++) + '}'); };
// 1) pantalla
for (const f of crawls) for (const t of JSON.parse(fs.readFileSync(f, 'utf8'))) { const k = add(t); if (k) full.add(num(k)); }
const fromCrawl = new Set(keep);
// 2) cadenas del código: trozos de texto entre etiquetas HTML
for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
  const s = (m[1] != null ? m[1] : m[2]).replace(/\\'/g, "'").replace(/\\"/g, '"');
  if (!/[a-záéíóúñ]{3}/i.test(s) || /^[\w.-]+$/.test(s) && !/[áéíóúñ]/.test(s) && s.length < 4) continue;
  if (/^[a-z][\w-]*(\s[a-z][\w-]*)*$/.test(s) && !ES.test(s)) continue; // nombres de clase, claves
  for (const part of s.split(/<[^>]*>/)) add(part.replace(/&nbsp;/g, ' '));
}
// quitar lo ya traducido (src/js/lang_en.js: CM.i18n.add({...}) y CM.i18n.addFrag({...}), un objeto JSON por línea)
const have = {};
try { for (const line of fs.readFileSync(path.join(SRC, 'lang_en.js'), 'utf8').split('\n')) { const m = /^CM\.i18n\.(?:add|addFrag)\((\{.*\})\);$/.exec(line); if (m) Object.assign(have, JSON.parse(m[1])); } } catch (e) {}
const F = [...full].filter(t => !(t in have)).sort();
const fullSet = new Set(full);
const R = [...keep].filter(t => !fromCrawl.has(t) && !fullSet.has(num(t)) && !(t in have) && t.length >= 4).sort();
fs.writeFileSync(out, JSON.stringify({ full: F, frag: R }, null, 0));
console.log(F.length, 'frases de pantalla y', R.length, 'trozos del código por traducir');
