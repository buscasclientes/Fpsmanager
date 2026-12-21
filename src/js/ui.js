/* Interfaz (móvil primero). Pantallas: Inicio, Equipo, Tácticas, Fichajes, Liga, Club. */
(function (G) {
  var CM = G.CM, UI = CM.UI = {}, S = null, tab = 'home', sub = {}, tacMap = 'dust2', heroMap = 'dust2';
  var $ = function (q, r) { return (r || document).querySelector(q); };
  var E = CM.esc;

  // urgent: un aviso importante no lo tapa el siguiente toast normal mientras esté en pantalla
  CM.toast = function (t, ms, urgent) {
    var el = $('#toast'); if (!el) return;
    if (!urgent && el._urgent && el.className === 'on') return;
    el.textContent = t; el.className = 'on'; el._urgent = !!urgent; clearTimeout(el._t);
    el._t = setTimeout(function () { el.className = ''; el._urgent = false; }, ms || 2400);
  };
  // si el navegador no deja guardar (modo privado, almacenamiento lleno…) se avisa una vez; si vuelve a funcionar y falla otra vez, se avisa de nuevo
  var saveWarned = false;
  function save() {
    var ok = CM.save(S);
    if (ok) { saveWarned = false; return true; }
    if (!saveWarned) { saveWarned = true; CM.toast('No se pudo guardar la partida en este navegador: expórtala desde Club para no perderla.', 6000, true); }
    return false;
  }
  function sk(k) { return CM.SKILLS.filter(function (s) { return s.k === k; })[0]; }
  function avg(p) { return Math.round(CM.avgSkill(p)); }
  function teamAvg(tid) { var pl = CM.lineupPlayers(S, tid); var s = 0; pl.forEach(function (p) { s += CM.avgSkill(p); }); return Math.round(s / Math.max(1, pl.length)); }
  function divName() { return CM.DIVS[S.league.div].n; }
  function skColor(v) { return v >= 90 ? '#c9a7ff' : v >= 75 ? '#47d18c' : v >= 60 ? '#a7d66b' : v >= 45 ? '#e8c35a' : v >= 30 ? '#f29a4a' : '#ff5d5d'; }
  function crest(t, cls) { return '<span class="crest ' + (cls || '') + '" style="--tc:' + t.color + '">' + E((t.tag || '?').slice(0, 3)) + '</span>'; }
  UI.crest = crest;

  // ------------------------------------------------------------------ arranque
  UI.start = function () {
    S = CM.load();
    if (S && S.v !== 2) S = null;
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    if (!S) return newGameScreen();
    CM.S = S; render();
  };
  function newGameScreen() {
    var cols = CM.TEAM_COLORS.slice(0, 10);
    $('#app').className = 'intro';
    $('#app').innerHTML = '<div class="intro-card"><canvas id="intro-map" width="320" height="320"></canvas><div class="logo">FPS<span>Manager</span></div><p class="lead">Dirige un clan de 5 desde Hierro hasta la Master: ficha, entrena, diseña las jugadas y míralas en directo.</p>' +
      '<label>Nombre del clan<input id="ng-name" maxlength="22" placeholder="Ej: Los Invencibles"></label>' +
      '<label>Tag (máx. 5)<input id="ng-tag" maxlength="5" placeholder="INV"></label>' +
      '<label>Color</label><div class="colors">' + cols.map(function (c, i) { return '<button data-act="ngcolor" data-c="' + c + '" class="' + (i === 0 ? 'on' : '') + '" style="background:' + c + '"></button>'; }).join('') + '</div>' +
      '<button class="primary big" data-act="newgame">Fundar el clan</button><p class="tiny muted">La partida se guarda en este dispositivo.</p></div>';
    setTimeout(function () { var c = $('#intro-map'); if (c) c.getContext('2d').drawImage(CM.mapImage(CM.MAPS.dust2, 8), 0, 0, 320, 320); }, 0);
  }

  function ivLeft(end) { var m = Math.max(0, Math.ceil((end - Date.now()) / 60000)); return 'Entrevista: quedan ' + (m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'); }
  UI.ivLeft = ivLeft;
  function render() {
    $('#app').className = '';
    if (CM.marketTick(S)) save();
    if (CM.interviewTick(S).length) save();
    if (!$('#app .shell')) {
      $('#app').innerHTML = '<div class="shell"><header id="top"></header><main id="view"></main><nav id="tabs">' +
        [['home', 'home', 'Inicio'], ['squad', 'team', 'Equipo'], ['tactics', 'map', 'Tácticas'], ['market', 'transfer', 'Fichajes'], ['league', 'trophy', 'Liga'], ['club', 'club', 'Club']].map(function (t) {
          return '<button data-tab="' + t[0] + '" aria-label="' + t[2] + '">' + CM.ic(t[1]) + '<small>' + t[2] + '</small></button>';
        }).join('') + '</nav></div>';
    }
    var u = S.teams[S.userId];
    $('#top').innerHTML = '<div class="clan">' + crest(u) + '<div><b>' + E(u.name) + '</b><small>' + divName() + ', temporada ' + S.season + '</small></div></div>' +
      '<div class="meta"><span class="money ' + (S.money < 0 ? 'neg' : '') + '">' + CM.money(S.money) + '</span><small>' + CM.WEEKDAYS[CM.weekday(S.day)].slice(0, 3) + ' · Día ' + S.day + ' de ' + CM.SEASON_DAYS + '</small></div><button class="hbtn" data-act="wiki" aria-label="Ayuda y wiki del juego">?</button>';
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    var v = $('#view'), fn = { home: home, squad: squad, tactics: tactics, market: market, league: league, club: club }[tab];
    v.innerHTML = fn(); v.scrollTop = v._keep || 0; v._keep = 0;
    if (tab === 'tactics') drawMiniMaps();
    var hm = document.querySelector('.hero-map'); if (hm) hm.getContext('2d').drawImage(CM.mapImage(CM.MAPS[heroMap] || CM.MAPS.dust2, 8), 0, 0, 400, 400);
  }
  UI.render = function () { render(); };

  // ------------------------------------------------------------------ INICIO
  function home() {
    var fx = CM.userFixture(S), pend = CM.matchPending(S), h = '';
    heroMap = pend ? CM.matchMapId(S, 'league') : CM.cupMatch(S) ? CM.matchMapId(S, 'cup') : CM.mapFor(S, 'league', Math.max(0, CM.matchdayOfDay(S.day % 2 === 0 ? S.day + 2 : S.day + 1)));
    if (pend) {
      var oid = fx.h === S.userId ? fx.a : fx.h, o = S.teams[oid], pos = CM.sortedTable(S).indexOf(oid) + 1;
      h += '<section class="hero match"><canvas class="hero-map" width="400" height="400"></canvas><div class="hero-in"><p class="hero-k">Partido de hoy · ' + CM.hh(CM.AGENDA.league) + ' · jornada ' + (fx.md + 1) + ' de ' + S.league.fixtures.length + '</p>' +
        '<div class="vs"><div>' + crest(S.teams[S.userId], 'xl') + '<b>' + E(S.teams[S.userId].name) + '</b><small>Nivel medio ' + teamAvg(S.userId) + '</small></div><em>vs</em><div>' + crest(o, 'xl') + '<b>' + E(o.name) + '</b><small>' + pos + 'º · nivel ' + teamAvg(oid) + '</small></div></div>' +
        '<p class="hero-map-n">' + E(CM.MAPS[heroMap].name) + '</p><div class="row2"><button class="primary" data-act="play" data-mode="live">' + CM.ic('play') + 'Ver en directo</button><button data-act="play" data-mode="quick">' + CM.ic('bolt') + 'Resultado rápido</button></div></div></section>';
    } else if (CM.cupMatch(S)) {
      var cm = CM.cupMatch(S), oc = S.teams[cm.opp], C = CM.CUPS[S.cup.k];
      h += '<section class="hero match"><canvas class="hero-map" width="400" height="400"></canvas><div class="hero-in"><p class="hero-k">' + E(C.n) + ' · ' + C.h + ' · ' + CM.cupRoundName(cm) + '</p>' +
        '<div class="vs"><div>' + crest(S.teams[S.userId], 'xl') + '<b>' + E(S.teams[S.userId].name) + '</b><small>Nivel medio ' + teamAvg(S.userId) + '</small></div><em>vs</em><div>' + crest(oc, 'xl') + '<b>' + E(oc.name) + '</b><small>' + (S.cup.guests.indexOf(cm.opp) >= 0 ? 'Invitado · ' : '') + 'nivel ' + teamAvg(cm.opp) + '</small></div></div>' +
        '<p class="hero-map-n">' + E(CM.MAPS[heroMap].name) + ' · premios ' + S.cup.prizes.map(function (v) { return CM.money(v); }).join(' / ') + '</p><div class="row2"><button class="primary" data-act="cup-play" data-mode="live">' + CM.ic('play') + 'Ver en directo</button><button data-act="cup-play" data-mode="quick">' + CM.ic('bolt') + 'Resultado rápido</button></div></div></section>';
    } else {
      var nd = S.day % 2 === 0 ? S.day + 2 : S.day + 1, next = nd <= CM.SEASON_DAYS ? 'Próximo partido de liga: día ' + nd + ' a las ' + CM.hh(CM.AGENDA.league) + ', en ' + CM.MAPS[heroMap].name : 'Último día de la temporada';
      h += '<section class="hero day"><canvas class="hero-map" width="400" height="400"></canvas><div class="hero-in"><p class="hero-k">Día ' + S.day + ' de ' + CM.SEASON_DAYS + '</p><p class="hero-t">' + (S.day === CM.SEASON_DAYS && !pend ? 'Al avanzar termina la temporada: ascensos, premios y nueva liga.' : next + '.') + '</p>' +
        '<button class="primary big" data-act="advance">' + (S.day >= CM.SEASON_DAYS ? 'Terminar la temporada' : 'Avanzar al día ' + (S.day + 1)) + CM.ic('chevR') + '</button></div></section>';
    }
    if (CM.clubUI) h += CM.clubUI.lineupWarn(S);
    h += cupsCard();
    h += pcwCard();
    h += CM.onlineUI ? CM.onlineUI.homeCard(S) : '';
    if (S.lastMatch) { var L = S.lastMatch; h += '<section class="card"><div class="ch"><b>Último partido</b></div><p class="big-res ' + (L.us > L.them ? 'win' : 'loss') + '">' + L.us + ' – ' + L.them + ' <small>vs ' + E(L.opp) + ' · ' + L.map + '</small></p>' + (S.lastLeagueRes && CM.resultsHtml ? '<button data-act="last-match" data-k="league">' + CM.ic('team') + 'Ver estadísticas de los dos equipos</button>' : '') + (CM.listReplays && CM.listReplays().length ? '<button data-act="replays">' + CM.ic('play') + 'Repeticiones de rondas</button>' : '') + '</section>'; }
    var pos2 = CM.sortedTable(S).indexOf(S.userId) + 1, T = S.league.table[S.userId];
    h += '<section class="mini-stats"><div><b>' + pos2 + 'º</b><small>en ' + divName() + '</small></div><div><b>' + T.w + '–' + T.l + '</b><small>victorias y derrotas</small></div><div><b>' + CM.MEDIA[CM.mediaLevel(S)].n + '</b><small>en los medios</small></div></section>';
    h += '<section class="card"><div class="ch"><b>Noticias</b></div>' + S.inbox.slice(0, 10).map(function (m) { return '<div class="news"><small>Temporada ' + m.s + ', día ' + m.d + '</small><b>' + E(m.t) + '</b><p>' + E(m.x) + '</p></div>'; }).join('') + '</section>';
    return h;
  }

  // PCW (scrim) del día: los equipos de la IA se anotan y aceptan solos; resultados de sus PCW de ayer
  function pcwCard() {
    var played = CM.pcwPlayedToday(S), h = '<section class="card"><div class="ch"><b>PCW del día</b><small>Scrim de entrenamiento: experiencia para los jugadores y misiones de patrocinador. Hoy se juega en <b>' + E(CM.MAPS[CM.mapFor(S, 'scrim')].name) + '</b>.</small></div>';
    if (!played) h += (CM.clubUI ? CM.clubUI.scrimPicker(S) : '') + '<div class="row2"><button data-act="scrim" data-mode="live">' + CM.ic('play') + 'En directo</button><button data-act="scrim" data-mode="quick">' + CM.ic('bolt') + 'Rápido</button></div>';
    else h += '<p><small>Ya has jugado el PCW de hoy' + (S.scrimOpp && S.teams[S.scrimOpp] ? ' contra ' + E(S.teams[S.scrimOpp].name) : '') + '. Mañana habrá otros equipos anotados.</small></p>';
    var R = S.pcwRes;
    if (R && R.s === S.season && R.d === S.day - 1 && R.list.length) h += '<p><small>PCW de ayer entre otros equipos: ' + R.list.map(function (m) { return E(S.teams[m.a].tag) + ' ' + m.sa + '–' + m.sb + ' ' + E(S.teams[m.b].tag); }).join(' · ') + '</small></p>';
    return h + '</section>';
  }

  // torneos de la semana: inscripción, premios y el cuadro del último
  function cupsCard() {
    var h = '<section class="card"><div class="ch"><b>Torneos</b><small>Miércoles, sábado y domingo · premio para los 3 primeros · inscríbete antes del día del torneo</small></div>';
    CM.upcomingCups(S).forEach(function (u) {
      var C = CM.CUPS[u.k], pz = CM.cupPrizes(S, u.k), today = u.day === S.day, c = S.cup && S.cup.id === u.id ? S.cup : null, st;
      if (c) st = c.done ? '<span class="tag ' + (c.place ? 'gold' : '') + '">' + (c.place ? c.place + 'º · ' + CM.money(c.prizes[c.place - 1]) : 'Eliminados') + '</span>' : '<span class="tag">En juego</span>';
      else if (today) st = '<small>Inscripción cerrada</small>';
      else st = '<button data-act="cup-reg" data-day="' + u.day + '" data-on="' + (u.reg ? 0 : 1) + '" class="' + (u.reg ? '' : 'primary') + '">' + (u.reg ? 'Inscrito · cancelar' : 'Inscribirse') + '</button>';
      var ent = c ? [] : CM.cupEntrants(S, u.day).filter(function (t) { return S.teams[t]; }), ins = c ? '' : '<br>Inscritos: ' + (ent.map(function (t) { return E(S.teams[t].tag); }).join(', ') || 'nadie') + (C.guests ? ' + ' + C.guests + ' invitados' : '') + (u.reg ? ' y tú' : today ? '' : ' · queda 1 plaza');
      h += '<div class="prow"><div class="pinfo"><b>' + E(C.n) + '</b><small>' + (today ? 'Hoy' : CM.WEEKDAYS[CM.weekday(u.day)] + ', día ' + u.day) + ' · ' + C.h + ' · 8 equipos' + (C.guests ? ' (' + C.guests + ' invitados de la división superior)' : '') + '<br>1º ' + CM.money(pz[0]) + ' · 2º ' + CM.money(pz[1]) + ' · 3º ' + CM.money(pz[2]) + ins + '</small></div>' + st + '</div>';
    });
    var c = S.cup;
    if (c && c.s === S.season && S.day - c.day <= 3) {
      var nm = function (t) { var x = c.names[t] || { t: '?' }; return t === S.userId ? '<span class="pos">' + E(x.t) + '</span>' : E(x.t); };
      h += '<p><small>Cuadro: ' + E(CM.CUPS[c.k].n) + ' (día ' + c.day + ')</small></p><table class="tbl">' + c.rounds.map(function (ms, r) {
        return ms.map(function (m) { return '<tr><td><small>' + (m.t ? 'Tercer puesto' : CM.CUP_ROUNDS[r]) + '</small></td><td>' + nm(m.a) + ' ' + (m.w != null ? m.sa + '–' + m.sb : 'vs') + ' ' + nm(m.b) + '</td></tr>'; }).join('');
      }).join('') + '</table>';
    }
    return h + '</section>';
  }

  // ------------------------------------------------------------------ EQUIPO
  function squad() {
    var u = S.teams[S.userId], lu = CM.lineupPlayers(S, S.userId).map(function (p) { return p.id; });
    var all = CM.teamPlayers(S, S.userId), first = all.filter(function (p) { return !p.academy; }), acad = all.filter(function (p) { return p.academy; });
    var bench = first.filter(function (p) { return lu.indexOf(p.id) < 0; });
    var slots = 0, sal = 0; CM.TROOM_KEYS.forEach(function (q) { if (CM.TROOMS[q].sk.length) slots += CM.roomCap(S, q); }); first.forEach(function (p) { sal += CM.salaryOf(S, p); });
    var h = '<section class="card"><div class="ch"><b>Alineación</b><small>La posición 1 es el líder: su Liderazgo da hasta +5 % a todo el equipo y sube en cada partido. Plazas de entreno: ' + slots + ' · Salarios: ' + CM.money(sal) + '/sem</small></div>';
    h += lu.map(function (id, i) { return prow(S.players[id], i + 1); }).join('');
    var nat = lu.length >= 5 && CM.sameNation(lu.slice(0, 5).map(function (x) { return S.players[x]; }));
    h += '<p class="hint nat">' + CM.ic('team', 'sm') + (nat ? '<span>' + CM.flag(nat) + ' <b>Los 5 son del mismo país:</b> +3 % a Equipo para todos.</span>' : '<span>Si los 5 titulares son del mismo país, ganan +3 % a Equipo.</span>') + '</p>';
    h += '</section>';
    if (bench.length) h += '<section class="card"><div class="ch"><b>Banquillo</b></div>' + bench.map(function (p) { return prow(p, 0); }).join('') + '</section>';
    h += '<section class="card"><div class="ch"><b>Academia</b><small>' + acad.length + '/' + [0, 4, 6, 8][S.rooms.academy || 1] + ' plazas · se entrenan solos</small></div>' + (acad.length ? acad.map(function (p) { return prow(p, 0); }).join('') : '<p class="muted">Sin canteranos. Búscalos en Fichajes → Academia.</p>') + '</section>';
    return h;
  }
  function av(p, size) { var t = S.teams[p.teamId]; return CM.avatar(p, size || 44, t ? t.color : p.academy ? (S.teams[S.userId] || {}).color : null); }
  function traitChips(p, withDesc) {
    return (p.traits || []).map(function (k) { var T = CM.TRAITS[k]; if (!T) return ''; return '<span class="chip trait ' + (T.role ? 'role' : T.good ? 'good' : 'bad') + '">' + CM.ic(T.ic, 'sm') + T.n + '</span>'; }).join('');
  }
  function prow(p, pos) {
    var actTxt = p.academy ? 'academia, ' + sk(p.focus).n.toLowerCase() : p.act === 'stream' ? CM.ic('stream', 'sm') + 'stream' : p.act === 'rest' ? CM.ic('rest', 'sm') + 'descansa' : CM.ic('train', 'sm') + sk(p.focus).n.toLowerCase();
    var heart = CM.heartOf(p.pp), an = S.analysis && S.analysis.pid === p.id ? ' <span class="tag">análisis</span>' : '';
    return '<div class="prow" data-act="player" data-id="' + p.id + '">' + (pos ? '<span class="pos ' + (pos === 1 ? 'lead' : '') + '" title="' + (pos === 1 ? 'Líder' : 'Posición ' + pos) + '">' + (pos === 1 ? CM.ic('star', 'sm') : pos) + '</span>' : '<span class="pos dim"></span>') + av(p, 44) +
      '<div class="pinfo"><b>' + CM.flag(p.country) + ' ' + E(p.nick) + (heart ? ' <span class="heart" title="' + heart.n + '">' + CM.ic('heart', 'sm') + '</span>' : '') + an + (p.listed ? ' <span class="tag">en venta</span>' : '') + (CM.clubUI ? CM.clubUI.injTag(p) + CM.clubUI.ctrTag(p) : '') + (p.tpts ? ' <span class="tag gold">+' + p.tpts + ' talento</span>' : '') + (p.limPts ? ' <span class="tag gold">+' + p.limPts + ' límite</span>' : '') + '</b>' +
      '<small class="act">' + (CM.wkGain && CM.wkGain(S, p.id) > 0 ? '<b class="up">+' + (CM.wkGain(S, p.id) / 100).toFixed(1).replace('.', ',') + ' esta semana</b> · ' : '') + (p.traits && CM.TRAITS[p.traits[0]] ? '<b class="role">' + CM.TRAITS[p.traits[0]].n + '</b> · ' : '') + p.age + ' años · nv ' + p.lvl + ' · ' + actTxt + '</small>' + skBars(p) + (CM.clubUI ? CM.clubUI.condRow(p) : '') + '</div>' +
      '<div class="ts" style="--sc:' + skColor(avg(p)) + '"><b>' + avg(p) + '</b>' + (CM.clubUI ? CM.clubUI.starsFor(p) : '') + '<small>total ' + CM.totalSkill(p) + '</small></div></div>';
  }
  function skBars(p) {
    var best = CM.SKILL_KEYS.slice().sort(function (a, b) { return p.sk[b] - p.sk[a]; }).slice(0, 2);
    return '<div class="minibars">' + CM.SKILL_KEYS.map(function (k) {
      var v = p.sk[k], l = p.revealed && p.revealed[k] ? p.lim[k] : null;
      return '<i title="' + sk(k).n + '"><u style="height:' + v + '%;background:' + skColor(v) + '"></u>' + (l != null ? '<s style="bottom:' + l + '%"></s>' : '') + '</i>';
    }).join('') + '</div><div class="miniic">' + CM.SKILL_KEYS.map(function (k) { return '<span class="' + (best.indexOf(k) >= 0 ? 'top' : '') + '">' + CM.ic(sk(k).ic) + '</span>'; }).join('') + '</div>';
  }

  // trayectoria: títulos y temporadas anteriores (la más reciente arriba)
  function careerHtml(p) {
    var hs = (p.hist || []).slice().reverse(), tit = CM.titlesOf(p), t = S.teams[p.teamId];
    var h = '<div class="career"><small>Trayectoria</small>';
    if (tit.length) h += '<div class="car-tit">' + tit.map(function (x) { return '<span class="chip gold">' + CM.ic('trophy', 'sm') + E(x.n) + (x.s == null ? ' (esta temporada)' : ' (' + x.a + ' años)') + '</span>'; }).join('') + '</div>';
    else h += '<p class="tiny muted">' + (CM.debuted(p) ? 'Todavía no ha ganado ningún título.' : '') + '</p>';
    if (!CM.debuted(p)) h += '<p class="car-nd">' + CM.ic('clock', 'sm') + (p.academy ? 'Canterano: aún no ha debutado como profesional.' : 'Aún no ha debutado: nunca ha jugado un partido oficial.') + (t && p.ss.m === 0 && !p.academy ? ' Este año está en ' + E(t.name) + '.' : '') + '</p>';
    if (t && !p.academy && p.ss.m) h += '<div class="car-row now"><b>Ahora · ' + E(t.name) + '</b><small>' + CM.DIVS[t.div || S.league.div].n + ' · ' + p.ss.m + ' PJ · ' + p.ss.k + '/' + p.ss.d + '</small></div>';
    h += hs.map(function (e) {
      var champ = e.pos === 1;
      return '<div class="car-row' + (champ ? ' champ' : '') + '"><b>' + (e.s >= 1 ? 'T' + e.s + ' · ' : '') + e.a + ' años · ' + E(e.t) + (e.me ? ' <span class="tag">TU CLUB</span>' : '') + '</b><small>' + CM.DIVS[e.dv].n + (e.pos ? ' · ' + e.pos + '.º (' + e.w + 'V-' + e.l + 'D)' : '') + ' · ' + (e.m ? e.m + ' PJ · ' + e.k + '/' + e.d : 'no jugó') + '</small>' + (e.ti && e.ti.length ? '<small class="gold">' + CM.ic('trophy', 'sm') + e.ti.map(E).join(', ') + '</small>' : '') + '</div>';
    }).join('');
    return h + '</div>';
  }
  // Liderazgo: fila aparte (no se entrena en salas: sube jugando en la posición 1; cada punto cuesta la mitad)
  function leadRow(p, id, mine) {
    var L = CM.LEAD, v = (p.sk && p.sk.lead) || 0, l = (p.lim && p.lim.lead) || 0, pr = (p.prog && p.prog.lead) || 0;
    var u = S.teams[p.teamId], isLead = !!(u && u.lineup && u.lineup[0] === p.id), bon = CM.fmt1(Math.round(Math.min(100, v) * CM.LEAD_SP.max * 10) / 10);
    return '<div class="skr ldr"><span class="sn">' + CM.ic(L.ic, 'skic') + L.n + (mine && CM.wkGainTxt ? ' ' + CM.wkGainTxt(S, p, 'lead') : '') + '</span><span class="bar"><u style="width:' + Math.min(100, v) + '%;background:' + skColor(v) + '"></u><s style="left:' + l + '%"></s><em style="width:' + Math.max(0, pr) + '%;left:' + Math.min(100, v) + '%"></em></span><span class="sv">' + v.toFixed(0) + '<small>/' + l + '</small></span>' +
      (mine && p.limPts > 0 && l < 100 ? '<button class="mini" data-act="limit" data-id="' + id + '" data-k="lead">+1</button>' : '') + '</div>' +
      '<p class="tiny muted lead-n">' + (isLead ? '<b>Es el líder:</b> da <b>+' + bon + ' %</b> a las skills de todo el equipo y sube liderazgo en cada partido.' : 'Si fuera el líder (posición 1) daría <b>+' + bon + ' %</b> al equipo. El liderazgo solo sube jugando de líder y cuesta la mitad que las demás skills.') + '</p>';
  }
  function playerModal(id, ro) {
    var p = S.players[id]; if (!p) return;
    var mine = p.teamId === S.userId, heart = CM.heartOf(p.pp), u = S.teams[S.userId];
    var inLu = (u.lineup || []).indexOf(id), t = S.teams[p.teamId];
    var h = '<div class="pm-head">' + av(p, 68) + '<div class="pm-id"><b>' + CM.flag(p.country) + ' ' + E(p.nick) + '</b><small>' + p.age + ' años · Nivel ' + p.lvl + ' · Fama ' + (p.fame || 0).toFixed(1) + (t && !mine ? ' · ' + E(t.name) : '') + '</small></div><div class="ts big" style="--sc:' + skColor(avg(p)) + '"><b>' + avg(p) + '</b><small>total ' + CM.totalSkill(p) + '</small></div></div>';
    if (CM.clubUI) h += CM.clubUI.playerSummary(S, p);
    h += '<div class="chips">' + traitChips(p) +
      '<span class="chip">' + CM.ic('scope', 'sm') + CM.WEAPONS[p.favW].n + '</span><span class="chip">' + CM.ic('map', 'sm') + (CM.MAPS[p.favMap] ? CM.MAPS[p.favMap].name : p.favMap) + '</span>' + (heart ? '<span class="chip heart">' + CM.ic('heart', 'sm') + heart.n + ' (+' + heart.b * 100 + '%)</span>' : '') + '' + (p.monster ? '<span class="chip gold">' + CM.ic('gem', 'sm') + 'Joya</span>' : '') + '</div>';
    h += '<div class="traits"><small>Rasgos en partido</small>' + (p.traits || []).map(function (k) { var T = CM.TRAITS[k]; if (!T) return ''; return '<div class="trow ' + (T.role ? 'role' : T.good ? 'good' : 'bad') + '"><i>' + CM.ic(T.ic) + '</i><div><b>' + T.n + (T.role ? ' <span class="tag">rol</span>' : '') + '</b><small>' + E(T.d) + '</small></div></div>'; }).join('') +
      (p.specials.length ? '<small style="margin-top:6px">Carácter fuera del partido</small>' + p.specials.map(function (k) { var d = CM.SPECIALS[k]; return '<div class="trow ' + (d.good === 1 ? 'good' : d.good === 0 ? 'bad' : 'role') + '"><i>' + CM.ic(d.good === 0 ? 'minus' : 'plus') + '</i><div><b>' + d.n + '</b><small>' + E(d.d) + '</small></div></div>'; }).join('') : '') + '</div>';
    h += '<div class="style"><small>Estilo de juego (según sus skills):</small>' + CM.styleTags(p).map(function (s2) { return '<span class="chip" title="' + E(s2[1]) + '">' + s2[0] + '</span>'; }).join('') + '<p class="tiny muted">' + CM.styleTags(p).map(function (s2) { return '<b>' + s2[0] + ':</b> ' + E(s2[1]); }).join(' ') + '</p></div>';
    h += '<div class="kv"><span>Salario</span><b>' + CM.money(CM.salaryOf(S, p)) + '/sem</b><span>Valor</span><b>' + CM.money(CM.valueOf(p)) + '</b></div>';
    var st = function (ic, v, l) { return '<div class="stat"><i>' + CM.ic(ic) + '</i><b>' + v + '</b><small>' + l + '</small></div>'; };
    h += '<div class="statg"><small>Temporada</small><div class="stats">' + st('games', p.ss.m, 'partidos') + st('scope', p.ss.k, 'bajas') + st('skull', p.ss.d, 'muertes') + st('assist', p.ss.a || 0, 'asist.') + st('star', p.ss.m ? (p.ss.rt / p.ss.m).toFixed(2) : '–', 'rating') + st('trophy', p.ss.mvp || 0, 'MVP') + '</div>' +
      '<small>Carrera</small><div class="stats">' + st('games', p.car.m, 'partidos') + st('scope', p.car.k, 'bajas') + st('skull', p.car.d || 0, 'muertes') + st('flame', p.car.k && p.car.d ? (p.car.k / p.car.d).toFixed(2) : '–', 'K/D') + st('trophy', p.car.titles || 0, 'títulos') + st('clock', p.car.seasons || 0, 'temp.') + '</div></div>' + careerHtml(p);
    if (CM.wiki) h += '<div class="wk-skl"><small>Skills</small>' + CM.wiki.link('skills', 'Qué hace cada skill') + '</div>';
    h += '<div class="skills">' + CM.SKILLS.map(function (s) {
      var v = p.sk[s.k], rev = p.revealed && p.revealed[s.k], l = p.lim[s.k], pr = p.prog[s.k] || 0, isF = p.focus === s.k;
      return '<div class="skr ' + (isF ? 'focus' : '') + '"' + (mine ? ' data-act="' + (p.academy || !CM.clubUI ? 'focus' : 'skroom') + '" data-id="' + id + '" data-k="' + s.k + '"' : '') + '><span class="sn">' + CM.ic(s.ic, 'skic') + s.n + (isF ? CM.ic('target', 'sm foc') : '') + (mine && CM.wkGainTxt ? ' ' + CM.wkGainTxt(S, p, s.k) : '') + '</span><span class="bar"><u style="width:' + Math.min(100, v) + '%;background:' + skColor(v) + '"></u>' + (rev ? '<s style="left:' + l + '%"></s>' : '') + '<em style="width:' + Math.max(0, pr) + '%;left:' + Math.min(100, v) + '%"></em></span><span class="sv">' + v.toFixed(0) + '<small>/' + (rev ? l : '?') + '</small></span>' +
        (mine && p.limPts > 0 && l < 100 ? '<button class="mini" data-act="limit" data-id="' + id + '" data-k="' + s.k + '">+1</button>' : '') + '</div>';
    }).join('') + leadRow(p, id, mine) + '<p class="tiny muted">' + (mine ? (p.academy ? 'Toca una skill para fijar el foco de entrenamiento. ' : 'Toca una skill para entrenarla: pasa a la sala que la trabaja si está construida y tiene plaza. ') : '') + 'La marca blanca es el límite natural del jugador.' + (p.limPts ? ' Tienes ' + p.limPts + ' puntos de límite por asignar (cumpleaños de canterano).' : '') + '</p></div>';
    if (mine) {
      if (!p.academy) {
        h += CM.clubUI.activityHtml(S, p) + CM.clubUI.actionsHtml(S, p, inLu, true);
      } else h += '<div class="row2"><button class="primary" data-act="promote" data-id="' + id + '">' + CM.ic('up') + 'Subir al primer equipo</button><button data-act="sell" data-id="' + id + '">' + CM.ic('sell') + 'Vender</button></div>';
      if (p.academy) h += '<button class="danger" data-act="release" data-id="' + id + '">Despedir</button><p class="hint">Sin coste: es un canterano. Se va del club para siempre.</p>';
      // talentos
      h += '<div class="ch"><b>Talentos</b><small>' + p.tpts + ' punto(s) disponibles · se ganan al subir de nivel</small></div><div class="talents">' + Object.keys(CM.TALENTS).map(function (k) {
        var T = CM.TALENTS[k], lv = p.talents[k] || 0, can = p.tpts > 0 && p.lvl >= T.req && lv < T.max;
        return '<div class="tal ' + (lv ? 'has' : '') + (p.lvl < T.req ? ' lock' : '') + '"><b>' + T.n + ' <small>' + lv + '/' + T.max + '</small></b><small>' + T.d + (p.lvl < T.req ? ' (nivel ' + T.req + ')' : '') + '</small>' + (can ? '<button class="mini" data-act="talent" data-id="' + id + '" data-k="' + k + '">+</button>' : '') + '</div>';
      }).join('') + '</div>';
    }
    modal(h, null, 'p:' + id);
  }

  // ------------------------------------------------------------------ TÁCTICAS
  function tactics() {
    if (CM.MAP_POOL.indexOf(tacMap) < 0) tacMap = 'dust2';
    var tac = CM.userTac(S, tacMap), next = CM.matchPending(S) ? CM.matchMapId(S, 'league') : null;
    var h = '<section class="card"><div class="ch"><b>' + E(CM.MAPS[tacMap].name) + '</b><small>Tácticas por mapa y por bando. El motor elige un plan cada ronda según su peso y el tipo de compra.</small></div>' +
      '<div class="seg sm tacmaps">' + CM.MAP_POOL.map(function (k) { return '<button data-act="tacmap" data-k="' + k + '" class="' + (k === tacMap ? 'on' : '') + '">' + E(CM.MAPS[k].name) + (k === next ? '<small>hoy</small>' : '') + '</button>'; }).join('') + '</div>' +
      '<label class="inline">Política económica <select data-ch="eco"><option value="save">Conservadora (ahorrar)</option><option value="normal">Normal</option><option value="force">Agresiva (forzar)</option><option value="custom">Personalizada</option></select></label>' + ecoThHtml(tac) + '</section>';
    ['T', 'CT'].forEach(function (side) {
      var act = tac[side].filter(function (p) { return !p.off; }), wsum = 0; act.forEach(function (p) { wsum += (p.w == null ? 1 : p.w); });
      var hasCustom = tac[side].some(function (p) { return p.custom; });
      h += '<section class="card"><div class="ch"><b>' + (side === 'T' ? CM.ic('bomb') + 'Ataque <span class="pill T">T</span>' : CM.ic('shield') + 'Defensa <span class="pill CT">CT</span>') + '</b><span><button class="mini primary" data-act="newplan" data-side="' + side + '">' + CM.ic('plus') + 'Nueva</button>' + (hasCustom ? ' <button class="mini" data-act="onlymine" data-side="' + side + '">Solo mis tácticas</button>' : '') + '</span></div>';
      var order = tac[side].map(function (p, i) { return i; }).sort(function (a, b) { return (tac[side][b].custom ? 1 : 0) - (tac[side][a].custom ? 1 : 0) || a - b; });
      h += order.map(function (i) { var p = tac[side][i], pct = p.off ? 0 : Math.round((p.w == null ? 1 : p.w) / wsum * 100);
        return '<div class="plan ' + (p.off ? 'off' : '') + '"><canvas class="mm" data-side="' + side + '" data-i="' + i + '" width="96" height="96"></canvas><div class="pinfo"><b>' + E(p.name) + (p.custom ? ' <span class="tag">propia</span>' : '') + '</b><small>' + ({ any: 'Cualquier compra', full: 'Compra completa', pistol: 'Pistolas', eco: 'Eco', force: 'Forzada' }[p.buy || 'any']) + (p.dyn ? ' · decide con información' : '') + ' · <b class="' + (p.off ? '' : 'pos') + '">' + (p.off ? 'desactivada' : '~' + pct + '% de las rondas') + '</b></small>' + tacStatLine(side, p) + afterPlantSel(side, p, i) +
          '<div class="wctl"><button class="mini" data-act="pw" data-side="' + side + '" data-i="' + i + '" data-d="-1">−</button><span>Peso ' + (p.w == null ? 1 : p.w).toFixed(1) + '</span><button class="mini" data-act="pw" data-side="' + side + '" data-i="' + i + '" data-d="1">＋</button>' +
          '<button class="mini" data-act="ptoggle" data-side="' + side + '" data-i="' + i + '">' + (p.off ? 'Activar' : 'Desactivar') + '</button>' + (!p.dyn ? '<button class="mini" data-act="pedit" data-side="' + side + '" data-i="' + i + '">' + CM.ic('edit') + 'Editar</button>' : '') + (p.custom ? '<button class="mini" aria-label="Borrar" data-act="pdel" data-side="' + side + '" data-i="' + i + '">' + CM.ic('trash') + '</button>' : '') + '</div></div></div>';
      }).join('') + '</section>';
    });
    h += '<section class="card"><button data-act="resettac">Restaurar tácticas por defecto</button></section>';
    setTimeout(function () { var sel = document.querySelector('[data-ch=eco]'); if (sel) sel.value = tac.eco || 'normal'; }, 0);
    return h;
  }
  // qué hacer tras plantar (T) o cuando plantan (CT), por táctica
  function afterPlantSel(side, p, i) {
    var D = side === 'T' ? CM.POSTPLANT : CM.RETAKE, cur = side === 'T' ? CM.postOf(p) : CM.retakeOf(p);
    var opts = Object.keys(D).filter(function (k) { return k !== 'own' || p.custom; });
    return '<label class="inline pp"><small>' + (side === 'T' ? 'Tras plantar' : 'Si plantan') + '</small><select data-ch="afterplant" data-side="' + side + '" data-i="' + i + '">' + opts.map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + D[k] + '</option>'; }).join('') + '</select></label>';
  }
  // umbrales de la política económica personalizada
  function ecoThHtml(tac) {
    if (tac.eco !== 'custom') return '';
    var th = tac.ecoTh || {}, nf = th.full || 4, fa = th.force || 0, opt = function (v, t, cur) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + t + '</option>'; };
    return '<div class="ecoth"><label class="inline">Compra completa si pueden <select data-ch="eco-full">' + [2, 3, 4, 5].map(function (v) { return opt(v, v + ' de 5', nf); }).join('') + '</select></label>' +
      '<label class="inline">Forzar con dinero medio de <select data-ch="eco-force">' + [0, 1400, 2000, 2500, 3000, 3500].map(function (v) { return opt(v, v ? CM.money(v) : 'nunca', fa); }).join('') + '</select></label>' +
      '<label class="inline"><input type="checkbox" data-ch="eco-crit"' + (th.crit !== false ? ' checked' : '') + '> Forzar en rondas decisivas (a 2 del final)</label>' +
      '<small class="muted">Si no se cumple nada, ronda de eco: pistolas y ahorro.</small></div>';
  }
  // rondas jugadas con el plan y su rendimiento (se acumula en todos tus partidos)
  function tacStatLine(side, p) {
    var st = CM.tacStat(S, tacMap, side, p.id);
    if (!st || !st.r) return '<small class="tst muted">Sin rondas jugadas todavía</small>';
    var wp = Math.round(st.w / st.r * 100);
    return '<small class="tst">' + st.r + ' ronda' + (st.r === 1 ? '' : 's') + ' · <b class="' + (wp >= 55 ? 'pos' : wp < 45 ? 'neg' : '') + '">' + wp + ' % ganadas</b>' + (side === 'T' ? ' · planta el ' + Math.round(st.pl / st.r * 100) + ' %' : ' · le plantan el ' + Math.round(st.pl / st.r * 100) + ' %') + '</small>';
  }
  function drawMiniMaps() {
    var def = CM.MAPS[tacMap], tac = CM.userTac(S, tacMap), img = CM.mapImage(def, 8);
    var PC = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#c77dff'];
    document.querySelectorAll('canvas.mm').forEach(function (cv) {
      var p = tac[cv.dataset.side][+cv.dataset.i], c = cv.getContext('2d'), s = cv.width / def.w;
      c.drawImage(img, 0, 0, cv.width, cv.height);
      CM.planPaths(def, p).forEach(function (pts, i) {
        c.strokeStyle = PC[i]; c.lineWidth = 1.6; c.lineJoin = 'round'; c.beginPath();
        pts.forEach(function (q, k) { if (k) c.lineTo(q[0] * s, q[1] * s); else c.moveTo(q[0] * s, q[1] * s); }); c.stroke();
      });
    });
  }
  function openEditor(side, i) {
    var tac = CM.userTac(S, tacMap), def = CM.MAPS[tacMap], base;
    if (i == null) base = { id: 'c' + Date.now(), name: 'Mi táctica ' + side, side: side, buy: 'any', w: 1, custom: true, players: [0, 1, 2, 3, 4].map(function () { return { wps: [] }; }) };
    else base = tac[side][i];
    var ov = $('#overlay'); ov.className = 'on'; ov.innerHTML = '<div class="ov-host"></div>';
    new CM.Editor($('.ov-host', ov), base, def, {
      roster: CM.lineupPlayers(S, S.userId), color: S.teams[S.userId].color,
      onSave: function (plan) {
        if (i == null) tac[side].push(plan);
        else { if (!plan.custom) { plan.custom = true; plan.id = 'c' + Date.now(); plan.name = plan.name.indexOf('(mía)') < 0 ? plan.name + ' (mía)' : plan.name; tac[side].push(plan); tac[side][i].off = true; } else tac[side][i] = plan; }
        save(); ov.className = ''; ov.innerHTML = ''; render();
        var n = tac[side].filter(function (p) { return !p.off; }).length;
        CM.toast(n > 1 ? 'Táctica guardada. Hay ' + n + ' planes activos: pulsa «Solo mis tácticas» si quieres que se use siempre.' : 'Táctica guardada', 4500);
      },
      onCancel: function () { ov.className = ''; ov.innerHTML = ''; }
    });
  }

  // ------------------------------------------------------------------ FICHAJES
  // las 3 últimas pujas (la más reciente primero)
  function aucHist(a) {
    var hs = (a.hist || []).slice().reverse(); if (!hs.length) return '';
    return '<div class="aucH"><small>Últimas pujas:</small> ' + hs.map(function (x, i) {
      var me = x.by === 'user';
      return '<span class="' + (me ? 'me' : '') + (i === 0 ? ' top' : '') + '">' + (me ? 'Tú' : E(x.n || 'Otro clan')) + ' ' + CM.money(x.v) + ' <em>' + CM.aucWhen(S, x) + '</em></span>';
    }).join(' ') + '</div>';
  }
  // de dónde viene: último club y títulos, o si aún no ha debutado
  function aucFrom(p) {
    var lc = CM.lastClub(p), tit = CM.titlesOf(p).length;
    return '<small class="aucF">' + (!CM.debuted(p) ? 'Sin debutar como profesional' : lc ? 'Viene de <b>' + E(lc.t) + '</b> (' + CM.DIVS[lc.dv].n + (lc.pos ? ', ' + lc.pos + '.º' : '') + ')' : '') + (tit ? ' · ' + CM.ic('trophy', 'sm') + tit + (tit === 1 ? ' título' : ' títulos') : '') + '</small>';
  }
  // cuándo termina, cuántas pujas lleva y el precio de salida
  function aucInfo(a, mine) {
    return '<div class="aucI">' + CM.ic('clock', 'sm') + ' Termina: <b>' + CM.aucEnds(S, a) + '</b><br>' + (a.nb ? a.nb + (a.nb === 1 ? ' puja' : ' pujas') : 'Sin pujas') + ' · salida ' + CM.money(a.start) + (a.bid && !mine ? ' · siguiente puja ' + CM.money(CM.minBid(a)) : '') + '</div>';
  }
  function market() {
    var st = sub.market || 'auc', h = '<div class="tabs2"><button data-act="sub" data-s="market" data-v="auc" class="' + (st === 'auc' ? 'on' : '') + '">Subastas</button><button data-act="sub" data-s="market" data-v="acad" class="' + (st === 'acad' ? 'on' : '') + '">Academia</button></div>';
    if (st === 'auc') {
      var list = S.trans.slice().sort(function (a, b) { return a.end - b.end; });
      h += '<section class="card"><div class="ch"><b>Lista de transferibles</b><small>Pujas contra otros clanes. Se resuelve al final del día indicado. Jugadores nuevos en ' + (function (ms) { var m = Math.ceil(ms / 60000); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; })(CM.marketNext(S)) + ' (cada 12 h; se quedan las subastas con pujas). Saldo: ' + CM.money(S.money) + (CM.committed(S) ? ' · reservado en pujas que vas ganando: ' + CM.money(CM.committed(S)) + ' · libre: ' + CM.money(CM.freeMoney(S)) : '') + (S.money < 0 ? ' · <b class="neg">En números rojos: no puedes pujar</b>' : '') + '</small></div>';
      h += list.map(function (a) {
        var p = S.players[a.pid]; if (!p) return '';
        var pot = 0; CM.SKILL_KEYS.forEach(function (k) { pot += p.lim[k]; });
        var mine = a.seller === 'user', lead = a.bidder === 'user', left = a.end - S.day;
        return '<div class="prow">' + av(p, 44) + '<div class="pinfo" data-act="player" data-id="' + p.id + '"><b>' + CM.flag(p.country) + ' ' + E(p.nick) + (mine ? ' <span class="tag">TUYO</span>' : '') + '</b><small>' + p.age + ' años · Potencial ' + Math.round(pot / 8) + ' · ' + CM.money(CM.salaryOf(S, p)) + '/sem</small>' + aucFrom(p) + skBars(p) + aucHist(a) + aucInfo(a, mine) + '</div>' +
          '<div class="bid"><b class="ts" style="color:' + skColor(avg(p)) + '">' + avg(p) + '</b>' + (CM.clubUI ? CM.clubUI.starsFor(p) : '') + '<small>' + (a.bid ? CM.money(a.bid) + (lead ? ' · tú' : ' · ' + E(CM.aucLeader(S, a))) : 'Salida ' + CM.money(a.start)) + '</small><small class="' + (left <= 0 ? 'neg' : '') + '">' + (left <= 0 ? 'Cierra hoy' : left === 1 ? 'Cierra mañana' : 'Cierra en ' + left + ' d') + '</small>' +
          (mine ? '' : '<button class="mini ' + (lead ? '' : 'primary') + '" data-act="bid" data-id="' + a.id + '">' + (lead ? 'Ganando' : 'Pujar ' + CM.money(CM.minBid(a))) + '</button>') + '</div></div>';
      }).join('') + '</section>';
    } else {
      var seats = [0, 4, 6, 8][S.rooms.academy || 1], acad = CM.teamPlayers(S, S.userId).filter(function (p) { return p.academy; }).length;
      h += '<section class="card"><div class="ch"><b>Prospectos (13-17 años)</b><small>Gratis. Entrevístalos para descubrir sus límites (la entrevista dura ' + CM.ivHours(S) + ' h; menos con mejor ojeador). Academia: ' + acad + '/' + seats + ' · Entrevistas: ' + S.interviews.length + '/' + (S.rooms.interview || 1) + '</small></div>';
      h += S.tryouts.map(function (x) {
        var p = S.players[x.pid]; if (!p) return '';
        var iv = S.interviews.filter(function (i) { return i.pid === p.id; })[0];
        return '<div class="prow">' + av(p, 44) + '<div class="pinfo" data-act="player" data-id="' + p.id + '"><b>' + CM.flag(p.country) + ' ' + E(p.nick) + (p.monster ? ' <span class="tag gold">' + CM.ic('gem', 'sm') + 'joya</span>' : '') + '</b><small>' + p.age + ' años · se va en ' + (x.until - S.day + 1) + ' d · límites conocidos: ' + Object.keys(p.revealed).length + '/8</small>' + skBars(p) + '</div>' +
          '<div class="bid"><b class="ts">' + avg(p) + '</b>' + (CM.clubUI ? CM.clubUI.starsFor(p) : '') + '' + (iv ? '<small class="ivt" data-ivend="' + CM.ivEnd(S, iv) + '">' + ivLeft(CM.ivEnd(S, iv)) + '</small>' : '<button class="mini" data-act="interview" data-id="' + p.id + '">Entrevistar</button>') + '<button class="mini primary" data-act="tryout" data-id="' + p.id + '">Fichar</button></div></div>';
      }).join('') + '</section>';
    }
    return h;
  }

  // ------------------------------------------------------------------ LIGA
  function league() {
    var order = CM.sortedTable(S), T = S.league.table, md = sub.md != null ? sub.md : Math.max(0, Math.min(S.league.fixtures.length - 1, Math.floor((S.day - 1) / 2)));
    var LR = S.lastLeagueRes, LM = S.lastMatch && S.lastMatch.s === S.season ? S.lastMatch : null;
    var h = (LM ? '<button class="lm-btn ' + (LM.us > LM.them ? 'win' : 'loss') + '"' + (LR && CM.resultsHtml ? ' data-act="last-match" data-k="league"' : '') + '>' + CM.ic('trophy') + '<span>Último partido de liga: <b>' + (LM.us > LM.them ? 'Victoria' : 'Derrota') + ' ' + LM.us + '–' + LM.them + '</b> vs ' + E(LM.opp) + '</span>' + (LR && CM.resultsHtml ? '<small>Ver estadísticas</small>' : '') + '</button>' : '') + '<section class="card"><div class="ch"><b>' + divName() + ' · Temporada ' + S.season + '</b><small>Suben los 2 primeros · bajan los 2 últimos</small></div><table class="tbl"><tr><th>#</th><th>Equipo</th><th>P</th><th>V</th><th>D</th><th>±</th><th>Pts</th></tr>' +
      order.map(function (id, i) {
        var t = S.teams[id], r = T[id], cls = (i < 2 && S.league.div > 1 ? 'up' : '') + (i >= 6 && S.league.div < 7 ? ' down' : '') + (id === S.userId ? ' me' : '');
        return '<tr class="' + cls + '" data-act="team" data-id="' + id + '"><td>' + (i + 1) + '</td><td><i class="dot" style="background:' + t.color + '"></i>' + E(t.name) + '</td><td>' + r.p + '</td><td>' + r.w + '</td><td>' + r.l + '</td><td>' + (r.rf - r.ra) + '</td><td><b>' + r.pts + '</b></td></tr>';
      }).join('') + '</table></section>';
    var res = S.league.results[md] || [];
    h += '<section class="card"><div class="ch"><b>Jornada ' + (md + 1) + ' <small>(día ' + (md * 2 + 2) + ')</small></b><span><button class="mini" aria-label="Jornada anterior" data-act="md" data-d="-1">' + CM.ic('chevL') + '</button> <button class="mini" aria-label="Jornada siguiente" data-act="md" data-d="1">' + CM.ic('chevR') + '</button></span></div>' +
      S.league.fixtures[md].map(function (f, i) {
        var r = res[i], a = S.teams[f[0]], b = S.teams[f[1]], me = f[0] === S.userId || f[1] === S.userId;
        return '<div class="fx ' + (me ? 'me' : '') + '"><span>' + E(a.name) + '</span><b>' + (r ? r.sh + ' – ' + r.sa : 'vs') + '</b><span>' + E(b.name) + '</span></div>';
      }).join('') + '</section>';
    if (S.trophies.length) h += '<section class="card"><div class="ch"><b>Vitrina</b></div>' + S.trophies.map(function (t) { return '<div class="trophy">' + CM.ic('trophy') + '<span>Temporada ' + t.s + '</span><b>' + E(t.n) + '</b></div>'; }).join('') + '</section>';
    return h;
  }
  function teamModal(id) {
    var t = S.teams[id], pl = CM.teamPlayers(S, id).sort(function (a, b) { return CM.totalSkill(b) - CM.totalSkill(a); });
    modal('<div class="pm-head"><div class="pm-id"><b><i class="dot" style="background:' + t.color + '"></i>' + E(t.name) + '</b><small>' + E(t.tag) + ' · Media de la alineación ' + teamAvg(id) + '</small></div></div>' + pl.map(function (p) { return prow(p, 0); }).join(''));
  }

  // ------------------------------------------------------------------ CLUB
  function club() {
    var ml = CM.mediaLevel(S), next = CM.MEDIA[ml + 1];
    var h = (CM.clubUI ? CM.clubUI.top(S) : '') + (CM.onlineUI ? CM.onlineUI.card(S) : '') + '<section class="card"><div class="ch"><b>Finanzas</b><small>Balance semanal (salarios y patrocinios se cobran cada 7 días)</small></div><div class="kv"><span>Saldo</span><b class="' + (S.money < 0 ? 'neg' : '') + '">' + CM.money(S.money) + '</b>';
    var sal = 0; CM.teamPlayers(S, S.userId).forEach(function (p) { if (!p.academy) sal += CM.salaryOf(S, p); });
    var stf = 0; for (var k in S.staff) stf += CM.STAFF[k].wage[S.staff[k] || 0];
    var up = CM.clubUpkeep ? CM.clubUpkeep(S) : 0; for (k in S.rooms) up += CM.ROOMS[k].upkeep[S.rooms[k]] || 0;
    var spn = 0; S.sponsors.forEach(function (s) { spn += s.fee; });
    var sg = function (v, neg) { return v ? '<b class="' + (neg ? 'neg">−' : 'pos">+') + CM.money(v) + '</b>' : '<b class="muted">0 €</b>'; };
    h += '<span>Salarios</span>' + sg(sal, 1) + '<span>Staff</span>' + sg(stf, 1) + '<span>Instalaciones</span>' + sg(up, 1) + '<span>Patrocinios</span>' + sg(spn, 0) + '<span>Neto semanal fijo</span><b>' + CM.money(spn - sal - stf - up) + '</b></div>';
    var hist = S.fin.slice(-6);
    if (hist.length) h += '<div class="finhist">' + hist.map(function (f) { var i = 0, e = 0, k2; for (k2 in f.inc) i += f.inc[k2]; for (k2 in f.exp) e += f.exp[k2]; return '<div><small>T' + f.s + ' S' + f.w + '</small><b class="pos">+' + CM.fmt(i) + '</b><b class="neg">−' + CM.fmt(e) + '</b></div>'; }).join('') + '</div>';
    h += '</section>';
    h += '<section class="card"><div class="ch"><b>Medios: ' + CM.MEDIA[ml].n + '</b><small>' + Math.round(S.mp) + ' puntos' + (next ? ' · siguiente nivel (' + next.n + ') a ' + next.mp : '') + '. Suben con victorias, fama de tus jugadores y misiones.</small></div>' + (next ? '<div class="prog"><u style="width:' + Math.min(100, (S.mp - CM.MEDIA[ml].mp) / (next.mp - CM.MEDIA[ml].mp) * 100) + '%"></u></div>' : '') + '</section>';
    h += '<section class="card"><div class="ch"><b>Patrocinadores (' + S.sponsors.length + '/3)</b><small>Cada contrato tiene cuota semanal, duración y cláusula de rescisión. Proponen 3 misiones por semana.</small></div>';
    h += S.sponsors.map(function (sp) {
      var inf = CM.sponsorInfo(sp.name), pen = CM.sponsorPenalty(sp), cd = (sp.fails || 0) >= 2;
      return '<div class="spon"><div class="shead">' + CM.sponsorLogo(sp.name, 40) + '<div><b>' + E(sp.name) + '</b><small>' + E(inf.sector) + ' · «' + E(inf.slogan) + '»</small></div></div>' +
        '<div class="kv ctr"><span>Cuota</span><b>' + CM.money(sp.fee) + '/sem</b><span>Duración</span><b>' + sp.left + ' de ' + sp.weeks + ' semanas restantes</b><span>Rescisión anticipada</span><b>' + CM.money(pen) + '</b></div>' +
        (cd ? '<p class="warn">Aviso: llevas ' + sp.fails + ' semanas sin cumplir ninguna misión. Si sigue así, romperán el contrato.</p>' : '') +
        (sp.missions || []).map(function (m) { var cur = Math.min(CM.missionProgress(S, m), m.x); return '<div class="mis ' + (m.done ? 'done' : '') + '">' + (m.done ? CM.ic('check', 'sm ok') : CM.ic('box', 'sm')) + ' ' + E(m.n) + ' <small>' + cur + '/' + m.x + ' · ' + CM.money(m.reward) + '</small></div>'; }).join('') +
        '<button class="mini" data-act="sponsor-end" data-id="' + E(sp.id) + '">Rescindir contrato</button></div>';
    }).join('');
    if (!S.staff.pr) h += '<p class="muted">Contrata a un responsable de relaciones públicas para recibir ofertas.</p>';
    else if (!S.offers.length && S.sponsors.length < 3) h += '<p class="muted">No hay más ofertas esta semana. Llegarán nuevas el próximo cierre semanal (un nivel de RR. PP. mayor trae más ofertas).</p>';
    var cds = Object.keys(S.sponsorCd || {}).filter(function (n) { return CM.sponsorCooldown(S, n) > 0; });
    h += S.offers.map(function (o) {
      var inf = CM.sponsorInfo(o.name), pen = CM.sponsorPenalty({ fee: o.fee, left: o.weeks });
      return '<div class="offer"><div class="shead">' + CM.sponsorLogo(o.name, 40) + '<div><b>' + E(o.name) + '</b><small>' + E(inf.sector) + ' · «' + E(inf.slogan) + '»</small></div></div>' +
        '<p class="sdesc">' + E(inf.desc) + '</p>' +
        '<p class="terms">Pagan <b>' + CM.money(o.fee) + '/sem</b> durante <b>' + o.weeks + (o.weeks === 1 ? ' semana' : ' semanas') + '</b> (total ' + CM.money(o.fee * o.weeks) + '). Si rescindes antes de tiempo pagas <b>' + CM.money(pen) + '</b> y no volverán a negociar contigo durante 21 días. Oferta válida hasta el día ' + o.exp + '.</p>' +
        '<button class="mini primary" data-act="sponsor" data-id="' + E(o.id) + '">Firmar contrato</button></div>';
    }).join('');
    if (cds.length) h += '<p class="muted">Sin negociar contigo: ' + cds.map(function (n) { return E(n) + ' (' + CM.sponsorCooldown(S, n) + ' d)'; }).join(', ') + '.</p>';
    h += '</section>';
    h += CM.clubUI ? CM.clubUI.staffCard(S) + CM.clubUI.bootCard(S) + CM.clubUI.ileagueCard(S) : '';
    h += CM.shareUI ? CM.shareUI.card(S) : '';
    h += '<section class="card"><div class="ch"><b>Partida</b></div><div class="row2"><button data-act="export">Exportar partida</button><button data-act="import">Importar</button></div><button data-act="tut-restart">Repetir el tutorial</button><button class="danger" data-act="reset">Borrar partida y empezar de cero</button><p class="tiny muted">FPSManager · prototipo v0.3 · Guardado automático en este dispositivo.</p></section>';
    return h;
  }

  // ------------------------------------------------------------------ modales
  // el botón «atrás» del móvil cierra la ventana abierta (se añade una entrada al historial al abrirla)
  var mHist = false, mSkipPop = false;
  // key: si la ventana abierta es la misma (p. ej. la ficha del mismo jugador tras pulsar «+1»), se repinta en el sitio:
  // sin volver arriba ni repetir la animación
  function modal(html, cls, key) {
    var m = $('#modal'), cur = key && m.className === 'on' ? m.querySelector('.sheet') : null;
    if (cur && cur.getAttribute('data-mk') === key) {
      var top = cur.scrollTop; cur.className = 'sheet still ' + (cls || '');
      cur.innerHTML = '<button class="x" aria-label="Cerrar" data-act="close">' + CM.ic('close') + '</button>' + html; cur.scrollTop = top; return;
    }
    m.innerHTML = '<div class="sheet ' + (cls || '') + '"' + (key ? ' data-mk="' + E(key) + '"' : '') + '><button class="x" aria-label="Cerrar" data-act="close">' + CM.ic('close') + '</button>' + html + '</div>'; m.className = 'on';
    if (!mHist && !mSkipPop) { try { history.pushState({ cmModal: 1 }, ''); mHist = true; } catch (e) {} }
  }
  function ask(text, yes) {
    UI._yes = yes;
    modal('<div class="ch"><b>¿Seguro?</b><small>' + E(text) + '</small></div><div class="row2"><button data-act="close">Cancelar</button><button class="primary" data-act="ask-yes">Sí</button></div>');
  }
  // elegir el cambio: 'in' = el jugador entra y eliges a qué titular sustituye; 'out' = sale y eliges quién entra
  function swapModal(id, dir) {
    var u = S.teams[S.userId], me = S.players[id]; CM.lineupPlayers(S, S.userId);
    var opts = dir === 'in' ? u.lineup.map(function (x) { return S.players[x]; }).filter(Boolean)
      : CM.teamPlayers(S, S.userId).filter(function (p) { return !p.academy && u.lineup.indexOf(p.id) < 0; }).sort(function (a, b) { return CM.totalSkill(b) - CM.totalSkill(a); });
    var h = '<div class="ch"><b>' + CM.ic('team') + (dir === 'in' ? E(me.nick) + ' entra en la alineación' : E(me.nick) + ' sale de la alineación') + '</b><small>' + (dir === 'in' ? 'Ya hay 5 titulares. Elige por quién entra: ocupa su mismo puesto.' : 'Elige quién entra en su puesto.') + '</small></div>';
    h += '<div class="swap-me">' + av(me, 36) + '<span><b>' + E(me.nick) + '</b><small>media ' + Math.round(CM.avgSkill(me)) + ' · energía ' + Math.round(CM.enOf(me)) + (me.inj ? ' · con sobrecarga' : '') + '</small></span><i>' + (dir === 'in' ? 'entra' : 'sale') + '</i></div>';
    h += '<div class="swap-list">' + opts.map(function (p) {
      var pos = u.lineup.indexOf(p.id), d = Math.round(CM.avgSkill(me) - CM.avgSkill(p)), dTxt = dir === 'in' ? (d > 0 ? '+' + d : d) : (d < 0 ? '+' + -d : -d);
      return '<button class="swap-o" data-act="lu-swap" data-in="' + E(dir === 'in' ? id : p.id) + '" data-out="' + E(dir === 'in' ? p.id : id) + '">' + av(p, 32) + '<span><b>' + E(p.nick) + (pos === 0 ? ' · líder' : '') + '</b><small>media ' + Math.round(CM.avgSkill(p)) + ' · energía ' + Math.round(CM.enOf(p)) + (p.inj ? ' · con sobrecarga' : '') + '</small></span><em class="' + (+dTxt > 0 ? 'up' : +dTxt < 0 ? 'dn' : '') + '">' + dTxt + '</em><i>' + (dir === 'in' ? 'sale' : 'entra') + '</i></button>';
    }).join('') + '</div>';
    if (dir === 'out') h += '<button class="swap-auto" data-act="lu-out" data-auto="1" data-id="' + E(id) + '">Que entre el primero del banquillo</button>';
    h += '<p class="tiny muted">El número compara la media de skills: lo que gana (verde) o pierde (rojo) el equipo con el cambio.</p>';
    modal(h, 'swapm');
  }
  function closeModal() {
    $('#modal').className = ''; $('#modal').innerHTML = '';
    if (mHist) { mHist = false; mSkipPop = true; try { history.back(); } catch (e) { mSkipPop = false; } }
  }
  // deslizar hacia la derecha (como «atrás» en TikTok o iOS) cierra la ventana abierta, igual que la X
  (function () {
    var sx = 0, sy = 0, lx = 0, ly = 0, on = false, lock = '';
    function blocked(t) { return t && t.closest && t.closest('input,textarea,select,canvas,[data-noswipe]'); }
    function sheet() { return $('#modal .sheet'); }
    function reset() { var sh = sheet(); if (sh) { sh.style.transition = 'transform .15s, opacity .15s'; sh.style.transform = ''; sh.style.opacity = ''; } }
    function done() {
      if (!on) return; on = false;
      var dx = lx - sx, dy = ly - sy;
      if (lock === 'x' && dx > 60 && Math.abs(dy) < dx) closeAct(); else reset();
    }
    document.addEventListener('touchstart', function (e) {
      on = false; lock = ''; if (e.touches.length !== 1 || $('#modal').className !== 'on' || blocked(e.target) || !(e.target.closest && e.target.closest('#modal'))) return;
      sx = lx = e.touches[0].clientX; sy = ly = e.touches[0].clientY; on = true;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!on) return; lx = e.touches[0].clientX; ly = e.touches[0].clientY;
      var dx = lx - sx, dy = ly - sy, sh = sheet();
      if (!lock && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) lock = dx > 0 && Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (lock === 'y') { on = false; return; } // es scroll vertical (o hacia la izquierda): no tocamos nada
      if (lock === 'x') {
        if (e.cancelable) e.preventDefault(); // que no se mueva la ficha arriba y abajo mientras se arrastra
        if (sh) { sh.style.transition = 'none'; sh.style.transform = 'translateX(' + Math.max(0, Math.min(dx, 400)) + 'px)'; sh.style.opacity = String(Math.max(0.4, 1 - dx / 450)); }
      }
    }, { passive: false });
    document.addEventListener('touchend', done, { passive: true });
    document.addEventListener('touchcancel', done, { passive: true });
  })();
  // cerrar como la X (también cancela la instrucción del coach si estaba abierta)
  function closeAct() { closeModal(); if (UI._co) { var cc = UI._co; UI._co = null; cc.cancel(); } }
  window.addEventListener('popstate', function () {
    var open = $('#modal').className === 'on';
    if (mSkipPop) { mSkipPop = false; if (open && !mHist) { try { history.pushState({ cmModal: 1 }, ''); mHist = true; } catch (e) {} } return; }
    if (!open) return;
    mHist = false; closeModal();
    if (UI._co) { var cc = UI._co; UI._co = null; cc.cancel(); }
  });
  // API para módulos de interfaz en otros archivos (clubui.js, wiki…): acceso al estado y a los helpers
  UI.x = { S: function () { return S; }, save: function () { save(); }, render: function () { render(); }, modal: function (h, c, k) { modal(h, c, k); }, closeModal: function () { closeModal(); }, ask: function (t, y) { ask(t, y); }, av: function (p, n) { return av(p, n); }, prow: function (p, pos) { return prow(p, pos); }, playerModal: function (id) { playerModal(id); }, tab: function (t) { if (t) { tab = t; } return tab; }, sub: sub };
  UI.modal = modal; UI.closeModal = closeModal;

  // instrucciones del coach durante el partido (no gastan tiempo muerto)
  UI.coachModal = function (M, ut, nextSide, done) {
    var cur = CM.coachOf(M, ut), call = M.coachSite[ut] || '';
    function draw() {
      var h = '<div class="ch"><b>' + CM.ic('mega') + ' Instrucciones del coach</b><small>Se aplican desde la próxima ronda. Cambian un poco cómo juegan tus 5 jugadores.</small></div>';
      h += '<div class="coach-grid">' + Object.keys(CM.COACH).map(function (k) { var c = CM.COACH[k]; return '<button class="coach-opt' + (k === cur ? ' on' : '') + '" data-act="co-st" data-v="' + k + '"><b>' + E(c.n) + '</b><small>' + E(c.d) + '</small></button>'; }).join('') + '</div>';
      h += '<div class="ch" style="margin-top:12px"><b>Próxima ronda</b><small>Vais de ' + (nextSide === 'T' ? 'atacantes (T): elige a qué site vais.' : 'defensores (CT): elige qué site reforzáis.') + ' Solo vale para una ronda.</small></div>';
      h += '<div class="seg">' + [['', 'Según el plan'], ['A', (nextSide === 'T' ? 'Ir a ' : 'Reforzar ') + 'A'], ['B', (nextSide === 'T' ? 'Ir a ' : 'Reforzar ') + 'B']].map(function (o) { return '<button data-act="co-site" data-v="' + o[0] + '" class="' + (o[0] === call ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>';
      h += '<button class="primary big" data-act="co-ok">Dar instrucciones</button>';
      modal(h, 'coach');
    }
    draw();
    UI._co = {
      st: function (v) { cur = v; draw(); }, site: function (v) { call = v; draw(); },
      ok: function () { M.coach[ut] = cur; M.coachSite[ut] = call || null; closeModal(); CM.toast('Instrucción: ' + CM.COACH[cur].n + (call ? ' · ' + (nextSide === 'T' ? 'ir a ' : 'reforzar ') + call : '')); done(); },
      cancel: done
    };
  };

  UI.timeoutModal = function (M, ut, done) {
    var tac = M.teams[ut].tac, h = '<div class="ch"><b>' + CM.ic('clock') + ' Tiempo muerto</b><small>Fuerza un plan para las próximas rondas o deja que el entrenador varíe.</small></div>';
    ['T', 'CT'].forEach(function (side) {
      h += '<label class="inline">' + (side === 'T' ? 'Ataque' : 'Defensa') + ' <select data-to="' + side + '"><option value="">Variar (automático)</option>' + tac[side].map(function (p, i) { return p.off ? '' : '<option value="' + i + '"' + (p._forced ? ' selected' : '') + '>' + E(p.name) + '</option>'; }).join('') + '</select></label>';
    });
    h += '<label class="inline">Economía <select data-to="eco"><option value="save">Conservadora</option><option value="normal">Normal</option><option value="force">Agresiva</option>' + (tac.eco === 'custom' ? '<option value="custom">Personalizada</option>' : '') + '</select></label><button class="primary big" data-act="to-ok">Reanudar</button>';
    modal(h);
    $('[data-to=eco]').value = tac.eco || 'normal';
    UI._toDone = function () {
      ['T', 'CT'].forEach(function (side) {
        var v = $('[data-to=' + side + ']').value;
        tac[side].forEach(function (p, i) { if (p._w0 == null) p._w0 = p.w == null ? 1 : p.w; p._forced = v !== '' && +v === i; p.w = v === '' ? p._w0 : (p._forced ? 1000 : 0.001); });
      });
      tac.eco = $('[data-to=eco]').value; closeModal(); done();
    };
  };

  // ------------------------------------------------------------------ partidos
  function startMatch(kind, mode) {
    var oppId, fx = null;
    var cm = kind === 'cup' ? CM.cupMatch(S) : null; if (kind === 'cup' && !cm) return;
    if (kind === 'league') { fx = CM.userFixture(S); oppId = fx.h === S.userId ? fx.a : fx.h; }
    else if (cm) { fx = cm; oppId = cm.opp; }
    else {
      oppId = CM.scrimOpponent(S, CM.clubUI ? CM.clubUI.scrimPick : null);
      var pcwH = CM.pcwHour ? CM.pcwHour(S, oppId) : null, pcwClash = pcwH != null && CM.slotClash(S, pcwH);
      if (pcwClash) { CM.toast('El PCW con ' + S.teams[oppId].name + ' es a las ' + CM.hh(pcwH) + ': ' + pcwClash.replace(/^A las [0-9:]+ ya tienes /, 'a esa hora ya tienes ').replace('. Elige otra hora.', '. Elige otro rival.'), 5000); return; }
    }
    var home = fx ? fx.h : S.userId, away = fx ? fx.a : oppId;
    var M = CM.createMatch(S, home, away, CM.matchMapId(S, kind));
    var evK = { league: 'liga', cup: 'torneo', scrim: 'scrim' }[kind] || kind;
    if (CM.ev) CM.ev('/partida/empieza/' + evK + '-' + (mode === 'quick' ? 'rapido' : 'directo'));
    function done(M2) {
      if (kind === 'league') CM.recordLeagueMatch(S, fx, M2); else if (kind === 'cup') CM.recordCupMatch(S, M2); else { S.scrimDay = S.season * 100 + S.day; if (CM.pcwHour) S.scrimH = CM.pcwHour(S, oppId); }
      var snap = CM.progSnap ? CM.progSnap(S) : null;
      var res = CM.applyMatch(S, M2, kind);
      UI._pg = snap ? { rows: CM.progDiff(S, snap), kind: kind } : null; save();
      showResult(M2, res, kind);
      if (CM.ev) { CM.ev('/partida/termina/' + evK); if (kind === 'league') CM.ev('/liga/temporada-' + Math.min(S.season, 10)); }
    }
    if (mode === 'quick') { M.simulateRest(); done(M); return; }
    var ov = $('#overlay'); ov.className = 'on'; ov.innerHTML = '<div class="ov-host"></div>';
    UI.viewer = new CM.Viewer($('.ov-host', ov), M, { onEnd: function (M2) { done(M2); } });
  }
  function showResult(M, res, kind) {
    var ov = $('#overlay'); ov.className = 'on';
    if (CM.resultsHtml) {
      var D = CM.matchSummary(M, res, kind); if (CM.storeReplay) CM.storeReplay(M, D); S.lastRes = D; if (kind === 'league') S.lastLeagueRes = D; save(); CM.resultsReset(D);
      ov.innerHTML = '<div class="ov-host scroll">' + CM.resultsHtml(D).replace(/<\/div>$/, '<button class="primary big" data-act="res-ok">Continuar</button></div>') + '</div>';
      return;
    }
    var ut = M.teams[0].user ? 0 : 1, won = M.winner === ut;
    var h = '<div class="res"><div class="kicker">' + (kind === 'league' ? 'Liga' : kind === 'cup' ? 'Torneo' : 'Scrim') + ' · ' + M.def.name + '</div><div class="final ' + (won ? 'win' : 'loss') + '"><span>' + E(M.teams[0].tag) + '</span><b>' + M.score[0] + ' – ' + M.score[1] + '</b><span>' + E(M.teams[1].tag) + '</span></div>' +
      '<p class="center">' + (won ? '¡Victoria!' : 'Derrota') + (res.mvp ? ' · MVP: <b>' + E(res.mvp.nick) + '</b> (' + res.best.toFixed(2) + ')' : '') + '</p>';
    M.teams.forEach(function (tm) {
      h += '<table class="tbl sb"><tr><th>' + E(tm.name) + '</th><th>K</th><th>D</th><th>A</th><th>ADR</th><th>KAST</th><th>HS%</th><th>Rating</th></tr>' + tm.players.map(function (p) {
        var s = M.stats[p.id], R = Math.max(1, M.round), rt = M.rating(p.id);
        return '<tr><td>' + E(p.nick) + '</td><td>' + s.k + '</td><td>' + s.d + '</td><td>' + s.a + '</td><td>' + Math.round(s.dmg / R) + '</td><td>' + Math.round(s.kast / R * 100) + '%</td><td>' + (s.k ? Math.round(s.hs / s.k * 100) : 0) + '%</td><td class="' + (rt >= 1.1 ? 'pos' : rt < 0.9 ? 'neg' : '') + '">' + rt.toFixed(2) + '</td></tr>';
      }).join('') + '</table>';
    });
    var rounds = M.history.map(function (r) { return '<i class="' + (r.w === ut ? 'w' : 'l') + ' ' + r.side + '" title="R' + r.r + ' ' + r.reason + '">' + ({ bomb: CM.ic('bomb', 'sm'), defuse: CM.ic('check', 'sm'), elim: '', time: CM.ic('clock', 'sm') }[r.reason] || '') + '</i>'; }).join('');
    h += '<div class="rounds">' + rounds + '</div><button class="primary big" data-act="res-ok">Continuar</button></div>';
    ov.innerHTML = '<div class="ov-host scroll">' + h + '</div>';
  }

  // ------------------------------------------------------------------ eventos
  function onChange(e) {
    var t = e.target;
    if (t.dataset.ch && CM.UIX['ch-' + t.dataset.ch]) { CM.UIX['ch-' + t.dataset.ch](t); return; } // selectores de otros módulos (p. ej. la hora de la liga interna)
    if (t.dataset.ch === 'eco') { CM.userTac(S, tacMap).eco = t.value; if (t.value === 'custom' && !CM.userTac(S, tacMap).ecoTh) CM.userTac(S, tacMap).ecoTh = { full: 4, force: 0, crit: true }; save(); render(); CM.toast('Política económica actualizada'); }
    if (t.dataset.ch === 'afterplant') {
      var pl = CM.userTac(S, tacMap)[t.dataset.side][+t.dataset.i]; if (!pl) return;
      if (t.dataset.side === 'T') { if (CM.POSTPLANT[t.value]) pl.post = t.value; } else if (CM.RETAKE[t.value]) pl.retake = t.value;
      save(); CM.toast(pl.name + ': ' + (t.dataset.side === 'T' ? CM.POSTPLANT[pl.post] : CM.RETAKE[pl.retake]));
    }
    if (/^eco-/.test(t.dataset.ch || '')) {
      var th = CM.userTac(S, tacMap).ecoTh = CM.userTac(S, tacMap).ecoTh || { full: 4, force: 0, crit: true };
      if (t.dataset.ch === 'eco-full') th.full = CM.clamp(+t.value || 4, 1, 5);
      if (t.dataset.ch === 'eco-force') th.force = CM.clamp(+t.value || 0, 0, 10000);
      if (t.dataset.ch === 'eco-crit') th.crit = !!t.checked;
      save(); CM.toast('Umbrales de eco guardados');
    }
    if (t.id === 'import-file') {
      var f = t.files[0]; if (!f) return; var r = new FileReader();
      r.onload = function () { try { if (String(r.result).length > 3e6) throw 0; var d = CM.sanitizeSave(JSON.parse(r.result)); S = CM.S = d; save(); closeModal(); render(); CM.toast('Partida importada'); } catch (x) { CM.toast('Archivo no válido'); } };
      r.readAsText(f);
    }
  }
  function onClick(e) {
    var tb = e.target.closest('[data-tab]');
    if (tb) { tab = tb.dataset.tab; closeModal(); render(); $('#view').scrollTop = 0; return; }
    var el = e.target.closest('[data-act]'); if (!el) return;
    var a = el.dataset.act, id = el.dataset.id, err;
    function keep() { var v = $('#view'); if (v) v._keep = v.scrollTop; }
    if (CM.UIX && Object.prototype.hasOwnProperty.call(CM.UIX, a)) { keep(); CM.UIX[a](el, id, e); return; } // acciones de módulos externos
    switch (a) {
      case 'ngcolor': document.querySelectorAll('.colors button').forEach(function (b) { b.classList.remove('on'); }); el.classList.add('on'); break;
      case 'newgame': {
        var c = $('.colors button.on'); S = CM.S = CM.newGame($('#ng-name').value.trim() || 'Mi Clan', $('#ng-tag').value.trim() || 'CLAN', c ? c.dataset.c : '#f0a830');
        S.tac.dust2 = CM.defaultTac(); save(); tab = 'home'; $('#app').innerHTML = ''; render(); if (CM.tutStart) CM.tutStart(); if (CM.shareUI) CM.shareUI.pending(); if (CM.ev) CM.ev('/alta', true); break;
      }
      case 'close': closeModal(); if (UI._co) { var cc = UI._co; UI._co = null; cc.cancel(); } break;
      case 'ask-yes': { var fy = UI._yes; UI._yes = null; closeModal(); fy && fy(); break; }
      case 'advance': {
        var snap0 = CM.progSnap ? CM.progSnap(S) : null;
        var r = CM.advanceDay(S); if (r.blocked) { CM.toast(r.blocked); break; }
        if (CM.clubUI && CM.clubUI.ilStore) CM.clubUI.ilStore(); // lo programado se ha jugado al cerrar el día
        var pg = snap0 ? CM.progDiff(S, snap0) : null;
        save(); render();
        if (pg && CM.progModal(S, pg, 'Progreso del día', 'Entrenamiento, descanso y energía de tu plantilla.')) break;
        if (r.gained.length) CM.toast('Entrenamiento: ' + r.gained.map(function (g) { return g[0] + ' +' + g[2] + ' ' + sk(g[1]).s; }).join(', '), 3500);
        break;
      }
      case 'play': CM.SFX && CM.SFX.init(); startMatch('league', el.dataset.mode); break;
      case 'scrim': CM.SFX && CM.SFX.init(); startMatch('scrim', el.dataset.mode); break;
      case 'cup-play': CM.SFX && CM.SFX.init(); startMatch('cup', el.dataset.mode); break;
      case 'cup-reg': err = CM.cupRegister(S, el.dataset.day, el.dataset.on === '1'); if (err) CM.toast(err); else { save(); keep(); render(); CM.toast(el.dataset.on === '1' ? 'Inscrito en el torneo' : 'Inscripción cancelada'); } break;
      case 'res-ok': $('#overlay').className = ''; $('#overlay').innerHTML = ''; UI.viewer = null; render(); if (UI._pg && CM.progModal) { CM.progModal(S, UI._pg.rows, 'Después del partido', UI._pg.kind !== 'scrim' ? 'Experiencia, forma y cansancio del partido oficial.' : 'Experiencia, forma y cansancio del partido de entrenamiento.'); UI._pg = null; } break;
      case 'player': playerModal(id); break;
      case 'team': teamModal(id); break;
      case 'focus': S.players[id].focus = el.dataset.k; save(); playerModal(id); keep(); render(); break;
      case 'limit': CM.assignLimit(S, id, el.dataset.k); save(); playerModal(id); keep(); render(); break;
      case 'pact': S.players[id].act = el.dataset.v; save(); playerModal(id); keep(); render(); break;
      case 'talent': if (CM.buyTalent(S, S.players[id], el.dataset.k)) { save(); playerModal(id); keep(); render(); } break;
      case 'lu-in': { var u = S.teams[S.userId]; CM.lineupPlayers(S, S.userId); if (u.lineup.length >= 5) { swapModal(id, 'in'); break; } u.lineup.push(id); save(); closeModal(); keep(); render(); CM.toast('Entra en la alineación'); break; }
      case 'lu-swap': { // cambio elegido: el que entra ocupa el puesto del que sale (el líder sigue siendo el puesto 1)
        var us = S.teams[S.userId]; CM.lineupPlayers(S, S.userId); var pin = el.dataset.in, pout = el.dataset.out, ix = us.lineup.indexOf(pout);
        if (!S.players[pin] || !S.players[pout] || ix < 0 || us.lineup.indexOf(pin) >= 0) break;
        us.lineup[ix] = pin; save(); closeModal(); keep(); render(); CM.toast(S.players[pin].nick + ' entra por ' + S.players[pout].nick); break; }
      case 'lu-out': { if (el.dataset.auto !== '1' && CM.teamPlayers(S, S.userId).some(function (p) { return !p.academy && S.teams[S.userId].lineup.indexOf(p.id) < 0; })) { swapModal(id, 'out'); break; } var u2 = S.teams[S.userId]; u2.lineup = u2.lineup.filter(function (x) { return x !== id; }); var bench = CM.teamPlayers(S, S.userId).filter(function (p) { return !p.academy && u2.lineup.indexOf(p.id) < 0 && p.id !== id; }); if (bench.length) u2.lineup.push(bench[0].id); else u2.lineup.push(id); save(); closeModal(); keep(); render(); break; }
      case 'boot': err = CM.startBoot(S); if (err) CM.toast(err); else { save(); render(); CM.toast('¡De concentración! Una semana entrenando un 30 % más'); } break;
      case 'renew': err = CM.renewPlayer(S, id); if (err) CM.toast(err); else { save(); playerModal(id); keep(); render(); CM.toast(S.players[id].nick + ' renueva ' + CM.CTR.years + ' temporadas'); } break;
      case 'rename': { var ri = document.getElementById('rn-' + id); err = CM.renamePlayer(S, id, ri ? ri.value : ''); if (err) CM.toast(err); else { save(); playerModal(id); keep(); render(); CM.toast('Ahora se llama ' + S.players[id].nick); } break; }
      case 'lu-lead': { var u3 = S.teams[S.userId]; u3.lineup = [id].concat(u3.lineup.filter(function (x) { return x !== id; })); save(); closeModal(); keep(); render(); CM.toast(S.players[id].nick + ' es el nuevo líder'); break; }
      case 'analysis': err = CM.startAnalysis(S, id); if (err) CM.toast(err); else { save(); CM.toast('Sesión de análisis de 7 días iniciada'); closeModal(); render(); } break;
      case 'sell': err = CM.listForSale(S, id); if (err) CM.toast(err); else { save(); closeModal(); render(); CM.toast('Puesto en la lista de transferibles (3 días)'); } break;
      case 'release': ask('Despedir a ' + S.players[id].nick + '.', function () { err = CM.releasePlayer(S, id); if (err) CM.toast(err); else { save(); render(); } }); break;
      case 'promote': err = CM.promote(S, id); if (err) CM.toast(err); else { save(); closeModal(); render(); } break;
      case 'sub': sub[el.dataset.s] = el.dataset.v; render(); break;
      case 'bid': { err = CM.placeBid(S, id); keep(); if (err === 'ai') { var aa = S.trans.filter(function (x) { return x.id === id; })[0]; CM.toast('¡' + (aa ? CM.aucLeader(S, aa) : 'Otro clan') + ' ha subido la puja!'); } else if (err) CM.toast(err); else CM.toast('Puja realizada'); save(); render(); break; }
      case 'interview': err = CM.startInterview(S, id); if (err) CM.toast(err); else { save(); keep(); render(); CM.toast('Entrevista en marcha: ' + CM.ivHours(S) + ' h. Irás viendo sus límites.'); } break;
      case 'tryout': err = CM.signTryout(S, id); if (err) CM.toast(err); else { save(); keep(); render(); } break;
      case 'md': { var cur = sub.md != null ? sub.md : Math.max(0, Math.floor((S.day - 1) / 2)); sub.md = CM.clamp(cur + (+el.dataset.d), 0, S.league.fixtures.length - 1); keep(); render(); break; }
      case 'sponsor': err = CM.signSponsor(S, id); if (err) CM.toast(err); else { save(); keep(); render(); } break;
      case 'staff': CM.setStaff(S, el.dataset.k, (S.staff[el.dataset.k] || 0) + (+el.dataset.d)); save(); keep(); render(); break;
      case 'sponsor-end': { var sps = S.sponsors.filter(function (x) { return x.id === id; })[0]; if (!sps) break; ask('Rescindir el contrato con ' + sps.name + ' te costará ' + CM.money(CM.sponsorPenalty(sps)) + ' de penalización y no volverán a negociar contigo durante 21 días. Quedan ' + sps.left + ' semanas de cuota (' + CM.money(sps.fee * sps.left) + ').', function () { err = CM.cancelSponsor(S, id); if (err) CM.toast(err); else { save(); keep(); render(); CM.toast('Contrato rescindido'); } }); break; }
      case 'room+': err = CM.upgradeRoom(S, el.dataset.k); if (err) CM.toast(err); else { save(); keep(); render(); } break;
      case 'room-': err = CM.downgradeRoom(S, el.dataset.k); if (err) CM.toast(err); else { save(); keep(); render(); } break;
      case 'pw': { var p = CM.userTac(S, tacMap)[el.dataset.side][+el.dataset.i]; p.w = CM.clamp(Math.round(((p.w == null ? 1 : p.w) + 0.2 * (+el.dataset.d)) * 10) / 10, 0.2, 5); save(); keep(); render(); break; }
      case 'ptoggle': { var p2 = CM.userTac(S, tacMap)[el.dataset.side][+el.dataset.i]; var act = CM.userTac(S, tacMap)[el.dataset.side].filter(function (x) { return !x.off; }).length; if (!p2.off && act <= 1) { CM.toast('Debe quedar al menos un plan activo'); break; } p2.off = !p2.off; save(); keep(); render(); break; }
      case 'pedit': openEditor(el.dataset.side, +el.dataset.i); break;
      case 'newplan': openEditor(el.dataset.side, null); break;
      case 'pdel': { var sd = el.dataset.side, ix = +el.dataset.i; ask('Borrar esta táctica.', function () { CM.userTac(S, tacMap)[sd].splice(ix, 1); save(); render(); }); } break;
      case 'onlymine': { var sd2 = el.dataset.side; CM.userTac(S, tacMap)[sd2].forEach(function (p) { p.off = !p.custom; }); save(); keep(); render(); CM.toast('Ahora solo se usan tus tácticas en ' + (sd2 === 'T' ? 'ataque' : 'defensa')); break; }
      case 'resettac': ask('Restaurar las tácticas por defecto de ' + CM.MAPS[tacMap].name + '. Se borrarán las tuyas en este mapa.', function () { S.tac[tacMap] = CM.defaultTac(tacMap); save(); render(); }); break;
      case 'tacmap': if (CM.MAP_POOL.indexOf(el.dataset.k) >= 0) { tacMap = el.dataset.k; render(); } break;
      case 'to-ok': UI._toDone && UI._toDone(); break;
      case 'co-st': UI._co && UI._co.st(el.dataset.v); break;
      case 'co-site': UI._co && UI._co.site(el.dataset.v); break;
      case 'co-ok': if (UI._co) { var co = UI._co; UI._co = null; co.ok(); } break;
      case 'export': modal('<div class="ch"><b>Exportar partida</b><small>Copia este texto y guárdalo (notas, correo…). Para recuperarla, usa Importar y pégalo.</small></div><textarea id="exp-txt" readonly rows="6">' + E(JSON.stringify(S)) + '</textarea><button class="primary big" data-act="copy-exp">Copiar</button>'); break;
      case 'copy-exp': { var ta = $('#exp-txt'); ta.select(); var okc = function () { CM.toast('Copiado'); }; if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(okc, function () { document.execCommand('copy'); okc(); }); else { document.execCommand('copy'); okc(); } break; }
      case 'imp-go': { try { var raw = $('#imp-txt').value; if (raw.length > 3e6) throw 0; var d = CM.sanitizeSave(JSON.parse(raw)); S = CM.S = d; save(); closeModal(); render(); CM.toast('Partida importada'); } catch (x) { CM.toast('Texto no válido'); } break; }
      case 'import': modal('<div class="ch"><b>Importar partida</b><small>Pega el texto exportado o elige un archivo .json.</small></div><textarea id="imp-txt" rows="6"></textarea><button class="primary big" data-act="imp-go">Importar texto</button><input type="file" id="import-file" accept=".json,application/json">'); break;
      case 'reset': ask('Se perderá la partida actual.', function () { CM.wipe(); location.reload(); }); break;
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
