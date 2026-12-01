/* Render del mapa + visor de partidos en directo (canvas 2D) con zoom táctil.
   Gestos: 1 dedo arrastra, 2 dedos zoom, doble toque centra, rueda del ratón zoom. */
(function (G) {
  var CM = G.CM;
  var COL = { T: '#f0a830', CT: '#5aa9ff', dead: '#666' };
  CM.SIDE_COL = COL;

  // ---------- imagen del mapa (cacheada) ----------
  var imgCache = {};
  CM.mapImage = function (def, px) {
    var key = def.id + ':' + px; if (imgCache[key]) return imgCache[key];
    var m = CM.compileMap(def), c = document.createElement('canvas'); c.width = def.w * px; c.height = def.h * px;
    var g = c.getContext('2d'), th = def.theme;
    g.fillStyle = th.bg; g.fillRect(0, 0, c.width, c.height);
    for (var y = 0; y < def.h; y++) for (var x = 0; x < def.w; x++) {
      if (CM.isFloor(m, x, y)) {
        var n = ((x * 7 + y * 13) % 5) / 5; g.fillStyle = n < 0.5 ? th.floor : th.floor2; g.fillRect(x * px, y * px, px, px);
      }
    }
    // muros con relieve: borde en los lados que tocan suelo
    for (y = 0; y < def.h; y++) for (x = 0; x < def.w; x++) {
      if (CM.isFloor(m, x, y)) continue;
      var near = CM.isFloor(m, x + 1, y) || CM.isFloor(m, x - 1, y) || CM.isFloor(m, x, y + 1) || CM.isFloor(m, x, y - 1);
      if (near) { g.fillStyle = th.wall; g.fillRect(x * px, y * px, px, px); }
    }
    g.strokeStyle = th.edge; g.lineWidth = Math.max(1, px / 6);
    for (y = 0; y < def.h; y++) for (x = 0; x < def.w; x++) {
      if (!CM.isFloor(m, x, y)) continue;
      g.beginPath();
      if (!CM.isFloor(m, x, y - 1)) { g.moveTo(x * px, y * px); g.lineTo((x + 1) * px, y * px); }
      if (!CM.isFloor(m, x, y + 1)) { g.moveTo(x * px, (y + 1) * px); g.lineTo((x + 1) * px, (y + 1) * px); }
      if (!CM.isFloor(m, x - 1, y)) { g.moveTo(x * px, y * px); g.lineTo(x * px, (y + 1) * px); }
      if (!CM.isFloor(m, x + 1, y)) { g.moveTo((x + 1) * px, y * px); g.lineTo((x + 1) * px, (y + 1) * px); }
      g.stroke();
    }
    // zonas
    function zone(r, col) { g.fillStyle = col; for (var yy = r[1]; yy < r[1] + r[3]; yy++) for (var xx = r[0]; xx < r[0] + r[2]; xx++) if (CM.isFloor(m, xx, yy)) g.fillRect(xx * px, yy * px, px, px); }
    zone(def.sites.A, th.siteA); zone(def.sites.B, th.siteB);
    zone(def.spawnT, 'rgba(240,168,48,.16)'); zone(def.spawnCT, 'rgba(90,169,255,.16)');
    // etiquetas
    g.textAlign = 'center'; g.textBaseline = 'middle';
    (def.labels || []).forEach(function (l) {
      var big = l[3]; g.font = (big ? 'bold ' + px * 4 : '600 ' + Math.max(9, px * 1.05)) + 'px system-ui,sans-serif';
      g.fillStyle = big ? 'rgba(160,30,20,.55)' : 'rgba(40,25,10,.75)';
      g.fillText(l[0], (l[1] + 0.5) * px, (l[2] + 0.5) * px);
    });
    imgCache[key] = c; return c;
  };

  // ---------- ruta real entre dos celdas (sigue el pathfinding del motor) ----------
  CM.tracePath = function (def, from, to) {
    var m = CM.compileMap(def), f = CM.field(m, to[0], to[1]), x = from[0] | 0, y = from[1] | 0, out = [[x + 0.5, y + 0.5]], guard = 0;
    var NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    if (f[y * m.w + x] >= 1e9) return [[from[0] + 0.5, from[1] + 0.5], [to[0] + 0.5, to[1] + 0.5]];
    while (f[y * m.w + x] > 0 && guard++ < 400) {
      var best = f[y * m.w + x], bx = x, by = y;
      for (var k = 0; k < 8; k++) {
        var nx = x + NB[k][0], ny = y + NB[k][1];
        if (!CM.isFloor(m, nx, ny)) continue;
        if (k >= 4 && (!CM.isFloor(m, nx, y) || !CM.isFloor(m, x, ny))) continue;
        if (f[ny * m.w + nx] < best) { best = f[ny * m.w + nx]; bx = nx; by = ny; }
      }
      if (bx === x && by === y) break; x = bx; y = by; out.push([x + 0.5, y + 0.5]);
    }
    return out;
  };
  CM.planPaths = function (def, plan) { // devuelve, por jugador, la polilínea completa
    var sp = plan.side === 'T' ? def.spawnT : def.spawnCT, start = [sp[0] + (sp[2] >> 1), sp[1] + (sp[3] >> 1)];
    return plan.players.map(function (pl) {
      var cur = start, pts = [];
      pl.wps.forEach(function (w) { var seg = CM.tracePath(def, cur, w.p); if (pts.length) seg.shift(); pts = pts.concat(seg); cur = w.p; });
      return pts.length ? pts : [[start[0] + 0.5, start[1] + 0.5]];
    });
  };

  // ---------- cámara con gestos ----------
  CM.Camera = function (canvas, world, onChange) {
    var cam = this; this.cv = canvas; this.ww = world.w; this.wh = world.h; this.z = 1; this.ox = 0; this.oy = 0; this.onChange = onChange;
    var pts = {}, last = null, lastTap = 0, moved = false;
    canvas.style.touchAction = 'none';
    function pos(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); pts[e.pointerId] = pos(e); moved = false; last = snapshot();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return; pts[e.pointerId] = pos(e);
      var ids = Object.keys(pts), now = snapshot();
      if (ids.length === 1 && last && last.n === 1) { cam.ox += now.cx - last.cx; cam.oy += now.cy - last.cy; if (Math.abs(now.cx - last.cx) + Math.abs(now.cy - last.cy) > 1) moved = true; }
      else if (ids.length >= 2 && last && last.n >= 2) { cam.zoomAt(now.cx, now.cy, now.d / last.d); cam.ox += now.cx - last.cx; cam.oy += now.cy - last.cy; moved = true; }
      last = now; cam.clamp(); cam.onChange && cam.onChange();
    });
    function up(e) {
      var was = pts[e.pointerId]; delete pts[e.pointerId]; last = snapshot();
      if (was && !moved && Object.keys(pts).length === 0) {
        var now = Date.now(); if (now - lastTap < 300) { cam.reset(); cam.onChange && cam.onChange(); lastTap = 0; } else { lastTap = now; cam.onTap && cam.onTap(was.x, was.y); }
      }
    }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    if (typeof ResizeObserver !== 'undefined') {
      var lastW = 0, lastH = 0;
      cam._ro = new ResizeObserver(function () {
        var w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === lastW && h === lastH)) return;
        lastW = w; lastH = h; if (cam.z <= 1.01) cam.reset(); else cam.clamp(); cam.onChange && cam.onChange();
      });
      cam._ro.observe(canvas);
    }
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); var p = pos(e); cam.zoomAt(p.x, p.y, e.deltaY < 0 ? 1.15 : 1 / 1.15); cam.clamp(); cam.onChange && cam.onChange(); }, { passive: false });
    function snapshot() {
      var ids = Object.keys(pts); if (!ids.length) return null;
      var cx = 0, cy = 0; ids.forEach(function (i) { cx += pts[i].x; cy += pts[i].y; }); cx /= ids.length; cy /= ids.length;
      var d = 1; if (ids.length >= 2) { var a = pts[ids[0]], b = pts[ids[1]]; d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)); }
      return { n: ids.length, cx: cx, cy: cy, d: d };
    }
  };
  CM.Camera.prototype.base = function () { var w = this.cv.clientWidth, h = this.cv.clientHeight; return Math.min(w / this.ww, h / this.wh); };
  CM.Camera.prototype.scale = function () { return this.base() * this.z; };
  CM.Camera.prototype.reset = function () {
    this.z = 1; var s = this.base(); this.ox = (this.cv.clientWidth - this.ww * s) / 2; this.oy = (this.cv.clientHeight - this.wh * s) / 2;
  };
  CM.Camera.prototype.zoomAt = function (sx, sy, f) {
    var nz = CM.clamp(this.z * f, 1, 7); f = nz / this.z; this.z = nz;
    this.ox = sx - (sx - this.ox) * f; this.oy = sy - (sy - this.oy) * f;
  };
  CM.Camera.prototype.clamp = function () {
    var s = this.scale(), W = this.ww * s, H = this.wh * s, cw = this.cv.clientWidth, ch = this.cv.clientHeight;
    if (W <= cw) this.ox = (cw - W) / 2; else this.ox = CM.clamp(this.ox, cw - W - 40, 40);
    if (H <= ch) this.oy = (ch - H) / 2; else this.oy = CM.clamp(this.oy, ch - H - 40, 40);
  };
  CM.Camera.prototype.toWorld = function (sx, sy) { var s = this.scale(); return { x: (sx - this.ox) / s, y: (sy - this.oy) / s }; };
  CM.Camera.prototype.fitCanvas = function () {
    var cv = this.cv, dpr = Math.min(2.5, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    return dpr;
  };

  // ---------- visor de partido ----------
  CM.Viewer = function (host, M, opts) {
    this.host = host; this.M = M; this.opts = opts || {}; this.speed = 2; this.paused = false; this.closed = false;
    this.rd = null; this.t = 0; this.fi = -1; this.fx = []; this.smokes = []; this.feed = []; this.phase = 'play'; this.betweenLeft = 0;
    this.kd = {}; this.pendingTimeout = false; this.ut = M.teams[0].user ? 0 : M.teams[1].user ? 1 : -1;
    this.labels = true;
    this.build();
    var self = this;
    this.cam = new CM.Camera(this.cv, M.def, function () { self.dirty = true; });
    this.resize = function () { self.cam.fitCanvas(); self.cam.reset(); self.dirty = true; };
    window.addEventListener('resize', this.resize);
    setTimeout(this.resize, 30);
    this.nextRound();
    this.last = performance.now();
    this.loop = function (ts) { if (self.closed) return; self.tick(ts); requestAnimationFrame(self.loop); };
    requestAnimationFrame(this.loop);
  };
  var VP = CM.Viewer.prototype;

  VP.build = function () {
    var M = this.M, h = this.host, self = this;
    h.innerHTML =
      '<div class="vw">' +
      '<div class="vw-top"><div class="vw-team l"><i style="background:' + M.teams[0].color + '"></i><b>' + CM.esc(M.teams[0].tag) + '</b></div>' +
      '<div class="vw-score"><span class="s0">0</span><em>:</em><span class="s1">0</span><small class="vw-rnd"></small></div>' +
      '<div class="vw-team r"><b>' + CM.esc(M.teams[1].tag) + '</b><i style="background:' + M.teams[1].color + '"></i></div>' +
      '</div>' +
      '<div class="vw-main"><div class="vw-stage"><canvas></canvas><div class="vw-clock"></div><div class="vw-feed"></div><div class="vw-banner"></div>' +
      '<div class="vw-zoom"><button data-z="in">＋</button><button data-z="out">－</button><button data-z="reset">⤢</button><button data-z="lbl">Aa</button><button data-z="snd">' + (CM.SFX && CM.SFX.isOn() ? '🔊' : '🔇') + '</button><button data-z="fs">⛶</button></div></div>' +
      '<div class="vw-side"><div class="vw-plan"></div><div class="vw-teams"><div class="vw-tl t0"></div><div class="vw-tl t1"></div></div>' +
      '<div class="vw-ctrl"><button data-c="pause">⏸</button><button data-c="speed">2x</button><button data-c="skip">⏭ Ronda</button>' +
      (this.ut >= 0 ? '<button data-c="timeout">⏱ Tiempo muerto</button>' : '') + '<button data-c="end">⏩ Final</button></div></div></div></div>';
    this.cv = h.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
    this.el = { s0: h.querySelector('.s0'), s1: h.querySelector('.s1'), rnd: h.querySelector('.vw-rnd'), clock: h.querySelector('.vw-clock'), feed: h.querySelector('.vw-feed'), banner: h.querySelector('.vw-banner'), t0: h.querySelector('.t0'), t1: h.querySelector('.t1'), plan: h.querySelector('.vw-plan') };
    h.querySelector('.vw-zoom').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var z = b.dataset.z, c = self.cam, w = self.cv.clientWidth / 2, hh = self.cv.clientHeight / 2;
      if (z === 'in') c.zoomAt(w, hh, 1.4); else if (z === 'out') c.zoomAt(w, hh, 1 / 1.4); else if (z === 'reset') c.reset(); else if (z === 'lbl') self.labels = !self.labels;
      else if (z === 'fs') CM.toggleFullscreen(self.host);
      else if (z === 'snd' && CM.SFX) { b.textContent = CM.SFX.toggle() ? '🔊' : '🔇'; }
      c.clamp(); self.dirty = true;
    });
    h.querySelector('.vw-ctrl').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var c = b.dataset.c;
      if (c === 'pause') { self.paused = !self.paused; b.textContent = self.paused ? '▶' : '⏸'; }
      else if (c === 'speed') { self.speed = self.speed >= 8 ? 1 : self.speed * 2; b.textContent = self.speed + 'x'; }
      else if (c === 'skip') { if (self.rd) { self.t = self.rd.frames[self.rd.frames.length - 1].t; } }
      else if (c === 'timeout') { if (self.M.timeouts[self.ut] > 0) { self.pendingTimeout = true; b.textContent = '⏱ Al final de la ronda'; } else CM.toast('No quedan tiempos muertos'); }
      else if (c === 'end') { self.finishNow(); }
    });
  };

  VP.nextRound = function () {
    var M = this.M;
    if (M.over) return this.finish();
    var self = this;
    M.teams.forEach(function (tm) { tm.players.forEach(function (p) { var s = M.stats[p.id]; self.kd[p.id] = [s.k, s.d]; }); });
    this.score = M.score.slice();
    this.rd = M.playRound(true); this.t = 0; this.fi = -1; this.fx = []; this.smokes = []; this.fires = []; this.drops = []; this.calls = {}; this.lastBeep = -9; this.phase = 'play'; this.hp = {};
    this.el.banner.className = 'vw-banner';
    var r = this.rd, tT = M.teams[r.tI], tC = M.teams[r.cI];
    this.el.rnd.textContent = 'Ronda ' + r.r;
    this.el.plan.innerHTML = '<span class="pill T">' + CM.esc(tT.tag) + ' T · ' + CM.esc(r.planT) + ' · ' + buyTxt(r.buyT) + '</span><span class="pill CT">' + CM.esc(tC.tag) + ' CT · ' + CM.esc(r.planC) + ' · ' + buyTxt(r.buyC) + '</span>';
    if (r.r === CM.ENG.MR + 1) this.showBanner('Cambio de lado', 'Descanso');
    this.updateScore(); this.dirty = true;
  };
  function buyTxt(k) { return { pistol: 'Pistolas', eco: 'Eco', force: 'Forzada', full: 'Compra completa' }[k] || k; }

  VP.updateScore = function () { this.el.s0.textContent = this.score[0]; this.el.s1.textContent = this.score[1]; };
  VP.showBanner = function (title, sub, cls) {
    this.el.banner.innerHTML = '<b>' + CM.esc(title) + '</b>' + (sub ? '<span>' + CM.esc(sub) + '</span>' : '');
    this.el.banner.className = 'vw-banner on ' + (cls || '');
    var b = this.el.banner; clearTimeout(this._bt); this._bt = setTimeout(function () { b.className = 'vw-banner'; }, 1800);
  };

  VP.tick = function (ts) {
    var dt = Math.min(0.1, (ts - this.last) / 1000); this.last = ts;
    if (!this.rd) return;
    if (!this.paused) {
      if (this.phase === 'play') {
        this.t += dt * this.speed;
        var fr = this.rd.frames, idx = Math.min(fr.length - 1, Math.floor(this.t / CM.ENG.DT));
        while (this.fi < idx) { this.fi++; this.processEvents(fr[this.fi]); }
        var cf = fr[Math.max(0, this.fi)], bb = cf && cf.b; if (bb && bb[0] === 2 && CM.SFX) { var iv = Math.max(0.12, bb[3] / 40 * 1.0); if (this.t - this.lastBeep >= iv) { this.lastBeep = this.t; if (this.speed <= 4) CM.SFX.beep(); } }
        if (this.t >= fr[fr.length - 1].t) this.endRound();
      } else if (this.phase === 'between') {
        this.betweenLeft -= dt;
        if (this.betweenLeft <= 0) {
          if (this.pendingTimeout && !this.M.over) { this.pendingTimeout = false; this.M.timeouts[this.ut]--; this.phase = 'timeout'; var self = this; CM.UI.timeoutModal(this.M, this.ut, function () { self.phase = 'play'; self.nextRound(); self.resetTimeoutBtn(); }); }
          else { this.phase = 'play'; this.nextRound(); }
        }
      }
    }
    var now = performance.now();
    if (this.dirty || !this.paused || this.phase !== 'play') { this.draw(); this.dirty = false; }
    if (!this._pl || now - this._pl > 200) { this._pl = now; this.drawPanels(); }
  };
  VP.resetTimeoutBtn = function () { var b = this.host.querySelector('[data-c=timeout]'); if (b) b.textContent = '⏱ Tiempo muerto (' + this.M.timeouts[this.ut] + ')'; };

  VP.endRound = function () {
    this.phase = 'between'; this.betweenLeft = this.M.over ? 2.2 : 1.6;
    var r = this.rd, M = this.M, wt = M.teams[r.winTeam];
    this.score = M.score.slice(); this.updateScore();
    this.showBanner(wt.tag + ' gana la ronda', r.reasonTxt + (r.clutch ? ' · ¡Clutch 1v' + r.clutch.vs + ' de ' + r.agents[r.clutch.id].nick + '!' : ''), r.winSide);
  };

  VP.processEvents = function (f) {
    var self = this, r = this.rd;
    (f.e || []).forEach(function (e) {
      var loud = self.speed <= 4;
      if (e.k === 'shot') {
        self.fx.push({ k: 'shot', a: e.a, b: e.b, h: e.h, t: self.t, ttl: 0.12 });
        self.fx.push({ k: 'muzzle', a: e.a, t: self.t, ttl: 0.07 });
        if (e.h) self.fx.push({ k: 'blood', a: e.b, hs: e.hs, t: self.t, ttl: 0.6, seed: Math.random() * 100 });
        if (loud && CM.SFX) { var k0 = e.a * 6; CM.SFX.shot(f.a[k0 + 5], 1); }
      }
      else if (e.k === 'call') self.calls[e.a] = { c: e.c, t: self.t };
      else if (e.k === 'fire') { self.fires.push({ x: e.x, y: e.y, from: e.t, until: e.t + e.dur }); loud && CM.SFX && CM.SFX.fire(); }
      else if (e.k === 'kill') {
        var A = r.agents[e.a], B = r.agents[e.b];
        self.kd[A.pid] && self.kd[A.pid][0]++; self.kd[B.pid] && self.kd[B.pid][1]++;
        self.addFeed('<b class="' + A.side + '">' + CM.esc(A.nick) + '</b> <i>' + CM.WEAPONS[e.w].n + (e.hs ? ' ◎' : '') + '</i> <b class="' + B.side + '">' + CM.esc(B.nick) + '</b>');
        var kb = e.b * 6; self.drops.push({ x: f.a[kb] + 0.6, y: f.a[kb + 1] + 0.3, w: f.a[kb + 5] });
      } else if (e.k === 'throw') self.fx.push({ k: 'throw', x0: e.fx, y0: e.fy, x1: e.x, y1: e.y, n: e.n, t: self.t, ttl: e.pop - e.t });
      else if (e.k === 'smoke') { self.smokes.push({ x: e.x, y: e.y, until: e.t + e.dur, from: e.t }); loud && CM.SFX && CM.SFX.smoke(); }
      else if (e.k === 'flash') { self.fx.push({ k: 'flash', x: e.x, y: e.y, t: self.t, ttl: 0.5 }); loud && CM.SFX && CM.SFX.flash(); }
      else if (e.k === 'he') { self.fx.push({ k: 'he', x: e.x, y: e.y, t: self.t, ttl: 0.5 }); loud && CM.SFX && CM.SFX.he(); }
      else if (e.k === 'plant') { self.addFeed('<b class="T">' + CM.esc(r.agents[e.a].nick) + '</b> planta la bomba en ' + e.site); self.showBanner('Bomba plantada en ' + e.site, '', 'T'); CM.SFX && CM.SFX.plant(); }
      else if (e.k === 'defuse' && (CM.SFX && CM.SFX.defuse(), true)) self.addFeed('<b class="CT">' + CM.esc(r.agents[e.a].nick) + '</b> desactiva la bomba');
      else if (e.k === 'boom') { self.fx.push({ k: 'boom', t: self.t, ttl: 1 }); CM.SFX && CM.SFX.boom(); }
    });
  };
  VP.addFeed = function (html) {
    this.feed.unshift({ h: html, at: performance.now() }); if (this.feed.length > 5) this.feed.length = 5;
    this.el.feed.innerHTML = this.feed.map(function (f) { return '<div>' + f.h + '</div>'; }).join('');
  };

  VP.frameAt = function () {
    var fr = this.rd.frames, x = this.t / CM.ENG.DT, i0 = Math.max(0, Math.min(fr.length - 1, Math.floor(x))), i1 = Math.min(fr.length - 1, i0 + 1), al = CM.clamp(x - i0, 0, 1);
    return { a: fr[i0], b: fr[i1], al: al };
  };

  VP.draw = function () {
    var c = this.ctx, cv = this.cv, cam = this.cam, dpr = cam.fitCanvas(), M = this.M, def = M.def;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0b0d12'; c.fillRect(0, 0, cv.width, cv.height);
    if (!this.rd) return;
    var s = cam.scale(); c.setTransform(dpr * s, 0, 0, dpr * s, dpr * cam.ox, dpr * cam.oy);
    var img = CM.mapImage(def, 16); c.imageSmoothingEnabled = true; c.drawImage(img, 0, 0, def.w, def.h);
    var F = this.frameAt(), fa = F.a, fb = F.b, al = F.al, r = this.rd, n = r.agents.length, self = this;
    // humos
    this.smokes = this.smokes.filter(function (sm) { return sm.until > fa.t && sm.from <= fa.t + 0.05; });
    this.smokes.forEach(function (sm) {
      var life = Math.max(0, fa.t - sm.from), grow = Math.max(0.05, Math.min(1, life / 0.8)), fade = Math.min(1, (sm.until - fa.t) / 2);
      c.globalAlpha = 0.85 * fade; c.fillStyle = '#cfd3da';
      c.beginPath(); c.arc(sm.x, sm.y, 3.2 * grow, 0, 7); c.fill();
      c.globalAlpha = 0.35 * fade; c.fillStyle = '#9aa1ab'; c.beginPath(); c.arc(sm.x - 0.8, sm.y - 0.6, 2.2 * grow, 0, 7); c.fill(); c.globalAlpha = 1;
    });
    // fuego (molotov)
    this.fires = this.fires.filter(function (fz) { return fz.until > fa.t && fz.from <= fa.t + 0.05; });
    this.fires.forEach(function (fz) {
      var life = Math.max(0, fa.t - fz.from), fade = Math.min(1, (fz.until - fa.t) / 1.2), grow = Math.max(0.05, Math.min(1, life / 0.5));
      for (var q = 0; q < 9; q++) {
        var an = q * 0.7 + fa.t * 3, rr = (q % 3) * 0.75 * grow, fl = 0.55 + 0.45 * Math.sin(fa.t * 17 + q * 3);
        c.globalAlpha = 0.55 * fade * fl; c.fillStyle = q % 2 ? '#ff6a00' : '#ffb000';
        c.beginPath(); c.arc(fz.x + Math.cos(an) * rr, fz.y + Math.sin(an) * rr, 0.9 * grow, 0, 7); c.fill();
      }
      c.globalAlpha = 0.18 * fade; c.fillStyle = '#ff3b00'; c.beginPath(); c.arc(fz.x, fz.y, 2.4 * grow, 0, 7); c.fill(); c.globalAlpha = 1;
    });
    // armas en el suelo
    c.font = '600 0.55px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    this.drops.forEach(function (d) { c.fillStyle = 'rgba(30,30,30,.75)'; c.fillRect(d.x - 0.45, d.y - 0.16, 0.9, 0.32); if (cam.z > 2.2 && CM.WEAPONS[d.w]) { c.fillStyle = '#ddd'; c.fillText(CM.WEAPONS[d.w].n, d.x, d.y - 0.45); } });
    // bomba
    var bs = fa.b;
    function pos(i) { var A = fa.a, B = fb.a, k = i * 6; return { x: A[k] + (B[k] - A[k]) * al, y: A[k + 1] + (B[k + 1] - A[k + 1]) * al, ang: A[k + 2] + CM.angDiff(A[k + 2], B[k + 2]) * al, hp: A[k + 3], fl: A[k + 4], w: A[k + 5] }; }
    var P = []; for (var i = 0; i < n; i++) P.push(pos(i));
    // separación solo visual: compañeros superpuestos se dibujan ligeramente apartados
    for (var i1 = 0; i1 < n; i1++) for (var j1 = i1 + 1; j1 < n; j1++) {
      var p1 = P[i1], p2 = P[j1]; if (!(p1.fl & 1) || !(p2.fl & 1)) continue;
      var ddx = p2.x - p1.x, ddy = p2.y - p1.y, dd = Math.hypot(ddx, ddy);
      if (dd < 0.9) { var ux = dd > 1e-3 ? ddx / dd : Math.cos(i1 + j1), uy = dd > 1e-3 ? ddy / dd : Math.sin(i1 + j1), sh = (0.9 - dd) / 2; p1.x -= ux * sh; p1.y -= uy * sh; p2.x += ux * sh; p2.y += uy * sh; }
    }
    // muertos
    for (i = 0; i < n; i++) { var p = P[i]; if (p.fl & 1) continue; c.strokeStyle = r.agents[i].side === 'T' ? 'rgba(240,168,48,.7)' : 'rgba(90,169,255,.7)'; c.lineWidth = 0.18; c.beginPath(); c.moveTo(p.x - 0.45, p.y - 0.45); c.lineTo(p.x + 0.45, p.y + 0.45); c.moveTo(p.x + 0.45, p.y - 0.45); c.lineTo(p.x - 0.45, p.y + 0.45); c.stroke(); }
    if (bs[0] === 1 || bs[0] === 2) {
      var blink = bs[0] === 2 && Math.floor(fa.t * (bs[3] < 10 ? 6 : 2)) % 2 === 0;
      c.fillStyle = blink ? '#ff3b30' : '#a01d17'; c.fillRect(bs[1] - 0.45, bs[2] - 0.3, 0.9, 0.6);
      if (bs[0] === 2) { c.strokeStyle = 'rgba(255,59,48,.5)'; c.lineWidth = 0.1; c.beginPath(); c.arc(bs[1], bs[2], 1 + (fa.t % 1), 0, 7); c.stroke(); }
    }
    // disparos
    var now = this.t;
    this.fx = this.fx.filter(function (f) { return now - f.t < f.ttl + 0.05 && now >= f.t - 0.05; });
    this.fx.forEach(function (f) {
      var life = CM.clamp((now - f.t) / f.ttl, 0, 1);
      if (f.k === 'shot') { var A = P[f.a], B = P[f.b]; c.strokeStyle = f.h ? 'rgba(255,240,150,.95)' : 'rgba(255,255,255,.35)'; c.lineWidth = 0.08; c.beginPath(); c.moveTo(A.x, A.y); var tx = B.x + (f.h ? 0 : (Math.sin(f.t * 97) * 0.8)), ty = B.y + (f.h ? 0 : Math.cos(f.t * 71) * 0.8); c.lineTo(tx, ty); c.stroke(); }
      else if (f.k === 'muzzle') { var A3 = P[f.a]; if (!(A3.fl & 1)) return; var mx = A3.x + Math.cos(A3.ang) * 0.95, my = A3.y + Math.sin(A3.ang) * 0.95; c.fillStyle = 'rgba(255,220,120,' + (1 - life) + ')'; c.beginPath(); c.moveTo(mx + Math.cos(A3.ang) * 0.7, my + Math.sin(A3.ang) * 0.7); c.lineTo(mx + Math.cos(A3.ang + 1.6) * 0.22, my + Math.sin(A3.ang + 1.6) * 0.22); c.lineTo(mx + Math.cos(A3.ang - 1.6) * 0.22, my + Math.sin(A3.ang - 1.6) * 0.22); c.fill(); }
      else if (f.k === 'blood') { var B3 = P[f.a]; c.fillStyle = 'rgba(200,20,20,' + (0.9 * (1 - life)) + ')'; for (var q2 = 0; q2 < (f.hs ? 7 : 4); q2++) { var an2 = f.seed + q2 * 2.1, rr2 = (0.4 + life * (f.hs ? 1.1 : 0.7)) * (0.6 + (q2 % 3) * 0.25); c.beginPath(); c.arc(B3.x + Math.cos(an2) * rr2, B3.y + Math.sin(an2) * rr2, f.hs ? 0.17 : 0.12, 0, 7); c.fill(); } }
      else if (f.k === 'throw') { var q = Math.min(1, life); var x = f.x0 + (f.x1 - f.x0) * q, y = f.y0 + (f.y1 - f.y0) * q; c.fillStyle = f.n === 'smoke' ? '#dfe3ea' : f.n === 'flash' ? '#fff' : f.n === 'molo' ? '#ff8a00' : '#7bd389'; c.beginPath(); c.arc(x, y, 0.28, 0, 7); c.fill(); }
      else if (f.k === 'flash') { c.fillStyle = 'rgba(255,255,255,' + (0.9 * (1 - life)) + ')'; c.beginPath(); c.arc(f.x, f.y, 1 + 6 * life, 0, 7); c.fill(); }
      else if (f.k === 'he') { c.fillStyle = 'rgba(255,120,30,' + (0.8 * (1 - life)) + ')'; c.beginPath(); c.arc(f.x, f.y, 0.8 + 3.5 * life, 0, 7); c.fill(); }
      else if (f.k === 'boom') { c.fillStyle = 'rgba(255,90,30,' + (0.7 * (1 - life)) + ')'; c.beginPath(); c.arc(bs[1], bs[2], 2 + 22 * life, 0, 7); c.fill(); }
    });
    // jugadores vivos
    var fs = Math.max(0.55, 0.95 / Math.sqrt(cam.z)) ;
    for (i = 0; i < n; i++) {
      p = P[i]; if (!(p.fl & 1)) continue;
      var A2 = r.agents[i], col = COL[A2.side], user = A2.ti === this.ut;
      // cono de visión
      c.fillStyle = A2.side === 'T' ? 'rgba(240,168,48,.13)' : 'rgba(90,169,255,.13)';
      c.beginPath(); c.moveTo(p.x, p.y); c.arc(p.x, p.y, 4.5, p.ang - Math.PI / 4, p.ang + Math.PI / 4); c.closePath(); c.fill();
      c.globalAlpha = (p.fl & 64) ? 0.7 : 1;
      c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, 0.62, 0, 7); c.fill(); c.globalAlpha = 1;
      if (p.fl & 64) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 0.08; c.setLineDash([0.2, 0.2]); c.beginPath(); c.arc(p.x, p.y, 0.85, 0, 7); c.stroke(); c.setLineDash([]); }
      c.lineWidth = 0.14; c.strokeStyle = user ? '#ffffff' : 'rgba(0,0,0,.6)'; c.stroke();
      c.strokeStyle = '#111'; c.lineWidth = 0.16; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + Math.cos(p.ang) * 0.9, p.y + Math.sin(p.ang) * 0.9); c.stroke();
      // vida
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(p.x - 0.7, p.y + 0.8, 1.4, 0.22);
      c.fillStyle = p.hp > 50 ? '#4cd964' : p.hp > 20 ? '#ffcc00' : '#ff3b30'; c.fillRect(p.x - 0.7, p.y + 0.8, 1.4 * p.hp / 100, 0.22);
      if (p.fl & 16) { c.fillStyle = '#ff3b30'; c.fillRect(p.x + 0.45, p.y - 0.95, 0.42, 0.3); }
      if (p.fl & 8) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(p.x, p.y, 0.9, 0, 7); c.fill(); }
      if (p.fl & 6) { c.strokeStyle = '#ff3b30'; c.lineWidth = 0.12; c.beginPath(); c.arc(p.x, p.y, 1.1, -Math.PI / 2, -Math.PI / 2 + (fa.t % 1) * 6.28); c.stroke(); }
      var call = this.calls[i];
      if (call && this.t - call.t < 1.8) {
        var txt = { trade: '¡Voy!', fallback: '¡Atrás!', peek: 'Asomo', retreat: 'Herido', save: 'Salvo' }[call.c] || '';
        c.font = '700 ' + (fs * 0.9) + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom';
        var tw2 = c.measureText(txt).width; c.fillStyle = 'rgba(255,255,255,.92)'; c.fillRect(p.x - tw2 / 2 - 0.2, p.y - 2.35 - fs * 0.9, tw2 + 0.4, fs * 0.9 + 0.12);
        c.fillStyle = '#111'; c.fillText(txt, p.x, p.y - 2.3);
      }
      if (this.labels) {
        c.font = '600 ' + fs + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom';
        c.fillStyle = 'rgba(0,0,0,.65)'; var tw = c.measureText(A2.nick).width; c.fillRect(p.x - tw / 2 - 0.15, p.y - 0.85 - fs, tw + 0.3, fs + 0.05);
        c.fillStyle = '#fff'; c.fillText(A2.nick, p.x, p.y - 0.8);
      }
    }
    // reloj
    var tl = bs[0] === 2 ? bs[3] : Math.max(0, CM.ENG.RT - fa.t), mm = Math.floor(tl / 60), ss = Math.floor(tl % 60);
    this.el.clock.innerHTML = (bs[0] === 2 ? '<b class="bomb">💣 ' : '<b>') + mm + ':' + (ss < 10 ? '0' : '') + ss + '</b>';
  };

  VP.drawPanels = function () {
    if (!this.rd) return;
    var r = this.rd, M = this.M, self = this, F = this.frameAt();
    [0, 1].forEach(function (ti) {
      var tm = M.teams[ti], side = r.tI === ti ? 'T' : 'CT';
      var rows = r.agents.filter(function (a) { return a.ti === ti; }).map(function (a) {
        var k = a.id * 6, hp = F.a.a[k + 3], alive = F.a.a[k + 4] & 1, w = F.a.a[k + 5], kd = self.kd[a.pid] || [0, 0];
        return '<div class="pr ' + (alive ? '' : 'dead') + '"><span class="nk">' + CM.esc(a.nick) + '</span><span class="hpb"><i class="' + side + '" style="width:' + hp + '%"></i></span>' +
          '<span class="wp">' + (CM.WEAPONS[w] ? CM.WEAPONS[w].n : '') + (a.arm0 === 2 ? ' 🛡' : a.arm0 ? ' ◇' : '') + '</span><span class="mn">' + CM.fmt(a.money0) + '$</span><span class="kd">' + kd[0] + '/' + kd[1] + '</span></div>';
      }).join('');
      self.el['t' + ti].innerHTML = '<div class="tlh ' + side + '"><i style="background:' + tm.color + '"></i>' + CM.esc(tm.name) + ' <small>' + side + '</small></div>' + rows;
    });
  };

  VP.finishNow = function () {
    if (this.closed) return; this.M.simulateRest(); this.finish();
  };
  VP.finish = function () {
    if (this.closed) return; this.closed = true; window.removeEventListener('resize', this.resize); if (this.cam._ro) this.cam._ro.disconnect();
    if (this.opts.onEnd) this.opts.onEnd(this.M);
  };
  VP.destroy = function () { this.closed = true; window.removeEventListener('resize', this.resize); if (this.cam._ro) this.cam._ro.disconnect(); };

  CM.toggleFullscreen = function (el) {
    var d = document;
    if (!d.fullscreenElement && !d.webkitFullscreenElement) {
      var req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) { var pr = req.call(el); if (pr && pr.then) pr.then(function () { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(function () { }); } catch (e) { } }).catch(function () { }); }
      else CM.toast('Gira el móvil para verlo en horizontal');
    } else { (d.exitFullscreen || d.webkitExitFullscreen).call(d); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
