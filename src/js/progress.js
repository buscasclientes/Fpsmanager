/* progress.js — progreso de los jugadores:
   · ventana emergente con lo que ha mejorado cada jugador tras un día de entrenamiento, un partido o una sesión
   · puntos ganados en la semana (en verde) en la ficha y en la lista de la plantilla
   · reloj que termina las sesiones de entrenamiento en tiempo real aunque estés en otra pantalla */
(function (G) {
  'use strict';
  var CM = G.CM, E = CM.esc;
  function KS() { return CM.SKILL_KEYS.concat(CM.LEAD ? [CM.LEAD.k] : []); } // las 8 skills y el liderazgo
  function sk(k) { if (CM.LEAD && k === CM.LEAD.k) return CM.LEAD; return CM.SKILLS.filter(function (s) { return s.k === k; })[0] || { n: k, s: k, ic: 'star' }; }
  function mine(S) { var u = S.teams[S.userId]; return u ? u.players.map(function (id) { return S.players[id]; }).filter(Boolean) : []; }
  function weekKey(S) { return (S.season || 1) * 100 + Math.floor(((S.day || 1) - 1) / 7); }
  function pts(p, k) { return (p.sk[k] || 0) * 100 + (p.prog[k] || 0); }

  // foto de los jugadores antes de un cambio
  CM.progSnap = function (S) {
    var o = {};
    mine(S).forEach(function (p) { var q = { en: CM.enOf ? CM.enOf(p) : 100, fm: p.fm == null ? 50 : p.fm, lvl: p.lvl, p: {} }; KS().forEach(function (k) { q.p[k] = pts(p, k); }); o[p.id] = q; });
    return o;
  };
  // diferencias respecto a la foto; también acumula lo ganado en la semana
  CM.progDiff = function (S, snap) {
    var rows = [];
    mine(S).forEach(function (p) {
      var q = snap[p.id]; if (!q) return;
      var d = {}, any = false;
      KS().forEach(function (k) { var v = Math.round(pts(p, k) - q.p[k]); if (v) { d[k] = v; any = true; } });
      var en = Math.round((CM.enOf ? CM.enOf(p) : 100) - q.en), fm = Math.round((p.fm == null ? 50 : p.fm) - q.fm);
      if (any || en || fm || p.lvl !== q.lvl) rows.push({ p: p, d: d, en: en, fm: fm, lvlUp: p.lvl > q.lvl });
    });
    CM.progRecord(S, rows);
    return rows;
  };
  CM.progRecord = function (S, rows) {
    var w = weekKey(S);
    if (!S.wkg || S.wkg.w !== w) S.wkg = { w: w, g: {} };
    rows.forEach(function (r) {
      var g = S.wkg.g[r.p.id] = S.wkg.g[r.p.id] || {};
      for (var k in r.d) if (r.d[k] > 0) g[k] = (g[k] || 0) + r.d[k];
    });
  };
  // lo ganado esta semana (en puntos; 100 = +1 de skill)
  CM.wkGain = function (S, pid, k) {
    if (!S.wkg || S.wkg.w !== weekKey(S)) return 0;
    var g = S.wkg.g[pid]; if (!g) return 0;
    if (k) return g[k] || 0;
    var t = 0; for (var q in g) t += g[q]; return t;
  };
  function fmt(v) { return (v / 100).toFixed(v >= 100 ? 1 : 2).replace('.', ','); }
  CM.wkGainTxt = function (S, p, k) { var v = CM.wkGain(S, p.id, k); return v > 0 ? '<b class="up" title="Ganado esta semana">+' + fmt(v) + '</b>' : ''; };

  // guardado: limpiar el registro semanal
  function fix(S) {
    var w = S.wkg; if (!w || typeof w !== 'object' || typeof w.g !== 'object') { S.wkg = null; return S; }
    var g = {}; Object.keys(w.g).slice(0, 60).forEach(function (pid) { if (!S.players[pid]) return; var o = {}; KS().forEach(function (k) { var v = +w.g[pid][k]; if (v > 0) o[k] = Math.min(5000, Math.round(v)); }); g[pid] = o; });
    S.wkg = { w: +w.w || 0, g: g }; return S;
  }
  var san = CM.sanitizeSave; if (san) CM.sanitizeSave = function (d) { return fix(san(d)); };

  // ------------------------------------------------------------------ ventana emergente
  CM.progModal = function (S, rows, title, sub) {
    rows = rows.filter(function (r) { return Object.keys(r.d).length || r.en || r.lvlUp; });
    if (!rows.length || !CM.UI || !CM.UI.modal) return false;
    rows.sort(function (a, b) { var sa = 0, sb = 0, k; for (k in a.d) sa += a.d[k]; for (k in b.d) sb += b.d[k]; return sb - sa; });
    var h = '<div class="ch"><b>' + CM.ic('train') + E(title) + '</b>' + (sub ? '<small>' + E(sub) + '</small>' : '') + '</div><div class="pg-list">';
    rows.forEach(function (r) {
      var p = r.p, chips = '';
      // una barra por skill: se llena despacio desde el valor de antes hasta el nuevo y el número va subiendo
      Object.keys(r.d).sort(function (a, b) { return r.d[b] - r.d[a]; }).forEach(function (k) {
        var v = r.d[k], s = sk(k), to = pts(p, k), from = to - v, lim = (p.lim && p.lim[k]) || 100;
        chips += '<div class="pg-sk ' + (v > 0 ? 'up' : 'down') + '" data-from="' + from + '" data-to="' + to + '" data-lim="' + lim + '">' +
          '<span class="pg-skn">' + CM.ic(s.ic, 'sm') + s.n + '</span><span class="pg-bar" title="Avance hacia el siguiente punto"><i class="pg-old"></i><i class="pg-new"></i></span>' +
          '<span class="pg-val">' + fmt2(from) + '</span><b class="pg-d">' + (v > 0 ? '+' : '−') + fmt(Math.abs(v)) + '</b><span class="pg-lv">+1</span></div>';
      });
      var cond = (r.en ? '<span class="pg-en ' + (r.en > 0 ? 'up' : 'down') + '">Energía ' + (r.en > 0 ? '+' : '') + r.en + '</span>' : '') + (r.fm ? '<span class="pg-en ' + (r.fm > 0 ? 'up' : 'down') + '">Forma ' + (r.fm > 0 ? '+' : '') + r.fm + '</span>' : '');
      var wk = CM.wkGain(S, p.id);
      h += '<div class="pg-row">' + (CM.UI.x && CM.UI.x.av ? CM.UI.x.av(p, 40) : '') + '<div class="pg-info"><b>' + E(p.nick) + (r.lvlUp ? ' <span class="tag gold">¡sube a nivel ' + p.lvl + '!</span>' : '') + '</b>' +
        '<div class="pg-sks">' + (chips || '<span class="muted tiny">Sin mejora hoy</span>') + '</div><div class="pg-cond">' + cond + (wk ? '<span class="pg-wk">Esta semana <b>+' + fmt(wk) + '</b></span>' : '') + '</div></div></div>';
    });
    h += '</div><p class="tiny muted">Cada barra es el avance hacia el siguiente punto de la skill: lo naranja es lo que ya tenía y lo verde lo que acaba de ganar. Al llenarse, la skill sube +1. Toca la ventana para ver el resultado al momento.</p><button class="primary big" data-act="close">Vale</button>';
    CM.UI.modal(h, 'pgm');
    animate();
    return true;
  };
  function fmt2(v) { return (Math.floor(v + 1e-6) / 100).toFixed(2).replace('.', ','); } // truncado: 45,999 se ve 45,99 (aún no ha subido)
  // animación: los jugadores aparecen de uno en uno y sus barras suben despacio; al pasar un entero, destello «+1»
  var ROW_GAP = 650, DUR = 1700;
  function animate() {
    var m = document.querySelector('#modal .pgm'); if (!m) return;
    var rows = Array.prototype.slice.call(m.querySelectorAll('.pg-row')), t0 = performance.now(), skip = false;
    var reduce = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rows.forEach(function (row, i) { row.style.setProperty('--d', (i * ROW_GAP) + 'ms'); row.classList.add('pg-in'); });
    m.addEventListener('click', function () { skip = true; }, { once: true });
    // la barra es el avance hacia el siguiente punto (0-100 %): si cruza un entero vuelve a empezar desde 0 tras el «+1»
    function set(el, val, done) {
      var from = +el.dataset.from, up = val >= from, cur = Math.floor(val / 100), frac = val - cur * 100;
      var base = up ? (cur === Math.floor(from / 100) ? from - cur * 100 : 0) : frac, gain = up ? frac - base : (from - val);
      el.querySelector('.pg-old').style.width = base + '%';
      el.querySelector('.pg-new').style.cssText = 'left:' + base + '%;width:' + Math.max(0, Math.min(100 - base, gain)) + '%';
      el.querySelector('.pg-val').textContent = fmt2(val);
      if (Math.floor(val / 100) > Math.floor(from / 100) && !el.classList.contains('pg-pop')) el.classList.add('pg-pop');
      if (done) el.classList.add('pg-done');
    }
    function frame(now) {
      if (!document.body.contains(m)) return;
      var all = true;
      rows.forEach(function (row, i) {
        var t = (skip || reduce) ? 1 : CM.clamp((now - t0 - i * ROW_GAP) / DUR, 0, 1), e = 1 - Math.pow(1 - t, 3);
        if (t < 1) all = false;
        Array.prototype.forEach.call(row.querySelectorAll('.pg-sk'), function (el) { var f = +el.dataset.from, to = +el.dataset.to; set(el, f + (to - f) * e, t >= 1); });
      });
      if (!all) requestAnimationFrame(frame); else rows.forEach(function (row) { row.style.setProperty('--d', '0ms'); });
    }
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------ reloj de sesiones (cada 5 s)
  var lastTick = 0;
  CM.progTick = function () {
    var S = CM.UI && CM.UI.x && CM.UI.x.S && CM.UI.x.S(); if (!S || !S.sess || !CM.checkSessions) return;
    var now = Date.now(); if (now - lastTick < 900) return; lastTick = now;
    if (!Object.keys(S.sess).length) return;
    var snap = CM.progSnap(S), done = CM.checkSessions(S, now);
    // cuenta atrás visible en el club
    Array.prototype.forEach.call(document.querySelectorAll('[data-sess-end]'), function (el) {
      var end = +el.getAttribute('data-sess-end'), start = +el.getAttribute('data-sess-start'), left = Math.max(0, end - now), pc = Math.min(100, (now - start) / Math.max(1, end - start) * 100);
      var t = el.querySelector('.ss-t'); if (t) t.textContent = Math.floor(left / 60000) + ':' + ('0' + Math.floor(left / 1000) % 60).slice(-2);
      var b = el.querySelector('.ss-b u'); if (b) b.style.width = pc.toFixed(1) + '%';
    });
    if (!done.length) return;
    var rows = CM.progDiff(S, snap);
    CM.UI.x.save();
    var modalOpen = document.getElementById('modal') && document.getElementById('modal').className === 'on';
    if (!modalOpen && !document.querySelector('#overlay.on')) {
      CM.progModal(S, rows, done.length > 1 ? 'Sesiones terminadas' : 'Sesión terminada', done.map(function (d) { return S.players[d.pid].nick + ' en ' + CM.TROOMS[d.k].n.toLowerCase(); }).join(' · '));
      CM.UI.x.render();
    } else if (CM.toast) CM.toast('Sesión terminada: ' + done.map(function (d) { return S.players[d.pid].nick + ' +' + d.pts + '% ' + sk(d.sk).s; }).join(', '), 4000);
  };
  if (typeof setInterval !== 'undefined' && typeof document !== 'undefined') setInterval(function () { try { CM.progTick(); } catch (e) { /* sin partida cargada todavía */ } }, 1000);
})(typeof window !== 'undefined' ? window : globalThis);
