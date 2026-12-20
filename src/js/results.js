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
        return { id: p.id, n: p.nick, k: s.k, d: s.d, a: s.a, adr: Math.round(s.dmg / R), kast: Math.round(s.kast / R * 100), hs: s.k ? Math.round(s.hs / s.k * 100) : 0, fk: s.fk, fd: s.fd, cl: s.cl, mk: s.mk, pl: s.pl, df: s.df, rt: Math.round(M.rating(p.id) * 100) / 100, sk: CM.SKILL_KEYS.reduce(function (o, k) { o[k] = Math.round(p.sk[k] || 0); return o; }, {}), age: p.age || 0 };
      });
      return { id: tm.id, name: tm.name, tag: tm.tag, color: tm.color, user: ti === ut, pl: pl };
    });
    var hist = M.history.map(function (h) { return { r: h.r, w: h.w, side: h.side, why: h.reason, t: h.tI, pT: h.planT, pC: h.planC, site: h.site || '', bT: h.buyT, bC: h.buyC }; });
    return { kind: kind, map: M.def.name, score: M.score.slice(), ut: ut, mvp: res && res.mvp ? res.mvp.nick : null, teams: teams, hist: hist, day: null, rid: M.rid || null };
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

  // habilidades del jugador tal y como jugó el partido (transparencia: también las del rival)
  function skillsHtml(p) {
    if (!p.sk) return '';
    var S = CM.UI && CM.UI.x && CM.UI.x.S && CM.UI.x.S(), here = S && S.players[p.id];
    var tot = 0; CM.SKILL_KEYS.forEach(function (k) { tot += p.sk[k] || 0; });
    return '<div class="rs-sk"><div class="rs-skh"><b>Habilidades</b><small>media ' + Math.round(tot / 8) + (p.age ? ' · ' + p.age + ' años' : '') + '</small></div>' + CM.SKILLS.map(function (q) {
      var v = p.sk[q.k] || 0; return '<div class="rs-skr"><span>' + CM.ic(q.ic, 'sm') + q.n + '</span><i><u style="width:' + Math.min(100, v) + '%;background:' + (v >= 75 ? '#47d18c' : v >= 55 ? '#d9b26f' : v >= 40 ? '#e89b4f' : '#ff6b6b') + '"></u></i><b>' + v + '</b></div>';
    }).join('') + (here ? '<button class="mini rs-ficha" data-act="player" data-id="' + E(p.id) + '">Ver ficha completa</button>' : '') + '</div>';
  }
  CM.resultsHtml = function (D, tab, open) {
    tab = tab || 'players';
    var won = D.ut >= 0 && D.score[D.ut] > D.score[1 - D.ut];
    var h = '<div class="res"><div class="kicker">' + (D.kind === 'league' ? 'Liga' : D.kind === 'cup' ? 'Torneo' : D.kind === 'scrim' ? 'Scrim' : 'Partido') + ' · ' + E(D.map) + '</div>' +
      '<div class="final ' + (D.ut < 0 ? '' : won ? 'win' : 'loss') + '"><span>' + E(D.teams[0].tag) + '</span><b>' + D.score[0] + ' – ' + D.score[1] + '</b><span>' + E(D.teams[1].tag) + '</span></div>' +
      '<p class="center">' + (D.ut < 0 ? '' : won ? '¡Victoria!' : 'Derrota') + (D.mvp ? ' · MVP: <b>' + E(D.mvp) + '</b>' : '') + '</p>';
    h += '<div class="seg rs-tabs">' + [['players', 'Jugadores'], ['teams', 'Equipos'], ['rounds', 'Rondas']].map(function (t) { return '<button data-act="rs-tab" data-v="' + t[0] + '" data-rt="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
    if (tab === 'players') {
      D.teams.forEach(function (t, ti) {
        var pl = t.pl.slice().sort(function (a, b) { return b.rt - a.rt; });
        var S0 = CM.UI && CM.UI.x && CM.UI.x.S && CM.UI.x.S(), canTeam = t.id && S0 && S0.teams[t.id];
        h += '<div class="rs-team" style="--tc:' + E(t.color || '#888') + '"><div class="rs-th"><i></i><b>' + E(t.name) + '</b>' + (canTeam ? '<button class="mini" data-act="team" data-id="' + E(t.id) + '">Plantilla</button>' : '') + '<span>' + D.score[ti] + '</span></div>';
        h += '<div class="rs-row rs-head"><span>Jugador</span><span>K</span><span>D</span><span>A</span><span>ADR</span><span>Rt</span></div>';
        pl.forEach(function (p) {
          var isOpen = open === p.id;
          h += '<div class="rs-row' + (isOpen ? ' open' : '') + '" data-act="rs-pl" data-id="' + E(p.id) + '" role="button" tabindex="0"><span class="nk">' + E(p.n) + (D.mvp === p.n ? ' <em class="mvp">MVP</em>' : '') + '</span><span>' + p.k + '</span><span>' + p.d + '</span><span>' + p.a + '</span><span>' + p.adr + '</span><span class="' + rtCls(p.rt) + '">' + p.rt.toFixed(2) + '</span></div>';
          if (isOpen) h += '<div class="rs-det">' + [['KAST', p.kast + '%'], ['HS', p.hs + '%'], ['+/−', (p.k - p.d > 0 ? '+' : '') + (p.k - p.d)], ['1ª baja', p.fk], ['1ª muerte', p.fd], ['Clutches', p.cl], ['Rondas 3+ bajas', p.mk], ['Plantas', p.pl], ['Desactivas', p.df]].map(function (x) { return '<span><small>' + x[0] + '</small><b>' + x[1] + '</b></span>'; }).join('') + skillsHtml(p) + '</div>';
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
      if (D.teams[0].pl[0] && D.teams[0].pl[0].sk) { // media de habilidades de cada alineación
        h += '<div class="rs-cmp"><div class="rs-ch"><b>Habilidades medias</b><small class="muted">de los 5 que jugaron</small></div>';
        CM.SKILLS.forEach(function (q) {
          var av = D.teams.map(function (t) { return Math.round(t.pl.reduce(function (x, p) { return x + ((p.sk && p.sk[q.k]) || 0); }, 0) / Math.max(1, t.pl.length)); }), a = av[0], b = av[1], pa = a / Math.max(1, a + b) * 100;
          h += '<div class="rs-c"><small>' + q.n + '</small><div class="rs-cv"><b class="' + (a > b ? 'hi' : '') + '">' + a + '</b><span class="rs-cb"><u style="width:' + pa.toFixed(1) + '%;background:' + E(D.teams[0].color) + '"></u><u style="width:' + (100 - pa).toFixed(1) + '%;background:' + E(D.teams[1].color) + '"></u></span><b class="' + (b > a ? 'hi' : '') + '">' + b + '</b></div></div>';
        });
        h += '</div>';
      }
    } else {
      var canReplay = !!(D.rid && CM.getReplay(D.rid));
      if (canReplay) h += '<p class="tiny muted">Pulsa ' + CM.ic('play', 'sm') + ' para ver la repetición de una ronda.</p>';
      h += '<div class="rs-rounds">' + D.hist.map(function (x) {
        var w = D.teams[x.w], mine = D.ut >= 0 ? (x.w === D.ut ? 'w' : 'l') : '';
        var rb = canReplay ? '<button class="mini rs-play" data-act="rs-replay" data-r="' + x.r + '" aria-label="Ver la repetición de la ronda ' + x.r + '">' + CM.ic('play') + '</button>' : '';
        return '<div class="rs-r ' + mine + (rb ? ' rp' : '') + '">' + rb + '<b>R' + x.r + '</b><span class="rs-rw" style="color:' + E(w.color) + '">' + E(w.tag) + ' <small>' + x.side + '</small></span><span class="rs-rr">' + (REASON[x.why] || x.why) + (x.site && x.why !== 'elim' ? ' en ' + E(x.site) : '') + '<small>' + E(D.teams[x.t].tag) + ' T: ' + E(x.pT) + ' (' + (BUY[x.bT] || x.bT) + ') · ' + E(D.teams[1 - x.t].tag) + ' CT: ' + E(x.pC) + ' (' + (BUY[x.bC] || x.bC) + ')</small></span></div>';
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
        kind: ['league', 'scrim', 'cup'].indexOf(D.kind) >= 0 ? D.kind : 'scrim', rid: typeof D.rid === 'string' && /^[\w-]{1,40}$/.test(D.rid) ? D.rid : null, map: (!D.map || D.map === 'Dust II' ? 'Medina' : String(D.map)).slice(0, 30), score: [num(D.score && D.score[0], 0, 99), num(D.score && D.score[1], 0, 99)], ut: [0, 1].indexOf(D.ut) >= 0 ? D.ut : -1, mvp: D.mvp ? String(D.mvp).slice(0, 30) : null,
        teams: D.teams.map(function (t) { return { id: typeof t.id === 'string' ? t.id.slice(0, 40) : null, name: String(t.name || '').slice(0, 40), tag: String(t.tag || '').slice(0, 8), color: /^#[0-9a-f]{3,8}$/i.test(t.color) ? t.color : '#888888', user: !!t.user, pl: (Array.isArray(t.pl) ? t.pl : []).slice(0, 5).map(function (p) { var o = { id: String(p.id || '').slice(0, 40), n: String(p.n || '').slice(0, 30), rt: num(p.rt, 0, 9), age: Math.round(num(p.age, 0, 60)) }; if (p.sk && typeof p.sk === 'object') { o.sk = {}; CM.SKILL_KEYS.forEach(function (k) { o.sk[k] = Math.round(num(p.sk[k], 0, 130)); }); } ['k', 'd', 'a', 'adr', 'kast', 'hs', 'fk', 'fd', 'cl', 'mk', 'pl', 'df'].forEach(function (k) { o[k] = Math.round(num(p[k], 0, 999)); }); return o; }) }; }),
        hist: D.hist.slice(0, 60).map(function (x) { return { r: num(x.r, 1, 99), w: x.w === 1 ? 1 : 0, side: x.side === 'T' ? 'T' : 'CT', why: REASON[x.why] ? x.why : 'elim', t: x.t === 1 ? 1 : 0, pT: String(x.pT || '').slice(0, 40), pC: String(x.pC || '').slice(0, 40), site: x.site === 'A' || x.site === 'B' ? x.site : '', bT: BUY[x.bT] ? x.bT : 'full', bC: BUY[x.bC] ? x.bC : 'full' }; })
      };
    } catch (e) { return null; }
  };
  var san = CM.sanitizeSave; if (san) CM.sanitizeSave = function (d) { d = san(d); d.lastRes = CM.cleanSummary(d.lastRes); d.lastLeagueRes = CM.cleanSummary(d.lastLeagueRes); if (d.lastLeagueRes) d.lastLeagueRes.kind = 'league'; else if (d.lastRes && d.lastRes.kind === 'league') d.lastLeagueRes = d.lastRes; return d; };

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
  // data-k="league": el último partido de LIGA (no el último PCW o torneo)
  CM.UIX['last-match'] = function (el) {
    var S = CM.UI.x.S(), D = el && el.dataset && el.dataset.k === 'league' ? S.lastLeagueRes : S.lastRes;
    if (!D) { CM.toast('Aún no has jugado ningún partido.'); return; }
    CM._resView = D; view.tab = 'players'; view.open = null;
    CM.UI.x.modal('<div class="rs-wrap">' + CM.resultsHtml(D, 'players') + '</div>', 'rsm');
  };
  // tipo de partido para los rótulos
  CM.kindName = function (k) { return k === 'league' ? 'Liga' : k === 'cup' ? 'Torneo' : 'PCW'; };
  // ------------------------------------------------------------------ repeticiones (últimos partidos, fuera de la partida guardada)
  // Se guarda la semilla y el estado de cada ronda (Match.rep): la ronda se vuelve a simular idéntica al verla.
  var RKEY = 'clanmanager_replays_v1', RMAX = 5, rcache = null;
  function rload() {
    if (rcache) return rcache;
    try { var a = JSON.parse(localStorage.getItem(RKEY) || '[]'); rcache = Array.isArray(a) ? a.filter(function (x) { return x && typeof x.id === 'string' && x.rep && Array.isArray(x.rep.rounds); }).slice(0, RMAX) : []; } catch (e) { rcache = []; }
    return rcache;
  }
  function rsave(list) {
    rcache = list;
    // si no cabe, se van quitando los más antiguos
    for (var n = list.length; n > 0; n--) { try { localStorage.setItem(RKEY, JSON.stringify(list.slice(0, n))); return true; } catch (e) { /* lleno: probar con menos */ } }
    return false;
  }
  CM.storeReplay = function (M, D) {
    if (!M || !M.rep) return null;
    var id = 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    M.rid = id; if (D) D.rid = id;
    var list = rload().slice(); list.unshift({ id: id, sum: D || null, rep: M.rep }); if (list.length > RMAX) list.length = RMAX;
    rsave(list); return id;
  };
  CM.getReplay = function (id) { var l = rload(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; };
  CM.listReplays = function () { return rload().filter(function (x) { return x.sum; }); };
  CM._resetReplayCache = function () { rcache = null; };
  CM.UIX['rs-replay'] = function (el) {
    var S = CM.UI.x.S(), D = CM._resView || (S && S.lastRes), R = D && D.rid && CM.getReplay(D.rid), n = +el.dataset.r, M = null;
    try { M = R && CM.replayMatch(R.rep, n); } catch (e) { M = null; }
    if (!M) { CM.toast('Esta repetición ya no está disponible.'); return; }
    var layer = document.createElement('div'); layer.id = 'replay'; layer.innerHTML = '<div class="ov-host"></div>'; document.body.appendChild(layer);
    var v = new CM.Viewer(layer.firstChild, M, { replay: n, onEnd: function () { v.destroy(); layer.remove(); } });
  };
  // lista de los últimos partidos con repetición
  CM.UIX['replays'] = function () {
    var L = CM.listReplays();
    if (!L.length) { CM.toast('Aún no hay repeticiones: se guardan tus últimos ' + RMAX + ' partidos.'); return; }
    CM.UI.x.modal('<div class="ch"><b>' + CM.ic('play') + ' Repeticiones</b><small>Tus últimos ' + RMAX + ' partidos. Elige uno y, en «Rondas», la ronda que quieras volver a ver.</small></div>' + L.map(function (x, i) {
      var D = x.sum, won = D.ut >= 0 && D.score[D.ut] > D.score[1 - D.ut];
      return '<button class="rp-item" data-act="rp-open" data-i="' + i + '"><b class="' + (won ? 'pos' : 'neg') + '">' + D.score[0] + '–' + D.score[1] + '</b><span>' + E(D.teams[0].tag) + ' vs ' + E(D.teams[1].tag) + '<small>' + (D.kind === 'league' ? 'Liga' : D.kind === 'cup' ? 'Torneo' : 'Scrim') + ' · ' + E(D.map) + '</small></span></button>';
    }).join(''));
  };
  CM.UIX['rp-open'] = function (el) {
    var x = CM.listReplays()[+el.dataset.i]; if (!x) return;
    var D = CM.cleanSummary(x.sum); if (!D) return; D.rid = x.id;
    CM._resView = D; view.tab = 'rounds'; view.open = null;
    CM.UI.x.modal('<div class="rs-wrap">' + CM.resultsHtml(D, 'rounds') + '</div>', 'rsm');
  };
  CM.resultsReset = function (D) { CM._resView = D; view.tab = 'players'; view.open = null; };
})(typeof window !== 'undefined' ? window : globalThis);
