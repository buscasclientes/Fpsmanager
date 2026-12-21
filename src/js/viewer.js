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
  // Estilo "vista aérea": tejados oscuros, suelo de arena con sombras proyectadas, palmeras, sitios en rojo y bases en verde.
  CM.mapImage = function (def, px, noLbl) {
    var key = def.id + ':' + px + (noLbl ? ':n' : ''); if (imgCache[key]) return imgCache[key];
    var m = CM.compileMap(def), W = def.w, H = def.h, c = document.createElement('canvas'); c.width = W * px; c.height = H * px;
    var g = c.getContext('2d'), F = function (x, y) { return CM.isFloor(m, x, y); }, X, Y, x, y, k;
    var mat = {}; (def.materials || []).forEach(function (z) { for (var yy = z.r[1]; yy < z.r[1] + z.r[3]; yy++) for (var xx = z.r[0]; xx < z.r[0] + z.r[2]; xx++) mat[xx + ',' + yy] = z.m; });
    var blockSet = {}; (def.blocks || []).forEach(function (r) { if (r[4] === 'wall') return; for (var yy = r[1]; yy < r[1] + r[3]; yy++) for (var xx = r[0]; xx < r[0] + r[2]; xx++) blockSet[xx + ',' + yy] = r; });
    var lowSet = {}; (def.low || []).forEach(function (o) { var r = o.r; for (var yy = r[1]; yy < r[1] + r[3]; yy++) for (var xx = r[0]; xx < r[0] + r[2]; xx++) lowSet[xx + ',' + yy] = o; });
    var roof = function (x, y) { return !F(x, y) && !blockSet[x + ',' + y] && !lowSet[x + ',' + y]; };
    // distancia al suelo más cercano (para saber qué es borde de edificio y qué es interior del tejado)
    var dist = []; for (y = 0; y < H; y++) for (x = 0; x < W; x++) dist[y * W + x] = F(x, y) ? 0 : 99;
    for (var pass = 0; pass < 6; pass++) for (y = 0; y < H; y++) for (x = 0; x < W; x++) { var d0 = dist[y * W + x]; if (!d0) continue; for (k = 0; k < 4; k++) { var nx = x + [1, -1, 0, 0][k], ny = y + [0, 0, 1, -1][k]; if (nx >= 0 && ny >= 0 && nx < W && ny < H && dist[ny * W + nx] + 1 < d0) d0 = dist[ny * W + nx] + 1; } dist[y * W + x] = d0; }

    // altura de cada celda (capa 'alt' del mapa): lo alto se pinta más claro y lo bajo más oscuro, como en un radar de alturas
    var HZ = function (x, y) { return m.hz && x >= 0 && y >= 0 && x < W && y < H ? m.hz[y * W + x] : 4.5; };
    // ---- 1. suelo de arena / losas
    // cada mapa puede traer su estilo (def.look): tonos del suelo, fondo, tejados y árboles ('palm', 'cypress' o 'none')
    var LK = def.look || {};
    var base = LK.floor || { sand: '#c9b08a', sand2: '#cdb48d', tile: '#c2ad8f', stone: '#bfae94', concrete: '#b2a690', indoor: '#a29680' };
    g.fillStyle = LK.bg || '#c4ab85'; g.fillRect(0, 0, c.width, c.height);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (!F(x, y)) continue;
      var mt = mat[x + ',' + y] || 'sand', n = hash(x, y); X = x * px; Y = y * px;
      g.fillStyle = shade(base[mt], (n - 0.5) * 0.07 + (hash(x >> 2, y >> 2, 4) - 0.5) * 0.06 + (HZ(x, y) - 4.5) * 0.06); g.fillRect(X, Y, px + 0.5, px + 0.5);
      for (k = 0; k < 8; k++) { g.fillStyle = hash(x, y, k) < 0.55 ? 'rgba(110,85,55,.14)' : 'rgba(255,248,230,.22)'; var sz = px * (0.05 + hash(x, y, k + 40) * 0.08); g.fillRect(X + hash(x, y, k + 9) * px, Y + hash(x, y, k + 19) * px, sz, sz); }
      if (mt === 'tile' || mt === 'stone') { g.strokeStyle = 'rgba(90,75,55,.22)'; g.lineWidth = px * 0.04; var off = (y % 2) * px * 0.5; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + px, Y); g.moveTo(X + off, Y); g.lineTo(X + off, Y + px); g.stroke(); }
      else if (mt === 'concrete' && hash(x, y, 8) < 0.12) { g.strokeStyle = 'rgba(70,60,45,.25)'; g.lineWidth = px * 0.035; g.beginPath(); g.moveTo(X + px * 0.1, Y + px * 0.8); g.lineTo(X + px * 0.5, Y + px * 0.5); g.lineTo(X + px * 0.9, Y + px * 0.6); g.stroke(); }
      else if (hash(x, y, 77) < 0.04) { g.fillStyle = 'rgba(120,95,60,.18)'; g.beginPath(); g.ellipse(X + px / 2, Y + px / 2, px * 0.9, px * 0.5, hash(x, y, 2) * 3, 0, 7); g.fill(); }
    }
    // ---- 2. sombras proyectadas de los edificios (sol arriba-izquierda): máscara desplazada y difuminada a mano
    var sh = document.createElement('canvas'); sh.width = c.width; sh.height = c.height; var sg = sh.getContext('2d');
    sg.fillStyle = '#000'; for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (roof(x, y) || blockSet[x + ',' + y]) sg.fillRect(x * px, y * px, px + 0.5, px + 0.5);
    g.save(); g.globalAlpha = 0.085;
    for (var sx = 0; sx < 6; sx++) for (var sy = 0; sy < 3; sy++) g.drawImage(sh, px * (0.25 + sx * 0.22), px * (0.35 + sx * 0.28 + sy * 0.15));
    g.restore();
    // ---- 2b. desniveles: donde el suelo baja 2 niveles o más, borde claro arriba y sombra sobre la parte baja
    if (m.hz) {
      var walk = function (x, y) { return x >= 0 && y >= 0 && x < W && y < H && m.g[y * W + x] !== 0; };
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        if (!walk(x, y)) continue;
        var h0 = HZ(x, y);
        for (k = 0; k < 4; k++) {
          var ox = [1, -1, 0, 0][k], oy = [0, 0, 1, -1][k], nx2 = x + ox, ny2 = y + oy;
          if (!walk(nx2, ny2)) continue;
          var dh = h0 - HZ(nx2, ny2); if (dh < 1) continue;
          X = x * px; Y = y * px; var NX = nx2 * px, NY = ny2 * px, big = dh >= 2;
          // sombra que cae sobre la celda baja, más larga cuanto mayor el salto
          var sl = px * Math.min(0.85, 0.18 + dh * 0.14);
          g.fillStyle = 'rgba(30,20,8,' + (big ? 0.34 : 0.12) + ')';
          if (ox === 1) g.fillRect(NX, NY, sl, px); else if (ox === -1) g.fillRect(NX + px - sl, NY, sl, px);
          else if (oy === 1) g.fillRect(NX, NY, px, sl); else g.fillRect(NX, NY + px - sl, px, sl);
          if (!big) continue;
          // canto del nivel alto
          var lw = px * 0.14; g.fillStyle = 'rgba(255,246,222,.55)';
          if (ox === 1) g.fillRect(X + px - lw, Y, lw, px); else if (ox === -1) g.fillRect(X, Y, lw, px);
          else if (oy === 1) g.fillRect(X, Y + px - lw, px, lw); else g.fillRect(X, Y, px, lw);
          g.fillStyle = 'rgba(70,52,30,.55)';
          if (ox === 1) g.fillRect(NX, NY, px * 0.06, px); else if (ox === -1) g.fillRect(NX + px * 0.94, NY, px * 0.06, px);
          else if (oy === 1) g.fillRect(NX, NY, px, px * 0.06); else g.fillRect(NX, NY + px * 0.94, px, px * 0.06);
        }
      }
    }
    // ---- 3. sitios (cuadro rojo) y bases (rectángulo verde) sobre el suelo
    function zoneRect(r, fill, line) { var X0 = r[0] * px, Y0 = r[1] * px, w = r[2] * px, h = r[3] * px; g.fillStyle = fill; g.fillRect(X0, Y0, w, h); g.strokeStyle = line; g.lineWidth = px * 0.22; g.strokeRect(X0 + px * 0.11, Y0 + px * 0.11, w - px * 0.22, h - px * 0.22); }
    (def.mode === 'aim' ? [] : ['A', 'B']).forEach(function (s) {
      var p0 = def.pts[s], r = [p0[0] - 3, p0[1] - 3, 7, 7];
      zoneRect(r, 'rgba(196,58,44,.62)', 'rgba(120,24,16,.8)');
      g.font = '900 ' + px * 4.4 + 'px "Barlow Condensed",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = px * 0.5; g.strokeStyle = 'rgba(40,20,0,.65)'; g.strokeText(s, (p0[0] + 0.5) * px, (p0[1] + 0.6) * px);
      g.fillStyle = '#ffd23a'; g.fillText(s, (p0[0] + 0.5) * px, (p0[1] + 0.6) * px);
    });
    zoneRect(def.spawnT, 'rgba(110,190,70,.42)', 'rgba(150,230,110,.85)'); zoneRect(def.spawnCT, 'rgba(110,190,70,.42)', 'rgba(150,230,110,.85)');
    // ---- 4. tejados: bloques por edificio con tono propio, chapas, aparatos y pretil iluminado
    var roofTone = LK.roof || ['#3a3936', '#34332f', '#403d37', '#2f302e', '#3c3832'];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (!roof(x, y)) continue;
      X = x * px; Y = y * px; var bk = hash(x >> 3, y >> 3, 12), d = dist[y * W + x];
      g.fillStyle = shade(roofTone[Math.floor(bk * roofTone.length)], (hash(x, y, 3) - 0.5) * 0.06); g.fillRect(X, Y, px + 0.5, px + 0.5);
      if (bk < 0.45) { g.fillStyle = 'rgba(0,0,0,.16)'; if ((bk < 0.22 ? x : y) % 1 === 0) { if (bk < 0.22) g.fillRect(X + px * 0.47, Y, px * 0.06, px); else g.fillRect(X, Y + px * 0.47, px, px * 0.06); } }
      else if (bk > 0.8) { g.strokeStyle = 'rgba(255,255,255,.04)'; g.lineWidth = px * 0.04; g.strokeRect(X + px * 0.04, Y + px * 0.04, px * 0.92, px * 0.92); }
      if (LK.roofPat === 'tiles' && d >= 2) { // tejas árabes: filas de canales con luz y sombra, la dirección cambia por edificio
        var vert = bk > 0.5; g.fillStyle = 'rgba(0,0,0,.18)';
        for (var tq = 0; tq < 3; tq++) { if (vert) g.fillRect(X + tq * px / 3, Y, px * 0.07, px); else g.fillRect(X, Y + tq * px / 3, px, px * 0.07); }
        g.fillStyle = 'rgba(255,220,180,.10)'; for (tq = 0; tq < 3; tq++) { if (vert) g.fillRect(X + tq * px / 3 + px * 0.12, Y, px * 0.06, px); else g.fillRect(X, Y + tq * px / 3 + px * 0.12, px, px * 0.06); }
        if (hash(x, y, 63) < 0.05) { g.fillStyle = 'rgba(60,30,20,.35)'; g.fillRect(X, Y, px, px); } // teja vieja
      } else if (LK.roofPat === 'metal' && d >= 2) { // chapa ondulada de nave industrial
        var vm = bk > 0.5; for (var mq = 0; mq < 4; mq++) { g.fillStyle = mq % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.14)'; if (vm) g.fillRect(X + mq * px / 4, Y, px / 8, px); else g.fillRect(X, Y + mq * px / 4, px, px / 8); }
        if (hash(x >> 2, y >> 2, 64) < 0.08 && (x + y) % 5 === 0) { g.fillStyle = 'rgba(150,170,180,.18)'; g.fillRect(X, Y, px, px); } // claraboya
      }
      if (d >= 3 && hash(x, y, 61) < 0.018) { // aparato de aire / depósito
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X + px * 0.3, Y + px * 0.3, px * 1.1, px * 0.8);
        g.fillStyle = '#8d8a82'; g.fillRect(X + px * 0.1, Y + px * 0.1, px * 1.1, px * 0.8); g.fillStyle = '#6d6a63'; g.beginPath(); g.arc(X + px * 0.65, Y + px * 0.5, px * 0.28, 0, 7); g.fill();
      } else if (d >= 3 && hash(x, y, 62) < 0.01) { g.fillStyle = '#5b5750'; g.beginPath(); g.arc(X + px * 0.5, Y + px * 0.5, px * 0.45, 0, 7); g.fill(); g.fillStyle = '#4a4741'; g.beginPath(); g.arc(X + px * 0.5, Y + px * 0.5, px * 0.3, 0, 7); g.fill(); }
      // pretil: borde claro del tejado que da al suelo, línea oscura por dentro
      if (d === 1) {
        g.fillStyle = 'rgba(215,200,170,.55)';
        if (F(x, y + 1)) g.fillRect(X, Y + px * 0.8, px, px * 0.2);
        if (F(x + 1, y)) g.fillRect(X + px * 0.8, Y, px * 0.2, px);
        g.fillStyle = 'rgba(170,155,128,.5)';
        if (F(x, y - 1)) g.fillRect(X, Y, px, px * 0.16);
        if (F(x - 1, y)) g.fillRect(X, Y, px * 0.16, px);
        g.fillStyle = 'rgba(0,0,0,.22)';
        if (F(x, y + 1)) g.fillRect(X, Y + px * 0.72, px, px * 0.08);
        if (F(x + 1, y)) g.fillRect(X + px * 0.72, Y, px * 0.08, px);
      }
    }
    // ---- 5. cajas de madera
    (def.blocks || []).forEach(function (r) {
      if (r[4] === 'wall' || r[4] === 'car') return; // tramo de muro: se pinta como tejado; los coches se pintan aparte
      var X0 = r[0] * px, Y0 = r[1] * px, w = r[2] * px, h = r[3] * px;
      g.fillStyle = 'rgba(40,28,15,.4)'; g.fillRect(X0 + px * 0.4, Y0 + px * 0.5, w, h);
      if (r[4] === 'stone') { // bloque de piedra tallada (sarcófago, pila de sillares)
        g.fillStyle = '#b5aa96'; g.fillRect(X0, Y0, w, h); g.fillStyle = '#c9bfac'; g.fillRect(X0 + px * 0.12, Y0 + px * 0.12, w - px * 0.24, h - px * 0.24);
        g.strokeStyle = 'rgba(80,70,55,.45)'; g.lineWidth = px * 0.05; g.strokeRect(X0 + px * 0.12, Y0 + px * 0.12, w - px * 0.24, h - px * 0.24);
        g.fillStyle = 'rgba(255,255,245,.3)'; g.fillRect(X0, Y0, w, px * 0.08); g.fillRect(X0, Y0, px * 0.08, h); return;
      }
      if (r[4] === 'container') { // contenedor de mercancías: chapa ondulada a lo largo y marco oscuro
        var cc = r[5] || '#7a3b2e', lng = r[2] >= r[3]; g.fillStyle = cc; g.fillRect(X0, Y0, w, h);
        for (var cq = 0; cq < (lng ? r[3] : r[2]) * 4; cq++) { g.fillStyle = cq % 2 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.16)'; if (lng) g.fillRect(X0, Y0 + cq * px / 4, w, px / 8); else g.fillRect(X0 + cq * px / 4, Y0, px / 8, h); }
        g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = px * 0.1; g.strokeRect(X0 + px * 0.05, Y0 + px * 0.05, w - px * 0.1, h - px * 0.1);
        g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(X0, Y0, w, px * 0.06); return;
      }
      var gr = r[4] === 'green'; // caja militar verde (como las del aim_map de la imagen)
      g.fillStyle = gr ? '#5f7a4a' : '#9b7a4f'; g.fillRect(X0, Y0, w, h);
      g.strokeStyle = gr ? '#3e5230' : '#6d5232'; g.lineWidth = px * 0.12; g.strokeRect(X0 + px * 0.06, Y0 + px * 0.06, w - px * 0.12, h - px * 0.12);
      g.strokeStyle = gr ? 'rgba(40,55,30,.7)' : 'rgba(80,58,32,.6)'; g.lineWidth = px * 0.06; for (var t = 1; t < r[3] * 2; t++) { g.beginPath(); g.moveTo(X0, Y0 + t * px / 2); g.lineTo(X0 + w, Y0 + t * px / 2); g.stroke(); }
      g.fillStyle = 'rgba(255,240,210,.25)'; g.fillRect(X0, Y0, w, px * 0.1); g.fillRect(X0, Y0, px * 0.1, h);
    });
    // ---- 5a. coches vistos desde arriba (capó, parabrisas, techo, luna trasera y ruedas)
    (def.cars || []).forEach(function (o) {
      var L = o.l * px, Wd = o.w * px, rr = Wd * 0.28;
      var box = function (x0, y0, w0, h0, r0) { g.beginPath(); g.moveTo(x0 + r0, y0); g.lineTo(x0 + w0 - r0, y0); g.quadraticCurveTo(x0 + w0, y0, x0 + w0, y0 + r0); g.lineTo(x0 + w0, y0 + h0 - r0); g.quadraticCurveTo(x0 + w0, y0 + h0, x0 + w0 - r0, y0 + h0); g.lineTo(x0 + r0, y0 + h0); g.quadraticCurveTo(x0, y0 + h0, x0, y0 + h0 - r0); g.lineTo(x0, y0 + r0); g.quadraticCurveTo(x0, y0, x0 + r0, y0); g.closePath(); };
      g.save(); g.translate(o.x * px + px * 0.35, o.y * px + px * 0.45); g.rotate(o.a * Math.PI / 180);
      g.fillStyle = 'rgba(30,20,10,.38)'; box(-L / 2, -Wd / 2, L, Wd, rr); g.fill(); // sombra
      g.restore(); g.save(); g.translate(o.x * px, o.y * px); g.rotate(o.a * Math.PI / 180);
      g.fillStyle = '#1e1e1e'; [-0.3, 0.3].forEach(function (f) { g.fillRect(f * L - L * 0.09, -Wd / 2 - px * 0.06, L * 0.18, Wd + px * 0.12); }); // ruedas
      g.fillStyle = o.c; box(-L / 2, -Wd / 2, L, Wd, rr); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = px * 0.06; g.stroke();
      g.fillStyle = 'rgba(30,40,50,.75)'; box(-L * 0.08, -Wd * 0.4, L * 0.14, Wd * 0.8, px * 0.08); g.fill(); // parabrisas
      box(L * 0.27, -Wd * 0.36, L * 0.1, Wd * 0.72, px * 0.06); g.fill();                           // luna trasera
      g.fillStyle = 'rgba(255,255,255,.18)'; box(L * 0.06, -Wd * 0.38, L * 0.21, Wd * 0.76, px * 0.1); g.fill(); // techo
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(-L * 0.45, -Wd * 0.05, L * 0.33, Wd * 0.1);       // línea del capó
      g.fillStyle = 'rgba(255,245,200,.7)'; g.fillRect(-L / 2 + px * 0.03, -Wd * 0.38, px * 0.08, Wd * 0.18); g.fillRect(-L / 2 + px * 0.03, Wd * 0.2, px * 0.08, Wd * 0.18); // faros
      g.restore();
    });
    // ---- 5b. coberturas bajas: repisa de piedra (borde de un nivel elevado) o barandilla
    (def.low || []).forEach(function (o) {
      var r = o.r, X0 = r[0] * px, Y0 = r[1] * px, w = r[2] * px, h = r[3] * px, hz = r[2] >= r[3];
      if (o.k === 'rail') {
        g.fillStyle = 'rgba(40,28,15,.25)'; g.fillRect(X0 + px * 0.2, Y0 + px * 0.25, w, h);
        g.fillStyle = '#6a5a44'; if (hz) g.fillRect(X0, Y0 + h / 2 - px * 0.12, w, px * 0.24); else g.fillRect(X0 + w / 2 - px * 0.12, Y0, px * 0.24, h);
        g.fillStyle = '#4a3e2e'; for (var t = 0; t <= (hz ? r[2] : r[3]); t++) { if (hz) g.fillRect(X0 + t * px - px * 0.1, Y0 + h / 2 - px * 0.2, px * 0.2, px * 0.4); else g.fillRect(X0 + w / 2 - px * 0.2, Y0 + t * px - px * 0.1, px * 0.4, px * 0.2); }
        return;
      }
      g.fillStyle = 'rgba(40,28,15,.32)'; g.fillRect(X0 + px * 0.25, Y0 + px * 0.35, w, h);
      g.fillStyle = LK.ledge || '#d8c6a2'; g.fillRect(X0, Y0, w, h);
      g.fillStyle = 'rgba(255,250,235,.45)'; if (hz) g.fillRect(X0, Y0, w, px * 0.18); else g.fillRect(X0, Y0, px * 0.18, h);
      g.fillStyle = 'rgba(90,70,45,.35)'; if (hz) g.fillRect(X0, Y0 + h - px * 0.16, w, px * 0.16); else g.fillRect(X0 + w - px * 0.16, Y0, px * 0.16, h);
      g.strokeStyle = 'rgba(110,90,60,.35)'; g.lineWidth = px * 0.05; for (var u = 1; u < (hz ? r[2] : r[3]); u++) { g.beginPath(); if (hz) { g.moveTo(X0 + u * px, Y0); g.lineTo(X0 + u * px, Y0 + h); } else { g.moveTo(X0, Y0 + u * px); g.lineTo(X0 + w, Y0 + u * px); } g.stroke(); }
    });
    // ---- 5c. puentes: sombra del paso inferior a los lados y tablero de piedra encima
    (def.bridges || []).forEach(function (b) {
      var r = b.r, X0 = r[0] * px, Y0 = r[1] * px, w = r[2] * px, h = r[3] * px;
      (def.links || []).forEach(function (L) { [L.a, L.b].forEach(function (q) { g.fillStyle = 'rgba(20,14,8,.28)'; g.fillRect(q[0] * px, q[1] * px, px, px); }); });
      g.fillStyle = 'rgba(25,18,10,.45)'; g.fillRect(X0 - px * 0.45, Y0 + px * 0.5, w + px * 0.9, h - px * 0.3);
      g.fillStyle = '#cbb894'; g.fillRect(X0 + px * 0.2, Y0, w - px * 0.4, h);
      g.strokeStyle = 'rgba(105,85,58,.45)'; g.lineWidth = px * 0.06;
      for (var q = 1; q < r[3] * 2; q++) { g.beginPath(); g.moveTo(X0 + px * 0.2, Y0 + q * px / 2); g.lineTo(X0 + w - px * 0.2, Y0 + q * px / 2); g.stroke(); }
      g.fillStyle = '#7d6748'; g.fillRect(X0 + px * 0.2, Y0, px * 0.28, h); g.fillRect(X0 + w - px * 0.48, Y0, px * 0.28, h);
      g.fillStyle = 'rgba(255,248,230,.35)'; g.fillRect(X0 + px * 0.2, Y0, px * 0.1, h);
    });
    // ---- 6. escaleras de piedra
    (def.stairs || []).forEach(function (st) {
      var r = st.r, X0 = r[0] * px, Y0 = r[1] * px, w = r[2] * px, h = r[3] * px, steps = (st.dir === 'v' ? r[3] : r[2]) * 3;
      g.fillStyle = LK.stairs || '#b9ab92'; g.fillRect(X0, Y0, w, h);
      for (var q = 0; q < steps; q++) { var f = q / steps; g.fillStyle = 'rgba(70,58,40,.32)'; if (st.dir === 'v') g.fillRect(X0, Y0 + f * h, w, px * 0.07); else g.fillRect(X0 + f * w, Y0, px * 0.07, h); g.fillStyle = 'rgba(255,250,235,.2)'; if (st.dir === 'v') g.fillRect(X0, Y0 + f * h + px * 0.07, w, px * 0.06); else g.fillRect(X0 + f * w + px * 0.07, Y0, px * 0.06, h); }
    });
    // ---- 7. puertas de madera
    (def.doors || []).forEach(function (dd) {
      var X0 = dd.x * px, Y0 = dd.y * px, L = dd.len * px, hzt = dd.o === 'h';
      g.fillStyle = '#4f3a25';
      if (hzt) { g.fillRect(X0 - px * 0.25, Y0 + px * 0.3, px * 0.35, px * 0.4); g.fillRect(X0 + L - px * 0.1, Y0 + px * 0.3, px * 0.35, px * 0.4); }
      else { g.fillRect(X0 + px * 0.3, Y0 - px * 0.25, px * 0.4, px * 0.35); g.fillRect(X0 + px * 0.3, Y0 + L - px * 0.1, px * 0.4, px * 0.35); }
      if (dd.arch) return;
      g.strokeStyle = '#7a5a36'; g.lineWidth = px * 0.24; g.lineCap = 'butt'; g.beginPath();
      if (hzt) { g.moveTo(X0, Y0 + px * 0.5); g.lineTo(X0 + L * 0.3, Y0 + px * 0.5 - L * 0.24); g.moveTo(X0 + L, Y0 + px * 0.5); g.lineTo(X0 + L * 0.7, Y0 + px * 0.5 + L * 0.24); }
      else { g.moveTo(X0 + px * 0.5, Y0); g.lineTo(X0 + px * 0.5 + L * 0.24, Y0 + L * 0.3); g.moveTo(X0 + px * 0.5, Y0 + L); g.lineTo(X0 + px * 0.5 - L * 0.24, Y0 + L * 0.7); }
      g.stroke();
    });
    // ---- 8. detalles sobre el suelo (barriles, palés, matojos)
    (def.decor || []).forEach(function (dc) {
      if (!CM.isSeeThrough(m, dc[1] | 0, dc[2] | 0)) return; // suelo o borde bajo (fuente, sacos terreros)
      var X0 = dc[1] * px, Y0 = dc[2] * px;
      if (dc[0] === 'barrel') { g.fillStyle = 'rgba(40,28,15,.4)'; g.beginPath(); g.arc(X0 + px * 0.2, Y0 + px * 0.25, px * 0.34, 0, 7); g.fill(); g.fillStyle = '#6c7a5a'; g.beginPath(); g.arc(X0, Y0, px * 0.32, 0, 7); g.fill(); g.strokeStyle = '#4b5640'; g.lineWidth = px * 0.06; g.beginPath(); g.arc(X0, Y0, px * 0.2, 0, 7); g.stroke(); }
      else if (dc[0] === 'pallet') { g.fillStyle = '#a88a60'; g.fillRect(X0 - px * 0.5, Y0 - px * 0.35, px, px * 0.7); g.fillStyle = 'rgba(80,60,35,.5)'; for (var q2 = 0; q2 < 3; q2++) g.fillRect(X0 - px * 0.5, Y0 - px * 0.3 + q2 * px * 0.25, px, px * 0.06); }
      else if (dc[0] === 'fountain') { var fr = px * (dc[3] || 1.4); g.fillStyle = 'rgba(40,28,15,.35)'; g.beginPath(); g.arc(X0 + px * 0.25, Y0 + px * 0.3, fr, 0, 7); g.fill(); g.fillStyle = '#cdbfa6'; g.beginPath(); g.arc(X0, Y0, fr, 0, 7); g.fill(); g.fillStyle = '#5f8f9a'; g.beginPath(); g.arc(X0, Y0, fr * 0.72, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(X0 - fr * 0.2, Y0 - fr * 0.2, fr * 0.25, 0, 7); g.fill(); g.fillStyle = '#b3a58c'; g.beginPath(); g.arc(X0, Y0, fr * 0.22, 0, 7); g.fill(); }
      else if (dc[0] === 'cart') { g.save(); g.translate(X0, Y0); g.rotate((dc[3] || 0) * Math.PI / 180); g.fillStyle = 'rgba(40,28,15,.35)'; g.fillRect(-px * 0.7, -px * 0.4, px * 1.6, px * 1.0); g.fillStyle = '#7a5532'; g.fillRect(-px * 0.8, -px * 0.5, px * 1.6, px); g.fillStyle = 'rgba(60,40,20,.6)'; for (var cv = 0; cv < 4; cv++) g.fillRect(-px * 0.8, -px * 0.5 + cv * px * 0.25, px * 1.6, px * 0.05); g.fillStyle = '#3b2a18'; g.fillRect(-px * 0.5, -px * 0.62, px * 0.35, px * 0.14); g.fillRect(-px * 0.5, px * 0.48, px * 0.35, px * 0.14); g.fillStyle = '#5a3d22'; g.fillRect(px * 0.8, -px * 0.08, px * 0.7, px * 0.08); g.fillRect(px * 0.8, px * 0.12, px * 0.7, px * 0.08); g.restore(); }
      else if (dc[0] === 'hay') { g.fillStyle = 'rgba(40,28,15,.35)'; g.fillRect(X0 - px * 0.35, Y0 - px * 0.2, px * 1.1, px * 0.8); g.fillStyle = '#d6b35c'; g.fillRect(X0 - px * 0.5, Y0 - px * 0.35, px * 1.0, px * 0.7); g.fillStyle = 'rgba(140,100,30,.5)'; g.fillRect(X0 - px * 0.2, Y0 - px * 0.35, px * 0.06, px * 0.7); g.fillRect(X0 + px * 0.2, Y0 - px * 0.35, px * 0.06, px * 0.7); }
      else if (dc[0] === 'spool') { g.fillStyle = 'rgba(40,28,15,.35)'; g.beginPath(); g.arc(X0 + px * 0.2, Y0 + px * 0.25, px * 0.6, 0, 7); g.fill(); g.fillStyle = '#8a6a44'; g.beginPath(); g.arc(X0, Y0, px * 0.6, 0, 7); g.fill(); g.strokeStyle = '#5e4429'; g.lineWidth = px * 0.08; g.beginPath(); g.arc(X0, Y0, px * 0.45, 0, 7); g.stroke(); g.fillStyle = '#4a3420'; g.beginPath(); g.arc(X0, Y0, px * 0.15, 0, 7); g.fill(); }
      else if (dc[0] === 'tires') { for (var ti = 0; ti < 3; ti++) { var tx = X0 + (ti - 1) * px * 0.32, ty = Y0 + (ti % 2) * px * 0.2; g.fillStyle = '#1d1e20'; g.beginPath(); g.arc(tx, ty, px * 0.3, 0, 7); g.fill(); g.fillStyle = '#3a3b3e'; g.beginPath(); g.arc(tx, ty, px * 0.13, 0, 7); g.fill(); } }
      else if (dc[0] === 'forklift') { g.save(); g.translate(X0, Y0); g.rotate((dc[3] || 0) * Math.PI / 180); g.fillStyle = 'rgba(30,25,15,.4)'; g.fillRect(-px * 0.5, -px * 0.4, px * 1.5, px * 1.0); g.fillStyle = '#1d1e20'; g.fillRect(-px * 0.55, -px * 0.62, px * 0.35, px * 0.15); g.fillRect(-px * 0.55, px * 0.47, px * 0.35, px * 0.15); g.fillRect(px * 0.3, -px * 0.62, px * 0.3, px * 0.15); g.fillRect(px * 0.3, px * 0.47, px * 0.3, px * 0.15); g.fillStyle = '#d9a51f'; g.fillRect(-px * 0.7, -px * 0.5, px * 1.4, px); g.fillStyle = '#2a2b2e'; g.fillRect(-px * 0.35, -px * 0.35, px * 0.6, px * 0.7); g.fillStyle = '#6b6e73'; g.fillRect(px * 0.7, -px * 0.4, px * 0.12, px * 0.8); g.fillRect(px * 0.82, -px * 0.35, px * 0.7, px * 0.1); g.fillRect(px * 0.82, px * 0.25, px * 0.7, px * 0.1); g.restore(); }
      else if (dc[0] === 'pipes') { var pl = px * (dc[3] || 3); g.fillStyle = 'rgba(30,25,15,.3)'; g.fillRect(X0 + px * 0.15, Y0 + px * 0.2, pl, px * 0.5); g.fillStyle = '#7d858c'; g.fillRect(X0, Y0, pl, px * 0.22); g.fillStyle = '#6a7279'; g.fillRect(X0, Y0 + px * 0.26, pl, px * 0.22); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(X0, Y0, pl, px * 0.05); g.fillRect(X0, Y0 + px * 0.26, pl, px * 0.05); }
      else if (dc[0] === 'sandbags') { var sl2 = (dc[3] || 3), vt = dc[4] === 'v'; for (var sb = 0; sb < sl2 * 2; sb++) { var bx = X0 + (vt ? 0 : sb * px * 0.5), by = Y0 + (vt ? sb * px * 0.5 : 0); g.fillStyle = 'rgba(40,28,15,.3)'; g.beginPath(); g.ellipse(bx + px * 0.32, by + px * 0.32, px * 0.3, px * 0.22, 0, 0, 7); g.fill(); g.fillStyle = sb % 2 ? '#a99a74' : '#b6a780'; g.beginPath(); g.ellipse(bx + px * 0.25, by + px * 0.25, px * 0.3, px * 0.22, vt ? 1.57 : 0, 0, 7); g.fill(); } }
      else if (dc[0] === 'plant') { for (var q3 = 0; q3 < 9; q3++) { var an = q3 / 9 * 6.28; g.fillStyle = q3 % 2 ? '#6f7f45' : '#8a9a55'; g.beginPath(); g.arc(X0 + Math.cos(an) * px * 0.25, Y0 + Math.sin(an) * px * 0.25, px * 0.2, 0, 7); g.fill(); } }
    });
    // ---- 9. palmeras en los tejados junto a las calles (copas que sobresalen, con sombra)
    function palm(cx, cy, R, seed) {
      g.fillStyle = 'rgba(20,15,8,.35)'; g.beginPath(); g.arc(cx + R * 0.55, cy + R * 0.7, R * 0.95, 0, 7); g.fill();
      for (var f2 = 0; f2 < 9; f2++) {
        var an = seed * 6.28 + f2 / 9 * 6.28, ex = cx + Math.cos(an) * R, ey = cy + Math.sin(an) * R;
        g.strokeStyle = f2 % 2 ? '#3f5a2a' : '#56763a'; g.lineWidth = R * 0.34; g.lineCap = 'round';
        g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(an + 0.3) * R * 0.6, cy + Math.sin(an + 0.3) * R * 0.6, ex, ey); g.stroke();
      }
      g.lineCap = 'butt'; g.fillStyle = '#6b5a3a'; g.beginPath(); g.arc(cx, cy, R * 0.14, 0, 7); g.fill();
    }
    // ciprés visto desde arriba: copa redonda y oscura
    function cypress(cx, cy, R, seed) {
      R *= 0.62; g.fillStyle = 'rgba(20,15,8,.35)'; g.beginPath(); g.arc(cx + R * 0.5, cy + R * 0.6, R, 0, 7); g.fill();
      g.fillStyle = '#2f4a2a'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
      for (var f3 = 0; f3 < 6; f3++) { var a3 = seed * 6.28 + f3; g.fillStyle = f3 % 2 ? '#3b5a33' : '#46693b'; g.beginPath(); g.arc(cx + Math.cos(a3) * R * 0.4, cy + Math.sin(a3) * R * 0.4, R * 0.45, 0, 7); g.fill(); }
    }
    var placed = [], tree = LK.trees === 'none' ? null : LK.trees === 'cypress' ? cypress : palm;
    for (y = 2; y < H - 2; y++) for (x = 2; x < W - 2; x++) {
      if (!tree || !roof(x, y) || dist[y * W + x] !== 2 || hash(x, y, 91) > 0.05) continue;
      if (placed.some(function (q) { return Math.abs(q[0] - x) + Math.abs(q[1] - y) < 9; })) continue;
      if ((def.cars || []).some(function (o) { return Math.abs(o.x - x - 0.5) < 2.6 && Math.abs(o.y - y - 0.5) < 2.6; })) continue; // que la copa no tape un coche
      placed.push([x, y]); tree((x + 0.5) * px, (y + 0.5) * px, px * (1.3 + hash(x, y, 5) * 0.6), hash(x, y, 6));
    }
    // ---- 10. nombres: blanco en negrita con contorno, como en los radares
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    function label(t, x0, y0, big) {
      g.font = (big ? '800 ' + px * 1.5 : '700 ' + Math.max(9, px * 0.95)) + 'px "Barlow Condensed","Barlow",system-ui,sans-serif';
      g.lineWidth = px * (big ? 0.4 : 0.3); g.strokeStyle = 'rgba(25,20,12,.85)'; g.strokeText(t, x0, y0); g.fillStyle = '#fff'; g.fillText(t, x0, y0);
    }
    if (!noLbl) (def.labels || []).forEach(function (l) { if (l[3]) return; label(l[0].toUpperCase(), (l[1] + 0.5) * px, (l[2] + 0.5) * px, /spawn|base/i.test(l[0])); });
    imgCache[key] = c; return c;
  };
  // si la fuente carga después, regenerar los mapas cacheados con ella
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) document.fonts.ready.then(function () { imgCache = {}; });


  // ---------- armas vistas desde arriba (sustituyen a la línea de dirección) ----------
  // Vista cenital estricta: se ve la parte SUPERIOR del arma (corredera, caja, culata, cañón, visor como tubo con campanas).
  // Coordenadas locales: +x hacia donde apunta, +y a la derecha del jugador, 1 = radio del jugador aprox. Escala uniforme.
  // Formas: T = trapecio simétrico [color, x0, x1, semiancho0, semiancho1, desplazamientoY, sinBrillo]
  //         C = círculo [color, cx, cy, radio]    ·    L = línea fina [color, x0, y0, x1, y1, grosor]
  var GUN = (function () {
    var BK = '#1b1d20', GM = '#34373c', GM2 = '#44484e', ST = '#aeb4bc', WD = '#9b5f2b', WD2 = '#6f4220', TAN = '#8c7d58', OD = '#55663a', OD2 = '#3e4b2a', SC = '#0e0f11';
    function T(col, x0, x1, a, b, oy, nh) { return ['T', col, x0, x1, a, b === undefined ? a : b, oy || 0, nh]; }
    function C(col, x, y, r) { return ['C', col, x, y, r]; }
    function L(col, x0, y0, x1, y1, w) { return ['L', col, x0, y0, x1, y1, w]; }
    // mano enguantada vista desde arriba: [x, y, escala, ángulo de los dedos]
    var G = {
      glock: { h: [[0.5, 0.0, 1, 0], [0.62, -0.035, 0.85, 0]], s: [
        T('#2b2d31', 0.36, 0.82, 0.05, 0.047), T('#202225', 0.46, 0.8, 0.026, 0.024, 0, 1), T('#17181a', 0.82, 0.86, 0.025, 0.02), T(GM2, 0.66, 0.84, 0.032, 0.03, 0, 1),
        L('#0b0b0c', 0.5, -0.045, 0.5, 0.045, 0.02), L('#0b0b0c', 0.54, -0.045, 0.54, 0.045, 0.02), L('#0b0b0c', 0.58, -0.045, 0.58, 0.045, 0.02), C('#d8d8d0', 0.8, 0, 0.012), T('#101113', 0.37, 0.41, 0.03, 0.03, 0, 1)] },
      p2000: { h: [[0.5, 0.0, 1, 0], [0.62, -0.035, 0.85, 0]], s: [
        T('#3b3f45', 0.36, 0.86, 0.052, 0.044), T('#2a2d31', 0.42, 0.8, 0.03, 0.03, 0, 1), T('#505660', 0.78, 0.9, 0.036, 0.03), T('#15161a', 0.9, 0.93, 0.02, 0.018),
        L('#111', 0.5, -0.048, 0.5, 0.048, 0.02), L('#111', 0.54, -0.048, 0.54, 0.048, 0.02), L('#111', 0.58, -0.048, 0.58, 0.048, 0.02), T('#14151a', 0.36, 0.4, 0.034, 0.034, 0, 1)] },
      deagle: { h: [[0.52, 0.0, 1.05, 0], [0.66, -0.04, 0.9, 0]], s: [
        T('#9aa1aa', 0.38, 0.97, 0.082, 0.074), T('#c9ced5', 0.44, 0.92, 0.05, 0.046, 0, 1), T('#20232a', 0.52, 0.94, 0.016, 0.014, 0, 1), T('#6d747d', 0.94, 1.04, 0.05, 0.046), T('#12141a', 1.04, 1.07, 0.03, 0.03),
        L('#4a4f56', 0.6, -0.078, 0.6, 0.078, 0.02), L('#4a4f56', 0.66, -0.078, 0.66, 0.078, 0.02), T('#15171b', 0.38, 0.44, 0.07, 0.07, 0, 1), C('#e8e8e0', 0.99, 0, 0.012)] },
      mac10: { h: [[0.62, 0.02, 1, 0], [0.92, -0.04, 0.95, 0]], s: [
        L('#2c2f33', 0.0, -0.06, 0.34, -0.06, 0.028), L('#2c2f33', 0.0, 0.06, 0.34, 0.06, 0.028), L('#2c2f33', 0.0, -0.06, 0.0, 0.06, 0.03),
        T('#2f3236', 0.3, 0.92, 0.1, 0.1), T('#44484e', 0.38, 0.9, 0.06, 0.06, 0, 1), T('#1c1e21', 0.5, 0.58, 0.115, 0.115, 0, 1), T('#202226', 0.92, 1.13, 0.04, 0.04), T('#111', 1.13, 1.17, 0.032, 0.032),
        C('#8a8e94', 0.62, 0, 0.026), L('#16181a', 0.7, -0.09, 0.7, 0.09, 0.02), L('#16181a', 0.76, -0.09, 0.76, 0.09, 0.02)] },
      mp9: { h: [[0.62, 0.02, 1, 0], [0.9, -0.04, 0.95, 0]], s: [
        L('#33363a', 0.14, -0.05, 0.48, -0.05, 0.028), L('#33363a', 0.14, 0.05, 0.48, 0.05, 0.028), T('#25272b', 0.1, 0.2, 0.072, 0.07),
        T('#202225', 0.42, 1.0, 0.08, 0.07), T('#34373c', 0.5, 0.96, 0.03, 0.03, 0, 1), T('#15161a', 0.46, 0.52, 0.09, 0.09, 0, 1), T('#2d3035', 1.0, 1.2, 0.042, 0.042), T('#101113', 1.2, 1.25, 0.036, 0.036),
        L('#0c0c0d', 0.62, -0.075, 0.62, 0.075, 0.016), C('#8a8e94', 0.58, 0.075, 0.02)] },
      galil: { h: [[0.62, 0.03, 1, 0], [1.08, -0.02, 1, 0]], s: [
        L('#2b2e2a', 0.03, -0.055, 0.5, -0.04, 0.03), L('#2b2e2a', 0.03, 0.055, 0.5, 0.04, 0.03), T('#222622', 0.0, 0.07, 0.08, 0.075), T('#2b2e2a', 0.2, 0.28, 0.07, 0.07),
        T('#3c4138', 0.48, 0.96, 0.088, 0.088), T('#2a2d27', 0.5, 0.94, 0.05, 0.05, 0, 1), T('#171916', 0.82, 0.9, 0.098, 0.098, 0, 1), T('#1c1d1b', 0.54, 0.6, 0.065, 0.065, 0, 1),
        T('#62573f', 0.96, 1.44, 0.082, 0.07), T('#7a6e52', 1.0, 1.4, 0.04, 0.036, 0, 1), T('#26282a', 1.0, 1.58, 0.028, 0.028, -0.0, 1),
        T('#1d1f21', 1.44, 1.78, 0.022, 0.022), T('#181a1c', 1.52, 1.6, 0.052, 0.052), T('#181a1c', 1.78, 1.9, 0.036, 0.036), L('#8a8e94', 0.68, 0.09, 0.82, 0.19, 0.03), C('#8a8e94', 0.84, 0.2, 0.03)] },
      famas: { h: [[0.62, 0.03, 1, 0], [1.0, -0.02, 1, 0]], s: [
        T('#2a2e29', 0.08, 0.34, 0.1, 0.092), T('#161816', 0.04, 0.1, 0.092, 0.092), T('#343a33', 0.3, 1.02, 0.096, 0.094), T('#4a5247', 0.34, 0.98, 0.058, 0.058, 0, 1),
        T('#1a1c1a', 0.4, 0.92, 0.036, 0.036, 0, 1), T('#101110', 0.34, 0.42, 0.05, 0.05, 0, 1), T('#101110', 0.88, 0.98, 0.05, 0.05, 0, 1), T('#2f352e', 1.0, 1.28, 0.075, 0.06), T('#222', 1.28, 1.64, 0.024, 0.024),
        T('#1a1c1a', 1.36, 1.44, 0.05, 0.05), T('#161816', 1.64, 1.76, 0.034, 0.034), L('#0d0e0d', 0.66, 0.098, 0.84, 0.098, 0.02), C('#8a8e94', 0.78, 0.115, 0.022)] },
      ak47: { h: [[0.66, 0.03, 1, 0], [1.1, -0.02, 1, 0]], s: [
        T(WD2, 0.0, 0.06, 0.1, 0.1), T(WD, 0.05, 0.56, 0.1, 0.06), T('#b9783a', 0.1, 0.5, 0.045, 0.03, 0, 1),
        T('#3a3c3f', 0.56, 1.0, 0.075, 0.075), T('#4e5156', 0.62, 0.96, 0.04, 0.04, 0, 1), T('#232528', 0.9, 0.98, 0.058, 0.058, 0, 1), L('#17181a', 0.62, -0.075, 0.62, 0.075, 0.016),
        T(WD, 1.0, 1.36, 0.082, 0.082), T('#b9783a', 1.04, 1.34, 0.034, 0.034, 0, 1), T('#1d1e20', 1.1, 1.5, 0.03, 0.03, 0, 1), T('#111214', 1.4, 1.5, 0.05, 0.05), T('#222427', 1.36, 1.7, 0.022, 0.022),
        T('#15161a', 1.7, 1.84, 0.04, 0.04), T('#15161a', 1.56, 1.6, 0.04, 0.04), L('#8f949a', 0.7, 0.085, 0.7, 0.13, 0.03)] },
      m4a1: { h: [[0.62, 0.03, 1, 0], [1.08, -0.02, 1, 0]], s: [
        T('#1b1d20', 0.0, 0.06, 0.082, 0.082), T('#202226', 0.05, 0.46, 0.07, 0.056), T('#191b1e', 0.44, 0.62, 0.044, 0.044), T('#26292e', 0.58, 1.04, 0.074, 0.074), T('#383c43', 0.6, 1.02, 0.025, 0.025, 0, 1),
        L('#0a0a0b', 0.64, -0.026, 1.0, -0.026, 0.012), L('#0a0a0b', 0.64, 0.026, 1.0, 0.026, 0.012), T('#15171a', 0.9, 0.96, 0.06, 0.06, 0, 1), T('#16181b', 0.9, 0.97, 0.014, 0.014, 0, 1),
        T('#212429', 1.04, 1.4, 0.07, 0.07), T('#2e3238', 1.08, 1.38, 0.022, 0.022, 0, 1), T('#3a3e45', 1.4, 1.84, 0.052, 0.052), T('#4b5058', 1.46, 1.8, 0.02, 0.02, 0, 1),
        L('#14161a', 1.52, -0.05, 1.52, 0.05, 0.016), L('#14161a', 1.64, -0.05, 1.64, 0.05, 0.016), L('#14161a', 1.76, -0.05, 1.76, 0.05, 0.016), T('#15171a', 1.84, 1.88, 0.04, 0.04)] },
      ssg08: { h: [[0.62, 0.03, 1, 0], [1.15, -0.02, 1, 0]], s: [
        T('#2c3328', 0.02, 0.62, 0.075, 0.056), T('#3d4636', 0.08, 0.58, 0.032, 0.024, 0, 1), T('#1f2228', 0.6, 1.0, 0.062, 0.062), T('#2c3036', 0.62, 0.98, 0.02, 0.02, 0, 1),
        L('#6f747a', 0.74, 0.07, 0.8, 0.15, 0.028), C('#6f747a', 0.82, 0.16, 0.034),
        T('#2c3328', 1.0, 1.5, 0.056, 0.05), T('#3d4636', 1.04, 1.46, 0.022, 0.02, 0, 1), T('#17191c', 1.5, 1.94, 0.02, 0.02), T('#101113', 1.94, 2.04, 0.032, 0.032),
        T('#0e0f11', 0.66, 0.78, 0.062, 0.05, 0, 1), T('#101113', 0.78, 1.26, 0.034, 0.034), T('#0e0f11', 1.2, 1.26, 0.04, 0.062, 0, 1), T('#0e0f11', 1.26, 1.36, 0.062, 0.062), C('#3c6aa0', 1.35, 0, 0.03), C('#3c6aa0', 0.67, 0, 0.026), C('#262a30', 0.94, 0, 0.036), T('#262a30', 0.92, 0.98, 0.012, 0.012, 0.045, 1)] },
      awp: { h: [[0.62, 0.03, 1.05, 0], [1.2, -0.02, 1.05, 0]], s: [
        T('#2c3820', 0.0, 0.08, 0.1, 0.1), T(OD, 0.06, 0.62, 0.11, 0.085), T('#6d8048', 0.1, 0.58, 0.045, 0.035, 0, 1), T('#1a2112', 0.5, 0.64, 0.032, 0.026, 0, 1),
        T('#2a2d31', 0.6, 1.1, 0.075, 0.075), T('#3d4148', 0.64, 1.08, 0.028, 0.028, 0, 1),
        T(OD, 1.06, 1.56, 0.082, 0.07), T('#6d8048', 1.1, 1.52, 0.035, 0.03, 0, 1),
        T('#6f747a', 0.78, 0.9, 0.012, 0.012, 0.09, 1), L('#6f747a', 0.78, 0.075, 0.84, 0.2, 0.034), C('#8a8f96', 0.85, 0.22, 0.045),
        T('#16181b', 1.5, 2.02, 0.03, 0.026), T('#2a2d31', 1.52, 1.98, 0.012, 0.01, 0, 1), T('#0f1012', 2.02, 2.2, 0.054, 0.054), L('#35383d', 2.07, -0.05, 2.07, 0.05, 0.016), L('#35383d', 2.13, -0.05, 2.13, 0.05, 0.016),
        T('#17191c', 0.62, 0.74, 0.07, 0.056, 0, 1), T('#1e2125', 0.72, 1.28, 0.05, 0.05), T('#2c3036', 0.76, 1.24, 0.016, 0.016, 0, 1), T('#17191c', 1.24, 1.32, 0.05, 0.09, 0, 1), T('#17191c', 1.32, 1.44, 0.09, 0.09), C('#4a7cb8', 1.43, 0, 0.044), C('#4a7cb8', 0.63, 0, 0.034),
        C('#2c3036', 0.98, 0, 0.05), C('#3c4046', 0.98, 0, 0.026), T('#2c3036', 0.94, 1.02, 0.014, 0.014, 0.075, 1)] }
    };
    // construye (una sola vez) los Path2D de cada arma
    var P2 = typeof Path2D !== 'undefined';
    function poly(p, x0, x1, a, b, oy) {
      a *= 1.25; b *= 1.25; var k = Math.min(0.018, a * 0.5, b * 0.5, (x1 - x0) * 0.3);
      p.moveTo(x0 + k, oy - a); p.lineTo(x1 - k, oy - b); p.lineTo(x1, oy - b + k); p.lineTo(x1, oy + b - k); p.lineTo(x1 - k, oy + b); p.lineTo(x0 + k, oy + a); p.lineTo(x0, oy + a - k); p.lineTo(x0, oy - a + k); p.closePath();
    }
    var built = {};
    function build(w) {
      var g = G[w], out = { shapes: [], shadow: new Path2D(), hl: new Path2D(), hands: g.h }, i, q, p;
      for (i = 0; i < g.s.length; i++) {
        q = g.s[i]; p = new Path2D();
        if (q[0] === 'T') {
          poly(p, q[2], q[3], q[4], q[5], q[6]); out.shapes.push([q[1], p, 0, 0]);
          if (q[7] !== 1 && q[4] > 0.04) { var hy = q[6] - q[4] * 0.52, hw = Math.min(0.018, q[4] * 0.2); out.hl.rect(q[2] + 0.02, hy - hw, q[3] - q[2] - 0.04, hw * 1.6); }
          out.shadow.addPath ? out.shadow.addPath(p) : poly(out.shadow, q[2], q[3], q[4], q[5], q[6]);
        } else if (q[0] === 'C') {
          p.arc(q[2], q[3], q[4], 0, 6.2832); out.shapes.push([q[1], p, 0, 0]); out.shadow.moveTo(q[2] + q[4], q[3]); out.shadow.arc(q[2], q[3], q[4], 0, 6.2832);
        } else {
          p.moveTo(q[2], q[3]); p.lineTo(q[4], q[5]); out.shapes.push([q[1], p, q[6], 1]);
        }
      }
      return out;
    }
    var GLOVE = '#2b2f33', GLOVE_HI = '#5a626b';
    function hand(c, hx, hy, s) { // guante visto desde arriba: dorso + dedos agarrando por la derecha + nudillos claros
      c.fillStyle = GLOVE; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 0.025;
      c.beginPath(); c.ellipse(hx, hy, 0.075 * s, 0.06 * s, 0, 0, 6.2832); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(hx + 0.02 * s, hy + 0.06 * s, 0.05 * s, 0.028 * s, 0.25, 0, 6.2832); c.fill(); c.stroke(); // dedos
      c.beginPath(); c.ellipse(hx - 0.005 * s, hy - 0.052 * s, 0.046 * s, 0.024 * s, -0.25, 0, 6.2832); c.fill(); c.stroke(); // pulgar
      c.strokeStyle = GLOVE_HI; c.lineWidth = 0.022; c.beginPath(); c.moveTo(hx + 0.03 * s, hy - 0.035 * s); c.quadraticCurveTo(hx + 0.045 * s, hy, hx + 0.03 * s, hy + 0.045 * s); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(hx - 0.05 * s, hy - 0.015 * s); c.lineTo(hx + 0.01 * s, hy - 0.015 * s); c.stroke();
    }
    return { get: function (w) { var k = G[w] ? w : 'ak47'; return built[k] || (built[k] = build(k)); }, hand: hand, ok: P2 };
  })();
  // cómo se empuña cada tipo de arma (vista cenital): desplazamiento hacia delante (dx) y lateral (dy, + = derecha),
  // grosor relativo y hombros de los que salen los brazos. Los rifles van al hombro derecho; las pistolas, con los brazos estirados.
  var HOLD = { pistol: { dx: 0.18, dy: 0, k: 1.25 }, smg: { dx: 0.02, dy: 0.16, k: 1.25 }, rifle: { dx: -0.12, dy: 0.2, k: 1.25 }, sniper: { dx: -0.12, dy: 0.2, k: 1.2 } };
  CM.drawGun = function (c, w, x, y, ang, u, ground) {
    var B = GUN.get(w), W = CM.WEAPONS[w] || CM.WEAPONS.ak47, H = HOLD[W.c] || HOLD.rifle, i, q, h;
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(u, u);
    if (!ground) {
      c.translate(H.dx, H.dy);
    } else c.translate(-0.9, 0);
    c.scale(1, H.k);
    // sombra proyectada
    c.save(); c.translate(0.035, 0.05); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill(B.shadow); c.restore();
    c.lineJoin = 'round'; c.lineCap = 'butt';
    for (i = 0; i < B.shapes.length; i++) {
      q = B.shapes[i];
      if (q[3]) { c.strokeStyle = q[0]; c.lineWidth = q[2]; c.stroke(q[1]); }
      else { c.fillStyle = q[0]; c.fill(q[1]); c.lineWidth = 0.022; c.strokeStyle = 'rgba(0,0,0,.55)'; c.stroke(q[1]); }
    }
    c.fillStyle = 'rgba(255,255,255,.2)'; c.fill(B.hl); // brillo superior
    c.restore();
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
      var LK = m.link && m.link[y * m.w + x];
      if (LK) LK.forEach(function (L) { if (f[L[0]] < best) { best = f[L[0]]; bx = L[0] % m.w; by = (L[0] / m.w) | 0; } });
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
      if (ids.length === 1 && last && last.n === 1) { cam.ox += now.cx - last.cx; cam.oy += now.cy - last.cy; if (Math.abs(now.cx - last.cx) + Math.abs(now.cy - last.cy) > 1) { moved = true; cam.onPan && cam.onPan(); } }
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
    if (CM.SFX) CM.SFX.init(); // cualquier visor (liga interna, amistosos, repeticiones, retos…) activa el sonido
    this.host = host; this.M = M; this.opts = opts || {}; this.speed = 2; this.paused = false; this.closed = false;
    this.rd = null; this.t = 0; this.fi = -1; this.fx = []; this.smokes = []; this.feed = []; this.phase = 'play'; this.betweenLeft = 0;
    this.kd = {}; this.pendingTimeout = false; this.ut = this.opts.replay ? -1 : M.teams[0].user ? 0 : M.teams[1].user ? 1 : -1; // en repetición no hay coach ni tiempos muertos
    this.labels = true;
    this.tools = false; try { this.tools = localStorage.getItem('cm_tools') === '1'; } catch (e) { /* por defecto plegados */ }
    this.zones = true; try { this.zones = localStorage.getItem('cm_zones') !== '0'; } catch (e) { /* sin almacenamiento: por defecto se ven */ }
    this.build();
    var self = this;
    this.cam = new CM.Camera(this.cv, M.def, function () { self.dirty = true; });
    this.followPid = null; // jugador al que sigue la cámara (por id de jugador, para mantenerlo entre rondas)
    this.cam.onTap = function (sx, sy) { // tocar a un jugador en el mapa: seguirlo
      var w = self.cam.toWorld(sx, sy), best = null, bd = 1.8 + 1.2 / self.cam.z, F = self.rd && self.frameAt();
      if (!F) return;
      self.rd.agents.forEach(function (a) { var k = a.id * 6; if (!(F.a.a[k + 4] & 1)) return; var d = Math.hypot(F.a.a[k] - w.x, F.a.a[k + 1] - w.y); if (d < bd) { bd = d; best = a; } });
      if (best) self.setFollow(best.pid === self.followPid ? null : best.pid);
    };
    this.cam.onPan = function () { if (self.followPid) self.setFollow(null); };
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
      '<div class="vw-main"><div class="vw-stage"><canvas></canvas><div class="vw-clock"></div><button class="vw-follow" data-c="unfollow" hidden></button><div class="vw-feed"></div><div class="vw-banner"></div>' +
      '<div class="vw-zoom' + (this.tools ? '' : ' shut') + '"><button class="vw-tog" aria-label="Mostrar u ocultar los controles del mapa" data-z="tog">' + CM.ic('gear') + '</button><button aria-label="Acercar" data-z="in">' + CM.ic('plus') + '</button><button aria-label="Alejar" data-z="out">' + CM.ic('minus') + '</button><button aria-label="Ver todo el mapa" data-z="reset">' + CM.ic('fit') + '</button><button aria-label="Nombres de jugadores" data-z="lbl">' + CM.ic('text') + '</button><button aria-label="Nombres de zonas" data-z="zones" class="' + (this.zones ? 'on' : '') + '">' + CM.ic('map') + '</button><button aria-label="Sonido" data-z="snd">' + CM.ic(CM.SFX && CM.SFX.isOn() ? 'sound' : 'mute') + '</button><button aria-label="Pantalla completa" data-z="fs">' + CM.ic('full') + '</button></div></div>' +
      '<div class="vw-side"><div class="vw-plan"></div><div class="vw-teams"><div class="vw-tl t0"></div><div class="vw-tl t1"></div></div>' +
      '<div class="vw-ctrl"><button aria-label="Pausa" data-c="pause">' + CM.ic('pause') + '</button><button data-c="speed">2x</button><button data-c="skip" aria-label="Saltar ronda">' + CM.ic('next') + '<span class="tx">Ronda</span></button>' +
      (this.ut >= 0 ? '<button data-c="coach" aria-label="Instrucciones del coach">' + CM.ic('mega') + '<span class="tx">Coach</span></button>' : '') +
      (this.ut >= 0 ? '<button data-c="timeout" aria-label="Tiempo muerto">' + CM.ic('clock') + '<span class="tx">Timeout</span></button>' : '') + '<button data-c="end" aria-label="Ir al final">' + CM.ic('end') + '<span class="tx">Final</span></button></div></div></div></div>';
    this.cv = h.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
    this.el = { follow: h.querySelector('.vw-follow'), s0: h.querySelector('.s0'), s1: h.querySelector('.s1'), rnd: h.querySelector('.vw-rnd'), clock: h.querySelector('.vw-clock'), feed: h.querySelector('.vw-feed'), banner: h.querySelector('.vw-banner'), t0: h.querySelector('.t0'), t1: h.querySelector('.t1'), plan: h.querySelector('.vw-plan') };
    h.querySelector('.vw-zoom').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var z = b.dataset.z, c = self.cam, w = self.cv.clientWidth / 2, hh = self.cv.clientHeight / 2;
      if (z === 'in') c.zoomAt(w, hh, 1.4); else if (z === 'out') c.zoomAt(w, hh, 1 / 1.4); else if (z === 'reset') c.reset(); else if (z === 'tog') { self.tools = !self.tools; b.parentNode.classList.toggle('shut', !self.tools); try { localStorage.setItem('cm_tools', self.tools ? '1' : '0'); } catch (e) { /* sin almacenamiento */ } }
      else if (z === 'lbl') { self.labels = !self.labels; b.classList.toggle('off', !self.labels); }
      else if (z === 'zones') { self.zones = !self.zones; b.classList.toggle('off', !self.zones); try { localStorage.setItem('cm_zones', self.zones ? '1' : '0'); } catch (e) { /* sin almacenamiento */ } CM.toast(self.zones ? 'Nombres de zonas visibles' : 'Nombres de zonas ocultos'); }
      else if (z === 'fs') CM.toggleFullscreen(self.host);
      else if (z === 'snd' && CM.SFX) { b.innerHTML = CM.ic(CM.SFX.toggle() ? 'sound' : 'mute'); }
      c.clamp(); self.dirty = true;
    });
    this.el.follow.addEventListener('click', function () { self.setFollow(null); });
    h.querySelector('.vw-teams').addEventListener('pointerdown', function (e) { // tocar a un jugador en la lista: seguirlo (pointerdown: la lista se repinta en cada fotograma)
      var row = e.target.closest('[data-pid]'); if (!row) return; var pid = row.dataset.pid;
      self.setFollow(pid === self.followPid ? null : pid);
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
    if (this.opts.replay) { if (this._replayed) return this.finish(); this._replayed = true; }
    M.teams.forEach(function (tm) { tm.players.forEach(function (p) { var s = M.stats[p.id]; self.kd[p.id] = [s.k, s.d]; }); });
    this.score = M.score.slice();
    this.rd = M.playRound(true); this.t = 0; this.fi = -1; this.fx = []; this.smokes = []; this.fires = []; this.drops = []; this.calls = {}; this.lastBeep = -9; this.actT = {}; this.phase = 'play'; this.hp = {};
    this.el.banner.className = 'vw-banner';
    var r = this.rd, tT = M.teams[r.tI], tC = M.teams[r.cI];
    this.el.rnd.textContent = TT ? 'Prueba ' + TT.n + ' de ' + TT.max : this.opts.replay ? 'Repetición · ronda ' + r.r : 'Ronda ' + r.r;
    var ct = function (c, call, side) { var t = c !== 'normal' ? CM.COACH[c].n : ''; if (call) t += (t ? ' + ' : '') + (side === 'T' ? 'a ' : 'refuerzo ') + call; return t ? ' · <b class="ccall">' + CM.ic('mega') + CM.esc(t) + '</b>' : ''; };
    this.el.plan.innerHTML = '<span class="pill T">' + CM.esc(tT.tag) + ' T · ' + CM.esc(r.planT) + ' · ' + buyTxt(r.buyT) + ct(r.coachT, r.callT, 'T') + '</span><span class="pill CT">' + CM.esc(tC.tag) + ' CT · ' + CM.esc(r.planC) + ' · ' + buyTxt(r.buyC) + ct(r.coachC, r.callC, 'CT') + '</span>';
    this.feed = []; this.el.feed.innerHTML = '';
    if (this.ut >= 0) {
      var mineC = r.tI === this.ut ? r.coachT : r.coachC, side = r.tI === this.ut ? 'T' : 'CT', call = r.tI === this.ut ? r.callT : r.callC;
      if (this._lastCoach == null) this._lastCoach = 'normal';
      if (mineC !== this._lastCoach || call) this.addFeed('<b class="' + side + '">Coach</b> <i>' + (call ? (side === 'T' ? '¡Vamos a ' + call + '!' : '¡Reforzad ' + call + '!') : '') + (mineC !== this._lastCoach ? (call ? ' · ' : '') + CM.esc(CM.COACH[mineC].n) : '') + '</i>');
      this._lastCoach = mineC; this.updateCoachBtn();
    }
    if (r.r === ((this.M && this.M.mr) || CM.ENG.MR) + 1) this.showBanner('Cambio de lado', 'Descanso');
    this.updateFollowChip && this.updateFollowChip();
    this.updateScore(); this.dirty = true;
  };
  function buyTxt(k) { return { pistol: 'Pistolas', eco: 'Eco', force: 'Forzada', full: 'Compra completa' }[k] || k; }

  VP.setFollow = function (pid) {
    this.followPid = pid || null; this._fdead = 0;
    if (pid && this.cam.z < 2.6) { this._fz = 2.6; } // acerca la cámara al empezar a seguir
    this.updateFollowChip(); this.dirty = true;
  };
  VP.followAgent = function () { // agente al que se sigue en esta ronda (o null)
    if (!this.followPid || !this.rd) return null;
    for (var i = 0; i < this.rd.agents.length; i++) if (this.rd.agents[i].pid === this.followPid) return this.rd.agents[i];
    return null;
  };
  VP.updateFollowChip = function () {
    var a = this.followAgent(), b = this.el.follow;
    if (!a) { b.hidden = true; return; }
    b.hidden = false; b.className = 'vw-follow ' + (this.rd.tI === a.ti ? 'T' : 'CT');
    b.innerHTML = CM.ic('eye', 'sm') + '<span>Siguiendo a <b>' + CM.esc(a.nick) + '</b></span><em>Dejar de seguir</em>';
  };
  // mueve la cámara suavemente hacia el jugador seguido; si muere, pasa a un compañero vivo (como el espectador de CS)
  VP.followCam = function (F, dt) {
    var a = this.followAgent(); if (!a) { if (this.followPid && this.rd) { this.followPid = null; this.updateFollowChip(); } return; }
    var A = F.a.a, B = F.b.a, k = a.id * 6;
    if (!(A[k + 4] & 1)) {
      this._fdead = (this._fdead || 0) + dt;
      if (this._fdead > 1.2) { // tras un momento, salta al compañero vivo más cercano
        var best = null, bd = 1e9;
        this.rd.agents.forEach(function (o) { var q = o.id * 6; if (o.ti !== a.ti || !(A[q + 4] & 1)) return; var d = Math.hypot(A[q] - A[k], A[q + 1] - A[k + 1]); if (d < bd) { bd = d; best = o; } });
        if (best) { this.followPid = best.pid; this._fdead = 0; this.updateFollowChip(); }
      }
      return;
    }
    var x = A[k] + (B[k] - A[k]) * F.al + 0.5, y = A[k + 1] + (B[k + 1] - A[k + 1]) * F.al + 0.5, cam = this.cam;
    if (this._fz) { var cz = cam.z; cam.z = cz + (this._fz - cz) * Math.min(1, dt * 6); if (Math.abs(cam.z - this._fz) < 0.02) { cam.z = this._fz; this._fz = 0; } }
    var s = cam.scale(), tx = cam.cv.clientWidth / 2 - x * s, ty = cam.cv.clientHeight / 2 - y * s, f = Math.min(1, dt * 7);
    cam.ox += (tx - cam.ox) * f; cam.oy += (ty - cam.oy) * f; cam.clamp();
  };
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
      else if (e.k === 'call') self.calls[e.a] = { c: e.c, n: e.n, t: self.t };
      else if (e.k === 'fire') { self.fires.push({ x: e.x, y: e.y, from: e.t, until: e.t + e.dur }); loud && CM.SFX && CM.SFX.fire(); }
      else if (e.k === 'kill') {
        var A = r.agents[e.a], B = r.agents[e.b];
        self.kd[A.pid] && self.kd[A.pid][0]++; self.kd[B.pid] && self.kd[B.pid][1]++;
        // como el feed de CS: arma (o icono de HE/fuego), headshot y, si el que muere estaba cegado, el ojo tachado
        var how = e.n === 'he' ? KI.he + 'HE' : e.n === 'molo' ? KI.fire + 'Molotov' : CM.WEAPONS[e.w].n;
        self.addFeed('<b class="' + A.side + '">' + CM.esc(A.nick) + '</b> <i>' + how + '</i>' + (e.hs ? KI.hs : '') + (e.bl ? KI.bl : '') + ' <b class="' + B.side + '">' + CM.esc(B.nick) + '</b>');
        var kb = e.b * 6; self.drops.push({ x: f.a[kb] + 0.6, y: f.a[kb + 1] + 0.3, w: f.a[kb + 5] });
      } else if (e.k === 'grab') {
        if (e.w) {
          // el arma recogida sale del suelo y la que llevaba queda en su lugar
          var bi = -1, bd2 = 2.5;
          self.drops.forEach(function (d, di) { var dd = Math.hypot(d.x - 0.6 - e.x, d.y - 0.3 - e.y); if (d.w === e.w && dd < bd2) { bd2 = dd; bi = di; } });
          if (bi >= 0) self.drops.splice(bi, 1);
          if (e.d) self.drops.push({ x: e.x + 0.6, y: e.y + 0.3, w: e.d });
        }
        self.calls[e.a] = { c: 'grab', t: self.t };
      } else if (e.k === 'throw') self.fx.push({ k: 'throw', x0: e.fx, y0: e.fy, x1: e.x, y1: e.y, n: e.n, t: self.t, ttl: e.pop - e.t });
      else if (e.k === 'smoke') { self.smokes.push({ x: e.x, y: e.y, until: e.t + e.dur, from: e.t }); loud && CM.SFX && CM.SFX.smoke(); }
      else if (e.k === 'flash') { self.fx.push({ k: 'flash', x: e.x, y: e.y, t: self.t, ttl: 0.5 }); loud && CM.SFX && CM.SFX.flash(); }
      else if (e.k === 'he') { self.fx.push({ k: 'he', x: e.x, y: e.y, t: self.t, ttl: 0.5 }); loud && CM.SFX && CM.SFX.he(); }
      else if (e.k === 'plant') { self.addFeed('<b class="T">' + CM.esc(r.agents[e.a].nick) + '</b> planta la bomba en ' + e.site); self.showBanner('Bomba plantada en ' + e.site, '', 'T'); CM.SFX && CM.SFX.plant(); }
      else if (e.k === 'defstart') self.addFeed('<b class="CT">' + CM.esc(r.agents[e.a].nick) + '</b> empieza a desactivar ' + (e.kit ? '(con kit: ' + CM.ENG.DEFK + ' s)' : '(sin kit: ' + CM.ENG.DEF + ' s)'));
      else if (e.k === 'defuse' && (CM.SFX && CM.SFX.defuse(), true)) self.addFeed('<b class="CT">' + CM.esc(r.agents[e.a].nick) + '</b> desactiva la bomba');
      else if (e.k === 'boom') { self.fx.push({ k: 'boom', t: self.t, ttl: 1 }); CM.SFX && CM.SFX.boom(); }
    });
  };
  // iconos del feed de bajas (SVG en línea, sin imágenes externas)
  var KI = {
    hs: '<svg class="ki ki-hs" viewBox="0 0 16 16" aria-label="headshot"><path d="M8 1.2a5 5 0 0 0-5 5c0 1.8.9 2.9 1.7 3.6v1.7h6.6V9.8c.8-.7 1.7-1.8 1.7-3.6a5 5 0 0 0-5-5z" fill="currentColor"/><rect x="5" y="12.2" width="6" height="2.8" rx=".7" fill="currentColor"/><circle cx="5.9" cy="6.6" r="1.25" fill="#141a22"/><circle cx="10.1" cy="6.6" r="1.25" fill="#141a22"/><circle cx="9.4" cy="3.6" r="1.1" fill="#ff4a4a"/></svg>',
    bl: '<svg class="ki ki-bl" viewBox="0 0 16 16" aria-label="cegado"><path d="M1.4 8S3.8 3.9 8 3.9 14.6 8 14.6 8 12.2 12.1 8 12.1 1.4 8 1.4 8z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="8" r="2.1" fill="currentColor"/><path d="M2.3 2.3l11.4 11.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    he: '<svg class="ki ki-he" viewBox="0 0 16 16" aria-label="granada"><circle cx="7.4" cy="10" r="4.6" fill="currentColor"/><rect x="5.6" y="3.4" width="3.6" height="2.6" rx=".5" fill="currentColor"/><path d="M9.2 4.2h2.6c.7 0 1.2.5 1.2 1.2v1.4" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5 9.3h4.8M5 11.2h4.8" stroke="#141a22" stroke-width=".8"/></svg>',
    fire: '<svg class="ki ki-fire" viewBox="0 0 16 16" aria-label="fuego"><path d="M8 .9c.6 2.4 4.3 4.2 4.3 8.2A4.3 4.3 0 0 1 8 13.4a4.3 4.3 0 0 1-4.3-4.3c0-1.8.9-3 1.8-3.8.1 1.3.7 2.2 1.6 2.7C6.6 5.8 7 3.2 8 .9z" fill="#ff7a1f"/><path d="M8 7c.3 1.2 2.1 2 2.1 3.9A2.1 2.1 0 0 1 8 13a2.1 2.1 0 0 1-2.1-2.1c0-1 .6-1.6 1.1-2 .1.6.4 1 .8 1.2C7.6 9.1 7.6 8 8 7z" fill="#ffd34a"/></svg>'
  };
  CM.Viewer.KI = KI;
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
    var now = performance.now(), fdt = Math.min(0.1, (now - (this._fl || now)) / 1000); this._fl = now;
    if (this.followPid) this.followCam(this.frameAt(), fdt || 0.016);
    var s = cam.scale(); c.setTransform(dpr * s, 0, 0, dpr * s, dpr * cam.ox, dpr * cam.oy);
    var img = CM.mapImage(def, 24, true); c.imageSmoothingEnabled = true; c.drawImage(img, 0, 0, def.w, def.h);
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
    this.drops.forEach(function (d, di) { if (CM.WEAPONS[d.w]) CM.drawGun(c, d.w, d.x, d.y, ((di * 2.39) % 6.28), 0.9, true); });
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
    // textos (nombres, avisos) en píxeles de pantalla: con tamaños de letra diminutos en unidades del mapa,
    // Safari en iPhone redondea la fuente hacia arriba y el texto se descoloca respecto a su fondo
    function screenText(t, wx, wy, px, bubble) {
      c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      var sx = wx * s + cam.ox, sy = wy * s + cam.oy;
      c.font = (bubble ? '700 ' : '600 ') + px + 'px system-ui,-apple-system,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      var tw = c.measureText(t).width, h = px + 4;
      if (bubble) { c.fillStyle = 'rgba(255,255,255,.92)'; c.beginPath(); if (c.roundRect) c.roundRect(sx - tw / 2 - 4, sy - h, tw + 8, h, 4); else c.rect(sx - tw / 2 - 4, sy - h, tw + 8, h); c.fill(); c.fillStyle = '#111'; c.fillText(t, sx, sy - 4); }
      else { c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(t, sx, sy - 3); c.fillStyle = '#fff'; c.fillText(t, sx, sy - 3); }
      c.restore();
    }
    // bocadillo de lo que dice un jugador: arriba a la derecha, en diagonal, con un piquito hacia él (no tapa el nombre ni la vida)
    function bubbleText(t, wx, wy, rad) {
      c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      var sx = wx * s + cam.ox, sy = wy * s + cam.oy, r = Math.max(5, rad * s);
      c.font = '700 11px system-ui,-apple-system,sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      var tw = c.measureText(t).width, h = 15, bw = tw + 10, by = sy - r - 26; // by = borde inferior del bocadillo
      // en diagonal arriba a la derecha; si no cabe en pantalla, arriba a la izquierda
      var left = sx + r + 12 + bw > c.canvas.width / dpr - 2, bx = left ? sx - r - 12 - bw : sx + r + 12;
      var tx = left ? bx + bw - 3 : bx + 3, tipx = left ? sx - r * 0.7 - 2 : sx + r * 0.7 + 2;
      c.fillStyle = 'rgba(255,255,255,.93)'; c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1;
      c.beginPath(); if (c.roundRect) c.roundRect(bx, by - h, bw, h, 4); else c.rect(bx, by - h, bw, h); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(tx, by - 1); c.lineTo(left ? tx - 8 : tx + 8, by - 1); c.lineTo(tipx, sy - r * 0.7 - 2); c.closePath(); c.fill(); // piquito
      c.fillStyle = '#111'; c.fillText(t, bx + 5, by - 4);
      c.restore();
    }
    if (this.zones) { // nombres de zonas: texto fino en pantalla (se pueden ocultar con el botón del mapa)
      c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      var zpx = Math.round(CM.clamp(7 + cam.z * 1.6, 8, 13));
      c.font = '700 ' + zpx + 'px "Barlow Condensed",system-ui,sans-serif';
      (def.labels || []).forEach(function (l) { if (l[3]) return; var zx = (l[1] + 0.5) * s + cam.ox, zy = (l[2] + 0.5) * s + cam.oy; var t = l[0].toUpperCase();
        c.globalAlpha = 0.85; c.lineWidth = 3; c.strokeStyle = 'rgba(20,16,10,.7)'; c.strokeText(t, zx, zy); c.fillStyle = 'rgba(255,255,255,.88)'; c.fillText(t, zx, zy); });
      c.globalAlpha = 1; c.restore();
    }
    if (cam.z > 2.2) this.drops.forEach(function (d) { if (CM.WEAPONS[d.w]) screenText(CM.WEAPONS[d.w].n, d.x, d.y - 0.35, 10, false); });
    for (i = 0; i < n; i++) {
      p = P[i]; if (!(p.fl & 1)) continue;
      var A2 = r.agents[i], col = COL[A2.side], user = A2.ti === this.ut, under = p.fl & 256;
      c.globalAlpha = under ? 0.4 : 1; // por debajo del puente: se intuye bajo el tablero
      // cono de visión
      c.fillStyle = A2.side === 'T' ? 'rgba(240,168,48,.13)' : 'rgba(90,169,255,.13)';
      c.beginPath(); c.moveTo(p.x, p.y); c.arc(p.x, p.y, 4.5 * Math.min(u, 1.3), p.ang - Math.PI / 4, p.ang + Math.PI / 4); c.closePath(); c.fill();
      c.globalAlpha = under ? 0.4 : (p.fl & 64) ? 0.7 : 1;
      c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, 0.62 * u, 0, 7); c.fill(); c.globalAlpha = under ? 0.4 : 1;
      if (p.fl & 64) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 0.08; c.setLineDash([0.2, 0.2]); c.beginPath(); c.arc(p.x, p.y, 0.85 * u, 0, 7); c.stroke(); c.setLineDash([]); }
      c.lineWidth = 0.14 * u; c.strokeStyle = user ? '#ffffff' : 'rgba(0,0,0,.6)'; c.stroke();
      if (A2.pid === this.followPid) { c.strokeStyle = '#ffd23a'; c.lineWidth = 0.12; c.setLineDash([0.35, 0.22]); c.beginPath(); c.arc(p.x, p.y, 1.15 * u, fa.t * 1.5, fa.t * 1.5 + 6.2832); c.stroke(); c.setLineDash([]); }
      CM.drawGun(c, p.w, p.x, p.y, p.ang, u);
      if (p.fl & 16) { c.fillStyle = '#ff3b30'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 0.06; c.fillRect(p.x - 0.95 * u, p.y - 0.15 * u, 0.36 * u, 0.3 * u); c.strokeRect(p.x - 0.95 * u, p.y - 0.15 * u, 0.36 * u, 0.3 * u); }
      if (p.fl & 8) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(p.x, p.y, 0.9 * u, 0, 7); c.fill(); }
      // plantar (3,2 s) o desactivar (10 s; 5 s con kit): anillo con el progreso real y los segundos que faltan
      var actK = p.fl & 2 ? 'p' : p.fl & 4 ? 'd' : '', AT = this.actT || (this.actT = {});
      if (!actK) delete AT[i]; else if (!AT[i] || AT[i].k !== actK || AT[i].t > fa.t) AT[i] = { k: actK, t: fa.t };
      if (actK) {
        var EG = CM.ENG, dur = actK === 'p' ? EG.PLANT : (p.fl & 512 ? EG.DEFK : EG.DEF), fr2 = CM.clamp((fa.t - AT[i].t) / dur, 0, 1);
        c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 0.16 * u; c.beginPath(); c.arc(p.x, p.y, 1.1 * u, 0, 6.2832); c.stroke();
        c.strokeStyle = actK === 'p' ? '#ff3b30' : '#5aa9ff'; c.lineWidth = 0.14 * u; c.beginPath(); c.arc(p.x, p.y, 1.1 * u, -Math.PI / 2, -Math.PI / 2 + fr2 * 6.2832); c.stroke();
        screenText(Math.max(0, dur - (fa.t - AT[i].t)).toFixed(1).replace('.', ',') + ' s', p.x, p.y + 2.1 * u, 11, true);
      }
      if ((p.fl & 512) && cam.z > 1.4) { c.fillStyle = '#47d18c'; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 0.05; c.fillRect(p.x + 0.55 * u, p.y + 0.3 * u, 0.34 * u, 0.26 * u); c.strokeRect(p.x + 0.55 * u, p.y + 0.3 * u, 0.34 * u, 0.26 * u); } // kit de desactivación
      var call = this.calls[i];
      if (call && this.t - call.t < 1.8) {
        var txt = { trade: '¡Voy!', fallback: '¡Atrás!', peek: 'Asomo', retreat: 'Herido', save: 'Salvo', go: '¡Que desactiva!', rotate: 'Roto', retake: '¡Entramos!', grab: 'Recojo', nade: { flash: '¡Flash!', molo: '¡Molo!', he: '¡Granada!', smoke: '¡Humo a la bomba!' }[call.n] }[call.c] || '';
        bubbleText(txt, p.x, p.y, 0.62 * u);
      }
      // nombre y, justo debajo, la barra de vida (en píxeles de pantalla, por encima del jugador para no tapar el arma)
      var hx = p.x * s + cam.ox, hy = (p.y - 0.78 * u) * s + cam.oy;
      if (this.labels) screenText(A2.nick, p.x, p.y - 0.78 * u - 7 / s, 11, false);
      c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(hx - 14, hy - 5, 28, 4);
      c.fillStyle = p.hp > 50 ? '#4cd964' : p.hp > 20 ? '#ffcc00' : '#ff3b30'; c.fillRect(hx - 13.5, hy - 4.5, 27 * p.hp / 100, 3);
      c.restore();
    }
    c.globalAlpha = 1;
    // reloj
    var tl = bs[0] === 2 ? bs[3] : Math.max(0, ((this.M && this.M.def && this.M.def.rt) || CM.ENG.RT) - fa.t), mm = Math.floor(tl / 60), ss = Math.floor(tl % 60);
    this.el.clock.innerHTML = (bs[0] === 2 ? '<b class="bomb">' + CM.ic('bomb', 'sm') : '<b>') + mm + ':' + (ss < 10 ? '0' : '') + ss + '</b>';
  };

  VP.drawPanels = function () {
    if (!this.rd) return;
    var r = this.rd, M = this.M, self = this, F = this.frameAt();
    [0, 1].forEach(function (ti) {
      var tm = M.teams[ti], side = r.tI === ti ? 'T' : 'CT';
      var rows = r.agents.filter(function (a) { return a.ti === ti; }).map(function (a) {
        var k = a.id * 6, hp = F.a.a[k + 3], alive = F.a.a[k + 4] & 1, w = F.a.a[k + 5], kd = self.kd[a.pid] || [0, 0];
        return '<div class="pr ' + (alive ? '' : 'dead') + (a.pid === self.followPid ? ' fol' : '') + '" data-pid="' + CM.esc(a.pid) + '" role="button" tabindex="0"><span class="nk">' + CM.esc(a.nick) + '</span><span class="hpb"><i class="' + side + '" style="width:' + hp + '%"></i></span>' +
          '<span class="wp">' + (CM.WEAPONS[w] ? CM.WEAPONS[w].n : '') + (a.arm0 === 2 ? ' · casco' : a.arm0 ? ' · chaleco' : '') + '</span><span class="mn">' + CM.fmt(a.money0) + '$</span><span class="kd">' + kd[0] + '/' + kd[1] + '</span></div>';
      }).join('');
      self.el['t' + ti].innerHTML = '<div class="tlh ' + side + '"><i style="background:' + tm.color + '"></i>' + CM.esc(tm.name) + ' <small>' + side + '</small></div>' + rows;
    });
  };

  VP.finishNow = function () {
    if (this.closed) return; if (!this.opts.test && !this.opts.replay) this.M.simulateRest(); this.finish();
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
