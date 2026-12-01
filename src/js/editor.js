/* Editor de tácticas por waypoints (estilo pizarra). Toca el mapa para añadir puntos al jugador activo. */
(function (G) {
  var CM = G.CM;
  var PCOL = ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#c77dff'];
  var MODES = [['move', 'Ir'], ['wait', 'Esperar'], ['sync', 'Sincro'], ['hold', 'Posición'], ['look', 'Mirar'], ['smoke', 'Humo'], ['flash', 'Flash'], ['he', 'HE'], ['molo', 'Molotov'], ['walk', 'Sigilo']];

  CM.Editor = function (host, plan, def, opts) {
    this.host = host; this.plan = JSON.parse(JSON.stringify(plan)); this.def = def; this.opts = opts || {}; this.cur = 0; this.mode = 'move';
    while (this.plan.players.length < 5) this.plan.players.push({ wps: [] });
    this.build();
    var self = this;
    this.cam = new CM.Camera(this.cv, def, function () { self.draw(); });
    this.cam.onTap = function (x, y) { self.tap(x, y); };
    this.resize = function () { self.cam.fitCanvas(); self.cam.reset(); self.draw(); };
    window.addEventListener('resize', this.resize); setTimeout(this.resize, 30);
  };
  var EP = CM.Editor.prototype;

  EP.build = function () {
    var p = this.plan, self = this;
    this.host.innerHTML =
      '<div class="ed"><div class="ed-head"><input class="ed-name" value="' + CM.esc(p.name) + '" maxlength="28"> <span class="pill ' + p.side + '">' + p.side + '</span>' +
      '<select class="ed-buy"><option value="any">Cualquier compra</option><option value="full">Compra completa</option><option value="pistol">Ronda de pistolas</option><option value="eco">Eco</option><option value="force">Forzada</option></select></div>' +
      '<div class="ed-main"><div class="ed-stage"><canvas></canvas><div class="ed-hint"></div></div>' +
      '<div class="ed-side"><div class="ed-players"></div><div class="ed-modes"></div>' +
      '<div class="ed-tools"><button data-e="undo">' + CM.ic('undo') + 'Deshacer</button><button data-e="clear">' + CM.ic('trash') + 'Borrar jugador</button><button data-e="wm">−1 s</button><button data-e="wp">+1 s</button></div>' +
      '<div class="ed-list"></div>' +
      '<div class="ed-foot"><button data-e="test" class="ghost">' + CM.ic('flask') + 'Probar</button><button data-e="cancel" class="ghost">Cancelar</button><button data-e="save" class="primary">' + CM.ic('save') + 'Guardar</button></div></div></div></div>';
    this.cv = this.host.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
    this.host.querySelector('.ed-buy').value = p.buy || 'any';
    this.host.querySelector('.ed-modes').innerHTML = MODES.map(function (m) { return '<button data-m="' + m[0] + '">' + m[1] + '</button>'; }).join('');
    this.host.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.m) { self.mode = b.dataset.m; self.refresh(); }
      else if (b.dataset.pl != null) { self.cur = +b.dataset.pl; self.refresh(); }
      else if (b.dataset.e) self.action(b.dataset.e);
    });
    this.refresh();
  };
  EP.refresh = function () {
    var self = this, host = this.host;
    host.querySelector('.ed-players').innerHTML = this.plan.players.map(function (pl, i) {
      return '<button data-pl="' + i + '" class="' + (i === self.cur ? 'on' : '') + '" style="--c:' + PCOL[i] + '">J' + (i + 1) + ' <small>' + pl.wps.length + '</small></button>';
    }).join('');
    host.querySelectorAll('.ed-modes button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === self.mode); });
    var hints = { move: 'Toca el mapa para añadir un punto de paso.', wait: 'Punto donde esperar unos segundos (ajusta con ±1 s).', sync: 'Espera a que todos los que tengan sincro lleguen a la suya.', hold: 'Posición final: el jugador se queda aquí (en un sitio = planta).', look: 'Toca hacia dónde mira en el último punto.', smoke: 'Toca dónde cae el humo (se lanza desde el último punto).', flash: 'Toca dónde explota la flash.', he: 'Toca dónde cae la HE.', molo: 'Toca dónde cae el molotov (bloquea el paso 7 s).', walk: 'Toca el mapa: añade un punto al que llegará andando en silencio (no le oyen).' };
    host.querySelector('.ed-hint').textContent = 'J' + (this.cur + 1) + ': ' + hints[this.mode];
    var tn = { move: 'Ir', wait: 'Esperar', sync: 'Sincro', hold: 'Posición' };
    host.querySelector('.ed-list').innerHTML = this.plan.players[this.cur].wps.map(function (w, i) {
      return '<div>' + (i + 1) + '. ' + tn[w.k] + ' (' + w.p[0] + ',' + w.p[1] + ')' + (w.k === 'wait' ? ' · ' + (w.until != null ? 'hasta ' + w.until + ' s' : (w.t || 5) + ' s') : '') + (w.walk ? ' · sigilo' : '') + (w.look ? ' · mira' : '') + (w.nade ? ' · ' + CM.NADES[w.nade.k].n : '') + '</div>';
    }).join('') || '<div class="muted">Sin puntos. Toca el mapa.</div>';
    this.draw();
  };
  EP.tap = function (sx, sy) {
    var w = this.cam.toWorld(sx, sy), x = Math.floor(w.x), y = Math.floor(w.y), m = CM.compileMap(this.def);
    if (!CM.isFloor(m, x, y)) { CM.toast('Ahí hay una pared'); return; }
    var pl = this.plan.players[this.cur], last = pl.wps[pl.wps.length - 1];
    if (this.mode === 'look') { if (!last) return CM.toast('Primero añade un punto'); last.look = [x, y]; }
    else if (['smoke', 'flash', 'he', 'molo'].indexOf(this.mode) >= 0) { if (!last) return CM.toast('Primero añade un punto'); last.nade = { k: this.mode, p: [x, y] }; }
    else {
      if (last && last.k === 'hold') last.k = 'move';
      var o = { p: [x, y], k: this.mode === 'walk' ? 'move' : this.mode }; if (this.mode === 'wait') o.t = 5; if (this.mode === 'walk') o.walk = true;
      if (this.mode === 'hold' && CM.siteOfPoint(this.def, x, y)) o.site = 1;
      pl.wps.push(o);
    }
    this.refresh();
  };
  EP.action = function (a) {
    var pl = this.plan.players[this.cur], last = pl.wps[pl.wps.length - 1], self = this;
    if (a === 'undo') { if (last && (last.nade || last.look) && this.mode !== 'move') { delete last.nade; delete last.look; } else pl.wps.pop(); }
    else if (a === 'clear') pl.wps = [];
    else if (a === 'wm' || a === 'wp') { if (last && last.k === 'wait') { if (last.until != null) last.until = Math.max(1, last.until + (a === 'wp' ? 1 : -1)); else last.t = CM.clamp((last.t || 5) + (a === 'wp' ? 1 : -1), 1, 60); } else CM.toast('El último punto no es una espera'); }
    else if (a === 'cancel') { this.close(); this.opts.onCancel && this.opts.onCancel(); return; }
    else if (a === 'save' || a === 'test') {
      var bad = this.plan.players.findIndex(function (p) { return !p.wps.length; });
      if (bad >= 0) return CM.toast('El jugador ' + (bad + 1) + ' no tiene puntos');
      this.plan.name = this.host.querySelector('.ed-name').value || 'Mi táctica';
      this.plan.buy = this.host.querySelector('.ed-buy').value;
      this.plan.players.forEach(function (p) { var l = p.wps[p.wps.length - 1]; if (l.k === 'move') l.k = 'hold'; if (l.k === 'hold' && CM.siteOfPoint(self.def, l.p[0], l.p[1])) l.site = 1; });
      if (this.plan.side === 'T') { var s = this.plan.players.map(function (p) { var l = p.wps[p.wps.length - 1].p; return CM.siteOfPoint(self.def, l[0], l[1]); }).filter(Boolean); this.plan.site = s[0] || null; if (!s.length) CM.toast('Aviso: ningún jugador termina en A o B; la bomba se llevará al final.'); }
      if (a === 'test') return this.test();
      this.close(); this.opts.onSave && this.opts.onSave(this.plan); return;
    }
    this.refresh();
  };
  EP.test = function () {
    var self = this; CM.toast('Simulando 20 rondas…');
    setTimeout(function () {
      var r = CM.testPlan(self.plan, self.def, 20);
      CM.toast(self.plan.name + ': ' + r.win + '/20 rondas ganadas' + (self.plan.side === 'T' ? ' · plantó ' + r.plant + ' veces' : ''), 4000);
    }, 50);
  };
  EP.close = function () { window.removeEventListener('resize', this.resize); if (this.cam._ro) this.cam._ro.disconnect(); };

  EP.draw = function () {
    var c = this.ctx, cam = this.cam; if (!cam) return; var dpr = cam.fitCanvas(), def = this.def, self = this;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0b0d12'; c.fillRect(0, 0, this.cv.width, this.cv.height);
    var s = cam.scale(); c.setTransform(dpr * s, 0, 0, dpr * s, dpr * cam.ox, dpr * cam.oy);
    c.drawImage(CM.mapImage(def, 24), 0, 0, def.w, def.h);
    var paths = CM.planPaths(def, this.plan);
    this.plan.players.forEach(function (pl, i) {
      var on = i === self.cur; c.globalAlpha = on ? 1 : 0.45;
      c.strokeStyle = PCOL[i]; c.lineWidth = on ? 0.28 : 0.18; c.setLineDash([]); c.lineJoin = 'round';
      c.beginPath(); paths[i].forEach(function (q, k) { if (k) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.stroke();
      pl.wps.forEach(function (w, j) {
        var x = w.p[0] + 0.5, y = w.p[1] + 0.5;
        c.fillStyle = PCOL[i]; c.beginPath(); c.arc(x, y, on ? 0.7 : 0.5, 0, 7); c.fill();
        if (on) { c.fillStyle = '#111'; c.font = 'bold 0.8px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(w.walk ? '~' : ({ move: '', wait: 'W', sync: 'S', hold: 'P' }[w.k] || ''), x, y + 0.03); }
        if (w.look) { c.strokeStyle = PCOL[i]; c.lineWidth = 0.12; c.setLineDash([0.4, 0.3]); c.beginPath(); c.moveTo(x, y); c.lineTo(w.look[0] + 0.5, w.look[1] + 0.5); c.stroke(); c.setLineDash([]); }
        if (w.nade) { var nx = w.nade.p[0] + 0.5, ny = w.nade.p[1] + 0.5; c.strokeStyle = '#ddd'; c.lineWidth = 0.1; c.setLineDash([0.3, 0.3]); c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); c.setLineDash([]); c.fillStyle = w.nade.k === 'smoke' ? 'rgba(220,224,230,.75)' : w.nade.k === 'flash' ? 'rgba(255,255,255,.9)' : w.nade.k === 'molo' ? 'rgba(255,120,0,.55)' : 'rgba(120,210,130,.85)'; c.beginPath(); c.arc(nx, ny, w.nade.k === 'smoke' ? 3.2 : w.nade.k === 'molo' ? 2.4 : 0.8, 0, 7); c.fill(); }
      });
    });
    c.globalAlpha = 1;
  };

  // simulación de prueba: tu plan contra tácticas IA por defecto con jugadores iguales
  CM.testPlan = function (plan, def, n) {
    function pl(i) { var sk = {}; CM.SKILL_KEYS.forEach(function (k) { sk[k] = 60; }); return { id: 'tp' + i + Math.random(), nick: 'J' + i, sk: sk, favW: 'ak47', specials: [], talents: {}, pp: 0 }; }
    function team(n2, tac) { return { id: n2, name: n2, tag: n2, players: [0, 1, 2, 3, 4].map(pl), tac: tac }; }
    var pre = CM.presetPlans(def), win = 0, plant = 0;
    var mine = plan.side === 'T' ? { T: [plan], CT: pre.CT, eco: 'normal' } : { T: pre.T, CT: [plan], eco: 'normal' };
    for (var i = 0; i < n; i++) {
      var M = new CM.Match({ map: def, teams: [team('YO', JSON.parse(JSON.stringify(mine))), team('IA', { eco: 'normal' })] });
      M.round = plan.side === 'T' ? 2 : CM.ENG.MR + 2; // el equipo 0 juega en el lado del plan, ronda no de pistolas
      M.resetMoney(10000);
      var r = M.playRound(false);
      if (r.winTeam === 0) win++; if (r.planted) plant++;
    }
    return { win: win, plant: plant };
  };
})(typeof window !== 'undefined' ? window : globalThis);
