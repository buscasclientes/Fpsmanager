/* Editor de tácticas por waypoints (estilo pizarra). Toca el mapa para añadir puntos al jugador activo. */
(function (G) {
  var CM = G.CM;
  var PCOL = ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#c77dff'];
  // modos: [clave, etiqueta, icono, grupo]  grupo p = añade punto, a = acción sobre el punto elegido
  var MODES = [['move', 'Ir', 'run', 'p'], ['walk', 'Sigilo', 'walk', 'p'], ['wait', 'Esperar', 'clock', 'p'], ['sync', 'Sincro', 'sync', 'p'], ['hold', 'Posición', 'pin', 'p'],
    ['look', 'Mirar', 'eye', 'a'], ['smoke', 'Humo', 'cloud', 'a'], ['flash', 'Flash', 'sun', 'a'], ['he', 'HE', 'nade', 'a'], ['molo', 'Molotov', 'flame', 'a']];
  var TN = { move: 'Ir', wait: 'Esperar', sync: 'Sincro', hold: 'Posición' };
  var HINT = { move: 'Toca el mapa para añadir un punto. Arrastra un punto para moverlo.', walk: 'Toca el mapa: llega andando, sin hacer ruido.', wait: 'Toca dónde espera (ajusta los segundos abajo).',
    sync: 'Espera ahí a que los demás con sincro lleguen a la suya.', hold: 'Posición final (si es en A o B, planta).', look: 'Toca hacia dónde mira desde el punto elegido.',
    smoke: 'Toca dónde cae el humo (se lanza desde el punto elegido).', flash: 'Toca dónde explota la flash.', he: 'Toca dónde cae la HE.', molo: 'Toca dónde cae el molotov (bloquea 7 s).' };

  CM.Editor = function (host, plan, def, opts) {
    this.host = host; this.plan = JSON.parse(JSON.stringify(plan)); this.def = def; this.opts = opts || {}; this.cur = 0; this.mode = 'move'; this.sel = null; this.hist = []; this.multi = false; this.grp = [0];
    while (this.plan.players.length < 5) this.plan.players.push({ wps: [] });
    this.m = CM.compileMap(def);
    this.build();
    var self = this;
    this.cam = new CM.Camera(this.cv, def, function () { self.draw(); });
    this.cam.noDoubleTap = true;
    this.cam.onTap = function (x, y) { self.tap(x, y); };
    this.cam.onGrab = function (x, y) { var h = self.hit(x, y); if (!h || h.pl !== self.cur) return false; self.snap(); self.sel = h.i; self.dragging = h.i; self.refresh(); return true; };
    this.cam.onDrag = function (x, y) { var w = self.cam.toWorld(x, y), cx = Math.floor(w.x), cy = Math.floor(w.y); if (CM.isFloor(self.m, cx, cy)) { self.plan.players[self.cur].wps[self.dragging].p = [cx, cy]; self.draw(); } };
    this.cam.onDrop = function (x, y, moved) { self.dragging = null; if (!moved) self.hist.pop(); self.refresh(); };
    this.resize = function () { self.cam.fitCanvas(); self.cam.reset(); self.draw(); };
    window.addEventListener('resize', this.resize); setTimeout(this.resize, 30);
  };
  var EP = CM.Editor.prototype;

  EP.slotName = function (i) { var r = this.opts.roster && this.opts.roster[i]; return r ? r.nick : 'J' + (i + 1); };
  EP.build = function () {
    var p = this.plan, self = this, ro = this.opts.roster || [];
    this.host.innerHTML =
      '<div class="ed"><div class="ed-head"><button class="ghost icon" data-e="cancel" aria-label="Cancelar">' + CM.ic('close') + '</button><input class="ed-name" value="' + CM.esc(p.name) + '" maxlength="28" aria-label="Nombre de la táctica">' +
      '<button class="ghost icon" data-e="test" aria-label="Simular 20 rondas">' + CM.ic('flask') + '</button><button class="ghost" data-e="watch" aria-label="Ver la táctica en directo">' + CM.ic('play') + 'Ver</button><button class="primary" data-e="save">' + CM.ic('save') + 'Guardar</button></div>' +
      '<div class="ed-main"><div class="ed-stage"><canvas></canvas>' +
      '<div class="ed-ov"><span class="pill ' + p.side + '">' + p.side + '</span><select class="ed-buy" aria-label="Cuándo se usa"><option value="any">Toda ronda</option><option value="full">Compra completa</option><option value="pistol">Pistolas</option><option value="eco">Eco</option><option value="force">Forzada</option></select></div>' +
      '<div class="ed-zoom"><button data-z="in" aria-label="Acercar">' + CM.ic('plus') + '</button><button data-z="out" aria-label="Alejar">' + CM.ic('minus') + '</button><button data-z="fit" aria-label="Ver todo">' + CM.ic('fit') + '</button></div>' +
      '<div class="ed-hint"></div></div>' +
      '<div class="ed-side"><div class="ed-row"><div class="ed-players"></div><div class="ed-quick"><button data-e="multi" class="ed-multi" aria-label="Elegir varios jugadores">' + CM.ic('team') + '<small>Varios</small></button><button data-e="all" aria-label="Todo el equipo"><b>5</b><small>Todos</small></button><button data-e="undo" aria-label="Deshacer">' + CM.ic('undo') + '<small>Deshacer</small></button></div></div>' +
      '<div class="ed-modes"></div><div class="ed-ctx"></div><div class="ed-chips"></div></div></div></div>';
    this.cv = this.host.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
    this.host.querySelector('.ed-buy').value = p.buy || 'any';
    this.host.querySelector('.ed-modes').innerHTML = MODES.map(function (m, i) { return (i === 5 ? '<span class="sep"></span>' : '') + '<button data-m="' + m[0] + '" class="g' + m[3] + '">' + CM.ic(m[2]) + '<small>' + m[1] + '</small></button>'; }).join('');
    this.host.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.m) { self.mode = b.dataset.m; self.refresh(); }
      else if (b.dataset.pl != null) { self.pickPlayer(+b.dataset.pl); }
      else if (b.dataset.wp != null) { self.sel = +b.dataset.wp === self.sel ? null : +b.dataset.wp; self.refresh(); }
      else if (b.dataset.z) { var c = self.cam, w = self.cv.clientWidth / 2, h = self.cv.clientHeight / 2; if (b.dataset.z === 'in') c.zoomAt(w, h, 1.5); else if (b.dataset.z === 'out') c.zoomAt(w, h, 1 / 1.5); else c.reset(); c.clamp(); self.draw(); }
      else if (b.dataset.e) self.action(b.dataset.e, b);
    });
    this.refresh();
  };
  // selección de jugadores: uno (normal) o varios a la vez (modo Varios / Todos)
  EP.pickPlayer = function (i) {
    if (!this.multi) { this.cur = i; this.grp = [i]; this.sel = null; return this.refresh(); }
    var k = this.grp.indexOf(i);
    if (k >= 0 && this.grp.length > 1) { this.grp.splice(k, 1); if (this.cur === i) this.cur = this.grp[0]; }
    else if (k < 0) { this.grp.push(i); this.cur = i; }
    this.sel = null; this.refresh();
  };
  EP.inGrp = function (i) { return this.grp.indexOf(i) >= 0; };
  // celda libre cerca del punto para cada miembro del grupo (para que no se amontonen)
  var RING = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1], [2, 0], [-2, 0], [0, 2], [0, -2], [2, 1], [-2, -1], [1, 2], [-1, -2]];
  EP.spread = function (x, y, n) {
    var out = [], used = {};
    for (var k = 0; k < RING.length && out.length < n; k++) {
      var cx = x + RING[k][0], cy = y + RING[k][1];
      if (CM.isFloor(this.m, cx, cy) && !used[cx + ',' + cy]) { used[cx + ',' + cy] = 1; out.push([cx, cy]); }
    }
    while (out.length < n) out.push([x, y]);
    return out;
  };
  EP.snap = function () { this.hist.push(JSON.stringify(this.plan.players)); if (this.hist.length > 60) this.hist.shift(); };
  EP.target = function () { var w = this.plan.players[this.cur].wps; return this.sel != null && w[this.sel] ? this.sel : w.length - 1; };
  EP.refresh = function () {
    var self = this, host = this.host, ro = this.opts.roster || [], col = this.opts.color;
    host.querySelector('.ed-players').innerHTML = this.plan.players.map(function (pl, i) {
      var r = ro[i];
      return '<button data-pl="' + i + '" class="' + (i === self.cur ? 'on' : self.multi && self.inGrp(i) ? 'on2' : '') + '" style="--c:' + PCOL[i] + '">' + (r ? CM.avatar(r, 30, col) : '<b class="num">' + (i + 1) + '</b>') +
        '<span><b>' + CM.esc(self.slotName(i)) + '</b><small>' + (pl.wps.length ? pl.wps.length + ' pts' : 'sin ruta') + '</small></span></button>';
    }).join('');
    host.querySelectorAll('.ed-modes button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === self.mode); });
    host.querySelector('.ed-multi').classList.toggle('on', this.multi && this.grp.length < 5);
    host.querySelector('[data-e="all"]').classList.toggle('on', this.grp.length === 5);
    var gnames = this.grp.map(function (i) { return '<b style="color:' + PCOL[i] + '">' + CM.esc(self.slotName(i)) + '</b>'; }).join(', ');
    var wps = this.plan.players[this.cur].wps, t = this.target(), w = wps[t];
    var isNade = ['smoke', 'flash', 'he', 'molo'].indexOf(this.mode) >= 0;
    host.querySelector('.ed-hint').innerHTML = (this.grp.length > 1 ? (isNade ? '<b style="color:' + PCOL[this.cur] + '">' + CM.esc(this.slotName(this.cur)) + '</b> lanza' : gnames + ' (juntos)') : '<b style="color:' + PCOL[this.cur] + '">' + CM.esc(this.slotName(this.cur)) + '</b>') + ' · ' + HINT[this.mode] + (this.sel != null && MODES.some(function (m) { return m[0] === self.mode && m[3] === 'p'; }) ? ' Se inserta tras el punto ' + (this.sel + 1) + '.' : '');
    // contexto del punto elegido (o del último)
    var ctx = '';
    if (w) {
      ctx = '<span class="ed-pt" style="--c:' + PCOL[this.cur] + '">' + (t + 1) + '</span><b>' + (w.walk ? 'Sigilo' : TN[w.k]) + '</b>';
      if (w.k === 'wait') ctx += '<button data-e="wm">−</button><span class="ed-sec">' + (w.until != null ? 'hasta ' + w.until : (w.t || 5)) + ' s</span><button data-e="wp">+</button>';
      ctx += '<span class="sp"></span>';
      if (w.k !== 'hold') ctx += '<button data-e="tohold" title="Hacer posición final">' + CM.ic('pin') + '</button>';
      if (w.look) ctx += '<button data-e="nolook" class="tagb">' + CM.ic('eye') + CM.ic('close') + '</button>';
      CM.wpNades(w).forEach(function (n) { if (CM.NADES[n.k]) ctx += '<button data-e="nonade" data-k="' + n.k + '" class="tagb">' + CM.NADES[n.k].n + ' ' + CM.ic('close') + '</button>'; });
      ctx += '<button data-e="delpt" class="danger" aria-label="Borrar punto">' + CM.ic('trash') + '</button>';
    } else ctx = '<span class="muted">Toca el mapa para trazar la ruta de ' + CM.esc(this.slotName(this.cur)) + '.</span>';
    host.querySelector('.ed-ctx').innerHTML = ctx;
    host.querySelector('.ed-chips').innerHTML = wps.map(function (q, i) {
      return '<button data-wp="' + i + '" class="' + (i === self.sel ? 'on' : '') + '" style="--c:' + PCOL[self.cur] + '"><b>' + (i + 1) + '</b>' + (q.walk ? 'Sigilo' : TN[q.k]) + (q.k === 'wait' ? ' ' + (q.until != null ? '→' + q.until : (q.t || 5)) + 's' : '') + (q.nade ? ' · ' + CM.NADES[q.nade.k].n : '') + (q.look ? ' · mira' : '') + '</button>';
    }).join('') + (wps.length ? '<button data-e="clear" class="ghost danger">' + CM.ic('trash') + (this.grp.length > 1 ? 'Rutas del grupo' : 'Toda la ruta') + '</button>' : '');
    this.draw();
  };
  // punto bajo el dedo (primero del jugador activo, luego de los demás)
  EP.hit = function (sx, sy) {
    var s = this.cam.scale(), best = null, self = this, R = Math.max(18, s * 0.9);
    this.plan.players.forEach(function (pl, pi) {
      if (pi !== self.cur) return;
      pl.wps.forEach(function (w, i) {
        var x = (w.p[0] + 0.5) * s + self.cam.ox, y = (w.p[1] + 0.5) * s + self.cam.oy, d = Math.hypot(x - sx, y - sy) - (pi === self.cur ? 6 : 0);
        if (d < R && (!best || d < best.d)) best = { pl: pi, i: i, d: d };
      });
    });
    return best;
  };
  function setNades(w, list) { delete w.nade; delete w.more; if (list[0]) w.nade = list[0]; if (list.length > 1) w.more = list.slice(1); }
  EP.tap = function (sx, sy) {
    var isAct = MODES.some(function (m) { return m[0] === this.mode && m[3] === 'a'; }, this);
    var h = isAct ? null : this.hit(sx, sy);
    if (h) { if (h.pl !== this.cur) this.cur = h.pl; this.sel = this.sel === h.i && h.pl === this.cur ? null : h.i; this.refresh(); return; }
    var w = this.cam.toWorld(sx, sy), x = Math.floor(w.x), y = Math.floor(w.y);
    if (!CM.isFloor(this.m, x, y)) { CM.toast('Ahí hay una pared'); return; }
    var pl = this.plan.players[this.cur], t = this.target(), tw = pl.wps[t];
    this.snap();
    var self = this, many = this.grp.length > 1;
    if (this.mode === 'look') {
      if (many) { var any = false; this.grp.forEach(function (gi) { var ww = self.plan.players[gi].wps; if (ww.length) { ww[gi === self.cur ? t : ww.length - 1].look = [x, y]; any = true; } }); if (!any) { this.hist.pop(); return CM.toast('Primero añade un punto'); } }
      else { if (!tw) { this.hist.pop(); return CM.toast('Primero añade un punto'); } tw.look = [x, y]; }
    }
    else if (isAct) {
      if (!tw) { this.hist.pop(); return CM.toast('Primero añade un punto'); }
      // se añade a las del punto (una de cada tipo: si ya había de ese tipo, se cambia de sitio)
      var list = CM.wpNades(tw), k0 = this.mode, had = list.some(function (n) { return n.k === k0; });
      list = list.filter(function (n) { return n.k !== k0; }); list.push({ k: k0, p: [x, y] }); setNades(tw, list);
      var used = {}, tot = 0; pl.wps.forEach(function (q) { CM.wpNades(q).forEach(function (n) { used[n.k] = (used[n.k] || 0) + 1; tot++; }); });
      if (used[k0] > 1) CM.toast('Ojo: ' + CM.NADES[k0].n + ' en ' + used[k0] + ' puntos. Cada jugador compra solo una de cada tipo, así que solo tirará la primera.', 4200);
      else if (tot > 4) CM.toast('Ojo: un jugador lleva como mucho 4 granadas (humo, flash, HE y molotov).', 4200);
      else if (list.length > 1 && !had) CM.toast(list.map(function (n) { return CM.NADES[n.k].n; }).join(' + ') + ' desde este punto (las tira seguidas)');
    }
    else {
      var cells = this.spread(x, y, this.grp.length);
      this.grp.forEach(function (gi, k) {
        var P = self.plan.players[gi], last = P.wps[P.wps.length - 1], c = cells[k];
        var o = { p: c, k: self.mode === 'walk' ? 'move' : self.mode }; if (self.mode === 'wait') o.t = 5; if (self.mode === 'walk') o.walk = true;
        if (self.mode === 'hold' && CM.siteOfPoint(self.def, c[0], c[1])) o.site = 1;
        if (gi === self.cur && !many) {
          var at = self.sel != null ? self.sel + 1 : P.wps.length;
          if (at === P.wps.length && last && last.k === 'hold') last.k = 'move';
          P.wps.splice(at, 0, o); if (self.sel != null) self.sel = at;
        } else { if (last && last.k === 'hold') last.k = 'move'; P.wps.push(o); }
      });
      if (many) this.sel = null;
    }
    this.refresh();
  };
  EP.action = function (a, el) {
    var pl = this.plan.players[this.cur], t = this.target(), w = pl.wps[t], self = this;
    if (a === 'undo') { if (!this.hist.length) return CM.toast('Nada que deshacer'); this.plan.players = JSON.parse(this.hist.pop()); this.sel = null; }
    else if (a === 'multi') { this.multi = !this.multi; if (!this.multi) this.grp = [this.cur]; else CM.toast('Toca jugadores para añadirlos o quitarlos del grupo'); }
    else if (a === 'all') { var allOn = this.grp.length === 5; this.multi = !allOn; this.grp = allOn ? [this.cur] : [0, 1, 2, 3, 4]; this.sel = null; CM.toast(allOn ? 'Vuelves a editar un jugador' : 'Todo el equipo: cada punto se añade a los 5'); }
    else if (a === 'clear') {
      var gr = this.grp.length > 1 ? this.grp : [this.cur];
      if (!gr.some(function (gi) { return self.plan.players[gi].wps.length; })) return;
      this.snap(); gr.forEach(function (gi) { self.plan.players[gi].wps = []; }); this.sel = null; CM.toast((gr.length > 1 ? 'Rutas borradas' : 'Ruta borrada') + ' (puedes deshacer)');
    }
    else if (a === 'delpt' && this.grp.length > 1 && this.sel == null) {
      this.snap(); this.grp.forEach(function (gi) { self.plan.players[gi].wps.pop(); });
    }
    else if (a === 'delpt') { if (!w) return; this.snap(); pl.wps.splice(t, 1); this.sel = pl.wps.length ? Math.min(t, pl.wps.length - 1) : null; if (this.sel === pl.wps.length - 1) this.sel = null; }
    else if (a === 'tohold') { if (!w) return; this.snap(); w.k = 'hold'; delete w.walk; delete w.t; if (CM.siteOfPoint(this.def, w.p[0], w.p[1])) w.site = 1; }
    else if (a === 'nolook') { this.snap(); delete w.look; }
    else if (a === 'nonade') { if (!w) return; this.snap(); var dk = el && el.dataset ? el.dataset.k : null; setNades(w, dk ? CM.wpNades(w).filter(function (n) { return n.k !== dk; }) : []); }
    else if (a === 'wm' || a === 'wp') { if (w && w.k === 'wait') { this.snap(); if (w.until != null) w.until = Math.max(1, w.until + (a === 'wp' ? 1 : -1)); else w.t = CM.clamp((w.t || 5) + (a === 'wp' ? 1 : -1), 1, 60); } }
    else if (a === 'cancel') { this.close(); this.opts.onCancel && this.opts.onCancel(); return; }
    else if (a === 'save' || a === 'test' || a === 'watch') {
      var bad = this.plan.players.findIndex(function (p) { return !p.wps.length; });
      if (bad >= 0) { this.cur = bad; this.refresh(); return CM.toast(this.slotName(bad) + ' aún no tiene ruta'); }
      this.plan.name = this.host.querySelector('.ed-name').value || 'Mi táctica';
      this.plan.buy = this.host.querySelector('.ed-buy').value;
      this.plan.players.forEach(function (p) { var l = p.wps[p.wps.length - 1]; if (l.k === 'move') l.k = 'hold'; if (l.k === 'hold' && CM.siteOfPoint(self.def, l.p[0], l.p[1])) l.site = 1; });
      if (this.plan.side === 'T') { var s = this.plan.players.map(function (p) { var l = p.wps[p.wps.length - 1].p; return CM.siteOfPoint(self.def, l[0], l[1]); }).filter(Boolean); this.plan.site = s[0] || null; if (!s.length) CM.toast('Aviso: ningún jugador termina en A o B; la bomba se llevará al final.'); }
      if (a === 'test') { this.refresh(); return this.test(); }
      if (a === 'watch') { this.refresh(); return this.watch(); }
      this.close(); this.opts.onSave && this.opts.onSave(this.plan); return;
    }
    this.refresh();
  };
  // ver la táctica en directo: 5 rondas contra la IA con jugadores iguales, con tu ruta marcada en el mapa
  EP.watch = function () {
    var self = this, plan = JSON.parse(JSON.stringify(this.plan)), def = this.def, pre = CM.presetPlans(def), ro = this.opts.roster || [];
    function pl(i, mine) { var sk = {}; CM.SKILL_KEYS.forEach(function (k) { sk[k] = 60; }); var r = mine && ro[i]; return { id: 'tw' + i + (mine ? 'a' : 'b'), nick: r ? r.nick : (mine ? self.slotName(i) : ['Rival1', 'Rival2', 'Rival3', 'Rival4', 'Rival5'][i]), sk: sk, favW: 'ak47', specials: [], talents: {}, pp: 0, face: r && r.face, age: r ? r.age : 24 }; }
    var mine = plan.side === 'T' ? { T: [plan], CT: pre.CT, eco: 'normal' } : { T: pre.T, CT: [plan], eco: 'normal' };
    var M = new CM.Match({ map: def, teams: [{ id: 'YO', name: 'Tu táctica', tag: 'TÚ', color: this.opts.color || '#f0a830', players: [0, 1, 2, 3, 4].map(function (i) { return pl(i, true); }), tac: mine }, { id: 'IA', name: 'IA', tag: 'IA', color: '#7d8ba1', players: [0, 1, 2, 3, 4].map(function (i) { return pl(i, false); }), tac: { eco: 'normal' } }] });
    var box = document.createElement('div'); box.className = 'ed-watch'; this.host.querySelector('.ed').appendChild(box);
    var v = new CM.Viewer(box, M, { test: { n: 0, max: 5, round: plan.side === 'T' ? 2 : CM.ENG.MR + 2, paths: CM.planPaths(def, plan) }, onEnd: function (M2) {
      v.destroy(); box.remove(); CM.toast('Prueba: ' + M2.score[0] + ' de 5 rondas ganadas');
    } });
    v.showBanner('Prueba de «' + plan.name + '»', 'La línea discontinua es la ruta que has dibujado');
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
    var u = Math.max(1, 9 / (0.7 * s)); // tamaño mínimo en pantalla de los puntos
    var paths = CM.planPaths(def, this.plan), order = [0, 1, 2, 3, 4].filter(function (i) { return i !== self.cur && !(self.grp.length > 1 && self.inGrp(i)); }).concat(this.grp.length > 1 ? this.grp.filter(function (i) { return i !== self.cur; }) : []).concat([this.cur]);
    var tagged = [], txt = [], tags = [];
    order.slice().reverse().forEach(function (i) { var l = self.plan.players[i].wps.slice(-1)[0]; if (l && !tagged.some(function (q) { return Math.abs(q[0] - l.p[0]) + Math.abs(q[1] - l.p[1]) < 3; })) tagged.push([l.p[0], l.p[1], i]); });
    order.forEach(function (i) {
      var pl = self.plan.players[i], on = i === self.cur, ing = self.grp.length > 1 && self.inGrp(i); c.globalAlpha = on || ing ? 1 : 0.35;
      c.strokeStyle = PCOL[i]; c.lineWidth = (on ? 0.3 : 0.18) * Math.min(u, 1.6); c.setLineDash([]); c.lineJoin = 'round';
      c.beginPath(); paths[i].forEach(function (q, k) { if (k) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.stroke();
      pl.wps.forEach(function (w, j) {
        var x = w.p[0] + 0.5, y = w.p[1] + 0.5, r = (on ? 0.72 : 0.5) * u;
        if (w.look) { c.strokeStyle = PCOL[i]; c.lineWidth = 0.12 * u; c.setLineDash([0.4, 0.3]); c.beginPath(); c.moveTo(x, y); c.lineTo(w.look[0] + 0.5, w.look[1] + 0.5); c.stroke(); c.setLineDash([]); }
        CM.wpNades(w).forEach(function (nd) { var nx = nd.p[0] + 0.5, ny = nd.p[1] + 0.5; c.strokeStyle = '#ddd'; c.lineWidth = 0.1 * u; c.setLineDash([0.3, 0.3]); c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); c.setLineDash([]); c.fillStyle = nd.k === 'smoke' ? 'rgba(220,224,230,.7)' : nd.k === 'flash' ? 'rgba(255,255,255,.9)' : nd.k === 'molo' ? 'rgba(255,120,0,.55)' : 'rgba(120,210,130,.85)'; c.beginPath(); c.arc(nx, ny, nd.k === 'smoke' ? 3.2 : nd.k === 'molo' ? 2.4 : 0.8 * u, 0, 7); c.fill(); });
        if (on && j === self.sel) { c.strokeStyle = '#fff'; c.lineWidth = 0.16 * u; c.beginPath(); c.arc(x, y, r + 0.35 * u, 0, 7); c.stroke(); }
        c.fillStyle = PCOL[i]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
        if (w.k === 'hold') { c.strokeStyle = '#10151d'; c.lineWidth = 0.12 * u; c.beginPath(); c.arc(x, y, r * 0.6, 0, 7); c.stroke(); }
        if (on) txt.push({ n: String(j + 1), x: x, y: y, r: r });
      });
      // etiqueta con el nombre al final de la ruta (se pinta luego en píxeles de pantalla)
      var lw = pl.wps[pl.wps.length - 1];
      if (lw && tagged.some(function (q) { return q[2] === i; })) tags.push({ name: self.slotName(i), i: i, a: c.globalAlpha, x: lw.p[0] + 0.5, y: lw.p[1] + 0.5, r: (on ? 0.72 : 0.5) * u });
    });
    // Textos en píxeles de pantalla: con la escala del mapa la fuente medía ~1 px y Safari (iPhone)
    // la pinta mal (quedaba la caja negra sin el nombre). Regla: nunca texto con fuente < 6 px escalado.
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle';
    function sx(x) { return cam.ox + x * s; } function sy(y) { return cam.oy + y * s; }
    c.globalAlpha = 1;
    txt.forEach(function (q) { var f = Math.max(9, Math.min(15, 1.25 * q.r * s)); c.font = '700 ' + f + 'px system-ui,sans-serif'; c.fillStyle = '#10151d'; c.fillText(q.n, sx(q.x), sy(q.y) + 0.5); });
    c.font = '700 12px system-ui,sans-serif';
    tags.forEach(function (q) {
      var tw = c.measureText(q.name).width, lx = sx(q.x), cy = sy(q.y) - q.r * s - 12;
      c.globalAlpha = q.a; c.fillStyle = 'rgba(10,15,22,.85)'; c.fillRect(lx - tw / 2 - 4, cy - 9, tw + 8, 18);
      c.fillStyle = PCOL[q.i]; c.fillText(q.name, lx, cy + 0.5);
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
