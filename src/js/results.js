/* results.js — pantalla de final de partido con las estadísticas de los dos equipos (jugadores, equipos y rondas).
   El resumen se guarda en S.lastRes para poder volver a verlo desde "Último partido". */
(function (G) {
  'use strict';
  var CM = G.CM, E = CM.esc;
  var REASON = { bomb: 'Bomba detonada', defuse: 'Bomba desactivada', elim: 'Eliminación', elim_t: 'Eliminación', elim_ct: 'Eliminación', time: 'Tiempo agotado' };
  var BUY = { pistol: 'Pistolas', eco: 'Eco', force: 'Forzada', full: 'Completa' };

  // resumen compacto (solo datos) de un partido terminado
  CM.matchSummary = function (M, res, kind) {
    var R = Math.max(1, M.round), ut = M.teams[0].user ? 0 : M.teams[1].user ? 1 : -1;
    var teams = M.teams.map(function (tm, ti) {
      var pl = tm.players.map(function (p) {
        var s = M.stats[p.id];
        return { id: p.id, n: p.nick, k: s.k, d: s.d, a: s.a, adr: Math.round(s.dmg / R), kast: Math.round(s.kast / R * 100), hs: s.k ? Math.round(s.hs / s.k * 100) : 0, fk: s.fk, fd: s.fd, cl: s.cl, mk: s.mk, pl: s.pl, df: s.df, rt: Math.round(M.rating(p.id) * 100) / 100 };
      });
      return { name: tm.name, tag: tm.tag, color: tm.color, user: ti === ut, pl: pl };
    });
    var hist = M.history.map(function (h) { return { r: h.r, w: h.w, side: h.side, why: h.reason, t: h.tI, pT: h.planT, pC: h.planC, site: h.site || '', bT: h.buyT, bC: h.buyC }; });
    return { kind: kind, map: M.def.name, score: M.score.slice(), ut: ut, mvp: res && res.mvp ? res.mvp.nick : null, teams: teams, hist: hist, day: null };
  };

  function teamAgg(D, ti) {
    var t = D.teams[ti], o = { k: 0, d: 0, a: 0, adr: 0, hs: 0, hsN: 0, fk: 0, cl: 0, mk: 0, pl: 0, df: 0 };
    t.pl.forEach(function (p) { o.k += p.k; o.d += p.d; o.a += p.a; o.adr += p.adr; o.hs += p.hs * p.k / 100; o.fk += p.fk; o.cl += p.cl; o.mk += p.mk; o.pl += p.pl; o.df += p.df; });
    o.hs = o.k ? Math.round(o.hs / o.k * 100) : 0;
    var tw = 0, cw = 0, pistol = 0, eco = 0, boom = 0;
    D.hist.forEach(function (h) {
      if (h.w !== ti) return;
      if (h.side === 'T') tw++; else cw++;
      var mineBuy = h.t === ti ? h.bT : h.bC, theirBuy = h.t === ti ? h.bC : h.bT;
      if (mineBuy === 'pistol') pistol++;
      if ((mineBuy === 'eco' || mineBuy === 'force') && theirBuy === 'full') eco++;
      if (h.why === 'bomb') boom++;
    });
    o.tw = tw; o.cw = cw; o.pistol = pistol; o.eco = eco; o.boom = boom;
    return o;
  }
  function rtCls(v) { return v >= 1.1 ? 'pos' : v < 0.9 ? 'neg' : ''; }

  CM.resultsHtml = function (D, tab, open) {
    tab = tab || 'players';
    var won = D.ut >= 0 && D.score[D.ut] > D.score[1 - D.ut];
    var h = '<div class="res"><div class="kicker">' + (D.kind === 'league' ? 'Liga' : D.kind === 'scrim' ? 'Scrim' : 'Partido') + ' · ' + E(D.map) + '</div>' +
      '<div class="final ' + (D.ut < 0 ? '' : won ? 'win' : 'loss') + '"><span>' + E(D.teams[0].tag) + '</span><b>' + D.score[0] + ' – ' + D.score[1] + '</b><span>' + E(D.teams[1].tag) + '</span></div>' +
      '<p class="center">' + (D.ut < 0 ? '' : won ? '¡Victoria!' : 'Derrota') + (D.mvp ? ' · MVP: <b>' + E(D.mvp) + '</b>' : '') + '</p>';
    h += '<div class="seg rs-tabs">' + [['players', 'Jugadores'], ['teams', 'Equipos'], ['rounds', 'Rondas']].map(function (t) { return '<button data-act="rs-tab" data-v="' + t[0] + '" data-rt="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
    if (tab === 'players') {
      D.teams.forEach(function (t, ti) {
        var pl = t.pl.slice().sort(function (a, b) { return b.rt - a.rt; });
        h += '<div class="rs-team" style="--tc:' + E(t.color || '#888') + '"><div class="rs-th"><i></i><b>' + E(t.name) + '</b><span>' + D.score[ti] + '</span></div>';
        h += '<div class="rs-row rs-head"><span>Jugador</span><span>K</span><span>D</span><span>A</span><span>ADR</span><span>Rt</span></div>';
        pl.forEach(function (p) {
          var isOpen = open === p.id;
          h += '<div class="rs-row' + (isOpen ? ' open' : '') + '" data-act="rs-pl" data-id="' + E(p.id) + '" role="button" tabindex="0"><span class="nk">' + E(p.n) + (D.mvp === p.n ? ' <em class="mvp">MVP</em>' : '') + '</span><span>' + p.k + '</span><span>' + p.d + '</span><span>' + p.a + '</span><span>' + p.adr + '</span><span class="' + rtCls(p.rt) + '">' + p.rt.toFixed(2) + '</span></div>';
          if (isOpen) h += '<div class="rs-det">' + [['KAST', p.kast + '%'], ['HS', p.hs + '%'], ['+/−', (p.k - p.d > 0 ? '+' : '') + (p.k - p.d)], ['1ª baja', p.fk], ['1ª muerte', p.fd], ['Clutches', p.cl], ['Rondas 3+ bajas', p.mk], ['Plantas', p.pl], ['Desactivas', p.df]].map(function (x) { return '<span><small>' + x[0] + '</small><b>' + x[1] + '</b></span>'; }).join('') + '</div>';
        });
        h += '</div>';
      });
      h += '<p class="tiny muted">Toca un jugador para ver todas sus estadísticas. Rt = rating (1,00 es la media).</p>';
    } else if (tab === 'teams') {
      var A = teamAgg(D, 0), B = teamAgg(D, 1);
      var rows = [['Bajas', 'k'], ['Asistencias', 'a'], ['Daño por ronda (los 5)', 'adr'], ['% headshot', 'hs', '%'], ['Primeras bajas', 'fk'], ['Clutches ganados', 'cl'], ['Rondas de 3+ bajas', 'mk'], ['Rondas ganadas de T', 'tw'], ['Rondas ganadas de CT', 'cw'], ['Rondas de pistolas', 'pistol'], ['Ganadas sin comprar (eco/forzada)', 'eco'], ['Bombas plantadas', 'pl'], ['Bombas detonadas', 'boom'], ['Desactivaciones', 'df']];
      h += '<div class="rs-cmp"><div class="rs-ch"><b style="color:' + E(D.teams[0].color) + '">' + E(D.teams[0].tag) + '</b><span></span><b style="color:' + E(D.teams[1].color) + '">' + E(D.teams[1].tag) + '</b></div>';
      rows.forEach(function (r) {
        var a = A[r[1]], b = B[r[1]], t = Math.max(1, a + b), pa = a / t * 100;
        h += '<div class="rs-c"><small>' + r[0] + '</small><div class="rs-cv"><b class="' + (a > b ? 'hi' : '') + '">' + a + (r[2] || '') + '</b><span class="rs-cb"><u style="width:' + pa.toFixed(1) + '%;background:' + E(D.teams[0].color) + '"></u><u style="width:' + (100 - pa).toFixed(1) + '%;background:' + E(D.teams[1].color) + '"></u></span><b class="' + (b > a ? 'hi' : '') + '">' + b + (r[2] || '') + '</b></div></div>';
      });
      h += '</div>';
    } else {
      h += '<div class="rs-rounds">' + D.hist.map(function (x) {
        var w = D.teams[x.w], mine = D.ut >= 0 ? (x.w === D.ut ? 'w' : 'l') : '';
        return '<div class="rs-r ' + mine + '"><b>R' + x.r + '</b><span class="rs-rw" style="color:' + E(w.color) + '">' + E(w.tag) + ' <small>' + x.side + '</small></span><span class="rs-rr">' + (REASON[x.why] || x.why) + (x.site && x.why !== 'elim' ? ' en ' + E(x.site) : '') + '<small>' + E(D.teams[x.t].tag) + ' T: ' + E(x.pT) + ' (' + (BUY[x.bT] || x.bT) + ') · ' + E(D.teams[1 - x.t].tag) + ' CT: ' + E(x.pC) + ' (' + (BUY[x.bC] || x.bC) + ')</small></span></div>';
      }).join('') + '</div>';
    }
    return h + '</div>';
  };

  // guardado: el resumen es solo para mostrar; se limpia por si el archivo viene trucado
  function num(v, a, b) { v = +v; return isFinite(v) ? Math.max(a, Math.min(b, v)) : 0; }
  CM.cleanSummary = function (D) {
    if (!D || typeof D !== 'object' || !Array.isArray(D.teams) || D.teams.length !== 2 || !Array.isArray(D.hist)) return null;
    try {
      return {
        kind: ['league', 'scrim'].indexOf(D.kind) >= 0 ? D.kind : 'scrim', map: String(D.map || 'Dust II').slice(0, 30), score: [num(D.score && D.score[0], 0, 99), num(D.score && D.score[1], 0, 99)], ut: [0, 1].indexOf(D.ut) >= 0 ? D.ut : -1, mvp: D.mvp ? String(D.mvp).slice(0, 30) : null,
        teams: D.teams.map(function (t) { return { name: String(t.name || '').slice(0, 40), tag: String(t.tag || '').slice(0, 8), color: /^#[0-9a-f]{3,8}$/i.test(t.color) ? t.color : '#888888', user: !!t.user, pl: (Array.isArray(t.pl) ? t.pl : []).slice(0, 5).map(function (p) { var o = { id: String(p.id || '').slice(0, 40), n: String(p.n || '').slice(0, 30), rt: num(p.rt, 0, 9) }; ['k', 'd', 'a', 'adr', 'kast', 'hs', 'fk', 'fd', 'cl', 'mk', 'pl', 'df'].forEach(function (k) { o[k] = Math.round(num(p[k], 0, 999)); }); return o; }) }; }),
        hist: D.hist.slice(0, 60).map(function (x) { return { r: num(x.r, 1, 99), w: x.w === 1 ? 1 : 0, side: x.side === 'T' ? 'T' : 'CT', why: REASON[x.why] ? x.why : 'elim', t: x.t === 1 ? 1 : 0, pT: String(x.pT || '').slice(0, 40), pC: String(x.pC || '').slice(0, 40), site: x.site === 'A' || x.site === 'B' ? x.site : '', bT: BUY[x.bT] ? x.bT : 'full', bC: BUY[x.bC] ? x.bC : 'full' }; })
      };
    } catch (e) { return null; }
  };
  var san = CM.sanitizeSave; if (san) CM.sanitizeSave = function (d) { d = san(d); d.lastRes = CM.cleanSummary(d.lastRes); return d; };

  // acciones de la pantalla
  var view = { tab: 'players', open: null };
  function host() { return document.querySelector('#overlay .ov-host') || document.querySelector('#modal .sheet .rs-wrap'); }
  function redraw() {
    var S = CM.UI.x.S(), D = CM._resView || (S && S.lastRes); if (!D) return;
    var ov = document.querySelector('#overlay.on .ov-host');
    if (ov && ov.querySelector('.res')) { var btn = ov.querySelector('[data-act=res-ok]'); var keep = btn ? btn.outerHTML : ''; ov.innerHTML = CM.resultsHtml(D, view.tab, view.open).replace(/<\/div>$/, keep + '</div>'); return; }
    var w = document.querySelector('#modal .rs-wrap'); if (w) w.innerHTML = CM.resultsHtml(D, view.tab, view.open);
  }
  CM.UIX = CM.UIX || {};
  CM.UIX['rs-tab'] = function (el) { view.tab = el.dataset.v; view.open = null; redraw(); };
  CM.UIX['rs-pl'] = function (el, id) { view.open = view.open === id ? null : id; redraw(); };
  CM.UIX['last-match'] = function () {
    var S = CM.UI.x.S(); if (!S.lastRes) { CM.toast('Aún no has jugado ningún partido.'); return; }
    CM._resView = null; view.tab = 'players'; view.open = null;
    CM.UI.x.modal('<div class="rs-wrap">' + CM.resultsHtml(S.lastRes, 'players') + '</div>', 'rsm');
  };
  CM.resultsReset = function (D) { CM._resView = D; view.tab = 'players'; view.open = null; };
})(typeof window !== 'undefined' ? window : globalThis);
