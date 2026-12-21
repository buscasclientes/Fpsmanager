// Servidor de partidos del modo online. Lo lanza GitHub Actions cada 10 minutos (.github/workflows/online.yml).
// 1) arranca las ligas públicas que llevan 24 h abiertas con 4+ clubes; 2) juega los partidos cuya hora ya pasó
// con el mismo motor del juego y guarda marcador + tarjetas (para que cualquiera vea el partido) + ELO.
// Uso: FPS_SUPABASE_SECRET=... node tools/online_runner.js [--dry]
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Math, Date, JSON, Object, Array, Uint8Array, Int32Array, Promise, fetch }; ctx.globalThis = ctx; vm.createContext(ctx);
['util', 'data', 'maps', 'engine', 'game', 'club', 'share', 'online'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/js/' + f + '.js'), 'utf8'), ctx, { filename: f }));
const CM = ctx.CM, ON = CM.online;
const KEY = process.env.FPS_SUPABASE_SECRET, DRY = process.argv.includes('--dry');
const T0 = Date.now(), BUDGET = 8 * 60 * 1000; // dentro de los 10 min entre ejecuciones

async function rpc(fn, args) {
  const r = await fetch(ON.URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  const t = await r.text(); if (!r.ok) throw new Error(fn + ' ' + r.status + ' ' + t.slice(0, 200));
  return t ? JSON.parse(t) : null;
}

(async () => {
  if (!KEY) { console.error('Falta FPS_SUPABASE_SECRET'); process.exit(1); }
  const started = await rpc('online_autostart');
  if (started) console.log('Ligas públicas arrancadas:', started);
  let total = 0;
  for (;;) {
    const due = await rpc('online_due', { p_limit: 20 });
    if (!due || !due.length) break;
    for (const m of due) {
      const ch = ON.cardFor(m.card_h, m.map), ca = ON.cardFor(m.card_a, m.map);
      let sh, sa, note = null;
      if (!ch && !ca) { sh = 0; sa = 0; note = 'Ningún equipo válido'; }
      else if (!ch) { sh = 0; sa = 13; note = 'El local no tenía un equipo válido'; }
      else if (!ca) { sh = 13; sa = 0; note = 'El visitante no tenía un equipo válido'; }
      else {
        const res = ON.play(m, ch, ca); sh = res.sc[0]; sa = res.sc[1];
        if (res.plain) note = 'Tácticas no válidas: se jugó con las de serie';
      }
      console.log('Partido', m.id, m.map, sh + '-' + sa, note || '');
      if (!DRY) await rpc('online_apply_result', { p_id: m.id, p_sh: sh, p_sa: sa, p_card_h: ch, p_card_a: ca, p_note: note });
      total++;
      if (Date.now() - T0 > BUDGET) { console.log('Tiempo agotado: sigue en la próxima ejecución'); break; }
    }
    if (DRY || Date.now() - T0 > BUDGET) break;
  }
  console.log('Partidos jugados:', total, 'en', ((Date.now() - T0) / 1000).toFixed(1) + ' s');
})().catch(e => { console.error(e.message || e); process.exit(1); });
