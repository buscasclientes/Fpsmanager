// Empaqueta src/ en un único HTML autocontenido: dist/index.html
// Uso: node tools/build.js
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '../src'), out = path.join(__dirname, '../dist');
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, f) => /^https?:/.test(f) ? m : '<style>\n' + fs.readFileSync(path.join(src, f), 'utf8') + '\n</style>');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, f) => '<script>\n' + fs.readFileSync(path.join(src, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
fs.mkdirSync(out, { recursive: true });
// versión = huella del contenido: cambia solo si cambia el juego. La app la compara con version.json para avisar de actualizaciones.
const build = require('crypto').createHash('sha1').update(html).digest('hex').slice(0, 10);
html = html.replace('__BUILD__', build);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify({ v: build }));
// archivos de la app instalable (PWA)
fs.copyFileSync(path.join(src, 'manifest.webmanifest'), path.join(out, 'manifest.webmanifest'));
fs.copyFileSync(path.join(src, 'privacidad.html'), path.join(out, 'privacidad.html')); // política de privacidad (enlazada desde Ligas online y la ayuda)
fs.writeFileSync(path.join(out, 'sw.js'), fs.readFileSync(path.join(src, 'sw.js'), 'utf8').replace(/const VERSION = '[^']*';/, "const VERSION = 'fpsm-" + build + "';"));
fs.mkdirSync(path.join(out, 'icons'), { recursive: true });
for (const f of fs.readdirSync(path.join(src, 'icons'))) fs.copyFileSync(path.join(src, 'icons', f), path.join(out, 'icons', f));
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB', 'versión', build);
