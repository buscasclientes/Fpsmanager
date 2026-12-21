/* Interfaz de los retos entre amigos: tarjeta en Club, ventana para crear y compartir el enlace,
   aceptar un reto que llega por enlace y ver el resultado (y el partido). La lógica vive en share.js. */
(function (G) {
  var CM = G.CM, E = CM.esc, SH = CM.share, SU = CM.shareUI = {};
  CM.UIX = CM.UIX || {};
  var UIX = CM.UIX;
  function X() { return CM.UI.x; }
  function S() { return X().S(); }
  var newMap = 'dust2', cur = null; // cur = { d, link, text } del enlace preparado para compartir

  function base() { return location.origin + location.pathname; }
  function crest(c) { return '<span class="crest" style="--tc:' + E(c.c) + '">' + E((c.g || '?').slice(0, 3)) + '</span>'; }
  function roster(c) {
    return '<div class="sh-roster">' + c.p.map(function (p) { var s = 0; p.s.forEach(function (v) { s += v / 10; }); return '<span><b>' + E(p.n) + '</b><small>' + Math.round(s / p.s.length) + '</small></span>'; }).join('') + '</div>';
  }
  function dateTxt(t) { try { return new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }); } catch (e) { return ''; } }

  // ------------------------------------------------------------------ tarjeta en Club
  SU.card = function (s) {
    var h = '<section class="card sh-card"><div class="ch"><b>' + CM.ic('games') + 'Retos entre amigos</b><small>Manda un enlace: tu amigo juega con su equipo contra tu alineación y tu táctica, y te devuelve el resultado para que veas el partido.</small></div>';
    h += '<div class="row2"><button class="primary" data-act="sh-new">' + CM.ic('mega', 'sm') + 'Retar a un amigo</button><button data-act="sh-paste">Tengo un enlace</button></div>';
    var hist = SH.history();
    if (hist.length) {
      var r = SH.record();
      h += '<p class="sh-rec">Contra amigos: <b>' + r.w + '</b> ' + (r.w === 1 ? 'victoria' : 'victorias') + ' y <b>' + r.l + '</b> ' + (r.l === 1 ? 'derrota' : 'derrotas') + '</p><div class="sh-list">';
      h += hist.slice(0, 6).map(function (x) {
        var d = x.d, mi = x.me === 'a' ? 0 : 1, opp = mi ? d.a : d.b, won = x.sc[mi] > x.sc[1 - mi];
        return '<button class="sh-it" data-act="sh-show" data-id="' + E(d.id) + '"><i class="' + (won ? 'w' : 'l') + '">' + (won ? 'V' : 'D') + '</i><span><b>' + E(opp.g) + ' ' + E(opp.n) + '</b><small>' + E(SH.mapName(d.m)) + ' · ' + (x.me === 'a' ? 'tu reto' : 'te retó') + ' · ' + dateTxt(d.t) + '</small></span><em>' + x.sc[mi] + '–' + x.sc[1 - mi] + '</em></button>';
      }).join('') + '</div>';
    }
    h += '<p class="tiny muted">Es un partido de exhibición: no gasta energía ni da dinero ni experiencia. Se juega con la alineación y la forma de cada uno en el momento del reto.</p></section>';
    return h;
  };

  // ------------------------------------------------------------------ crear un reto y compartirlo
  function newModal() {
    var s = S(), c = SH.card(s);
    var h = '<div class="ch"><b>' + CM.ic('mega') + 'Retar a un amigo</b><small>Se envía tu alineación de ahora (media ' + SH.cardAvg(c) + ')' + (CM.MAP_POOL.indexOf(newMap) >= 0 ? ' y tu táctica de ' + E(SH.mapName(newMap)) : '') + '.</small></div>';
    h += roster(c);
    h += '<label class="tiny muted">Mapa</label><div class="seg">' + SH.MAPS.map(function (k) { return '<button data-act="sh-map" data-k="' + k + '" class="' + (k === newMap ? 'on' : '') + '">' + E(SH.mapName(k)) + '</button>'; }).join('') + '</div>';
    h += '<button class="primary big" data-act="sh-make">Crear el enlace</button><div id="sh-out"></div>';
    X().modal(h, 'shm', 'sh-new');
  }
  function shareBlock(text, link) {
    return '<div class="sh-share"><input id="sh-link" readonly value="' + E(link) + '"><div class="row2">' +
      (navigator.share ? '<button class="primary" data-act="sh-send">Compartir</button>' : '') +
      '<button data-act="sh-copy">Copiar el enlace</button></div>' +
      '<a class="btn sh-wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + E(encodeURIComponent(text + ' ' + link)) + '">Enviar por WhatsApp</a></div>';
  }
  function prepare(d, text, el) {
    if (el) el.innerHTML = '<p class="hint">Preparando el enlace…</p>';
    return SH.encode(d).then(function (code) {
      var link = SH.linkFor(d, code, base()); cur = { d: d, link: link, text: text };
      var box = document.getElementById(el ? el.id : 'sh-out'); if (box) box.innerHTML = shareBlock(text, link);
    });
  }
  UIX['sh-new'] = function () { newModal(); };
  UIX['sh-map'] = function (el) { if (SH.MAPS.indexOf(el.dataset.k) >= 0) newMap = el.dataset.k; newModal(); };
  UIX['sh-make'] = function (el) {
    var s = S(), d = SH.newChallenge(s, newMap), u = s.teams[s.userId];
    el.disabled = true;
    prepare(d, u.tag + ' te reta a un partido en FPSManager (' + SH.mapName(d.m) + '). ¿Le ganas?', document.getElementById('sh-out'));
  };
  UIX['sh-send'] = function () {
    if (!cur) return; if (CM.ev) CM.ev('/compartir/enviar');
    try { navigator.share({ title: 'FPSManager', text: cur.text, url: cur.link }).catch(function () {}); } catch (e) { UIX['sh-copy'](); }
  };
  UIX['sh-copy'] = function () {
    if (!cur) return; if (CM.ev) CM.ev('/compartir/copiar'); var ok = function () { CM.toast('Enlace copiado: pégalo en el chat con tu amigo'); };
    var fb = function () { var i = document.getElementById('sh-link'); if (i) { i.select(); try { document.execCommand('copy'); } catch (e) {} } ok(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cur.link).then(ok, fb); else fb();
  };

  // ------------------------------------------------------------------ abrir un enlace (al abrir la web o pegándolo)
  UIX['sh-paste'] = function () {
    X().modal('<div class="ch"><b>Abrir un reto</b><small>Pega aquí el enlace que te ha mandado tu amigo (reto o resultado).</small></div><textarea id="sh-in" rows="4" placeholder="https://…#reto=…"></textarea><button class="primary big" data-act="sh-paste-go">Abrir</button>');
  };
  UIX['sh-paste-go'] = function () { var t = document.getElementById('sh-in'); SU.open(t ? t.value : ''); };
  SU.open = function (str) {
    var L = SH.parseLink(str); if (!L) { CM.toast('Ese enlace no es un reto de FPSManager.'); return Promise.resolve(false); }
    return SH.decode(L.code).then(function (d) {
      if (!d) { CM.toast('El enlace está incompleto o no es válido. Pide a tu amigo que te lo vuelva a mandar.', 4000); return false; }
      if (d.k === 'r') challengeModal(d); else resultIn(d);
      return true;
    });
  };
  function challengeModal(r) {
    var s = S(), mine = SH.card(s), played = SH.find(r.id);
    if (played) return resultModal(played.d, played.me, null, 'Ya jugaste este reto. Este fue el resultado:');
    if (r.o === SH.clubId(s)) {
      X().modal('<div class="ch"><b>Este reto es tuyo</b><small>Mándaselo a un amigo: cuando lo juegue te devolverá el resultado.</small></div><div id="sh-own"></div>', 'shm');
      prepare(r, s.teams[s.userId].tag + ' te reta a un partido en FPSManager (' + SH.mapName(r.m) + '). ¿Le ganas?', document.getElementById('sh-own'));
      return;
    }
    SU._r = r;
    var h = '<div class="ch"><b>' + crest(r.a) + ' ' + E(r.a.n) + ' te reta</b><small>' + E(SH.mapName(r.m)) + ' · ' + E(CM.DIVS[r.a.d] ? CM.DIVS[r.a.d].n : '') + ' · media ' + SH.cardAvg(r.a) + '</small></div>';
    h += roster(r.a);
    h += '<p class="sh-vs">contra tu alineación (media ' + SH.cardAvg(mine) + ')</p>' + roster(mine);
    h += '<p class="tiny muted">Juegas con tu alineación y tu forma de ahora; si quieres cambiar a alguien, hazlo en Equipo y vuelve a abrir el enlace. Solo se puede jugar una vez.</p>';
    h += '<button class="primary big" data-act="sh-play">' + CM.ic('play', 'sm') + 'Jugar el reto</button>';
    X().modal(h, 'shm');
  }
  UIX['sh-play'] = function (el) {
    var r = SU._r; if (!r) return; el.disabled = true; el.textContent = 'Jugando…';
    setTimeout(function () {
      var s = S(), res = SH.accept(s, r);
      SH.remember(res.d, 'b'); X().render();
      resultModal(res.d, 'b', res.plain, null, true);
    }, 30);
  };
  // llega un resultado: si el reto era tuyo se vuelve a simular aquí (el marcador lo pone tu móvil)
  function resultIn(d) {
    var s = S(), seen = SH.find(d.id);
    if (seen) return resultModal(seen.d, seen.me);
    var me = d.o === SH.clubId(s) ? 'a' : null, claimed = d.sc, res = SH.play(d);
    d.sc = res.sc;
    var note = claimed && (claimed[0] !== d.sc[0] || claimed[1] !== d.sc[1]) ? 'En el móvil de tu amigo salió ' + claimed[0] + '–' + claimed[1] + '; la simulación puede variar un poco entre dispositivos.' : null;
    if (me) { SH.remember(d, 'a'); X().render(); }
    resultModal(d, me, res.plain, note);
  }
  function resultModal(d, me, plain, note, send) {
    var mi = me === 'b' ? 1 : 0, won = d.sc[mi] > d.sc[1 - mi];
    var head = me ? (won ? '¡Has ganado!' : 'Has perdido') : 'Resultado del reto';
    var h = '<div class="ch"><b>' + CM.ic('trophy') + E(head) + '</b><small>' + E(SH.mapName(d.m)) + ' · ' + (me === 'a' ? 'tu reto a ' + E(d.b.n) : me === 'b' ? 'reto de ' + E(d.a.n) : E(d.a.n) + ' contra ' + E(d.b.n)) + '</small></div>';
    if (note) h += '<p class="hint">' + E(note) + '</p>';
    h += '<div class="sh-score">' + crest(d.a) + '<b>' + d.sc[0] + '</b><span>–</span><b>' + d.sc[1] + '</b>' + crest(d.b) + '</div>';
    h += '<div class="sh-names"><span>' + E(d.a.n) + '</span><span>' + E(d.b.n) + '</span></div>';
    if (plain) h += '<p class="tiny muted">La táctica recibida no se pudo usar: se jugó con las tácticas de serie.</p>';
    SU._d = d; SU._plain = !!plain;
    h += '<button class="primary big" data-act="sh-watch">' + CM.ic('play', 'sm') + 'Ver el partido</button>';
    if (me === 'b') h += '<button data-act="sh-back">' + CM.ic('mega', 'sm') + 'Enviar el resultado a ' + E(d.a.n) + '</button>';
    if (me) h += '<button data-act="sh-new">Revancha: crear un reto nuevo</button>';
    h += '<div id="sh-out"></div>';
    X().modal(h, 'shm');
    if (send) UIX['sh-back']();
  }
  UIX['sh-back'] = function () {
    var d = SU._d; if (!d) return; var mi = 1, won = d.sc[mi] > d.sc[0];
    prepare(d, d.b.g + ' ha jugado tu reto en FPSManager: ' + d.sc[0] + '–' + d.sc[1] + (won ? '. ¡Te he ganado!' : '. Me has ganado… esta vez.') + ' Mira el partido:', document.getElementById('sh-out'));
  };
  UIX['sh-show'] = function (el) { var x = SH.find(el.dataset.id); if (x) { SU._d = x.d; resultModal(x.d, x.me); } };
  UIX['sh-watch'] = function () {
    var d = SU._d; if (!d) return;
    var M = SH.match(d, SU._plain);
    X().closeModal();
    var layer = document.createElement('div'); layer.id = 'replay'; layer.innerHTML = '<div class="ov-host"></div>'; document.body.appendChild(layer);
    var v = new CM.Viewer(layer.firstChild, M, { onEnd: function () { v.destroy(); layer.remove(); } });
  };

  // al abrir la web con #reto=… o #res=…: si ya hay club se abre al momento; si no, se guarda hasta fundarlo
  var PK = 'fpsmanager_pending_link';
  SU.boot = function () {
    var L = SH.parseLink(location.hash);
    if (L) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      try { sessionStorage.setItem(PK, '#' + (L.kind || 'reto') + '=' + L.code); } catch (e) {}
    }
    SU.pending();
  };
  SU.pending = function () {
    var p = null; try { p = sessionStorage.getItem(PK); } catch (e) {}
    if (!p) return;
    if (!S()) {
      var app = document.querySelector('.intro-card');
      if (app && !document.getElementById('sh-intro')) { var n = document.createElement('p'); n.id = 'sh-intro'; n.className = 'hint'; n.textContent = 'Te han mandado un reto. Funda tu clan y se abrirá. Si ya tienes tu club en la app instalada, copia el enlace y pégalo allí en Club → Retos entre amigos → Tengo un enlace.'; app.insertBefore(n, app.firstChild.nextSibling); }
      return;
    }
    try { sessionStorage.removeItem(PK); } catch (e) {}
    SU.open(p);
  };
  window.addEventListener('hashchange', function () { if (SH.parseLink(location.hash)) SU.boot(); });
})(window);
