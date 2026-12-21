/* Interfaz del club: plano interactivo de instalaciones, salas de entrenamiento, personal con rostro,
   liga interna, rival de scrim elegible, estrellas y avisos de cansancio. La lógica vive en club.js. */
(function (G) {
  var CM = G.CM, E = CM.esc, CU = CM.clubUI = {};
  CM.UIX = CM.UIX || {};
  var UIX = CM.UIX;
  function X() { return CM.UI.x; }
  function S() { return X().S(); }
  function skill(k) { return CM.SKILLS.filter(function (s) { return s.k === k; })[0]; }
  function enCol(v) { return v >= 60 ? '#47d18c' : v >= 30 ? '#e8c35a' : '#ff5d5d'; }
  function fmCol(v) { return v >= 60 ? '#47d18c' : v >= 35 ? '#e8c35a' : '#ff5d5d'; }
  function bar(v, col) { return '<span class="cbar"><u style="width:' + CM.clamp(v, 0, 100) + '%;background:' + col + '"></u></span>'; }
  function pips(lvl, max) { var h = '<span class="pips" aria-label="Nivel ' + lvl + ' de ' + max + '">'; for (var i = 0; i < max; i++) h += '<i class="' + (i < lvl ? 'on' : '') + '"></i>'; return h + '</span>'; }
  function firstTeam(s) { return CM.teamPlayers(s, s.userId).filter(function (p) { return !p.academy; }); }
  function intN(p) { return (CM.INTENSITY[p.int] || CM.INTENSITY.normal); }

  // ------------------------------------------------------------------ estrellas
  function showPot(s, p) { return p.teamId === s.userId && CM.SKILL_KEYS.every(function (k) { return p.revealed && p.revealed[k]; }); }
  CU.starsFor = function (p) { var s = S(); return CM.starsHtml(CM.stars(p), showPot(s, p) ? CM.potStars(p) : 0); };
  // barras compactas de energía y forma para filas de jugadores del primer equipo
  CU.condRow = function (p) {
    if (p.academy || p.teamId !== S().userId) return '';
    var en = Math.round(CM.enOf(p)), fm = Math.round(CM.fmOf(p));
    return '<div class="cond"><label title="Energía: ' + CM.enLabel(en) + '"><small>Energía <b style="color:' + enCol(en) + '">' + en + '</b></small>' + bar(en, enCol(en)) + '</label><label title="Forma: ' + CM.formLabel(fm) + '"><small>Forma <b style="color:' + fmCol(fm) + '">' + fm + '</b></small>' + bar(fm, fmCol(fm)) + '</label></div>';
  };
  CU.ctrTag = function (p) { return CM.ctrExpiring(S(), p) ? ' <span class="tag bad">fin de contrato</span>' : ''; };
  CU.injTag = function (p) { return p.inj > 0 && p.teamId === S().userId ? ' <span class="tag bad">Sobrecarga ' + p.inj + ' d</span>' : ''; };

  // ------------------------------------------------------------------ plano del club (SVG)
  var LAY = {
    aimlab: { x: 16, y: 16, w: 196, h: 132 }, reflex: { x: 212, y: 16, w: 162, h: 132 },
    tactic: { x: 16, y: 148, w: 196, h: 124 }, mental: { x: 212, y: 148, w: 162, h: 124 },
    teamroom: { x: 16, y: 272, w: 196, h: 124 }, gym: { x: 212, y: 272, w: 162, h: 124 },
    lounge: { x: 16, y: 396, w: 196, h: 96 },
    hardware: { x: 212, y: 396, w: 81, h: 48 }, screen: { x: 293, y: 396, w: 81, h: 48 },
    academy: { x: 212, y: 444, w: 81, h: 48 }, interview: { x: 293, y: 444, w: 81, h: 48 }
  };
  var FLOOR = {
    aimlab: ['#27374d', 'tile'], reflex: ['#31294a', 'tile'], tactic: ['#243d38', 'dots'], mental: ['#38304a', 'dots'],
    teamroom: ['#2a3b57', 'dots'], gym: ['#3a2f31', 'tile'], lounge: ['#43362a', 'plank'],
    hardware: ['#222c3b', 'tile'], screen: ['#233246', 'tile'], academy: ['#2b3a4a', 'dots'], interview: ['#33302c', 'plank']
  };
  var SHORT = { hardware: 'Hardware', screen: 'Análisis', academy: 'Academia', interview: 'Entrevistas' };
  var DOORS = {
    aimlab: [['r', 52]], tactic: [['r', 52]], teamroom: [['r', 52]], gym: [['b', 110]], lounge: [['r', 40]],
    hardware: [['r', 14]], screen: [['b', 56]], academy: [['r', 14]], interview: []
  };
  var SHORTN = { aimlab: 'Puntería', reflex: 'Reflejos', tactic: 'Táctica', mental: 'Mentalidad', teamroom: 'Equipo', gym: 'Gimnasio', lounge: 'Descanso' };
  var DESK = '#5a6f8f', CHAIR = '#1d2735', CHAIRS = '#3d506b';

  function desk(x, y, w, glow) {
    var c = glow || '#6cc4ff';
    return '<rect x="' + x + '" y="' + (y + 1) + '" width="' + w + '" height="13" rx="2.5" fill="#000" opacity=".25"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="13" rx="2.5" fill="' + DESK + '"/>' +
      '<rect x="' + (x + w / 2 - 9) + '" y="' + (y + 1.5) + '" width="18" height="4" rx="1" fill="' + c + '"/>' +
      '<rect x="' + (x + w / 2 - 6) + '" y="' + (y + 8) + '" width="12" height="3" rx="1" fill="#2a3547"/>' +
      '<circle cx="' + (x + w / 2) + '" cy="' + (y + 21) + '" r="5.5" fill="' + CHAIR + '" stroke="' + CHAIRS + '"/>';
  }
  function fAim(w, h, lvl, cap) {
    var o = '', sp = (w - 20) / 3;
    for (var i = 0; i < cap; i++) o += desk(10 + (i % 3) * sp + (sp - 46) / 2, 30 + Math.floor(i / 3) * 33, 46);
    if (cap <= 3) o += '<g opacity=".8"><circle cx="' + w / 2 + '" cy="76" r="15" fill="none" stroke="#ff5d5d" stroke-width="2"/><circle cx="' + w / 2 + '" cy="76" r="9" fill="none" stroke="#e8e8e8" stroke-width="2"/><circle cx="' + w / 2 + '" cy="76" r="3.5" fill="#ff5d5d"/></g>';
    return o;
  }
  function fReflex(w, h, lvl, cap) {
    var cols = ['#ff5d5d', '#ffd93d', '#47d18c', '#5aa9ff'], n = 4 + lvl * 2, o = '<rect x="10" y="28" width="' + (w - 20) + '" height="10" rx="3" fill="#161d2b" stroke="#4a3f6e"/>', sp = (w - 36) / (n - 1);
    for (var i = 0; i < n; i++) o += '<circle cx="' + (18 + i * sp) + '" cy="33" r="2.6" fill="' + cols[i % 4] + '"/>';
    var s = (w - 20) / 3;
    for (i = 0; i < cap; i++) {
      var cx = 10 + (i % 3) * s + s / 2, cy = 58 + Math.floor(i / 3) * 26, c = cols[i % 4];
      o += '<circle cx="' + cx + '" cy="' + cy + '" r="10" fill="#221b33" stroke="' + c + '" stroke-width="2"/><circle cx="' + cx + '" cy="' + cy + '" r="4" fill="' + c + '" opacity=".9"/>';
    }
    return o;
  }
  function fTactic(w, h, lvl) {
    var bw = Math.min(w - 20, 70 + lvl * 28), o = '<rect x="10" y="26" width="' + bw + '" height="15" rx="2" fill="#dfe8f2" stroke="#8795a8"/>';
    var scr = lvl >= 3 ? Math.round(bw * 0.38) : 0;
    o += '<path d="M16 36l8-6 8 4 8-5M' + (18 + Math.round(bw * 0.3)) + ' 30l5 5m0-5l-5 5" stroke="#3a6fc4" stroke-width="1.6" fill="none"/>';
    if (scr) o += '<rect x="' + (10 + bw - scr) + '" y="26" width="' + scr + '" height="15" rx="2" fill="#0d1a2a" stroke="#5aa9ff"/><path d="M' + (14 + bw - scr) + ' 37l6-5 5 3 7-6" stroke="#47d18c" stroke-width="1.6" fill="none"/>';
    var n = lvl + 1, tw = 104, tx = w / 2 - tw / 2;
    o += '<rect x="' + tx + '" y="56" width="' + tw + '" height="24" rx="7" fill="#000" opacity=".25" transform="translate(0 1.5)"/><rect x="' + tx + '" y="56" width="' + tw + '" height="24" rx="7" fill="#7b6648"/><rect x="' + (tx + 4) + '" y="60" width="' + (tw - 8) + '" height="16" rx="4" fill="#8d7857"/>';
    for (var i = 0; i < n; i++) {
      var cx = tx + (i + 1) * tw / (n + 1);
      o += '<circle cx="' + cx + '" cy="51" r="4.8" fill="' + CHAIR + '" stroke="' + CHAIRS + '"/><circle cx="' + cx + '" cy="85" r="4.8" fill="' + CHAIR + '" stroke="' + CHAIRS + '"/>';
      if (lvl >= 2 && i < n - 1 || lvl >= 2 && n === 1) o += '<rect x="' + (cx + 4) + '" y="64" width="9" height="6" rx="1" fill="#c8d4e4"/>';
    }
    return o;
  }
  function fMental(w, h, lvl, cap) {
    var o = '<circle cx="' + w / 2 + '" cy="60" r="34" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="5"/>', sp = (w - 20) / cap, cols = ['#4fb3a5', '#8e7bd6'];
    for (var i = 0; i < cap; i++) {
      var x = 10 + i * sp + (sp - 18) / 2;
      o += '<rect x="' + x + '" y="33" width="18" height="46" rx="6" fill="#000" opacity=".25" transform="translate(0 1.5)"/><rect x="' + x + '" y="33" width="18" height="46" rx="6" fill="' + cols[i % 2] + '"/><rect x="' + (x + 3) + '" y="36" width="12" height="10" rx="5" fill="#fff" opacity=".28"/>';
    }
    return o;
  }
  function fTeam(w, h, lvl, cap) {
    var o = '<rect x="20" y="26" width="' + (w - 40) + '" height="8" rx="2" fill="#0d1a2a" stroke="#5aa9ff"/><path d="M30 30h30M70 30h18" stroke="#5aa9ff" stroke-width="1.6"/>', rows = cap > 3 ? 2 : 1, sp = (w - 20) / 3;
    o += '<rect x="8" y="38" width="' + (w - 16) + '" height="' + (rows * 31 + 4) + '" rx="8" fill="#f0a830" opacity=".1"/>';
    for (var i = 0; i < cap; i++) o += desk(10 + (i % 3) * sp + (sp - 42) / 2, 42 + Math.floor(i / 3) * 31, 42, '#f0a830');
    return o;
  }
  function fGym(w, h, lvl) {
    var o = '', n = lvl + 1;
    for (var i = 0; i < n; i++) {
      var x = 10 + i * 29;
      o += '<rect x="' + x + '" y="28" width="23" height="36" rx="4" fill="#20252f"/><rect x="' + (x + 3) + '" y="38" width="17" height="23" rx="2" fill="#3c4453"/><path d="M' + (x + 3) + ' 44h17M' + (x + 3) + ' 50h17M' + (x + 3) + ' 56h17" stroke="#555f72" stroke-width="1"/><rect x="' + (x + 4) + '" y="30" width="15" height="6" rx="1.5" fill="#6cc4ff"/>';
    }
    for (i = 0; i < lvl; i++) {
      var bx = 14 + i * 36;
      o += '<rect x="' + (bx + 9) + '" y="70" width="12" height="22" rx="3" fill="#4a5568"/><path d="M' + bx + ' 72h30" stroke="#aab4c3" stroke-width="2.5"/><rect x="' + (bx - 2) + '" y="68" width="4" height="8" rx="1" fill="#ff6b6b"/><rect x="' + (bx + 28) + '" y="68" width="4" height="8" rx="1" fill="#ff6b6b"/>';
    }
    return o;
  }
  function fLounge(w, h, lvl) {
    var o = '<rect x="14" y="24" width="46" height="5" rx="1.5" fill="#0d1a2a" stroke="#5aa9ff"/>';
    o += '<ellipse cx="37" cy="38" rx="15" ry="5" fill="#7b6648"/><rect x="12" y="46" width="58" height="17" rx="6" fill="#9a5050"/><rect x="12" y="46" width="58" height="6" rx="3" fill="#b06060"/><path d="M31 49v12M50 49v12" stroke="#7a3d3d"/>';
    if (lvl >= 2) o += '<rect x="' + (w - 84) + '" y="26" width="74" height="14" rx="2" fill="#6a7689"/><circle cx="' + (w - 70) + '" cy="33" r="3.4" fill="#222a36"/><circle cx="' + (w - 58) + '" cy="33" r="3.4" fill="#222a36"/><rect x="' + (w - 42) + '" y="29" width="18" height="8" rx="2" fill="#aab8c9"/>';
    if (lvl >= 3) o += '<rect x="' + (w - 30) + '" y="44" width="20" height="22" rx="3" fill="#b4c0d0"/><path d="M' + (w - 30) + ' 53h20" stroke="#8795a8"/><circle cx="84" cy="56" r="8" fill="#4b6a8a"/>';
    if (lvl >= 4) o += '<rect x="104" y="44" width="52" height="24" rx="3" fill="#7a4f2c"/><rect x="107" y="47" width="46" height="18" rx="2" fill="#2d8a5a"/><circle cx="122" cy="56" r="2.4" fill="#fff"/><circle cx="132" cy="53" r="2.4" fill="#ffd93d"/><circle cx="138" cy="59" r="2.4" fill="#ff5d5d"/>';
    return o;
  }
  function fSmall(k, w, h, lvl) {
    var o = '', i;
    if (k === 'hardware') for (i = 0; i < lvl; i++) { var x = 8 + i * 13; o += '<rect x="' + x + '" y="19" width="10" height="22" rx="2" fill="#141b27" stroke="#43546e"/><circle cx="' + (x + 3) + '" cy="24" r="1.4" fill="#47d18c"/><circle cx="' + (x + 3) + '" cy="29" r="1.4" fill="#47d18c"/><circle cx="' + (x + 3) + '" cy="34" r="1.4" fill="#e8c35a"/><path d="M' + (x + 6) + ' 23v14" stroke="#2c3a50"/>'; }
    if (k === 'screen') { o += '<rect x="8" y="19" width="44" height="21" rx="2" fill="#0d1a2a" stroke="#5aa9ff"/>'; for (i = 0; i < 2 + lvl; i++) o += '<rect x="' + (12 + i * 7) + '" y="' + (36 - (6 + i * 4 + (i % 2) * 3)) + '" width="4" height="' + (6 + i * 4 + (i % 2) * 3) + '" fill="#47d18c"/>'; }
    if (k === 'academy') for (i = 0; i < [0, 4, 6, 8][lvl]; i++) o += '<rect x="' + (8 + (i % 4) * 11) + '" y="' + (19 + Math.floor(i / 4) * 12) + '" width="8" height="8" rx="1.5" fill="' + DESK + '"/>';
    if (k === 'interview') { o += '<rect x="9" y="25" width="26" height="12" rx="3" fill="#7b6648"/><circle cx="14" cy="21" r="3.5" fill="' + CHAIRS + '"/><circle cx="30" cy="41" r="3.5" fill="' + CHAIRS + '"/>'; if (lvl >= 2) o += '<rect x="40" y="25" width="14" height="12" rx="3" fill="#7b6648"/>'; }
    return o;
  }
  var PAT = {
    tile: function (id, c) { return '<pattern id="' + id + '" width="14" height="14" patternUnits="userSpaceOnUse"><rect width="14" height="14" fill="' + c + '"/><path d="M0 .5H14M.5 0V14" stroke="#fff" stroke-opacity=".055"/></pattern>'; },
    dots: function (id, c) { return '<pattern id="' + id + '" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="' + c + '"/><circle cx="2" cy="2" r=".8" fill="#fff" fill-opacity=".07"/><circle cx="6" cy="6" r=".8" fill="#fff" fill-opacity=".05"/></pattern>'; },
    plank: function (id, c) { return '<pattern id="' + id + '" width="40" height="10" patternUnits="userSpaceOnUse"><rect width="40" height="10" fill="' + c + '"/><path d="M0 .5H40M14 0V10M30 5v5" stroke="#000" stroke-opacity=".18"/></pattern>'; }
  };
  function defs() {
    var d = '<defs>';
    for (var k in FLOOR) d += PAT[FLOOR[k][1]]('fl-' + k, FLOOR[k][0]);
    d += '<pattern id="fl-off" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#18212e"/><path d="M0 0V9" stroke="#3a4f6b" stroke-width="2" stroke-opacity=".55"/></pattern>';
    d += '<linearGradient id="cp-head" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>';
    d += '<filter id="cp-sh" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#000" flood-opacity=".5"/></filter></defs>';
    return d;
  }
  function doorSvg(R, side, p) {
    var len = 16, g = side === 'b' ? '<rect x="' + p + '" y="' + (R.h - 3.5) + '" width="' + len + '" height="7" rx="1.5" fill="#d9b26f"/><path d="M' + (p + 3) + ' ' + (R.h - 1) + 'h' + (len - 6) + '" stroke="#7a5a22" stroke-width="1.2"/>' : '<rect x="' + (R.w - 3.5) + '" y="' + p + '" width="7" height="' + len + '" rx="1.5" fill="#d9b26f"/><path d="M' + (R.w - 1) + ' ' + (p + 3) + 'v' + (len - 6) + '" stroke="#7a5a22" stroke-width="1.2"/>';
    return '<g transform="translate(' + R.x + ' ' + R.y + ')">' + g + '</g>';
  }
  var AVN = 0;
  function avSvg(p, cx, cy, r, ring) {
    var id = 'cpa' + (AVN++), a = CM.avatar(p, r * 2, (S().teams[S().userId] || {}).color).replace('<svg class="avatar"', '<svg class="avatar" x="' + (cx - r) + '" y="' + (cy - r) + '"');
    return '<clipPath id="' + id + '"><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '"/></clipPath><g clip-path="url(#' + id + ')">' + a + '</g><circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 0.8) + '" fill="none" stroke="' + ring + '" stroke-width="2"/>';
  }
  function lvlOf(s, k) { return CM.TROOMS[k] ? CM.roomLvl(s, k) : (s.rooms[k] || 1); }
  function roomName(k) { return CM.TROOMS[k] ? CM.TROOMS[k].n : CM.ROOMS[k].n; }
  function roomMax(k) { return CM.TROOMS[k] ? CM.ROOM_MAX : CM.ROOMS[k].max; }

  function roomSvg(s, k, doors) {
    var R = LAY[k], T = CM.TROOMS[k], small = !T, lvl = lvlOf(s, k), built = lvl > 0, w = R.w, h = R.h, o = '';
    var users = T && T.sk.length ? CM.roomUsers(s, k) : [], cap = T ? CM.roomCap(s, k) : 0;
    o += '<g class="cr' + (built ? '' : ' off') + '" data-act="croom" data-id="' + k + '" transform="translate(' + R.x + ' ' + R.y + ')" role="button" aria-label="' + E(roomName(k)) + (built ? ', nivel ' + lvl : ', sin construir') + '">';
    o += '<rect width="' + w + '" height="' + h + '" fill="url(#fl-' + (built ? k : 'off') + ')"/>';
    if (built) {
      o += '<g filter="url(#cp-sh)">' + (k === 'aimlab' ? fAim(w, h, lvl, cap) : k === 'reflex' ? fReflex(w, h, lvl, cap) : k === 'tactic' ? fTactic(w, h, lvl) : k === 'mental' ? fMental(w, h, lvl, cap) : k === 'teamroom' ? fTeam(w, h, lvl, cap) : k === 'gym' ? fGym(w, h, lvl) : k === 'lounge' ? fLounge(w, h, lvl) : fSmall(k, w, h, lvl)) + '</g>';
      o += '<rect width="' + w + '" height="' + (small ? 18 : 22) + '" fill="url(#cp-head)"/>';
      o += '<text class="rn' + (small ? ' sm' : '') + '" x="' + (small ? 6 : 8) + '" y="' + (small ? 13 : 16) + '">' + E(SHORT[k] || SHORTN[k] || roomName(k)) + '</text>';
      if (small) o += '<text class="lv" x="' + (w - 6) + '" y="' + (h - 6) + '" text-anchor="end">Nv ' + lvl + '</text>';
      else for (var i = 0; i < CM.ROOM_MAX; i++) o += '<circle cx="' + (w - 10 - (CM.ROOM_MAX - 1 - i) * 8.5) + '" cy="11" r="3" class="pip' + (i < lvl ? ' on' : '') + '"/>';
      if (T && T.sk.length) {
        o += '<rect x="4" y="' + (h - 31) + '" width="' + (w - 8) + '" height="27" rx="8" fill="#000" opacity=".34"/>';
        var sp = Math.min(26, (w - 40) / Math.max(cap, 1)), r = Math.min(11, sp / 2 - 1.3);
        o += '<text class="cap" x="9" y="' + (h - 13) + '">' + users.length + '/' + cap + '</text>';
        for (i = 0; i < cap; i++) {
          var cx = 38 + r + i * sp, cy = h - 17.5;
          if (users[i]) o += avSvg(users[i], cx, cy, r, enCol(CM.enOf(users[i])));
          else o += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#fff" fill-opacity=".05" stroke="#fff" stroke-opacity=".3" stroke-dasharray="3 2.5"/>';
        }
      } else if (T) {
        o += '<rect x="4" y="' + (h - 30) + '" width="' + (w - 8) + '" height="26" rx="8" fill="#000" opacity=".34"/><text class="eff" x="' + (w / 2) + '" y="' + (h - 13) + '" text-anchor="middle">' + (k === 'gym' ? 'Cansancio −' + lvl * 8 + '%' : 'Descanso +' + lvl * 4 + ' al día') + '</text>';
      }
    } else {
      o += '<text class="rn off" x="8" y="17">' + E(SHORTN[k] || roomName(k)) + '</text>';
      o += '<text class="bt" x="' + w / 2 + '" y="' + (h / 2 - 2) + '" text-anchor="middle">+ Construir</text><text class="bp" x="' + w / 2 + '" y="' + (h / 2 + 15) + '" text-anchor="middle">' + CM.money(T.cost[1]) + '</text>';
    }
    o += '<rect width="' + w + '" height="' + h + '" fill="none" stroke="#0a0f18" stroke-width="4"/><rect class="hit" width="' + w + '" height="' + h + '"/></g>';
    (DOORS[k] || []).forEach(function (d) { doors.push(doorSvg(R, d[0], d[1])); });
    return o;
  }

  CU.plan = function (s) {
    AVN = 0;
    var doors = [], h = '<svg class="cplan" viewBox="0 0 390 520" role="group" aria-label="Plano del club">' + defs();
    h += '<rect x="2" y="2" width="386" height="516" rx="18" fill="#0e141e" stroke="#2b3b51" stroke-width="1.5"/><rect x="11" y="11" width="368" height="486" rx="7" fill="#0a0f18"/>';
    Object.keys(LAY).forEach(function (k) { h += roomSvg(s, k, doors); });
    h += doors.join('');
    h += '<rect x="86" y="490" width="44" height="14" rx="2" fill="#586a86"/><rect x="90" y="494" width="36" height="6" rx="2" fill="#d9b26f" opacity=".75"/><text class="ent" x="108" y="515" text-anchor="middle">ENTRADA</text>';
    return h + '</svg>';
  };

  CU.top = function (s) {
    var cap = 0, used = 0, up = CM.clubUpkeep(s);
    CM.TROOM_KEYS.forEach(function (k) { if (CM.TROOMS[k].sk.length) { cap += CM.roomCap(s, k); used += CM.roomUsers(s, k).length; } });
    var old = 0; for (var k in s.rooms) old += CM.ROOMS[k].upkeep[s.rooms[k]] || 0;
    return '<section class="card cpcard"><div class="ch"><b>' + CM.ic('club') + 'Instalaciones del club</b><small>Toca una sala para verla, mejorarla o gestionar a quién entrena allí. Arrastra a un jugador de la fila de abajo a una sala para hacer una sesión de entrenamiento.</small></div>' + CU.plan(s) + CU.sessStrip(s) +
      '<div class="cp-sum"><span><b>' + used + '/' + cap + '</b><small>plazas de entreno</small></span><span><b>' + CM.money(up + old) + '</b><small>mantenimiento/sem</small></span></div></section>';
  };

  // ------------------------------------------------------------------ sesiones: arrastrar jugadores a las salas
  function fmtLeft(ms) { ms = Math.max(0, ms); return Math.floor(ms / 60000) + ':' + ('0' + Math.floor(ms / 1000) % 60).slice(-2); }
  CU.sessStrip = function (s) {
    var lu = (s.teams[s.userId] || {}).lineup || [];
    // toda la plantilla a la vista (cuadrícula): primero los titulares en su orden, luego el resto
    var now = Date.now(), pl = firstTeam(s).sort(function (a, b) { var ia = lu.indexOf(a.id), ib = lu.indexOf(b.id); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); }), h = '<div class="ss-wrap"><div class="ss-h"><b>Sesiones de entrenamiento</b><small>Arrastra (o toca) un jugador y suéltalo en una sala. Dura unos minutos reales; al acabar mejora. ' + pl.length + ' jugadores' + (lu.length ? ' (T = titular)' : '') + '.</small></div><div class="ss-strip">';
    pl.forEach(function (p) {
      var busy = s.sess[p.id], en = CM.enOf(p);
      h += '<div class="ss-pl' + (busy ? ' busy' : '') + '" data-drag-pid="' + E(p.id) + '" role="button" tabindex="0" aria-label="' + E(p.nick) + (busy ? ', en sesión' : ', arrastrar a una sala') + '">' + (lu.indexOf(p.id) >= 0 ? '<b class="ss-st">T</b>' : '') + (p.act === 'train' && p.room && CM.TROOMS[p.room] && !(p.inj > 0) ? '<b class="ss-rm" title="' + E(CM.TROOMS[p.room].n) + '">' + CM.ic(CM.TROOMS[p.room].ic, 'sm') + '</b>' : '') + X().av(p, 44) + '<small>' + E(p.nick) + '</small><i style="background:' + enCol(en) + ';width:' + CM.clamp(en, 0, 100) * 0.44 + 'px"></i></div>';
    });
    h += '</div>';
    var run = Object.keys(s.sess).filter(function (id) { return s.players[id]; });
    if (run.length) {
      h += '<div class="ss-run">';
      run.forEach(function (id) {
        var q = s.sess[id], p = s.players[id], d = skill(q.sk), pc = CM.clamp((now - q.start) / (q.end - q.start) * 100, 0, 100);
        h += '<div class="ss-item" data-sess-end="' + q.end + '" data-sess-start="' + q.start + '">' + X().av(p, 32) + '<div class="ss-i"><b>' + E(p.nick) + ' <span class="muted">· ' + E(CM.TROOMS[q.k].n) + ' · ' + d.n + ' · ' + CM.SESSION[q.int].n + '</span></b><span class="ss-b"><u style="width:' + pc.toFixed(1) + '%"></u></span><small>Al terminar: <b class="up">+' + q.pts + '%</b> de ' + d.n.toLowerCase() + '</small></div><span class="ss-t">' + fmtLeft(q.end - now) + '</span><button class="mini" data-act="ss-cancel" data-id="' + E(id) + '" aria-label="Cancelar sesión">' + CM.ic('close', 'sm') + '</button></div>';
      });
      h += '</div>';
    }
    return h + '</div>';
  };
  // ventana para elegir habilidad e intensidad (tras soltar en una sala o al tocar)
  function sessModal(pid, k, sk, int) {
    var s = S(), p = s.players[pid]; if (!p) return;
    if (s.sess[pid]) { CM.toast(p.nick + ' ya está en una sesión.'); return; }
    var rooms = CM.TROOM_KEYS.filter(function (q) { return CM.TROOMS[q].sk.length; });
    if (!k) k = rooms.filter(function (q) { return CM.roomLvl(s, q); })[0];
    var T = CM.TROOMS[k]; sk = sk && T.sk.indexOf(sk) >= 0 ? sk : T.sk.filter(function (q) { return p.sk[q] < p.lim[q]; })[0] || T.sk[0]; int = CM.SESSION[int] ? int : 'normal';
    var h = '<div class="ch"><b>' + CM.ic('train') + 'Sesión de ' + E(p.nick) + '</b><small>Energía ' + Math.round(CM.enOf(p)) + '/100. Se paga al empezar; la mejora se aplica al terminar.</small></div>';
    h += '<div class="ss-rooms">' + rooms.map(function (q) { var lv = CM.roomLvl(s, q), full = CM.sessionsIn(s, q) >= CM.roomCap(s, q); return '<button class="' + (q === k ? 'on' : '') + '" data-act="ss-room" data-id="' + E(pid) + '" data-k="' + q + '"' + (lv ? '' : ' disabled') + '><b>' + E(CM.TROOMS[q].n) + '</b><small>' + (lv ? (full ? 'llena' : CM.sessionsIn(s, q) + '/' + CM.roomCap(s, q) + ' en sesión') : 'sin construir') + '</small></button>'; }).join('') + '</div>';
    h += '<div class="seg">' + T.sk.map(function (q) { var d = skill(q); return '<button class="' + (q === sk ? 'on' : '') + '" data-act="ss-sk" data-id="' + E(pid) + '" data-k="' + k + '" data-s="' + q + '">' + CM.ic(d.ic, 'sm') + d.n + ' ' + Math.round(p.sk[q]) + '</button>'; }).join('') + '</div>';
    h += '<div class="seg">' + Object.keys(CM.SESSION).map(function (q) { var I = CM.SESSION[q]; return '<button class="' + (q === int ? 'on' : '') + '" data-act="ss-int" data-id="' + E(pid) + '" data-k="' + k + '" data-s="' + sk + '" data-v="' + q + '">' + I.n + '<small>' + I.min + ' min</small></button>'; }).join('') + '</div>';
    var I = CM.SESSION[int], est = CM.sessPoints(s, p, k, sk, int), err = null;
    if (p.sk[sk] >= p.lim[sk]) err = 'Ya está en su límite de ' + skill(sk).n.toLowerCase() + '.';
    else if (CM.enOf(p) < I.en + 5) err = 'Le falta energía: necesita ' + (I.en + 5) + '. Déjale descansar o elige una sesión más suave.';
    else if (CM.sessionsIn(s, k) >= CM.roomCap(s, k)) err = 'La sala está llena. Mejórala para tener más puestos.';
    h += '<p class="hint">Dura <b>' + I.min + ' minutos</b>, cuesta <b>' + I.en + ' de energía</b> y al terminar suma <b class="up">+' + est + '%</b> a ' + skill(sk).n.toLowerCase() + ' (100% = +1). Influyen el nivel de la sala, la energía, la forma y el entrenador.</p>';
    h += err ? '<p class="hint warn">' + err + '</p>' : '';
    h += '<button class="primary big" data-act="ss-go" data-id="' + E(pid) + '" data-k="' + k + '" data-s="' + sk + '" data-v="' + int + '"' + (err ? ' disabled' : '') + '>Empezar sesión</button>';
    X().modal(h, 'ssm', 'ss:' + pid);
  }
  CU.sessModal = sessModal;
  UIX['ss-room'] = function (el, id) { sessModal(id, el.dataset.k); };
  UIX['ss-sk'] = function (el, id) { sessModal(id, el.dataset.k, el.dataset.s); };
  UIX['ss-int'] = function (el, id) { sessModal(id, el.dataset.k, el.dataset.s, el.dataset.v); };
  UIX['ss-go'] = function (el, id) {
    var s = S(), e = CM.startSession(s, id, el.dataset.k, el.dataset.s, el.dataset.v, Date.now());
    if (e) { CM.toast(e); return; }
    CM.toast(s.players[id].nick + ' entra en la ' + CM.TROOMS[el.dataset.k].n.toLowerCase() + ' (' + CM.SESSION[el.dataset.v].min + ' min)');
    X().closeModal(); X().save(); X().render();
  };
  UIX['ss-cancel'] = function (el, id) {
    var s = S(), p = s.players[id]; if (!p) return;
    X().ask('¿Cancelar la sesión de ' + p.nick + '? Pierde la mejora y no recupera la energía gastada.', function () { CM.cancelSession(s, id); X().save(); X().render(); });
  };
  // arrastrar con el dedo o el ratón (pointer events): se suelta encima de una sala del plano
  (function () {
    if (typeof document === 'undefined') return;
    var drag = null;
    document.addEventListener('pointerdown', function (e) {
      var src = e.target.closest && e.target.closest('[data-drag-pid]'); if (!src) return;
      drag = { pid: src.getAttribute('data-drag-pid'), x0: e.clientX, y0: e.clientY, src: src, ghost: null, over: null };
    });
    document.addEventListener('pointermove', function (e) {
      if (!drag) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
        if (S().sess[drag.pid]) { CM.toast(S().players[drag.pid].nick + ' ya está en una sesión.'); drag = null; return; }
        drag.ghost = drag.src.cloneNode(true); drag.ghost.className = 'ss-ghost'; document.body.appendChild(drag.ghost);
        document.body.classList.add('ss-dragging');
      }
      e.preventDefault();
      drag.ghost.style.transform = 'translate(' + (e.clientX - 26) + 'px,' + (e.clientY - 30) + 'px)';
      drag.ghost.style.visibility = 'hidden'; var under = document.elementFromPoint(e.clientX, e.clientY); drag.ghost.style.visibility = '';
      var room = under && under.closest && under.closest('.cplan [data-act=croom]');
      if (drag.over && drag.over !== room) drag.over.classList.remove('drop');
      if (room) room.classList.add('drop'); drag.over = room;
    }, { passive: false });
    function end(e) {
      if (!drag) return;
      var d = drag; drag = null;
      if (d.over) d.over.classList.remove('drop');
      document.body.classList.remove('ss-dragging');
      if (d.ghost) {
        d.ghost.remove();
        if (d.over) { var k = d.over.getAttribute('data-id'); if (!CM.TROOMS[k] || !CM.TROOMS[k].sk.length) { CM.toast('En esa sala no se entrena: suéltalo en una sala de entrenamiento.'); return; } if (!CM.roomLvl(S(), k)) { CM.toast('Esa sala aún no está construida.'); return; } sessModal(d.pid, k); }
        if (e) { e.preventDefault(); e.stopPropagation(); }
        CU._noClick = Date.now();
      } else if (e && e.type === 'pointerup') { if (S().sess[d.pid]) CM.toast(S().players[d.pid].nick + ' ya está en una sesión.'); else sessModal(d.pid); }
    }
    document.addEventListener('pointerup', end, true);
    document.addEventListener('pointercancel', function () { if (drag) { if (drag.ghost) drag.ghost.remove(); if (drag.over) drag.over.classList.remove('drop'); document.body.classList.remove('ss-dragging'); drag = null; } });
    // tras soltar, el navegador manda un click a la sala: se ignora para no abrir su ventana encima
    document.addEventListener('click', function (e) { if (CU._noClick && Date.now() - CU._noClick < 400) { e.stopPropagation(); e.preventDefault(); CU._noClick = 0; } }, true);
  })();

  // ------------------------------------------------------------------ modal de sala
  function reopen(fn) {
    var sh = document.querySelector('#modal .sheet'), top = sh ? sh.scrollTop : 0;
    fn();
    var sh2 = document.querySelector('#modal .sheet'); if (sh2) sh2.scrollTop = top;
  }
  function refreshAll(fn) { X().save(); reopen(fn); var v = document.getElementById('view'); if (v) v._keep = v.scrollTop; X().render(); }
  function actName(s, p) {
    if (p.inj > 0) return 'Sobrecargado';
    if (p.act === 'train' && p.room && CM.TROOMS[p.room]) return CM.TROOMS[p.room].n;
    return p.act === 'stream' ? 'Stream' : p.act === 'rest' ? 'Descansa' : 'Sin sala';
  }
  // insignia con lo que hace ahora: icono de la sala (y la skill que entrena), stream, descanso o sobrecarga
  function actBadge(s, p) {
    if (p.inj > 0) return '<span class="actb inj">' + CM.ic('heart', 'sm') + 'Baja</span>';
    if (p.act === 'train' && p.room && CM.TROOMS[p.room]) { var R = CM.TROOMS[p.room], f = R.sk.indexOf(p.focus) >= 0 ? skill(p.focus) : null; return '<span class="actb tr" title="' + E(R.n) + '">' + CM.ic(R.ic, 'sm') + (f ? f.s : '') + '</span>'; }
    if (p.act === 'stream') return '<span class="actb st">' + CM.ic('stream', 'sm') + 'Stream</span>';
    return '<span class="actb rs">' + CM.ic('rest', 'sm') + 'Descansa</span>';
  }
  CU.actBadge = actBadge;
  function skChips(sks) { return sks.map(function (k) { var d = skill(k); return '<span class="chip">' + CM.ic(d.ic, 'sm') + d.n + '</span>'; }).join(''); }
  function intSeg(p) {
    return '<div class="seg seg3 sm">' + Object.keys(CM.INTENSITY).map(function (i) { return '<button data-act="cint" data-id="' + p.id + '" data-v="' + i + '" class="' + ((p.int || 'normal') === i ? 'on' : '') + '">' + CM.INTENSITY[i].n + '</button>'; }).join('') + '</div><p class="tiny muted intd">' + E(intN(p).d) + '</p>';
  }
  function roomPlayerRow(s, p, k) {
    var T = CM.TROOMS[k], en = Math.round(CM.enOf(p)), h = '<div class="rm-pl"><div class="rm-top">' + X().av(p, 42) + '<div class="rm-info"><b>' + CM.flag(p.country) + ' ' + E(p.nick) + CU.injTag(p) + '</b><span class="rm-sub">' + CU.starsFor(p) + '<small>' + CM.enLabel(en) + ' · ' + en + '</small></span>' + bar(en, enCol(en)) + '</div><button class="mini" data-act="crm-out" data-id="' + p.id + '" data-k="' + k + '" aria-label="Sacar de la sala">' + CM.ic('close') + '</button></div>';
    if (T.sk.length > 1) h += '<div class="seg seg2 sm">' + T.sk.map(function (sk2) { var d = skill(sk2); return '<button data-act="crm-foc" data-id="' + p.id + '" data-k="' + k + '" data-s="' + sk2 + '" class="' + (p.focus === sk2 ? 'on' : '') + '">' + CM.ic(d.ic, 'sm') + d.n + ' <small>' + Math.round(p.sk[sk2]) + '</small></button>'; }).join('') + '</div>';
    else h += '<p class="tiny muted">Trabaja: ' + skill(T.sk[0]).n + ' (' + Math.round(p.sk[T.sk[0]]) + '/' + p.lim[T.sk[0]] + ')</p>';
    return h + intSeg(p) + '</div>';
  }
  function upgradeBlock(s, k, T) {
    var lvl = CM.roomLvl(s, k), max = CM.ROOM_MAX;
    if (lvl >= max) return '<button class="primary big" disabled>Nivel máximo</button>';
    var c = T.cost[lvl + 1], can = s.money >= c, info = '';
    if (T.sk.length) info = ' Plazas: ' + CM.roomCap(s, k) + ' → ' + [0, 3, 4, 5, 6][lvl + 1] + ' · entrenamiento ×' + [0, 1, 1.18, 1.36, 1.55][lvl + 1] + '.';
    else info = k === 'gym' ? ' Entrenar gastará un ' + (lvl + 1) * 8 + '% menos de energía.' : ' Recuperación diaria +' + (lvl + 1) * 4 + ' de energía.';
    return '<button class="primary big' + (can ? '' : ' nofund') + '" data-act="cr-up" data-id="' + k + '">' + (lvl ? 'Mejorar a nivel ' + (lvl + 1) : 'Construir') + ' · ' + CM.money(c) + '</button><p class="tiny muted">' + (can ? '' : 'Te faltan ' + CM.money(c - s.money) + '. ') + info.trim() + ' Mantenimiento: ' + CM.money(T.upkeep[lvl + 1]) + '/sem.</p>';
  }
  function roomModal(k) {
    var s = S(), T = CM.TROOMS[k], O = CM.ROOMS[k];
    if (!T && !O) return;
    var lvl = lvlOf(s, k), max = roomMax(k), d = T || O, h = '<div class="rm-head"><i class="rm-ic">' + CM.ic(T ? T.ic : { hardware: 'gear', screen: 'eye', academy: 'team', interview: 'mega' }[k] || 'gear') + '</i><div><b>' + E(d.n) + '</b><small>' + (lvl ? 'Nivel ' + lvl + ' de ' + max : 'Sin construir') + '</small></div>' + (lvl ? pips(lvl, max) : '') + '</div><p class="muted rm-d">' + E(d.d) + '</p>';
    if (T) {
      if (T.sk.length) h += '<div class="chips tight"><small class="lbl">Entrena</small>' + skChips(T.sk) + '</div>';
      h += '<div class="kv"><span>Nivel</span><b>' + lvl + '/' + max + '</b>';
      if (T.sk.length) h += '<span>Plazas</span><b>' + CM.roomUsers(s, k).length + '/' + CM.roomCap(s, k) + '</b><span>Multiplicador</span><b>×' + (CM.roomMult(s, k) || 0).toFixed(2) + '</b>';
      else h += '<span>Efecto</span><b>' + (k === 'gym' ? '−' + lvl * 8 + '% de cansancio' : '+' + lvl * 4 + ' de energía/día') + '</b>';
      h += '<span>Mantenimiento</span><b>' + CM.money(T.upkeep[lvl] || 0) + '/sem</b></div>' + upgradeBlock(s, k, T);
      if (lvl && T.sk.length) {
        var users = CM.roomUsers(s, k);
        h += '<div class="ch rm-sec"><b>Dentro de la sala</b><small>' + (users.length ? 'Elige la intensidad y la skill que trabaja cada uno.' : 'Nadie entrena aquí todavía.') + '</small></div>' + users.map(function (p) { return roomPlayerRow(s, p, k); }).join('');
        var cands = firstTeam(s).filter(function (p) { return !(p.act === 'train' && p.room === k); }), full = users.length >= CM.roomCap(s, k);
        if (cands.length) {
          h += '<div class="ch rm-sec"><b>Añadir jugador</b><small>' + (full ? 'La sala está llena: mejórala para tener más plazas.' : 'Quedan ' + (CM.roomCap(s, k) - users.length) + ' plazas libres.') + '</small></div>';
          h += cands.map(function (p) {
            var en = Math.round(CM.enOf(p));
            return '<div class="rm-add"><button class="rowbtn" data-act="crm-add" data-id="' + p.id + '" data-k="' + k + '"' + (full ? ' disabled' : '') + '>' + X().av(p, 38) + '<span class="ra-i"><b>' + CM.flag(p.country) + ' ' + E(p.nick) + CU.injTag(p) + '</b><span class="rm-sub">' + CU.starsFor(p) + '<small style="color:' + enCol(en) + '">' + CM.enLabel(en) + ' ' + en + '</small>' + actBadge(s, p) + '</span><small class="muted">Ahora: ' + E(actName(s, p)) + '</small></span><span class="ra-b">' + CM.ic('plus') + '</span></button></div>';
          }).join('');
        }
      }
    } else {
      var nx = O.cost[lvl + 1], upk = O.upkeep[lvl] || 0;
      h += '<div class="kv"><span>Nivel</span><b>' + lvl + '/' + max + '</b><span>Mantenimiento</span><b>' + CM.money(upk) + '/sem</b></div>';
      if (nx != null) h += '<button class="primary big' + (s.money >= nx ? '' : ' nofund') + '" data-act="cr-oup" data-id="' + k + '">Mejorar a nivel ' + (lvl + 1) + ' · ' + CM.money(nx) + '</button><p class="tiny muted">Mantenimiento tras mejorar: ' + CM.money(O.upkeep[lvl + 1] || 0) + '/sem.</p>';
      else h += '<button class="primary big" disabled>Nivel máximo</button>';
      if (lvl > 1) h += '<button class="ghost" data-act="cr-odown" data-id="' + k + '">Bajar a nivel ' + (lvl - 1) + ' · te devuelven ' + CM.money(Math.round(O.cost[lvl] / 2)) + '</button>';
    }
    X().modal(h, 'room', 'rm:' + k);
  }
  CU.roomModal = roomModal;

  UIX.croom = function (el, id) { roomModal(id); };
  UIX['cr-up'] = function (el, id) { var s = S(), e = CM.upgradeTRoom(s, id); if (e) { CM.toast(e); return; } CM.toast(CM.TROOMS[id].n + ': nivel ' + CM.roomLvl(s, id)); refreshAll(function () { roomModal(id); }); };
  UIX['cr-oup'] = function (el, id) { var e = CM.upgradeRoom(S(), id); if (e) { CM.toast(e); return; } refreshAll(function () { roomModal(id); }); };
  UIX['cr-odown'] = function (el, id) { var e = CM.downgradeRoom(S(), id); if (e) { CM.toast(e); return; } refreshAll(function () { roomModal(id); }); };
  UIX['crm-add'] = function (el, id) {
    var s = S(), k = el.dataset.k, p = s.players[id]; if (!p) return;
    var e = CM.assignRoom(s, id, k, p.focus); if (e) { CM.toast(e); return; }
    if (p.inj > 0) CM.toast(p.nick + ' está sobrecargado: entrenará cuando se recupere.');
    refreshAll(function () { roomModal(k); });
  };
  UIX['crm-out'] = function (el, id) { var s = S(); CM.assignRoom(s, id, null); var p = s.players[id]; if (p) p.act = 'rest'; refreshAll(function () { roomModal(el.dataset.k); }); };
  UIX['crm-foc'] = function (el, id) { var s = S(), k = el.dataset.k, e = CM.assignRoom(s, id, k, el.dataset.s); if (e) { CM.toast(e); return; } var pm = document.querySelector('#modal .pm-head'); refreshAll(function () { if (pm) X().playerModal(id); else roomModal(k); }); };
  UIX.cint = function (el, id) {
    var s = S(), p = s.players[id]; if (!p || !CM.INTENSITY[el.dataset.v]) return; p.int = el.dataset.v;
    var rm = document.querySelector('#modal .rm-head'), pm = document.querySelector('#modal .pm-head');
    refreshAll(function () { if (rm && p.room && !pm) roomModal(p.room); else if (pm) X().playerModal(id); });
  };

  // ------------------------------------------------------------------ ficha del jugador: estrellas, energía, forma y entrenamiento
  CU.playerSummary = function (s, p) {
    var mine = p.teamId === s.userId, h = '<div class="pm-stars">' + CU.starsFor(p) + '<small>' + CM.stars(p) + ' de 5' + (showPot(s, p) ? ' · potencial ' + CM.potStars(p) : '') + '</small></div>';
    if (mine && !p.academy) {
      var en = Math.round(CM.enOf(p)), fm = Math.round(CM.fmOf(p));
      h += '<div class="pm-cond"><div><span><b>Energía</b><em style="color:' + enCol(en) + '">' + en + ' · ' + CM.enLabel(en) + '</em></span>' + bar(en, enCol(en)) + '</div><div><span><b>Forma</b><em style="color:' + fmCol(fm) + '">' + fm + ' · ' + CM.formLabel(fm) + '</em></span>' + bar(fm, fmCol(fm)) + '</div></div>';
      h += '<p class="tiny muted">Con menos de 50 de energía rindes peor en los partidos y entrenas menos; descansar la recupera. La forma sube con buenas actuaciones y baja con malas.</p>';
      var ce = CM.ctrEnd(s, p);
      h += CM.ctrExpiring(s, p) ? '<p class="warn">Su contrato acaba esta temporada: renuévalo antes del día ' + CM.SEASON_DAYS + ' o se irá libre.</p>' : '<p class="tiny muted">Contrato hasta el final de la temporada ' + ce + '.</p>';
      if (p.inj > 0) h += '<p class="warn">Sobrecarga: ' + p.inj + ' d de descanso obligatorio. No entrena hasta recuperarse.</p>';
    }
    return h;
  };
  function recBase(s, p) { return Math.round(CM.ENREC.base + (100 - CM.enOf(p)) * CM.ENREC.k) + CM.roomLvl(s, 'lounge') * 4 + (s.staff.physio || 0) * 2 + (CM.staffSpec(s, 'physio') === 'recovery' ? 3 : 0); }
  function trainEst(s, p) {
    var T = CM.TROOMS[p.room]; if (!T) return null;
    var I = intN(p), en = CM.enOf(p), ef = en >= 50 ? 1 : 0.35 + 0.65 * en / 50;
    var pts = CM.trainPoints(s, p, p.focus) * CM.roomMult(s, p.room) * I.mult * ef * (CM.staffSpec(s, 'coach') === p.room ? 1.2 : 1) * (1 + (CM.fmOf(p) - 50) / 50 * 0.1);
    var cost = Math.round(I.en * (1 - 0.08 * CM.roomLvl(s, 'gym')));
    return { gain: pts / 100, cost: cost, net: recBase(s, p) - cost };
  }
  function streamEst(s, p) {
    return CM.streamMoney(s, p);
  }
  function hint(t) { return '<p class="hint">' + t + '</p>'; }
  CU.activityHtml = function (s, p) {
    var h = '<div class="seg">' + [['train', 'train', 'Entrenar'], ['stream', 'stream', 'Stream'], ['rest', 'rest', 'Descansar']].map(function (a) { return '<button data-act="cpact" data-id="' + p.id + '" data-v="' + a[0] + '" class="' + (p.act === a[0] ? 'on' : '') + '">' + CM.ic(a[1]) + a[2] + '</button>'; }).join('') + '</div>';
    var rb = recBase(s, p);
    if (p.inj > 0) h += '<p class="warn">Sobrecarga: ' + p.inj + ' d de descanso obligatorio. No entrena ni hace stream hasta recuperarse.</p>';
    if (p.act === 'stream') return h + hint('<b>Stream:</b> gana ≈ ' + CM.money(streamEst(s, p)) + ' al día y +0,15 de fama (más seguidores). No entrena, y recuperas 3 menos de energía al día (+' + (rb - 3) + ' en vez de +' + rb + ').');
    if (p.act === 'rest') return h + hint('<b>Descansar:</b> recupera +' + (rb + 22) + ' de energía al día (+22 más que entrenando o haciendo stream). No entrena ni cobra stream.');
    var rooms = CM.TROOM_KEYS.filter(function (k) { return CM.TROOMS[k].sk.length && CM.roomLvl(s, k); }), est = trainEst(s, p);
    h += hint('<b>Entrenar:</b> ' + (est ? 'sube ' + skill(p.focus).n + ' ≈ +' + est.gain.toFixed(2).replace('.', ',') + ' al día en la ' + CM.TROOMS[p.room].n.toLowerCase() + '. Gasta ' + est.cost + ' de energía al día y recuperas ' + rb + ' (neto ' + (est.net >= 0 ? '+' : '−') + Math.abs(est.net) + '). Con menos de 50 de energía progresa menos.' : 'elige una sala para empezar a progresar.'));
    h += '<div class="ch rm-sec"><b>Sala de entrenamiento</b><small>' + (rooms.length ? 'Elige dónde entrena y qué skill trabaja.' : 'Aún no tienes ninguna sala construida.') + '</small></div><div class="roomsel">';
    h += rooms.map(function (k) {
      var T = CM.TROOMS[k], users = CM.roomUsers(s, k), here = p.room === k, full = !here && users.length >= CM.roomCap(s, k);
      return '<button data-act="cpsel" data-id="' + p.id + '" data-k="' + k + '" class="' + (here ? 'on' : '') + (full ? ' full' : '') + '"><span class="rs-n">' + CM.ic(T.ic, 'sm') + (SHORTN[k] || T.n) + '</span><small>' + T.sk.map(function (q) { return skill(q).s; }).join(' · ') + '</small><small>' + users.length + '/' + CM.roomCap(s, k) + (full ? ' · llena' : '') + '</small></button>';
    }).join('') + '</div>';
    if (p.room && CM.TROOMS[p.room]) {
      var T2 = CM.TROOMS[p.room];
      if (T2.sk.length > 1) h += '<div class="seg seg2 sm">' + T2.sk.map(function (q) { var d = skill(q); return '<button data-act="crm-foc" data-id="' + p.id + '" data-k="' + p.room + '" data-s="' + q + '" class="' + (p.focus === q ? 'on' : '') + '">' + CM.ic(d.ic, 'sm') + d.n + '</button>'; }).join('') + '</div>';
      h += intSeg(p);
      if (est) h += '<p class="tiny muted">Intensidad ' + intN(p).n.toLowerCase() + ': progreso ×' + intN(p).mult + ', energía −' + intN(p).en + ' al día. Entrenar fuerte con la energía por los suelos puede causar sobrecarga.</p>';
    } else if (rooms.length) h += '<p class="warn">Sin sala asignada: elige una para que entrene.</p>';
    return h;
  };
  // botones de gestión con su explicación
  function item(btn, txt) { return '<div class="aitem">' + btn + '<p class="hint">' + txt + '</p></div>'; }
  CU.actionsHtml = function (s, p, inLu, canLead) {
    var id = p.id, sal = CM.salaryOf(s, p), an = s.analysis && s.analysis.pid === id, used = s.analysisUsed[s.season + ':' + id] || 0;
    var h = '';
    h += '<div class="aitem"><div class="rn-row"><input id="rn-' + id + '" maxlength="16" value="' + CM.esc(p.nick) + '" aria-label="Nuevo nombre"><button data-act="rename" data-id="' + id + '">' + CM.ic('text') + 'Cambiar nombre</button></div><p class="hint">Entre 2 y 16 caracteres: letras, números, espacio, _ - . Tiene que ser distinto del de tus otros jugadores.</p></div>';
    if (CM.ctrExpiring(s, p)) h += item('<button data-act="renew" data-id="' + id + '">' + CM.ic('edit') + 'Renovar ' + CM.CTR.years + ' temporadas · ' + CM.money(CM.renewCost(s, p)) + '</button>', 'Prima de ' + CM.CTR.weeks + ' semanas de sueldo (más si está muy por encima de tu división). Sin renovar, al acabar la temporada se va libre.');
    h += item(inLu >= 0 ? '<button data-act="lu-out" data-id="' + id + '">Quitar de la alineación</button>' : '<button data-act="lu-in" data-id="' + id + '">Meter en la alineación</button>',
      inLu >= 0 ? 'Dejará de jugar los partidos oficiales y de scrim; eliges quién entra en su puesto. Sigue entrenando y cobrando.' : 'Jugará los partidos oficiales y scrims. Si ya hay 5 titulares, eliges por quién entra.');
    if (canLead && inLu > 0) h += item('<button data-act="lu-lead" data-id="' + id + '">' + CM.ic('star') + 'Hacer líder</button>', 'La posición 1 es el líder: su Liderazgo (' + Math.floor((p.sk && p.sk.lead) || 0) + ') da +' + CM.fmt1(Math.round(Math.min(100, (p.sk && p.sk.lead) || 0) * CM.LEAD_SP.max * 10) / 10) + ' % a las skills de todo el equipo, y sube Liderazgo jugando (cada punto cuesta la mitad que una skill normal).');
    var ae = s.staff.analyst ? (s.staff.analyst * 2 + [0, 0, 5, 10][s.rooms.screen || 1]) * 12 / 100 : 0;
    h += item('<button data-act="analysis" data-id="' + id + '">' + CM.ic('flask') + 'Análisis 7 días' + (an ? ' (en curso)' : '') + '</button>',
      !s.staff.analyst ? 'Necesitas contratar un analista. Durante 7 días entrenaría más rápido (sin coste de dinero).' : 'Gratis. Durante 7 días entrena ≈ +' + ae.toFixed(2).replace('.', ',') + ' de skill extra al día. Solo uno a la vez y máx. 2 por jugador y temporada (llevas ' + used + ').');
    h += item('<button data-act="sell" data-id="' + id + '">' + CM.ic('sell') + (p.listed ? 'En venta' : 'Poner en venta') + '</button>',
      p.listed ? 'Ya aparece en Fichajes. Se resuelve en unos días.' : 'Aparece 3 días en Fichajes → Subastas, salida ' + CM.money(Math.round(CM.valueOf(p) * 0.6 / 100) * 100) + ' (valor ' + CM.money(CM.valueOf(p)) + '). Si nadie puja, se queda. Hacen falta 5 jugadores en el primer equipo.');
    h += item('<button class="danger" data-act="release" data-id="' + id + '">Despedir</button>', 'Cuesta una indemnización de ' + CM.money(sal * 2) + ' (2 semanas de salario, ' + CM.money(sal) + '/sem). Se va del club para siempre y ahorras su salario.');
    return h;
  };
  function freeRoomFor(s, p) {
    var pref = CM.roomOfSkill(p.focus), list = (pref ? [pref] : []).concat(CM.TROOM_KEYS.filter(function (k) { return k !== pref; }));
    return list.filter(function (k) { var T = CM.TROOMS[k]; return T.sk.length && CM.roomLvl(s, k) && CM.roomUsers(s, k).filter(function (q) { return q.id !== p.id; }).length < CM.roomCap(s, k); })[0] || null;
  }
  function pmReopen(id) { reopen(function () { X().playerModal(id); }); var v = document.getElementById('view'); if (v) v._keep = v.scrollTop; X().render(); }
  UIX.cpact = function (el, id) {
    var s = S(), p = s.players[id], v = el.dataset.v; if (!p) return;
    if (v === 'train') {
      var k = freeRoomFor(s, p);
      if (!k) { CM.toast(CM.TROOM_KEYS.some(function (q) { return CM.TROOMS[q].sk.length && CM.roomLvl(s, q); }) ? 'No quedan plazas libres en tus salas de entrenamiento. Mejora una sala o libera una plaza.' : 'Construye una sala de entrenamiento en el Club.'); return; }
      var e = CM.assignRoom(s, id, k, p.focus); if (e) { CM.toast(e); return; }
    } else { p.act = v; p.room = null; }
    X().save(); pmReopen(id);
  };
  UIX.cpsel = function (el, id) { var s = S(), e = CM.assignRoom(s, id, el.dataset.k, s.players[id].focus); if (e) { CM.toast(e); return; } X().save(); pmReopen(id); };
  // tocar una skill en la ficha: pasa a la sala que la entrena
  UIX.skroom = function (el, id) {
    var s = S(), p = s.players[id], k = el.dataset.k, room = CM.roomOfSkill(k), d = skill(k); if (!p) return;
    if (!room) { CM.toast('Ninguna sala entrena ' + d.n + '.'); return; }
    if (!CM.roomLvl(s, room)) { CM.toast('Construye la ' + CM.TROOMS[room].n.toLowerCase() + ' en el Club para entrenar ' + d.n + '.'); return; }
    var e = CM.assignRoom(s, id, room, k); if (e) { CM.toast(e); return; }
    CM.toast(p.nick + ' entrena ' + d.n + ' en la ' + CM.TROOMS[room].n.toLowerCase() + '.'); X().save(); pmReopen(id);
  };

  // ------------------------------------------------------------------ personal del club
  function specOf(k, key) { return (CM.STAFF_SPECS[k] || []).filter(function (q) { return q.k === key; })[0]; }
  function personHead(c, k, size) {
    return X().av(c, size) + '';
  }
  CU.staffCard = function (s) {
    var h = '<section class="card"><div class="ch"><b>' + CM.ic('team') + 'Personal del club</b><small>Cada puesto tiene una persona con nivel y especialidad. Los candidatos cambian cada semana.</small></div>';
    h += CM.STAFF_ROLES.map(function (k) {
      var D = CM.STAFF[k], p = s.staff[k] ? s.staffP[k] : null, sp = p && specOf(k, p.spec);
      var r = '<div class="stf"><div class="stf-role">' + E(D.n) + '</div>';
      if (p) {
        r += '<div class="stf-main">' + CM.avatar(p, 46, (s.teams[s.userId] || {}).color) + '<div class="stf-i"><b>' + CM.flag(p.country) + ' ' + E(p.name) + '</b><span class="rm-sub">' + CM.starsHtml(p.lvl) + '<small>nivel ' + p.lvl + ' · ' + p.age + ' años</small></span><small class="spc">' + (sp ? '<b>' + E(sp.n) + '</b> · ' + E(sp.d) : E(D.d)) + '</small></div><div class="stf-w"><b>' + CM.money(D.wage[p.lvl]) + '</b><small>/sem</small></div></div>' +
          '<div class="row2"><button class="mini" data-act="cstaff" data-k="' + k + '">Ver candidatos</button><button class="mini dng" data-act="cfire" data-k="' + k + '">Despedir</button></div>';
      } else {
        r += '<div class="stf-main vac"><span class="vac-ic">' + CM.ic('head') + '</span><div class="stf-i"><b>Puesto vacante</b><small class="spc">' + E(D.d) + '</small></div></div><div class="row2"><button class="mini primary" data-act="cstaff" data-k="' + k + '">Ver candidatos</button></div>';
      }
      return r + '</div>';
    }).join('');
    return h + '</section>';
  };
  function candModal(k) {
    var s = S(), D = CM.STAFF[k], cur = s.staff[k] ? s.staffP[k] : null, sev = cur ? CM.severance(s, k) : 0;
    var h = '<div class="ch"><b>Candidatos: ' + E(D.n) + '</b><small>' + (cur ? 'Fichar a uno despide a ' + E(cur.name) + ' (indemnización de ' + CM.money(sev) + ', 2 semanas de sueldo). ' : 'Puesto vacante. ') + 'Saldo: ' + CM.money(s.money) + '. Se renuevan cada semana.</small></div>';
    var list = s.staffCand[k] || [], mx = CM.staffMaxLvl ? CM.staffMaxLvl(s) : 5;
    if (mx < 5) h += '<p class="muted">Prestigio del club ' + CM.clubPrestige(s) + '/12: el personal de nivel ' + (mx + 1) + ' o más solo ficha por clubes con más prestigio (sube de división y gana fama en los medios).</p>';
    if (!list.length) h += '<p class="muted">No hay candidatos ahora mismo. Vuelve la semana que viene.</p>';
    h += list.map(function (c) {
      var sp = specOf(k, c.spec), tot = c.fee + sev, can = s.money >= tot;
      return '<div class="cand"><div class="stf-main">' + CM.avatar(c, 52, (s.teams[s.userId] || {}).color) + '<div class="stf-i"><b>' + CM.flag(c.country) + ' ' + E(c.name) + '</b><span class="rm-sub">' + CM.starsHtml(c.lvl) + '<small>nivel ' + c.lvl + ' · ' + c.age + ' años</small></span></div></div>' +
        (sp ? '<p class="spc"><b>' + E(sp.n) + '</b><br><small>' + E(sp.d) + '</small></p>' : '') +
        '<div class="kv"><span>Sueldo</span><b>' + CM.money(D.wage[c.lvl]) + '/sem</b><span>Fichaje</span><b>' + CM.money(c.fee) + '</b>' + (sev ? '<span>Indemnización actual</span><b>' + CM.money(sev) + '</b><span>Total</span><b>' + CM.money(tot) + '</b>' : '') + '</div>' +
        '<button class="primary ' + (can ? '' : 'nofund') + '" data-act="chire" data-k="' + k + '" data-id="' + c.id + '">Contratar · ' + CM.money(tot) + '</button></div>';
    }).join('');
    X().modal(h, 'cands', 'cd:' + k);
  }
  UIX.cstaff = function (el) { candModal(el.dataset.k); };
  UIX.chire = function (el, id) {
    var s = S(), k = el.dataset.k, c = (s.staffCand[k] || []).filter(function (x) { return x.id === id; })[0]; if (!c) return;
    var cur = s.staff[k] ? s.staffP[k] : null;
    function go() { var e = CM.hireStaff(s, k, id); if (e) { CM.toast(e); return; } CM.toast(c.name + ' se une al club'); X().closeModal(); X().save(); X().render(); }
    if (cur) X().ask('Contratar a ' + c.name + ' (nivel ' + c.lvl + ') despide a ' + cur.name + '. Pagarás ' + CM.money(CM.severance(s, k)) + ' de indemnización y ' + CM.money(c.fee) + ' de fichaje.', go);
    else go();
  };
  UIX.cfire = function (el) {
    var s = S(), k = el.dataset.k, p = s.staffP[k]; if (!s.staff[k]) return;
    X().ask('Despedir a ' + (p ? p.name : 'esta persona') + ' cuesta ' + CM.money(CM.severance(s, k)) + ' de indemnización (2 semanas de sueldo). El puesto quedará vacante.', function () { var e = CM.fireStaff(s, k); if (e) CM.toast(e); else { CM.toast('Despedido'); X().save(); X().render(); } });
  };

  // ------------------------------------------------------------------ liga interna
  var ilMode = 1, ilAll = true, ilMap = 'aim';
  function pNick(s, id) { var p = s.players[id]; return p ? p.nick : '?'; }
  function teamAvs(s, ids, size) { return '<span class="il-avs">' + ids.map(function (id) { var p = s.players[id]; return p ? X().av(p, size) : ''; }).join('') + '</span>'; }
  CU.bootCard = function (s) {
    var on = CM.bootOn(s), c = CM.bootCost(s);
    var h = '<section class="card"><div class="ch"><b>' + CM.ic('up') + 'Concentración</b><small>Una semana de concentración (bootcamp): durante ' + CM.BOOT.days + ' días el primer equipo entrena un ' + Math.round((CM.BOOT.mult - 1) * 100) + ' % más (salas, sesiones y entrenamiento diario). Cuesta 3 victorias de liga de tu división.</small></div>';
    if (on) h += '<p class="tiny"><b>De concentración</b> hasta el día ' + s.boot.until + '.</p>';
    else h += '<button data-act="boot"' + (CM.freeMoney(s) < c || s.money < 0 ? ' disabled' : '') + '>Irse de concentración · ' + CM.money(c) + '</button>';
    return h + '</section>';
  };
  // las repeticiones de la liga interna y del último amistoso se guardan aparte (fuera de la partida), para verlas tras cerrar la app
  var ILKEY = 'clanmanager_ilreps_v1', ilLoaded = false;
  function ilStore() {
    try { localStorage.setItem(ILKEY, JSON.stringify({ key: CM._ilRepsKey || '', reps: CM._ilReps || [], ilc: CM._ilcRep || null, ilcs: CM._ilcReps || [], ilcKey: CM._ilcRepsKey || 0, team: (S().teams[S().userId] || {}).name || '' })); } catch (e) { /* sin sitio: solo se podrán ver hasta recargar */ }
  }
  function ilLoad(s) {
    if (ilLoaded) return; ilLoaded = true;
    try {
      var d = JSON.parse(localStorage.getItem(ILKEY) || 'null'); if (!d || d.team !== ((s.teams[s.userId] || {}).name || '')) return;
      var ok = function (r) { return r && typeof r === 'object' && CM.MAPS[r.map] && Array.isArray(r.rounds) && Array.isArray(r.teams); };
      if (!CM._ilReps.length && Array.isArray(d.reps) && d.reps.every(ok)) { CM._ilReps = d.reps; CM._ilRepsKey = String(d.key || ''); }
      if (!CM._ilcRep && ok(d.ilc)) CM._ilcRep = d.ilc;
      if (!CM._ilcReps.length && Array.isArray(d.ilcs) && d.ilcs.every(ok)) { CM._ilcReps = d.ilcs; CM._ilcRepsKey = +d.ilcKey || 0; }
    } catch (e) {}
  }
  CU.ilStore = ilStore;
  // amistosos jugados hoy
  function ilcToday(s) { var L = s.ilcList; return L && L.d === s.season * 100 + s.day ? L.list : []; }
  // selector de hora: cualquier hora y minuto del día. Si la hora aún no ha llegado, el partido espera y se ve en directo al llegar.
  var ilHour = null, cHour = null;
  function hourSel(s, ch, cur, skip) {
    if (cur == null) cur = suggest(s, skip); // la que elijas se respeta; si choca, se avisa debajo
    var clash = cur == null ? 'Hoy ya no queda ninguna hora libre.' : CM.slotClash(s, cur);
    if (!clash && skip && skip.some(function (h) { return Math.abs(h - cur) < CM.AGENDA.dur; })) clash = 'A esa hora ya hay otro partido de la jornada (cada partido dura una hora).';
    var d = new Date(), nowH = d.getHours() + d.getMinutes() / 60, later = cur != null && CM.tmin(cur) > CM.tmin(nowH);
    return { cur: cur, html: '<label class="hsel"><span>' + CM.ic('clock', 'sm') + 'Hora</span><input type="time" step="60" data-ch="' + ch + '" value="' + (cur == null ? '' : CM.hh(cur)) + '"></label>' +
      (clash ? '<p class="hint warn hsel-w">' + E(clash) + '</p>' : '<p class="tiny muted hsel-w">' + (later ? 'Empieza a las ' + CM.hh(cur) + ' (dentro de ' + untilTxt(CM.realAt(cur)) + '): se abrirá solo y lo verás en directo.' : 'Empieza ahora y lo ves en directo. Pon una hora más tarde para que espere a esa hora.') + '</p>') };
  }
  // hora propuesta: ahora si está libre; si no, la siguiente libre (de 5 en 5 min), también respecto a la jornada que preparas
  function suggest(s, skip) {
    var h = CM.suggestTime(s), ok = function (x) { return !CM.slotAt(s, x) && !(skip && skip.some(function (y) { return Math.abs(y - x) < CM.AGENDA.dur; })); };
    for (var k = 0; h != null && !ok(h) && k < 288; k++) { h = Math.ceil((h + 5 / 60) * 12 - 1e-9) / 12; if (h >= 24) return null; }
    return h;
  }
  function untilTxt(at) { var m = Math.max(0, Math.ceil((at - Date.now()) / 60000)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); }
  function agendaHtml(s) {
    var b = CM.dayBusy(s);
    return '<div class="agenda"><small>Agenda de hoy</small>' + (b.length ? b.map(function (x) { return '<span' + (x.wait ? ' class="wait"' : '') + '><b>' + CM.hh(x.h) + (x.dur > 1 ? '–' + CM.hh(x.h + x.dur) : '') + '</b> ' + E(x.n) + (x.wait ? ' · en espera' : '') + '</span>'; }).join('') : '<span class="muted">Nada todavía: todas las horas libres.</span>') + '</div>';
  }
  function pendHtml(s) {
    var P = CM.schedPending(s); if (!P.length) return '';
    return '<div class="ch il-h"><b>' + CM.ic('clock', 'sm') + 'Programado (en directo a su hora)</b></div>' + P.map(function (x) {
      var who = x.k === 'il' ? 'Sorteo ' + CM.ILEAGUE[x.mode].n : nicks(s, x.a, '+') + ' vs ' + nicks(s, x.b, '+');
      return '<div class="il-g sch sch-p"><span><small class="gh">' + CM.hh(x.h) + '</small> ' + who + '<small class="sch-c" data-at="' + x.at + '">empieza en ' + untilTxt(x.at) + '</small></span>' +
        '<button class="mini" data-act="sch-now" data-id="' + E(x.id) + '">' + CM.ic('play', 'sm') + 'Ya</button>' + '<button class="mini" data-act="sch-x" data-id="' + E(x.id) + '" aria-label="Cancelar">' + CM.ic('close', 'sm') + '</button>' + '</div>';
    }).join('');
  }
  UIX['ch-ilh'] = function (t) { var v = CM.parseHH(t.value); if (v != null) { ilHour = v; X().render(); } };
  UIX['ch-ilch'] = function (t) { var v = CM.parseHH(t.value); if (v != null) { cHour = v; ilcModal(); } };
  UIX['sch-x'] = function (el) { var id = el.dataset.id; if (/^plan\d+$/.test(id) ? CM.ilPlanDel(S(), +id.slice(4)) : CM.schedCancel(S(), id)) { X().save(); X().render(); CM.toast('Partido cancelado: la hora queda libre.'); } };
  UIX['sch-now'] = function (el) { if (CM.schedNow(S(), el.dataset.id)) live(true); };
  // juega lo que ya toca y lo abre en el visor (en directo si acaba de empezar o lo has pedido tú)
  function live(user) {
    var s = S(); if (!s) return;
    var iv = CM.interviewTick(s, Date.now());
    if (iv.length) { X().save(); if (!document.querySelector('#modal.on')) { var v = document.getElementById('view'); if (v) v._keep = v.scrollTop; X().render(); } iv.forEach(function (r) { var p = s.players[r.pid]; if (p) CM.toast(r.done ? 'Entrevista completa: conoces todo el potencial de ' + p.nick : 'Entrevista a ' + p.nick + ': ' + r.ks.length + ' límite' + (r.ks.length > 1 ? 's' : '') + ' más', 3500); }); }
    var ev = CM.schedTick(s, Date.now()); if (!ev.length) return;
    ilStore(); X().save(); X().render();
    ev.filter(function (e) { return e.err; }).forEach(function (e) { CM.toast('No se pudo jugar el partido de las ' + CM.hh(e.h) + ': ' + e.err, 5000, true); });
    var ok = ev.filter(function (e) { return !e.err; }), e = ok[0]; if (!e) return;
    var fresh = user || Date.now() - e.at < 10 * 60000;
    if (!fresh || document.getElementById('replay')) { CM.toast(ok.length > 1 ? 'Se han jugado ' + ok.length + ' partidos programados: están en Club → Liga interna.' : 'Se ha jugado el partido de las ' + CM.hh(e.h) + ': está en Club → Liga interna.', 4000); return; }
    if (document.querySelector('#modal.on')) X().closeModal();
    if (!user) { CM.toast('En directo: partido de las ' + CM.hh(e.h), 2500, true); }
    if (e.k === 'ilc') ilcWatch(); else if (e.k === 'il') { ilMode = e.res.mode; ilAll = true; watchDay(0); } else watchDay(e.gi);
  }
  CU.live = live;
  if (typeof window !== 'undefined') setInterval(function () {
    try { if (CM.UI && CM.UI.x && S()) { live(false); document.querySelectorAll('.sch-c[data-at]').forEach(function (el) { el.textContent = 'empieza en ' + untilTxt(+el.dataset.at); }); document.querySelectorAll('.ivt[data-ivend]').forEach(function (el) { el.textContent = CM.UI.ivLeft(+el.dataset.ivend); }); } } catch (e) {}
  }, 5000);
  // al volver a la app (iPhone pausa los temporizadores en segundo plano): mirar al momento si ya toca un partido
  if (typeof document !== 'undefined') ['visibilitychange', 'pageshow', 'focus'].forEach(function (ev) {
    (ev === 'visibilitychange' ? document : window).addEventListener(ev, function () { try { if (document.visibilityState === 'visible' && CM.UI && CM.UI.x && S()) live(false); } catch (e) {} });
  });
  CU.ileagueCard = function (s) {
    ilLoad(s);
    var why = CM.ileagueAvailable(s), h = '<section class="card"><div class="ch"><b>' + CM.ic('games') + 'Liga interna</b><small>Duelos entre tus propios jugadores: 1v1 y 2v2 en el mapa de puntería Arena, 3v3 con bomba en Patio. Una vez al día; cada uno gasta 6 de energía y gana experiencia y un poco de skill.</small></div>';
    h += '<div class="il-map"><small>Mapa para 1v1 y 2v2</small><div class="seg seg2 sm">' + CM.IL_AIM_MAPS.map(function (k) { return '<button data-act="cilmap" data-k="' + k + '" class="' + (ilMap === k ? 'on' : '') + '">' + E(CM.MAPS[k].name.replace(/ \(.*\)/, '')) + '</button>'; }).join('') + '</div><small class="muted">El 3v3 se juega siempre en Patio (con bomba).</small></div>';
    var HS = hourSel(s, 'ilh', ilHour); // ilHour solo guarda la hora que eliges tú
    h += agendaHtml(s) + pendHtml(s) + (why ? '' : HS.html);
    h += '<div class="row3">' + [1, 2, 3].map(function (m) { return '<button data-act="cil" data-m="' + m + '"' + (why ? ' disabled' : '') + '>' + CM.ILEAGUE[m].n + '</button>'; }).join('') + '</div>';
    if (why) h += '<p class="tiny muted">' + E(why) + ' Avanza al día siguiente para volver a jugar.</p>';
    h += '<button class="ilc-new" data-act="ilc-open">' + CM.ic('games', 'sm') + 'Crear partidos: tú eliges quién juega</button><p class="tiny muted">Los botones de arriba sortean los equipos. Aquí programas tú los enfrentamientos de la jornada (cuentan para el ranking) o montas amistosos de 1 contra 1 a 5 contra 5 (' + CM.CUSTOM.max + ' al día).</p>';
    var today = ilcToday(s);
    if (today.length) {
      h += '<div class="ch il-h"><b>Amistosos de hoy · ' + today.length + '</b></div>';
      h += today.map(function (C) {
        var see = C.ri >= 0 && CM._ilcRepsKey === s.ilcList.d && CM._ilcReps[C.ri];
        return '<div class="il-g' + (see ? ' see' : '') + '"><span class="' + (C.sa > C.sb ? 'w' : '') + '">' + (C.h != null ? '<small class="gh">' + CM.hh(C.h) + '</small> ' : '') + nicks(s, C.a, '+') + '</span><b>' + C.sa + ' – ' + C.sb + '</b><span class="' + (C.sb > C.sa ? 'w' : '') + '">' + nicks(s, C.b, '+') + '</span>' + (see ? '<button class="mini" data-act="ilc-see" data-r="' + C.ri + '" aria-label="Ver el partido">' + CM.ic('play', 'sm') + 'Ver</button>' : '') + '</div>';
      }).join('');
    } else if (s.ilc) {
      var C = s.ilc, nA = C.a.map(function (id) { return E(pNick(s, id)); }).join('+'), nB = C.b.map(function (id) { return E(pNick(s, id)); }).join('+'), cSee = !!CM._ilcRep;
      h += '<div class="ch il-h"><b>Último amistoso' + (C.h != null ? ' · ' + CM.hh(C.h) : '') + ' · ' + C.a.length + 'v' + C.b.length + ' · ' + E(CM.MAPS[C.map].name.replace(/ \(.*\)/, '')) + '</b></div>';
      h += '<div class="il-g' + (cSee ? ' see' : '') + '"><span class="' + (C.sa > C.sb ? 'w' : '') + '">' + nA + '</span><b>' + C.sa + ' – ' + C.sb + '</b><span class="' + (C.sb > C.sa ? 'w' : '') + '">' + nB + '</span>' + (cSee ? '<button class="mini" data-act="ilc-see" aria-label="Ver el partido">' + CM.ic('play', 'sm') + 'Ver</button>' : '') + '</div>';
    }
    var L = s.il && s.il.last;
    if (L && L.teams) {
      var champ = L.order[0];
      var canDay = CM._ilRepsKey === s.il.day + ':' + L.mode && L.games.length && CM._ilReps[L.games[0].rep];
      h += '<div class="ch il-h"><b>Último resultado · ' + CM.ILEAGUE[L.mode].n + (L.h != null ? ' · ' + CM.hh(L.h) : '') + (L.plan ? (L.live ? ' · en juego' : ' · programada') : '') + (CM.MAPS[L.map] ? ' · ' + E(CM.MAPS[L.map].name.replace(/ \(.*\)/, '')) : '') + '</b>' + (canDay ? '<span><button class="mini" data-act="il-watch">' + CM.ic('play', 'sm') + 'Ver la jornada</button></span>' : '') + '</div><div class="il-tbl">';
      L.order.forEach(function (ti, pos) {
        var t = L.tbl[ti];
        h += '<div class="il-row' + (pos === 0 ? ' win' : '') + '"><span class="il-pos">' + (pos === 0 ? CM.ic('trophy', 'sm') : pos + 1) + '</span>' + teamAvs(s, L.teams[ti], 28) + '<span class="il-n">' + L.teams[ti].map(function (id) { return E(pNick(s, id)); }).join(' + ') + '</span><span class="il-r"><b>' + t.w + '–' + t.l + '</b><small>' + t.rf + ':' + t.ra + '</small></span></div>';
      });
      h += '</div>';
      var games = L.games.filter(function (g) { return ilAll || g.a === champ || g.b === champ; });
      h += '<div class="ch il-h"><b>' + (ilAll ? 'Todos los partidos' : 'Partidos del campeón') + '</b><span><button class="mini" data-act="cilall">' + (ilAll ? 'Solo del ganador' : 'Ver todos (' + L.games.length + ')') + '</button></span></div>';
      h += games.map(function (g) {
        var A = L.teams[g.a].map(function (id) { return E(pNick(s, id)); }).join('+'), B = L.teams[g.b].map(function (id) { return E(pNick(s, id)); }).join('+');
        var canSee = CM._ilRepsKey === s.il.day + ':' + L.mode && CM._ilReps[g.rep];
        return '<div class="il-g' + (canSee ? ' see' : '') + '"><span class="' + (g.sa > g.sb ? 'w' : '') + '">' + (g.h != null ? '<small class="gh">' + CM.hh(g.h) + '</small> ' : '') + A + '</span><b>' + g.sa + ' – ' + g.sb + '</b><span class="' + (g.sb > g.sa ? 'w' : '') + '">' + B + '</span>' + (canSee ? '<button class="mini" data-act="cilsee" data-g="' + g.rep + '" aria-label="Ver el partido">' + CM.ic('play', 'sm') + 'Ver</button>' : '') + '</div>';
      }).join('');
    }
    if (L && L.live && L.todo && L.todo.length) h += L.todo.map(function (g) { return '<div class="il-g sch"><span><small class="gh">' + CM.hh(g.h) + '</small> ' + L.teams[g.a].map(function (id) { return E(pNick(s, id)); }).join('+') + '</span><b>vs</b><span>' + L.teams[g.b].map(function (id) { return E(pNick(s, id)); }).join('+') + '</span><small class="sch-c" data-at="' + g.at + '">empieza en ' + untilTxt(g.at) + '</small></div>'; }).join('');
    h += '<div class="seg seg3 sm" style="margin-top:14px">' + [1, 2, 3].map(function (m) { return '<button data-act="cilm" data-m="' + m + '" class="' + (ilMode === m ? 'on' : '') + '">Ranking ' + m + 'v' + m + '</button>'; }).join('') + '</div>';
    var R = (s.il && s.il.rank && s.il.rank[ilMode]) || {}, ids = Object.keys(R).filter(function (id) { return s.players[id]; }).sort(function (a, b) { return R[b].pts - R[a].pts || R[b].w - R[a].w; });
    if (!ids.length) h += '<p class="muted">Aún no hay clasificación esta temporada. Juega un ' + CM.ILEAGUE[ilMode].n.toLowerCase() + '.</p>';
    else h += '<table class="tbl il-t"><tr><th>#</th><th>Jugador</th><th>V</th><th>D</th><th>Títulos</th><th>Pts</th></tr>' + ids.map(function (id, i) { var r = R[id]; return '<tr data-act="player" data-id="' + id + '"><td>' + (i + 1) + '</td><td><span class="il-pn">' + X().av(s.players[id], 22) + E(s.players[id].nick) + '</span></td><td>' + r.w + '</td><td>' + r.l + '</td><td>' + (r.t1 || 0) + '</td><td><b>' + r.pts + '</b></td></tr>'; }).join('') + '</table>';
    return h + '</section>';
  };
  // tras programar: si ya es la hora se juega y se abre; si no, queda en espera con aviso
  function scheduled(at, what) {
    X().save();
    if (at <= Date.now()) { live(true); return; }
    X().render(); CM.toast(what + ' a las ' + CM.hh(new Date(at).getHours() + new Date(at).getMinutes() / 60) + ': dentro de ' + untilTxt(at) + ' se abrirá en directo.', 4000);
  }
  UIX.cil = function (el) {
    var s = S(), m = +el.dataset.m, res = CM.schedIL(s, m, ilMap, ilHour != null ? ilHour : suggest(s));
    if (res.err) { CM.toast(res.err); return; }
    ilMode = m; ilAll = true; ilHour = null; scheduled(res.at, 'Liga interna ' + CM.ILEAGUE[m].n);
  };
  // ver un partido de la última liga interna (repetición exacta, en el mapa del modo)
  UIX.cilsee = function (el) {
    var rep = CM._ilReps[+el.dataset.g], M = rep && CM.replayFull(rep);
    if (!M) { CM.toast('Este partido ya no se puede ver (solo los de la última liga interna, hasta recargar).'); return; }
    var layer = document.createElement('div'); layer.id = 'replay'; layer.innerHTML = '<div class="ov-host"></div>'; document.body.appendChild(layer);
    var v = new CM.Viewer(layer.firstChild, M, { onEnd: function () { v.destroy(); layer.remove(); } });
  };
  UIX.cilmap = function (el) { if (CM.IL_AIM_MAPS.indexOf(el.dataset.k) >= 0) ilMap = el.dataset.k; X().render(); };
  UIX.cilm = function (el) { ilMode = +el.dataset.m; X().render(); };
  UIX.cilall = function () { ilAll = !ilAll; X().render(); };

  // ------------------------------------------------------------------ crear partidos: jornada programada de la liga o amistoso
  // cKind 'league' = programas los enfrentamientos de la liga interna de hoy (cuenta); 'free' = amistoso ilimitado
  var cA = [], cB = [], cMap = 'aim', cKind = 'league', cMode = 1, cPlan = [], cPlans = { 1: [], 2: [], 3: [] }; // borradores por modo: cambiar de modo no los borra
  function nicks(s, ids, sep) { return ids.map(function (id) { return E(pNick(s, id)); }).join(sep || ', '); }
  function ilcModal() {
    var s = S(), league = cKind === 'league', pool = league ? CM.ilPool(s) : CM.customPool(s), ids = pool.map(function (p) { return p.id; });
    cA = cA.filter(function (id) { return ids.indexOf(id) >= 0; }); cB = cB.filter(function (id) { return ids.indexOf(id) >= 0; });
    var n = league ? cMode : Math.max(cA.length, cB.length, 1), maps = league ? CM.ilMaps(cMode) : CM.customMaps(n);
    if (maps.indexOf(cMap) < 0) cMap = maps[0];
    var h = '<div class="ch"><b>' + CM.ic('games') + 'Crear partidos</b><small>' + (league ? 'Programa tú los enfrentamientos de la liga interna de hoy: cuentan para el ranking y dan experiencia y skill.' : 'Amistoso entre tus jugadores: hasta ' + CM.CUSTOM.max + ' al día, aparte de la liga (te quedan ' + Math.max(0, CM.customLeft(s)) + '). Cuesta ' + CM.fmt1(CM.CUSTOM.en) + ' de energía y da ' + CM.fmt1(CM.CUSTOM.xp) + ' de experiencia; no da skill, dinero ni puntos.') + '</small></div>';
    h += '<div class="seg seg2 sm ilc-kind"><button data-act="ilc-kind" data-k="league" class="' + (league ? 'on' : '') + '">Jornada de liga</button><button data-act="ilc-kind" data-k="free" class="' + (!league ? 'on' : '') + '">Amistoso</button></div>';
    var RUN = s.il && s.il.run;
    if (league && RUN && cMode !== RUN.mode) { cPlans[cMode] = cPlan; cMode = RUN.mode; cPlan = cPlans[cMode] || []; }
    var why = league && !RUN && CM.ileagueAvailable(s);
    if (why) h += '<p class="hint warn">' + E(why) + ' Puedes jugar un amistoso o volver mañana.</p>';
    if (league && RUN) h += '<p class="hint">La jornada de hoy (' + CM.ILEAGUE[RUN.mode].n + ') ya está programada: abajo la tienes entera. Puedes añadir más partidos o quitar los que aún no se han jugado.</p>';
    if (league) h += '<div class="seg sm">' + [1, 2, 3].map(function (m) { return '<button data-act="ilc-mode" data-m="' + m + '" class="' + (cMode === m ? 'on' : '') + '">' + m + ' contra ' + m + '</button>'; }).join('') + '</div>';
    function head(t, arr, cls) { return '<div class="ilc-team ' + cls + '"><b>' + (league ? 'Lado ' : 'Equipo ') + t + ' · ' + arr.length + (league ? '/' + cMode : '') + '</b><span>' + (arr.length ? nicks(s, arr) : '<i>vacío</i>') + '</span></div>'; }
    h += (league ? '<small class="muted">Partido ' + (cPlan.length + 1) + ': elige quién juega contra quién</small>' : '') + '<div class="ilc-heads">' + head('A', cA, 'a') + head('B', cB, 'b') + '</div>';
    h += '<div class="ilc-list">' + pool.map(function (p) {
      var t = cA.indexOf(p.id) >= 0 ? 'A' : cB.indexOf(p.id) >= 0 ? 'B' : '', np = cPlan.filter(function (g) { return g.a.concat(g.b).indexOf(p.id) >= 0; }).length;
      return '<div class="ilc-p">' + X().av(p, 28) + '<span class="ilc-n">' + E(p.nick) + '<small>' + (p.academy ? 'Academia · ' : '') + 'nivel ' + Math.round(CM.avgSkill(p)) + ' · energía ' + Math.round(CM.enOf(p)) + (np ? ' · ' + np + ' partido' + (np > 1 ? 's' : '') : '') + '</small></span><span class="seg ilc-seg">' +
        ['A', '', 'B'].map(function (k) { return '<button class="' + (t === k ? 'on' : '') + (k ? ' t' + k.toLowerCase() : '') + '" data-act="ilc-set" data-id="' + E(p.id) + '" data-t="' + k + '" aria-label="' + (k ? 'Lado ' + k : 'Fuera') + '">' + (k || '–') + '</button>'; }).join('') + '</span></div>';
    }).join('') + '</div>';
    var out = CM.teamPlayers(s, s.userId).filter(function (p) { return !(league && p.academy); }).length - pool.length;
    if (out) h += '<p class="tiny muted">' + out + ' jugador' + (out > 1 ? 'es no aparecen' : ' no aparece') + ': con sobrecarga o con menos de ' + (league ? 15 : CM.CUSTOM.minEn) + ' de energía.' + (league ? ' La academia solo juega amistosos.' : '') + '</p>';
    var used = league ? cPlan.map(function (g) { return g.h; }) : null, CH = hourSel(s, 'ilch', cHour, used); cHour = CH.cur; // (se vacía al añadir o jugar)
    h += CH.html;
    h += '<small class="muted">Mapa</small><div class="seg sm ilc-maps">' + maps.map(function (k) { return '<button data-act="ilc-map" data-k="' + k + '" class="' + (cMap === k ? 'on' : '') + '">' + E(CM.MAPS[k].name.replace(/ \(.*\)/, '')) + '</button>'; }).join('') + '</div>';
    if (league) {
      var perr = CM.ilPairCheck(s, cMode, cA, cB), full = cPlan.length >= CM.IL_PLAN_MAX;
      if (RUN) full = RUN.todo.length + RUN.games.length >= CM.IL_PLAN_MAX;
      h += '<button class="ilc-add" data-act="ilc-add"' + (perr || full ? ' disabled' : '') + '>' + CM.ic('plus', 'sm') + (RUN ? 'Añadir este partido a la jornada de hoy' : 'Añadir este partido a la jornada') + '</button>';
      if ((cA.length || cB.length) && perr) h += '<p class="tiny muted">' + E(perr) + '</p>';
      if (RUN) {
        h += '<div class="ch il-h"><b>Jornada de hoy · ' + (RUN.todo.length + RUN.games.length) + '/' + CM.IL_PLAN_MAX + '</b></div>';
        h += RUN.games.map(function (g) { return '<div class="il-g"><span class="' + (g.sa > g.sb ? 'w' : '') + '"><small class="gh">' + CM.hh(g.h) + '</small> ' + nicks(s, RUN.teams[g.a], '+') + '</span><b>' + g.sa + ' – ' + g.sb + '</b><span class="' + (g.sb > g.sa ? 'w' : '') + '">' + nicks(s, RUN.teams[g.b], '+') + '</span></div>'; }).join('');
        h += RUN.todo.map(function (g, i) { return '<div class="il-g see sch"><span><small class="gh">' + CM.hh(g.h) + '</small> ' + nicks(s, RUN.teams[g.a], '+') + '</span><b>vs</b><span>' + nicks(s, RUN.teams[g.b], '+') + '</span><button class="mini" data-act="ilc-pdel" data-i="' + i + '" aria-label="Quitar el partido">' + CM.ic('close', 'sm') + '</button></div>'; }).join('');
        h += '<div class="row2"><button data-act="ilc-auto">Equilibrar por nivel</button><button class="primary" data-act="close">Hecho</button></div>';
        h += '<p class="tiny muted">Cada partido se juega a su hora y se abre en directo.</p>';
      } else {
      h += '<div class="ch il-h"><b>Jornada programada · ' + cPlan.length + '/' + CM.IL_PLAN_MAX + '</b></div>';
      h += cPlan.length ? cPlan.map(function (g, i) { return '<div class="il-g see"><span><small class="gh">' + CM.hh(g.h) + '</small> ' + nicks(s, g.a, '+') + '</span><b>vs</b><span>' + nicks(s, g.b, '+') + '</span><button class="mini" data-act="ilc-del" data-i="' + i + '" aria-label="Quitar el partido">' + CM.ic('close', 'sm') + '</button></div>'; }).join('') : '<p class="tiny muted">Aún no hay partidos. Pon a los jugadores en A y B y pulsa «Añadir».</p>';
      var gerr = why || (!cPlan.length ? 'Añade al menos un partido.' : null);
      h += '<div class="row2"><button data-act="ilc-auto">Equilibrar por nivel</button><button class="primary" data-act="ilc-go"' + (gerr ? ' disabled' : '') + '>' + CM.ic('play', 'sm') + 'Jugar a su hora (' + cPlan.length + ')</button></div>';
      }
    } else {
      h += '<p class="tiny muted">Arena y Plaza: solo puntería, sin bomba. Patio: con bomba, desde 2 contra 2. Medina, Borgo y Depósito: solo 5 contra 5.</p>';
      var pend = (s.sched || []).filter(function (x) { return x.k === 'ilc'; }).sort(function (x, y) { return x.at - y.at; }), done = ilcToday(s);
      if (pend.length || done.length) {
        h += '<div class="ch il-h"><b>Amistosos de hoy · ' + (pend.length + done.length) + '/' + CM.CUSTOM.max + '</b></div>';
        h += done.map(function (C) { return '<div class="il-g"><span class="' + (C.sa > C.sb ? 'w' : '') + '">' + (C.h != null ? '<small class="gh">' + CM.hh(C.h) + '</small> ' : '') + nicks(s, C.a, '+') + '</span><b>' + C.sa + ' – ' + C.sb + '</b><span class="' + (C.sb > C.sa ? 'w' : '') + '">' + nicks(s, C.b, '+') + '</span></div>'; }).join('');
        h += pend.map(function (x) { return '<div class="il-g see sch"><span><small class="gh">' + CM.hh(x.h) + '</small> ' + nicks(s, x.a, '+') + '</span><b>vs</b><span>' + nicks(s, x.b, '+') + '</span><button class="mini" data-act="ilc-sx" data-id="' + E(x.id) + '" aria-label="Cancelar">' + CM.ic('close', 'sm') + '</button></div>'; }).join('');
      }
      var err = CM.customCheck(s, cA, cB, cMap);
      if (err) h += '<p class="hint warn">' + E(err) + '</p>';
      h += '<div class="row2"><button data-act="ilc-auto">Repartir por nivel</button><button class="primary" data-act="ilc-go"' + (err ? ' disabled' : '') + '>' + CM.ic('play', 'sm') + (cHour != null && CM.tmin(cHour) > CM.tmin(new Date().getHours() + new Date().getMinutes() / 60) ? 'Programar a las ' + CM.hh(cHour) : 'Jugar y ver') + '</button></div>';
    }
    // si ya está abierto, se actualiza en el sitio (sin repetir la animación ni volver arriba)
    var sh = document.querySelector('#modal.on .sheet.ilcm');
    if (sh) { var top = sh.scrollTop; sh.innerHTML = '<button class="x" aria-label="Cerrar" data-act="close">' + CM.ic('close') + '</button>' + h; sh.scrollTop = top; }
    else X().modal(h, 'ilcm');
  }
  CU.ilcModal = ilcModal;
  UIX['ilc-open'] = function () { ilcModal(); };
  UIX['ilc-kind'] = function (el) { cKind = el.dataset.k === 'free' ? 'free' : 'league'; cA = []; cB = []; ilcModal(); };
  UIX['ilc-mode'] = function (el) {
    var m = +el.dataset.m, R = S().il && S().il.run;
    if (R && m !== R.mode) { CM.toast('La jornada de hoy es de ' + CM.ILEAGUE[R.mode].n + ': solo puedes añadir partidos de ese modo.'); return; }
    if (m !== cMode && CM.ILEAGUE[m]) { cPlans[cMode] = cPlan; cMode = m; cPlan = cPlans[m] || []; cA = []; cB = []; }
    ilcModal();
  };
  UIX['ilc-set'] = function (el) {
    var id = el.dataset.id, t = el.dataset.t;
    cA = cA.filter(function (x) { return x !== id; }); cB = cB.filter(function (x) { return x !== id; });
    if (t === 'A') cA.push(id); else if (t === 'B') cB.push(id);
    ilcModal();
  };
  UIX['ilc-map'] = function (el) { cMap = el.dataset.k; ilcModal(); };
  UIX['ilc-add'] = function () {
    var e = CM.ilPairCheck(S(), cMode, cA, cB); if (e) { CM.toast(e); return; }
    if (S().il && S().il.run) {
      var r = CM.ilPlanAdd(S(), [{ a: cA.slice(), b: cB.slice(), h: cHour }]); if (r.err) { CM.toast(r.err); return; }
      cA = []; cB = []; cHour = null; X().save(); ilcModal(); CM.toast('Partido añadido a la jornada de hoy.'); return;
    }
    if (cPlan.length >= CM.IL_PLAN_MAX) return;
    if (cHour == null) { CM.toast('No quedan horas libres hoy.'); return; }
    if (cPlan.some(function (g) { return Math.abs(g.h - cHour) < CM.AGENDA.dur; })) { CM.toast('A esa hora ya hay otro partido de la jornada (cada partido dura una hora).'); return; }
    var hc = CM.slotClash(S(), cHour); if (hc) { CM.toast(hc); return; }
    cPlan.push({ a: cA.slice(), b: cB.slice(), h: cHour }); cPlan.sort(function (x, y) { return x.h - y.h; }); cA = []; cB = []; cHour = null; ilcModal();
  };
  UIX['ilc-del'] = function (el) { cPlan.splice(+el.dataset.i, 1); ilcModal(); };
  UIX['ilc-pdel'] = function (el) { if (CM.ilPlanDel(S(), +el.dataset.i)) { X().save(); ilStore(); ilcModal(); } };
  UIX['ilc-sx'] = function (el) { if (CM.schedCancel(S(), el.dataset.id)) { X().save(); ilcModal(); } };
  // reparto equilibrado en serpiente por nivel con los marcados (o con el primer equipo si no hay nadie marcado)
  UIX['ilc-auto'] = function () {
    var s = S(), league = cKind === 'league', pool = league ? CM.ilPool(s) : CM.customPool(s), sel = cA.concat(cB);
    var ps = (sel.length >= 2 ? pool.filter(function (p) { return sel.indexOf(p.id) >= 0; }) : pool.filter(function (p) { return !p.academy; })).sort(function (x, y) { return CM.avgSkill(y) - CM.avgSkill(x); });
    ps = ps.slice(0, Math.min(league ? cMode * 2 : 10, ps.length - ps.length % 2));
    cA = []; cB = [];
    ps.forEach(function (p, i) { var k = i % 4; (k === 0 || k === 3 ? cA : cB).push(p.id); });
    ilcModal();
  };
  function openViewer(rep, onDone) {
    var M = rep && CM.replayFull(rep);
    if (!M) { CM.toast('Este partido ya no se puede ver (solo los últimos, hasta recargar).'); return; }
    var layer = document.createElement('div'); layer.id = 'replay'; layer.innerHTML = '<div class="ov-host"></div>'; document.body.appendChild(layer);
    var v = new CM.Viewer(layer.firstChild, M, { onEnd: function () { v.destroy(); layer.remove(); onDone && onDone(); } });
  }
  function ilcWatch() { openViewer(CM._ilcRep); }
  // ver la jornada entera: un partido detrás de otro, con una pausa entre ellos para seguir o parar
  function watchDay(i) {
    var s = S(), L = s.il && s.il.last, g = L && L.games[i]; if (!g) return;
    openViewer(CM._ilReps[g.rep], function () {
      var nx = L.games[i + 1];
      var h = '<div class="ch"><b>Partido ' + (i + 1) + ' de ' + L.games.length + '</b><small>' + nicks(s, L.teams[g.a], ' + ') + ' <b>' + g.sa + ' – ' + g.sb + '</b> ' + nicks(s, L.teams[g.b], ' + ') + '</small></div>';
      if (nx) h += '<p class="hint">Siguiente: ' + nicks(s, L.teams[nx.a], ' + ') + ' contra ' + nicks(s, L.teams[nx.b], ' + ') + '</p><div class="row2"><button data-act="close">Terminar</button><button class="primary" data-act="il-next" data-i="' + (i + 1) + '">' + CM.ic('play', 'sm') + 'Ver el siguiente</button></div>';
      else if (L.live && L.todo && L.todo.length) h += '<p class="hint">El siguiente partido empieza a las ' + CM.hh(L.todo[0].h) + ' (dentro de ' + untilTxt(L.todo[0].at) + '): se abrirá solo en directo.</p><div class="row2"><button class="primary" data-act="close">Hecho</button></div>';
      else h += '<p class="hint">Era el último partido de la jornada. La clasificación está en la tarjeta de Liga interna.</p><div class="row2"><button class="primary" data-act="close">Hecho</button></div>';
      X().modal(h);
    });
  }
  CU.watchDay = watchDay;
  UIX['il-next'] = function (el) { X().closeModal(); watchDay(+el.dataset.i); };
  UIX['il-watch'] = function () { watchDay(0); };
  UIX['ilc-go'] = function () {
    var s = S(), res;
    if (cKind === 'league') {
      res = CM.ilPlanStart(s, cMode, cMap, cPlan);
      if (res.err) { CM.toast(res.err); return; }
      cPlan = []; cPlans[cMode] = []; cA = []; cB = []; ilMode = res.mode; ilAll = true; cHour = null;
      X().closeModal(); scheduled(res.todo[0].at, 'Jornada de liga interna: primer partido'); return;
    }
    res = CM.schedCustom(s, cA, cB, cMap, cHour);
    if (res.err) { CM.toast(res.err); return; }
    cHour = null; X().closeModal(); scheduled(res.at, 'Amistoso');
  };
  UIX['ilc-see'] = function (el) { var r = el && el.dataset && el.dataset.r != null ? CM._ilcReps[+el.dataset.r] : null; openViewer(r || CM._ilcRep); };

  // ------------------------------------------------------------------ scrim: rival elegible
  var scrimPick = null, scrimOpen = false, scrimPickDay = 0;
  function teamAvg(s, tid) { var pl = CM.lineupPlayers(s, tid), t = 0; pl.forEach(function (p) { t += CM.avgSkill(p); }); return Math.round(t / Math.max(1, pl.length)); }
  CU.scrimTarget = function (s) {
    var ids = s.league.teams.filter(function (id) { return id !== s.userId; }), today = s.season * 100 + s.day;
    if (scrimPickDay !== today) { scrimPick = null; scrimPickDay = today; } // cada día, por defecto, uno de los anotados
    if (ids.indexOf(scrimPick) < 0) { var order = CM.sortedTable(s), me = order.indexOf(s.userId), best = null, on = CM.pcwBoard(s).map(function (x) { return x.t; }); if (on.length) ids = on; ids.forEach(function (id) { var d = Math.abs(order.indexOf(id) - me); if (best == null || d < best[0]) best = [d, id]; }); scrimPick = best ? best[1] : ids[0]; }
    return scrimPick;
  };
  Object.defineProperty(CU, 'scrimPick', { get: function () { return S() ? CU.scrimTarget(S()) : null; } });
  function oppRow(s, id, order, sel, btn, board) {
    var t = s.teams[id], pos = order.indexOf(id) + 1, slot = (board || []).filter(function (x) { return x.t === id; })[0];
    return '<' + (btn ? 'button data-act="cscrim" data-id="' + id + '" class="rowbtn' + (sel ? ' on' : '') + '"' : 'div class="rowbtn static"') + '>' + CM.UI.crest(t, '') + '<span class="ra-i"><b>' + E(t.name) + '</b><small class="muted">' + pos + 'º · nivel medio ' + teamAvg(s, id) + (slot ? ' · <span class="pos">busca PCW ' + slot.h + '</span>' : '') + '</small></span>' + '<span class="mini ra-v" data-act="team" data-id="' + id + '" role="button" tabindex="0" aria-label="Ver plantilla de ' + E(t.name) + '">' + CM.ic('team', 'sm') + 'Plantilla</span>' + (btn ? '<span class="ra-b">' + (sel ? CM.ic('check') : '') + '</span>' : '<button class="mini" data-act="cscrimopen">' + (scrimOpen ? 'Cerrar' : 'Cambiar') + '</button>') + '</' + (btn ? 'button' : 'div') + '>';
  }
  CU.scrimPicker = function (s) {
    var sel = CU.scrimTarget(s), order = CM.sortedTable(s), board = CM.pcwBoard(s), on = function (id) { return board.some(function (x) { return x.t === id; }) ? 0 : 1; };
    var h = '<div class="scrim-pick"><small class="lbl">Rival del PCW · ' + board.length + (board.length === 1 ? ' equipo anotado' : ' equipos anotados') + ' hoy (aceptan al momento)</small>' + oppRow(s, sel, order, true, false, board);
    var ph = CM.pcwHour(s, sel), pc = CM.slotClash(s, ph);
    h += '<small class="' + (pc ? 'warn' : 'muted') + ' pcw-h">' + (pc ? 'El PCW sería a las ' + CM.hh(ph) + ' y a esa hora ya tienes ' + E(CM.slotAt(s, ph).n) + ': elige otro rival.' : 'Se juega a las ' + CM.hh(ph) + '.') + '</small>';
    if (scrimOpen) h += '<div class="opp-list">' + s.league.teams.filter(function (id) { return id !== s.userId; }).sort(function (a, b) { return on(a) - on(b) || order.indexOf(a) - order.indexOf(b); }).map(function (id) { return oppRow(s, id, order, id === sel, true, board); }).join('') + '</div>';
    return h + '</div>';
  };
  UIX.cscrim = function (el, id) { scrimPick = id; scrimOpen = false; X().render(); };
  UIX.cscrimopen = function () { scrimOpen = !scrimOpen; X().render(); };

  // ------------------------------------------------------------------ aviso de cansancio en inicio
  CU.lineupWarn = function (s) {
    var tired = CM.lineupPlayers(s, s.userId).filter(function (p) { return CM.enOf(p) < 30 || p.inj > 0; });
    if (!tired.length) return '';
    return '<section class="card warnc">' + tired.slice(0, 3).map(function (p) {
      if (p.inj > 0) return '<div class="wrow" data-act="player" data-id="' + p.id + '">' + CM.ic('bolt', 'sm') + '<span><b>' + E(p.nick) + '</b> tiene una sobrecarga (' + p.inj + ' d): si juega, rinde un 10% menos. Mejor saca a otro en la alineación.</span></div>';
      return '<div class="wrow" data-act="player" data-id="' + p.id + '">' + CM.ic('bolt', 'sm') + '<span><b>' + E(p.nick) + '</b> está ' + (CM.enOf(p) < 15 ? 'al límite' : 'agotado') + ' (' + Math.round(CM.enOf(p)) + '): descánsalo antes del partido.</span></div>';
    }).join('') + (tired.length > 3 ? '<small class="muted">Y ' + (tired.length - 3) + ' más.</small>' : '') + '</section>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
