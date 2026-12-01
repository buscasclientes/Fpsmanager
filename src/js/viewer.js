/* Render del mapa + visor de partidos en directo (canvas 2D) con zoom táctil.
   Gestos: 1 dedo arrastra, 2 dedos zoom, doble toque centra, rueda del ratón zoom. */
(function (G) {
  var CM = G.CM;
  var COL = { T: '#f0a830', CT: '#5aa9ff', dead: '#666' };
  CM.SIDE_COL = COL;

  // ---------- imagen del mapa (cacheada) ----------
  var imgCache = {};
  // ruido determinista (mismo mapa siempre igual)
  function hash(x, y, k) { var h = (x * 374761393 + y * 668265263 + (k || 0) * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
  function shade(hex, f) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; function c(v) { return Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)))); } return 'rgb(' + c(r) + ',' + c(g) + ',' + c(b) + ')'; }
  CM.mapImage = function (def, px) {
    var key = def.id + ':' + px; if (imgCache[key]) return imgCache[key];
    var m = CM.compileMap(def), W = def.w, H = def.h, c = document.createElement('canvas'); c.width = W * px; c.height = H * px;
    var g = c.getContext('2d'), th = def.theme, F = function (x, y) { return CM.isFloor(m, x, y); };
    var mat = {}; (def.materials || []).forEach(function (z) { for (var y = z.r[1]; y < z.r[1] + z.r[3]; y++) for (var x = z.r[0]; x < z.r[0] + z.r[2]; x++) mat[x + ',' + y] = z.m; });
    var blockSet = {}; (def.blocks || []).forEach(function (r) { for (var y = r[1]; y < r[1] + r[3]; y++) for (var x = r[0]; x < r[0] + r[2]; x++) blockSet[x + ',' + y] = r; });
    // fondo: roca exterior
    g.fillStyle = '#2a2116'; g.fillRect(0, 0, c.width, c.height);
    for (var i = 0; i < W * H / 3; i++) { var rx = hash(i, 7) * c.width, ry = hash(i, 11) * c.height; g.fillStyle = hash(i, 3) < 0.5 ? 'rgba(0,0,0,.18)' : 'rgba(255,220,160,.05)'; g.fillRect(rx, ry, px * (0.3 + hash(i, 5)), px * (0.3 + hash(i, 9))); }
    // ---- suelos por material
    var base = { sand: '#cfa868', sand2: '#d6b072', tile: '#b9a07a', stone: '#bfa47c', concrete: '#a8977c', indoor: '#8c7a5f' };
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (!F(x, y)) continue;
      var mt = mat[x + ',' + y] || 'sand', X = x * px, Y = y * px, n = hash(x, y);
      g.fillStyle = shade(base[mt], (n - 0.5) * 0.08); g.fillRect(X, Y, px, px);
      if (mt === 'sand' || mt === 'sand2') {
        for (var k = 0; k < 6; k++) { g.fillStyle = hash(x, y, k) < 0.5 ? 'rgba(120,85,40,.18)' : 'rgba(255,240,200,.22)'; g.fillRect(X + hash(x, y, k + 9) * px, Y + hash(x, y, k + 19) * px, px * 0.09, px * 0.09); }
        if (hash(x, y, 77) < 0.05) { g.strokeStyle = 'rgba(140,100,50,.25)'; g.lineWidth = px * 0.06; g.beginPath(); g.moveTo(X, Y + px * 0.6); g.quadraticCurveTo(X + px * 0.5, Y + px * 0.35, X + px, Y + px * 0.55); g.stroke(); }
      } else if (mt === 'tile') {
        g.strokeStyle = 'rgba(70,50,25,.35)'; g.lineWidth = px * 0.05; g.strokeRect(X + px * 0.03, Y + px * 0.03, px * 0.94, px * 0.94);
        if ((x + y) % 2) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(X, Y, px, px); }
      } else if (mt === 'stone') {
        g.strokeStyle = 'rgba(80,60,35,.32)'; g.lineWidth = px * 0.05; var off = (y % 2) * px * 0.5;
        g.beginPath(); g.moveTo(X, Y + px * 0.02); g.lineTo(X + px, Y + px * 0.02); g.moveTo(X + off, Y); g.lineTo(X + off, Y + px); g.stroke();
        if (hash(x, y, 5) < 0.25) { g.fillStyle = 'rgba(90,70,40,.12)'; g.fillRect(X + px * 0.2, Y + px * 0.2, px * 0.5, px * 0.4); }
      } else if (mt === 'concrete') {
        if (x % 3 === 0) { g.fillStyle = 'rgba(60,45,25,.22)'; g.fillRect(X, Y, px * 0.04, px); }
        if (y % 3 === 0) { g.fillStyle = 'rgba(60,45,25,.22)'; g.fillRect(X, Y, px, px * 0.04); }
        if (hash(x, y, 8) < 0.1) { g.strokeStyle = 'rgba(50,35,20,.3)'; g.lineWidth = px * 0.04; g.beginPath(); g.moveTo(X + px * 0.1, Y + px * 0.8); g.lineTo(X + px * 0.5, Y + px * 0.5); g.lineTo(X + px * 0.9, Y + px * 0.6); g.stroke(); }
      } else if (mt === 'indoor') {
        g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X, Y, px, px);
        if (x % 2 === 0) { g.fillStyle = 'rgba(40,28,14,.18)'; g.fillRect(X, Y, px * 0.05, px); }
      }
    }
    // ---- zonas: sitios y spawns
    function zone(r, fill) { g.fillStyle = fill; for (var yy = r[1]; yy < r[1] + r[3]; yy++) for (var xx = r[0]; xx < r[0] + r[2]; xx++) if (F(xx, yy)) g.fillRect(xx * px, yy * px, px, px); }
    zone(def.spawnT, 'rgba(240,150,40,.10)'); zone(def.spawnCT, 'rgba(70,140,255,.10)');
    ['A', 'B'].forEach(function (s) {
      var r = def.sites[s]; zone(r, 'rgba(200,60,30,.10)');
      var cx = (def.pts[s][0] + 0.5) * px, cy = (def.pts[s][1] + 0.5) * px;
      g.save(); g.translate(cx, cy); g.rotate(-0.12);
      g.font = '900 ' + px * 5.2 + 'px "Barlow Condensed",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(170,30,20,.38)'; g.fillText(s, 0, 0);
      g.strokeStyle = 'rgba(170,30,20,.22)'; g.lineWidth = px * 0.25; g.beginPath(); g.arc(0, 0, px * 3.4, 0, Math.PI * 2); g.stroke();
      g.restore();
    });
    // ---- sombras de los muros sobre el suelo (luz desde arriba-izquierda)
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (!F(x, y)) continue;
      X = x * px; Y = y * px;
      if (!F(x, y - 1)) { var gr = g.createLinearGradient(0, Y, 0, Y + px * 0.55); gr.addColorStop(0, 'rgba(40,25,10,.45)'); gr.addColorStop(1, 'rgba(40,25,10,0)'); g.fillStyle = gr; g.fillRect(X, Y, px, px * 0.55); }
      if (!F(x - 1, y)) { var gr2 = g.createLinearGradient(X, 0, X + px * 0.45, 0); gr2.addColorStop(0, 'rgba(40,25,10,.35)'); gr2.addColorStop(1, 'rgba(40,25,10,0)'); g.fillStyle = gr2; g.fillRect(X, Y, px * 0.45, px); }
    }
    // ---- muros con volumen (no cajas)
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (F(x, y) || blockSet[x + ',' + y]) continue;
      var near = F(x + 1, y) || F(x - 1, y) || F(x, y + 1) || F(x, y - 1) || F(x + 1, y + 1) || F(x - 1, y - 1) || F(x + 1, y - 1) || F(x - 1, y + 1);
      if (!near) continue;
      X = x * px; Y = y * px; var nn = hash(x, y, 3);
      g.fillStyle = shade('#8a6a43', (nn - 0.5) * 0.12); g.fillRect(X, Y, px, px);
      // bloques de adobe
      g.strokeStyle = 'rgba(60,40,20,.35)'; g.lineWidth = px * 0.05; g.strokeRect(X + px * 0.05, Y + px * 0.05 + ((x % 2) ? px * 0.45 : 0) * 0, px * 0.9, px * 0.42); g.strokeRect(X + px * 0.05, Y + px * 0.53, px * 0.9, px * 0.42);
      // borde iluminado hacia el suelo
      g.fillStyle = 'rgba(255,225,170,.35)';
      if (F(x, y + 1)) g.fillRect(X, Y + px * 0.86, px, px * 0.14);
      if (F(x + 1, y)) g.fillRect(X + px * 0.86, Y, px * 0.14, px);
      g.fillStyle = 'rgba(30,18,8,.35)';
      if (F(x, y - 1)) g.fillRect(X, Y, px, px * 0.1);
      if (F(x - 1, y)) g.fillRect(X, Y, px * 0.1, px);
    }
    // ---- cajas (bloques dentro de zonas abiertas)
    (def.blocks || []).forEach(function (r) {
      var X0 = r[0] * px, Y0 = r[1] * px, w = r[2] * px, h = r[3] * px;
      g.fillStyle = 'rgba(30,18,8,.45)'; g.fillRect(X0 + px * 0.35, Y0 + px * 0.35, w, h);   // sombra
      g.fillStyle = '#8b5a2b'; g.fillRect(X0, Y0, w, h);
      g.strokeStyle = '#5a3716'; g.lineWidth = px * 0.14; g.strokeRect(X0 + px * 0.07, Y0 + px * 0.07, w - px * 0.14, h - px * 0.14);
      g.strokeStyle = 'rgba(60,35,12,.8)'; g.lineWidth = px * 0.08;
      for (var t = 1; t < r[3] * 2; t++) { g.beginPath(); g.moveTo(X0 + px * 0.1, Y0 + t * px / 2); g.lineTo(X0 + w - px * 0.1, Y0 + t * px / 2); g.stroke(); }
      g.lineWidth = px * 0.12; g.beginPath(); g.moveTo(X0 + px * 0.15, Y0 + px * 0.15); g.lineTo(X0 + w - px * 0.15, Y0 + h - px * 0.15); g.stroke();
      g.fillStyle = 'rgba(255,220,160,.25)'; g.fillRect(X0, Y0, w, px * 0.1);
    });
    // ---- escaleras
    (def.stairs || []).forEach(function (st) {
      var r = st.r, X0 = r[0] * px, Y0 = r[1] * px, w = r[2] * px, h = r[3] * px, steps = (st.dir === 'v' ? r[3] : r[2]) * 2;
      g.fillStyle = 'rgba(120,95,60,.55)'; g.fillRect(X0, Y0, w, h);
      for (var q = 0; q < steps; q++) {
        var f = q / steps;
        g.fillStyle = 'rgba(255,230,180,' + (0.12 + 0.18 * (q % 2)) + ')';
        if (st.dir === 'v') g.fillRect(X0, Y0 + f * h, w, h / steps * 0.55); else g.fillRect(X0 + f * w, Y0, w / steps * 0.55, h);
        g.fillStyle = 'rgba(40,25,10,.35)';
        if (st.dir === 'v') g.fillRect(X0, Y0 + f * h + h / steps * 0.85, w, px * 0.06); else g.fillRect(X0 + f * w + w / steps * 0.85, Y0, px * 0.06, h);
      }
      g.strokeStyle = 'rgba(60,40,20,.5)'; g.lineWidth = px * 0.1; g.strokeRect(X0, Y0, w, h);
    });
    // ---- puertas (marcos y hojas de madera entreabiertas)
    (def.doors || []).forEach(function (d) {
      var X0 = d.x * px, Y0 = d.y * px, L = d.len * px, hzt = d.o === 'h';
      g.fillStyle = '#4a3220';
      if (hzt) { g.fillRect(X0 - px * 0.25, Y0 + px * 0.35, px * 0.3, px * 0.3); g.fillRect(X0 + L - px * 0.05, Y0 + px * 0.35, px * 0.3, px * 0.3); }
      else { g.fillRect(X0 + px * 0.35, Y0 - px * 0.25, px * 0.3, px * 0.3); g.fillRect(X0 + px * 0.35, Y0 + L - px * 0.05, px * 0.3, px * 0.3); }
      if (d.arch) return;
      g.strokeStyle = '#6b4526'; g.lineWidth = px * 0.22; g.lineCap = 'round';
      g.beginPath();
      if (hzt) { g.moveTo(X0, Y0 + px * 0.5); g.lineTo(X0 + L * 0.32, Y0 + px * 0.5 - L * 0.22); g.moveTo(X0 + L, Y0 + px * 0.5); g.lineTo(X0 + L * 0.68, Y0 + px * 0.5 + L * 0.22); }
      else { g.moveTo(X0 + px * 0.5, Y0); g.lineTo(X0 + px * 0.5 + L * 0.22, Y0 + L * 0.32); g.moveTo(X0 + px * 0.5, Y0 + L); g.lineTo(X0 + px * 0.5 - L * 0.22, Y0 + L * 0.68); }
      g.stroke(); g.lineCap = 'butt';
    });
    // ---- detalles: barriles, palés, plantas
    (def.decor || []).forEach(function (d) {
      if (!F(d[1] | 0, d[2] | 0)) return; // solo sobre suelo
      var X0 = d[1] * px, Y0 = d[2] * px;
      if (d[0] === 'barrel') {
        g.fillStyle = 'rgba(30,18,8,.4)'; g.beginPath(); g.arc(X0 + px * 0.12, Y0 + px * 0.12, px * 0.34, 0, 7); g.fill();
        g.fillStyle = '#5f7a4a'; g.beginPath(); g.arc(X0, Y0, px * 0.32, 0, 7); g.fill();
        g.strokeStyle = '#3e5230'; g.lineWidth = px * 0.06; g.beginPath(); g.arc(X0, Y0, px * 0.2, 0, 7); g.stroke();
      } else if (d[0] === 'pallet') {
        g.fillStyle = '#a07a4a'; g.fillRect(X0 - px * 0.5, Y0 - px * 0.35, px, px * 0.7);
        g.fillStyle = 'rgba(70,45,20,.6)'; for (var q2 = 0; q2 < 3; q2++) g.fillRect(X0 - px * 0.5, Y0 - px * 0.3 + q2 * px * 0.25, px, px * 0.06);
      } else if (d[0] === 'plant') {
        g.fillStyle = 'rgba(30,18,8,.35)'; g.beginPath(); g.arc(X0 + px * 0.2, Y0 + px * 0.2, px * 0.5, 0, 7); g.fill();
        for (var q3 = 0; q3 < 7; q3++) { var an = q3 / 7 * Math.PI * 2; g.strokeStyle = q3 % 2 ? '#5e7d3a' : '#7a9a48'; g.lineWidth = px * 0.14; g.beginPath(); g.moveTo(X0, Y0); g.lineTo(X0 + Math.cos(an) * px * 0.55, Y0 + Math.sin(an) * px * 0.55); g.stroke(); }
      }
    });
    // ---- nombres de zonas
    g.textAlign = 'center'; g.textBaseline = 'middle';
    (def.labels || []).forEach(function (l) {
      if (l[3]) return; // las letras de sitio ya están pintadas en el suelo
      g.font = '600 ' + Math.max(9, px * 0.95) + 'px "Barlow",system-ui,sans-serif';
      var tw = g.measureText(l[0]).width, X1 = (l[1] + 0.5) * px, Y1 = (l[2] + 0.5) * px;
      g.fillStyle = 'rgba(20,14,8,.42)'; g.fillRect(X1 - tw / 2 - px * 0.25, Y1 - px * 0.6, tw + px * 0.5, px * 1.2);
      g.fillStyle = 'rgba(255,242,220,.92)'; g.fillText(l[0], X1, Y1 + px * 0.04);
    });
    imgCache[key] = c; return c;
  };
  // si la fuente carga después, regenerar los mapas cacheados con ella
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) document.fonts.ready.then(function () { imgCache = {}; });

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
    var grab = null; // arrastre de un objeto (p. ej. un punto del editor) en lugar de mover la cámara
    canvas.addEventListener('pointerdown', function (e) {
      try { canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); } catch (err) { /* no capturable: seguimos igual */ }
      var p0 = pos(e);
      if (!Object.keys(pts).length && cam.onGrab && cam.onGrab(p0.x, p0.y)) { grab = e.pointerId; moved = false; return; }
      pts[e.pointerId] = p0; moved = false; last = snapshot();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (grab === e.pointerId) { var pg = pos(e); moved = true; cam.onDrag && cam.onDrag(pg.x, pg.y); return; }
      if (!pts[e.pointerId]) return; pts[e.pointerId] = pos(e);
      var ids = Object.keys(pts), now = snapshot();
      if (ids.length === 1 && last && last.n === 1) { cam.ox += now.cx - last.cx; cam.oy += now.cy - last.cy; if (Math.abs(now.cx - last.cx) + Math.abs(now.cy - last.cy) > 1) moved = true; }
      else if (ids.length >= 2 && last && last.n >= 2) { cam.zoomAt(now.cx, now.cy, now.d / last.d); cam.ox += now.cx - last.cx; cam.oy += now.cy - last.cy; moved = true; }
      last = now; cam.clamp(); cam.onChange && cam.onChange();
    });
    function up(e) {
      if (grab === e.pointerId) { grab = null; var pd = pos(e); cam.onDrop && cam.onDrop(pd.x, pd.y, moved); return; }
      var was = pts[e.pointerId]; delete pts[e.pointerId]; last = snapshot();
      if (was && !moved && Object.keys(pts).length === 0) {
        var now = Date.now(); if (now - lastTap < 300 && !cam.noDoubleTap) { cam.reset(); cam.onChange && cam.onChange(); lastTap = 0; } else { lastTap = now; cam.onTap && cam.onTap(was.x, was.y); }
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
      '<div class="vw-zoom"><button aria-label="Acercar" data-z="in">' + CM.ic('plus') + '</button><button aria-label="Alejar" data-z="out">' + CM.ic('minus') + '</button><button aria-label="Ver todo el mapa" data-z="reset">' + CM.ic('fit') + '</button><button aria-label="Nombres" data-z="lbl">' + CM.ic('text') + '</button><button aria-label="Sonido" data-z="snd">' + CM.ic(CM.SFX && CM.SFX.isOn() ? 'sound' : 'mute') + '</button><button aria-label="Pantalla completa" data-z="fs">' + CM.ic('full') + '</button></div></div>' +
      '<div class="vw-side"><div class="vw-plan"></div><div class="vw-teams"><div class="vw-tl t0"></div><div class="vw-tl t1"></div></div>' +
      '<div class="vw-ctrl"><button aria-label="Pausa" data-c="pause">' + CM.ic('pause') + '</button><button data-c="speed">2x</button><button data-c="skip" aria-label="Saltar ronda">' + CM.ic('next') + '<span class="tx">Ronda</span></button>' +
      (this.ut >= 0 ? '<button data-c="coach" aria-label="Instrucciones del coach">' + CM.ic('mega') + '<span class="tx">Coach</span></button>' : '') +
      (this.ut >= 0 ? '<button data-c="timeout" aria-label="Tiempo muerto">' + CM.ic('clock') + '<span class="tx">Timeout</span></button>' : '') + '<button data-c="end" aria-label="Ir al final">' + CM.ic('end') + '<span class="tx">Final</span></button></div></div></div></div>';
    this.cv = h.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
    this.el = { s0: h.querySelector('.s0'), s1: h.querySelector('.s1'), rnd: h.querySelector('.vw-rnd'), clock: h.querySelector('.vw-clock'), feed: h.querySelector('.vw-feed'), banner: h.querySelector('.vw-banner'), t0: h.querySelector('.t0'), t1: h.querySelector('.t1'), plan: h.querySelector('.vw-plan') };
    h.querySelector('.vw-zoom').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var z = b.dataset.z, c = self.cam, w = self.cv.clientWidth / 2, hh = self.cv.clientHeight / 2;
      if (z === 'in') c.zoomAt(w, hh, 1.4); else if (z === 'out') c.zoomAt(w, hh, 1 / 1.4); else if (z === 'reset') c.reset(); else if (z === 'lbl') self.labels = !self.labels;
      else if (z === 'fs') CM.toggleFullscreen(self.host);
      else if (z === 'snd' && CM.SFX) { b.innerHTML = CM.ic(CM.SFX.toggle() ? 'sound' : 'mute'); }
      c.clamp(); self.dirty = true;
    });
    h.querySelector('.vw-ctrl').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var c = b.dataset.c;
      if (c === 'pause') { self.paused = !self.paused; b.innerHTML = CM.ic(self.paused ? 'play' : 'pause'); }
      else if (c === 'speed') { self.speed = self.speed >= 8 ? 1 : self.speed * 2; b.textContent = self.speed + 'x'; }
      else if (c === 'skip') { if (self.rd) { self.t = self.rd.frames[self.rd.frames.length - 1].t; } }
      else if (c === 'timeout') { if (self.M.timeouts[self.ut] > 0) { self.pendingTimeout = true; b.innerHTML = CM.ic('clock') + '<span class="tx">Tras ronda</span>'; } else CM.toast('No quedan tiempos muertos'); }
      else if (c === 'end') { self.finishNow(); }
      else if (c === 'coach') { var wasP = self.paused; self.paused = true; CM.UI.coachModal(self.M, self.ut, self.rd ? self.M.sideOf(self.ut, self.M.round + 1) : 'T', function () { self.paused = wasP; self.updateCoachBtn(); }); }
    });
  };

  VP.nextRound = function () {
    var M = this.M;
    if (M.over) return this.finish();
    var self = this, TT = this.opts.test;
    if (TT) { if (TT.n >= TT.max) return this.finish(); TT.n++; M.round = TT.round; M.resetMoney(10000); }
    M.teams.forEach(function (tm) { tm.players.forEach(function (p) { var s = M.stats[p.id]; self.kd[p.id] = [s.k, s.d]; }); });
    this.score = M.score.slice();
    this.rd = M.playRound(true); this.t = 0; this.fi = -1; this.fx = []; this.smokes = []; this.fires = []; this.drops = []; this.calls = {}; this.lastBeep = -9; this.phase = 'play'; this.hp = {};
    this.el.banner.className = 'vw-banner';
    var r = this.rd, tT = M.teams[r.tI], tC = M.teams[r.cI];
    this.el.rnd.textContent = TT ? 'Prueba ' + TT.n + ' de ' + TT.max : 'Ronda ' + r.r;
    var ct = function (c, call, side) { var t = c !== 'normal' ? CM.COACH[c].n : ''; if (call) t += (t ? ' + ' : '') + (side === 'T' ? 'a ' : 'refuerzo ') + call; return t ? ' · <b class="ccall">' + CM.ic('mega') + CM.esc(t) + '</b>' : ''; };
    this.el.plan.innerHTML = '<span class="pill T">' + CM.esc(tT.tag) + ' T · ' + CM.esc(r.planT) + ' · ' + buyTxt(r.buyT) + ct(r.coachT, r.callT, 'T') + '</span><span class="pill CT">' + CM.esc(tC.tag) + ' CT · ' + CM.esc(r.planC) + ' · ' + buyTxt(r.buyC) + ct(r.coachC, r.callC, 'CT') + '</span>';
    this.feed = []; this.el.feed.innerHTML = '';
    if (this.ut >= 0) {
      var mineC = r.tI === this.ut ? r.coachT : r.coachC, side = r.tI === this.ut ? 'T' : 'CT', call = r.tI === this.ut ? r.callT : r.callC;
      if (this._lastCoach == null) this._lastCoach = 'normal';
      if (mineC !== this._lastCoach || call) this.addFeed('<b class="' + side + '">Coach</b> <i>' + (call ? (side === 'T' ? '¡Vamos a ' + call + '!' : '¡Reforzad ' + call + '!') : '') + (mineC !== this._lastCoach ? (call ? ' · ' : '') + CM.esc(CM.COACH[mineC].n) : '') + '</i>');
      this._lastCoach = mineC; this.updateCoachBtn();
    }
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
  VP.updateCoachBtn = function () {
    var b = this.host.querySelector('[data-c=coach]'); if (!b) return;
    var c = CM.coachOf(this.M, this.ut), pend = this.M.coachSite[this.ut];
    b.classList.toggle('act', c !== 'normal' || !!pend);
  };
  VP.resetTimeoutBtn = function () { var b = this.host.querySelector('[data-c=timeout]'); if (b) b.innerHTML = CM.ic('clock') + '<span class="tx">Timeout</span> <b class="tn">' + this.M.timeouts[this.ut] + '</b>'; };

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
    this.feed.unshift({ h: html, at: performance.now() }); if (this.feed.length > 4) this.feed.length = 4;
    this.el.feed.innerHTML = this.feed.map(function (f, k) { return '<div class="a' + k + '">' + f.h + '</div>'; }).join('');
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
    var img = CM.mapImage(def, 24); c.imageSmoothingEnabled = true; c.drawImage(img, 0, 0, def.w, def.h);
    if (this.opts.test && this.opts.test.paths) { // ruta planificada de tu táctica, en tenue
      var TP = this.opts.test.paths, TC = ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#c77dff'];
      c.globalAlpha = 0.45; c.lineWidth = 0.22; c.setLineDash([0.6, 0.45]); c.lineJoin = 'round';
      TP.forEach(function (pp, k) { c.strokeStyle = TC[k]; c.beginPath(); pp.forEach(function (q, j) { if (j) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.stroke(); });
      c.setLineDash([]); c.globalAlpha = 1;
    }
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
    // tamaño mínimo en pantalla: con el mapa entero en un móvil vertical los jugadores no bajan de ~5.5 px de radio
    var u = Math.max(1, 5.5 / (0.62 * s)), fs = Math.max(0.55, 0.95 / Math.sqrt(cam.z), 10 / s);
    for (i = 0; i < n; i++) {
      p = P[i]; if (!(p.fl & 1)) continue;
      var A2 = r.agents[i], col = COL[A2.side], user = A2.ti === this.ut;
      // cono de visión
      c.fillStyle = A2.side === 'T' ? 'rgba(240,168,48,.13)' : 'rgba(90,169,255,.13)';
      c.beginPath(); c.moveTo(p.x, p.y); c.arc(p.x, p.y, 4.5 * Math.min(u, 1.3), p.ang - Math.PI / 4, p.ang + Math.PI / 4); c.closePath(); c.fill();
      c.globalAlpha = (p.fl & 64) ? 0.7 : 1;
      c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, 0.62 * u, 0, 7); c.fill(); c.globalAlpha = 1;
      if (p.fl & 64) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 0.08; c.setLineDash([0.2, 0.2]); c.beginPath(); c.arc(p.x, p.y, 0.85 * u, 0, 7); c.stroke(); c.setLineDash([]); }
      c.lineWidth = 0.14 * u; c.strokeStyle = user ? '#ffffff' : 'rgba(0,0,0,.6)'; c.stroke();
      c.strokeStyle = '#111'; c.lineWidth = 0.16 * u; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + Math.cos(p.ang) * 0.9 * u, p.y + Math.sin(p.ang) * 0.9 * u); c.stroke();
      // vida
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(p.x - 0.7 * u, p.y + 0.8 * u, 1.4 * u, 0.22 * u);
      c.fillStyle = p.hp > 50 ? '#4cd964' : p.hp > 20 ? '#ffcc00' : '#ff3b30'; c.fillRect(p.x - 0.7 * u, p.y + 0.8 * u, 1.4 * u * p.hp / 100, 0.22 * u);
      if (p.fl & 16) { c.fillStyle = '#ff3b30'; c.fillRect(p.x + 0.45 * u, p.y - 0.95 * u, 0.42 * u, 0.3 * u); }
      if (p.fl & 8) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(p.x, p.y, 0.9 * u, 0, 7); c.fill(); }
      if (p.fl & 6) { c.strokeStyle = '#ff3b30'; c.lineWidth = 0.12 * u; c.beginPath(); c.arc(p.x, p.y, 1.1 * u, -Math.PI / 2, -Math.PI / 2 + (fa.t % 1) * 6.28); c.stroke(); }
      var call = this.calls[i];
      if (call && this.t - call.t < 1.8) {
        var txt = { trade: '¡Voy!', fallback: '¡Atrás!', peek: 'Asomo', retreat: 'Herido', save: 'Salvo' }[call.c] || '';
        c.font = '700 ' + (fs * 0.9) + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom';
        var tw2 = c.measureText(txt).width; c.fillStyle = 'rgba(255,255,255,.92)'; c.fillRect(p.x - tw2 / 2 - 0.2, p.y - 1.5 * u - 0.85 - fs * 0.9, tw2 + 0.4, fs * 0.9 + 0.12);
        c.fillStyle = '#111'; c.fillText(txt, p.x, p.y - 1.5 * u - 0.8);
      }
      if (this.labels) {
        c.font = '600 ' + fs + 'px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom';
        c.fillStyle = 'rgba(0,0,0,.65)'; var tw = c.measureText(A2.nick).width; c.fillRect(p.x - tw / 2 - 0.15, p.y - 0.85 * u - fs, tw + 0.3, fs + 0.05);
        c.fillStyle = '#fff'; c.fillText(A2.nick, p.x, p.y - 0.8 * u);
      }
    }
    // reloj
    var tl = bs[0] === 2 ? bs[3] : Math.max(0, CM.ENG.RT - fa.t), mm = Math.floor(tl / 60), ss = Math.floor(tl % 60);
    this.el.clock.innerHTML = (bs[0] === 2 ? '<b class="bomb">' + CM.ic('bomb', 'sm') : '<b>') + mm + ':' + (ss < 10 ? '0' : '') + ss + '</b>';
  };

  VP.drawPanels = function () {
    if (!this.rd) return;
    var r = this.rd, M = this.M, self = this, F = this.frameAt();
    [0, 1].forEach(function (ti) {
      var tm = M.teams[ti], side = r.tI === ti ? 'T' : 'CT';
      var rows = r.agents.filter(function (a) { return a.ti === ti; }).map(function (a) {
        var k = a.id * 6, hp = F.a.a[k + 3], alive = F.a.a[k + 4] & 1, w = F.a.a[k + 5], kd = self.kd[a.pid] || [0, 0];
        return '<div class="pr ' + (alive ? '' : 'dead') + '"><span class="nk">' + CM.esc(a.nick) + '</span><span class="hpb"><i class="' + side + '" style="width:' + hp + '%"></i></span>' +
          '<span class="wp">' + (CM.WEAPONS[w] ? CM.WEAPONS[w].n : '') + (a.arm0 === 2 ? ' · casco' : a.arm0 ? ' · chaleco' : '') + '</span><span class="mn">' + CM.fmt(a.money0) + '$</span><span class="kd">' + kd[0] + '/' + kd[1] + '</span></div>';
      }).join('');
      self.el['t' + ti].innerHTML = '<div class="tlh ' + side + '"><i style="background:' + tm.color + '"></i>' + CM.esc(tm.name) + ' <small>' + side + '</small></div>' + rows;
    });
  };

  VP.finishNow = function () {
    if (this.closed) return; if (!this.opts.test) this.M.simulateRest(); this.finish();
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
