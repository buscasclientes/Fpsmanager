/* Motor de partido 2D.
   - Rejilla con pathfinding (Dijkstra cacheado por destino) y línea de visión (Bresenham + humos).
   - Agentes con orientación y campo de visión de 90º; giro, fijación, reacción y fuego por cadencia.
   - Skills: PUN (fallo/HS), CTL (retroceso/distancia), RAP (giro/primer disparo), DET (vida baja/fijación),
     PER (flancos), MOV (evasión), LEC (elección de objetivo, HS con armas lentas), EQP (fuego cruzado).
   - Economía, compras, bomba, humos/flash/HE, rotaciones CT y decisiones del "default" T.
   Se puede ejecutar sin pantalla (simulación rápida) o grabando fotogramas para el visor. */
(function (G) {
  var CM = G.CM;
  var DT = 0.1, RT = 115, BT = 40, PLANT = 3.2, DEF = 10, DEFK = 5, CELLU = 70, FOV = Math.PI / 4, VIS = 60;
  var ENG = CM.ENG = { DT: DT, RT: RT, BT: BT, PLANT: PLANT, DEF: DEF, DEFK: DEFK, MR: 15, MAXMONEY: 16000 }; // tiempos reales de CS: bomba 40 s, plantar 3,2 s, desactivar 10 s (5 s con kit)
  // Azar: ajustable. playerDay/teamDay = desviación de la forma por partido; round = por ronda;
  // hot/cold = prob. de ronda inspirada/mala; lucky = prob. de tiro con suerte; compress = cuánto se acercan los niveles al centro.
  var RNG = CM.RNG = { playerDay: 0.07, teamDay: 0.05, round: 0.07, hot: 0.05, cold: 0.05, lucky: 0.025, react: 0.12, compress: 0.85, center: 55 };

  // ------------------------------------------------------------------ mapa
  CM.compileMap = function (def) {
    if (def._c) return def._c;
    var w = def.w, h = def.h, g = new Uint8Array(w * h);
    function fill(r, v) { for (var y = r[1]; y < r[1] + r[3]; y++) for (var x = r[0]; x < r[0] + r[2]; x++) g[y * w + x] = v; }
    if (def.grid) def.grid.forEach(function (row, y) { for (var x = 0; x < w; x++) g[y * w + x] = row.charAt(x) === '.' ? 1 : 0; });
    (def.carve || []).forEach(function (r) { fill(r, 1); });
    (def.blocks || []).forEach(function (r) { fill(r, 0); });
    // cobertura baja (repisas, barandillas, bordes de rampa): no se puede pisar, pero se ve y se dispara por encima
    (def.low || []).forEach(function (o) { fill(o.r, 2); });
    // pasos por debajo de un puente (dos alturas): enlaces entre dos celdas que no se tocan en planta
    var link = {};
    (def.links || []).forEach(function (L) {
      var i = L.a[1] * w + L.a[0], j = L.b[1] * w + L.b[0], c = L.c || Math.round(Math.hypot(L.a[0] - L.b[0], L.a[1] - L.b[1]) * 10);
      (link[i] = link[i] || []).push([j, c]); (link[j] = link[j] || []).push([i, c]);
    });
    // alturas por celda (capa 'alt' del mapa); sin capa, todo a la misma altura y la visión no cambia
    var hz = null;
    if (def.alt) {
      hz = new Float32Array(w * h);
      def.alt.forEach(function (row, y) { for (var x = 0; x < w; x++) { var ch = row.charCodeAt(x) - 48; hz[y * w + x] = ch >= 0 && ch <= 9 ? ch : 0; } });
    }
    var m = { def: def, w: w, h: h, g: g, fields: {}, link: link, hz: hz, eye: def.eye || 2.5 };
    Object.defineProperty(def, '_c', { value: m, enumerable: false, writable: true });
    return m;
  };
  function fl(m, x, y) { return x >= 0 && y >= 0 && x < m.w && y < m.h && m.g[y * m.w + x] === 1; }
  function see(m, x, y) { return x >= 0 && y >= 0 && x < m.w && y < m.h && m.g[y * m.w + x] !== 0; }
  CM.isFloor = fl; CM.isSeeThrough = see;
  var NB = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]];

  CM.field = function (m, tx, ty) {
    var key = tx * 1000 + ty, f = m.fields[key];
    if (f) return f;
    var n = m.w * m.h, dist = new Int32Array(n), i;
    for (i = 0; i < n; i++) dist[i] = 1e9;
    var heap = [];
    function push(d, i) { heap.push([d, i]); var k = heap.length - 1; while (k > 0) { var p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; var t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; } }
    function pop() {
      var top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last; var k = 0;
        for (;;) { var l = 2 * k + 1, r = l + 1, s = k; if (l < heap.length && heap[l][0] < heap[s][0]) s = l; if (r < heap.length && heap[r][0] < heap[s][0]) s = r; if (s === k) break; var t = heap[s]; heap[s] = heap[k]; heap[k] = t; k = s; }
      }
      return top;
    }
    if (!fl(m, tx, ty)) { m.fields[key] = dist; return dist; }
    var s = ty * m.w + tx; dist[s] = 0; push(0, s);
    while (heap.length) {
      var it = pop(), d = it[0], idx = it[1];
      if (d > dist[idx]) continue;
      var x = idx % m.w, y = (idx / m.w) | 0;
      for (var k = 0; k < 8; k++) {
        var nx = x + NB[k][0], ny = y + NB[k][1];
        if (!fl(m, nx, ny)) continue;
        if (k >= 4 && (!fl(m, nx, y) || !fl(m, x, ny))) continue;
        var nd = d + NB[k][2], j = ny * m.w + nx;
        if (nd < dist[j]) { dist[j] = nd; push(nd, j); }
      }
      var L = m.link[idx];
      if (L) for (var q = 0; q < L.length; q++) { var nd2 = d + L[q][1]; if (nd2 < dist[L[q][0]]) { dist[L[q][0]] = nd2; push(nd2, L[q][0]); } }
    }
    m.fields[key] = dist; return dist;
  };
  CM.pathDist = function (m, ax, ay, bx, by) {
    var f = CM.field(m, bx | 0, by | 0), x = ax | 0, y = ay | 0, v = f[y * m.w + x];
    if (v < 1e9 || fl(m, x, y)) return v;
    // fuera del suelo (p. ej. cruzando por debajo de un puente): la celda transitable más cercana
    for (var r = 1; r <= 3; r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      if (fl(m, x + dx, y + dy)) { var c = f[(y + dy) * m.w + x + dx] + r * 10; if (c < v) v = c; }
    }
    return v;
  };

  function segHitsSmoke(x0, y0, x1, y1, s) {
    var dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy, t = L ? ((s.x - x0) * dx + (s.y - y0) * dy) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var px = x0 + t * dx - s.x, py = y0 + t * dy - s.y;
    return px * px + py * py < s.r * s.r;
  }
  function los(m, ax, ay, bx, by, smokes) {
    // simétrica: siempre se traza en el mismo sentido
    if ((ax | 0) > (bx | 0) || ((ax | 0) === (bx | 0) && (ay | 0) > (by | 0))) { var tx = ax, ty = ay; ax = bx; ay = by; bx = tx; by = ty; }
    var x0 = ax | 0, y0 = ay | 0, x1 = bx | 0, y1 = by | 0;
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
    // alturas: la línea va de los ojos de uno a los del otro; si el terreno de una celda intermedia queda por encima, tapa
    var hz = m.hz, N = dx > -dy ? dx : -dy, ha = 0, hb = 0, step = 0;
    if (hz) { ha = hz[y0 * m.w + x0] + m.eye; hb = hz[y1 * m.w + x1] + m.eye; }
    for (;;) {
      if (!see(m, x0, y0)) return false;
      if (x0 === x1 && y0 === y1) break;
      if (hz && step > 0 && hz[y0 * m.w + x0] > ha + (hb - ha) * step / N + 0.05) return false;
      step++;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    if (smokes) for (var i = 0; i < smokes.length; i++) if (segHitsSmoke(ax, ay, bx, by, smokes[i])) return false;
    return true;
  }
  CM.los = los;

  function clearLine(m, x0, y0, x1, y1) {
    var d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 0.25);
    for (var i = 1; i <= n; i++) {
      var x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      if (!fl(m, x | 0, y | 0) || !fl(m, (x + 0.3) | 0, y | 0) || !fl(m, (x - 0.3) | 0, y | 0) || !fl(m, x | 0, (y + 0.3) | 0) || !fl(m, x | 0, (y - 0.3) | 0)) return false;
    }
    return true;
  }
  function inFire(fires, x, y) { if (!fires) return false; for (var i = 0; i < fires.length; i++) { var f = fires[i]; if ((x - f.x) * (x - f.x) + (y - f.y) * (y - f.y) < f.r * f.r) return true; } return false; }
  CM._moveAlong = function (m, a, tx, ty, dist, fires) { return moveAlong(m, a, tx, ty, dist, fires); };
  function moveAlong(m, a, tx, ty, dist, fires) {
    var f = CM.field(m, tx, ty), w = m.w, guard = 0;
    while (dist > 1e-4 && guard++ < 8) {
      // cruzando por debajo de un puente: seguir recto hasta la salida
      if (a.under) {
        var ux = a.under[0] + 0.5, uy = a.under[1] + 0.5, udx = ux - a.x, udy = uy - a.y, ud = Math.sqrt(udx * udx + udy * udy);
        if (ud > 1e-6) a.face = Math.atan2(udy, udx);
        if (ud <= dist) { a.x = ux; a.y = uy; dist -= ud; a.under = null; continue; }
        a.x += udx / ud * dist; a.y += udy / ud * dist; return false;
      }
      var cx = a.x | 0, cy = a.y | 0, cur = f[cy * w + cx], gx, gy;
      if (cur === 0) { gx = tx + 0.5; gy = ty + 0.5; }
      else {
        var best = cur, bx = -1, by = -1;
        for (var k = 0; k < 8; k++) {
          var nx = cx + NB[k][0], ny = cy + NB[k][1];
          if (!fl(m, nx, ny)) continue;
          if (k >= 4 && (!fl(m, nx, cy) || !fl(m, cx, ny))) continue;
          var v = f[ny * w + nx]; if (v < best) { best = v; bx = nx; by = ny; }
        }
        var LK = m.link[cy * w + cx];
        if (LK) for (var q = 0; q < LK.length; q++) if (f[LK[q][0]] < best) { best = f[LK[q][0]]; bx = -2; by = LK[q][0]; }
        if (bx === -2) { a.under = [by % w, (by / w) | 0]; continue; }
        if (bx < 0) return true;
        if (fires && inFire(fires, bx + 0.5, by + 0.5) && !inFire(fires, a.x, a.y)) { a.blocked = true; return false; }
        gx = bx + 0.5; gy = by + 0.5;
      }
      // suavizado: apuntar al punto más lejano del camino con línea recta libre (evita el zigzag de la rejilla)
      if (cur !== 0) {
        var lx = gx - 0.5, ly = gy - 0.5;
        for (var la = 0; la < 4; la++) {
          var cv = f[ly * w + lx]; if (cv === 0) break;
          var nbx = -1, nby = -1, nb = cv;
          for (var k2 = 0; k2 < 8; k2++) { var px = lx + NB[k2][0], py = ly + NB[k2][1]; if (!fl(m, px, py) || (k2 >= 4 && (!fl(m, px, ly) || !fl(m, lx, py)))) continue; if (f[py * w + px] < nb) { nb = f[py * w + px]; nbx = px; nby = py; } }
          if (nbx < 0 || (fires && inFire(fires, nbx + 0.5, nby + 0.5))) break;
          if (!clearLine(m, a.x, a.y, nbx + 0.5, nby + 0.5)) break;
          lx = nbx; ly = nby; gx = lx + 0.5; gy = ly + 0.5;
        }
      }
      var dx = gx - a.x, dy = gy - a.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1e-6) { if (cur === 0) return true; a.x = gx + 1e-3; continue; }
      a.face = Math.atan2(dy, dx);
      if (d <= dist) { a.x = gx; a.y = gy; dist -= d; if (cur === 0) return true; }
      else { a.x += dx / d * dist; a.y += dy / d * dist; dist = 0; }
    }
    return false;
  }

  function inRect(r, x, y) { return x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3]; }
  function floorCellsIn(m, r) {
    var out = []; for (var y = r[1]; y < r[1] + r[3]; y++) for (var x = r[0]; x < r[0] + r[2]; x++) if (fl(m, x, y)) out.push([x, y]); return out;
  }
  function jitter(m, p, rad) {
    for (var i = 0; i < 12; i++) {
      var x = p[0] + CM.ri(-rad, rad), y = p[1] + CM.ri(-rad, rad);
      if (fl(m, x, y) && CM.pathDist(m, x, y, p[0], p[1]) < rad * 14 + 10) return [x, y];
    }
    return [p[0], p[1]];
  }
  CM.siteOfPoint = function (def, x, y) {
    for (var s in def.sites) if (inRect(def.sites[s], x, y)) return s; return null;
  };

  // ------------------------------------------------------------------ tácticas predefinidas
  // Plan: {id,name,side,buy,dyn,site,w,players:[{wps:[{p:[x,y],k:'move'|'wait'|'sync'|'hold',t,until,look,nade}]}x5]}
  // rol principal del jugador (primer rasgo de rol: entry, awper, support, lurker, anchor, igl, rifler)
  CM.roleOf = function (p) { var r = (p && p.traits || []).filter(function (k) { return CM.TRAITS[k] && CM.TRAITS[k].role; }); return r[0] || null; };
  // huecos de un plan T predefinido según el rol (slot -> índice de jugador). Presets: huecos 0-2 por la ruta principal (0 abre, 1 flashea), 3-4 por la secundaria.
  // Las tácticas propias no se tocan: cada hueco es el jugador que elegiste en el editor.
  CM.roleOrderT = function (players, eco, n) {
    n = n || 5; var order = [], used = {}; for (var o0 = 0; o0 < n; o0++) order.push(null);
    function put(slot, i) { if (slot === 4 && n < 5) slot = n >= 4 ? n - 1 : -1; if (slot < 0 || slot >= n) return; if (i >= 0 && order[slot] == null && !used[i]) { order[slot] = i; used[i] = 1; } }
    function find(fn) { for (var i = 0; i < players.length; i++) if (!used[i] && fn(players[i], i)) return i; return -1; }
    put(0, find(function (p) { return CM.roleOf(p) === 'entry'; }));
    put(4, find(function (p) { return CM.roleOf(p) === 'lurker'; }));
    put(2, find(function (p, i) { return CM.roleOf(p) === 'awper' || (eco && eco[i] && eco[i].prim === 'awp'); }));
    put(1, find(function (p) { return CM.roleOf(p) === 'support'; }));
    for (var s = 0, i = 0; s < n; s++) if (order[s] == null) { while (used[i]) i++; order[s] = i; used[i] = 1; }
    return order;
  };
  // tras plantar (T): 'map' posiciones post-plant del mapa · 'bomb' fuego cruzado pegados a la bomba · 'own' tus puntos finales (tácticas propias)
  CM.POSTPLANT = { map: 'Posiciones del mapa', bomb: 'Cerca de la bomba', own: 'Mis puntos finales' };
  // retake (CT): 'rush' cada uno a la bomba · 'group' reagruparse y entrar juntos · 'save' salvar en inferioridad clara
  CM.RETAKE = { rush: 'Cada uno a la bomba', group: 'Reagrupar y entrar juntos', save: 'Salvar si van perdiendo' };
  CM.postOf = function (plan) { return CM.POSTPLANT[plan && plan.post] ? plan.post : (plan && plan.custom ? 'own' : 'map'); };
  CM.retakeOf = function (plan) { return CM.RETAKE[plan && plan.retake] ? plan.retake : 'rush'; };
  CM.presetPlans = function (def, n) {
    n = n || 5; if (def.mode === 'aim') return aimPlans(def);
    var P = def.pts, T = [], C = [];
    // con equipos pequeños (2v2, 3v3) se reparte igual: la mayoría por la ruta principal y el resto por la secundaria
    var nMain = n >= 5 ? 3 : Math.max(1, Math.round(n * 0.6)), nRush = n >= 5 ? 4 : Math.max(1, n - 1), nSplit = n >= 5 ? 2 : Math.max(1, Math.round(n * 0.4));
    function wp(name, k, extra) { var o = { p: P[name].slice(), k: k || 'move' }; if (extra) for (var e in extra) o[e] = extra[e]; return o; }
    function routeWps(route, syncIdx, waitUntil) {
      return route.map(function (n, i) {
        var last = i === route.length - 1;
        if (last) return wp(n, 'hold', { site: 1 });
        if (i === syncIdx) return wp(n, 'sync');
        if (waitUntil && i === syncIdx - 1) return wp(n, 'wait', { until: waitUntil });
        return wp(n);
      });
    }
    ['A', 'B'].forEach(function (s) {
      var R = def.routes[s];
      function rt(i) { return R[i % R.length]; }
      // Ejecución: 3 por la ruta principal, 2 por la secundaria, se sincronizan antes de entrar
      var ex = { id: 'exec' + s, name: 'Ejecución ' + s, side: 'T', buy: 'full', site: s, w: 1, players: [] };
      for (var i = 0; i < 5; i++) {
        var r = rt(i < nMain ? 0 : 1), w = routeWps(r, r.length - 2);
        var syn = w[r.length - 2];
        if (i === 0) syn.nade = { k: 'smoke', p: def.smokes[s][0].slice() };
        if (i === 3) syn.nade = { k: 'smoke', p: def.smokes[s][1 % def.smokes[s].length].slice() };
        if (i === 1 || i === 4) syn.nade = { k: 'flash', p: P[s].slice() };
        if (i === 2) syn.nade = { k: 'molo', p: P[def.ct[s][0][0]].slice() };
        ex.players.push({ wps: w });
      }
      // al cruzar mid, el primero que pase por el punto tira el humo a mid doors
      if (def.midSmoke) ex.players.some(function (pl) { var w = pl.wps.filter(function (q) { return q.p[0] === P[def.midSmoke.at][0] && q.p[1] === P[def.midSmoke.at][1] && q.k === 'move'; })[0]; if (w && !w.nade) { w.nade = { k: 'smoke', p: def.midSmoke.p.slice() }; return true; } });
      T.push(ex);
      var rush = { id: 'rush' + s, name: 'Rush ' + s, side: 'T', buy: 'any', site: s, w: 0.6, players: [] };
      for (i = 0; i < 5; i++) { r = rt(i < nRush ? 0 : 1); rush.players.push({ wps: routeWps(r, -1) }); }
      T.push(rush);
      var sp = { id: 'split' + s, name: 'Split ' + s, side: 'T', buy: 'full', site: s, w: 0.8, players: [] };
      for (i = 0; i < 5; i++) {
        r = rt(i < nSplit ? 0 : 1); w = routeWps(r, r.length - 2, 28 + i);
        if (i === 0 || i === 2) w[r.length - 2].nade = { k: 'smoke', p: def.smokes[s][i === 0 ? 0 : 1 % def.smokes[s].length].slice() };
        sp.players.push({ wps: w });
      }
      T.push(sp);
    });
    var dflt = { id: 'default', name: 'Default (info)', side: 'T', buy: 'any', dyn: 'default', w: 1.4, players: [] };
    var dh = [0, 1, 2, 0, 2];
    for (var i2 = 0; i2 < 5; i2++) dflt.players.push({ wps: [wp(def.tDefault[dh[i2]], 'hold')] });
    T.unshift(dflt);

    var ct = def.ct;
    function hold(pair) { return wp(pair[0], 'hold', { look: P[pair[1]].slice() }); }
    function setup(id, name, slots, w) {
      var pl = slots.map(function (s) {
        if (s.pp) return { wps: [wp(s.pp[0], 'wait', { t: 12 + CM.ri(0, 6), look: P[s.pp[1]].slice() }), hold(s.fb)] };
        return { wps: [hold(s)] };
      });
      C.push({ id: id, name: name, side: 'CT', buy: 'any', w: w, players: pl });
    }
    if (n >= 5) {
      setup('standard', 'Estándar 2-1-2', [ct.A[0], ct.A[1], ct.mid[0], ct.B[0], ct.B[1]], 1.5);
      setup('stackA', 'Cargar A 3-1-1', [ct.A[0], ct.A[1], ct.A[2] || ct.A[0], ct.mid[0], ct.B[0]], 0.7);
      setup('stackB', 'Cargar B 1-1-3', [ct.A[0], ct.mid[0], ct.B[0], ct.B[1], ct.B[2] || ct.B[0]], 0.7);
      setup('aggro', 'Agresiva', [{ pp: ct.push.A, fb: ct.A[0] }, ct.A[1], { pp: ct.push.mid, fb: ct.mid[0] }, { pp: ct.push.B, fb: ct.B[0] }, ct.B[1]], 0.6);
    } else { // equipos pequeños: los primeros huecos cubren A, B y medio
      setup('standard', 'Estándar', [ct.A[0], ct.B[0], ct.mid[0], ct.A[1], ct.B[1]], 1.5);
      setup('stackA', 'Cargar A', [ct.A[0], ct.A[1], ct.B[0], ct.mid[0], ct.B[1]], 0.6);
      setup('stackB', 'Cargar B', [ct.B[0], ct.B[1], ct.A[0], ct.mid[0], ct.A[1]], 0.6);
      setup('aggro', 'Agresiva', [{ pp: ct.push.A, fb: ct.A[0] }, { pp: ct.push.B, fb: ct.B[0] }, { pp: ct.push.mid, fb: ct.mid[0] }, ct.A[1], ct.B[1]], 0.5);
    }
    return { T: T, CT: C };
  };

  // mapas de puntería (aim): sin bomba ni compras; cada uno avanza por un carril hasta la salida rival y pelea lo que encuentre
  function aimPlans(def) {
    var P = def.pts, lanes = def.lanes;
    function mk(id, name, side, from, to, off) {
      var pl = [];
      for (var i = 0; i < 5; i++) {
        var lane = lanes[(i + off) % lanes.length], pts = side === 'T' ? lane.slice() : lane.slice().reverse();
        var w = pts.map(function (nm) { return { p: P[nm].slice(), k: 'move' }; });
        w.unshift({ p: P[from].slice(), k: 'wait', t: 1 + i * 0.6 });
        w.push({ p: P[to].slice(), k: 'hold', look: P[from].slice() });
        pl.push({ wps: w });
      }
      return { id: id, name: name, side: side, buy: 'any', w: 1, players: pl };
    }
    var T = [], C = [], nm = ['izquierda', 'centro', 'derecha'];
    lanes.forEach(function (l, k) { T.push(mk('aimT' + k, 'Cazar por ' + (nm[k] || k), 'T', 'tSpawn', 'ctSpawn', k)); C.push(mk('aimC' + k, 'Cazar por ' + (nm[k] || k), 'CT', 'ctSpawn', 'tSpawn', k)); });
    return { T: T, CT: C };
  }

  // ------------------------------------------------------------------ skills efectivas
  CM.effSkills = function (p, ctx) {
    var mult = 1, h = CM.heartOf(p.pp || 0);
    if (h) mult += h.b;
    if (ctx && ctx.mapId && p.favMap === ctx.mapId) mult += 0.03;
    if (ctx && ctx.lead) mult += CM.clamp(ctx.lead, 0, 100) / 100 * ((CM.LEAD_SP && CM.LEAD_SP.max) || 0.05); // bono del líder (posición 1)
    if (CM.condMult) mult += CM.condMult(p); // energía y forma (club.js)
    var o = {};
    CM.SKILL_KEYS.forEach(function (k) { o[k] = p.sk[k] * mult; });
    var sp = p.specials || [];
    if (ctx && ctx.nat) o.tp *= 1 + (CM.SAME_NAT || 0.03); // toda la alineación del mismo país: mejor juego en equipo
    if (sp.indexOf('fragger') >= 0) { o.mov *= 1.02; o.quick *= 1.02; o.det *= 1.02; o.tp *= 0.98; o.gs *= 0.98; o.awa *= 0.98; }
    CM.SKILL_KEYS.forEach(function (k) { o[k] = CM.clamp(o[k], 1, 110); });
    return o;
  };

  // ------------------------------------------------------------------ estilo de juego (personalidad según skills)
  CM.playStyle = function (sk, specials) {
    specials = specials || [];
    var aggr = 0.5 + ((sk.mov + sk.quick) / 2 - (sk.gs + sk.det) / 2) / 40;
    if (specials.indexOf('fragger') >= 0) aggr += 0.15; if (specials.indexOf('tryhard') >= 0) aggr += 0.08;
    return { aggr: CM.clamp(aggr, 0.05, 0.95), team: CM.clamp(sk.tp / 100, 0.05, 1), alert: CM.clamp(sk.awa / 100, 0.05, 1), smart: CM.clamp(sk.gs / 100, 0.05, 1), nerve: CM.clamp(sk.det / 100, 0.05, 1) };
  };
  CM.styleTags = function (p) {
    var st = CM.playStyle(p.sk, p.specials), out = [];
    if (st.aggr >= 0.6) out.push(['Agresivo', 'Sale a buscar el duelo cuando oye al rival y persigue tras una baja.']);
    else if (st.aggr <= 0.4) out.push(['Paciente', 'Aguanta su ángulo y apunta hacia donde oye pasos.']);
    if (st.team >= 0.6) out.push(['Compañero', 'Acude a vengar (tradear) a los compañeros que caen cerca.']);
    else if (st.team <= 0.35) out.push(['Individualista', 'Rara vez acude a ayudar; juega su guerra.']);
    if (st.alert >= 0.6) out.push(['Atento', 'Oye y detecta flancos antes que nadie.']);
    if (st.smart >= 0.6) out.push(['Cerebral', 'Mejor elección de objetivo y uso de granadas; sabe cuándo salvar el arma.']);
    if (st.nerve <= 0.35) out.push(['Frágil', 'Herido tiende a retirarse.']);
    else if (st.nerve >= 0.65) out.push(['Sangre fría', 'No se arruga con poca vida ni en clutch.']);
    if (!out.length) out.push(['Equilibrado', 'Sin tendencias marcadas.']);
    return out;
  };

  // ------------------------------------------------------------------ disparo
  function baseMiss(aim) {
    var m = aim >= 90 ? 0.22 - (aim - 90) * 0.006 : 0.22 + (90 - aim) * 0.0034;
    if (aim < 60) m += Math.pow((60 - aim) / 10, 1.25) * 0.02;
    return m;
  }
  function handRed(h) { return h >= 90 ? 0.405 + (h - 90) * 0.012 : Math.max(0, h) * 0.0045; } // continua: 89 → 0,40 · 90 → 0,405 · 100 → 0,525
  function tal(a, k) { return (a.p.talents && a.p.talents[k]) || 0; }

  // ------------------------------------------------------------------ instrucciones del coach (durante el partido)
  // Cambian un poco la personalidad de los 5 jugadores (ps) y el ritmo de las esperas. Se aplican desde la ronda siguiente.
  CM.COACH = {
    normal: { n: 'Libres', d: 'Cada jugador juega según su estilo.' },
    aggr: { n: 'Agresivos', d: 'Buscad el duelo y la primera baja: más peeks y persecuciones, esperas más cortas. Más riesgo.', ps: { aggr: 0.2, nerve: 0.04 }, wait: 0.75 },
    calm: { n: 'Con calma', d: 'Jugad lento y con información: menos peeks, más paciencia y escucha.', ps: { aggr: -0.2, smart: 0.07, alert: 0.05 }, wait: 1.3 },
    trade: { n: 'Juntos', d: 'Id pegados y tradead cada baja. Menos duelos en solitario.', ps: { team: 0.12, aggr: -0.04 } },
    util: { n: 'Utilidad', d: 'Granadas antes de entrar y para frenar: más HE y molotovs, mejor criterio para salvar.', ps: { smart: 0.1 } },
    focus: { n: 'Cabeza fría', d: 'Calma en los duelos tensos y en los clutch: menos retiradas por nervios.', ps: { nerve: 0.12, alert: 0.05 } }
  };
  CM.coachOf = function (M, ti) { return (M.coach && M.coach[ti]) || 'normal'; };
  // IA: el coach rival cambia de instrucción si encadena rondas perdidas o al cambiar de lado
  Match.prototype.aiCoach = function (ti, r) {
    if (this.teams[ti].user) return;
    if (this.lossStreak[ti] >= 3 && CM.rnd() < 0.5) this.coach[ti] = CM.pick(['calm', 'trade', 'util', 'aggr', 'focus']);
    else if (this.lossStreak[1 - ti] >= 3 && CM.rnd() < 0.2) this.coach[ti] = 'normal';
    if (r === this.mr + 1 && CM.rnd() < 0.3) this.coach[ti] = CM.pick(['normal', 'calm', 'trade', 'aggr']);
  };

  // ------------------------------------------------------------------ Partido
  function Match(o) {
    // repetición: copia de los equipos tal como empiezan (los jugadores cambian después del partido)
    if (o.replay !== false) this.rep = { map: o.map.id, teams: JSON.parse(JSON.stringify(o.teams.map(function (t) { return { id: t.id, name: t.name, tag: t.tag, color: t.color, user: !!t.user, players: t.players }; }))), tacs: [], rounds: [] };
    this.def = o.map; this.m = CM.compileMap(o.map); this.teams = o.teams;
    this.n = Math.min(5, o.teams[0].players.length, o.teams[1].players.length); // tamaño de equipo (5v5, o 1v1/2v2/3v3 en la liga interna)
    this.mr = o.mr || o.map.mr || ENG.MR; // rondas por mitad
    this.round = 0; this.score = [0, 0]; this.target = this.mr + 1; this.over = false; this.winner = -1;
    this.lossStreak = [0, 0]; this.history = []; this.stats = {}; this.timeouts = [4, 4]; this.coach = ['normal', 'normal']; this.coachSite = [null, null];
    this.form = {}; this.teamDay = {}; this.eco = [[], []]; this.planStats = [{}, {}]; this.lastTSite = [[], []]; this.streakTox = [0, 0];
    var self = this;
    this.teams.forEach(function (t, ti) {
      t.players.forEach(function (p, i) {
        self.eco[ti][i] = { money: 800, prim: null, pist: null, arm: 0, kit: false, nades: {} };
        self.stats[p.id] = { k: 0, d: 0, a: 0, dmg: 0, hs: 0, fk: 0, fd: 0, kast: 0, cl: 0, pl: 0, df: 0, r: 0, mk: 0 };
      });
      var lead = t.players[0];
      t._eff = t.players.map(function (p) { return CM.effSkills(p, { mapId: o.map.id, lead: (lead && lead.sk && lead.sk.lead) || 0, nat: !!CM.sameNation(t.players) }); });
      if (!t.tac) t.tac = {};
      if (!t.tac.T || !t.tac.T.length || !t.tac.CT || !t.tac.CT.length) { var pr = CM.presetPlans(o.map, self.n); t.tac.T = t.tac.T && t.tac.T.length ? t.tac.T : pr.T; t.tac.CT = t.tac.CT && t.tac.CT.length ? t.tac.CT : pr.CT; }
      if (!t.tac.eco) t.tac.eco = 'normal';
    });
  }
  CM.Match = Match;
  // granadas de un punto de ruta: la primera en wp.nade y el resto en wp.more (una de cada tipo como mucho)
  CM.wpNades = function (w) { var out = w && w.nade && w.nade.k ? [w.nade] : []; if (w && Array.isArray(w.more)) w.more.forEach(function (n) { if (n && n.k && n.p) out.push(n); }); return out; };

  Match.prototype.sideOf = function (ti, r) {
    var mr = this.mr || ENG.MR;
    if (r <= mr) return ti === 0 ? 'T' : 'CT';
    if (r <= mr * 2) return ti === 0 ? 'CT' : 'T';
    var o = (r - mr * 2 - 1) % 6;
    return (ti === 0) === (o < 3) ? 'CT' : 'T';
  };

  Match.prototype.resetMoney = function (amount) {
    for (var t = 0; t < 2; t++) for (var i = 0; i < this.n; i++) this.eco[t][i] = { money: amount, prim: null, pist: null, arm: 0, kit: false, nades: {} };
    this.lossStreak = [0, 0];
  };

  Match.prototype.buy = function (ti, side, kind) {
    var E = this.eco[ti], pl = this.teams[ti].players, self = this;
    if (this.def.mode === 'aim') { // mapa de puntería: todos con rifle, chaleco y deagle, sin granadas
      E.forEach(function (e) { e.prim = side === 'T' ? 'ak47' : 'm4a1'; e.pist = 'deagle'; e.arm = 2; e.kit = false; e.nades = {}; e.money = 800; });
      return;
    }
    var rifle = side === 'T' ? 'ak47' : 'm4a1', cheapRifle = side === 'T' ? 'galil' : 'famas', smg = side === 'T' ? 'mac10' : 'mp9';
    var W = CM.WEAPONS;
    function spend(e, n) { if (e.money >= n) { e.money -= n; return true; } return false; }
    function nade(e, k) { if ((e.nades[k] || 0) < 1 && spend(e, CM.NADES[k].price)) e.nades[k] = 1; }
    E.forEach(function (e, i) {
      var p = pl[i], fav = p.favW;
      if (!e.pist) e.pist = side === 'T' ? 'glock' : 'p2000';
      if (kind === 'pistol') {
        if (fav === 'deagle' && spend(e, 700)) e.pist = 'deagle';
        else if (i === 0) { nade(e, 'flash'); nade(e, 'smoke'); }
        else if (spend(e, 650)) e.arm = 1;
        return;
      }
      if (kind === 'eco') { if (fav === 'deagle' && e.money >= 2200 && e.pist !== 'deagle' && spend(e, 700)) e.pist = 'deagle'; return; }
      var hasGood = e.prim && (W[e.prim].c === 'rifle' || W[e.prim].c === 'sniper');
      if (kind === 'full') {
        if (!hasGood) {
          if (fav === 'awp' && e.money >= 5550) { spend(e, 4750); e.prim = 'awp'; }
          else if (fav === 'ssg08' && e.money >= 2700 && e.money < 3700) { spend(e, 1700); e.prim = 'ssg08'; }
          else if (e.money >= W[rifle].price) { spend(e, W[rifle].price); e.prim = rifle; }
          else if (e.money >= W[cheapRifle].price) { spend(e, W[cheapRifle].price); e.prim = cheapRifle; }
          else if (e.money >= W[smg].price) { spend(e, W[smg].price); e.prim = smg; }
        }
        if (e.arm < 2) { if (spend(e, e.arm === 1 ? 350 : 1000)) e.arm = 2; else if (e.arm === 0 && spend(e, 650)) e.arm = 1; }
        if (side === 'CT' && !e.kit && i % 2 === 0) { if (spend(e, 400)) e.kit = true; }
        nade(e, 'smoke'); nade(e, 'flash'); if (e.money > 1200) nade(e, 'he');
        if (e.money > (side === 'T' ? 900 : 1300) && !(e.nades.molo > 0) && spend(e, side === 'T' ? 400 : 600)) e.nades.molo = 1;
      } else { // force
        if (!e.prim) {
          if (e.money >= W[cheapRifle].price + 650) { spend(e, W[cheapRifle].price); e.prim = cheapRifle; }
          else if (e.money >= W[smg].price + 650) { spend(e, W[smg].price); e.prim = smg; }
          else if (e.pist !== 'deagle' && spend(e, 700)) e.pist = 'deagle';
        }
        if (e.arm === 0) spend(e, 650) && (e.arm = 1);
        if (e.money >= 200) nade(e, 'flash');
      }
    });
  };

  Match.prototype.buyKind = function (ti, side, r) {
    var mr = this.mr;
    if (this.def.mode === 'aim') return 'full';
    if (r === 1 || r === mr + 1) return 'pistol';
    if (r > mr * 2) return 'full';
    var E = this.eco[ti], pol = this.teams[ti].tac.eco || 'normal', W = CM.WEAPONS;
    var rifle = side === 'T' ? 2700 : 2900, afford = 0, sum = 0;
    E.forEach(function (e) {
      var need = (e.prim && W[e.prim].c !== 'smg' ? 0 : rifle) + (e.arm === 2 ? 0 : 1000);
      if (e.money >= need) afford++; sum += e.money;
    });
    var nP = E.length || 5, avg = sum / nP, opp = 1 - ti, half = r <= mr ? r : r - mr;
    var critical = this.score[opp] >= this.target - 2 || this.score[ti] >= this.target - 2;
    // umbrales propios: cuántos deben poder comprar rifle+chaleco para ir a compra completa, dinero medio para forzar y si se fuerza en rondas decisivas
    if (pol === 'custom') {
      var th = this.teams[ti].tac.ecoTh || {}, nFull = Math.min(nP, CM.clamp(Math.round(+th.full) || 4, 1, 5)), fAt = CM.clamp(Math.round(+th.force) || 0, 0, 10000);
      if (afford >= nFull) return 'full';
      if (fAt > 0 && avg >= fAt) return 'force';
      if (th.crit !== false && critical && avg >= 1400) return 'force';
      return 'eco';
    }
    if (afford >= Math.ceil((pol === 'force' ? 3 : 4) * nP / 5)) return 'full';
    if (pol === 'save') return avg >= 4500 ? 'full' : 'eco';
    if (pol === 'force' && avg >= 1400) return 'force';
    var wonPistol = half === 2 && this.lossStreak[ti] === 0;
    if (avg >= 2300 && (critical || wonPistol || this.lossStreak[ti] >= 3)) return 'force';
    return 'eco';
  };

  Match.prototype.choosePlan = function (ti, side, kind) {
    var t = this.teams[ti], list = (side === 'T' ? t.tac.T : t.tac.CT) || [], st = this.planStats[ti], self = this;
    var ok = list.filter(function (p) {
      if (p.off) return false;
      var b = p.buy || 'any';
      if (b === 'any') return true;
      if (b === kind) return true;
      if (b === 'full' && kind === 'force') return true;
      return false;
    });
    if (!ok.length) ok = list.filter(function (p) { return !p.off; });
    if (!ok.length) ok = list;
    // llamada del coach para esta ronda: atacar / reforzar un site
    var call = this.coachSite[ti];
    if (call) {
      this.coachSite[ti] = null;
      var bySite = ok.filter(function (p) { return side === 'T' ? p.site === call : (p.id === 'stack' + call || p.site === call); });
      if (!bySite.length && side === 'T') bySite = list.filter(function (p) { return p.site === call; });
      if (bySite.length) { ok = bySite; this._called = this._called || {}; this._called[ti] = call; }
    }
    var oppT = this.lastTSite[1 - ti];
    return CM.wpick(ok, function (p) {
      var s = st[p.id] || { w: 0, l: 0 }, w = (p.w == null ? 1 : p.w);
      if (!t.user) w *= (1 + s.w * 0.25) / (1 + s.l * 0.35);
      if (side === 'CT' && !t.user && oppT.length >= 2) {
        var last = oppT.slice(-2);
        if (last[0] === last[1]) { if (p.id === 'stack' + last[0]) w *= 2.5; }
      }
      return Math.max(0.01, w);
    });
  };

  // estado que necesita una ronda para poder repetirse igual (con la misma semilla)
  Match.prototype.roundState = function () {
    var self = this, J = function (x) { return JSON.parse(JSON.stringify(x)); };
    var tac = this.teams.map(function (t) { var js = JSON.stringify({ T: t.tac.T, CT: t.tac.CT, eco: t.tac.eco, ecoTh: t.tac.ecoTh }), i = self.rep.tacs.indexOf(js); if (i < 0) { self.rep.tacs.push(js); i = self.rep.tacs.length - 1; } return i; });
    return { round: this.round, target: this.target, score: this.score.slice(), ls: this.lossStreak.slice(), coach: this.coach.slice(), coachSite: this.coachSite.slice(), eco: J(this.eco), ps: J(this.planStats), lts: J(this.lastTSite), tox: this.streakTox.slice(), form: J(this.form), day: J(this.teamDay), tac: tac };
  };
  Match.prototype.playRound = function (record) {
    if (this.over) return null;
    var seed = this._seed != null ? this._seed : this._seeds && this._seeds[this.round] != null ? this._seeds[this.round] : (Math.random() * 4294967296) >>> 0, rnd0 = CM.rnd;
    if (this.rep && this._seed == null) this.rep.rounds.push({ seed: seed, st: this.roundState() });
    CM.rnd = CM.seeded(seed);
    try { return this._playRound(record); } finally { CM.rnd = rnd0; }
  };
  Match.prototype._playRound = function (record) {
    var r = ++this.round, mr = this.mr;
    if (r === 1 || r === mr + 1) this.resetMoney(800);
    else if (r > mr * 2 && (r - mr * 2 - 1) % 3 === 0) this.resetMoney(10000);
    var tI = this.sideOf(0, r) === 'T' ? 0 : 1, cI = 1 - tI;
    if (r > 1) { this.aiCoach(0, r); this.aiCoach(1, r); }
    this._called = {};
    var kT = this.buyKind(tI, 'T', r), kC = this.buyKind(cI, 'CT', r);
    this.buy(tI, 'T', kT); this.buy(cI, 'CT', kC);
    var planT = this.choosePlan(tI, 'T', kT), planC = this.choosePlan(cI, 'CT', kC);
    var res = simRound(this, tI, cI, planT, planC, record);
    res.r = r; res.buyT = kT; res.buyC = kC; res.planT = planT.name; res.planC = planC.name;
    res.coachT = CM.coachOf(this, tI); res.coachC = CM.coachOf(this, cI); res.callT = this._called[tI] || null; res.callC = this._called[cI] || null;
    this.afterRound(res);
    this.history.push({ r: r, w: res.winTeam, side: res.winSide, reason: res.reason, tI: tI, planT: planT.name, planC: planC.name, planTid: planT.id, planCid: planC.id, planted: res.planted, site: res.site, buyT: kT, buyC: kC });
    return res;
  };

  Match.prototype.afterRound = function (res) {
    var w = res.winTeam, l = 1 - w, self = this, mr = this.mr;
    this.score[w]++;
    var winReward = (res.reason === 'bomb' || res.reason === 'defuse') ? 3500 : 3250;
    this.lossStreak[w] = 0; this.lossStreak[l] = Math.min(this.lossStreak[l] + 1, 5);
    var lossReward = Math.min(1400 + 500 * (this.lossStreak[l] - 1), 3400);
    var st = this.planStats;
    [[res.tI, res.planTid], [res.cI, res.planCid]].forEach(function (x) {
      var s = st[x[0]][x[1]] = st[x[0]][x[1]] || { w: 0, l: 0 }; if (x[0] === w) s.w++; else s.l++;
    });
    if (res.site) this.lastTSite[res.tI].push(res.site);
    // tóxico / motivador
    this.streakTox[w] = 0; this.streakTox[l] = Math.min(5, this.streakTox[l] + 1);
    res.agents.forEach(function (a) {
      var e = self.eco[a.ti][a.pi];
      var timeSurvivorT = res.reason === 'time' && a.side === 'T' && a.alive; // regla CS:GO: sin dinero si se esconden hasta el final
      e.money += a.ti === w ? winReward : (timeSurvivorT ? 0 : lossReward + (a.ti === res.tI && res.planted ? 800 : 0));
      e.money += a.earn;
      if (a.alive) { e.prim = a.prim; e.pist = a.pist; e.arm = a.arm; e.kit = a.kit; e.nades = a.nades; }
      else { e.prim = null; e.pist = null; e.arm = 0; e.kit = false; e.nades = {}; }
      e.money = Math.min(ENG.MAXMONEY, e.money);
    });
    // fin de partido / prórroga
    if (this.score[w] >= this.target) { this.over = true; this.winner = w; }
    else if (this.score[0] === this.target - 1 && this.score[1] === this.target - 1) this.target += 3;
  };

  // vuelve a jugar la ronda n (1..) de un partido guardado con Match.rep, idéntica a la original (con fotogramas para el visor)
  CM.replayMatch = function (rep, n) {
    var R = rep && rep.rounds && rep.rounds[n - 1]; if (!R || !CM.MAPS[rep.map]) return null;
    var st = JSON.parse(JSON.stringify(R.st)), teams = JSON.parse(JSON.stringify(rep.teams));
    teams.forEach(function (t, ti) { t.tac = JSON.parse(rep.tacs[st.tac[ti]]); });
    var M = new Match({ map: CM.MAPS[rep.map], teams: teams, replay: false });
    M.round = st.round; M.target = st.target || M.target; M.score = st.score.slice(); M.lossStreak = st.ls.slice(); M.coach = st.coach.slice(); M.coachSite = st.coachSite.slice();
    M.eco = st.eco; M.planStats = st.ps; M.lastTSite = st.lts; M.streakTox = st.tox.slice(); M.form = st.form; M.teamDay = st.day;
    M._seed = R.seed; M.replayOf = n;
    return M;
  };
  // repetición del partido entero (desde la ronda 1 con las semillas guardadas: sale idéntico)
  CM.replayFull = function (rep) {
    var M = CM.replayMatch(rep, 1); if (!M) return null;
    M._seed = null; M._seeds = rep.rounds.map(function (r) { return r.seed; }); M.replayOf = null;
    return M;
  };
  Match.prototype.simulateRest = function () { while (!this.over) this.playRound(false); };

  Match.prototype.rating = function (pid) {
    var s = this.stats[pid], R = Math.max(1, this.round);
    var kpr = s.k / R, dpr = s.d / R, apr = s.a / R, adr = s.dmg / R, kast = s.kast / R * 100;
    var impact = 2.13 * kpr + 0.42 * apr - 0.41;
    return Math.max(0, 0.0073 * kast + 0.3591 * kpr - 0.5329 * dpr + 0.2372 * impact + 0.0032 * adr + 0.1587);
  };

  // ------------------------------------------------------------------ simulación de una ronda
  function simRound(M, tI, cI, planT, planC, record) {
    var m = M.m, def = M.def, P = def.pts, W = CM.WEAPONS, N = M.n || 5, RT = def.rt || ENG.RT;
    var t = 0, ag = [], frames = record ? [] : null, ev = [], smokes = [], projs = [];
    var tCells = CM.shuffle(floorCellsIn(m, def.spawnT)), cCells = CM.shuffle(floorCellsIn(m, def.spawnCT));
    var dynPlanT = planT.dyn === 'default';
    var siteC = { A: P.A, B: P.B };
    var toxT = M.streakTox[tI], toxC = M.streakTox[cI];

    function mk(ti, side, i, cell, plan) {
      var p = M.teams[ti].players[i], e = M.eco[ti][i], eff = M.teams[ti]._eff[i];
      var sk = {}; for (var k in eff) sk[k] = eff[k];
      // forma del día (por partido) y variación por ronda
      // azar (RNG): forma del jugador en el partido, día del equipo, rondas inspiradas o malas
      if (M.form[p.id] == null) M.form[p.id] = 1 + CM.gauss() * RNG.playerDay;
      if (M.teamDay[ti] == null) M.teamDay[ti] = 1 + CM.gauss() * RNG.teamDay;
      var roll = CM.rnd(), hot = roll < RNG.hot ? 1.16 : roll > 1 - RNG.cold ? 0.86 : 1;
      var fm = M.form[p.id] * M.teamDay[ti] * hot * (1 + CM.gauss() * RNG.round);
      for (k in sk) sk[k] = CM.clamp((RNG.center + (sk[k] - RNG.center) * RNG.compress) * fm, 1, 110);
      // tóxico/motivador: racha de rondas perdidas
      var streak = M.streakTox[ti], team = M.teams[ti].players, mod = 0;
      team.forEach(function (q) { var sp = q.specials || []; if (sp.indexOf('toxic') >= 0) mod -= 0.005 * streak; if (sp.indexOf('pusher') >= 0) mod += 0.005 * streak; });
      if (mod) for (k in sk) sk[k] *= (1 + mod);
      var CO = CM.COACH[CM.coachOf(M, ti)] || CM.COACH.normal;
      var wps = (plan.players[i] || plan.players[0]).wps.map(function (w) {
        var o = {}; for (var kk in w) o[kk] = w[kk];
        if (CO.wait && o.k === 'wait' && o.t && !plan.custom) o.t = Math.max(1, o.t * CO.wait);
        o.p = plan.custom ? w.p.slice() : (w.k === 'hold' && (w.site || side === 'T')) ? jitter(m, w.p, 2) : (w.k === 'hold' ? jitter(m, w.p, 1) : w.p.slice());
        if (!fl(m, o.p[0], o.p[1])) o.p = w.p.slice();
        return o;
      });
      var a = {
        id: ag.length, ti: ti, pi: i, side: side, p: p, sk: sk, x: cell[0] + 0.5, y: cell[1] + 0.5,
        ang: side === 'T' ? -Math.PI / 2 : Math.PI / 2, face: 0, alive: true, hp: 100,
        prim: e.prim, pist: e.pist || (side === 'T' ? 'glock' : 'p2000'), arm: e.arm, kit: e.kit, nades: {},
        wps: wps, wi: 0, waitUntil: -1, atSync: false, syncSince: 0, tgt: -1, phase: '', engT: 0, shotAcc: 0, spray: 0,
        noticed: false, blindUntil: 0, still: 0, moved: false, eng: false, dmgBy: {}, earn: 0, zone: null,
        kills: 0, assistR: false, tradedR: false, lastKiller: -1, firstEng: false, plantLeft: 0, defLeft: 0, act: '',
        tradeT: -9, tradeOn: -1, lastMoveT: -9, custom: !!plan.custom,
        ps: CM.playStyle(sk, p.specials), fellBack: false, heard: null, saving: false, retreated: false, peekT: -9, blocked: false, walking: false
      };
      (p.traits || []).forEach(function (tk) { var T = CM.TRAITS[tk]; if (!T || !T.ps || (T.side && T.side !== side)) return; for (var q in T.ps) a.ps[q] = CM.clamp(a.ps[q] + T.ps[q], 0.05, 0.97); });
      a.tm = {}; (p.traits || []).forEach(function (tk) { var T = CM.TRAITS[tk]; if (T && T.miss) for (var q in T.miss) a.tm[q] = (a.tm[q] || 0) + T.miss[q]; });
      if (CO.ps) for (var pk in CO.ps) a.ps[pk] = CM.clamp(a.ps[pk] + CO.ps[pk], 0.05, 0.97);
      a.coach = CM.coachOf(M, ti);
      for (var nk in e.nades) a.nades[nk] = e.nades[nk];
      a.w = a.prim || a.pist; a.money0 = e.money; a.w0 = a.w; a.arm0 = a.arm;
      return a;
    }
    var tOrder = planT.custom ? [0, 1, 2, 3, 4] : CM.roleOrderT(M.teams[tI].players, M.eco[tI], N);
    for (var i = 0; i < N; i++) {
      var aT = mk(tI, 'T', tOrder[i], tCells[i % tCells.length], { players: [planT.players[i] || planT.players[0]], custom: planT.custom });
      aT.role = CM.roleOf(aT.p);
      // lurker (táctica predefinida con ejecución): sale unos segundos tarde, no cuenta para la sincronización y espera en su punto
      // a que el grupo entre; entonces llega por el flanco
      if (aT.role === 'lurker' && !planT.custom && !dynPlanT) {
        aT.wps = [{ p: [aT.x | 0, aT.y | 0], k: 'wait', t: CM.rf(2, 4) }].concat(aT.wps.map(function (w) { if (w.k !== 'sync') return w; var o = {}; for (var k in w) o[k] = w[k]; o.k = 'wait'; o.lurk = 1; delete o.nade; delete o.more; return o; }));
      }
      ag.push(aT);
    }
    // CT: el francotirador favorito ocupa el primer hueco (ángulo largo)
    var ctOrder = [0, 1, 2, 3, 4].slice(0, N), awpIdx = -1;
    M.teams[cI].players.forEach(function (p, j) { if (M.eco[cI][j].prim === 'awp' && awpIdx < 0) awpIdx = j; });
    if (awpIdx > 0) { ctOrder[0] = awpIdx; ctOrder[awpIdx] = 0; }
    if (!planC.custom) {
      var anc = -1; M.teams[cI].players.forEach(function (p, j) { if (anc < 0 && j !== awpIdx && CM.roleOf(p) === 'anchor') anc = j; });
      var at = ctOrder.indexOf(anc), lastS = N - 1; if (anc >= 0 && at > 0 && at !== lastS) { ctOrder[at] = ctOrder[lastS]; ctOrder[lastS] = anc; }
    }
    for (i = 0; i < N; i++) {
      var a = mk(cI, 'CT', ctOrder[i], cCells[i % cCells.length], { players: [planC.players[i]], custom: planC.custom });
      a.role = CM.roleOf(a.p);
      ag.push(a);
    }
    ag.slice(N).forEach(function (a, j) {
      a.wps = (planC.players[j].wps).map(function (w) { var o = {}; for (var k in w) o[k] = w[k]; o.p = (w.k === 'hold' && !planC.custom) ? jitter(m, w.p, 1) : w.p.slice(); if (!fl(m, o.p[0], o.p[1])) o.p = w.p.slice(); return o; });
      var last = a.wps[a.wps.length - 1].p; a.zone = CM.siteOfPoint(def, last[0], last[1]) || zoneOf(last[0], last[1]) || 'mid';
    });
    var Ts = ag.slice(0, N), Cs = ag.slice(N), fires = [];
    var spawnC = { T: [def.spawnT[0] + (def.spawnT[2] >> 1), def.spawnT[1] + (def.spawnT[3] >> 1)], CT: [def.spawnCT[0] + (def.spawnCT[2] >> 1), def.spawnCT[1] + (def.spawnCT[3] >> 1)] };

    // bomba: la lleva un T que vaya al sitio del plan (no el AWPer si se puede)
    var siteGoal = planT.site || null;
    var carriers = Ts.filter(function (a) { var l = a.wps[a.wps.length - 1].p; return CM.siteOfPoint(def, l[0], l[1]); });
    if (!carriers.length) carriers = Ts.slice();
    var nonAwp = carriers.filter(function (a) { return a.w !== 'awp'; });
    var bomb = { st: def.mode === 'aim' ? 'none' : 'carried', car: CM.pick(nonAwp.length ? nonAwp : carriers).id, x: 0, y: 0, left: BT, site: null, planter: -1, defuser: -1 };
    var cMem = { A: {}, B: {}, rot: null, rotAt: 0, done: false }, tInfo = { A: 0, B: 0 };
    var decideAt = dynPlanT ? 38 + CM.rf(0, 16) : 999, decided = !dynPlanT, chosenSite = siteGoal;
    if (dynPlanT && Ts.some(function (a) { return a.role === 'igl'; })) decideAt -= 6; // con un Cerebro el Default se decide antes
    var firstKill = false, deaths = [], result = null, planted = false, clutchCand = {}, retake = null, syncAt = -1;

    function zoneOf(x, y) {
      var dA = CM.pathDist(m, x, y, siteC.A[0], siteC.A[1]), dB = CM.pathDist(m, x, y, siteC.B[0], siteC.B[1]);
      if (Math.min(dA, dB) > 200) return null;
      return dA < dB ? 'A' : 'B';
    }
    function aliveOf(side) { return ag.filter(function (a) { return a.alive && a.side === side; }); }
    function push(e) { e.t = Math.round(t * 10) / 10; ev.push(e); if (frames) curEv.push(e); }
    var curEv = [];

    // todas las granadas del punto: la primera ya y las demás seguidas (una cada 0,8 s), como quien lanza humo y luego molotov
    function throwAll(a, wp) {
      CM.wpNades(wp).forEach(function (nd, i) { if (!i) throwNade(a, nd); else (a.nq = a.nq || []).push({ nd: nd, at: t + 0.8 * i }); });
    }
    function throwNade(a, nd) {
      if (!nd || !(a.nades[nd.k] > 0)) return;
      a.nades[nd.k]--;
      var pop = t + (nd.k === 'smoke' ? 1.2 : nd.k === 'flash' ? 0.9 : nd.k === 'molo' ? 1.4 : 1.3);
      projs.push({ k: nd.k, x: nd.p[0] + 0.5, y: nd.p[1] + 0.5, pop: pop, by: a.id, fx: a.x, fy: a.y });
      push({ k: 'throw', a: a.id, n: nd.k, x: nd.p[0] + 0.5, y: nd.p[1] + 0.5, fx: a.x, fy: a.y, pop: pop });
    }

    // granadas que le sobran: las que lleva menos las que su plan aún tiene que tirar (no gasta las de tu táctica)
    function spare(a, k) {
      var n = a.nades[k] || 0; if (!n) return 0;
      for (var i = a.wi; i < a.wps.length; i++) CM.wpNades(a.wps[i]).forEach(function (q) { if (q.k === k) n--; });
      (a.nq || []).forEach(function (q) { if (q.nd.k === k) n--; });
      return Math.max(0, n);
    }
    // utilidad improvisada: quien aguanta y oye pasos cerca quema o revienta la entrada; quien avanza hacia un rival oído lo flashea antes;
    // en el retake se entra con flash a la bomba
    function utilLogic() {
      if (def.mode === 'aim') return;
      for (var i = 0; i < ag.length; i++) {
        var a = ag[i];
        if (!a.alive || a.eng || a.act || a.saving || a.blindUntil > t || t - (a.utilT || -9) < 4) continue;
        if (planted && a.side === 'CT' && a.rotating && retake && retake.go && !a.retFlash) {
          var db = Math.hypot(a.x - bomb.x, a.y - bomb.y);
          if (db > 4 && db < 13 && spare(a, 'flash')) { a.retFlash = true; throwNade(a, { k: 'flash', p: [bomb.x | 0, bomb.y | 0] }); a.utilT = t; push({ k: 'call', a: a.id, c: 'nade', n: 'flash' }); continue; }
          // humo encima de la bomba para desactivar tapado (y apagar el molotov), si quedan T vivos y nadie lo ha tirado ya
          if (db > 1.5 && db < 8 && !retake.smoked && bomb.defuser < 0 && spare(a, 'smoke') && Ts.some(function (o) { return o.alive; }) && CM.rnd() < 0.4 + a.ps.smart * 0.5) {
            retake.smoked = true; throwNade(a, { k: 'smoke', p: [bomb.x | 0, bomb.y | 0] }); a.utilT = t; push({ k: 'call', a: a.id, c: 'nade', n: 'smoke' }); continue;
          }
        }
        var h = a.heard && t - a.heard.t < 1.2 ? a.heard : null;
        if (!h || a.utilChk === h.t) continue;
        a.utilChk = h.t;
        var d = Math.hypot(h.x - a.x, h.y - a.y), spot = [h.x | 0, h.y | 0];
        if (!fl(m, spot[0], spot[1])) continue;
        if (!a.moved && d > 4 && d < 14 && !(planted && a.side === 'CT')) {
          var k = spare(a, 'molo') ? 'molo' : spare(a, 'he') ? 'he' : null;
          if (k && CM.rnd() < 0.15 + a.ps.smart * 0.45) { throwNade(a, { k: k, p: spot }); a.utilT = t; push({ k: 'call', a: a.id, c: 'nade', n: k }); }
        } else if (a.moved && d > 3 && d < 12 && spare(a, 'flash') && CM.rnd() < 0.1 + a.ps.smart * 0.3) {
          throwNade(a, { k: 'flash', p: spot }); a.utilT = t; push({ k: 'call', a: a.id, c: 'nade', n: 'flash' });
        }
      }
    }
    // via: 'he' o 'molo' si la baja es de una granada (recompensa 300 como en CS y el feed lo dice)
    function kill(a, b, hs, via) {
      b.alive = false; b.hp = 0;
      var sa = M.stats[a.p.id], sb = M.stats[b.p.id];
      sa.k++; if (hs) sa.hs++; sb.d++; a.kills++;
      a.earn += via ? 300 : W[a.w].rew;
      if (!firstKill) { firstKill = true; sa.fk++; sb.fd++; a.opened = true; }
      for (var id in b.dmgBy) { var o = ag[id]; if (+id !== a.id && b.dmgBy[id] >= 40 && o.ti !== b.ti) { M.stats[o.p.id].a++; o.assistR = true; } }
      // tradeo
      deaths.forEach(function (d) { if (d.killer === b.id && t - d.t <= 3) ag[d.victim].tradedR = true; });
      deaths.push({ victim: b.id, killer: a.id, t: t });
      ag.forEach(function (o) {
        if (!o.alive || o.ti !== b.ti || o === b) return;
        var dd = Math.hypot(o.x - b.x, o.y - b.y);
        if (dd < 12) { o.tradeT = t; o.tradeOn = a.id; }
        // el que muere (o quien lo ve) canta dónde está el rival: los compañeros cercanos saben hacia dónde mirar
        if (dd < 20) o.know = { id: a.id, x: a.x, y: a.y, t: t };
        // ir a tradear: los jugadores de equipo acuden (no si están plantando/desactivando o salvando)
        if (dd < 16 && !o.eng && !o.act && !o.saving && !o.atSync && CM.rnd() < o.ps.team * 0.75 && CM.pathDist(m, o.x, o.y, b.x, b.y) < 220) {
          insertDetour(o, [b.x | 0, b.y | 0], 'trade'); push({ k: 'call', a: o.id, c: 'trade' });
          // antes de asomarse a por el tradeo, flash a donde está el rival (si le sobra una y no lo tiene ya a la vista)
          var dk = Math.hypot(o.x - a.x, o.y - a.y);
          if (spare(o, 'flash') && dk > 3 && dk < 16 && !los(m, o.x, o.y, a.x, a.y, smokes) && CM.rnd() < 0.3 + o.ps.smart * 0.5) { throwNade(o, { k: 'flash', p: [a.x | 0, a.y | 0] }); o.utilT = t; push({ k: 'call', a: o.id, c: 'nade', n: 'flash' }); }
        }
      });
      // tras una baja, el agresivo empuja; el paciente se queda
      if (a.ps.aggr > 0.62 && !a.custom && CM.rnd() < a.ps.aggr * 0.5 && !a.act) insertDetour(a, stepsToward(a, [b.x | 0, b.y | 0], 4), 'chase');
      dropGear(b);
      if (bomb.st === 'carried' && bomb.car === b.id) { bomb.st = 'dropped'; bomb.x = b.x; bomb.y = b.y; push({ k: 'drop', x: b.x, y: b.y }); assignPickup(); }
      if (bomb.planter === b.id) { bomb.planter = -1; if (bomb.st === 'carried') { bomb.st = 'dropped'; bomb.x = b.x; bomb.y = b.y; assignPickup(); } }
      if (bomb.defuser === b.id) bomb.defuser = -1;
      var ke = { k: 'kill', a: a.id, b: b.id, w: a.w, hs: hs ? 1 : 0 }; if (via) ke.n = via; if (b.blindUntil > t) ke.bl = 1; push(ke);
      // situación de clutch
      [tI, cI].forEach(function (ti) {
        var al = ag.filter(function (o) { return o.alive && o.ti === ti; }), en = ag.filter(function (o) { return o.alive && o.ti !== ti; });
        if (al.length === 1 && en.length >= 1 && !clutchCand[ti]) clutchCand[ti] = { id: al[0].id, vs: en.length };
      });
    }
    function stepsToward(a, target, n) {
      var f = CM.field(m, target[0], target[1]), x = a.x | 0, y = a.y | 0;
      for (var k = 0; k < n; k++) {
        var best = f[y * m.w + x], bx = x, by = y;
        for (var q = 0; q < 8; q++) { var nx = x + NB[q][0], ny = y + NB[q][1]; if (!fl(m, nx, ny) || (q >= 4 && (!fl(m, nx, y) || !fl(m, x, ny)))) continue; if (f[ny * m.w + nx] < best) { best = f[ny * m.w + nx]; bx = nx; by = ny; } }
        if (bx === x && by === y) break; x = bx; y = by;
      }
      return [x, y];
    }
    function insertDetour(a, cell, kind, extra) {
      var o = { p: cell, k: 'move', detour: kind }; if (extra) for (var e in extra) o[e] = extra[e];
      a.wps.splice(a.wi, 0, o); a.atSync = false; a.waitUntil = -1;
    }
    // ---- armas y utilidades en el suelo: al morir se cae el arma en la mano (como en CS) y una de sus granadas.
    // Quien pasa cerca y no está peleando recoge lo que le sirve más: un arma mejor (según precio y su arma favorita) o granadas que le falten.
    var ground = [];
    function dropGear(b) {
      if (b.w) ground.push({ x: b.x, y: b.y, w: b.w });
      // como en CS, de las granadas solo cae una (la de más valor que llevara)
      var pri = ['molo', 'he', 'smoke', 'flash'];
      for (var q = 0; q < pri.length; q++) if (b.nades[pri[q]] > 0) { var nd = {}; nd[pri[q]] = 1; ground.push({ x: b.x + 0.15, y: b.y + 0.1, n: nd }); break; }
    }
    function gunValue(a, w) {
      if (!w) return 0;
      var G2 = W[w], fav = a.p.favW, v = G2.price;
      if (w === 'awp') v = fav === 'awp' || CM.roleOf(a.p) === 'awper' ? 6000 : 2300; // los rifleros prefieren su rifle al AWP
      else if (w === 'ssg08') v = fav === 'ssg08' || fav === 'awp' ? 2600 : 1400;
      else if (G2.c === 'rifle') v += 400;
      if (fav && fav === w) v += 700;
      return v;
    }
    var NMAX = { smoke: 1, flash: 2, he: 1, molo: 1 };
    function nadeGain(a, n) { var g = 0, tot = 0, k; for (k in a.nades) tot += a.nades[k]; for (k in n) g += Math.max(0, Math.min(n[k], (NMAX[k] || 1) - (a.nades[k] || 0))); return Math.min(g, 4 - tot); }
    function wants(a, it) {
      if (it.n) return nadeGain(a, it.n) > 0;
      var c = W[it.w].c;
      if (c === 'pistol') return !a.prim && gunValue(a, it.w) > gunValue(a, a.pist) + 150;
      return gunValue(a, it.w) > gunValue(a, a.prim) * 1.15 + 200;
    }
    function take(a, it) {
      it.gone = true;
      if (it.n) {
        var got = {};
        for (var k in it.n) { var room = Math.min((NMAX[k] || 1) - (a.nades[k] || 0), 4 - Object.keys(a.nades).reduce(function (s2, q) { return s2 + a.nades[q]; }, 0)); var c2 = Math.max(0, Math.min(it.n[k], room)); if (c2) { a.nades[k] = (a.nades[k] || 0) + c2; it.n[k] -= c2; got[k] = c2; } }
        var left = false; for (k in it.n) if (it.n[k] > 0) left = true; if (left) it.gone = false;
        push({ k: 'grab', a: a.id, n: got, x: it.x, y: it.y }); return;
      }
      var old;
      if (W[it.w].c === 'pistol') { old = a.pist; a.pist = it.w; } else { old = a.prim; a.prim = it.w; }
      a.w = a.prim || a.pist; a.spray = 0;
      if (old) ground.push({ x: it.x, y: it.y, w: old });
      push({ k: 'grab', a: a.id, w: it.w, d: old || null, x: it.x, y: it.y });
    }
    function gearLogic() {
      if (!ground.length) return;
      for (var i = 0; i < ag.length; i++) {
        var a = ag[i];
        if (!a.alive || a.act || a.eng || a.under) continue;
        // recoger lo que tiene a los pies
        for (var j = 0; j < ground.length; j++) { var it = ground[j]; if (!it.gone && Math.hypot(a.x - it.x, a.y - it.y) < 0.9 && wants(a, it)) take(a, it); }
        // ¿desviarse a por algo? no si ya va, si la bomba aprieta o si es tarde en la ronda
        if (a.wps.slice(a.wi).some(function (w2) { return w2.grab; })) continue;
        if (planted && a.side === 'CT' && bomb.left < 22) continue;
        if (bomb.st === 'carried' && bomb.car === a.id && !a.saving) continue;
        if (!planted && t > RT - 15) continue;
        var best = null, bs = 0;
        for (j = 0; j < ground.length; j++) {
          var g2 = ground[j]; if (g2.gone || !wants(a, g2)) continue;
          var d = Math.hypot(a.x - g2.x, a.y - g2.y), lim = g2.n ? 3.5 : (a.saving ? 5 : 7.5);
          if (d > lim) continue;
          var pd = CM.pathDist(m, a.x, a.y, g2.x, g2.y); if (pd > lim * 13) continue;
          var sc = (g2.n ? 300 * nadeGain(a, g2.n) : gunValue(a, g2.w) - gunValue(a, W[g2.w].c === 'pistol' ? a.pist : a.prim)) / (1 + pd / 40);
          if (sc > bs) { bs = sc; best = g2; }
        }
        if (best) insertDetour(a, [best.x | 0, best.y | 0], 'grab', { grab: 1 });
      }
      for (var q = ground.length - 1; q >= 0; q--) if (ground[q].gone) ground.splice(q, 1);
    }
    function assignPickup() {
      var best = null, bd = 1e9;
      Ts.forEach(function (o) { if (!o.alive) return; var d = Math.hypot(o.x - bomb.x, o.y - bomb.y); if (d < bd) { bd = d; best = o; } });
      if (best) { best.wps.splice(best.wi, 0, { p: [bomb.x | 0, bomb.y | 0], k: 'move', pickup: 1 }); best.atSync = false; best.waitUntil = -1; }
    }

    function fire(a, b, d) {
      var w = W[a.w], sk = a.sk, bs = b.sk;
      var miss = baseMiss(sk.aim);
      var hr = handRed(sk.hand), hawk = tal(a, 'hawk') * CM.TALENTS.hawk.v;
      miss += (1 - w.rng) * (d / 18) * (1 - Math.min(0.3, sk.hand * 0.003)) * (1 - hawk);
      if (w.rps >= 3) miss += Math.min(0.25, a.spray * 0.028 * (1 - hr));
      miss -= (sk.hand - 60) * 0.0022; // control: primer disparo más limpio
      if (a.still > 0.6) miss -= (sk.gs - 60) * 0.0018; // lectura: mira bien colocada al aguantar
      if (t - a.lastMoveT < 0.55) miss += 0.11 - CM.clamp((a.sk.mov - 30) * 0.0016, 0, 0.1); // disparar recién parado (counter-strafe imperfecto)
      if (a.still > 1.2 && a.spray < 2) miss -= a.preaim ? 0.045 : 0.02;
      if (a.spray === 0) { miss -= sk.quick >= 100 ? (sk.quick - 95) * 0.004 : 0; if (a.p.favW === a.w) miss -= 0.02; }
      miss += (0.02 + Math.max(0, bs.mov - 30) * 0.0026) * (bs.mov >= 100 ? 1.4 : 1) * (b.moved ? 1.2 : 1);
      if (b.moved) miss += tal(b, 'runner') * CM.TALENTS.runner.v;
      if (a.hp < 60) { var res = sk.det <= 40 ? 0 : sk.det >= 100 ? 0.45 + (sk.det - 100) * 0.04 : (sk.det - 40) * 0.0075; res += tal(a, 'resilient') * CM.TALENTS.resilient.v; miss += (60 - a.hp) / 60 * 0.12 * (1 - Math.min(0.9, res)); }
      if (a.still > 0.5) miss -= tal(a, 'calm') * CM.TALENTS.calm.v;
      if (a.opened) miss -= tal(a, 'opening') * CM.TALENTS.opening.v;
      var wc = w.c;
      ['smgs', 'sniper'].forEach(function (k) { if (CM.TALENTS[k].w === wc) miss -= tal(a, k) * CM.TALENTS[k].v; });
      // fuego cruzado / apilamiento
      var mates = 0, focus = 0;
      ag.forEach(function (o) { if (o !== a && o.alive && o.ti === a.ti) { if (Math.hypot(o.x - a.x, o.y - a.y) < 2.2) mates++; if (o.tgt === b.id && o.phase === 'fire') focus++; } });
      miss += mates * 0.04 * (1 - Math.min(0.9, sk.tp * 0.011));
      if (focus) { miss -= tal(a, 'focus') * CM.TALENTS.focus.v; miss -= (sk.tp - 40) * 0.0026; } // equipo: tradeos y fuego cruzado
      var mineA = ag.filter(function (o) { return o.alive && o.ti === a.ti; }).length, theirA = ag.filter(function (o) { return o.alive && o.ti !== a.ti; }).length;
      if (theirA > mineA || a.hp < 60) miss += (75 - sk.det) * 0.0022; // determinación: no se viene abajo en inferioridad
      var solo = ag.filter(function (o) { return o.alive && o.ti === a.ti; }).length === 1;
      if (solo && (a.p.specials || []).indexOf('choker') >= 0) miss += 0.02;
      if (a.tm) { if (solo && a.tm.solo) miss += a.tm.solo; if (a.w === 'awp' && a.tm.awp) miss += a.tm.awp; if (a.tm.rifle && wc === 'rifle') miss += a.tm.rifle; }
      miss = CM.clamp(miss, 0.04, 0.96);
      a.spray++;
      var lucky = CM.rnd() < RNG.lucky;
      if (!lucky && CM.rnd() < miss) { var shown = CM.rnd() < 0.5; if (frames && shown) push({ k: 'shot', a: a.id, b: b.id, h: 0 }); return; } // el azar se consume igual con o sin grabación (repeticiones idénticas)
      var hsP = 0.15 + (sk.aim - 50) * 0.0028 + (sk.aim > 90 ? (sk.aim - 90) * 0.003 : 0);
      if (w.rps < 1 && sk.gs >= 100) hsP += (sk.gs - 90) * 0.004;
      ['pistols', 'rifles'].forEach(function (k) { if (CM.TALENTS[k].w === wc) hsP += tal(a, k) * CM.TALENTS[k].v; });
      if (solo || planted) hsP += tal(a, 'clutch') * CM.TALENTS.clutch.v;
      if (a.tradeOn === b.id && t - a.tradeT < 3) hsP += tal(a, 'trade') * CM.TALENTS.trade.v;
      hsP -= bs.mov >= 100 ? (bs.mov - 95) * 0.004 : 0;
      if (w.rps >= 3) hsP *= 1 - Math.min(0.8, a.spray * 0.09 * (1 - hr));
      var legP = 0.14 - (sk.aim - 50) * 0.0005;
      if (lucky) hsP = Math.max(hsP, 0.55);
      var r = CM.rnd(), zone = r < hsP ? 2 : r < hsP + legP ? 0 : 1;
      var dmg = w.d[zone] * Math.pow(w.rng, d * CELLU / 1500);
      if ((zone === 1 && b.arm > 0) || (zone === 2 && b.arm === 2)) dmg *= w.pen;
      dmg = Math.min(dmg, b.hp);
      b.hp -= dmg; b.dmgBy[a.id] = (b.dmgBy[a.id] || 0) + dmg; M.stats[a.p.id].dmg += dmg;
      if (frames) push({ k: 'shot', a: a.id, b: b.id, h: 1, hs: zone === 2 ? 1 : 0 });
      if (b.hp <= 0.5) kill(a, b, zone === 2);
      else if (b.hp < 45 && !b.retreated && !b.act && CM.rnd() < (1 - b.ps.nerve) * 0.6) { b.retreated = true; b.wantRetreat = true; }
    }

    function selectTarget(a, vis) {
      // 1) mantener objetivo
      for (var i = 0; i < vis.length; i++) if (vis[i].b.id === a.tgt) return vis[i];
      // 2) bomba
      for (i = 0; i < vis.length; i++) { var b = vis[i].b; if ((a.side === 'T' && b.act === 'defuse') || (a.side === 'CT' && b.act === 'plant')) return vis[i]; }
      // 3) amenaza (LEC/PER) o aleatorio
      if (CM.rnd() < Math.min(0.9, (a.sk.gs * 0.8 + a.sk.awa * 0.2) / 100)) {
        var best = null, bs = 1e9;
        vis.forEach(function (v) {
          var facing = Math.abs(CM.angDiff(v.b.ang, Math.atan2(a.y - v.b.y, a.x - v.b.x))) < FOV;
          var s = v.d * 1.0 + v.b.hp * (0.05 + a.sk.aim * 0.0006) - (facing ? 6 : 0);
          if (s < bs) { bs = s; best = v; }
        });
        return best;
      }
      return CM.pick(vis);
    }

    function combat(a) {
      if (!a.alive) return;
      if (a.act === 'plant' || a.act === 'defuse') { a.eng = false; return; }
      var blind = a.blindUntil > t;
      var vis = [];
      for (var j = 0; j < ag.length; j++) {
        var b = ag[j]; if (!b.alive || b.side === a.side) continue;
        var dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d > VIS) continue;
        if (!a.under !== !b.under) continue; // uno por debajo del puente y otro arriba
        if (!los(m, a.x, a.y, b.x, b.y, smokes)) continue;
        vis.push({ b: b, d: d });
        // memoria de información (cegado no ve nada: no apunta posiciones)
        if (blind) continue;
        if (a.side === 'CT') { var z = zoneOf(b.x, b.y); if (z) cMem[z][b.id] = 1; }
        else { var z2 = zoneOf(b.x, b.y); if (z2) tInfo[z2] = Math.max(tInfo[z2], 1) + 0.05; }
      }
      if (!vis.length) { a.tgt = -1; a.phase = ''; a.eng = false; a.spray = 0; return; }
      if (blind) { a.eng = true; a.phase = ''; a.tgt = -1; a.still = 0; return; } // al recuperar la vista vuelve a buscar el objetivo (antes se quedaba mirándolo sin disparar)
      // en inferioridad y a distancia: cantar la info y retroceder (según Lectura y agresividad)
      if (!a.fellBack && !a.act && !planted && vis.length >= 2 && a.hp > 0) {
        var closest = Math.min.apply(null, vis.map(function (q) { return q.d; }));
        var mates = ag.filter(function (o) { return o !== a && o.alive && o.ti === a.ti && Math.hypot(o.x - a.x, o.y - a.y) < 8; }).length;
        if (closest > 9 && mates === 0 && a.phase !== 'fire' && CM.rnd() < 0.35 + a.ps.smart * 0.55 - a.ps.aggr * 0.35) {
          a.fellBack = true; var home = a.side === 'CT' ? (a.zone && P[a.zone] ? P[a.zone] : spawnC.CT) : spawnC.T;
          var back = stepsToward(a, home, 6); insertDetour(a, back, 'fallback');
          a.wps.splice(a.wi + 1, 0, { p: back, k: 'wait', t: 4 + CM.rf(0, 4), look: [vis[0].b.x | 0, vis[0].b.y | 0], detour: 'fallback' });
          a.tgt = -1; a.phase = ''; a.eng = false; push({ k: 'call', a: a.id, c: 'fallback' }); return;
        }
      }
      var v = selectTarget(a, vis), b2 = v.b, th = Math.atan2(b2.y - a.y, b2.x - a.x);
      if (a.tgt !== b2.id || !a.phase) {
        a.tgt = b2.id; a.phase = 'turn'; a.noticed = false; a.spray = 0; a.shotAcc = 0; a.tgtNew = true;
        // CT usa HE contra grupos lejanos
        if ((a.side === 'CT' || a.coach === 'util') && a.nades.he > 0 && v.d > 7 && CM.rnd() < 0.2 + a.ps.smart * 0.3) throwNade(a, { k: 'he', p: [b2.x | 0, b2.y | 0] });
        else if ((a.side === 'CT' || a.coach === 'util') && a.nades.molo > 0 && !planted && vis.length >= 2 && v.d > 5 && CM.rnd() < 0.25 + a.ps.smart * 0.45) throwNade(a, { k: 'molo', p: [b2.x | 0, b2.y | 0] });
        if (a.side === 'T' && planted && b2.act === 'defuse' && a.nades.molo > 0) throwNade(a, { k: 'molo', p: [bomb.x | 0, bomb.y | 0] });
      }
      var diff = Math.abs(CM.angDiff(a.ang, th));
      if (a.phase === 'turn' && a.tgtNew) { a.tgtNew = false; a.preaim = diff < 0.3 && a.still > 0.8; }
      if (a.phase === 'turn') {
        if (diff > FOV && !a.noticed) {
          var shotAtMe = b2.tgt === a.id && b2.phase === 'fire';
          var pNotice = shotAtMe ? 0.6 : (0.04 + a.sk.awa * 0.008) * (a.still > 0.5 ? 1 : 0.7);
          if (CM.rnd() < pNotice) a.noticed = true; else { a.eng = false; return; }
        }
        a.eng = true;
        var rate = ((diff > FOV ? 0.7 * a.sk.awa + 0.3 * a.sk.quick : a.sk.quick) * 1.5 + 90) * Math.PI / 180;
        var dd = CM.angDiff(a.ang, th), step = rate * DT;
        if (Math.abs(dd) <= step + 0.05) {
          a.ang = th; a.phase = 'lock';
          var back = Math.abs(CM.angDiff(b2.ang, Math.atan2(a.y - b2.y, a.x - b2.x))) > FOV;
          a.engT = (back ? 0.10 : 0.15) + Math.max(0, (100 - a.sk.det) * 0.0008) + (65 - a.sk.quick) * 0.0065 + CM.rf(0, RNG.react) - (a.still > 1.2 ? 0.05 : a.still > 0.6 ? 0.02 : 0);
          // mira colocada: el rival aparece donde ya apuntaba (o donde lo oyó)
          if (a.preaim) a.engT = Math.min(a.engT, 0.04 + Math.max(0, (100 - a.sk.det) * 0.0004));
          // ventaja del que asoma: al que aguanta quieto le cuesta reaccionar a un rival que entra en movimiento
          var told = a.know && a.know.id === b2.id && t - a.know.t < 5; // le cantaron dónde estaba
          if (told) a.engT -= 0.03;
          if (b2.moved && a.still > 0.6 && !told && !(a.heard && a.heard.id === b2.id && t - a.heard.t < 2)) a.engT += 0.07;
          // quien se asoma sin saber dónde está el rival tarda en encontrarlo
          else if (a.moved && !told && !(a.heard && a.heard.id === b2.id && t - a.heard.t < 3)) a.engT += 0.08 * (1.2 - a.ps.alert);
        } else a.ang += Math.sign(dd) * step;
        return;
      }
      a.eng = true; a.ang = th;
      if (a.phase === 'lock') { a.engT -= DT; if (a.engT > 0) return; a.phase = 'fire'; a.shotAcc = 1; }
      if (a.phase === 'fire') {
        if (!firstKill && !a.firstEng && !ag.some(function (o) { return o.firstEng; })) a.firstEng = true;
        var w = W[a.w]; a.shotAcc += w.rps * DT;
        while (a.shotAcc >= 1 && b2.alive && a.alive) { a.shotAcc -= 1; fire(a, b2, v.d); }
      }
    }

    function advance(a) {
      var wp = a.wps[a.wi];
      if (wp && (wp.k === 'sync' || wp.k === 'wait')) throwAll(a, wp);
      a.wi++; a.atSync = false; a.waitUntil = -1;
    }

    function movement(a) {
      a.walking = false;
      // cegado: no anda y tampoco cuenta como «aguantar quieto» (antes salía de la flash con la ventaja de la mira colocada)
      if (a.alive && a.blindUntil > t) { a.moved = false; a.still = 0; return; }
      if (!a.alive || a.eng || a.act) { a.moved = false; a.still += DT; return; }
      // dentro del fuego: salir hacia su lado
      if (inFire(fires, a.x, a.y)) {
        var esc = stepsToward(a, spawnC[a.side], 3); moveAlong(m, a, esc[0], esc[1], W[a.w].spd * DT, null);
        a.moved = true; a.still = 0; a.lastMoveT = t; return;
      }
      // herido y poco determinado: retroceder unos pasos y esperar
      if (a.wantRetreat) { a.wantRetreat = false; var back = stepsToward(a, spawnC[a.side], 5); insertDetour(a, back, 'retreat'); a.wps.splice(a.wi + 1, 0, { p: back, k: 'wait', t: 3 + CM.rf(0, 3), detour: 'retreat' }); push({ k: 'call', a: a.id, c: 'retreat' }); }
      var wp = a.wps[a.wi];
      var late = a.side === 'T' && t > RT - 25 && !planted;
      if (!wp) { holdLook(a, null); a.moved = false; a.still += DT; return; }
      var holding = wp.k === 'hold' || wp.k === 'wait';
      // lo oído: el paciente apunta hacia allí; el agresivo puede salir a buscarlo
      if (a.heard && t - a.heard.t < 2.5 && holding && Math.abs(a.x - wp.p[0] - 0.5) < 0.3 && Math.abs(a.y - wp.p[1] - 0.5) < 0.3) {
        var hd = Math.hypot(a.heard.x - a.x, a.heard.y - a.y);
        if (hd < 11 && t - a.peekT > 8 && a.hp > 60 && !a.saving && !(planted && a.side === 'T') && CM.rnd() < (a.ps.aggr - 0.45) * 0.25) {
          a.peekT = t; insertDetour(a, stepsToward(a, [a.heard.x | 0, a.heard.y | 0], Math.min(5, Math.round(hd * 0.6))), 'peek'); push({ k: 'call', a: a.id, c: 'peek' });
          wp = a.wps[a.wi];
        } else if (CM.rnd() < 0.3 + a.ps.smart * 0.6) { turnToward(a, Math.atan2(a.heard.y - a.y, a.heard.x - a.x), 4 + a.sk.quick * 0.04); a.moved = false; a.still += DT; return; }
      }
      var tx = wp.p[0], ty = wp.p[1];
      var tol = wp.k === 'move' ? 0.15 : 0.45;
      var arrived = Math.abs(a.x - (tx + 0.5)) < tol && Math.abs(a.y - (ty + 0.5)) < tol;
      if (!arrived) {
        a.walking = !!wp.walk;
        var spd = W[a.w].spd * (a.side === 'CT' && a.zone && a.rotating ? 1.05 : 1) * (a.walking ? 0.52 : 1);
        a.blocked = false;
        arrived = moveAlong(m, a, tx, ty, spd * DT, late || a.saving ? null : fires);
        if (a.blocked) { a.moved = false; a.still += DT; return; } // espera a que se apague el fuego
        a.moved = true; a.still = 0; a.lastMoveT = t;
        // camino del tradeo o con un rival cantado cerca: avanza mirando hacia donde está (no hacia donde camina)
        var kn = a.know && t - a.know.t < 5 && Math.hypot(a.know.x - a.x, a.know.y - a.y) < 18 ? a.know : null;
        turnToward(a, kn ? Math.atan2(kn.y - a.y, kn.x - a.x) : a.face, 7);
        if (!arrived) return;
      } else { a.moved = false; a.still += DT; }
      if (wp.detour && wp.k === 'move') { a.wi++; return; }
      // en el waypoint
      if (wp.pickup) { a.wi++; return; }
      if (wp.k === 'move') { throwAll(a, wp); a.wi++; return; }
      if (wp.k === 'wait') {
        if (wp.lurk) { // lurker: sale 1-3 s después de que el grupo entre (o si ya no queda nadie esperando, o tarde en la ronda)
          var grp = Ts.some(function (o) { if (!o.alive || o === a) return false; if (o.atSync) return true; for (var q = o.wi; q < o.wps.length; q++) if (o.wps[q].k === 'sync') return true; return false; });
          if (a.waitUntil < 0 && (syncAt >= 0 || !grp || t > RT - 40)) a.waitUntil = Math.max(t, syncAt) + CM.rf(1, 3);
          holdLook(a, wp.look);
          if ((a.waitUntil >= 0 && t >= a.waitUntil) || late) advance(a);
          return;
        }
        if (a.waitUntil < 0) a.waitUntil = wp.until != null ? wp.until : t + (wp.t || 5);
        holdLook(a, wp.look);
        if (t >= a.waitUntil || late) advance(a);
        return;
      }
      if (wp.k === 'sync') { if (!a.atSync) { a.atSync = true; a.syncSince = t; } holdLook(a, wp.look); if (late) advance(a); return; }
      // hold
      holdLook(a, wp.look);
    }
    function turnToward(a, ang, rate) { var d = CM.angDiff(a.ang, ang), s = rate * DT; a.ang += Math.abs(d) <= s ? d : Math.sign(d) * s; }
    function holdLook(a, look) {
      var target;
      if (look) target = Math.atan2(look[1] + 0.5 - a.y, look[0] + 0.5 - a.x);
      else if (a.side === 'T') target = a.face;
      else target = a.face;
      if (target != null) turnToward(a, target, 5);
    }

    function saveLogic() {
      if (def.mode === 'aim') return; // en puntería no se salva: se pelea hasta el final
      var tA = aliveOf('T'), cA = aliveOf('CT');
      // T: ronda perdida sin plantar
      if (!planted && t > RT - 22 && tA.length <= 2 && cA.length >= tA.length + 2) {
        tA.forEach(function (a) { if (!a.saving && bomb.car !== a.id && CM.rnd() < a.ps.smart) { a.saving = true; a.wps = [{ p: spawnC.T.slice(), k: 'hold' }]; a.wi = 0; a.atSync = false; push({ k: 'call', a: a.id, c: 'save' }); } });
      }
      // CT: imposible desactivar a tiempo
      if (planted && bomb.defuser < 0) {
        cA.forEach(function (a) {
          if (a.saving) return;
          var need = (a.kit ? DEFK : DEF) + CM.pathDist(m, a.x, a.y, bomb.x, bomb.y) / 10 / W[a.w].spd + 0.5;
          if (bomb.left < need && CM.rnd() < a.ps.smart) { a.saving = true; a.wps = [{ p: spawnC.CT.slice(), k: 'hold' }]; a.wi = 0; push({ k: 'call', a: a.id, c: 'save' }); }
        });
      }
    }
    // oído: pasos (si no van en sigilo) y disparos
    function hearing() {
      ag.forEach(function (s) {
        if (!s.alive) return;
        var loud = s.eng && s.phase === 'fire' ? 40 : (s.moved && !s.walking ? 15 : 0);
        if (!loud) return;
        ag.forEach(function (o) {
          if (!o.alive || o.ti === s.ti || o.eng) return;
          var d = Math.hypot(o.x - s.x, o.y - s.y); if (d > loud) return;
          if (!los(m, o.x, o.y, s.x, s.y, null)) d *= 1.35; if (d > loud) return;
          if (CM.rnd() < 0.25 + o.ps.alert * 0.6) {
            o.heard = { x: s.x, y: s.y, t: t, id: s.id };
            var z = zoneOf(s.x, s.y); if (z && o.side === 'CT' && CM.rnd() < o.ps.smart) cMem[z][s.id] = 1;
            if (z && o.side === 'T') tInfo[z] = Math.max(tInfo[z], 1) + 0.02;
          }
        });
      });
    }
    function syncRelease() {
      var waiting = Ts.filter(function (a) { return a.alive && a.atSync; });
      if (!waiting.length) return;
      var pending = Ts.filter(function (a) {
        if (!a.alive || a.atSync) return false;
        for (var k = a.wi; k < a.wps.length; k++) if (a.wps[k].k === 'sync') return true;
        return false;
      });
      var timeout = waiting.some(function (a) { return t - a.syncSince > 14; });
      if (!pending.length || timeout) { waiting.forEach(advance); if (syncAt < 0) syncAt = t; }
    }

    function decideDefault() {
      decided = true;
      var s = tInfo.A < tInfo.B ? 'A' : tInfo.B < tInfo.A ? 'B' : CM.pick(['A', 'B']);
      chosenSite = s;
      var smokeLeft = def.smokes[s].slice(), mUsed = false;
      // el Soporte coge primero los humos
      Ts.slice().sort(function (a, b) { return (b.role === 'support') - (a.role === 'support'); }).forEach(function (a) {
        if (!a.alive) return;
        var best = null, bd = 1e9;
        def.routes[s].forEach(function (r) { var e = P[r[r.length - 2]], d = CM.pathDist(m, a.x, a.y, e[0], e[1]); if (d < bd) { bd = d; best = r; } });
        var entry = P[best[best.length - 2]], sync = { p: entry.slice(), k: 'sync' };
        if (smokeLeft.length && a.nades.smoke > 0) sync.nade = { k: 'smoke', p: smokeLeft.shift() };
        else if (a.nades.molo > 0 && !mUsed) { mUsed = true; sync.nade = { k: 'molo', p: P[def.ct[s][0][0]].slice() }; }
        else if (a.nades.flash > 0) sync.nade = { k: 'flash', p: P[s].slice() };
        var keepPick = a.wps[a.wi] && a.wps[a.wi].pickup ? [a.wps[a.wi]] : [];
        if (a.role === 'lurker') { sync.k = 'wait'; sync.lurk = 1; delete sync.nade; } // espera a que entren los demás y llega tarde, por su cuenta
        a.wps = keepPick.concat([sync, { p: jitter(m, P[s], 2), k: 'hold', site: 1 }]); a.wi = 0; a.atSync = false; a.waitUntil = -1;
      });
    }

    function ctRotation() {
      if (cMem.done || def.mode === 'aim') return;
      if (!cMem.rot) {
        ['A', 'B'].forEach(function (z) { if (!cMem.rot && Object.keys(cMem[z]).length >= 2) { cMem.rot = z; var gs = 0; Cs.forEach(function (c) { gs += c.sk.gs; }); cMem.rotAt = t + Math.max(0.5, 3.2 - gs / 5 * 0.025); } });
        return;
      }
      if (t < cMem.rotAt) return;
      cMem.done = true;
      var z = cMem.rot, other = z === 'A' ? 'B' : 'A', anchorKept = false;
      // el Ancla no rota nunca; si hay uno en el otro site, él es quien se queda
      Cs.forEach(function (c) { if (c.alive && c.role === 'anchor' && c.zone !== z) { c.stay = true; if (c.zone === other) anchorKept = true; } });
      Cs.forEach(function (c) {
        if (!c.alive || c.zone === z || c.stay) return;
        if (c.zone === other && !anchorKept) { anchorKept = true; return; }
        var h = CM.pick(def.ct[z]);
        c.wps = [{ p: jitter(m, P[h[0]], 1), k: 'hold', look: P[h[1]].slice() }]; c.wi = 0; c.zone = z; c.rotating = true;
        push({ k: 'call', a: c.id, c: 'rotate' });
      });
    }

    function onPlant(a) {
      planted = true; bomb.st = 'planted'; bomb.x = a.x; bomb.y = a.y; bomb.left = BT; bomb.site = CM.siteOfPoint(def, a.x | 0, a.y | 0) || chosenSite;
      a.earn += 300; M.stats[a.p.id].pl++;
      push({ k: 'plant', a: a.id, site: bomb.site, x: a.x, y: a.y });
      var holds = def.ct[bomb.site], sc = def.spawnCT, ctLook = [sc[0] + (sc[2] >> 1), sc[1] + (sc[3] >> 1)];
      var pp = (def.postplant && def.postplant[bomb.site]) || holds.map(function (h) { return h[0]; });
      var post = CM.postOf(planT);
      Ts.forEach(function (o, k) {
        if (!o.alive || o === a) return;
        if (post === 'own' && o.wps.length) { var lw = o.wps[o.wps.length - 1]; if (!lw.look) lw.look = ctLook; return; } // respeta tus posiciones
        var spot = post === 'bomb' ? nearBomb(k) : (P[pp[k % pp.length]] || P[bomb.site]);
        o.wps = [{ p: post === 'bomb' ? spot : jitter(m, spot, 2), k: 'hold', look: post === 'bomb' ? [bomb.x | 0, bomb.y | 0] : ctLook }]; o.wi = 0; o.atSync = false;
      });
      a.wps = [{ p: jitter(m, [a.x | 0, a.y | 0], 2), k: 'hold', look: ctLook }]; a.wi = 0;
      retake = { mode: CM.retakeOf(planC), go: false, at: regroupPoint() };
      var cAl = aliveOf('CT'), tAl = aliveOf('T');
      if (retake.mode === 'save' && cAl.length <= 2 && tAl.length >= cAl.length + 1) {
        cAl.forEach(function (o) { if (!o.saving) { o.saving = true; o.wps = [{ p: spawnC.CT.slice(), k: 'hold' }]; o.wi = 0; push({ k: 'call', a: o.id, c: 'save' }); } });
        retake.go = true; return;
      }
      if (retake.mode === 'group' && retake.at) {
        cAl.forEach(function (o) { if (!o.saving) { o.wps = [{ p: jitter(m, retake.at, 1), k: 'hold', look: [bomb.x | 0, bomb.y | 0] }]; o.wi = 0; o.rotating = true; } });
        return;
      }
      retake.go = true; goRetake();
    }
    function goRetake() { Cs.forEach(function (o) { if (o.alive && !o.saving) { o.wps = [{ p: [bomb.x | 0, bomb.y | 0], k: 'hold' }]; o.wi = 0; o.rotating = true; } }); }
    // punto de reagrupamiento: un punto del mapa entre la base CT y la bomba, a unas 14 celdas de ella
    function regroupPoint() {
      var sc = spawnC.CT, dS = CM.pathDist(m, sc[0], sc[1], bomb.x | 0, bomb.y | 0), best = null, bd = 1e9;
      for (var n in P) {
        var q = P[n], db = CM.pathDist(m, q[0], q[1], bomb.x | 0, bomb.y | 0), ds = CM.pathDist(m, sc[0], sc[1], q[0], q[1]);
        if (db >= 1e9 || ds >= dS || db < 9) continue;
        var sc2 = Math.abs(db - 14) + Math.max(0, ds + db - dS) * 0.5; if (sc2 < bd) { bd = sc2; best = q; }
      }
      return best ? best.slice() : null;
    }
    // reagrupados: entran cuando hay 3 (o todos los vivos) en el punto, o cuando ya no queda tiempo
    function retakeLogic() {
      if (!retake || retake.go || bomb.st !== 'planted') return;
      var cAl = aliveOf('CT').filter(function (o) { return !o.saving; }); if (!cAl.length) return;
      var there = cAl.filter(function (o) { return Math.hypot(o.x - retake.at[0] - 0.5, o.y - retake.at[1] - 0.5) < 4; }).length;
      var need = Math.max.apply(null, cAl.map(function (o) { return (o.kit ? DEFK : DEF) + CM.pathDist(m, o.x, o.y, bomb.x, bomb.y) / 10 / W[o.w].spd; }));
      if (there >= Math.min(3, cAl.length) || bomb.left < need + 6) { retake.go = true; goRetake(); cAl.forEach(function (o) { push({ k: 'call', a: o.id, c: 'retake' }); }); }
    }
    // huecos alrededor de la bomba (fuego cruzado corto)
    function nearBomb(k) {
      var ang = k * 2.4 + CM.rf(-0.3, 0.3);
      for (var r = 5; r >= 1; r--) { var x = Math.round(bomb.x + Math.cos(ang) * r), y = Math.round(bomb.y + Math.sin(ang) * r); if (fl(m, x, y) && CM.pathDist(m, x, y, bomb.x | 0, bomb.y | 0) < 12) return [x, y]; }
      return [bomb.x | 0, bomb.y | 0];
    }

    // IA: se oye el desactivado. Los T vivos que no estén cegados ni salvando van a por quien desactiva;
    // el que esté a tiro de granada tira molotov o HE a la bomba para cortar el defuse.
    function denyDefuse() {
      var dfz = ag[bomb.defuser]; if (!dfz || !dfz.alive) return;
      Ts.forEach(function (o) {
        if (!o.alive || o.saving || o.goDef) return;
        if (o.blindUntil > t) return; // cegado: no puede ir todavía (lo reintentará en el siguiente tick)
        var d = CM.pathDist(m, o.x, o.y, bomb.x, bomb.y);
        o.goDef = true; o.saving = false;
        if (d < 18) { if (o.nades.molo > 0) throwNade(o, { k: 'molo', p: [bomb.x | 0, bomb.y | 0] }); else if (o.nades.he > 0) throwNade(o, { k: 'he', p: [bomb.x | 0, bomb.y | 0] }); }
        if (o.eng) return; // ya está peleando: sigue con su duelo
        o.wps = [{ p: [bomb.x | 0, bomb.y | 0], k: 'hold', look: [bomb.x | 0, bomb.y | 0] }]; o.wi = 0; o.atSync = false; o.waitUntil = -1; o.walking = false;
        push({ k: 'call', a: o.id, c: 'go' });
      });
    }
    function bombLogic() {
      if (bomb.st === 'dropped') {
        // si nadie va a por la bomba (murió quien iba), asignar a otro T
        var going = Ts.some(function (o) { return o.alive && o.wps.slice(o.wi).some(function (w) { return w.pickup; }); });
        if (!going) assignPickup();
        Ts.forEach(function (o) {
          if (o.alive && bomb.st === 'dropped' && Math.hypot(o.x - bomb.x, o.y - bomb.y) < 0.9) {
            bomb.st = 'carried'; bomb.car = o.id; push({ k: 'pick', a: o.id });
            o.wps = o.wps.filter(function (w) { return !w.pickup; }); if (o.wi > o.wps.length - 1) o.wi = Math.max(0, o.wps.length - 1);
          }
        });
      }
      if (bomb.st === 'carried') {
        var c = ag[bomb.car];
        if (c.alive && !c.act) {
          var s = CM.siteOfPoint(def, c.x | 0, c.y | 0);
          var final = c.wi >= c.wps.length - 1, lastW = c.wps[c.wps.length - 1];
          // en tácticas propias se planta en el punto marcado (si ese punto está en un sitio)
          if (final && c.custom && lastW && CM.siteOfPoint(def, lastW.p[0], lastW.p[1]) && t <= RT - 20 && Math.hypot(c.x - lastW.p[0] - 0.5, c.y - lastW.p[1] - 0.5) > 1.2) final = false;
          if (s && !c.eng && (final || t > RT - 20)) { c.act = 'plant'; c.plantLeft = PLANT + DT; /* se descuenta ya en este tick: dura PLANT exactos */ bomb.planter = c.id; }
          // tarde y sin ruta a un sitio: ir al más cercano
          if (t > RT - 25 && !s) {
            var lastP = c.wps[c.wps.length - 1]; if (!lastP || !CM.siteOfPoint(def, lastP.p[0], lastP.p[1])) {
              var tgtSite = chosenSite || (CM.pathDist(m, c.x, c.y, P.A[0], P.A[1]) < CM.pathDist(m, c.x, c.y, P.B[0], P.B[1]) ? 'A' : 'B');
              c.wps = [{ p: P[tgtSite].slice(), k: 'hold', site: 1 }]; c.wi = 0; c.atSync = false; c.waitUntil = -1;
            }
          }
        }
        if (c.alive && c.act === 'plant') {
          c.plantLeft -= DT;
          if (c.plantLeft <= 1e-6) { c.act = ''; bomb.planter = -1; onPlant(c); }
        }
      } else if (bomb.st === 'planted') {
        bomb.left -= DT;
        if (bomb.defuser < 0) {
          Cs.forEach(function (o) {
            if (bomb.defuser >= 0 || !o.alive || o.eng || o.saving) return;
            if (Math.hypot(o.x - bomb.x, o.y - bomb.y) < 1.3) { bomb.defuser = o.id; o.act = 'defuse'; o.defLeft = o.kit ? DEFK : DEF; push({ k: 'defstart', a: o.id, kit: o.kit ? 1 : 0 }); }
          });
        } else {
          var dfz = ag[bomb.defuser];
          if (!dfz.alive) { bomb.defuser = -1; Ts.forEach(function (o) { o.goDef = false; }); }
          else {
            denyDefuse();
            // si aparece un T y quedan muchos segundos, aborta el defuse para pelear
            var threat = Ts.some(function (o) { return o.alive && los(m, dfz.x, dfz.y, o.x, o.y, smokes) && Math.hypot(o.x - dfz.x, o.y - dfz.y) < 25; });
            if (threat && dfz.defLeft > 2.5 && bomb.left > dfz.defLeft + 3) { dfz.act = ''; bomb.defuser = -1; }
            else { dfz.defLeft -= DT; if (dfz.defLeft <= 1e-6) { dfz.act = ''; M.stats[dfz.p.id].df++; dfz.earn += 300; push({ k: 'defuse', a: dfz.id }); return 'defuse'; } }
          }
        }
        if (bomb.left <= 1e-6) { push({ k: 'boom' }); return 'bomb'; }
      }
      return null;
    }

    function projectiles() {
      for (var i = projs.length - 1; i >= 0; i--) {
        var p = projs[i]; if (t < p.pop) continue;
        projs.splice(i, 1);
        if (p.k === 'smoke') { smokes.push({ x: p.x, y: p.y, r: 3.2, until: t + 17 }); push({ k: 'smoke', x: p.x, y: p.y, dur: 17 }); }
        else if (p.k === 'flash') {
          push({ k: 'flash', x: p.x, y: p.y });
          ag.forEach(function (o) {
            if (!o.alive) return;
            var d = Math.hypot(o.x - p.x, o.y - p.y); if (d > 16 || !los(m, o.x, o.y, p.x, p.y, smokes)) return;
            var face = Math.abs(CM.angDiff(o.ang, Math.atan2(p.y - o.y, p.x - o.x)));
            var dur = (face < 1.2 ? 1.9 : 0.5) * (1 - d / 18);
            if (o.ti === ag[p.by].ti) dur *= 0.25;
            if (dur > 0.25) { o.blindUntil = Math.max(o.blindUntil, t + dur); o.phase = o.phase === 'fire' ? 'lock' : o.phase; o.engT = 0.2; }
          });
        } else if (p.k === 'molo') {
          fires.push({ x: p.x, y: p.y, r: 2.4, until: t + 7, by: p.by }); push({ k: 'fire', x: p.x, y: p.y, dur: 7 });
        } else if (p.k === 'he') {
          push({ k: 'he', x: p.x, y: p.y });
          ag.forEach(function (o) {
            if (!o.alive) return;
            var d = Math.hypot(o.x - p.x, o.y - p.y); if (d > 4.5 || !los(m, o.x, o.y, p.x, p.y, null)) return;
            var dmg = 98 * (1 - d / 4.5) * (o.arm ? 0.6 : 1);
            if (o.ti === ag[p.by].ti) dmg *= 0.5;
            dmg = Math.min(dmg, o.hp);
            o.hp -= dmg; if (o.ti !== ag[p.by].ti) { o.dmgBy[p.by] = (o.dmgBy[p.by] || 0) + dmg; M.stats[ag[p.by].p.id].dmg += dmg; }
            if (o.hp <= 0.5) kill(ag[p.by], o, false, 'he');
          });
        }
      }
      for (var s = smokes.length - 1; s >= 0; s--) if (smokes[s].until <= t) smokes.splice(s, 1);
      // el humo apaga el fuego
      for (var q = fires.length - 1; q >= 0; q--) {
        var fz = fires[q], out = fz.until <= t || smokes.some(function (sm) { return Math.hypot(sm.x - fz.x, sm.y - fz.y) < sm.r + 0.5; });
        if (out) { fires.splice(q, 1); continue; }
        ag.forEach(function (o) {
          if (!o.alive || !inFire([fz], o.x, o.y)) return;
          var by = ag[fz.by], dmg = Math.min(o.hp, (o.ti === by.ti ? 2 : 4));
          o.hp -= dmg; if (o.ti !== by.ti) { o.dmgBy[fz.by] = (o.dmgBy[fz.by] || 0) + dmg; M.stats[by.p.id].dmg += dmg; }
          if (o.hp <= 0.5) kill(by.ti !== o.ti ? by : (ag.filter(function (e) { return e.ti !== o.ti; })[0]), o, false, 'molo');
        });
      }
    }

    function snapshot() {
      if (!frames) return;
      var f = new Array(ag.length * 6);
      for (var i = 0; i < ag.length; i++) {
        var a = ag[i], fl2 = (a.alive ? 1 : 0) | (a.act === 'plant' ? 2 : 0) | (a.act === 'defuse' ? 4 : 0) | (a.blindUntil > t ? 8 : 0) | (bomb.st === 'carried' && bomb.car === i ? 16 : 0) | (a.eng && a.phase === 'fire' ? 32 : 0) | (a.walking ? 64 : 0) | (a.saving ? 128 : 0) | (a.under ? 256 : 0) | (a.kit && a.side === 'CT' ? 512 : 0);
        f[i * 6] = Math.round(a.x * 100) / 100; f[i * 6 + 1] = Math.round(a.y * 100) / 100; f[i * 6 + 2] = Math.round(a.ang * 100) / 100;
        f[i * 6 + 3] = Math.max(0, Math.round(a.hp)); f[i * 6 + 4] = fl2; f[i * 6 + 5] = a.w;
      }
      frames.push({ t: Math.round(t * 10) / 10, a: f, b: [bomb.st === 'carried' ? 0 : bomb.st === 'dropped' ? 1 : bomb.st === 'none' ? 3 : 2, Math.round(bomb.x * 100) / 100, Math.round(bomb.y * 100) / 100, Math.round(bomb.left * 10) / 10, bomb.car], e: curEv });
      curEv = [];
    }

    snapshot();
    var order = ag.slice(), endReason = null, guard = 0;
    while (!endReason && guard++ < 3000) {
      t += DT;
      projectiles();
      CM.shuffle(order);
      for (i = 0; i < order.length; i++) combat(order[i]);
      if (!decided && t >= decideAt) decideDefault();
      syncRelease();
      ctRotation();
      saveLogic();
      retakeLogic();
      for (i = 0; i < ag.length; i++) { var qa = ag[i]; if (qa.nq && qa.nq.length && qa.alive && t >= qa.nq[0].at) throwNade(qa, qa.nq.shift().nd); }
      for (i = 0; i < ag.length; i++) movement(ag[i]);
      hearing();
      utilLogic();
      gearLogic();
      endReason = bombLogic();
      var tA = aliveOf('T').length, cA = aliveOf('CT').length;
      if (!endReason) {
        if (cA === 0) endReason = 'elim_ct';
        else if (tA === 0 && !planted) endReason = 'elim_t';
        else if (!planted && t >= RT) endReason = 'time';
      }
      snapshot();
    }
    if (!endReason) endReason = 'time';
    var winSide = (endReason === 'bomb' || endReason === 'elim_ct') ? 'T' : 'CT';
    var winTeam = winSide === 'T' ? tI : cI;
    // KAST y clutch
    ag.forEach(function (a) {
      var s = M.stats[a.p.id]; s.r++;
      if (a.kills || a.assistR || a.alive || a.tradedR) s.kast++;
      if (a.kills >= 3) s.mk++;
    });
    var cc = clutchCand[winTeam];
    if (cc && ag[cc.id].alive) M.stats[ag[cc.id].p.id].cl++;
    var reasonTxt = { bomb: 'Bomba detonada', defuse: 'Bomba desactivada', elim_ct: 'Eliminación', elim_t: 'Eliminación', time: 'Tiempo agotado' }[endReason];
    return {
      tI: tI, cI: cI, winSide: winSide, winTeam: winTeam, reason: endReason === 'elim_ct' || endReason === 'elim_t' ? 'elim' : endReason, reasonTxt: reasonTxt,
      planted: planted, site: bomb.site || chosenSite, frames: frames, events: ev, dur: t,
      planTid: planT.id, planCid: planC.id, clutch: cc && ag[cc.id].alive ? cc : null,
      agents: ag.map(function (a) { return { id: a.id, ti: a.ti, pi: a.pi, side: a.side, pid: a.p.id, nick: a.p.nick, alive: a.alive, money0: a.money0, w0: a.w0, arm0: a.arm0, prim: a.prim, pist: a.pist, arm: a.arm, kit: a.kit, nades: a.nades, earn: a.earn, kills: a.kills }; })
    };
  }
  CM.simRound = simRound;

  // ------------------------------------------------------------------ simulación estadística rápida (IA vs IA)
  CM.teamStrength = function (players) {
    var s = 0; players.forEach(function (p) {
      var k = p.sk; s += k.aim * 0.26 + k.quick * 0.14 + k.hand * 0.12 + k.det * 0.12 + k.awa * 0.1 + k.mov * 0.08 + k.gs * 0.1 + k.tp * 0.08;
    }); return s / players.length;
  };
  CM.quickMatch = function (pa, pb) {
    var sa = CM.teamStrength(pa) + CM.gauss() * 2.5, sb = CM.teamStrength(pb) + CM.gauss() * 2.5;
    var p = 1 / (1 + Math.exp(-(sa - sb) / 6)), a = 0, b = 0, target = ENG.MR + 1;
    while (a < target && b < target) {
      if (CM.rnd() < p) a++; else b++;
      if (a === target - 1 && b === target - 1) target += 3;
    }
    return [a, b];
  };
})(typeof window !== 'undefined' ? window : globalThis);
