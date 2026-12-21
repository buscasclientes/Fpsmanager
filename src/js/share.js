/* Retos entre amigos (sin servidor): tu equipo viaja dentro de un enlace.
   Formatos (versión 1), pensados para guardarse tal cual en Supabase más adelante (ver docs/ONLINE.md):
   - tarjeta de equipo: { n nombre, g tag, c color, d división, p [5 jugadores], tc tácticas del mapa del reto (si es de 5 contra 5) }
   - jugador: { n, c país, a edad, s [8 skills ×10, en el orden de CM.SKILL_KEYS], sp, f arma, m mapa, tr rasgos, ta talentos, pp, l líder, e energía, o forma, j sobrecarga, fa cara }
   - reto:      { k 'r', v, id, s semilla, m mapa, t fecha, o club de origen, a tarjeta del retador }
   - resultado: { k 'x', v, id, s, m, t, o, a tarjeta del retador, b tarjeta del retado, sc [a, b] marcador visto por quien jugó }
   El partido sale de (a, b, mapa, semilla): cualquiera que abra el resultado lo vuelve a simular igual y lo puede ver. */
(function (G) {
  var CM = G.CM, SH = CM.share = {};
  SH.V = 1;
  SH.MAPS = ['dust2', 'borgo', 'deposito', 'patio', 'plaza', 'aim'];
  SH.HIST_MAX = 15;
  var HEX = /^#[0-9a-fA-F]{6}$/, KEY = /^[A-Za-z]{1,12}$/;

  function txt(v, n) { return String(v == null ? '' : v).replace(/[^0-9A-Za-zÀ-ÖØ-öø-ÿ _.,()·:+\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, n); }
  function num(v, a, b, d) { v = +v; return isFinite(v) ? CM.clamp(v, a, b) : d; }
  function int(v, a, b, d) { return Math.round(num(v, a, b, d)); }
  function own(o, k) { return o && Object.prototype.hasOwnProperty.call(o, k); }
  SH.mapName = function (id) { return (CM.MAPS[id] && CM.MAPS[id].name) || id; };

  // identificador anónimo del club (para reconocer tus propios retos); no contiene datos personales
  SH.clubId = function (S) {
    if (!/^[a-z0-9]{6,16}$/.test(S.shareId || '')) S.shareId = (Math.floor(Math.random() * 2176782336)).toString(36) + Date.now().toString(36).slice(-4);
    return S.shareId;
  };

  // ------------------------------------------------------------------ tarjetas
  function slimPlayer(p) {
    var o = { n: p.nick, c: p.country, a: p.age, s: CM.SKILL_KEYS.map(function (k) { return Math.round((+p.sk[k] || 1) * 10); }) };
    if (p.specials && p.specials.length) o.sp = p.specials.slice(0, 4);
    if (p.favW) o.f = p.favW; if (p.favMap) o.m = p.favMap;
    if (p.traits && p.traits.length) o.tr = p.traits.slice(0, 4);
    if (p.talents && Object.keys(p.talents).length) o.ta = p.talents;
    if (p.pp) o.pp = Math.round(p.pp);
    if (p.sk && p.sk.lead) o.ld = Math.round(p.sk.lead); // liderazgo 0-100 (los códigos viejos traían o.l = nivel 0-15)
    o.e = Math.round(CM.enOf ? CM.enOf(p) : 100); o.o = Math.round(CM.fmOf ? CM.fmOf(p) : 50); if (p.inj) o.j = 1;
    if (p.face) o.fa = p.face;
    return o;
  }
  SH.card = function (S, mapId) {
    var u = S.teams[S.userId], pl = CM.lineupPlayers(S, S.userId);
    mapId = CM.MAP_POOL.indexOf(mapId) >= 0 ? mapId : 'dust2';
    var tac = S.tac && S.tac[mapId] ? S.tac[mapId] : CM.defaultTac(mapId);
    return { n: u.name, g: u.tag, c: u.color, d: (S.league && S.league.div) || 7, p: pl.map(slimPlayer), tc: JSON.parse(JSON.stringify({ T: tac.T, CT: tac.CT, eco: tac.eco, ecoTh: tac.ecoTh })) };
  };

  // árbol genérico de tácticas: solo claves simples, números finitos, textos limpios y tamaños acotados
  function cleanTac(v, d) {
    if (d > 7) return null;
    if (Array.isArray(v)) return v.slice(0, 40).map(function (x) { return cleanTac(x, d + 1); });
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).slice(0, 30).forEach(function (k) { if (KEY.test(k)) o[k] = cleanTac(v[k], d + 1); }); return o; }
    if (typeof v === 'string') return txt(v, 40);
    if (typeof v === 'number') return isFinite(v) ? CM.clamp(v, -100000, 100000) : 0;
    if (typeof v === 'boolean') return v;
    return null;
  }
  function pt(v) { return Array.isArray(v) && v.length === 2 && isFinite(+v[0]) && isFinite(+v[1]) ? [CM.clamp(+v[0], 0, 63), CM.clamp(+v[1], 0, 63)] : null; }
  // un plan solo vale con 5 jugadores y puntos dentro del mapa (un jugador sin recorrido, como en el editor, se permite); si un bando se queda sin planes, el motor usa los de serie
  function cleanPlans(list) {
    return (Array.isArray(list) ? list : []).slice(0, 16).map(function (pl) {
      if (!pl || typeof pl !== 'object' || !Array.isArray(pl.players) || pl.players.length !== 5) return null;
      pl = cleanTac(pl, 0); var good = true;
      pl.players = pl.players.map(function (x) {
        var wps = (x && Array.isArray(x.wps) ? x.wps : []).filter(function (w) { return w && typeof w === 'object'; }).map(function (w) {
          var p = pt(w.p); if (!p) return null; w.p = p;
          if (w.look != null) { w.look = pt(w.look); if (!w.look) delete w.look; }
          // granadas: una de cada tipo como mucho (wp.nade + wp.more)
          var nl = [w.nade].concat(Array.isArray(w.more) ? w.more : []).map(function (n) { var np = n && pt(n.p); return np && typeof n.k === 'string' && own(CM.NADES, n.k) ? { k: n.k, p: np } : null; }).filter(Boolean), seenK = {};
          nl = nl.filter(function (n) { if (seenK[n.k]) return false; seenK[n.k] = 1; return true; });
          delete w.nade; delete w.more; if (nl[0]) w.nade = nl[0]; if (nl.length > 1) w.more = nl.slice(1);
          return w;
        }).filter(Boolean);
        if (!wps.length && x && Array.isArray(x.wps) && x.wps.length) good = false; // tenía recorrido pero era inválido
        return { wps: wps };
      });
      return good ? pl : null;
    }).filter(Boolean);
  }
  function cleanPlayer(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.s)) return null;
    var p = { n: CM.cleanNick(o.n) || 'jugador', c: /^[A-Z]{2}$/.test(o.c) ? o.c : 'ES', a: int(o.a, 14, 50, 20), s: CM.SKILL_KEYS.map(function (k, i) { return int(o.s[i], 10, 1100, 300); }) };
    var sp = (Array.isArray(o.sp) ? o.sp : []).filter(function (k) { return typeof k === 'string' && own(CM.SPECIALS, k); }).slice(0, 4); if (sp.length) p.sp = sp;
    if (typeof o.f === 'string' && own(CM.WEAPONS, o.f)) p.f = o.f;
    if (typeof o.m === 'string' && own(CM.MAPS, o.m)) p.m = o.m;
    var tr = (Array.isArray(o.tr) ? o.tr : []).filter(function (k) { return typeof k === 'string' && own(CM.TRAITS, k); }).slice(0, 4); if (tr.length) p.tr = tr;
    if (o.ta && typeof o.ta === 'object') { var ta = {}; Object.keys(o.ta).forEach(function (k) { if (own(CM.TALENTS, k)) ta[k] = int(o.ta[k], 0, CM.TALENTS[k].max, 0); }); if (Object.keys(ta).length) p.ta = ta; }
    if (o.pp) p.pp = int(o.pp, 0, 100000, 0);
    if (o.l) p.l = int(o.l, 0, 20, 0);
    if (o.ld) p.ld = int(o.ld, 0, 100, 0);
    p.e = int(o.e, 0, 100, 100); p.o = int(o.o, 0, 100, 50); if (o.j) p.j = 1;
    if (o.fa && typeof o.fa === 'object') { var fa = {}; Object.keys(o.fa).slice(0, 16).forEach(function (k) { if (KEY.test(k)) fa[k] = int(o.fa[k], 0, 40, 0); }); p.fa = fa; }
    return p;
  }
  SH.cleanCard = function (c) {
    if (!c || typeof c !== 'object' || !Array.isArray(c.p)) return null;
    var p = c.p.slice(0, 5).map(cleanPlayer).filter(Boolean); if (p.length !== 5) return null;
    var tc = c.tc && typeof c.tc === 'object' ? c.tc : {}, eco = txt(tc.eco, 12);
    var out = { n: txt(c.n, 22) || 'Clan', g: txt(c.g, 5).toUpperCase().replace(/[^0-9A-Z]/g, '') || 'CLAN', c: HEX.test(c.c) ? c.c : '#888888', d: int(c.d, 1, 7, 7), p: p, tc: { T: cleanPlans(tc.T), CT: cleanPlans(tc.CT), eco: eco || 'normal' } };
    if (tc.ecoTh && typeof tc.ecoTh === 'object') out.tc.ecoTh = cleanTac(tc.ecoTh, 5);
    return out;
  };
  SH.cardAvg = function (c) { var s = 0; c.p.forEach(function (p) { p.s.forEach(function (v) { s += v / 10; }); }); return Math.round(s / (c.p.length * CM.SKILL_KEYS.length)); };

  // ------------------------------------------------------------------ partido
  function matchTeam(c, side, mapId, withTac) {
    return {
      id: 'duel' + side, name: c.n, tag: c.g, color: c.c, user: false,
      players: c.p.map(function (o, i) {
        var sk = {}; CM.SKILL_KEYS.forEach(function (k, j) { sk[k] = o.s[j] / 10; }); sk.lead = o.ld != null ? o.ld : (o.l || 0) * 5;
        return { id: side + i, nick: o.n, country: o.c, age: o.a, sk: sk, specials: (o.sp || []).slice(), favW: o.f || null, favMap: o.m || null, traits: (o.tr || []).slice(), talents: JSON.parse(JSON.stringify(o.ta || {})), pp: o.pp || 0, en: o.e, fm: o.o, inj: o.j ? 1 : 0, face: o.fa || null };
      }),
      tac: withTac && CM.MAP_POOL.indexOf(mapId) >= 0 ? JSON.parse(JSON.stringify(c.tc)) : {}
    };
  }
  function seeds(seed) { var r = CM.seeded(seed), out = []; for (var i = 0; i < 240; i++) out.push((r() * 4294967296) >>> 0); return out; }
  // crea el partido (a = retador, b = retado). Si las tácticas enviadas no funcionan, se juega con las de serie.
  SH.match = function (d, plainTac) {
    var mapId = SH.MAPS.indexOf(d.m) >= 0 ? d.m : 'dust2';
    var M = new CM.Match({ map: CM.MAPS[mapId], teams: [matchTeam(d.a, 'A', mapId, !plainTac), matchTeam(d.b, 'B', mapId, !plainTac)], replay: false });
    M._seeds = seeds(d.s);
    return M;
  };
  SH.play = function (d) {
    var M, plain = false;
    try { M = SH.match(d); M.simulateRest(); }
    catch (e) { plain = true; M = SH.match(d, true); M.simulateRest(); }
    return { sc: M.score.slice(), plain: plain, M: M };
  };

  // ------------------------------------------------------------------ crear / aceptar
  SH.newChallenge = function (S, mapId) {
    return { k: 'r', v: SH.V, id: (Math.floor(Math.random() * 2176782336)).toString(36) + Date.now().toString(36), s: (Math.random() * 4294967296) >>> 0, m: SH.MAPS.indexOf(mapId) >= 0 ? mapId : 'dust2', t: Date.now(), o: SH.clubId(S), a: SH.card(S, mapId) };
  };
  // el retado juega con su alineación de ahora; devuelve el resultado listo para enviar
  SH.accept = function (S, r) {
    var d = { k: 'x', v: SH.V, id: r.id, s: r.s, m: r.m, t: Date.now(), o: r.o, a: r.a, b: SH.cleanCard(SH.card(S, r.m)) };
    var res = SH.play(d); d.sc = res.sc;
    return { d: d, plain: res.plain };
  };
  // valida lo que llega por un enlace (nunca se confía en él)
  SH.clean = function (d) {
    if (!d || typeof d !== 'object' || (d.k !== 'r' && d.k !== 'x') || +d.v !== SH.V) return null;
    var o = { k: d.k, v: SH.V, id: txt(d.id, 24).replace(/[^0-9a-z]/g, ''), s: int(d.s, 0, 4294967295, 0), m: SH.MAPS.indexOf(d.m) >= 0 ? d.m : 'dust2', t: int(d.t, 0, 9e15, 0), o: txt(d.o, 16).replace(/[^0-9a-z]/g, ''), a: SH.cleanCard(d.a) };
    if (!o.id || !o.a) return null;
    if (d.k === 'x') { o.b = SH.cleanCard(d.b); if (!o.b) return null; o.sc = Array.isArray(d.sc) ? [int(d.sc[0], 0, 99, 0), int(d.sc[1], 0, 99, 0)] : null; }
    return o;
  };

  // ------------------------------------------------------------------ enlace: JSON → deflate (si el navegador puede) → base64url
  function b64u(bytes) { var s = ''; for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64u(str) { var s = atob(str.replace(/-/g, '+').replace(/_/g, '/')), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  function pipe(bytes, Stream, mode) { return new Response(new Blob([bytes]).stream().pipeThrough(new Stream(mode))).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }
  SH.encode = function (d) {
    var raw = new TextEncoder().encode(JSON.stringify(d));
    if (typeof CompressionStream === 'undefined') return Promise.resolve('j' + b64u(raw));
    return pipe(raw, CompressionStream, 'deflate-raw').then(function (z) { return 'z' + b64u(z); }, function () { return 'j' + b64u(raw); });
  };
  SH.decode = function (code) {
    return Promise.resolve().then(function () {
      code = String(code || '').trim(); if (code.length > 60000) throw new Error('largo');
      var f = code[0], body = code.slice(1).replace(/[^A-Za-z0-9_-]/g, ''), bytes = unb64u(body);
      if (f === 'j') return bytes;
      if (f === 'z' && typeof DecompressionStream !== 'undefined') return pipe(bytes, DecompressionStream, 'deflate-raw');
      throw new Error('formato');
    }).then(function (bytes) {
      if (bytes.length > 400000) throw new Error('largo');
      return SH.clean(JSON.parse(new TextDecoder().decode(bytes)));
    }).catch(function () { return null; });
  };
  // extrae el código de un enlace (…#reto=… o …#res=…) o de un código pegado tal cual
  SH.parseLink = function (s) {
    s = String(s || '').trim(); var m = /[#&?](reto|res)=([A-Za-z0-9_-]+)/.exec(s);
    if (m) return { kind: m[1], code: m[2] };
    if (/^[zj][A-Za-z0-9_-]{20,}$/.test(s)) return { kind: '', code: s };
    return null;
  };
  SH.linkFor = function (d, code, base) { return (base || '') + '#' + (d.k === 'r' ? 'reto' : 'res') + '=' + code; };

  // ------------------------------------------------------------------ historial (fuera de la partida, en este dispositivo)
  var HK = 'fpsmanager_duels_v1';
  SH.history = function () {
    try { var h = JSON.parse(localStorage.getItem(HK) || '[]'); return Array.isArray(h) ? h.map(function (x) { var d = SH.clean(x && x.d); return d && d.k === 'x' ? { d: d, me: x.me === 'a' ? 'a' : 'b', sc: d.sc || [0, 0] } : null; }).filter(Boolean) : []; }
    catch (e) { return []; }
  };
  SH.remember = function (d, me) {
    var h = SH.history().filter(function (x) { return x.d.id !== d.id; });
    h.unshift({ d: d, me: me }); h = h.slice(0, SH.HIST_MAX);
    try { localStorage.setItem(HK, JSON.stringify(h)); return true; } catch (e) { return false; }
  };
  SH.find = function (id) { return SH.history().filter(function (x) { return x.d.id === id; })[0] || null; };
  SH.record = function () { var w = 0, l = 0; SH.history().forEach(function (x) { var mine = x.me === 'a' ? 0 : 1; if (x.sc[mine] > x.sc[1 - mine]) w++; else l++; }); return { w: w, l: l }; };
})(typeof window !== 'undefined' ? window : globalThis);
