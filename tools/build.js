// Empaqueta src/ en un único HTML autocontenido: dist/index.html
// Uso: node tools/build.js
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '../src'), out = path.join(__dirname, '../dist');
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, f) => /^https?:/.test(f) ? m : '<style>\n' + fs.readFileSync(path.join(src, f), 'utf8') + '\n</style>');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, f) => '<script>\n' + fs.readFileSync(path.join(src, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
