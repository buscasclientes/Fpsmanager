/* Club: salas de entrenamiento por estadística, energía y forma, personal con rostro (contratar/despedir),
   estrellas de valoración, ligas internas 1vs1 / 2vs2 / 3vs3 y scrims contra cualquier equipo de la liga. */
(function (G) {
  var CM = G.CM;
  var K = function () { return CM.SKILL_KEYS; };

  // ------------------------------------------------------------------ salas
  // lvl 0 = sin construir. cap = plazas, mult = multiplicador de entrenamiento de la sala.
  var CAP = [0, 3, 4, 5, 6], MULT = [0, 1, 1.18, 1.36, 1.55];
  CM.TROOMS = {
    aimlab: { n: 'Sala de puntería', ic: 'scope', sk: ['aim', 'hand'], d: 'Aim trainers, rutinas de spray y deathmatch. Sube Puntería y Control.', cost: [0, 0, 9000, 22000, 48000], upkeep: [0, 120, 300, 650, 1200], start: 1 },
    reflex: { n: 'Sala de reflejos', ic: 'bolt', sk: ['quick', 'mov'], d: 'Ejercicios de reacción, peeks y strafes. Sube Rapidez y Movimiento.', cost: [0, 7000, 12000, 26000, 52000], upkeep: [0, 150, 330, 700, 1250], start: 0 },
    tactic: { n: 'Sala táctica', ic: 'bulb', sk: ['gs', 'awa'], d: 'Pizarra, demos y análisis de rivales. Sube Lectura y Percepción.', cost: [0, 0, 10000, 24000, 50000], upkeep: [0, 120, 320, 680, 1200], start: 1 },
    mental: { n: 'Sala de mentalidad', ic: 'flame', sk: ['det'], d: 'Clutches 1vsX, presión simulada y respiración. Sube Determinación.', cost: [0, 6000, 11000, 24000, 46000], upkeep: [0, 130, 300, 620, 1100], start: 0 },
    teamroom: { n: 'Sala de equipo', ic: 'team', sk: ['tp'], d: 'Ejecuciones en grupo, comunicación y retakes. Sube Equipo.', cost: [0, 6000, 11000, 24000, 46000], upkeep: [0, 130, 300, 620, 1100], start: 0 },
    gym: { n: 'Gimnasio', ic: 'run', sk: [], support: 1, d: 'Mejor forma física: entrenar gasta menos energía (−8% por nivel).', cost: [0, 5000, 10000, 20000, 40000], upkeep: [0, 100, 250, 500, 900], start: 0 },
    lounge: { n: 'Zona de descanso', ic: 'rest', sk: [], support: 1, d: 'Sofás, cocina y siestas: todos recuperan más energía cada día (+4 por nivel).', cost: [0, 4000, 9000, 18000, 36000], upkeep: [0, 80, 200, 420, 800], start: 0 }
  };
  CM.TROOM_KEYS = Object.keys(CM.TROOMS);
  CM.roomCap = function (S, k) { return CAP[CM.roomLvl(S, k)] || 0; };
  CM.roomMult = function (S, k) { return MULT[CM.roomLvl(S, k)] || 0; };
  CM.roomLvl = function (S, k) { return (S.club && S.club.rooms[k]) || 0; };
  CM.ROOM_MAX = 4;
  // sala que entrena cada skill
  CM.roomOfSkill = function (sk) { for (var k in CM.TROOMS) if (CM.TROOMS[k].sk.indexOf(sk) >= 0) return k; return null; };

  CM.INTENSITY = {
    light: { n: 'Suave', en: 5, mult: 0.6, d: 'Progreso bajo, apenas cansa.' },
    normal: { n: 'Normal', en: 10, mult: 1, d: 'Equilibrado.' },
    hard: { n: 'Intensa', en: 17, mult: 1.45, d: 'Mucho progreso pero agota; riesgo de sobrecarga si la energía está baja.' }
  };

  // ------------------------------------------------------------------ estrellas (valoración general)
  // media 28 → ½ estrella, media 90+ → 5 estrellas
  function starsOf(avg) { return CM.clamp(Math.round((0.5 + (avg - 28) / 62 * 4.5) * 2) / 2, 0.5, 5); }
  CM.stars = function (p) { return starsOf(CM.avgSkill(p)); };
  CM.potStars = function (p) { var s = 0; K().forEach(function (k) { s += Math.max(p.sk[k], p.lim[k]); }); return starsOf(s / 8); };
  CM.starsHtml = function (n, pot) {
    var h = '<span class="stars" aria-label="' + n + ' estrellas">';
    for (var i = 1; i <= 5; i++) {
      var cls = n >= i ? 'f' : n >= i - 0.5 ? 'h' : pot && pot >= i - 0.5 ? 'p' : 'e';
      h += '<i class="' + cls + '"></i>';
    }
    return h + '</span>';
  };

  // ------------------------------------------------------------------ energía y forma
  CM.enOf = function (p) { return p.en == null ? 100 : p.en; };
  CM.fmOf = function (p) { return p.fm == null ? 50 : p.fm; };
  CM.formLabel = function (fm) { return fm >= 75 ? 'En racha' : fm >= 60 ? 'Bien' : fm >= 40 ? 'Normal' : fm >= 25 ? 'Bajo' : 'Hundido'; };
  CM.enLabel = function (en) { return en >= 75 ? 'Fresco' : en >= 50 ? 'Bien' : en >= 30 ? 'Cansado' : en >= 15 ? 'Agotado' : 'Al límite'; };
  // multiplicador sobre las skills en partido (lo usa CM.effSkills): energía baja resta hasta −12%, la forma ±6%, sobrecarga −10%
  CM.condMult = function (p) {
    var m = 0;
    if (p.en != null && p.en < 50) m -= (50 - p.en) / 50 * 0.12;
    if (p.fm != null) m += (p.fm - 50) / 50 * 0.06;
    if (p.inj > 0) m -= 0.1; // con sobrecarga juega tocado
    return m;
  };
  // recuperación diaria de energía: base + k × (100 − energía); descansar suma 'rest'
  CM.ENREC = { base: 7, k: 0.15, rest: 22 };
  // entrenar en Intensa con menos de esta energía (después de la sesión) puede causar sobrecarga
  CM.OVERLOAD_EN = 30;
  // eficacia del entrenamiento según la energía
  function enFactor(en) { return en >= 50 ? 1 : 0.35 + 0.65 * en / 50; }

  // ------------------------------------------------------------------ personal
  var FIRST = ['Álvaro', 'Lucía', 'Marcos', 'Sara', 'Iván', 'Elena', 'Pablo', 'Nerea', 'Hugo', 'Irene', 'Adrián', 'Paula', 'Jonas', 'Mia', 'Lukas', 'Emma', 'Mateo', 'Valeria', 'Kevin', 'Noa', 'Viktor', 'Anya', 'Rafael', 'Clara', 'Tomás', 'Ainhoa', 'Leo', 'Julia', 'Nico', 'Olga'];
  var LAST = ['García', 'Martín', 'Ruiz', 'Navarro', 'Ortega', 'Castro', 'Romero', 'Vidal', 'Molina', 'Herrera', 'Ibáñez', 'Suárez', 'Lindqvist', 'Novak', 'Kowalski', 'Petrov', 'Dubois', 'Rossi', 'Silva', 'Becker', 'Andersen', 'Moreau', 'Costa', 'Varga'];
  CM.STAFF_SPECS = {
    coach: CM.TROOM_KEYS.filter(function (k) { return CM.TROOMS[k].sk.length; }).map(function (k) { return { k: k, n: 'Especialista en ' + CM.TROOMS[k].n.replace(/^Sala (de )?/, '').toLowerCase(), d: '+20% de progreso en la ' + CM.TROOMS[k].n.toLowerCase() + '.' }; }),
    analyst: [{ k: 'demo', n: 'Analista de demos', d: 'Las revisiones tras los partidos dan un 25% más.' }, { k: 'session', n: 'Analista de sesiones', d: 'Las sesiones de análisis de 7 días rinden un 25% más.' }],
    pr: [{ k: 'brand', n: 'Gestor de marca', d: '+10% en las cuotas de patrocinio que te ofrecen.' }, { k: 'social', n: 'Community manager', d: '+15% de ingresos por streaming.' }],
    scout: [{ k: 'young', n: 'Ojeador de cantera', d: 'Prospectos más jóvenes y con más potencial.' }, { k: 'market', n: 'Ojeador de mercado', d: 'Ve el límite de los fichajes antes.' }],
    physio: [{ k: 'recovery', n: 'Recuperación', d: '+3 de energía diaria extra.' }, { k: 'prevent', n: 'Prevención', d: 'Mitad de riesgo de sobrecarga.' }],
    psych: [{ k: 'stable', n: 'Estabilidad', d: 'Las derrotas bajan menos la forma.' }, { k: 'confidence', n: 'Confianza', d: 'Las victorias suben la forma un 50% más.' }]
  };
  CM.STAFF.physio = CM.STAFF.physio || { n: 'Fisioterapeuta', d: 'Más energía recuperada cada día y menos sobrecargas.', wage: [0, 300, 600, 1000, 1500, 2200] };
  CM.STAFF.psych = CM.STAFF.psych || { n: 'Psicólogo deportivo', d: 'La forma es más estable: menos bajones tras perder.', wage: [0, 320, 650, 1050, 1550, 2300] };
  CM.STAFF_ROLES = ['coach', 'analyst', 'physio', 'psych', 'pr', 'scout'];

  function genStaffPerson(k, lvl) {
    var specs = CM.STAFF_SPECS[k] || [], age = CM.ri(26, 58), sp = specs.length ? CM.pick(specs) : null;
    var o = { id: CM.uid('st'), name: CM.pick(FIRST) + ' ' + CM.pick(LAST), age: age, lvl: lvl, spec: sp ? sp.k : null, country: CM.pickCountry ? CM.pickCountry() : 'ES' };
    o.face = CM.genFace({ age: age }); o.face.hs = 0; o.face.cap = 0;
    // la cuota de fichaje varía ±25% según el candidato
    o.fee = Math.round(CM.STAFF[k].wage[lvl] * 2 * CM.rf(0.8, 1.25) / 50) * 50;
    return o;
  }
  CM.genStaffPerson = genStaffPerson;
  CM.staffSpec = function (S, k) { var p = S.staffP && S.staffP[k]; return p && S.staff[k] ? p.spec : null; };
  function refreshCandidates(S) {
    S.staffCand = {};
    CM.STAFF_ROLES.forEach(function (k) {
      var cur = S.staff[k] || 0, lvls = {}, out = [], mx = CM.staffMaxLvl ? CM.staffMaxLvl(S) : 5; // el personal bueno solo va a clubes con prestigio
      [Math.max(1, cur), Math.min(5, cur + 1), Math.min(5, cur + CM.ri(1, 2)), CM.ri(1, 3)].map(function (l) { return Math.min(l, Math.max(1, mx)); }).forEach(function (l) { if (l !== cur && !lvls[l] && out.length < 3) { lvls[l] = 1; out.push(genStaffPerson(k, l)); } });
      if (!out.length) out.push(genStaffPerson(k, Math.max(1, cur - 1)));
      S.staffCand[k] = out;
    });
  }
  CM.refreshStaffCandidates = refreshCandidates;
  // despedir cuesta 2 semanas de sueldo; fichar cuesta su cuota (≈2 semanas). Así cambiar de nivel no sale gratis.
  CM.severance = function (S, k) { return (CM.STAFF[k].wage[S.staff[k] || 0] || 0) * 2; };
  CM.hireStaff = function (S, k, cid) {
    var c = (S.staffCand[k] || []).filter(function (x) { return x.id === cid; })[0]; if (!c) return 'Ese candidato ya no está disponible.';
    var sev = S.staff[k] ? CM.severance(S, k) : 0, tot = c.fee + sev;
    if (S.money < 0) return 'Estás en números rojos: no puedes contratar personal.';
    if (CM.freeMoney(S) < tot) return 'Necesitas ' + CM.money(tot) + (sev ? ' (incluye ' + CM.money(sev) + ' de despido del actual)' : '') + '.';
    if (sev) CM.expense(S, 'Despidos', sev);
    CM.expense(S, 'Fichajes de staff', c.fee);
    var prev = S.staffP[k];
    S.staffP[k] = { id: c.id, name: c.name, age: c.age, lvl: c.lvl, spec: c.spec, face: c.face, country: c.country, since: S.season * 100 + S.day };
    S.staff[k] = c.lvl; if (k === 'pr' && CM.onPrChanged) CM.onPrChanged(S);
    S.staffCand[k] = S.staffCand[k].filter(function (x) { return x !== c; });
    CM.msg(S, 'Nuevo ' + CM.STAFF[k].n.toLowerCase(), c.name + ' (nivel ' + c.lvl + ') se une al club' + (prev ? ' en lugar de ' + prev.name : '') + '.');
    return null;
  };
  CM.fireStaff = function (S, k) {
    if (!S.staff[k]) return 'No hay nadie en ese puesto.';
    var sev = CM.severance(S, k); if (S.money < sev) return 'El despido cuesta ' + CM.money(sev) + '.';
    CM.expense(S, 'Despidos', sev);
    var p = S.staffP[k]; S.staffP[k] = null;
    S.staff[k] = 0; if (k === 'pr' && CM.onPrChanged) CM.onPrChanged(S);
    CM.msg(S, 'Despido', (p ? p.name : 'El ' + CM.STAFF[k].n.toLowerCase()) + ' deja el club (' + CM.money(sev) + ' de indemnización).');
    return null;
  };

  // ------------------------------------------------------------------ salas: construir / mejorar
  CM.upgradeTRoom = function (S, k) {
    var R = CM.TROOMS[k], cur = CM.roomLvl(S, k); if (!R) return 'Sala desconocida.';
    if (cur >= CM.ROOM_MAX) return 'Nivel máximo.';
    var c = R.cost[cur + 1]; if (S.money < 0) return 'Estás en números rojos: no puedes construir ni mejorar salas.'; if (CM.freeMoney(S) < c) return 'Necesitas ' + CM.money(c) + ' libres.';
    CM.expense(S, 'Instalaciones', c); S.club.rooms[k] = cur + 1;
    CM.msg(S, cur ? 'Sala mejorada' : 'Sala construida', R.n + (cur ? ' sube a nivel ' + (cur + 1) : ' ya está lista') + '. Plazas: ' + CAP[cur + 1] + '.');
    return null;
  };
  // asignar un jugador a una sala (y la skill concreta que trabaja allí)
  CM.assignRoom = function (S, pid, k, focus) {
    var p = S.players[pid]; if (!p) return 'Jugador no encontrado.';
    if (!k) { p.room = null; p.act = p.act === 'train' ? 'rest' : p.act; return null; }
    var R = CM.TROOMS[k]; if (!R || !R.sk.length) return 'En esa sala no se entrena.';
    if (!CM.roomLvl(S, k)) return 'Primero construye la ' + R.n.toLowerCase() + '.';
    var inRoom = CM.roomUsers(S, k).filter(function (q) { return q.id !== pid; });
    if (inRoom.length >= CM.roomCap(S, k)) return 'La ' + R.n.toLowerCase() + ' está llena (' + CM.roomCap(S, k) + ' plazas). Mejórala para más plazas.';
    p.room = k; p.act = 'train'; p.focus = R.sk.indexOf(focus) >= 0 ? focus : (R.sk.indexOf(p.focus) >= 0 ? p.focus : R.sk[0]);
    return null;
  };
  CM.roomUsers = function (S, k) {
    var u = S.teams[S.userId]; if (!u) return [];
    return u.players.map(function (id) { return S.players[id]; }).filter(function (p) { return p && !p.academy && p.act === 'train' && p.room === k; });
  };

  // ------------------------------------------------------------------ día de entrenamiento (lo llama advanceDay para cada jugador del primer equipo)
  // devuelve el nº de puntos de skill ganados
  CM.clubTrainDay = function (S, p, report) {
    fixPlayer(p);
    var gym = CM.roomLvl(S, 'gym'), physio = S.staff.physio || 0, gained = 0;
    if (p.inj > 0) {
      p.inj--; if (p.inj) { p.act = 'rest'; return 0; }
      // vuelve de la sobrecarga: a su sala si queda plaza (mientras descansaba otro pudo ocuparla); si no, a otra libre o a descansar
      var back = p.room && CM.roomLvl(S, p.room) && CM.roomUsers(S, p.room).filter(function (q) { return q.id !== p.id; }).length < CM.roomCap(S, p.room) ? p.room : null;
      if (!back) back = CM.TROOM_KEYS.filter(function (q) { return CM.TROOMS[q].sk.length && CM.roomLvl(S, q) && CM.roomUsers(S, q).length < CM.roomCap(S, q); })[0] || null;
      if (back) { var was = p.room; CM.assignRoom(S, p.id, back, p.focus); if (was && was !== back) CM.msg(S, 'Cambio de sala', p.nick + ' vuelve de la sobrecarga, pero su sala está llena: entrena en la ' + CM.TROOMS[back].n.toLowerCase() + '.'); }
      else { p.act = 'rest'; p.room = null; CM.msg(S, 'Sin plaza', p.nick + ' vuelve de la sobrecarga, pero no queda ninguna plaza libre en tus salas: descansa hasta que liberes una.'); }
      return 0;
    }
    if (p.act === 'train') {
      var k = p.room, R = CM.TROOMS[k];
      // el foco elegido manda: si su sala está construida y tiene hueco, el jugador se cambia a ella
      if (p.focus && (!R || R.sk.indexOf(p.focus) < 0)) {
        var want = CM.roomOfSkill(p.focus);
        if (want && CM.roomLvl(S, want) && CM.roomUsers(S, want).filter(function (q) { return q.id !== p.id; }).length < CM.roomCap(S, want)) {
          var fk = p.focus; CM.assignRoom(S, p.id, want, fk); p.focus = fk; k = want; R = CM.TROOMS[k];
        }
      }
      if (!R || !R.sk.length || !CM.roomLvl(S, k)) { p.act = 'rest'; p.room = null; return 0; }
      if (R.sk.indexOf(p.focus) < 0) p.focus = R.sk[0];
      // si la skill está al tope, pasa a la otra de la sala; si la sala ya no le aporta nada, el asistente le busca otra
      if (p.sk[p.focus] >= p.lim[p.focus]) {
        var alt = R.sk.filter(function (s) { return p.sk[s] < p.lim[s]; })[0];
        if (alt) p.focus = alt;
        else {
          var moved = CM.TROOM_KEYS.filter(function (q) { var Q = CM.TROOMS[q]; return q !== k && Q.sk.length && CM.roomLvl(S, q) && CM.roomUsers(S, q).length < CM.roomCap(S, q) && Q.sk.some(function (s) { return p.sk[s] < p.lim[s]; }); })[0];
          if (moved) { var from = R.n; CM.assignRoom(S, p.id, moved, CM.TROOMS[moved].sk.filter(function (s) { return p.sk[s] < p.lim[s]; })[0]); CM.msg(S, 'Cambio de sala', p.nick + ' ya no mejora en la ' + from.toLowerCase() + ' y pasa a la ' + CM.TROOMS[moved].n.toLowerCase() + '.'); k = moved; R = CM.TROOMS[k]; }
          else { p.act = 'rest'; p.room = null; CM.msg(S, 'Sin margen', p.nick + ' ha llegado a su límite en las salas disponibles. Construye otras salas o súbele el límite.'); return 0; }
        }
      }
      var I = CM.INTENSITY[p.int] || CM.INTENSITY.normal;
      var spec = CM.staffSpec(S, 'coach') === k ? 1.2 : 1;
      var pts = CM.trainPoints(S, p, p.focus) * CM.roomMult(S, k) * I.mult * enFactor(p.en) * spec * (1 + (p.fm - 50) / 50 * 0.1);
      gained = CM._addSP(p, p.focus, pts);
      p.en = Math.max(0, p.en - I.en * (1 - 0.08 * gym));
      // sobrecarga: entrenar fuerte sin energía
      if (p.int === 'hard' && p.en < CM.OVERLOAD_EN) {
        var risk = (CM.OVERLOAD_EN - p.en) / CM.OVERLOAD_EN * 0.3 * (CM.staffSpec(S, 'physio') === 'prevent' ? 0.5 : 1) * (1 - physio * 0.08);
        if (CM.rnd() < risk) {
          p.inj = CM.ri(3, 5); p.act = 'rest'; p.fm = Math.max(0, p.fm - 8);
          CM.msg(S, 'Sobrecarga', p.nick + ' se ha sobrecargado por entrenar al límite: ' + p.inj + ' días de descanso obligatorio.');
          if (report) (report.injuries = report.injuries || []).push(p.nick);
        }
      }
    }
    return gained;
  };
  // recuperación diaria de todo el primer equipo (después de entrenar)
  CM.clubRecoverDay = function (S) {
    var u = S.teams[S.userId], lounge = CM.roomLvl(S, 'lounge'), physio = S.staff.physio || 0, psych = S.staff.psych || 0;
    u.players.forEach(function (id) {
      var p = S.players[id]; if (!p || p.academy) return; fixPlayer(p);
      // se recupera más cuanto más cansado está: entrenar «Normal» con liga se estabiliza hacia 65-70 de energía;
      // «Intensa» todos los días baja hacia 20 (sobrecargas), así que hay que alternarla con descanso
      var rec = CM.ENREC.base + (100 - CM.enOf(p)) * CM.ENREC.k + lounge * 4 + physio * 2 + (CM.staffSpec(S, 'physio') === 'recovery' ? 3 : 0);
      if (p.act === 'rest' || p.inj) rec += CM.ENREC.rest;
      else if (p.act === 'stream') rec -= 3;
      p.en = CM.clamp(p.en + rec, 0, 100);
      // la forma vuelve poco a poco a la normalidad (el psicólogo acelera la vuelta cuando está baja)
      var back = p.fm < 50 ? 0.08 + psych * 0.03 : 0.06;
      p.fm = Math.round((p.fm + (50 - p.fm) * back) * 10) / 10;
    });
  };

  // efectos de un partido en energía y forma (solo el club del usuario)
  CM.clubAfterMatch = function (S, M, kind) {
    var ut = M.teams[0].user ? 0 : 1, official = kind === 'league' || kind === 'cup', psych = S.staff.psych || 0, stable = CM.staffSpec(S, 'psych') === 'stable';
    var won = M.winner === ut;
    M.teams[ut].players.forEach(function (pp) {
      var p = S.players[pp.id]; if (!p) return; fixPlayer(p);
      p.en = CM.clamp(p.en - (official ? 10 : 6), 0, 100);
      var r = M.rating(p.id), d = CM.clamp((r - 1) * 22, -9, 9) + (won ? 2 : -2);
      if (d < 0) d *= (1 - psych * 0.1) * (stable ? 0.6 : 1);
      else if (CM.staffSpec(S, 'psych') === 'confidence') d *= 1.5;
      if (!official) d *= 0.5;
      p.fm = CM.clamp(Math.round((p.fm + d) * 10) / 10, 0, 100);
    });
  };

  // ------------------------------------------------------------------ agenda del día: cada partido ocupa su hora
  // Liga oficial a las 22:00, torneos desde su hora (3 rondas = 3 horas), PCW a la hora del rival y lo que reserves
  // tú (liga interna y amistosos, S.agenda). No se pueden jugar dos partidos a la misma hora.
  // Las horas son decimales con precisión de minuto (18,25 = 18:15) y valen todas las del día (00:00–23:59); cada partido dura 1 hora.
  // from/to solo marcan las horas que se proponen solas cuando no eliges ninguna.
  CM.AGENDA = { from: 9, to: 23, league: 22, cupDur: 3, dur: 1 };
  CM.tmin = function (h) { return Math.round(+h * 60); };
  CM.hh = function (h) { var m = ((CM.tmin(h) % 1440) + 1440) % 1440, H = Math.floor(m / 60), M = m % 60; return (H < 10 ? '0' : '') + H + ':' + (M < 10 ? '0' : '') + M; };
  CM.parseHH = function (v) { var m = /^(\d{1,2}):(\d{2})/.exec(String(v == null ? '' : v)); if (!m || +m[1] > 23 || +m[2] > 59) return null; return +m[1] + +m[2] / 60; };
  function dayKey(S) { return S.season * 100 + S.day; }
  CM.pcwHour = function (S, tid) {
    var b = CM.pcwBoard(S).filter(function (x) { return x.t === tid; })[0];
    if (b) return parseInt(b.h, 10);
    var free = CM.freeHours(S, true).filter(function (h) { return h >= 12; }); return free.length ? free[0] : 19; // si no estaba anotado, a la primera hora libre de la tarde
  };
  // lo que ya ocupa el día: [{h, dur, n}] (también lo programado que aún no se ha jugado)
  CM.dayBusy = function (S, noPcw) {
    var out = [];
    if (CM.userFixture(S)) out.push({ h: CM.AGENDA.league, dur: 1, n: 'Partido de liga' });
    var c = S.cup; if (c && c.day === S.day && c.s === S.season && CM.CUPS[c.k]) out.push({ h: parseInt(CM.CUPS[c.k].h, 10), dur: CM.AGENDA.cupDur, n: CM.CUPS[c.k].n });
    if (!noPcw && CM.pcwPlayedToday(S) && S.scrimH) out.push({ h: S.scrimH, dur: 1, n: 'PCW' });
    var A = S.agenda && S.agenda.d === dayKey(S) ? S.agenda.list : [];
    A.forEach(function (x) { out.push({ h: x.h, dur: 1, n: x.n, wait: !!x.wait }); });
    return out.sort(function (a, b) { return a.h - b.h; });
  };
  // ¿qué choca con un partido que empieza a la hora h (y dura 1 hora)? (null si está libre)
  CM.slotAt = function (S, h, noPcw) { var b = CM.dayBusy(S, noPcw), e = 1e-6; for (var i = 0; i < b.length; i++) if (h < b[i].h + b[i].dur - e && b[i].h < h + CM.AGENDA.dur - e) return b[i]; return null; };
  CM.slotClash = function (S, h, noPcw) {
    h = +h; if (!(h >= 0 && h < 24) || Math.abs(h * 60 - CM.tmin(h)) > 1e-6) return 'Elige una hora del día (de 00:00 a 23:59).';
    var b = CM.slotAt(S, h, noPcw); return b ? 'A las ' + CM.hh(h) + ' ya tienes ' + b.n + (b.h !== h ? ' (' + CM.hh(b.h) + ')' : '') + ': cada partido dura una hora. Elige otra hora.' : null;
  };
  CM.freeHours = function (S, noPcw) { var out = []; for (var h = CM.AGENDA.from; h <= CM.AGENDA.to; h++) if (!CM.slotAt(S, h, noPcw)) out.push(h); return out; };
  CM.book = function (S, h, n, wait) { var d = dayKey(S); if (!S.agenda || S.agenda.d !== d) S.agenda = { d: d, list: [] }; var x = { h: +h, n: n }; if (wait) x.wait = 1; S.agenda.list.push(x); return x; };
  CM.unbook = function (S, h, n) { var L = S.agenda && S.agenda.list; if (!L) return; for (var i = 0; i < L.length; i++) if (L[i].wait && Math.abs(L[i].h - h) < 1e-6 && L[i].n === n) { L.splice(i, 1); return; } };
  CM.pickHour = function (S, h) { return h == null || h === '' ? CM.freeHours(S)[0] : +h; }; // sin hora: la primera libre
  // hora propuesta: ahora mismo (redondeado al minuto) si está libre; si no, la primera hora libre
  CM.suggestTime = function (S, now) {
    var d = new Date(now == null ? Date.now() : now), h = d.getHours() + d.getMinutes() / 60;
    if (!CM.slotAt(S, h)) return h;
    for (var k = 1; k < 24 * 12; k++) { var x = h + k * 5 / 60; if (x >= 24) break; x = Math.ceil(x * 12 - 1e-9) / 12; if (!CM.slotAt(S, x)) return x; }
    return CM.freeHours(S)[0];
  };
  // momento real (hoy, en el reloj del dispositivo) en que empieza un partido a la hora h
  CM.realAt = function (h, now) { var d = new Date(now == null ? Date.now() : now); d.setHours(0, 0, 0, 0); return d.getTime() + CM.tmin(h) * 60000; };

  // ------------------------------------------------------------------ ligas internas 1vs1 / 2vs2 / 3vs3
  // Duelo rápido entre jugadores del propio club. Una vez al día. Gasta energía, da experiencia y un poco de skill.
  // 1v1 y 2v2 se juegan en el mapa de puntería «Arena» (rifle para todos, sin bomba); 3v3 en «Patio», con bomba y dos sitios
  CM.ILEAGUE = {
    1: { n: '1 contra 1', sk: ['aim', 'quick'], map: 'aim' },
    2: { n: '2 contra 2', sk: ['hand', 'awa'], map: 'aim' },
    3: { n: '3 contra 3', sk: ['tp', 'gs'], map: 'patio' }
  };
  CM.IL_AIM_MAPS = ['aim', 'plaza']; // mapas de puntería que se pueden elegir para 1v1 y 2v2
  CM._ilReps = []; // repeticiones de los partidos de la última liga interna (solo en memoria; no van al guardado)
  CM.ileagueAvailable = function (S) {
    if (S.il && S.il.run) return 'La jornada de liga interna de hoy está en marcha.';
    var w = (S.sched || []).filter(function (x) { return x.k === 'il'; })[0]; if (w) return 'Ya tienes la liga interna programada a las ' + CM.hh(w.h) + '.';
    return S.il && S.il.day === S.season * 100 + S.day ? 'Ya habéis jugado la liga interna hoy.' : null;
  };
  CM.playInternal = function (S, mode, mapId, hour) {
    mode = +mode; var L = CM.ILEAGUE[mode]; if (!L) return { err: 'Modo no válido.' };
    var map = mode < 3 && CM.IL_AIM_MAPS.indexOf(mapId) >= 0 ? mapId : L.map;
    var why = CM.ileagueAvailable(S); if (why) return { err: why };
    hour = CM.pickHour(S, hour); if (hour == null) return { err: 'Hoy ya no queda ninguna hora libre.' };
    var clash = CM.slotClash(S, hour); if (clash) return { err: clash };
    var pool = CM.teamPlayers(S, S.userId).filter(function (p) { return !p.academy && !p.inj && CM.enOf(p) >= 15; });
    if (pool.length < mode * 2) return { err: 'Necesitas al menos ' + mode * 2 + ' jugadores con energía (15+) y sin sobrecarga.' };
    pool = CM.shuffle(pool.slice()); var nT = Math.floor(pool.length / mode), teams = [];
    for (var i = 0; i < nT; i++) teams.push(pool.slice(i * mode, i * mode + mode));
    var tbl = teams.map(function () { return { w: 0, l: 0, rf: 0, ra: 0 }; }), games = [];
    // todos contra todos al mejor de 9 rondas (gana quien llega a 5)
    var reps = [];
    function side(ti) { return { id: 'il' + ti, name: teams[ti].map(function (p) { return p.nick; }).join(' + '), tag: 'E' + (ti + 1), color: ['#e8b04a', '#4aa3e8', '#e85a4a', '#5ad17a', '#b07ae8', '#e87ac8'][ti % 6], players: teams[ti] }; }
    for (var a = 0; a < teams.length; a++) for (var b = a + 1; b < teams.length; b++) {
      // partido de verdad con el motor en el mapa del modo (al mejor de 9 en Arena, al mejor de 11 en Patio)
      var M = new CM.Match({ map: CM.MAPS[map], teams: [side(a), side(b)] }); M.simulateRest();
      var sa = M.score[0], sb = M.score[1]; reps.push(M.rep);
      tbl[a].rf += sa; tbl[a].ra += sb; tbl[b].rf += sb; tbl[b].ra += sa;
      if (sa > sb) { tbl[a].w++; tbl[b].l++; } else { tbl[b].w++; tbl[a].l++; }
      games.push({ a: a, b: b, sa: sa, sb: sb, rep: reps.length - 1 });
    }
    var order = teams.map(function (t, i) { return i; }).sort(function (x, y) { return tbl[y].w - tbl[x].w || (tbl[y].rf - tbl[y].ra) - (tbl[x].rf - tbl[x].ra); });
    // efectos y clasificación de la temporada
    S.il = S.il || {}; S.il.day = S.season * 100 + S.day; if (S.il.season !== S.season) { S.il.season = S.season; S.il.rank = { 1: {}, 2: {}, 3: {} }; }
    var R = S.il.rank[mode] = S.il.rank[mode] || {};
    teams.forEach(function (t, i) {
      var pos = order.indexOf(i);
      t.forEach(function (p) {
        fixPlayer(p);
        var r = R[p.id] = R[p.id] || { w: 0, l: 0, pts: 0, t: 0 };
        r.w += tbl[i].w; r.l += tbl[i].l; r.pts += Math.max(0, teams.length - pos) * 2 + tbl[i].w; r.t++; if (pos === 0) r.t1 = (r.t1 || 0) + 1;
        p.en = CM.clamp(p.en - 6, 0, 100);
        p.fm = CM.clamp(p.fm + (pos === 0 ? 3 : pos === teams.length - 1 ? -1.5 : 0.5), 0, 100);
        CM._gainXP && CM._gainXP(S, p, 5);
        var sk = CM.pick(L.sk); if (p.sk[sk] < p.lim[sk]) CM._addSP(p, sk, 20 + (pos === 0 ? 10 : 0));
      });
    });
    CM._ilReps = reps; CM._ilRepsKey = S.il.day + ':' + mode;
    CM.book(S, hour, 'Liga interna ' + L.n);
    var res = { mode: mode, map: map, h: hour, teams: teams.map(function (t) { return t.map(function (p) { return p.id; }); }), tbl: tbl, games: games, order: order };
    S.il.last = res;
    var champ = teams[order[0]].map(function (p) { return p.nick; }).join(' y ');
    CM.msg(S, 'Liga interna ' + L.n, 'Gana ' + champ + ' (' + tbl[order[0]].w + ' victorias). Todos ganan experiencia; cuesta algo de energía.');
    return res;
  };

  // ------------------------------------------------------------------ jornada programada de la liga interna
  // En vez del sorteo, tú programas los enfrentamientos (plan = [{a:[ids], b:[ids]}], hasta CM.IL_PLAN_MAX).
  // Cuenta como la liga interna del día: ranking, experiencia y skill. Un jugador puede jugar varios partidos.
  CM.IL_PLAN_MAX = 8;
  CM.ilPool = function (S) { return CM.teamPlayers(S, S.userId).filter(function (p) { return !p.academy && !p.inj && CM.enOf(p) >= 15; }); };
  CM.ilMaps = function (mode) { return +mode < 3 ? CM.IL_AIM_MAPS.slice() : [CM.ILEAGUE[3].map]; };
  CM.ilPairCheck = function (S, mode, a, b) {
    mode = +mode; a = Array.isArray(a) ? a : []; b = Array.isArray(b) ? b : [];
    if (a.length !== mode || b.length !== mode) return 'Cada equipo debe tener ' + mode + ' jugador' + (mode > 1 ? 'es' : '') + ' (' + a.length + ' contra ' + b.length + ').';
    var pool = CM.ilPool(S).map(function (p) { return p.id; }), seen = {}, ok = true;
    a.concat(b).forEach(function (id) { if (seen[id] || pool.indexOf(id) < 0) ok = false; seen[id] = 1; });
    return ok ? null : 'Solo jugadores del primer equipo, sin sobrecarga y con 15 de energía o más, cada uno en un solo lado.';
  };
  // La jornada se juega partido a partido: cada uno a su hora (CM.schedTick) o todos seguidos (playInternalPlan).
  // S.il.run guarda la jornada en marcha; S.il.last la muestra (con lo jugado hasta ahora).
  CM.ilPlanStart = function (S, mode, mapId, plan, now) {
    mode = +mode; var L = CM.ILEAGUE[mode]; if (!L) return { err: 'Modo no válido.' };
    var why = CM.ileagueAvailable(S); if (why) return { err: why };
    if (!Array.isArray(plan) || !plan.length) return { err: 'Programa al menos un partido.' };
    if (plan.length > CM.IL_PLAN_MAX) return { err: 'Como mucho ' + CM.IL_PLAN_MAX + ' partidos por jornada.' };
    if (CM.ilMaps(mode).indexOf(mapId) < 0) mapId = CM.ilMaps(mode)[0];
    for (var i = 0; i < plan.length; i++) { var e = CM.ilPairCheck(S, mode, plan[i] && plan[i].a, plan[i] && plan[i].b); if (e) return { err: 'Partido ' + (i + 1) + ': ' + e }; }
    // cada partido a su hora: libre en la agenda y sin coincidir con otro de la jornada (cada uno dura una hora)
    var hrs = [], free = CM.freeHours(S);
    function near(x, list) { return list.some(function (y) { return Math.abs(x - y) < CM.AGENDA.dur - 1e-6; }); }
    for (i = 0; i < plan.length; i++) {
      var hh = plan[i].h == null || plan[i].h === '' ? free.filter(function (x) { return !near(x, hrs) && !plan.some(function (q) { return q.h != null && q.h !== '' && Math.abs(+q.h - x) < CM.AGENDA.dur; }); })[0] : +plan[i].h;
      if (hh == null) return { err: 'No quedan horas libres para tantos partidos hoy.' };
      var c2 = CM.slotClash(S, hh); if (c2) return { err: 'Partido ' + (i + 1) + ': ' + c2 };
      if (near(hh, hrs)) return { err: 'Hay dos partidos a la misma hora (' + CM.hh(hh) + '): cada partido dura una hora.' };
      hrs.push(hh);
    }
    var ord = plan.map(function (g, k) { return k; }).sort(function (x, y) { return hrs[x] - hrs[y]; }); // se juegan por orden de hora
    var teams = [], key = {};
    function tIdx(ids) { var k = ids.slice().sort().join('|'); if (key[k] == null) { key[k] = teams.length; teams.push(ids.slice()); } return key[k]; }
    var todo = ord.map(function (k, n) { var h = hrs[k], name = 'Liga interna (partido ' + (n + 1) + ')'; CM.book(S, h, name, true); return { a: tIdx(plan[k].a), b: tIdx(plan[k].b), h: h, at: CM.realAt(h, now), n: name }; });
    S.il = S.il || {}; S.il.day = S.season * 100 + S.day; if (S.il.season !== S.season) { S.il.season = S.season; S.il.rank = { 1: {}, 2: {}, 3: {} }; }
    S.il.run = { mode: mode, map: mapId, teams: teams, tbl: teams.map(function () { return { w: 0, l: 0, rf: 0, ra: 0 }; }), games: [], per: {}, todo: todo };
    CM._ilReps = []; CM._ilRepsKey = S.il.day + ':' + mode;
    S.il.last = planView(S.il.run);
    return S.il.run;
  };
  // añadir partidos a la jornada que ya está en marcha (mismo modo); cada uno a su hora, libre en la agenda
  CM.ilPlanAdd = function (S, plan, now) {
    var R = S.il && S.il.run; if (!R) return { err: 'No hay ninguna jornada en marcha.' };
    if (!Array.isArray(plan) || !plan.length) return { err: 'Añade al menos un partido.' };
    if (R.todo.length + R.games.length + plan.length > CM.IL_PLAN_MAX) return { err: 'Como mucho ' + CM.IL_PLAN_MAX + ' partidos por jornada.' };
    var hrs = [];
    for (var i = 0; i < plan.length; i++) {
      var e = CM.ilPairCheck(S, R.mode, plan[i] && plan[i].a, plan[i] && plan[i].b); if (e) return { err: e };
      var h = plan[i].h == null || plan[i].h === '' ? CM.pickHour(S) : +plan[i].h;
      if (h == null || !isFinite(h)) return { err: 'Hoy ya no queda ninguna hora libre.' };
      var c = CM.slotClash(S, h); if (c) return { err: c };
      if (hrs.some(function (x) { return Math.abs(x - h) < CM.AGENDA.dur - 1e-6; })) return { err: 'Hay dos partidos a la misma hora (' + CM.hh(h) + '): cada partido dura una hora.' };
      hrs.push(h);
    }
    var key = {}; R.teams.forEach(function (t, k) { key[t.slice().sort().join('|')] = k; });
    function tIdx(ids) { var k = ids.slice().sort().join('|'); if (key[k] == null) { key[k] = R.teams.length; R.teams.push(ids.slice()); R.tbl.push({ w: 0, l: 0, rf: 0, ra: 0 }); } return key[k]; }
    var n0 = R.todo.length + R.games.length;
    plan.forEach(function (g, k) { var name = 'Liga interna (partido ' + (n0 + k + 1) + ')'; CM.book(S, hrs[k], name, true); R.todo.push({ a: tIdx(g.a), b: tIdx(g.b), h: hrs[k], at: CM.realAt(hrs[k], now), n: name }); });
    R.todo.sort(function (x, y) { return x.at - y.at || x.h - y.h; });
    S.il.last = planView(R);
    return R;
  };
  // quitar un partido pendiente de la jornada en marcha (índice en R.todo). Si no queda nada ni se jugó nada, se anula la jornada
  CM.ilPlanDel = function (S, i) {
    var R = S.il && S.il.run, g = R && R.todo[i]; if (!g) return false;
    R.todo.splice(i, 1); CM.unbook(S, g.h, g.n);
    if (!R.todo.length) {
      if (!R.games.length) { delete S.il.run; S.il.day = 0; S.il.last = null; return true; } // no se jugó nada: puedes volver a jugar la liga hoy
      CM.ilPlanFinish(S); return true;
    }
    S.il.last = planView(R); return true;
  };
  function planOrder(R) { return R.teams.map(function (t, i) { return i; }).sort(function (x, y) { return R.tbl[y].w - R.tbl[x].w || (R.tbl[y].rf - R.tbl[y].ra) - (R.tbl[x].rf - R.tbl[x].ra); }); }
  function planView(R) { return { mode: R.mode, map: R.map, teams: R.teams, tbl: R.tbl, games: R.games, order: planOrder(R), plan: true, live: R.todo.length > 0, todo: R.todo.map(function (g) { return { a: g.a, b: g.b, h: g.h, at: g.at }; }) }; }
  // juega el siguiente partido de la jornada en marcha (índice en S.il.last.games)
  CM.ilPlanStep = function (S) {
    var R = S.il && S.il.run; if (!R || !R.todo.length) return -1;
    var g = R.todo.shift(), L = CM.ILEAGUE[R.mode], rank = S.il.rank[R.mode] = S.il.rank[R.mode] || {};
    CM.unbook(S, g.h, g.n); CM.book(S, g.h, g.n);
    function side(ti) { return { id: 'il' + ti, name: R.teams[ti].map(function (id) { return S.players[id].nick; }).join(' + '), tag: 'E' + (ti + 1), color: ['#e8b04a', '#4aa3e8', '#e85a4a', '#5ad17a', '#b07ae8', '#e87ac8'][ti % 6], players: R.teams[ti].map(function (id) { return S.players[id]; }) }; }
    var M = new CM.Match({ map: CM.MAPS[R.map], teams: [side(g.a), side(g.b)] }); M.simulateRest();
    var sa = M.score[0], sb = M.score[1], T = R.tbl; CM._ilReps.push(M.rep);
    T[g.a].rf += sa; T[g.a].ra += sb; T[g.b].rf += sb; T[g.b].ra += sa;
    if (sa > sb) { T[g.a].w++; T[g.b].l++; } else { T[g.b].w++; T[g.a].l++; }
    R.games.push({ a: g.a, b: g.b, sa: sa, sb: sb, rep: CM._ilReps.length - 1, h: g.h });
    [[R.teams[g.a], sa > sb], [R.teams[g.b], sb > sa]].forEach(function (x) {
      x[0].forEach(function (id) {
        var p = S.players[id]; if (!p) return; fixPlayer(p);
        var first = !R.per[id], q = R.per[id] = R.per[id] || { w: 0, l: 0 }, r = rank[id] = rank[id] || { w: 0, l: 0, pts: 0, t: 0 };
        if (x[1]) { q.w++; r.w++; r.pts += 3; } else { q.l++; r.l++; r.pts += 1; }
        p.en = CM.clamp(p.en - (first ? 6 : 2), 0, 100); // el primer partido como la liga normal; cada uno más, −2
        if (first) { r.t++; CM._gainXP && CM._gainXP(S, p, 5); var sk = CM.pick(L.sk); if (p.sk[sk] < p.lim[sk]) CM._addSP(p, sk, 20); }
      });
    });
    S.il.last = planView(R);
    if (!R.todo.length) CM.ilPlanFinish(S);
    return R.games.length - 1;
  };
  CM.ilPlanFinish = function (S) {
    var R = S.il && S.il.run; if (!R) return null;
    while (R.todo.length) CM.ilPlanStep(S); // (ilPlanStep vuelve a llamar aquí al acabar)
    if (!S.il.run) return S.il.last;
    var L = CM.ILEAGUE[R.mode], order = planOrder(R), top = R.tbl[order[0]].w > 0 ? R.teams[order[0]] : [], rank = S.il.rank[R.mode] = S.il.rank[R.mode] || {};
    Object.keys(R.per).forEach(function (id) {
      var p = S.players[id], q = R.per[id], champ = top.indexOf(id) >= 0; if (!p) return;
      if (champ) { var r = rank[id] = rank[id] || { w: 0, l: 0, pts: 0, t: 0 }; r.t1 = (r.t1 || 0) + 1; var sk = CM.pick(L.sk); if (p.sk[sk] < p.lim[sk]) CM._addSP(p, sk, 10); }
      p.fm = CM.clamp(p.fm + (champ ? 3 : !q.w ? -1.5 : 0.5), 0, 100);
    });
    delete S.il.run;
    var res = S.il.last = planView(R); res.order = order;
    CM.msg(S, 'Liga interna ' + L.n + ' (programada)', top.length ? 'Gana ' + top.map(function (id) { return S.players[id].nick; }).join(' y ') + ' (' + R.tbl[order[0]].w + ' victorias).' : 'Jornada jugada.');
    return res;
  };
  // toda la jornada seguida, al momento
  CM.playInternalPlan = function (S, mode, mapId, plan) {
    var R = CM.ilPlanStart(S, mode, mapId, plan, 0); if (R.err) return R;
    return CM.ilPlanFinish(S);
  };

  // ------------------------------------------------------------------ partido a medida entre tus jugadores
  // Tú eliges los equipos (1 a 5 por lado, también de la academia) y el mapa. Hasta CUSTOM.max al día, aparte de la liga interna.
  // Frente a la liga interna (6 de energía, 5 de experiencia): un 75 % menos de energía y un 25 % menos de experiencia.
  // No da skill, forma, dinero ni puntos de ranking.
  CM.CUSTOM = { max: 3, en: 6 * 0.25, xp: 5 * 0.75, minEn: 15 };
  CM.customLeft = function (S) { var d = S.season * 100 + S.day; return CM.CUSTOM.max - (S.ilcDay && S.ilcDay.d === d ? S.ilcDay.n : 0) - (S.sched || []).filter(function (x) { return x.k === 'ilc'; }).length; };
  CM.customMaps = function (n) { return n >= 5 ? ['aim', 'plaza', 'patio'].concat(CM.MAP_POOL) : n >= 2 ? ['aim', 'plaza', 'patio'] : ['aim', 'plaza']; };
  CM.customPool = function (S) { return CM.teamPlayers(S, S.userId).filter(function (p) { return !p.inj && CM.enOf(p) >= CM.CUSTOM.minEn; }); };
  CM._ilcRep = null; // repetición del último partido a medida (solo en memoria)
  CM._ilcReps = []; CM._ilcRepsKey = 0; // repeticiones de los amistosos de hoy (índice = ri de S.ilcList.list)
  CM.customCheck = function (S, a, b, mapId) {
    a = Array.isArray(a) ? a : []; b = Array.isArray(b) ? b : [];
    if (CM.customLeft(S) <= 0) return 'Ya habéis jugado los ' + CM.CUSTOM.max + ' amistosos de hoy. Avanza al día siguiente.';
    if (!a.length || !b.length) return 'Pon al menos un jugador en cada equipo.';
    if (a.length !== b.length) return 'Los dos equipos deben tener los mismos jugadores (' + a.length + ' contra ' + b.length + ').';
    if (a.length > 5) return 'Como mucho 5 por equipo.';
    var seen = {}, ok = true;
    a.concat(b).forEach(function (id) { var p = S.players[id]; if (seen[id] || !p || S.teams[S.userId].players.indexOf(id) < 0 || p.inj || CM.enOf(p) < CM.CUSTOM.minEn) ok = false; seen[id] = 1; });
    if (!ok) return 'Solo jugadores de tu club, sin sobrecarga y con ' + CM.CUSTOM.minEn + ' de energía o más, cada uno en un solo equipo.';
    if (CM.customMaps(a.length).indexOf(mapId) < 0) return 'Ese mapa no está disponible para ' + a.length + ' contra ' + a.length + '.';
    return null;
  };
  CM.playCustom = function (S, a, b, mapId, hour) {
    var why = CM.customCheck(S, a, b, mapId); if (why) return { err: why };
    hour = CM.pickHour(S, hour); if (hour == null) return { err: 'Hoy ya no queda ninguna hora libre.' };
    var clash = CM.slotClash(S, hour); if (clash) return { err: clash };
    function side(ids, k) { var ps = ids.map(function (id) { return S.players[id]; }); return { id: 'ilc' + k, name: ps.map(function (p) { return p.nick; }).join(' + '), tag: k ? 'B' : 'A', color: k ? '#4aa3e8' : '#e8b04a', players: ps }; }
    var M = new CM.Match({ map: CM.MAPS[mapId], teams: [side(a, 0), side(b, 1)] }); M.simulateRest();
    a.concat(b).forEach(function (id) { var p = S.players[id]; fixPlayer(p); p.en = CM.clamp(Math.round((p.en - CM.CUSTOM.en) * 10) / 10, 0, 100); CM._gainXP && CM._gainXP(S, p, CM.CUSTOM.xp); });
    var day = S.season * 100 + S.day; S.ilcDay = { d: day, n: (S.ilcDay && S.ilcDay.d === day ? S.ilcDay.n : 0) + 1 };
    CM._ilcRep = M.rep;
    CM.book(S, hour, 'Amistoso');
    var res = { a: a.slice(), b: b.slice(), map: mapId, h: hour, sa: M.score[0], sb: M.score[1] };
    S.ilc = res;
    // todos los amistosos de hoy (antes solo se veía el último)
    if (!S.ilcList || S.ilcList.d !== day) S.ilcList = { d: day, list: [] };
    if (CM._ilcRepsKey !== day) { CM._ilcReps = []; CM._ilcRepsKey = day; }
    CM._ilcReps.push(M.rep); res.ri = CM._ilcReps.length - 1;
    S.ilcList.list.push(res);
    return res;
  };

  // ------------------------------------------------------------------ partidos a una hora real (para verlos en directo)
  // La hora elegida es la del reloj del dispositivo: si aún no ha llegado, el partido espera (S.sched / S.il.run) y se juega
  // cuando llega (CM.schedTick, que llama la interfaz cada pocos segundos); si ya pasó o es ahora, se juega al momento.
  // Al avanzar de día se juega todo lo pendiente.
  function newId() { return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  CM.schedIL = function (S, mode, mapId, hour, now) {
    mode = +mode; var L = CM.ILEAGUE[mode]; if (!L) return { err: 'Modo no válido.' };
    var why = CM.ileagueAvailable(S); if (why) return { err: why };
    hour = CM.pickHour(S, hour); if (hour == null) return { err: 'Hoy ya no queda ninguna hora libre.' };
    var clash = CM.slotClash(S, hour); if (clash) return { err: clash };
    if (CM.ilPool(S).length < mode * 2) return { err: 'Necesitas al menos ' + mode * 2 + ' jugadores con energía (15+) y sin sobrecarga.' };
    var x = { id: newId(), k: 'il', mode: mode, map: mapId, h: hour, at: CM.realAt(hour, now), n: 'Liga interna ' + L.n };
    CM.book(S, hour, x.n, true); (S.sched = S.sched || []).push(x); return x;
  };
  CM.schedCustom = function (S, a, b, mapId, hour, now) {
    var why = CM.customCheck(S, a, b, mapId); if (why) return { err: why };
    hour = CM.pickHour(S, hour); if (hour == null) return { err: 'Hoy ya no queda ninguna hora libre.' };
    var clash = CM.slotClash(S, hour); if (clash) return { err: clash };
    var x = { id: newId(), k: 'ilc', a: a.slice(), b: b.slice(), map: mapId, h: hour, at: CM.realAt(hour, now), n: 'Amistoso' };
    CM.book(S, hour, x.n, true); (S.sched = S.sched || []).push(x); return x;
  };
  CM.schedCancel = function (S, id) {
    var x = (S.sched || []).filter(function (y) { return y.id === id; })[0]; if (!x) return false;
    S.sched = S.sched.filter(function (y) { return y !== x; }); CM.unbook(S, x.h, x.n); return true;
  };
  // lo que queda por jugar hoy, por orden de hora: [{id, k, h, at, n}] ('plan' = siguiente partido de la jornada en marcha)
  CM.schedPending = function (S) {
    var out = (S.sched || []).slice();
    var R = S.il && S.il.run; if (R) R.todo.forEach(function (g, i) { out.push({ id: 'plan' + i, k: 'plan', h: g.h, at: g.at, n: g.n, a: R.teams[g.a], b: R.teams[g.b] }); });
    return out.sort(function (x, y) { return x.at - y.at || x.h - y.h; });
  };
  // adelanta un partido programado (o toda la jornada en marcha) para jugarlo ya
  CM.schedNow = function (S, id, now) {
    now = now == null ? Date.now() : now;
    if (/^plan/.test(id)) { var R = S.il && S.il.run; if (R) R.todo.forEach(function (g) { g.at = Math.min(g.at, now); }); return !!R; }
    var x = (S.sched || []).filter(function (y) { return y.id === id; })[0]; if (x) x.at = Math.min(x.at, now); return !!x;
  };
  // juega lo que ya toca (now = Infinity: todo). Devuelve qué se ha jugado: [{k, at, res | gi | err}]
  CM.schedTick = function (S, now) {
    var ev = [], guard = 0;
    while (guard++ < 40) {
      var due = CM.schedPending(S).filter(function (x) { return x.at <= now; })[0]; if (!due) break;
      if (due.k === 'plan') { var gi = CM.ilPlanStep(S); ev.push({ k: 'plan', at: due.at, h: due.h, gi: gi, done: !(S.il && S.il.run) }); continue; }
      S.sched = S.sched.filter(function (y) { return y !== due; }); CM.unbook(S, due.h, due.n);
      var res = due.k === 'il' ? CM.playInternal(S, due.mode, due.map, due.h) : CM.playCustom(S, due.a, due.b, due.map, due.h);
      if (res.err) { CM.msg(S, 'No se jugó: ' + due.n + ' (' + CM.hh(due.h) + ')', res.err); ev.push({ k: due.k, at: due.at, h: due.h, err: res.err }); }
      else ev.push({ k: due.k, at: due.at, h: due.h, res: res });
    }
    return ev;
  };

  // ------------------------------------------------------------------ estado del club (alta y saneado)
  function fixPlayer(p) {
    p.en = CM.clamp(isFinite(+p.en) && p.en !== null ? +p.en : 100, 0, 100);
    p.fm = CM.clamp(isFinite(+p.fm) && p.fm !== null ? +p.fm : 50, 0, 100);
    p.inj = CM.clamp(Math.round(+p.inj || 0), 0, 7);
    if (!Object.prototype.hasOwnProperty.call(CM.INTENSITY, p.int)) p.int = 'normal';
    if (p.room != null && !(Object.prototype.hasOwnProperty.call(CM.TROOMS, p.room) && CM.TROOMS[p.room].sk.length)) p.room = null;
  }
  CM.clubFixPlayer = fixPlayer;
  CM.clubFix = function (S) {
    S.club = S.club && typeof S.club === 'object' ? S.club : {};
    var r = S.club.rooms && typeof S.club.rooms === 'object' ? S.club.rooms : null, fresh = !r;
    S.club.rooms = {};
    CM.TROOM_KEYS.forEach(function (k) { S.club.rooms[k] = CM.clamp(Math.round(+(r && r[k]) || (fresh ? CM.TROOMS[k].start : 0)), 0, CM.ROOM_MAX); });
    S.staff = S.staff || {};
    CM.STAFF_ROLES.forEach(function (k) { S.staff[k] = CM.clamp(Math.round(+S.staff[k] || 0), 0, 5); });
    var sp = S.staffP && typeof S.staffP === 'object' ? S.staffP : {}; S.staffP = {};
    CM.STAFF_ROLES.forEach(function (k) {
      var q = sp[k];
      if (S.staff[k] && (!q || typeof q !== 'object')) q = genStaffPerson(k, S.staff[k]);
      if (q && S.staff[k]) {
        var specs = (CM.STAFF_SPECS[k] || []).map(function (s) { return s.k; });
        S.staffP[k] = { id: String(q.id || CM.uid('st')).slice(0, 30), name: String(q.name || 'Sin nombre').slice(0, 40), age: CM.clamp(Math.round(+q.age || 35), 18, 80), lvl: S.staff[k], spec: specs.indexOf(q.spec) >= 0 ? q.spec : (specs[0] || null), face: CM.cleanFace(q.face, { age: q.age }), country: /^[A-Z]{2}$/.test(q.country) ? q.country : 'ES', since: +q.since || 0 };
      } else S.staffP[k] = null;
    });
    if (!S.staffCand || typeof S.staffCand !== 'object') refreshCandidates(S);
    else CM.STAFF_ROLES.forEach(function (k) {
      S.staffCand[k] = (Array.isArray(S.staffCand[k]) ? S.staffCand[k] : []).slice(0, 4).filter(function (c) { return c && typeof c === 'object'; }).map(function (c) {
        var lvl = CM.clamp(Math.round(+c.lvl || 1), 1, 5), base = CM.STAFF[k].wage[lvl] * 2;
        return { id: String(c.id || CM.uid('st')).slice(0, 30), name: String(c.name || 'Candidato').slice(0, 40), age: CM.clamp(Math.round(+c.age || 35), 18, 80), lvl: lvl, spec: c.spec || null, face: CM.cleanFace(c.face, { age: c.age }), country: /^[A-Z]{2}$/.test(c.country) ? c.country : 'ES', fee: CM.clamp(Math.round(+c.fee || base), Math.round(base * 0.8), Math.round(base * 1.25)) };
      });
    });
    // jugadores del usuario: energía, forma, sala
    var u = S.teams[S.userId];
    // salas con más gente que plazas (partidas de antes del arreglo de la sobrecarga): los que sobran pasan a descansar
    if (u) CM.TROOM_KEYS.forEach(function (k) { var us = CM.roomUsers(S, k), cap = CM.TROOMS[k].sk.length ? CM.roomCap(S, k) : 0; us.slice(cap).forEach(function (p) { p.act = 'rest'; p.room = null; }); });
    if (u) u.players.forEach(function (id) {
      var p = S.players[id]; if (!p) return; fixPlayer(p);
      if (p.academy) return;
      if (p.act === 'train' && !p.room) { var k = CM.roomOfSkill(p.focus); if (!k || !CM.roomLvl(S, k) || CM.roomUsers(S, k).length >= CM.roomCap(S, k)) k = CM.TROOM_KEYS.filter(function (q) { return CM.TROOMS[q].sk.length && CM.roomLvl(S, q) && CM.roomUsers(S, q).length < CM.roomCap(S, q); })[0]; if (k) { p.room = k; if (CM.TROOMS[k].sk.indexOf(p.focus) < 0) p.focus = CM.TROOMS[k].sk[0]; } else p.act = 'rest'; }
    });
    if (S.ilc && !(typeof S.ilc === 'object' && Array.isArray(S.ilc.a) && Array.isArray(S.ilc.b) && CM.MAPS[S.ilc.map] && S.ilc.a.concat(S.ilc.b).every(function (id) { return S.players[id]; }))) delete S.ilc;
    if (S.ilc) { S.ilc.sa = +S.ilc.sa || 0; S.ilc.sb = +S.ilc.sb || 0; }
    if (S.ilcList && !(typeof S.ilcList === 'object' && Array.isArray(S.ilcList.list))) delete S.ilcList;
    if (S.ilcList) S.ilcList = { d: +S.ilcList.d || 0, list: S.ilcList.list.filter(function (x) { return x && Array.isArray(x.a) && Array.isArray(x.b) && CM.MAPS[x.map] && x.a.concat(x.b).every(function (id) { return S.players[id]; }); }).slice(0, 12).map(function (x) { return { a: x.a.slice(0, 5), b: x.b.slice(0, 5), map: x.map, h: isFinite(+x.h) ? +x.h : null, sa: +x.sa || 0, sb: +x.sb || 0, ri: isFinite(+x.ri) ? Math.round(+x.ri) : -1 }; }) };
    var dk = S.season * 100 + S.day, okIds = function (ids) { return Array.isArray(ids) && ids.length >= 1 && ids.length <= 5 && ids.every(function (id) { return typeof id === 'string' && S.players[id]; }); };
    var okH = function (h) { return isFinite(+h) && +h >= 0 && +h < 24; };
    S.sched = (Array.isArray(S.sched) ? S.sched : []).filter(function (x) {
      return x && typeof x === 'object' && okH(x.h) && isFinite(+x.at) && (x.k === 'il' ? !!CM.ILEAGUE[+x.mode] : x.k === 'ilc' && okIds(x.a) && okIds(x.b) && !!CM.MAPS[x.map]);
    }).slice(0, 12).map(function (x) { var o = { id: String(x.id || newId()).replace(/[^0-9a-z]/g, '').slice(0, 16) || newId(), k: x.k, h: +x.h, at: +x.at, map: CM.MAPS[x.map] ? x.map : 'aim', n: x.k === 'il' ? 'Liga interna ' + CM.ILEAGUE[+x.mode].n : 'Amistoso' }; if (x.k === 'il') o.mode = +x.mode; else { o.a = x.a.slice(); o.b = x.b.slice(); } return o; });
    if (S.il && S.il.run) {
      var R = S.il.run, nT = Array.isArray(R.teams) ? R.teams.length : 0;
      var okRun = nT >= 2 && R.teams.every(okIds) && CM.ILEAGUE[+R.mode] && CM.MAPS[R.map] && Array.isArray(R.tbl) && R.tbl.length === nT && Array.isArray(R.games) && Array.isArray(R.todo) && R.per && typeof R.per === 'object' &&
        R.todo.every(function (g) { return g && g.a >= 0 && g.a < nT && g.b >= 0 && g.b < nT && okH(g.h) && isFinite(+g.at); });
      if (okRun) { R.mode = +R.mode; R.todo = R.todo.slice(0, CM.IL_PLAN_MAX).map(function (g) { return { a: +g.a, b: +g.b, h: +g.h, at: +g.at, n: String(g.n || 'Liga interna').slice(0, 40) }; }); }
      else delete S.il.run;
    }
    if (S.agenda) { var al = Array.isArray(S.agenda.list) ? S.agenda.list : []; S.agenda = { d: +S.agenda.d || 0, list: al.filter(function (x) { return x && okH(x.h); }).slice(0, 30).map(function (x) { var o = { h: +x.h, n: String(x.n || 'Partido').slice(0, 40) }; if (x.wait) o.wait = 1; return o; }) }; }
    if (S.agenda && S.agenda.d !== dk) { S.sched = []; if (S.il) delete S.il.run; }
    if (S.agenda && !S.sched.length && !(S.il && S.il.run)) S.agenda.list = S.agenda.list.filter(function (x) { return !x.wait; });
    if (S.scrimH != null) S.scrimH = CM.clamp(Math.round(+S.scrimH || 19), 0, 23);
    if (S.ilcDay) S.ilcDay = { d: +S.ilcDay.d || 0, n: CM.clamp(Math.round(+S.ilcDay.n || 0), 0, CM.CUSTOM.max) };
    if (S.il && typeof S.il === 'object') { S.il.day = +S.il.day || 0; S.il.season = +S.il.season || 0; if (!S.il.rank || typeof S.il.rank !== 'object') S.il.rank = { 1: {}, 2: {}, 3: {} }; }
    return S;
  };

  // mantenimiento semanal de las salas del club
  CM.clubUpkeep = function (S) { var t = 0; CM.TROOM_KEYS.forEach(function (k) { t += CM.TROOMS[k].upkeep[CM.roomLvl(S, k)] || 0; }); return t; };

  // engancharse a la partida nueva, la carga y el guardado
  // ------------------------------------------------------------------ sesiones de entrenamiento en tiempo real (como el cs-manager clásico)
  // Arrastras al jugador a una sala: la sesión dura unos minutos reales y al terminar se le suman los puntos.
  // Lo que gana se fija al empezar (no se puede "cortar" para ganar más) y la energía se paga al empezar.
  CM.SESSION = {
    light: { n: 'Suave', min: 10, mult: 0.7, en: 6 },
    normal: { n: 'Normal', min: 20, mult: 1.2, en: 12 },
    hard: { n: 'Intensa', min: 40, mult: 2.1, en: 22 }
  };
  CM.sessPoints = function (S, p, k, sk, int) {
    var I = CM.SESSION[int] || CM.SESSION.normal, spec = CM.staffSpec(S, 'coach') === k ? 1.2 : 1;
    return Math.round(CM.trainPoints(S, p, sk) * CM.roomMult(S, k) * I.mult * enFactor(CM.enOf(p) - I.en) * spec * (1 + ((p.fm == null ? 50 : p.fm) - 50) / 50 * 0.1));
  };
  CM.sessionsIn = function (S, k) { var n = 0; for (var id in S.sess) if (S.sess[id].k === k) n++; return n; };
  CM.startSession = function (S, pid, k, sk, int, now) {
    var p = S.players[pid], u = S.teams[S.userId], R = CM.TROOMS[k], I = CM.SESSION[int];
    if (!p || !u || u.players.indexOf(pid) < 0 || p.academy) return 'Ese jugador no es de tu primer equipo.';
    if (!R || !R.sk.length) return 'En esa sala no se entrena.';
    if (!CM.roomLvl(S, k)) return 'Primero construye la ' + R.n.toLowerCase() + '.';
    if (R.sk.indexOf(sk) < 0) return 'Esa habilidad no se entrena en la ' + R.n.toLowerCase() + '.';
    if (!I) return 'Intensidad no válida.';
    if (S.sess[pid]) return p.nick + ' ya está en una sesión.';
    if (p.inj > 0) return p.nick + ' está sobrecargado: tiene que descansar.';
    if (CM.sessionsIn(S, k) >= CM.roomCap(S, k)) return 'La ' + R.n.toLowerCase() + ' está llena (' + CM.roomCap(S, k) + ' puestos). Mejórala para más.';
    if (p.sk[sk] >= p.lim[sk]) return p.nick + ' ya está en su límite de ' + (CM.SKILLS.filter(function (q) { return q.k === sk; })[0] || {}).n + '.';
    if (CM.enOf(p) < I.en + 5) return p.nick + ' no tiene energía para una sesión ' + I.n.toLowerCase() + ' (necesita ' + (I.en + 5) + ').';
    var pts = CM.sessPoints(S, p, k, sk, int);
    p.en = CM.clamp(CM.enOf(p) - I.en, 0, 100);
    now = +now || Date.now();
    S.sess[pid] = { k: k, sk: sk, int: int, pts: pts, start: now, end: now + I.min * 60000 };
    return null;
  };
  CM.cancelSession = function (S, pid) { if (!S.sess[pid]) return 'No hay sesión.'; delete S.sess[pid]; return null; }; // la energía ya gastada no se devuelve
  // aplica las sesiones terminadas; devuelve [{pid, k, sk, pts, lv}]
  CM.checkSessions = function (S, now) {
    now = +now || Date.now(); var out = [];
    Object.keys(S.sess).forEach(function (pid) {
      var q = S.sess[pid], p = S.players[pid];
      if (!p || p.teamId !== S.userId) { delete S.sess[pid]; return; }
      if (now < q.end) return;
      var lv = CM._addSP(p, q.sk, q.pts);
      out.push({ pid: pid, k: q.k, sk: q.sk, pts: q.pts, lv: lv });
      delete S.sess[pid];
    });
    return out;
  };
  function sessFix(S) {
    var src = S.sess && typeof S.sess === 'object' ? S.sess : {}; S.sess = {};
    Object.keys(src).slice(0, 40).forEach(function (pid) {
      var q = src[pid], p = S.players[pid], I = q && CM.SESSION[q.int], R = q && CM.TROOMS[q.k];
      if (!p || p.teamId !== S.userId || !I || !R || R.sk.indexOf(q.sk) < 0) return;
      var start = +q.start || 0, end = +q.end || 0;
      if (!(start > 0) || end - start !== I.min * 60000) end = start + I.min * 60000; // la duración no se puede trucar
      var maxPts = Math.round(CM.trainPoints(S, p, q.sk) * CM.roomMult(S, q.k) * I.mult * 1.2 * 1.1);
      S.sess[pid] = { k: q.k, sk: q.sk, int: q.int, pts: CM.clamp(Math.round(+q.pts || 0), 0, Math.max(0, maxPts)), start: start, end: end };
    });
  }
  var cf0 = CM.clubFix;
  CM.clubFix = function (S) { S = cf0(S); sessFix(S); return S; };

  var ng = CM.newGame;
  CM.newGame = function () { var S = ng.apply(this, arguments); CM.clubFix(S); return S; };
  var san = CM.sanitizeSave;
  CM.sanitizeSave = function (d) { d = san(d); return CM.clubFix(d); };
})(typeof window !== 'undefined' ? window : globalThis);
