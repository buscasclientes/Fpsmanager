/* Interfaz del modo online (Club → «Ligas online»): entrar con un nick, subir el club, liga rápida con otros jugadores,
   ligas privadas con código, clasificación, calendario (una jornada al día a las 22:00 de Madrid) y ver los partidos.
   La lógica y las llamadas al servidor viven en online.js. */
(function (G) {
  var CM = G.CM, E = CM.esc, ON = CM.online, OU = CM.onlineUI = {};
  CM.UIX = CM.UIX || {};
  var UIX = CM.UIX, cache = { leagues: null, t: 0 }, busy = false;
  function X() { return CM.UI.x; }
  function S() { return X().S(); }
  function err(e) { CM.toast((e && e.message) || 'No se pudo conectar con el servidor online', 4500); }
  function when(iso) {
    try {
      var d = new Date(iso), now = new Date(), day = new Date(d); day.setHours(0, 0, 0, 0); var t0 = new Date(now); t0.setHours(0, 0, 0, 0);
      var diff = Math.round((day - t0) / 86400000), hm = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
      return (diff === 0 ? 'hoy' : diff === 1 ? 'mañana' : diff === -1 ? 'ayer' : d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })) + ' ' + hm;
    } catch (e) { return ''; }
  }
  function crest(c) { return c ? '<span class="crest" style="--tc:' + E(/^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#888888') + '">' + E((c.tag || '?').slice(0, 3)) + '</span>' : ''; }
  var PRIV = '<a href="privacidad.html" target="_blank" rel="noopener">Política de privacidad</a>';
  function stName(st) { return st === 'open' ? 'esperando equipos' : st === 'running' ? 'en juego' : 'terminada'; }

  // ------------------------------------------------------------------ tarjeta en Club
  OU.card = function () {
    var s = ON.sess(), h = '<section class="card on-card" id="on-card"><div class="ch"><b>' + CM.ic('cloud') + 'Ligas online</b><small>Juega contra otros mánagers de España y Europa: una jornada cada día a las 22:00 (hora de Madrid). Los partidos los juega el servidor aunque no tengas el juego abierto.</small></div>';
    if (!s || !s.nick || !s.club) {
      h += '<label class="tiny muted" for="on-nick">Tu nick online</label><input id="on-nick" maxlength="20" placeholder="Ej.: ' + E((S() && S().teams[S().userId].tag) || 'Mánager') + '" autocomplete="off">';
      h += '<button class="primary big" data-act="on-enter">' + CM.ic('cloud', 'sm') + 'Entrar y subir mi club</button>';
      h += '<button class="mini" data-act="on-rec">¿Ya tenías club online en otro móvil? Recupéralo con tu código</button>';
      h += '<p class="tiny muted">No pide correo ni contraseña: la cuenta se guarda en este dispositivo y te daremos un código para recuperarla. Se publica tu nick, el nombre y escudo del club, la media de tu equipo y tus resultados. Tu alineación y tus tácticas solo se ven en los partidos ya jugados. ' + PRIV + '</p>';
    } else {
      h += '<p class="on-me">' + CM.ic('team', 'sm') + '<b>' + E(s.nick) + '</b> · media subida ' + (s.avg || '?') + (s.up ? ' · actualizada ' + E(when(new Date(s.up).toISOString())) : '') + '</p>';
      h += '<div class="row2"><button class="primary" data-act="on-quick">' + CM.ic('bolt', 'sm') + 'Liga rápida</button><button data-act="on-new">' + CM.ic('plus', 'sm') + 'Liga con amigos</button></div>';
      h += '<div class="row2"><button data-act="on-code">Unirme con un código</button><button data-act="on-rank">' + CM.ic('trophy', 'sm') + 'Ranking</button></div>';
      if (s.hold) h += '<p class="hint">Has recuperado tu club. Antes de subirlo, importa aquí tu partida si la tenías en el otro dispositivo (Club → Partida → Importar): el club online usará la partida de este dispositivo.</p>';
      h += '<div id="on-list">' + listHtml() + '</div>';
      h += '<div class="row2"><button class="mini" data-act="on-up">' + CM.ic('sync', 'sm') + (s.hold ? 'Subir mi club desde aquí' : 'Actualizar mi club ahora') + '</button><button class="mini" data-act="on-code-rec">' + CM.ic('shield', 'sm') + 'Código de recuperación</button></div>';
      h += '<p class="tiny muted">Tu club se actualiza solo cada 15 minutos con la alineación, la forma y las tácticas de cada mapa que tengas en ese momento. El equipo que juega es el de la última actualización antes del partido.</p>';
      h += '<p class="tiny muted on-priv">' + PRIV + ' · <button class="linkish" data-act="on-del">Borrar mi cuenta online</button></p>';
    }
    h += '</section>';
    setTimeout(refresh, 0);
    return h;
  };
  function listHtml() {
    var L = cache.leagues;
    if (!L) return '<p class="hint">Cargando tus ligas…</p>';
    if (!L.length) return '<p class="hint">Aún no juegas ninguna liga online. Con «Liga rápida» entras en una liga abierta con otros jugadores (empieza al llenarse o a las 24 h con 4 equipos).</p>';
    return '<div class="sh-list">' + L.map(function (l) {
      return '<button class="sh-it" data-act="on-open" data-id="' + E(l.id) + '"><i>' + (l.status === 'running' ? CM.ic('play', 'sm') : l.status === 'done' ? CM.ic('trophy', 'sm') : CM.ic('clock', 'sm')) + '</i><span><b>' + E(l.name) + '</b><small>' + (l.is_public ? 'Pública' : 'Privada · código ' + E(l.code)) + ' · ' + stName(l.status) + '</small></span><em></em></button>';
    }).join('') + '</div>';
  }
  function refresh(force) {
    var s = ON.sess(); if (!s || !s.club || busy) return;
    if (!force && cache.leagues && Date.now() - cache.t < 60000) return;
    busy = true;
    ON.myLeagues().then(function (L) { cache.leagues = L || []; cache.t = Date.now(); }, function () { cache.leagues = cache.leagues || []; }).then(function () {
      busy = false; var box = document.getElementById('on-list'); if (box) box.innerHTML = listHtml();
    });
  }
  OU.refresh = function () { refresh(true); };

  // ------------------------------------------------------------------ entrar
  UIX['on-enter'] = function (el) {
    var i = document.getElementById('on-nick'), nick = CM.cleanNick ? CM.cleanNick(i && i.value) : (i && i.value);
    if (!nick || nick.length < 2) { CM.toast('Escribe un nick de al menos 2 letras'); return; }
    el.disabled = true; el.textContent = 'Conectando…';
    ON.hello(nick).then(function () { return ON.upload(S()); }).then(function (r) {
      if (CM.ev) CM.ev('/online/alta'); cache.leagues = null; X().render();
      if (r.renamed) CM.toast('El nombre de tu club no está permitido online: jugarás como ' + r.name, 5000);
      return ON.newCode().then(function (code) { codeModal(code, true); }, function () { CM.toast('Ya estás online. Media de tu equipo: ' + r.avg); });
    }, function (e) { err(e); el.disabled = false; el.textContent = 'Entrar y subir mi club'; });
  };
  UIX['on-up'] = function (el) {
    el.disabled = true;
    ON.upload(S()).then(function (r) { CM.toast(r.renamed ? 'Club actualizado como «' + r.name + '» (el nombre original no está permitido online)' : 'Club actualizado (media ' + r.avg + ')', 4000); X().render(); }, function (e) { err(e); el.disabled = false; });
  };

  // ------------------------------------------------------------------ borrar la cuenta online (RGPD)
  UIX['on-del'] = function () {
    X().ask('¿Borrar tu cuenta online? Se borran para siempre tu nick, tu club online, tu código de recuperación y tus partidos online; en las ligas en juego tu equipo se retira y sus resultados se anulan. Las ligas que creaste pasan a otro equipo. Tu partida de este dispositivo no se toca.', function () {
      ON.deleteAccount().then(function () {
        if (CM.ev) CM.ev('/online/baja'); cache.leagues = null; X().render();
        CM.toast('Cuenta online borrada', 4000);
      }, function (e) { CM.toast(e.message, e.noServer ? 9000 : 4500); });
    });
  };

  // ------------------------------------------------------------------ código de recuperación
  function codeModal(code, first) {
    var h = '<div class="ch"><b>' + CM.ic('shield') + 'Tu código de recuperación</b><small>' + (first ? 'Ya estás online. ' : '') + 'Con este código recuperas tu club online en otro móvil u ordenador, o si borras los datos del navegador. Guárdalo (una captura vale) y no lo compartas: quien lo tenga se queda con tu club.</small></div>';
    h += '<div class="on-code on-rc"><b>' + E(code) + '</b></div>';
    h += '<div class="row2"><button class="primary" data-act="on-rc-copy">Copiar el código</button><button data-act="on-rc-new">Generar uno nuevo</button></div>';
    h += '<p class="tiny muted">Si generas uno nuevo, el anterior deja de valer.</p>';
    OU._rc = code; X().modal(h, 'shm on-m', 'on-rc');
  }
  UIX['on-code-rec'] = function () {
    var s = ON.sess() || {};
    if (s.rc) { codeModal(s.rc); return; }
    ON.newCode().then(function (c) { codeModal(c); }, err);
  };
  UIX['on-rc-copy'] = function () {
    var c = OU._rc; if (!c) return; var ok = function () { CM.toast('Código copiado: guárdalo en un sitio seguro'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(c).then(ok, function () { CM.toast(c, 6000); }); else CM.toast(c, 6000);
  };
  UIX['on-rc-new'] = function (el) {
    X().ask('¿Generar un código nuevo? El que tienes ahora dejará de servir.', function () { ON.newCode().then(function (c) { codeModal(c); }, err); });
  };
  UIX['on-rec'] = function () {
    X().modal('<div class="ch"><b>' + CM.ic('shield') + 'Recuperar mi club online</b><small>Escribe el código de 16 letras y números que te dio el juego en tu otro dispositivo.</small></div><input id="on-rcode" maxlength="19" placeholder="ABCD-EFGH-JKLM-NPQR" autocomplete="off" style="text-transform:uppercase"><button class="primary big" data-act="on-rec-go">Recuperar</button>', 'shm on-m');
  };
  UIX['on-rec-go'] = function (el) {
    var i = document.getElementById('on-rcode'); el.disabled = true;
    ON.recover(i ? i.value : '').then(function (r) {
      if (CM.ev) CM.ev('/online/recuperar'); X().closeModal(); cache.leagues = null; X().render();
      CM.toast('Club recuperado. Bienvenido de nuevo, ' + (r.nick || 'mánager'), 4500);
    }, function (e) { err(e); el.disabled = false; });
  };

  // ------------------------------------------------------------------ denunciar un nombre
  function repBtn(id, n) { var me = (ON.sess() || {}).club; return id && id !== me ? '<button class="on-rep" data-act="on-rep" data-id="' + E(id) + '" data-n="' + E(n || '') + '" title="Denunciar el nombre" aria-label="Denunciar el nombre">' + CM.ic('flame', 'sm') + '</button>' : ''; }
  OU.repBtn = repBtn;
  UIX['on-rep'] = function (el) {
    var id = el.dataset.id, n = el.dataset.n;
    X().ask('¿Denunciar el nombre de «' + n + '» por ofensivo? Con varias denuncias pasa a llamarse con un nombre neutro.', function () {
      ON.report(id, 'nombre').then(function () { CM.toast('Gracias: denuncia enviada'); }, err);
    });
  };

  // ------------------------------------------------------------------ ligas
  function opened(r, msg) { cache.leagues = null; refresh(true); if (msg) CM.toast(msg, 3500); if (r && r.id) openLeague(r.id); }
  UIX['on-quick'] = function (el) {
    el.disabled = true;
    ON.quick().then(function (r) { if (CM.ev) CM.ev('/online/rapida'); opened(r, 'Estás en una liga abierta. Empieza cuando se llene (8 equipos) o a las 24 h si hay 4 o más.'); }, err).then(function () { el.disabled = false; });
  };
  UIX['on-new'] = function () {
    X().modal('<div class="ch"><b>' + CM.ic('plus') + 'Liga con amigos</b><small>Crea la liga, comparte el código y, cuando estéis todos (de 2 a 8), pulsa «Empezar». La primera jornada se juega mañana a las 22:00.</small></div><label class="tiny muted" for="on-lname">Nombre de la liga</label><input id="on-lname" maxlength="30" placeholder="Liga de los viernes"><button class="primary big" data-act="on-create">Crear la liga</button>', 'shm');
  };
  UIX['on-create'] = function (el) {
    var i = document.getElementById('on-lname'); el.disabled = true;
    ON.create(i ? i.value : '', false).then(function (r) { if (CM.ev) CM.ev('/online/crear'); opened(r); }, function (e) { err(e); el.disabled = false; });
  };
  UIX['on-code'] = function () {
    X().modal('<div class="ch"><b>Unirme a una liga</b><small>Escribe el código de 6 letras que te ha pasado tu amigo.</small></div><input id="on-jcode" maxlength="6" placeholder="ABC234" autocomplete="off" style="text-transform:uppercase"><button class="primary big" data-act="on-join">Unirme</button>', 'shm');
  };
  UIX['on-join'] = function (el) {
    var i = document.getElementById('on-jcode'); el.disabled = true;
    ON.join(i ? i.value : '').then(function (r) { if (CM.ev) CM.ev('/online/unirse'); opened(r, 'Te has unido a la liga'); }, function (e) { err(e); el.disabled = false; });
  };
  UIX['on-open'] = function (el) { openLeague(el.dataset.id); };

  var curL = null;
  function openLeague(id) {
    X().modal('<div class="ch"><b>Liga online</b></div><p class="hint">Cargando…</p>', 'shm on-m', 'on-l');
    ON.league(id).then(function (L) {
      if (!L) { X().closeModal(); CM.toast('Esa liga ya no existe'); cache.leagues = null; refresh(true); return; }
      curL = L; X().modal(leagueHtml(L), 'shm on-m', 'on-l');
    }, function (e) { X().closeModal(); err(e); });
  }
  function leagueHtml(L) {
    var s = ON.sess() || {}, lg = L.lg, me = s.club, owner = lg.owner === s.uid, cl = L.clubs;
    var name = function (id) { var c = cl[id]; return c ? E(c.name) : 'Club'; };
    var h = '<div class="ch"><b>' + CM.ic('cloud') + E(lg.name) + '</b><small>' + (lg.is_public ? 'Liga pública' : 'Liga privada') + ' · ' + stName(lg.status) + ' · ' + L.ids.length + '/' + lg.max_teams + ' equipos · jornadas a las ' + lg.hour + ':00 (Madrid)</small></div>';
    if (lg.status === 'open') {
      if (!lg.is_public) {
        h += '<div class="on-code"><span>Código</span><b>' + E(lg.code) + '</b></div>';
        var text = 'Únete a mi liga «' + lg.name + '» en FPSManager: entra en Club → Ligas online → Unirme con un código y escribe ' + lg.code + '.';
        h += '<a class="btn sh-wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + E(encodeURIComponent(text + ' ' + location.origin + location.pathname)) + '">Invitar por WhatsApp</a>';
      } else h += '<p class="hint">Empieza sola cuando se llene o a las 24 h de crearse si hay 4 o más equipos.</p>';
      h += '<div class="sh-list">' + L.ids.map(function (id) { var c = cl[id] || {}; return '<div class="sh-it on-row">' + crest(c) + '<span><b>' + E(c.name || 'Club') + '</b><small>media ' + (c.avg || '?') + ' · ELO ' + (c.rating || 1000) + '</small></span><em>' + repBtn(id, c.name) + '</em></div>'; }).join('') + '</div>';
      if (owner && !lg.is_public) h += L.ids.length >= 2 ? '<button class="primary big" data-act="on-start">' + CM.ic('play', 'sm') + 'Empezar la liga</button>' : '<p class="tiny muted">Hacen falta al menos 2 equipos para empezar.</p>';
      h += '<button class="danger" data-act="on-leave">' + (owner ? 'Cerrar la liga' : 'Salir de la liga') + '</button>';
      return h;
    }
    // clasificación
    var tab = ON.table(L);
    h += '<table class="tbl on-tbl"><tr><th>#</th><th>Club</th><th>PJ</th><th>G</th><th>Dif</th><th>Pts</th></tr>' + tab.map(function (r, i) {
      return '<tr class="' + (r.id === me ? 'me' : '') + '"><td>' + (i + 1) + '</td><td>' + crest(cl[r.id]) + ' ' + name(r.id) + repBtn(r.id, cl[r.id] && cl[r.id].name) + '</td><td>' + r.pj + '</td><td>' + r.g + '</td><td>' + (r.rf - r.rc > 0 ? '+' : '') + (r.rf - r.rc) + '</td><td><b>' + r.pts + '</b></td></tr>';
    }).join('') + '</table>';
    // mis partidos y el resto por jornada
    var mds = {}; L.matches.forEach(function (m) { (mds[m.md] = mds[m.md] || []).push(m); });
    var keys = Object.keys(mds).map(Number).sort(function (a, b) { return a - b; });
    var next = keys.filter(function (k) { return mds[k].some(function (m) { return m.played_at == null; }); })[0];
    h += '<div class="on-mds">' + keys.map(function (k) {
      var open = k === next || (next == null && k === keys[keys.length - 1]) || k === next - 1;
      return '<details' + (open ? ' open' : '') + '><summary>Jornada ' + k + ' · ' + E(CM.share.mapName(mds[k][0].map)) + ' · ' + E(when(mds[k][0].at)) + '</summary>' + mds[k].map(function (m) {
        var mine = m.home === me || m.away === me, done = m.played_at != null;
        return '<div class="on-mt' + (mine ? ' mine' : '') + '"><span>' + name(m.home) + '</span><b>' + (done ? m.score_h + '–' + m.score_a : 'vs') + '</b><span>' + name(m.away) + '</span>' + (done ? '<button class="mini" data-act="on-watch" data-id="' + m.id + '">' + CM.ic('play', 'sm') + 'Ver</button>' : '<small>' + (new Date(m.at) <= new Date() ? 'jugándose…' : '') + '</small>') + (m.note ? '<em>' + E(m.note) + '</em>' : '') + '</div>';
      }).join('') + '</details>';
    }).join('') + '</div>';
    if (lg.status === 'done' && tab[0]) h += '<p class="hint">' + CM.ic('trophy', 'sm') + ' Campeón: <b>' + name(tab[0].id) + '</b></p>';
    return h;
  }
  UIX['on-start'] = function (el) {
    if (!curL) return; el.disabled = true;
    ON.start(curL.lg.id).then(function () { if (CM.ev) CM.ev('/online/empezar'); CM.toast('¡Liga en marcha! Primera jornada mañana a las 22:00', 4000); openLeague(curL.lg.id); refresh(true); }, function (e) { err(e); el.disabled = false; });
  };
  UIX['on-leave'] = function () {
    if (!curL) return; var id = curL.lg.id;
    X().ask('¿Seguro? ' + (curL.lg.owner === (ON.sess() || {}).uid ? 'Se cerrará la liga para todos.' : 'Saldrás de la liga.'), function () {
      ON.leave(id).then(function () { CM.toast('Hecho'); cache.leagues = null; refresh(true); }, err);
    });
  };
  UIX['on-watch'] = function (el) {
    var id = +el.dataset.id; el.disabled = true;
    ON.matchFull(id).then(function (m) {
      if (!m || !m.card_h || !m.card_a) { CM.toast('Este partido no se puede ver'); el.disabled = false; return; }
      var M = ON.match(m);
      X().closeModal();
      var layer = document.createElement('div'); layer.id = 'replay'; layer.innerHTML = '<div class="ov-host"></div>'; document.body.appendChild(layer);
      var v = new CM.Viewer(layer.firstChild, M, { onEnd: function () { v.destroy(); layer.remove(); if (curL) openLeague(curL.lg.id); } });
    }, function (e) { err(e); el.disabled = false; });
  };
  UIX['on-rank'] = function () {
    X().modal('<div class="ch"><b>' + CM.ic('trophy') + 'Ranking online</b></div><p class="hint">Cargando…</p>', 'shm on-m', 'on-r');
    ON.ranking().then(function (R) {
      var me = (ON.sess() || {}).club;
      var h = '<div class="ch"><b>' + CM.ic('trophy') + 'Ranking online</b><small>ELO de los clubes que ya han jugado partidos de liga online.</small></div>';
      h += R && R.length ? '<table class="tbl on-tbl"><tr><th>#</th><th>Club</th><th>PJ</th><th>G</th><th>ELO</th></tr>' + R.map(function (c, i) { return '<tr class="' + (c.id === me ? 'me' : '') + '"><td>' + (i + 1) + '</td><td>' + crest(c) + ' ' + E(c.name) + repBtn(c.id, c.name) + '</td><td>' + c.played + '</td><td>' + c.won + '</td><td><b>' + c.rating + '</b></td></tr>'; }).join('') + '</table>' : '<p class="hint">Todavía no se ha jugado ningún partido online.</p>';
      X().modal(h, 'shm on-m', 'on-r');
    }, function (e) { X().closeModal(); err(e); });
  };

  // ------------------------------------------------------------------ aviso en Inicio
  var mineC = { d: null, t: 0, busy: false };
  OU.homeCard = function () {
    var s = ON.sess();
    if (!s || !s.club) return '<section class="card on-home"><div class="ch"><b>' + CM.ic('cloud') + 'Ligas online</b><small>Juega una liga contra tus amigos u otros mánagers: un partido cada día a las 22:00, aunque no tengas el juego abierto.</small></div><button data-tab="club">' + CM.ic('cloud', 'sm') + 'Jugar online</button></section>';
    setTimeout(loadMine, 0);
    return '<section class="card on-home" id="on-home">' + mineHtml() + '</section>';
  };
  function mineHtml() {
    var d = mineC.d, h = '<div class="ch"><b>' + CM.ic('cloud') + 'Liga online</b></div>';
    if (!d) return h + '<p class="hint">Cargando…</p>';
    if (!d.next && !d.last) return h + '<p class="hint">Aún no juegas ninguna liga online.</p><button data-tab="club">Buscar liga</button>';
    if (d.last) h += '<p class="big-res ' + (d.last.us > d.last.them ? 'win' : 'loss') + '">' + d.last.us + ' – ' + d.last.them + ' <small>vs ' + E(d.last.opp ? d.last.opp.name : 'rival') + ' · ' + E(CM.share.mapName(d.last.m.map)) + '</small></p>';
    if (d.next) h += '<p class="on-next">Próximo: <b>' + E(when(d.next.m.at)) + '</b> contra <b>' + E(d.next.opp ? d.next.opp.name : 'rival') + '</b> en ' + E(CM.share.mapName(d.next.m.map)) + '</p>';
    h += '<button data-act="on-open" data-id="' + E((d.next || d.last).m.league_id) + '">Ver la liga</button>';
    return h;
  }
  function loadMine() {
    if (mineC.busy || (mineC.d && Date.now() - mineC.t < 120000)) return;
    mineC.busy = true;
    ON.mine().then(function (d) { mineC.d = d || { next: null, last: null }; mineC.t = Date.now(); }, function () {}).then(function () {
      mineC.busy = false; var box = document.getElementById('on-home'); if (box && mineC.d) box.innerHTML = mineHtml();
    });
  }

  // subida automática del club mientras el juego está abierto
  OU.boot = function () {
    var tick = function () { var s = S(); if (s) ON.autoUpload(s); };
    setTimeout(tick, 5000); setInterval(tick, 5 * 60000);
  };
})(window);
