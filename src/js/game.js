/* Capa de gestión: estado de partida, jugadores, entrenamiento diario, envejecimiento,
   experiencia/talentos, liderazgo, fama, academia, subastas, patrocinadores, staff, ligas. */
(function (G) {
  var CM = G.CM;
  var SEASON_DAYS = 28;
  CM.SEASON_DAYS = SEASON_DAYS;
  var K = function () { return CM.SKILL_KEYS; };

  // ------------------------------------------------------------------ jugadores
  CM.totalSkill = function (p) { var s = 0; K().forEach(function (k) { s += p.sk[k]; }); return Math.round(s); };
  CM.avgSkill = function (p) { return CM.totalSkill(p) / 8; };
  CM.pickCountry = function () { return CM.wpick(CM.COUNTRIES, function (c) { return c[2]; })[0]; };

  CM.genPlayer = function (S, L, age, o) {
    o = o || {};
    age = age || CM.ri(17, 31);
    var young = age < 22, p = {
      id: CM.uid('p'), nick: CM.genNick(S.used), country: o.country || CM.pickCountry(), age: age, bday: CM.ri(1, SEASON_DAYS),
      sk: {}, lim: {}, prog: {}, specials: [], favW: CM.pick(CM.FAV_WEAPONS), favMap: CM.pick(['dust2', 'borgo', 'deposito', 'patio', 'aim', 'plaza']),
      fame: o.fame || Math.max(0, Math.round((L - 40) / 6 + CM.gauss() * 2)), xp: 0, lvl: 1, tpts: 0, talents: {}, pp: 0,
      focus: 'aim', act: 'train', teamId: null, academy: !!o.academy, revealed: {}, limPts: 0,
      ss: { m: 0, k: 0, d: 0, a: 0, rt: 0, mvp: 0 }, car: { m: 0, k: 0, d: 0, seasons: 0, titles: 0 }
    };
    K().forEach(function (k) {
      var lim = Math.round(CM.clamp(L + 6 + (young ? CM.rf(6, 26) : CM.rf(-2, 10)) + CM.gauss() * 6, 22, 100));
      var cur = CM.clamp(L + CM.gauss() * 6 - (age < 20 ? (20 - age) * 2.2 : 0), 5, lim);
      p.lim[k] = lim; p.sk[k] = Math.round(cur * 10) / 10; p.prog[k] = 0;
    });
    // nivel/experiencia según edad
    p.lvl = Math.max(1, Math.round((age - 15) * 1.1 + CM.gauss())); p.tpts = 0;
    autoTalents(p, p.lvl - 1);
    // rasgos
    var keys = Object.keys(CM.SPECIALS), n = CM.rnd() < 0.55 ? 1 : CM.rnd() < 0.3 ? 2 : 0;
    for (var i = 0; i < n; i++) { var s = CM.pick(keys); if (p.specials.indexOf(s) < 0 && !(s === 'longlived' && p.specials.indexOf('shortlived') >= 0) && !(s === 'shortlived' && p.specials.indexOf('longlived') >= 0)) p.specials.push(s); }
    if (o.monster) { K().forEach(function (k) { p.lim[k] = Math.min(100, p.lim[k] + CM.ri(8, 18)); }); }
    leadInit(p);
    p.traits = CM.genTraits(p); p.face = CM.genFace(p);
    S.players[p.id] = p;
    p.hist = o.academy ? [] : genBackground(S, p);
    return p;
  };
  // ---------- Trayectoria: temporadas anteriores (equipo, división, puesto, balance del equipo, partidos y títulos).
  // Las de antes de llegar a tu partida se inventan con un generador propio sembrado con el id del jugador: no gasta
  // CM.rnd, así las simulaciones y repeticiones no cambian. Las reales se apuntan al cerrar cada temporada.
  // Entrada: {s temporada, a edad, t equipo, dv división, pos puesto, w/l victorias/derrotas del equipo, m partidos
  // jugados por él, k/d bajas/muertes, ti [títulos]}.
  CM.HIST_MAX = 10;
  function seeded(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0; return function () { h = (h + 0x6D2B79F5) >>> 0; var t = Math.imul(h ^ (h >>> 15), 1 | h); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // liderazgo inicial (sin gastar CM.rnd): crece con la edad; «Líder nato» empieza más alto y con más techo
  function leadInit(p, bonus) {
    var r = seeded(p.id + '|lead'), born = (p.specials || []).indexOf('leader') >= 0;
    var lim = Math.round(CM.clamp(35 + r() * 55 + (born ? 15 : 0), 25, 100));
    var cur = CM.clamp(8 + (p.age - 16) * 2.2 + (r() - 0.5) * 16 + (born ? 8 : 0) + (bonus || 0), 3, lim);
    p.sk.lead = Math.round(cur * 10) / 10; p.lim.lead = lim; p.prog = p.prog || {}; p.prog.lead = 0;
  }
  CM._leadInit = leadInit;
  function divFor(lv) { var best = 7, bd = 1e9; for (var d = 1; d <= 7; d++) { var x = Math.abs(CM.DIVS[d].lvl - lv); if (x < bd) { bd = x; best = d; } } return best; }
  // endS = última temporada inventada (por defecto la anterior a la actual); noCar = no sumar a la carrera
  function genBackground(S, p, endS, noCar) {
    if (endS == null) endS = S.season - 1;
    var R = seeded(p.id + p.nick), lv = CM.avgSkill(p), debut = 17 + Math.floor(R() * 3) + (lv < 40 ? 1 : 0) - (lv > 60 ? 1 : 0), age0 = p.age - (S.season - endS) + 1;
    var n = Math.min(CM.HIST_MAX, Math.max(0, age0 - debut)), out = [], team = null, stay = 0, cupN = ['Copa del Miércoles', 'Torneo del Sábado', 'Open del Domingo'];
    if (age0 <= 19 && R() < 0.45) n = 0; // muchos jóvenes aún no han jugado como profesionales
    for (var i = n; i >= 1; i--) {
      var age = age0 - i, sk = lv - Math.max(0, 24 - age) * 1.6 + (R() - 0.5) * 6, dv = divFor(sk);
      if (!team || stay <= 0) { team = CM.TEAM_NAMES[Math.floor(R() * CM.TEAM_NAMES.length)]; stay = 1 + Math.floor(R() * 3); } stay--;
      var pos = 1 + Math.floor(R() * 8), w = CM.clamp(Math.round((8 - pos) / 7 * 14 + (R() - 0.5) * 3), 0, 14), m = Math.round((i === n && R() < 0.4 ? 6 : 12) + R() * 6);
      var kf = 1 + (sk - CM.DIVS[dv].lvl) / 40 + (R() - 0.5) * 0.3, k = Math.round(m * 11.6 * Math.max(0.5, kf)), d = Math.round(m * 11.6 * Math.max(0.6, 1 - (sk - CM.DIVS[dv].lvl) / 60 + (R() - 0.5) * 0.2)), ti = []; // ≈11,6 bajas y muertes por partido
      if (pos === 1) ti.push('Campeón de ' + CM.DIVS[dv].n);
      if (R() < 0.09) ti.push(cupN[Math.floor(R() * 3)]);
      out.push({ s: endS + 1 - i, a: age, t: team, dv: dv, pos: pos, w: w, l: 14 - w, m: m, k: k, d: Math.max(1, d), ti: ti });
    }
    if (!noCar) out.forEach(function (e) { p.car.m += e.m; p.car.k += e.k; p.car.d += e.d; p.car.seasons++; p.car.titles += e.ti.length; });
    return out;
  }
  CM._genBackground = genBackground;
  // ¿ha jugado alguna vez un partido oficial?
  CM.debuted = function (p) { return (p.car && p.car.m > 0) || (p.hist || []).some(function (e) { return e.m > 0; }); };
  // último equipo en el que jugó (para «Viene de…»)
  CM.lastClub = function (p) { var h = p.hist || []; return h.length ? h[h.length - 1] : null; };
  CM.titlesOf = function (p) { var t = []; (p.hist || []).forEach(function (e) { (e.ti || []).forEach(function (x) { t.push({ n: x, s: e.s, a: e.a }); }); }); (p.tiS || []).forEach(function (x) { t.push({ n: x, s: null, a: p.age }); }); return t; };
  function autoTalents(p, pts) {
    var order = ['calm', 'resilient', 'focus', 'runner', 'pistols', 'smgs', 'rifles', 'sniper', 'lone', 'hawk', 'trade', 'clutch', 'opening'];
    for (var i = 0; i < pts; i++) {
      var opts = order.filter(function (k) { var T = CM.TALENTS[k]; return p.lvl >= T.req && (p.talents[k] || 0) < T.max; });
      if (!opts.length) { p.tpts += pts - i; return; }
      var k = CM.rnd() < 0.6 ? opts[0] : CM.pick(opts); p.talents[k] = (p.talents[k] || 0) + 1;
    }
  }
  CM.xpNeeded = function (lvl) { return 60 + lvl * 25; };

  CM.salaryOf = function (S, p) {
    var base = 0.8 * CM.totalSkill(p) + 3.5 * p.lvl + 1.5 * ((p.sk && p.sk.lead) || 0) + 20 * (p.fame || 0);
    var m = 1; p.specials.forEach(function (s) { var d = CM.SPECIALS[s]; if (s === 'cheap') m *= 0.8; else if (s === 'greedy') m *= 1.2; else if (d.good === 1) m *= 1.06; else if (d.good === 0) m *= 0.94; });
    var team = 1 + Math.min(0.75, Math.max(0, (S ? S.mp : 0) - 15) / 80);
    return Math.round(base * m * team);
  };
  CM.valueOf = function (p) {
    var ts = CM.totalSkill(p), af = p.age < 18 ? 1.7 : p.age < 21 ? 1.5 : p.age < 24 ? 1.25 : p.age < 28 ? 1 : p.age < 31 ? 0.7 : p.age < 34 ? 0.45 : 0.25;
    var pot = 0; K().forEach(function (k) { pot += Math.max(0, p.lim[k] - p.sk[k]); });
    var v = Math.pow(ts / 100, 2.6) * 900 * af + pot * (p.age < 24 ? 40 : 15) + (p.fame || 0) * 400;
    return Math.round(v / 100) * 100;
  };
  CM.declineStart = function (p) { return p.specials.indexOf('shortlived') >= 0 ? 26 : p.specials.indexOf('longlived') >= 0 ? 30 : 28; };
  // declive diario por edad (puntos; 100 = 1 SP) con la edad ya corregida por «shortlived»/«longlived»: suave hasta 31, después más rápido
  CM.declinePts = function (a) { return a < 28 ? 0 : a <= 31 ? 8 * (a - 27) : a <= 35 ? 32 + 15 * (a - 31) : 92 * Math.pow(1.35, a - 35); };
  // puntos de skill que reparte un partido (antes del factor de rating y edad): los oficiales pesan más que el resto
  CM.MATCH_SP = { official: 40, scrim: 14 };
  // nombres de jugador: letras (con acentos), números, espacio y _ - . ; sin símbolos que puedan romper el HTML
  CM.cleanNick = function (v) { return String(v == null ? '' : v).replace(/[^0-9A-Za-zÀ-ÖØ-öø-ÿ _.\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16); };
  CM.renamePlayer = function (S, id, v) {
    var p = S.players[id], u = S.teams[S.userId]; if (!p || !u || p.teamId !== S.userId) return 'Solo puedes renombrar a jugadores de tu equipo.';
    var n = CM.cleanNick(v); if (n.length < 2) return 'El nombre debe tener entre 2 y 16 caracteres (letras, números, espacio, _ - .).';
    if (n === p.nick) return null;
    if (u.players.some(function (q) { return q !== id && S.players[q] && S.players[q].nick.toLowerCase() === n.toLowerCase(); })) return 'Ya hay otro jugador en tu equipo con ese nombre.';
    var old = p.nick; p.nick = n; msg(S, 'Cambio de nombre', old + ' pasa a llamarse ' + n + '.'); return null;
  };
  CM.retireAge = function (p) { return p.specials.indexOf('shortlived') >= 0 ? 38 : p.specials.indexOf('longlived') >= 0 ? 42 : 40; };

  // instalaciones «virtuales» de los equipos de la IA (como un club normal de esa división)
  CM.aiFacil = function (S) { var d = (S.league && S.league.div) || 7; return { hw: d >= 6 ? 1 : d >= 4 ? 2 : 3, coach: Math.min(5, Math.floor((7 - d) * 0.75)) }; };
  CM.AI_TRAIN = 0.6; // la IA entrena todos los días (×0,6: descansos, salas llenas, sin sesiones ni análisis)
  CM.AI_MATCH = 0.5; // y saca la mitad de progreso de cada partido (sin estadísticas ni analista)
  // progreso por partido de los jugadores de la IA (mismos puntos que los tuyos; sin estadísticas detalladas, se reparte entre las 8 skills)
  function aiMatchSP(S, p, official, won) {
    if (p.academy) return;
    var age = p.age < 25 ? 1.15 : p.age < 30 ? 1 : 0.8, tot = (official ? CM.MATCH_SP.official : CM.MATCH_SP.scrim) * (won ? 1.1 : 0.9) * age * 3 * CM.AI_MATCH;
    K().forEach(function (k) { addSP(p, k, tot / 8); });
  }
  CM._aiMatchSP = aiMatchSP;
  // progreso diario de entrenamiento (puntos; 100 = 1 SP)
  // Concentración (bootcamp): se paga y durante 7 días el primer equipo entrena un 30 % más. En qué gastar el dinero
  // que sobra cuando las salas ya están al máximo. Precio = 3 victorias de liga de tu división.
  CM.BOOT = { days: 7, mult: 1.3, k: 3 };
  CM.bootCost = function (S) { return Math.round(CM.DIVS[S.league.div].win * CM.BOOT.k / 100) * 100; };
  CM.bootOn = function (S) { return !!(S.boot && S.boot.s === S.season && S.day <= S.boot.until); };
  CM.startBoot = function (S) {
    if (CM.bootOn(S)) return 'Ya estás de concentración hasta el día ' + S.boot.until + '.';
    if (S.money < 0) return 'Estás en números rojos.';
    var c = CM.bootCost(S); if (CM.freeMoney(S) < c) return 'Necesitas ' + CM.money(c) + ' libres.';
    expense(S, 'Concentración', c); S.boot = { s: S.season, until: Math.min(SEASON_DAYS, S.day + CM.BOOT.days - 1) };
    msg(S, 'Concentración', 'El equipo se va de concentración hasta el día ' + S.boot.until + ': entrena un ' + Math.round((CM.BOOT.mult - 1) * 100) + ' % más.');
    return null;
  };
  CM.trainPoints = function (S, p, k) {
    var a = p.age, ageAp = a < 18 ? 3 : a <= 23 ? 2 : a <= 28 ? 1.5 : a <= 35 ? 1 : 0;
    var v = p.sk[k], skAp = v < 39 ? 2.5 : v <= 55 ? 1.5 : v < 75 ? 0.75 : v < 90 ? 0.5 : 0;
    var tm = S.teams[p.teamId], F = tm && !tm.user ? CM.aiFacil(S) : null; // la IA no usa tus instalaciones: tiene las suyas según la división
    var coach = p.academy ? 0 : F ? F.coach * 0.5 : (S.staff.coach || 0) * 0.5, hw = p.academy ? 1 : F ? F.hw : (S.rooms.hardware || 1);
    var base = (coach + ageAp + skAp + hw) * 12, boost = 0;
    if (!p.academy && S.analysis && S.analysis.pid === p.id && S.day <= S.analysis.until) boost = ((S.staff.analyst || 0) * 2 + [0, 0, 5, 10][S.rooms.screen || 1]) * 12 * (CM.staffSpec && CM.staffSpec(S, 'analyst') === 'session' ? 1.25 : 1);
    var tot = base + boost;
    if (p.specials.indexOf('prodigy') >= 0) tot *= 1.25;
    if (p.academy) tot *= 0.85;
    if (!p.academy && tm && tm.user && CM.bootOn(S)) tot *= CM.BOOT.mult;
    return tot;
  };
  function addSP(p, k, pts) {
    p.prog[k] = (p.prog[k] || 0) + pts;
    var gained = 0;
    while (p.prog[k] >= 100) {
      p.prog[k] -= 100;
      if (p.sk[k] < p.lim[k]) { p.sk[k] = Math.min(p.lim[k], Math.round((p.sk[k] + 1) * 10) / 10); gained++; }
      else { p.prog[k] = 0; break; }
    }
    return gained;
  }
  CM._addSP = addSP;
  function nextFocus(p) { // el asistente cambia el foco si la skill está al límite
    if (p.sk[p.focus] < p.lim[p.focus]) return;
    var pri = ['aim', 'quick', 'hand', 'det', 'awa', 'gs', 'mov', 'tp'];
    for (var i = 0; i < pri.length; i++) if (p.sk[pri[i]] < p.lim[pri[i]]) { p.focus = pri[i]; return; }
  }

  // ------------------------------------------------------------------ equipos y liga
  function genTeam(S, div, name) {
    var L = CM.DIVS[div].lvl + CM.gauss() * 2.5;
    var t = { id: CM.uid('t'), name: name, tag: name.replace(/[^A-Za-zÁÉÍÓÚÑ0-9 ]/g, '').split(' ').map(function (w) { return w.slice(0, w.length > 4 && name.indexOf(' ') < 0 ? 4 : 2); }).join('').toUpperCase().slice(0, 4), color: CM.pick(CM.TEAM_COLORS), user: false, players: [], lineup: [], div: div };
    for (var i = 0; i < 6; i++) { var p = CM.genPlayer(S, L); p.teamId = t.id; t.players.push(p.id); }
    t.lineup = t.players.slice(0, 5);
    S.teams[t.id] = t; return t;
  }
  function usedTeamNames(S) { var u = {}; for (var id in S.teams) u[S.teams[id].name] = 1; return u; }
  function freshName(S) { var u = usedTeamNames(S), opts = CM.TEAM_NAMES.filter(function (n) { return !u[n]; }); return opts.length ? CM.pick(opts) : 'Clan ' + CM.ri(100, 999); }
  function roundRobin(ids) {
    var n = ids.length, arr = ids.slice(), rounds = [];
    for (var r = 0; r < n - 1; r++) {
      var md = []; for (var i = 0; i < n / 2; i++) { var h = arr[i], a = arr[n - 1 - i]; md.push(r % 2 ? [a, h] : [h, a]); }
      rounds.push(md); arr.splice(1, 0, arr.pop());
    }
    return rounds.concat(rounds.map(function (md) { return md.map(function (x) { return [x[1], x[0]]; }); }));
  }
  function makeLeague(S, div, ids) {
    ids = CM.shuffle(ids.slice());
    var tbl = {}; ids.forEach(function (id) { tbl[id] = { p: 0, w: 0, l: 0, rf: 0, ra: 0, pts: 0 }; });
    S.league = { div: div, teams: ids, fixtures: roundRobin(ids), results: [], table: tbl };
  }
  CM.sortedTable = function (S) {
    var T = S.league.table;
    return S.league.teams.slice().sort(function (a, b) {
      var x = T[a], y = T[b]; return y.pts - x.pts || (y.rf - y.ra) - (x.rf - x.ra) || y.rf - x.rf;
    });
  };
  CM.matchdayOfDay = function (day) { return day % 2 === 0 && day <= SEASON_DAYS ? day / 2 - 1 : -1; };
  CM.userFixture = function (S) {
    var md = CM.matchdayOfDay(S.day); if (md < 0) return null;
    var fx = S.league.fixtures[md]; for (var i = 0; i < fx.length; i++) if (fx[i][0] === S.userId || fx[i][1] === S.userId) return { md: md, i: i, h: fx[i][0], a: fx[i][1] };
    return null;
  };
  CM.matchPending = function (S) { var f = CM.userFixture(S); return f && !(S.league.results[f.md] && S.league.results[f.md][f.i]); };

  CM.teamPlayers = function (S, tid) { return S.teams[tid].players.map(function (id) { return S.players[id]; }).filter(Boolean); };
  CM.lineupPlayers = function (S, tid) {
    var t = S.teams[tid], lu = (t.lineup || []).filter(function (id) { return t.players.indexOf(id) >= 0 && S.players[id] && !S.players[id].academy; });
    var rest = t.players.filter(function (id) { return lu.indexOf(id) < 0 && !S.players[id].academy; }).sort(function (a, b) { return CM.totalSkill(S.players[b]) - CM.totalSkill(S.players[a]); });
    while (lu.length < 5 && rest.length) lu.push(rest.shift());
    t.lineup = lu.slice(0, 5);
    return t.lineup.map(function (id) { return S.players[id]; });
  };

  // ------------------------------------------------------------------ nueva partida
  CM.newGame = function (name, tag, color) {
    var S = {
      v: 2, season: 1, day: 1, money: 60000, used: {}, players: {}, teams: {}, userId: null, league: null,
      staff: { coach: 0, analyst: 0, pr: 1, scout: 1 }, rooms: { hardware: 1, screen: 1, academy: 1, interview: 1 },
      mp: 0, inbox: [], fin: [], wkFin: { inc: {}, exp: {} }, sponsors: [], offers: [], sponsorCd: {}, offersTaken: [], loseStreak: 0, wk: {}, trans: [], tryouts: [], interviews: [], cupReg: {}, cup: null,
      analysis: null, analysisUsed: {}, tac: {}, scrimDay: 0, trophies: [], history: [], lastMatch: null, created: Date.now()
    };
    var div = 7, L = CM.DIVS[div].lvl;
    var u = { id: CM.uid('t'), name: name || 'Mi Clan', tag: (tag || 'CLAN').toUpperCase().slice(0, 5), color: color || '#f0a830', user: true, players: [], lineup: [], div: div };
    S.teams[u.id] = u; S.userId = u.id;
    var ages = [17, 19, 21, 23, 25, 28];
    ages.forEach(function (a, i) { var p = CM.genPlayer(S, L - 2 + (i === 2 ? 4 : 0), a, { fame: 0 }); p.teamId = u.id; p.ctr = 1 + i % 3; u.players.push(p.id); K().forEach(function (k) { p.revealed[k] = 1; }); });
    u.lineup = u.players.slice().sort(function (a, b) { return CM.totalSkill(S.players[b]) - CM.totalSkill(S.players[a]); }).slice(0, 5);
    var ids = [u.id]; for (var i = 0; i < 7; i++) ids.push(genTeam(S, div, freshName(S)).id);
    makeLeague(S, div, ids);
    refreshTransfers(S, true); refreshTryouts(S); refreshOffers(S, 0); newMissionsWeek(S);
    msg(S, '¡Bienvenido, mánager!', 'Has fundado ' + u.name + ' en la división ' + CM.DIVS[div].n + '. Entrena a tus jugadores, ficha talento y asciende hasta la Master. Los partidos de liga se juegan los días pares.');
    return S;
  };

  function msg(S, t, x) { S.inbox.unshift({ s: S.season, d: S.day, t: t, x: x }); if (S.inbox.length > 60) S.inbox.length = 60; }
  CM.msg = msg;
  function income(S, cat, v) { S.money += v; S.wkFin.inc[cat] = (S.wkFin.inc[cat] || 0) + v; }
  function expense(S, cat, v) { S.money -= v; S.wkFin.exp[cat] = (S.wkFin.exp[cat] || 0) + v; }
  CM.income = income; CM.expense = expense;
  CM.mediaLevel = function (S) { var l = 0; CM.MEDIA.forEach(function (m, i) { if (S.mp >= m.mp) l = i; }); return l; };
  // prestigio del club (0–12): división (Hierro 0 … Master 6) + nivel de medios (0–6). Atrae mejores prospectos y mejor personal.
  CM.clubPrestige = function (S) { return (7 - ((S.league && S.league.div) || 7)) + CM.mediaLevel(S); };
  CM.staffMaxLvl = function (S) { return Math.min(5, 2 + Math.floor(CM.clubPrestige(S) / 3)); };

  // ------------------------------------------------------------------ partido del usuario
  // mapa de cada partido, sin guardarlo: la liga cambia de mapa cada jornada, el torneo cada ronda y el PCW cada día
  CM.mapFor = function (S, kind, k) {
    var P = CM.MAP_POOL, n = P.length, h = kind === 'league' ? S.season * 7 + (k || 0) : kind === 'cup' ? S.season * 11 + S.day * 3 + (k || 0) : S.season * 13 + S.day;
    return P[((h % n) + n) % n];
  };
  // mapa del partido que toca ahora al usuario (liga, torneo o PCW)
  CM.matchMapId = function (S, kind) {
    if (kind === 'league') { var fx = CM.userFixture(S); return CM.mapFor(S, 'league', fx ? fx.md : 0); }
    if (kind === 'cup') { var cm = CM.cupMatch(S); return CM.mapFor(S, 'cup', cm ? cm.r : 0); }
    return CM.mapFor(S, 'scrim');
  };
  // tácticas del usuario para un mapa (se crean las de serie la primera vez; la política económica se copia de Medina)
  CM.userTac = function (S, mapId) {
    mapId = CM.MAPS[mapId] ? mapId : 'dust2'; S.tac = S.tac || {};
    if (!S.tac[mapId]) { var t = defaultTac(mapId), d2 = S.tac.dust2; if (d2 && mapId !== 'dust2') { t.eco = d2.eco || 'normal'; if (d2.ecoTh) t.ecoTh = cloneTac(d2.ecoTh); } S.tac[mapId] = t; }
    return S.tac[mapId];
  };
  CM.teamForMatch = function (S, tid, mapId) {
    var t = S.teams[tid], pl = CM.lineupPlayers(S, tid);
    var tac = t.user ? CM.userTac(S, mapId || 'dust2') : { eco: 'normal' };
    return { id: t.id, name: t.name, tag: t.tag, color: t.color, user: !!t.user, players: pl, tac: t.user ? cloneTac(tac) : {} };
  };
  function defaultTac(mapId) { var p = CM.presetPlans(CM.MAPS[mapId] || CM.MAPS.dust2); return { T: p.T, CT: p.CT, eco: 'normal' }; }
  CM.defaultTac = defaultTac;
  function cloneTac(t) { return JSON.parse(JSON.stringify(t)); }
  CM.createMatch = function (S, homeId, awayId, mapId) {
    mapId = CM.MAPS[mapId] ? mapId : 'dust2';
    return new CM.Match({ map: CM.MAPS[mapId], teams: [CM.teamForMatch(S, homeId, mapId), CM.teamForMatch(S, awayId, mapId)] });
  };

  // aplica los efectos de un partido terminado (oficial o scrim)
  CM.applyMatch = function (S, M, kind) {
    // los torneos cuentan como oficiales (experiencia, fama, misiones) pero sin dinero por victoria ni tabla
    var league = kind === 'league', official = league || kind === 'cup', ut = M.teams[0].user ? 0 : 1, won = M.winner === ut, mvp = null, best = -1;
    M.teams.forEach(function (tm) { tm.players.forEach(function (p) { var r = M.rating(p.id); if (r > best) { best = r; mvp = p; } }); });
    M.teams.forEach(function (tm, ti) {
      tm.players.forEach(function (p, pos) {
        var st = M.stats[p.id], r = M.rating(p.id);
        if (official) {
          p.ss.m++; p.ss.k += st.k; p.ss.d += st.d; p.ss.a += st.a; p.ss.rt += r; if (p === mvp) p.ss.mvp++;
          p.car.m++; p.car.k += st.k; p.car.d += st.d;
        }
        var xpT = p.age < 25 ? [30, 10] : p.age < 30 ? [26, 8] : p.age < 37 ? [22, 6] : [12, 4], xp = official ? xpT[0] : xpT[1];
        if (p.specials.indexOf('fastlearner') >= 0) xp *= 1.25; if (p.specials.indexOf('slowlearner') >= 0) xp *= 0.75;
        gainXP(S, p, xp);
        // jugar también hace mejorar: puntos de skill según lo que hizo en el partido (solo tus jugadores)
        if (!p.academy) { // tus jugadores y los de la IA progresan igual al jugar
          var base = (official ? CM.MATCH_SP.official : CM.MATCH_SP.scrim) * (tm.user ? 1 : CM.AI_MATCH) * CM.clamp(r, 0.6, 1.6), age = p.age < 25 ? 1.15 : p.age < 30 ? 1 : 0.8;
          var by = { aim: 1 + st.k * 0.12, hand: 0.6 + st.hs * 0.15, quick: 0.6 + st.fk * 0.5, det: 0.6 + st.cl * 0.8, tp: 0.6 + st.a * 0.25 + (st.kast || 0) * 0.02, awa: 0.6, gs: 0.6 + (st.pl + st.df) * 0.4, mov: 0.6 + st.k * 0.05 }, tot = 0, kk;
          for (kk in by) tot += by[kk];
          for (kk in by) addSP(p, kk, base * age * by[kk] / tot * 3);
        }
        if (pos === 0) { // el líder gana liderazgo (cada punto cuesta la mitad que una skill normal)
          var lx = (official ? CM.LEAD_SP.official : CM.LEAD_SP.scrim) / CM.LEAD_SP.cost; if (p.specials.indexOf('leader') >= 0) lx *= 1.25;
          var lb = Math.floor(p.sk.lead || 0); addSP(p, 'lead', lx);
          if (tm.user && Math.floor(p.sk.lead) > lb && Math.floor(p.sk.lead) % 5 === 0) msg(S, 'Liderazgo', p.nick + ' llega a ' + Math.floor(p.sk.lead) + ' de liderazgo.');
        }
        if (official) {
          p.fame = Math.round(((p.fame || 0) + 0.25 + (p === mvp ? 1 : 0)) * 100) / 100;
          var ppg = 10; if (p.specials.indexOf('loyal') >= 0) ppg *= 1.25; if (p.specials.indexOf('antisocial') >= 0) ppg *= 0.8;
          var before = CM.heartOf(p.pp); p.pp += ppg; var after = CM.heartOf(p.pp);
          if (tm.user && after && after !== before) msg(S, after.n, p.nick + ' siente los colores: +' + (after.b * 100) + '% a sus skills.');
        }
      });
    });
    if (kind === 'scrim') { S.wk.scrims = (S.wk.scrims || 0) + 1; S.scrimOpp = M.teams[1 - ut].id; }
    if (official) {
      var kills = 0; M.teams[ut].players.forEach(function (p) { kills += M.stats[p.id].k; });
      S.wk.kills = (S.wk.kills || 0) + kills; S.wk.winRounds = (S.wk.winRounds || 0) + M.score[ut];
      if (won) { S.wk.winMatches = (S.wk.winMatches || 0) + 1; S.mp += league ? 3 : 1; if (league) income(S, 'Premios de liga', CM.DIVS[S.league.div].win); }
      else S.mp += league ? 0.5 : 0;
      if (league) S.loseStreak = won ? 0 : (S.loseStreak || 0) + 1;
      // eventos
      CM.EVENTS.forEach(function (e) {
        var p = CM.pick(M.teams[ut].players);
        if ((e.cond === 'win' && won) || (e.cond === 'loss' && !won) || (e.cond === 'mvp' && mvp && M.teams[ut].players.indexOf(mvp) >= 0 && (p = mvp))) {
          if (CM.rnd() < e.p) { if (e.money > 0) income(S, 'Eventos', e.money); else if (e.money < 0) expense(S, 'Multas', -e.money); S.mp += e.mp; msg(S, e.t, e.txt.replace('{n}', p.nick)); }
        }
      });
      // análisis de rendimiento (analista)
      if (S.staff.analyst > 0) {
        var cand = M.teams[ut].players.filter(function (p) { return K().some(function (k) { return p.sk[k] < p.lim[k]; }); });
        if (cand.length) { var q = CM.pick(cand), ks = K().filter(function (k) { return q.sk[k] < q.lim[k]; }), kk = CM.pick(ks); var g = addSP(q, kk, S.staff.analyst * 20 * (CM.staffSpec && CM.staffSpec(S, 'analyst') === 'demo' ? 1.25 : 1)); if (g) msg(S, 'Revisión del analista', q.nick + ' mejora ' + CM.SKILLS.filter(function (s) { return s.k === kk; })[0].n + ' tras revisar el partido.'); }
      }
    }
    CM.recordTacStats(S, M);
    if (CM.clubAfterMatch) CM.clubAfterMatch(S, M, kind);
    checkMissions(S);
    return { won: won, mvp: mvp, best: best };
  };
  // estadísticas de tus tácticas (todas las rondas jugadas, oficiales y scrims): S.tacStats[mapa][lado][idPlan] = {r rondas, w ganadas, pl plantes}
  CM.recordTacStats = function (S, M) {
    var ut = M.teams[0].user ? 0 : M.teams[1].user ? 1 : -1; if (ut < 0) return;
    var mp = M.def.id, ts = S.tacStats = S.tacStats || {}; ts[mp] = ts[mp] || { T: {}, CT: {} };
    (M.history || []).forEach(function (h) {
      var side = h.tI === ut ? 'T' : 'CT', id = side === 'T' ? h.planTid : h.planCid; if (!id) return;
      var o = ts[mp][side][id] = ts[mp][side][id] || { r: 0, w: 0, pl: 0 };
      o.r++; if (h.w === ut) o.w++; if (h.planted) o.pl++;
    });
  };
  CM.tacStat = function (S, mapId, side, id) { var t = S.tacStats && S.tacStats[mapId] && S.tacStats[mapId][side]; return (t && t[id]) || null; };
  function sanitizeTacStats(d) {
    var out = {}, src = d.tacStats && typeof d.tacStats === 'object' ? d.tacStats : {};
    Object.keys(src).forEach(function (mp) {
      if (!CM.MAPS[mp] || !src[mp] || typeof src[mp] !== 'object') return; out[mp] = { T: {}, CT: {} };
      ['T', 'CT'].forEach(function (side) {
        var o = src[mp][side]; if (!o || typeof o !== 'object') return;
        Object.keys(o).slice(0, 60).forEach(function (id) {
          var x = o[id]; if (!x || typeof x !== 'object' || !/^[\w-]{1,40}$/.test(id)) return;
          var r = CM.clamp(Math.round(+x.r) || 0, 0, 1e6);
          out[mp][side][id] = { r: r, w: CM.clamp(Math.round(+x.w) || 0, 0, r), pl: CM.clamp(Math.round(+x.pl) || 0, 0, r) };
        });
      });
    });
    d.tacStats = out;
  }
  function gainXP(S, p, xp) {
    p.xp += xp;
    while (p.xp >= CM.xpNeeded(p.lvl)) { p.xp -= CM.xpNeeded(p.lvl); p.lvl++; p.tpts++; if (S.players[p.id] && S.teams[p.teamId] && S.teams[p.teamId].user) msg(S, 'Subida de nivel', p.nick + ' alcanza el nivel ' + p.lvl + ' y gana un punto de talento.'); else autoTalents(p, p.tpts), p.tpts = 0; }
  }
  CM._gainXP = gainXP;
  CM.buyTalent = function (S, p, k) {
    var T = CM.TALENTS[k]; if (!T || p.tpts < 1 || p.lvl < T.req || (p.talents[k] || 0) >= T.max) return false;
    p.talents[k] = (p.talents[k] || 0) + 1; p.tpts--; return true;
  };

  // registra el partido del usuario en la liga
  CM.recordLeagueMatch = function (S, fx, M) {
    var sH = M.score[0], sA = M.score[1];
    S.league.results[fx.md] = S.league.results[fx.md] || [];
    S.league.results[fx.md][fx.i] = { h: fx.h, a: fx.a, sh: sH, sa: sA, map: M.def.id, user: true };
    tableAdd(S, fx.h, fx.a, sH, sA);
    var ut = M.teams[0].user ? 0 : 1, opp = S.teams[M.teams[1 - ut].id];
    S.lastMatch = { s: S.season, d: S.day, opp: opp.name, us: M.score[ut], them: M.score[1 - ut], map: M.def.name };
    S.history.unshift(S.lastMatch); if (S.history.length > 40) S.history.length = 40;
  };
  function tableAdd(S, h, a, sh, sa) {
    var T = S.league.table, H = T[h], A = T[a];
    H.p++; A.p++; H.rf += sh; H.ra += sa; A.rf += sa; A.ra += sh;
    if (sh > sa) { H.w++; A.l++; H.pts += 3; } else { A.w++; H.l++; A.pts += 3; }
  }
  function simOtherMatches(S, md) {
    var fx = S.league.fixtures[md]; S.league.results[md] = S.league.results[md] || [];
    fx.forEach(function (f, i) {
      if (S.league.results[md][i]) return;
      var sc = CM.quickMatch(CM.lineupPlayers(S, f[0]), CM.lineupPlayers(S, f[1]));
      S.league.results[md][i] = { h: f[0], a: f[1], sh: sc[0], sa: sc[1], map: CM.mapFor(S, 'league', md) };
      tableAdd(S, f[0], f[1], sc[0], sc[1]);
      // XP y corazones para la IA
      [f[0], f[1]].forEach(function (tid, j) { var won = (sc[0] > sc[1]) === (j === 0); CM.lineupPlayers(S, tid).forEach(function (p) { gainXP(S, p, p.age < 25 ? 30 : 24); p.pp += 10; p.ss.m++; p.car.m++; aiMatchSP(S, p, true, won); }); });
    });
  }

  // ------------------------------------------------------------------ avanzar día
  // ingresos de un día de stream: 60 € fijos (donaciones y suscripciones) + 0,6 € por espectador; los espectadores crecen con la fama
  CM.streamViewers = function (S, p) { return Math.round(((p.fame || 0) * 30 + 40) * (p.specials.indexOf('entertaining') >= 0 ? 1.2 : 1) * (1 + CM.mediaLevel(S) * 0.05)); };
  CM.streamMoney = function (S, p) { return Math.round((60 + CM.streamViewers(S, p) * 0.6) * (CM.staffSpec && CM.staffSpec(S, 'pr') === 'social' ? 1.15 : 1)); };
  // dinero libre: el saldo menos lo comprometido en pujas que vas ganando (se paga al cerrar la subasta)
  CM.committed = function (S) { var c = 0; (S.trans || []).forEach(function (a) { if (a.bidder === 'user' && a.seller !== 'user') c += a.bid; }); return c; };
  CM.freeMoney = function (S) { return S.money - CM.committed(S); };
  CM.RED = { formFrom: 3, warn: 14, force: 21 };
  // números rojos: cada día en negativo cuenta; desde el 3.º la plantilla cobra tarde y pierde forma;
  // a los 14 días aviso de la directiva y a los 21 venta forzosa del jugador más valioso (o despido del personal más caro)
  function redDay(S) {
    if (S.money >= 0) { if (S.red) msg(S, 'Saldo positivo', 'Has salido de los números rojos. Se acabaron las restricciones.'); S.red = 0; return; }
    S.red = (S.red || 0) + 1;
    var u = S.teams[S.userId];
    if (S.red === 1) msg(S, 'Números rojos', 'Tu saldo es negativo (' + CM.money(S.money) + '). Mientras siga así no puedes fichar, construir ni contratar personal. Desde el 3.er día los jugadores cobran tarde y pierden forma; a los ' + CM.RED.force + ' días la directiva venderá a tu jugador más valioso.');
    if (S.red >= CM.RED.formFrom) u.players.forEach(function (id) { var q = S.players[id]; if (q && !q.academy && q.fm != null) q.fm = CM.clamp(q.fm - 1, 0, 100); });
    if (S.red === CM.RED.warn) msg(S, 'Aviso de la directiva', 'Llevas ' + S.red + ' días en números rojos. Si en ' + (CM.RED.force - CM.RED.warn) + ' días sigues en negativo, se venderá a tu jugador más valioso.');
    if (S.red >= CM.RED.force) {
      var first = CM.teamPlayers(S, S.userId).filter(function (q) { return !q.academy; }), acad = CM.teamPlayers(S, S.userId).filter(function (q) { return q.academy; });
      var pool = first.length > 5 ? first : acad;
      if (pool.length) {
        var best = pool.slice().sort(function (a, b) { return CM.valueOf(b) - CM.valueOf(a); })[0], v = Math.round(CM.valueOf(best) * 0.7);
        (S.trans || []).slice().forEach(function (a) { if (a.pid === best.id) S.trans.splice(S.trans.indexOf(a), 1); });
        removeFromTeam(S, best); delete S.players[best.id]; income(S, 'Traspasos', v);
        msg(S, 'Venta forzosa', 'La directiva ha vendido a ' + best.nick + ' por ' + CM.money(v) + ' (70 % de su valor) para cubrir la deuda.');
      } else {
        var ks = Object.keys(S.staff).filter(function (k) { return S.staff[k] > 0 && CM.STAFF[k] && CM.STAFF[k].wage; }).sort(function (a, b) { return CM.STAFF[b].wage[S.staff[b]] - CM.STAFF[a].wage[S.staff[a]]; });
        if (ks.length) { var k0 = ks[0]; S.staff[k0] = 0; if (k0 === 'pr') CM.onPrChanged(S); msg(S, 'Recorte de personal', 'La directiva ha despedido a tu ' + CM.STAFF[k0].n.toLowerCase() + ' para recortar gastos (sin indemnización).'); }
      }
      S.red = CM.RED.warn; // si sigue en rojo, otra semana de margen antes de la siguiente medida
    }
  }
  CM._redDay = redDay;

  CM.advanceDay = function (S) {
    if (CM.matchPending(S)) return { blocked: 'Juega primero el partido de hoy.' };
    if (CM.schedTick) CM.schedTick(S, Infinity); // lo programado para hoy que aún esperaba su hora se juega al cerrar el día
    var md = CM.matchdayOfDay(S.day);
    if (md >= 0) simOtherMatches(S, md);
    autoCup(S);
    var report = { gained: [] };
    var u = S.teams[S.userId];
    // entrenamiento / stream del equipo del usuario
    u.players.forEach(function (id) {
      var p = S.players[id]; if (!p) return;
      if (p.academy) {
        var pts = CM.trainPoints(S, p, p.focus); var g = addSP(p, p.focus, pts); if (g) report.gained.push([p.nick, p.focus, g]); nextFocus(p); return;
      }
      if (p.act === 'stream') {
        var viewers = Math.round(((p.fame || 0) * 30 + 40) * (p.specials.indexOf('entertaining') >= 0 ? 1.2 : 1) * (1 + CM.mediaLevel(S) * 0.05));
        var money = CM.streamMoney(S, p); income(S, 'Streaming', money);
        p.fame = Math.round(((p.fame || 0) + 0.15) * 100) / 100; if (S.wk.sd !== S.day) { S.wk.sd = S.day; S.wk.streams = (S.wk.streams || 0) + 1; }
        if (CM.rnd() < 0.04) { var e = CM.EVENTS[CM.rnd() < 0.5 ? 0 : 1]; if (e.money) income(S, 'Eventos', e.money); S.mp += e.mp; msg(S, e.t, e.txt.replace('{n}', p.nick)); }
        return;
      }
      // entrenamiento en las salas del club (energía, intensidad, sobrecargas: club.js)
      var f0 = p.focus, g2 = CM.clubTrainDay(S, p, report);
      if (g2) { report.gained.push([p.nick, f0, g2]); S.wk.gainSP = (S.wk.gainSP || 0) + g2; }
    });
    CM.clubRecoverDay(S);
    // IA: entrenamiento diario (instalaciones según la división, CM.aiFacil)
    for (var id in S.players) {
      var q = S.players[id], team = S.teams[q.teamId];
      if (!team || team.user) continue;
      if (q.academy) continue;
      // entrena cada día una skill (la suya mientras no llegue al límite), como un usuario en Normal
      if (!q.focus || !(q.sk[q.focus] < q.lim[q.focus])) { var ks = K().filter(function (k) { return q.sk[k] < q.lim[k]; }); q.focus = ks.length ? CM.pick(ks) : q.focus; }
      if (q.focus && q.sk[q.focus] < q.lim[q.focus]) addSP(q, q.focus, CM.trainPoints(S, q, q.focus) * CM.AI_TRAIN);
    }
    // declive por edad (todos los jugadores con equipo o en la lista)
    for (id in S.players) {
      var p2 = S.players[id], ds = CM.declineStart(p2);
      if (p2.age >= ds) {
        var a = p2.age - (ds - 28), pts3 = CM.declinePts(a);
        if (p2.specials.indexOf('tryhard') >= 0) pts3 *= 1.25;
        var k2 = CM.pick(K()); p2.prog[k2] = (p2.prog[k2] || 0) - pts3;
        while (p2.prog[k2] <= -100) { p2.prog[k2] += 100; p2.sk[k2] = Math.max(1, Math.round((p2.sk[k2] - 1) * 10) / 10); }
      }
    }
    // cumpleaños
    for (id in S.players) {
      var p3 = S.players[id];
      if (p3.bday === S.day) {
        p3.age++;
        if (p3.academy || p3.age <= 20) { p3.limPts = (p3.limPts || 0) + 1; }
        var ut = S.teams[p3.teamId];
        if (ut && ut.user) msg(S, 'Cumpleaños', p3.nick + ' cumple ' + p3.age + ' años.' + (p3.age <= 20 ? ' Tiene un punto de límite para asignar.' : ''));
        if (p3.age >= CM.retireAge(p3)) retire(S, p3);
        else if (p3.academy && p3.age >= 20) { p3.gradDeadline = S.day + 14 + (S.day + 14 > SEASON_DAYS ? -SEASON_DAYS : 0); if (ut && ut.user) msg(S, 'Graduación', p3.nick + ' cumple 20: súbelo al primer equipo en 14 días o saldrá a la lista de transferibles.'); }
      }
    }
    // academia: plazo de graduación
    u.players.slice().forEach(function (id2) { var p4 = S.players[id2]; if (p4 && p4.academy && p4.age >= 20 && p4.gradDeadline === S.day) { var v = Math.round(CM.valueOf(p4) * 0.7); removeFromTeam(S, p4); delete S.players[p4.id]; income(S, 'Traspasos', v); msg(S, 'Venta automática', p4.nick + ' no fue graduado y se vendió por ' + CM.money(v) + '.'); } });
    // entrevistas
    CM.interviewTick(S, Date.now());
    // subastas (y reponer la lista para que nunca se quede vacía)
    resolveAuctions(S);
    (S.trans || []).forEach(function (a) {
      if (a.bidder === 'user' && a.seller !== 'user' && a.end === S.day + 1 && S.money < CM.committed(S)) msg(S, 'Te falta dinero', 'Mañana cierra la subasta de ' + ((S.players[a.pid] || {}).nick || '?') + ' y vas ganando con ' + CM.money(a.bid) + ', pero solo tienes ' + CM.money(S.money) + '. Si no llegas, el fichaje se cae.');
    });
    if (S.trans.filter(function (a) { return a.seller !== 'user'; }).length < 8) refreshTransfers(S);
    // análisis
    if (S.analysis && S.day >= S.analysis.until) { msg(S, 'Análisis terminado', 'La sesión de análisis de ' + (S.players[S.analysis.pid] || { nick: '?' }).nick + ' ha terminado.'); S.analysis = null; }
    // fin de semana
    checkMissions(S);
    if (S.day % 7 === 0) weekly(S);
    checkMissions(S);
    redDay(S);
    aiPcws(S);
    S.day++;
    if (S.day === SEASON_DAYS - 6) contractsWarn(S);
    if (S.day > SEASON_DAYS) endSeason(S);
    startCup(S);
    return report;
  };

  function retire(S, p) {
    var t = S.teams[p.teamId];
    if (t && t.user) msg(S, 'Retirada', p.nick + ' se retira a los ' + p.age + ' años. Carrera: ' + p.car.m + ' partidos, ' + p.car.k + ' bajas.');
    removeFromTeam(S, p);
    if (t && !t.user) { var np = CM.genPlayer(S, CM.DIVS[t.div].lvl, CM.ri(18, 24)); np.teamId = t.id; t.players.push(np.id); }
    delete S.players[p.id];
    if (t && t.user && CM.teamPlayers(S, t.id).filter(function (x) { return !x.academy; }).length < 5) {
      var w = CM.genPlayer(S, CM.DIVS[S.league.div].lvl - 10, CM.ri(18, 22)); w.teamId = t.id; t.players.push(w.id); K().forEach(function (k) { w.revealed[k] = 1; });
      msg(S, 'Refuerzo de emergencia', 'Con menos de 5 jugadores, se ha unido ' + w.nick + ' (nivel bajo).');
    }
  }
  // ------------------------------------------------------------------ contratos (solo tu equipo)
  // p.ctr = última temporada del contrato. En esa temporada se puede renovar 2 más pagando una prima; si no, al acabarla
  // el jugador se va libre (salvo que te quedes con menos de 5: entonces renueva 1 temporada y cobra la prima igual).
  CM.CTR = { years: 2, weeks: 2 };
  CM.ctrEnd = function (S, p) { return typeof p.ctr === 'number' ? p.ctr : S.season + 1; };
  CM.ctrExpiring = function (S, p) { return !!p && p.teamId === S.userId && !p.academy && CM.ctrEnd(S, p) <= S.season; };
  // prima de renovación: 2 semanas de sueldo (media temporada), más si el jugador está muy por encima de tu división (pide más)
  CM.renewCost = function (S, p) {
    var over = Math.max(0, (CM.avgSkill(p) - CM.DIVS[S.league.div].lvl) / 25);
    return Math.round(CM.salaryOf(S, p) * CM.CTR.weeks * (1 + over) / 100) * 100;
  };
  CM.renewPlayer = function (S, pid) {
    var p = S.players[pid];
    if (!p || p.teamId !== S.userId || p.academy) return 'Solo puedes renovar a jugadores de tu primer equipo.';
    if (!CM.ctrExpiring(S, p)) return 'Su contrato aún no acaba: se renueva en su última temporada.';
    if (S.money < 0) return 'Estás en números rojos.';
    var c = CM.renewCost(S, p); if (CM.freeMoney(S) < c) return 'Necesitas ' + CM.money(c) + ' libres para la prima de renovación.';
    expense(S, 'Renovaciones', c); p.ctr = S.season + CM.CTR.years;
    msg(S, 'Renovación', p.nick + ' renueva hasta el final de la temporada ' + p.ctr + ' (prima de ' + CM.money(c) + ').');
    return null;
  };
  function contractsEnd(S) {
    var fp = CM.teamPlayers(S, S.userId).filter(function (p) { return !p.academy; });
    var exp = fp.filter(function (p) { return CM.ctrExpiring(S, p); }).sort(function (a, b) { return CM.avgSkill(b) - CM.avgSkill(a); });
    var left = fp.length, gone = [], kept = [];
    exp.forEach(function (p) {
      if (left - 1 < 5) { var c = CM.renewCost(S, p); expense(S, 'Renovaciones', c); p.ctr = S.season + CM.CTR.years; kept.push(p.nick + ' (' + CM.money(c) + ')'); return; }
      left--; gone.push(p.nick); removeFromTeam(S, p); delete S.players[p.id];
      if (S.sess) delete S.sess[p.id]; S.trans = (S.trans || []).filter(function (a) { return a.pid !== p.id; }); if (S.analysis && S.analysis.pid === p.id) S.analysis = null;
    });
    if (gone.length) msg(S, 'Fin de contrato', gone.join(', ') + (gone.length > 1 ? ' se van' : ' se va') + ' libre' + (gone.length > 1 ? 's' : '') + ': no renovaste a tiempo.');
    if (kept.length) msg(S, 'Renovación obligada', 'Para no quedarte sin 5 jugadores renuevan ' + CM.CTR.years + ' temporadas cobrando la prima: ' + kept.join(', ') + '.');
  }
  function contractsWarn(S) {
    var exp = CM.teamPlayers(S, S.userId).filter(function (p) { return CM.ctrExpiring(S, p); });
    if (exp.length) msg(S, 'Contratos que acaban', exp.map(function (p) { return p.nick + ' (' + CM.money(CM.renewCost(S, p)) + ')'; }).join(', ') + ': renuévalos desde su ficha antes del día ' + SEASON_DAYS + ' o se irán libres.');
  }
  function removeFromTeam(S, p) {
    var t = S.teams[p.teamId]; if (!t) return;
    t.players = t.players.filter(function (x) { return x !== p.id; }); t.lineup = (t.lineup || []).filter(function (x) { return x !== p.id; });
    p.teamId = null;
  }
  CM.removeFromTeam = removeFromTeam;

  function weekly(S) {
    var u = S.teams[S.userId], sal = 0;
    u.players.forEach(function (id) { var p = S.players[id]; if (p && !p.academy) sal += CM.salaryOf(S, p); });
    expense(S, 'Salarios', sal);
    var st = 0; for (var k in S.staff) st += CM.STAFF[k].wage[S.staff[k] || 0]; if (st) expense(S, 'Staff', st);
    var up = 0; for (k in S.rooms) up += (CM.ROOMS[k].upkeep[S.rooms[k]] || 0); if (up) expense(S, 'Mantenimiento', up);
    var cu = CM.clubUpkeep ? CM.clubUpkeep(S) : 0; if (cu) expense(S, 'Salas de entrenamiento', cu);
    if (CM.refreshStaffCandidates) CM.refreshStaffCandidates(S);
    sponsorWeekly(S);
    // puntos de medios por fama
    var fame = 0; CM.lineupPlayers(S, S.userId).forEach(function (p) { fame += p.fame || 0; }); S.mp += fame / 25;
    S.fin.push({ s: S.season, w: Math.ceil(S.day / 7), inc: S.wkFin.inc, exp: S.wkFin.exp, bal: S.money });
    if (S.fin.length > 30) S.fin.shift();
    S.wkFin = { inc: {}, exp: {} };
    refreshTransfers(S); refreshTryouts(S); refreshOffers(S, Math.floor(S.day / 7)); newMissionsWeek(S);
  }

  // ------------------------------------------------------------------ patrocinadores y misiones
  var MAX_SPONSORS = 3, PAYDAYS = Math.floor(SEASON_DAYS / 7), FAIL_LIMIT = 3, LOSE_LIMIT = 4, COOLDOWN_CANCEL = 21, COOLDOWN_DROP = 28;
  function absDay(S) { return (S.season - 1) * SEASON_DAYS + S.day; }
  function seedRng(str) {
    var h = 2166136261; str = String(str); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    var a = h >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function paydaysLeft(S) { return Math.max(0, PAYDAYS - Math.floor((S.day - 1) / 7)); }
  function maxFee(S, lvl, div) { return Math.round(CM.MEDIA[lvl].fee * 1.25 * (1 + 5 * 0.08) * CM.DIVS[div].sponsor / 50) * 50 + 50; }
  // Las ofertas son DETERMINISTAS por (partida, temporada, semana): subir/bajar el nivel de RR. PP. no permite "re-tirar" el sorteo.
  // Cada hueco (0..5) tiene su marca y condiciones fijas; el nivel de RR. PP. solo decide cuántos huecos ves y mejora la cuota.
  function refreshOffers(S, wk) {
    if (wk != null) { S.offerWk = wk; S.offersTaken = []; }
    var w = S.offerWk == null ? Math.floor((S.day - 1) / 7) : S.offerWk; S.offers = [];
    var pr = S.staff.pr || 0; if (!pr || w < 0 || w >= PAYDAYS) return;
    var lvl = CM.mediaLevel(S), D = CM.DIVS[S.league.div], rem = PAYDAYS - w;
    var rng = seedRng('off|' + S.created + '|' + S.season + '|' + w);
    var names = CM.SPONSOR_NAMES.slice(), i, j, t;
    for (i = names.length - 1; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = names[i]; names[i] = names[j]; names[j] = t; }
    var slots = [];
    for (i = 0; i < 6; i++) slots.push({ f: 0.75 + rng() * 0.5, wk: Math.min(2, rem) + Math.floor(rng() * (rem - Math.min(2, rem) + 1)) });
    var used = {}, cd = S.sponsorCd || {}, now = absDay(S), taken = S.offersTaken || [];
    S.sponsors.forEach(function (s) { used[s.name] = 1; });
    for (i = 0; i < pr + 1 && i < 6; i++) {
      var id = 'o' + S.season + '-' + w + '-' + i, n = names[i];
      if (used[n] || taken.indexOf(id) >= 0 || (cd[n] || 0) > now) continue;
      S.offers.push({ id: id, name: n, fee: Math.round(CM.MEDIA[lvl].fee * slots[i].f * (1 + pr * 0.08) * D.sponsor / 50) * 50, weeks: slots[i].wk, s: S.season, exp: (w + 1) * 7 });
    }
  }
  CM.refreshOffers = refreshOffers;
  // penalización por rescindir: 2× (queda 1 semana), 2,5× (2) o 3× (3 o más) la cuota semanal
  CM.sponsorPenalty = function (sp) {
    var l = CM.clamp(Math.round(+sp.left || 1), 1, 12), m = l >= 3 ? 3 : l === 2 ? 2.5 : 2;
    return Math.round(sp.fee * m / 50) * 50;
  };
  CM.sponsorCooldown = function (S, name) { var c = ((S.sponsorCd || {})[name] || 0) - absDay(S); return c > 0 ? c : 0; };
  CM.signSponsor = function (S, oid) {
    if (!S.staff.pr) return 'Necesitas un responsable de relaciones públicas.';
    if (S.sponsors.length >= MAX_SPONSORS) return 'Máximo 3 patrocinadores a la vez.';
    var o = S.offers.filter(function (x) { return x.id === oid; })[0]; if (!o) return 'Oferta no disponible.';
    if (o.s !== S.season || S.day > o.exp) { refreshOffers(S); return 'La oferta ha caducado.'; }
    if ((S.loseStreak || 0) >= LOSE_LIMIT) return 'Nadie quiere firmar con un club en plena racha de derrotas.';
    if (S.sponsors.some(function (x) { return x.name === o.name; })) return 'Ya tienes contrato con ' + o.name + '.';
    var cdn = CM.sponsorCooldown(S, o.name); if (cdn) return o.name + ' no volverá a negociar contigo durante ' + cdn + ' días.';
    var left = Math.min(Math.max(1, Math.round(o.weeks) || 1), paydaysLeft(S)); if (left < 1) return 'La oferta ha caducado.';
    var sp = { id: o.id, name: o.name, fee: o.fee, weeks: left, left: left, s: S.season, d: S.day, paid: 0, fails: 0 };
    sp.missions = genMissions(S, sp);
    S.offers = S.offers.filter(function (x) { return x !== o; }); (S.offersTaken = S.offersTaken || []).push(o.id); S.sponsors.push(sp);
    msg(S, 'Nuevo patrocinador', o.name + ' paga ' + CM.money(o.fee) + '/semana durante ' + left + (left === 1 ? ' semana' : ' semanas') + '. Rescindir antes de tiempo cuesta ' + CM.money(CM.sponsorPenalty(sp)) + '.'); return null;
  };
  function setCooldown(S, name, days) { S.sponsorCd = S.sponsorCd || {}; S.sponsorCd[name] = absDay(S) + days; }
  CM.cancelSponsor = function (S, id) {
    var sp = S.sponsors.filter(function (x) { return x.id === id; })[0]; if (!sp) return 'Contrato no encontrado.';
    var pen = CM.sponsorPenalty(sp);
    if (!(S.money >= pen)) return 'Necesitas ' + CM.money(pen) + ' en caja para pagar la penalización.';
    expense(S, 'Penalización de patrocinio', pen);
    S.sponsors = S.sponsors.filter(function (x) { return x !== sp; }); setCooldown(S, sp.name, COOLDOWN_CANCEL);
    refreshOffers(S);
    msg(S, 'Contrato rescindido', 'Has roto el contrato con ' + sp.name + ' y pagas ' + CM.money(pen) + ' de penalización. No volverán a negociar contigo en ' + COOLDOWN_CANCEL + ' días.'); return null;
  };
  // cobro semanal: paga, descuenta semanas, cierra contratos acabados y gestiona las bajas por mal rendimiento
  function sponsorWeekly(S) {
    var keep = [], now = absDay(S);
    S.sponsors.forEach(function (sp) {
      var any = (sp.missions || []).some(function (m) { return m.done; });
      sp.fails = any ? 0 : (sp.fails || 0) + 1;
      if ((sp.paid || 0) >= 1 && (sp.fails >= FAIL_LIMIT || (S.loseStreak || 0) >= LOSE_LIMIT)) {
        setCooldown(S, sp.name, COOLDOWN_DROP);
        msg(S, 'Patrocinador se marcha', sp.name + ' rompe el contrato: ' + (sp.fails >= FAIL_LIMIT ? 'no cumples sus misiones desde hace ' + sp.fails + ' semanas.' : 'no soportan tu racha de derrotas.') + ' No cobras esta semana y no volverán a negociar contigo en ' + COOLDOWN_DROP + ' días.');
        return;
      }
      income(S, 'Patrocinio', sp.fee); sp.paid = (sp.paid || 0) + 1; sp.left = (sp.left || 1) - 1;
      if (sp.left <= 0) { msg(S, 'Contrato terminado', 'Termina el contrato con ' + sp.name + ' tras ' + sp.paid + (sp.paid === 1 ? ' semana' : ' semanas') + '. Puedes buscar nuevos patrocinadores.'); return; }
      if (sp.fails === FAIL_LIMIT - 1) msg(S, 'Aviso de patrocinador', sp.name + ' está molesto: lleva ' + sp.fails + ' semanas sin que cumplas ninguna misión. Una más y rompe el contrato.');
      keep.push(sp);
    });
    S.sponsors = keep;
    Object.keys(S.sponsorCd || {}).forEach(function (k) { if (S.sponsorCd[k] <= now) delete S.sponsorCd[k]; });
  }
  function genMissions(S, sp) {
    return CM.shuffle(CM.MISSIONS.slice()).slice(0, 3).map(function (m) {
      var x = CM.ri(m.min, m.max);
      // base: lo ya acumulado esta semana no cuenta para una misión recién creada (si no, firmar a media semana regalaría misiones)
      return { k: m.k, x: x, n: m.n.replace('{x}', x), base: S.wk[m.k] || 0, reward: Math.round(sp.fee * m.r * CM.rf(0.35, 0.6) / 50) * 50 * (1 + Math.floor(S.mp / 100) * 0.1), done: false };
    });
  }
  function newMissionsWeek(S) { S.wk = {}; S.sponsors.forEach(function (sp) { sp.missions = genMissions(S, sp); }); }
  CM.missionProgress = function (S, m) { return Math.max(0, (S.wk[m.k] || 0) - (m.base || 0)); };
  function checkMissions(S) {
    S.sponsors.forEach(function (sp) {
      (sp.missions || []).forEach(function (m) {
        if (!m.done && CM.missionProgress(S, m) >= m.x) { m.done = true; income(S, 'Misiones', m.reward); S.mp += 1; msg(S, 'Misión completada', sp.name + ': ' + m.n + ' (+' + CM.money(m.reward) + ')'); }
      });
    });
  }
  CM.checkMissions = checkMissions;


  // ------------------------------------------------------------------ fichajes (subastas)
  // Mercado (auditoría de 4 temporadas: fichar era casi imposible y casi todo eran veteranos):
  // young = parte de jóvenes, vet = parte de 30–32 entre los demás, aiMin/aiMax = tope de la IA sobre el valor,
  // aiNow = prob. de que la IA responda al momento a tu puja, aiDay = prob. diaria de que repuje.
  CM.MKT = { young: 0.5, vet: 0.15, aiMin: 0.5, aiMax: 1.1, aiNow: 0.3, aiDay: 0.3 };
  function refreshTransfers(S, first) {
    var div = S.league.div, L = CM.DIVS[div].lvl;
    S.trans = (S.trans || []).filter(function (a) { return a.end >= S.day && S.players[a.pid]; });
    var want = 14 - S.trans.length;
    for (var i = 0; i < want; i++) {
      // mitad jóvenes (17–21) con margen de mejora; el resto sobre todo en su mejor edad y pocos veteranos
      var young = CM.rnd() < CM.MKT.young, r = CM.rnd(), age = young ? CM.ri(17, 21) : r < CM.MKT.vet ? CM.ri(30, 32) : CM.ri(22, 29);
      var p = CM.genPlayer(S, L + CM.ri(-6, 10) - (young ? 3 : 0), age);
      K().forEach(function (k) { p.revealed[k] = 1; });
      var v = CM.valueOf(p);
      S.trans.push({ id: CM.uid('a'), pid: p.id, start: Math.round(v * 0.45 / 100) * 100, bid: 0, bidder: null, aiMax: Math.round(v * CM.rf(CM.MKT.aiMin, CM.MKT.aiMax)), end: S.day + CM.ri(1, 4), seller: null });
    }
  }
  CM.refreshTransfers = refreshTransfers;
  // Renovación del mercado cada 12 h REALES (el resto del juego va por días): al abrir el juego o Fichajes, si han
  // pasado 12 h, las subastas sin ninguna puja se cambian por jugadores nuevos. Las que tienen pujas y las tuyas se
  // quedan. Contra el truco de cambiar la hora: si el reloj va hacia atrás se reinicia la cuenta, y una espera de
  // varios días da una sola renovación.
  CM.MARKET_MS = 12 * 3600 * 1000;
  CM.marketTick = function (S, now) {
    now = +now || Date.now();
    if (!S.mkt || now < S.mkt) { S.mkt = now; return 0; }
    if (now - S.mkt < CM.MARKET_MS) return 0;
    S.mkt = now;
    var gone = 0;
    S.trans = S.trans.filter(function (a) {
      if (a.seller === 'user' || a.bid || a.bidder) return true;
      var p = S.players[a.pid]; if (p && !p.teamId) delete S.players[a.pid];
      gone++; return false;
    });
    if (!gone) return 0;
    var before = {}; S.trans.forEach(function (a) { before[a.id] = 1; });
    refreshTransfers(S);
    var fresh = S.trans.filter(function (a) { return !before[a.id]; }).map(function (a) { return S.players[a.pid]; }).filter(Boolean);
    var best = fresh.slice().sort(function (x, y) { return CM.avgSkill(y) - CM.avgSkill(x); })[0];
    msg(S, 'Mercado renovado', fresh.length + ' jugadores nuevos en la lista de transferibles.' + (best ? ' El mejor: ' + best.nick + ' (' + Math.round(CM.avgSkill(best)) + ', ' + best.age + ' años).' : ''));
    return fresh.length;
  };
  CM.marketNext = function (S, now) { now = +now || Date.now(); return S.mkt ? Math.max(0, S.mkt + CM.MARKET_MS - now) : CM.MARKET_MS; };
  // Quién puja: cada subasta tiene hasta 3 clubes de tu división interesados (fijos por subasta, sin azar: no cambia
  // las simulaciones) que se van turnando; a.hist guarda las 3 últimas pujas {by: 'user' | id de equipo, n, v, d}.
  function hstr(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  CM.aucClubs = function (S, a) {
    var ids = ((S.league && S.league.teams) || []).filter(function (id) { return id !== S.userId && S.teams[id]; });
    if (!ids.length) return [];
    var h = hstr(String(a.id)), out = [];
    for (var i = 0; out.length < Math.min(3, ids.length); i++) { var id = ids[(i < 3 ? (h >>> (i * 9)) + i : h + i) % ids.length]; if (out.indexOf(id) < 0) out.push(id); }
    return out;
  };
  // h = hora de la puja (decimal, 18,5 = 18:30): la tuya y la respuesta al momento, a la hora real; las de la IA al
  // cerrar el día, a una hora de la tarde/noche fija por subasta (sin azar)
  function nowH() { var d = new Date(); return d.getHours() + d.getMinutes() / 60; }
  function aucPush(S, a, by, h) {
    var t = by === 'user' ? null : S.teams[by];
    a.nb = (a.nb || 0) + 1;
    var last = (a.hist || [])[(a.hist || []).length - 1]; if (last && last.d === S.day && last.h != null && h < last.h) h = last.h; // nunca antes que la anterior
    a.hist = (a.hist || []).concat([{ by: by, n: by === 'user' ? '' : t ? t.name : 'Otro clan', v: a.bid, d: S.day, h: Math.round(Math.min(23.98, Math.max(0, h)) * 60) / 60 }]).slice(-3);
  }
  // cuándo termina: al cerrar el día a.end (avanzar día). Texto para la lista.
  CM.aucEnds = function (S, a) {
    var left = a.end - S.day, wd = CM.WEEKDAYS[CM.weekday(a.end)];
    return left <= 0 ? 'Hoy (' + wd.toLowerCase() + ') al cerrar el día' : left === 1 ? 'Mañana (' + wd.toLowerCase() + ') al cerrar el día' : wd + ' (día ' + a.end + ') al cerrar el día';
  };
  CM.aucWhen = function (S, x) { var wd = CM.WEEKDAYS[CM.weekday(x.d || S.day)].slice(0, 3).toLowerCase(); return (x.d === S.day ? 'hoy' : wd) + (x.h != null ? ' ' + CM.hh(x.h) : ''); };
  function aiBid(S, a, amt, h) {
    var cl = CM.aucClubs(S, a), last = null; // el último club que pujó deja paso a otro: se nota que compiten varios
    (a.hist || []).forEach(function (x) { if (x.by !== 'user') last = x.by; });
    var pool = cl.filter(function (id) { return id !== last; }), by = pool.length ? pool[(a.hist || []).length % pool.length] : (cl[0] || 'ai');
    if (h == null) h = 19 + (hstr(a.id + ':' + (a.nb || 0)) % 290) / 60; // al cerrar el día: entre las 19:00 y las 23:50
    a.bid = amt; a.bidder = 'ai'; a.by = by; aucPush(S, a, by, h);
    return by;
  }
  CM.aucLeader = function (S, a) { if (a.bidder === 'user') return 'Tú'; if (a.bidder !== 'ai') return ''; var t = S.teams[a.by]; return t ? t.name : (a.hist && a.hist.length ? a.hist[a.hist.length - 1].n : 'Otro clan'); };
  CM.minBid = function (a) { return a.bid ? Math.round((a.bid + Math.max(500, a.bid * 0.05)) / 100) * 100 : a.start; };
  CM.placeBid = function (S, aid) {
    var a = S.trans.filter(function (x) { return x.id === aid; })[0]; if (!a) return 'La subasta ya no existe.';
    if (a.seller === 'user') return 'Es tu propio jugador.';
    var amt = CM.minBid(a);
    if (S.money < 0) return 'Estás en números rojos: no puedes fichar hasta tener saldo positivo.';
    var free = CM.freeMoney(S) + (a.bidder === 'user' ? a.bid : 0);
    if (free < amt) return 'No tienes dinero libre suficiente: la puja es de ' + CM.money(amt) + ' y tienes ' + CM.money(free) + ' libres (el resto está reservado en otras pujas que vas ganando).';
    var winning = S.trans.filter(function (x) { return x.bidder === 'user' && x.seller !== 'user' && x !== a; }).length;
    if (CM.teamPlayers(S, S.userId).length + winning >= 10) return 'Máximo 10 jugadores en el equipo (contando las pujas que vas ganando).';
    var h0 = nowH(); a.bid = amt; a.bidder = 'user'; a.by = 'user'; aucPush(S, a, 'user', h0);
    // la IA puede responder al momento
    if (a.aiMax > CM.minBid(a) && CM.rnd() < CM.MKT.aiNow) { aiBid(S, a, CM.minBid(a), h0 + 1 / 60); return 'ai'; }
    return null;
  };
  function resolveAuctions(S) {
    S.trans.slice().forEach(function (a) {
      var p = S.players[a.pid]; if (!p) { S.trans.splice(S.trans.indexOf(a), 1); return; }
      if (a.bidder !== 'ai' && a.aiMax > CM.minBid(a) && CM.rnd() < (a.seller === 'user' ? 0.8 : CM.MKT.aiDay)) aiBid(S, a, CM.minBid(a));
      if (a.end > S.day) return;
      // último día: si la IA estaba interesada y nadie había pujado, compra al precio de salida
      if (!a.bidder && a.aiMax >= a.start) aiBid(S, a, a.start);
      S.trans.splice(S.trans.indexOf(a), 1);
      if (a.seller === 'user') {
        if (a.bidder === 'ai') { removeFromTeam(S, p); income(S, 'Traspasos', a.bid); msg(S, 'Venta cerrada', p.nick + ' vendido a ' + CM.aucLeader(S, a) + ' por ' + CM.money(a.bid) + '.'); delete S.players[p.id]; }
        else msg(S, 'Sin ofertas', 'Nadie pujó por ' + p.nick + '. Sigue en tu equipo.');
        p.listed = false; return;
      }
      if (a.bidder === 'user') {
        if (S.money < a.bid) { msg(S, 'Fichaje fallido', 'Ganaste la subasta de ' + p.nick + ' con ' + CM.money(a.bid) + ', pero al cerrar solo tenías ' + CM.money(S.money) + '. El jugador se va a otro equipo. Consejo: el dinero de las pujas que vas ganando queda reservado; no lo gastes en otra cosa.'); delete S.players[p.id]; return; }
        expense(S, 'Fichajes', a.bid); p.teamId = S.userId; p.pp = 0; p.ctr = S.season + 2; S.teams[S.userId].players.push(p.id);
        msg(S, 'Fichaje cerrado', p.nick + ' se une al equipo por ' + CM.money(a.bid) + '. Salario: ' + CM.money(CM.salaryOf(S, p)) + '/semana.');
      } else {
        if ((a.hist || []).some(function (x) { return x.by === 'user'; })) msg(S, 'Subasta perdida', CM.aucLeader(S, a) + ' se lleva a ' + p.nick + ' por ' + CM.money(a.bid) + '.');
        delete S.players[p.id];
      }
    });
  }
  CM.listForSale = function (S, pid, price) {
    var p = S.players[pid]; if (!p || p.teamId !== S.userId) return 'Jugador no válido.';
    if (p.listed) return 'Ya está a la venta.';
    if (CM.teamPlayers(S, S.userId).filter(function (x) { return !x.academy && !x.listed; }).length <= 5 && !p.academy) return 'Necesitas al menos 5 jugadores en el primer equipo.';
    var v = CM.valueOf(p); p.listed = true;
    S.trans.push({ id: CM.uid('a'), pid: p.id, start: price || Math.round(v * 0.6 / 100) * 100, bid: 0, bidder: null, aiMax: Math.round(v * CM.rf(0.7, 1.3)), end: S.day + 3, seller: 'user' });
    return null;
  };
  CM.releasePlayer = function (S, pid) {
    var p = S.players[pid]; if (!p) return 'Jugador no válido.';
    if (!p.academy && CM.teamPlayers(S, S.userId).filter(function (x) { return !x.academy; }).length <= 5) return 'Necesitas al menos 5 jugadores.';
    var cost = p.academy ? 0 : CM.salaryOf(S, p) * 2; expense(S, 'Indemnizaciones', cost); removeFromTeam(S, p); delete S.players[pid];
    msg(S, 'Despido', p.nick + ' abandona el club' + (cost ? ' (indemnización ' + CM.money(cost) + ')' : '') + '.'); return null;
  };

  // ------------------------------------------------------------------ academia
  CM.refreshTryouts = function (S) { return refreshTryouts(S); };
  function refreshTryouts(S) {
    var sc = S.staff.scout || 0, n = 2 + sc, pres = CM.clubPrestige(S);
    // los prospectos que se van (y no estás entrevistando) se borran: antes quedaban sueltos en el guardado
    S.tryouts = (S.tryouts || []).filter(function (x) {
      var p = S.players[x.pid]; if (!p) return false;
      if (x.until >= S.day || (S.interviews || []).some(function (iv) { return iv.pid === x.pid; })) return true;
      if (!p.teamId) delete S.players[x.pid];
      return false;
    });
    for (var i = 0; i < n; i++) {
      var monster = CM.rnd() < 0.0027 * (1 + sc) * (1 + pres * 0.1), age = monster ? 15 : CM.ri(13, 17);
      var p = CM.genPlayer(S, 18 + sc * 2 + pres + (age - 13) * 3, age, { academy: true, monster: monster, fame: CM.rnd() < 0.15 ? 1 : 0 });
      K().forEach(function (k) { p.lim[k] = Math.round(CM.clamp(p.lim[k] + CM.ri(-4, 10) + sc * 1.5 + pres * 0.8, 30, 100)); });
      p.monster = monster;
      var ins = Math.max(0, sc); K().slice().sort(function () { return CM.rnd() - 0.5; }).slice(0, ins).forEach(function (k) { p.revealed[k] = 1; });
      S.tryouts.push({ pid: p.id, until: S.day + 4 + sc });
    }
  }
  CM.signTryout = function (S, pid) {
    var seats = [0, 4, 6, 8][S.rooms.academy || 1], cur = CM.teamPlayers(S, S.userId).filter(function (p) { return p.academy; }).length;
    if (cur >= seats) return 'La academia está llena (' + seats + ' plazas). Mejora la sala.';
    if (CM.teamPlayers(S, S.userId).length >= 14) return 'Demasiados jugadores en el club.';
    var p = S.players[pid]; if (!p) return 'Prospecto no disponible.';
    S.tryouts = S.tryouts.filter(function (x) { return x.pid !== pid; }); S.interviews = S.interviews.filter(function (x) { return x.pid !== pid; });
    p.teamId = S.userId; p.academy = true; S.teams[S.userId].players.push(p.id);
    if (p.age <= 15) p.limPts = (p.limPts || 0) + 5;
    K().forEach(function (k) { p.revealed[k] = 1; });
    msg(S, 'Academia', p.nick + ' (' + p.age + ' años) se une a la academia.'); return null;
  };
  // entrevistas en horas reales: 6 h con el ojeador de nivel 0-1 y 1 h menos por nivel (mín. 2 h con nivel 5).
  // Los límites se van revelando repartidos a lo largo de la entrevista; mejorar el ojeador acorta también las que están en marcha.
  CM.IV_HOURS = [6, 6, 5, 4, 3, 2];
  CM.ivHours = function (S) { return CM.IV_HOURS[CM.clamp(Math.round(S.staff.scout || 0), 0, 5)]; };
  CM.ivEnd = function (S, iv) { return iv.t0 + CM.ivHours(S) * 3600000; };
  CM.startInterview = function (S, pid, now) {
    var slots = S.rooms.interview || 1; if (S.interviews.length >= slots) return 'Sala de entrevistas ocupada (' + slots + ').';
    if (S.interviews.some(function (x) { return x.pid === pid; })) return 'Ya lo estás entrevistando.';
    var p = S.players[pid]; if (!p) return 'Prospecto no disponible.';
    if (K().every(function (k) { return p.revealed[k]; })) return 'Ya conoces todos sus límites.';
    S.interviews.push({ pid: pid, t0: +now || Date.now(), k0: Object.keys(p.revealed).length }); return null;
  };
  // revela lo que toca según la hora; devuelve [{pid, ks: [skills reveladas], done}]
  CM.interviewTick = function (S, now) {
    now = +now || Date.now(); var out = [];
    (S.interviews || []).slice().forEach(function (iv) {
      var p = S.players[iv.pid]; if (!p) { S.interviews.splice(S.interviews.indexOf(iv), 1); return; }
      if (now < iv.t0) iv.t0 = now; // reloj hacia atrás
      var hidden = K().filter(function (k) { return !p.revealed[k]; }), k0 = Math.min(iv.k0 || 0, 8);
      var fr = CM.clamp((now - iv.t0) / (CM.ivEnd(S, iv) - iv.t0), 0, 1), want = fr >= 1 ? 8 : k0 + Math.floor(fr * (8 - k0));
      var n = Math.min(hidden.length, Math.max(0, want - (8 - hidden.length)));
      // orden fijo por jugador (sin gastar CM.rnd)
      var ks = hidden.sort(function (a, b) { return hstr(p.id + a) - hstr(p.id + b); }).slice(0, n);
      ks.forEach(function (k) { p.revealed[k] = 1; });
      var done = K().every(function (k) { return p.revealed[k]; });
      if (ks.length) msg(S, 'Entrevista a ' + p.nick, ks.map(function (k) { var d = CM.SKILLS.filter(function (x) { return x.k === k; })[0]; return 'límite de ' + (d ? d.n : k) + ' ' + p.lim[k]; }).join(', ') + '.' + (done ? ' Entrevista completa: conoces todo su potencial.' : ''));
      if (done) { S.interviews.splice(S.interviews.indexOf(iv), 1); S.wk.interviews = (S.wk.interviews || 0) + 1; }
      if (ks.length || done) out.push({ pid: p.id, ks: ks, done: done });
    });
    return out;
  };
  CM.promote = function (S, pid) {
    var p = S.players[pid]; if (!p || !p.academy) return 'No es de la academia.';
    if (CM.teamPlayers(S, S.userId).filter(function (x) { return !x.academy; }).length >= 10) return 'Primer equipo lleno (10).';
    p.academy = false; p.gradDeadline = null; p.ctr = S.season + 2; msg(S, 'Promoción', p.nick + ' sube al primer equipo.'); return null;
  };
  CM.assignLimit = function (S, pid, k) { var p = S.players[pid]; if (!p || !(p.limPts > 0) || p.lim[k] >= 100) return; p.lim[k]++; p.limPts--; };

  // ------------------------------------------------------------------ staff, salas, análisis
  CM.setStaff = function (S, k, lvl) { S.staff[k] = CM.clamp(lvl, 0, 5); if (k === 'pr') CM.onPrChanged(S); };
  // llamar tras cualquier cambio del nivel de RR. PP. (contratar/despedir): las ofertas son deterministas por semana, así que no se pueden re-tirar
  CM.onPrChanged = function (S) { refreshOffers(S); };
  CM.upgradeRoom = function (S, k) {
    var R = CM.ROOMS[k], cur = S.rooms[k] || 1; if (cur >= R.max) return 'Nivel máximo.';
    var c = R.cost[cur + 1]; if (S.money < 0) return 'Estás en números rojos: no puedes mejorar instalaciones.'; if (CM.freeMoney(S) < c) return 'Necesitas ' + CM.money(c) + ' libres.';
    expense(S, 'Instalaciones', c); S.rooms[k] = cur + 1; return null;
  };
  CM.downgradeRoom = function (S, k) {
    var R = CM.ROOMS[k], cur = S.rooms[k] || 1; if (cur <= 1) return 'Nivel mínimo.';
    income(S, 'Instalaciones', Math.round(R.cost[cur] / 2)); S.rooms[k] = cur - 1; return null;
  };
  CM.startAnalysis = function (S, pid) {
    if (!S.staff.analyst) return 'Necesitas contratar un analista.';
    if (S.analysis) return 'Ya hay una sesión de análisis activa.';
    var key = S.season + ':' + pid; if ((S.analysisUsed[key] || 0) >= 2) return 'Máximo 2 análisis por jugador y temporada.';
    S.analysisUsed[key] = (S.analysisUsed[key] || 0) + 1; S.analysis = { pid: pid, until: S.day + 7 }; return null;
  };

  // ------------------------------------------------------------------ scrims
  CM.scrimOpponent = function (S, tid) {
    var ids = S.league.teams.filter(function (id) { return id !== S.userId; }); if (tid && ids.indexOf(tid) >= 0) return tid; return CM.pick(ids);
  };
  // Tablón de PCW: cada día los equipos de la IA se anotan solos (sorteo fijo por partida, temporada y día, así
  // recargar no cambia la lista) y aceptan al momento el PCW que les propongas, estén anotados o no. Los anotados
  // que no juegan contigo se emparejan entre ellos al acabar el día (aiPcws).
  var PCW_HOURS = ['12:00', '15:00', '17:00', '19:00', '21:00'];
  CM.pcwBoard = function (S, day) {
    day = day || S.day;
    var rng = seedRng('pcw|' + S.created + '|' + S.season + '|' + day), out = [];
    S.league.teams.forEach(function (id) { var on = rng() < 0.6, h = PCW_HOURS[Math.floor(rng() * PCW_HOURS.length)]; if (id !== S.userId && on) out.push({ t: id, h: h }); });
    if (!out.length) { var ids = S.league.teams.filter(function (id) { return id !== S.userId; }); if (ids.length) out.push({ t: ids[Math.floor(rng() * ids.length)], h: PCW_HOURS[2] }); }
    return out.sort(function (a, b) { return a.h < b.h ? -1 : a.h > b.h ? 1 : 0; });
  };
  CM.pcwPlayedToday = function (S) { return S.scrimDay === S.season * 100 + S.day; };
  function aiPcws(S) {
    var played = CM.pcwPlayedToday(S) ? S.scrimOpp : null;
    var ids = CM.pcwBoard(S).map(function (x) { return x.t; }).filter(function (t) { return t !== played && S.teams[t]; }), list = [];
    for (var i = 0; i + 1 < ids.length; i += 2) {
      var a = ids[i], b = ids[i + 1], sc = CM.quickMatch(CM.lineupPlayers(S, a), CM.lineupPlayers(S, b));
      list.push({ a: a, b: b, sa: sc[0], sb: sc[1] });
      [a, b].forEach(function (tid, j) { var won = (sc[0] > sc[1]) === (j === 0); CM.lineupPlayers(S, tid).forEach(function (p) { gainXP(S, p, p.age < 25 ? 10 : p.age < 30 ? 8 : p.age < 37 ? 6 : 4); aiMatchSP(S, p, false, won); }); });
    }
    S.pcwRes = { s: S.season, d: S.day, list: list };
  }
  CM._aiPcws = aiPcws;

  // ------------------------------------------------------------------ torneos semanales
  // El día 1 de la temporada es lunes. Miércoles, sábado y domingo hay torneo de 8 equipos (cuartos, semis,
  // final y tercer puesto) con premio para los 3 primeros. Hay que inscribirse antes del día del torneo.
  CM.WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  CM.weekday = function (day) { return (day - 1) % 7; };
  // f: premio del campeón en victorias de liga de tu división; guests: invitados de la división superior
  CM.CUPS = {
    wed: { wd: 2, n: 'Copa del Miércoles', h: '16:00', f: 1.5, guests: 1 },
    sat: { wd: 5, n: 'Torneo del Sábado', h: '18:00', f: 3, guests: 3 },
    sun: { wd: 6, n: 'Open del Domingo', h: '18:00', f: 3, guests: 3 }
  };
  // en Hierro, Bronce y Plata los torneos eran un paseo (auditoría: ~68 % de partidos ganados): un invitado más de arriba
  CM.cupGuests = function (S, k) { return CM.CUPS[k].guests + (S.league.div >= 5 ? 1 : 0); };
  CM.CUP_ROUNDS = ['Cuartos de final', 'Semifinal', 'Final'];
  CM.cupOn = function (day) { var wd = CM.weekday(day); for (var k in CM.CUPS) if (CM.CUPS[k].wd === wd) return k; return null; };
  CM.cupId = function (S, day) { return 's' + S.season + 'd' + day; };
  CM.cupPrizes = function (S, k) { var b = CM.DIVS[S.league.div].win * CM.CUPS[k].f; return [1, 0.5, 0.25].map(function (x) { return Math.round(b * x / 50) * 50; }); };
  // torneos de hoy y de los próximos 7 días
  CM.upcomingCups = function (S) {
    var out = [];
    for (var d = S.day; d <= Math.min(SEASON_DAYS, S.day + 7); d++) { var k = CM.cupOn(d); if (k) out.push({ day: d, k: k, id: CM.cupId(S, d), reg: !!(S.cupReg || {})[CM.cupId(S, d)] }); }
    return out;
  };
  CM.cupRegister = function (S, day, on) {
    day = +day; var k = CM.cupOn(day);
    if (!k || day < 1 || day > SEASON_DAYS) return 'No hay torneo ese día.';
    if (day <= S.day) return 'La inscripción se cierra el día anterior al torneo.';
    S.cupReg = S.cupReg || {}; var id = CM.cupId(S, day);
    if (on === false) delete S.cupReg[id]; else S.cupReg[id] = true;
    return null;
  };
  // equipos de tu liga que se inscriben solos en el torneo de ese día (sorteo fijo: se ven antes de que empiece)
  CM.cupEntrants = function (S, day) {
    var k = CM.cupOn(day); if (!k) return [];
    var rng = seedRng('cup|' + S.created + '|' + S.season + '|' + day), ids = S.league.teams.filter(function (t) { return t !== S.userId; }), i, j, t;
    for (i = ids.length - 1; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
    return ids.slice(0, 7 - CM.cupGuests(S, k));
  };
  function cupName(S, tid) { var t = S.teams[tid]; return { n: t ? t.name : '?', t: t ? t.tag : '?' }; }
  // empieza el torneo del día si estás inscrito (se llama al empezar cada día)
  function startCup(S) {
    var k = CM.cupOn(S.day), id = CM.cupId(S, S.day);
    if (!k || !(S.cupReg || {})[id]) return;
    delete S.cupReg[id];
    var C = CM.CUPS[k], rivals = CM.cupEntrants(S, S.day).filter(function (t) { return S.teams[t]; }), guests = [];
    // el primer invitado de los torneos del fin de semana en Hierro/Bronce/Plata viene de dos divisiones más arriba (cabeza de serie)
    for (var i = 0, ng = CM.cupGuests(S, k); i < ng; i++) guests.push(genTeam(S, Math.max(1, S.league.div - (i === 0 && C.guests >= 3 && S.league.div >= 5 ? 2 : 1)), freshName(S)).id);
    var ids = CM.shuffle([S.userId].concat(rivals, guests)), names = {};
    ids.forEach(function (t) { names[t] = cupName(S, t); });
    var r0 = []; for (i = 0; i < 8; i += 2) r0.push({ a: ids[i], b: ids[i + 1] });
    S.cup = { id: id, k: k, s: S.season, day: S.day, guests: guests, names: names, prizes: CM.cupPrizes(S, k), rounds: [r0], done: false, place: 0 };
    var mine = r0.filter(function (m) { return m.a === S.userId || m.b === S.userId; })[0];
    msg(S, C.n, 'Hoy a las ' + C.h + ' empieza el torneo. En cuartos de final te toca ' + names[mine.a === S.userId ? mine.b : mine.a].n + '.');
    advanceCup(S);
  }
  CM._startCup = startCup;
  // partido del torneo que te toca jugar ahora (o null)
  CM.cupMatch = function (S) {
    var c = S.cup; if (!c || c.done || c.day !== S.day || c.s !== S.season) return null;
    var r = c.rounds.length - 1, ms = c.rounds[r];
    for (var i = 0; i < ms.length; i++) { var m = ms[i]; if (m.w == null && (m.a === S.userId || m.b === S.userId)) return { r: r, i: i, h: m.a, a: m.b, third: !!m.t, opp: m.a === S.userId ? m.b : m.a }; }
    return null;
  };
  CM.cupRoundName = function (cm) { return cm.third ? 'Tercer puesto' : CM.CUP_ROUNDS[cm.r]; };
  CM.recordCupMatch = function (S, M) {
    var cm = CM.cupMatch(S); if (!cm) return;
    var m = S.cup.rounds[cm.r][cm.i], h = M.teams[0].id === m.a ? 0 : 1;
    m.sa = M.score[h]; m.sb = M.score[1 - h]; m.w = M.winner === h ? m.a : m.b;
    var ut = M.teams[0].user ? 0 : 1; S.lastMatch = { s: S.season, d: S.day, opp: S.cup.names[cm.opp].n, us: M.score[ut], them: M.score[1 - ut], map: M.def.name };
    advanceCup(S);
  };
  function advanceCup(S) {
    var c = S.cup;
    for (;;) {
      var ms = c.rounds[c.rounds.length - 1], wait = false;
      ms.forEach(function (m) {
        if (m.w != null) return;
        if (m.a === S.userId || m.b === S.userId) { wait = true; return; }
        var sc = CM.quickMatch(CM.lineupPlayers(S, m.a), CM.lineupPlayers(S, m.b)); m.sa = sc[0]; m.sb = sc[1]; m.w = sc[0] > sc[1] ? m.a : m.b;
        [m.a, m.b].forEach(function (tid) { CM.lineupPlayers(S, tid).forEach(function (p) { gainXP(S, p, p.age < 25 ? 30 : p.age < 30 ? 26 : 22); aiMatchSP(S, p, true, tid === m.w); }); });
      });
      if (wait) return;
      var W = ms.map(function (m) { return m.w; }), L = ms.map(function (m) { return m.w === m.a ? m.b : m.a; });
      if (c.rounds.length === 1) c.rounds.push([{ a: W[0], b: W[1] }, { a: W[2], b: W[3] }]);
      else if (c.rounds.length === 2) c.rounds.push([{ a: W[0], b: W[1] }, { a: L[0], b: L[1], t: 1 }]);
      else { finishCup(S, W[0], L[0], W[1]); return; }
    }
  }
  function finishCup(S, first, second, third) {
    var c = S.cup, C = CM.CUPS[c.k], u = S.userId, place = u === first ? 1 : u === second ? 2 : u === third ? 3 : 0;
    c.done = true; c.place = place; c.podium = [first, second, third];
    CM.lineupPlayers(S, first).forEach(function (q) { (q.tiS = q.tiS || []).push(C.n); });
    if (place) {
      income(S, 'Torneos', c.prizes[place - 1]); S.mp += [0, 4, 2, 1][place];
      if (place === 1) S.trophies.push({ s: S.season, n: C.n + ' (día ' + c.day + ')' });
      msg(S, C.n + ': ' + (place === 1 ? '¡campeones!' : place + 'º puesto'), 'Premio de ' + CM.money(c.prizes[place - 1]) + ' y más fama en los medios.');
    } else msg(S, C.n, 'Eliminados. Ganó ' + c.names[first].n + '.');
    // los invitados vuelven a su división
    c.guests.forEach(function (tid) { var t = S.teams[tid]; if (!t) return; t.players.forEach(function (pid) { delete S.players[pid]; }); delete S.teams[tid]; });
    c.guests = [];
  }
  // si avanzas el día sin jugar tus partidos del torneo, se juegan en resultado rápido
  function autoCup(S) {
    var guard = 0, cm;
    while ((cm = CM.cupMatch(S)) && guard++ < 5) {
      var M = CM.createMatch(S, cm.h, cm.a, CM.mapFor(S, 'cup', cm.r)); M.simulateRest(); CM.recordCupMatch(S, M); CM.applyMatch(S, M, 'cup');
    }
  }
  CM._autoCup = autoCup;

  // ------------------------------------------------------------------ fin de temporada
  function endSeason(S) {
    var order = CM.sortedTable(S), pos = order.indexOf(S.userId) + 1, div = S.league.div, D = CM.DIVS[div];
    var mult = [1, 0.7, 0.5, 0.4, 0.3, 0.25, 0.2, 0.15][pos - 1];
    income(S, 'Premios de liga', Math.round(D.prize * mult));
    var newDiv = div;
    if (pos <= 2 && div > 1) newDiv = div - 1; else if (pos >= 7 && div < 7) newDiv = div + 1;
    if (pos === 1) S.trophies.push({ s: S.season, n: 'Campeón de ' + D.n });
    msg(S, 'Fin de la temporada ' + S.season, 'Has terminado ' + pos + 'º en ' + D.n + '. Premio: ' + CM.money(D.prize * mult) + '. ' + (newDiv < div ? '¡ASCENSO a ' + CM.DIVS[newDiv].n + '!' : newDiv > div ? 'Descenso a ' + CM.DIVS[newDiv].n + '.' : 'Sigues en ' + D.n + '.'));
    // contratos que acaban y vacaciones: todos empiezan la temporada nueva descansados (antes llegaban agotados)
    contractsEnd(S);
    CM.teamPlayers(S, S.userId).forEach(function (p) { p.en = 100; if (p.inj) p.inj = 0; });
    // campeón de liga: título para su plantilla
    var champ = S.teams[order[0]]; if (champ) champ.players.forEach(function (pid) { var q = S.players[pid]; if (q && !q.academy) { (q.tiS = q.tiS || []).push('Campeón de ' + D.n); } });
    // estadísticas de temporada → carrera y trayectoria (equipo, puesto y balance del equipo)
    for (var id in S.players) {
      var p = S.players[id], tm = S.teams[p.teamId], row = tm && S.league.table[tm.id];
      if (p.ss.m) p.car.seasons++;
      if (tm && !p.academy) {
        var ti = (p.tiS || []).slice(0, 6); p.car.titles = (p.car.titles || 0) + ti.length;
        p.hist = (p.hist || []).concat([{ s: S.season, a: p.age, t: tm.name, dv: div, pos: row ? order.indexOf(tm.id) + 1 : 0, w: row ? row.w : 0, l: row ? row.l : 0, m: p.ss.m, k: p.ss.k, d: p.ss.d, ti: ti, me: tm.user ? 1 : 0 }]).slice(-CM.HIST_MAX);
      }
      p.tiS = []; p.ss = { m: 0, k: 0, d: 0, a: 0, rt: 0, mvp: 0 };
    }
    // nueva liga
    var keep = [];
    if (newDiv === div) keep = order.filter(function (id, i) { return id !== S.userId && i >= 2 && i <= 5; });
    var old = S.league.teams.filter(function (id) { return id !== S.userId && keep.indexOf(id) < 0; });
    old.forEach(function (tid) { S.teams[tid].players.forEach(function (pid) { delete S.players[pid]; }); delete S.teams[tid]; });
    var ids = [S.userId].concat(keep);
    while (ids.length < 8) ids.push(genTeam(S, newDiv, freshName(S)).id);
    ids.forEach(function (tid) { S.teams[tid].div = newDiv; });
    shiftDeadlines(S, function () { return true; });
    S.season++; S.day = 1; S.sponsors = []; S.analysisUsed = {}; S.cupReg = {};
    makeLeague(S, newDiv, ids); refreshOffers(S, 0); newMissionsWeek(S);
    msg(S, 'Temporada ' + S.season, 'Comienza la temporada en ' + CM.DIVS[newDiv].n + '. Los contratos de patrocinio han terminado: firma nuevos. Tus jugadores vuelven de vacaciones con la energía al máximo.');
  }
  CM.endSeason = endSeason;

  // Los plazos (subastas, pruebas, entrevistas, análisis) cuentan en días de la temporada: al empezar otra
  // hay que restarles SEASON_DAYS; si no, los que caían después del día 28 no vencían nunca y el mercado
  // se quedaba congelado con los mismos jugadores. stale(v) decide qué plazos mover.
  function shiftDeadlines(S, stale) {
    var f = function (v) { return typeof v === 'number' && stale(v) ? Math.max(1, v - SEASON_DAYS) : v; };
    (S.trans || []).forEach(function (a) { a.end = f(a.end); });
    (S.tryouts || []).forEach(function (x) { x.until = f(x.until); });
    if (S.analysis) S.analysis.until = f(S.analysis.until);
  }
  CM.shiftDeadlines = shiftDeadlines;

  // ------------------------------------------------------------------ guardado
  // Limpieza de partidas importadas o cargadas: evita inyectar código mediante una partida manipulada.
  var BAD_KEYS = { __proto__: 1, constructor: 1, prototype: 1 };
  function cleanTree(v, depth) {
    if (depth > 12) return null;
    if (Array.isArray(v)) return v.slice(0, 5000).map(function (x) { return cleanTree(x, depth + 1); });
    if (v && typeof v === 'object') {
      var o = {}; Object.keys(v).slice(0, 5000).forEach(function (k) { if (!BAD_KEYS[k] && k.length < 80) o[k] = cleanTree(v[k], depth + 1); }); return o;
    }
    if (typeof v === 'string') return v.length > 400 ? v.slice(0, 400) : v;
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (typeof v === 'boolean' || v === null) return v;
    return null;
  }
  var HEX = /^#[0-9a-fA-F]{6}$/;
  function sanitizeCup(d) {
    var c = d.cup; if (!c || typeof c !== 'object' || !CM.CUPS[c.k] || !Array.isArray(c.rounds) || c.rounds.length < 1 || c.rounds.length > 3) return null;
    var num = function (v) { return CM.clamp(Math.round(+v) || 0, 0, 999); }, ok = true, names = {}, team = function (t) { return typeof t === 'string' && !!d.teams[t]; };
    var rounds = c.rounds.map(function (ms) {
      if (!Array.isArray(ms) || ms.length > 4) { ok = false; return []; }
      return ms.map(function (m) {
        if (!m || typeof m !== 'object') { ok = false; return {}; }
        var o = { a: String(m.a), b: String(m.b) }; if (m.t) o.t = 1;
        if (m.w != null) { o.w = m.w === m.a ? o.a : o.b; o.sa = num(m.sa); o.sb = num(m.sb); }
        return o;
      });
    });
    var guests = (Array.isArray(c.guests) ? c.guests : []).filter(team).slice(0, 4);
    if (!c.done && !rounds.every(function (ms) { return ms.every(function (m) { return team(m.a) && team(m.b); }); })) ok = false;
    rounds.forEach(function (ms) { ms.forEach(function (m) { [m.a, m.b].forEach(function (t) { var x = (c.names || {})[t] || {}, tm = d.teams[t]; names[t] = { n: String(x.n || (tm && tm.name) || '?').slice(0, 40), t: String(x.t || (tm && tm.tag) || '?').slice(0, 6) }; }); }); });
    if (!ok) return null;
    var pz = (Array.isArray(c.prizes) ? c.prizes : []).slice(0, 3).map(function (v) { return CM.clamp(Math.round(+v) || 0, 0, 1e6); });
    var pod = Array.isArray(c.podium) ? c.podium.slice(0, 3).map(String) : undefined;
    return { id: /^s\d+d\d+$/.test(c.id) ? c.id : '', k: c.k, s: Math.round(+c.s) || 0, day: Math.round(+c.day) || 0, guests: guests, names: names, prizes: pz, rounds: rounds, done: !!c.done, place: CM.clamp(Math.round(+c.place) || 0, 0, 3), podium: pod };
  }
  CM.sanitizeSave = function (d) {
    if (!d || typeof d !== 'object' || d.v !== 2 || !d.teams || !d.players || !d.league || !d.userId) throw new Error('Partida no válida');
    d = cleanTree(d, 0);
    // el mapa principal se llamaba «Dust II»: renombrar en el historial guardado
    (Array.isArray(d.history) ? d.history : []).concat(d.lastMatch ? [d.lastMatch] : []).forEach(function (h) { if (h && h.map === 'Dust II') h.map = 'Medina'; });
    if (!d.teams[d.userId]) throw new Error('Partida no válida');
    if (d.boot && !(typeof d.boot === 'object' && isFinite(d.boot.s) && isFinite(d.boot.until))) delete d.boot;
    Object.keys(d.teams).forEach(function (id) {
      var t = d.teams[id]; if (!t || typeof t !== 'object') { delete d.teams[id]; return; }
      t.color = HEX.test(t.color) ? t.color : '#888888';
      t.name = String(t.name || 'Equipo').slice(0, 40); t.tag = String(t.tag || 'TAG').slice(0, 5);
      t.players = Array.isArray(t.players) ? t.players.filter(function (x) { return typeof x === 'string' && d.players[x]; }) : [];
      t.lineup = Array.isArray(t.lineup) ? t.lineup.filter(function (x) { return t.players.indexOf(x) >= 0; }) : [];
    });
    Object.keys(d.players).forEach(function (id) {
      var p = d.players[id]; if (!p || typeof p !== 'object' || !p.sk || !p.lim) { delete d.players[id]; return; }
      p.nick = CM.cleanNick(p.nick) || 'jugador'; p.country = /^[A-Z]{2}$/.test(p.country) ? p.country : 'ES';
      CM.SKILL_KEYS.forEach(function (k) { p.sk[k] = CM.clamp(+p.sk[k] || 1, 1, 110); p.lim[k] = CM.clamp(Math.round(+p.lim[k] || 1), 1, 100); p.prog = p.prog || {}; p.prog[k] = +p.prog[k] || 0; });
      // liderazgo: antes era un nivel 0-15 (leadLvl); ahora skill 0-100 (cada nivel viejo ≈ 5 puntos)
      if (!(isFinite(+p.sk.lead) && isFinite(+p.lim.lead))) leadInit(p, 5 * CM.clamp(+p.leadLvl || 0, 0, 15));
      p.lim.lead = CM.clamp(Math.round(+p.lim.lead || 25), 1, 100); p.sk.lead = CM.clamp(+p.sk.lead || 1, 1, p.lim.lead); p.prog.lead = +p.prog.lead || 0;
      delete p.lead; delete p.leadLvl;
      if (!CM.WEAPONS[p.favW]) p.favW = 'ak47';
      if (!CM.MAPS[p.favMap]) p.favMap = 'dust2'; // mapas favoritos de versiones viejas que no existen en el juego
      p.specials = (p.specials || []).filter(function (s) { return CM.SPECIALS[s]; });
      p.traits = Array.isArray(p.traits) ? p.traits.filter(function (s) { return CM.TRAITS[s]; }).slice(0, 3) : CM.genTraits(p);
      if (!p.traits.length) p.traits = CM.genTraits(p);
      p.face = CM.cleanFace(p.face, p);
      if (p.ctr != null) p.ctr = CM.clamp(Math.round(+p.ctr) || 1, 1, 999); if (p.teamId === d.userId && !p.academy && p.ctr == null) p.ctr = (Math.round(+d.season) || 1) + 1;
      var tal = {}; Object.keys(p.talents || {}).forEach(function (k) { if (CM.TALENTS[k]) tal[k] = CM.clamp(Math.round(+p.talents[k] || 0), 0, CM.TALENTS[k].max); }); p.talents = tal;
    });
    // trayectoria de los jugadores (partidas de antes: se inventa hasta la temporada 0 sin tocar la carrera)
    Object.keys(d.players).forEach(function (id) {
      var p = d.players[id]; if (!p || typeof p !== 'object') return;
      p.car = p.car && typeof p.car === 'object' ? p.car : { m: 0, k: 0, d: 0, seasons: 0, titles: 0 };
      p.tiS = Array.isArray(p.tiS) ? p.tiS.slice(0, 6).map(function (x) { return String(x).slice(0, 40); }) : [];
      if (!Array.isArray(p.hist)) { p.hist = p.academy ? [] : genBackground(d, p, Math.min((+d.season || 1) - 1, 0), true); return; }
      p.hist = p.hist.filter(function (e) { return e && typeof e === 'object'; }).slice(-CM.HIST_MAX).map(function (e) {
        var n = function (v, a, b) { return CM.clamp(Math.round(+v || 0), a, b); };
        return { s: n(e.s, -40, 999), a: n(e.a, 10, 60), t: String(e.t || '?').slice(0, 40), dv: n(e.dv, 1, 7), pos: n(e.pos, 0, 8), w: n(e.w, 0, 99), l: n(e.l, 0, 99), m: n(e.m, 0, 999), k: n(e.k, 0, 99999), d: n(e.d, 0, 99999), ti: Array.isArray(e.ti) ? e.ti.slice(0, 6).map(function (x) { return String(x).slice(0, 40); }) : [], me: e.me ? 1 : 0 };
      });
    });
    // subastas: historial de las 3 últimas pujas
    (d.trans || []).forEach(function (a) {
      if (!a || typeof a !== 'object') return;
      a.hist = Array.isArray(a.hist) ? a.hist.filter(function (x) { return x && typeof x === 'object'; }).slice(-3).map(function (x) {
        var o = { by: x.by === 'user' ? 'user' : String(x.by || 'ai').slice(0, 40), n: String(x.n || '').slice(0, 40), v: Math.max(0, Math.round(+x.v || 0)), d: Math.round(+x.d || 0) };
        if (x.h != null && isFinite(+x.h)) o.h = Math.min(23.98, Math.max(0, +x.h));
        return o;
      }) : [];
      a.nb = Math.max(a.hist.length, Math.min(999, Math.round(+a.nb || 0)));
      if (a.by != null) a.by = String(a.by).slice(0, 40);
    });
    // entrevistas: ahora en horas reales; las antiguas (por días) empiezan a contar desde ahora
    d.interviews = (Array.isArray(d.interviews) ? d.interviews : []).filter(function (x) { return x && x.pid && d.players[x.pid]; }).map(function (x) {
      var t0 = +x.t0; return { pid: String(x.pid), t0: isFinite(t0) && t0 > 0 ? t0 : Date.now(), k0: CM.clamp(Math.round(+x.k0 || 0), 0, 8) };
    });
    // jugadores sueltos (sin equipo ni subasta, prueba o entrevista): basura de versiones anteriores
    var keep = {}; (d.trans || []).concat(d.tryouts || [], d.interviews || []).forEach(function (x) { if (x && x.pid) keep[x.pid] = 1; });
    Object.keys(d.players).forEach(function (id) { var p = d.players[id]; if (p && !(p.teamId && d.teams[p.teamId]) && !keep[id]) delete d.players[id]; });
    // instalaciones (hardware, pantalla, academia, entrevistas): solo las conocidas y dentro de su nivel
    var rooms = {}; Object.keys(CM.ROOMS).forEach(function (k) { rooms[k] = CM.clamp(Math.round(+(d.rooms || {})[k] || 1), 1, CM.ROOMS[k].max); }); d.rooms = rooms;
    d.money = +d.money || 0;
    d.red = CM.clamp(Math.round(+d.red) || 0, 0, 60); d.tut = CM.clamp(Math.round(+d.tut) || 0, 0, 99);
    sanitizeSponsors(d);
    sanitizeTacStats(d);
    // torneos: inscripciones y el torneo en curso (si algo no cuadra, se descarta)
    var reg = {}; if (d.cupReg && typeof d.cupReg === 'object') Object.keys(d.cupReg).slice(0, 40).forEach(function (k) { if (/^s\d+d\d+$/.test(k)) reg[k] = true; }); d.cupReg = reg;
    d.cup = sanitizeCup(d);
    if (d.scrimOpp != null && !d.teams[d.scrimOpp]) d.scrimOpp = null;
    d.mkt = Math.max(0, +d.mkt || 0);
    var pr = d.pcwRes;
    d.pcwRes = pr && typeof pr === 'object' && Array.isArray(pr.list) ? { s: +pr.s || 0, d: +pr.d || 0, list: pr.list.slice(0, 10).filter(function (m) { return m && d.teams[m.a] && d.teams[m.b]; }).map(function (m) { return { a: m.a, b: m.b, sa: Math.max(0, Math.min(99, +m.sa || 0)), sb: Math.max(0, Math.min(99, +m.sb || 0)) }; }) } : null;
    // partidas guardadas con el mercado congelado: ningún plazo legítimo pasa de 10 días por delante
    var dd = +d.day || 1; shiftDeadlines(d, function (v) { return v > dd + 10; });
    return d;
  };
  // valida contratos, ofertas y contadores de patrocinio de una partida cargada/importada (acota cuotas, semanas, misiones y recompensas)
  function sanitizeSponsors(d) {
    var div = CM.DIVS[d.league.div] ? d.league.div : 7; d.league.div = div;
    d.season = Math.max(1, Math.round(+d.season) || 1); d.day = CM.clamp(Math.round(+d.day) || 1, 1, SEASON_DAYS);
    d.mp = Math.max(0, +d.mp || 0); d.created = +d.created || 0;
    if (!d.staff || typeof d.staff !== 'object') d.staff = {};
    Object.keys(CM.STAFF).forEach(function (k) { d.staff[k] = CM.clamp(Math.round(+d.staff[k] || 0), 0, 5); });
    var wk = {}; Object.keys(d.wk && typeof d.wk === 'object' ? d.wk : {}).forEach(function (k) { if (typeof d.wk[k] === 'number') wk[k] = CM.clamp(d.wk[k], 0, 100000); }); d.wk = wk;
    d.loseStreak = CM.clamp(Math.round(+d.loseStreak) || 0, 0, 999);
    var cd = {}, now = absDay(d); if (!d.sponsorCd || typeof d.sponsorCd !== 'object') d.sponsorCd = {};
    Object.keys(d.sponsorCd).forEach(function (k) { var n = CM.SPONSOR_LEGACY[k] || k; if (CM.SPONSOR_NAMES.indexOf(n) >= 0) cd[n] = CM.clamp(Math.round(+d.sponsorCd[k]) || 0, 0, now + COOLDOWN_DROP); });
    d.sponsorCd = cd;
    var lvl = CM.mediaLevel(d), cap = maxFee(d, lvl, div), seen = {}, rem = paydaysLeft(d), out = [];
    (Array.isArray(d.sponsors) ? d.sponsors : []).forEach(function (sp) {
      if (!sp || typeof sp !== 'object' || out.length >= MAX_SPONSORS) return;
      var name = CM.SPONSOR_LEGACY[sp.name] || sp.name; if (CM.SPONSOR_NAMES.indexOf(name) < 0 || seen[name]) return; seen[name] = 1;
      var fee = CM.clamp(Math.round((+sp.fee || 0) / 50) * 50, 50, cap), left = CM.clamp(Math.round(+sp.left) || rem, 1, Math.max(1, rem));
      var weeks = CM.clamp(Math.round(+sp.weeks) || left, left, 12), maxR = Math.round(fee * 0.6 * (1 + Math.floor(d.mp / 100) * 0.1)) + 50;
      var ms = (Array.isArray(sp.missions) ? sp.missions : []).slice(0, 3).map(function (m) {
        var t = m && CM.MISSIONS.filter(function (x) { return x.k === m.k; })[0]; if (!t) return null;
        var x = CM.clamp(Math.round(+m.x) || t.min, t.min, t.max);
        return { k: t.k, x: x, n: t.n.replace('{x}', x), base: CM.clamp(Math.round(+m.base) || 0, 0, 100000), reward: CM.clamp(Math.round(+m.reward) || 0, 0, maxR), done: m.done === true };
      }).filter(Boolean);
      out.push({ id: String(sp.id || 'o' + d.season + '-x-' + out.length).slice(0, 40), name: name, fee: fee, weeks: weeks, left: left, s: Math.round(+sp.s) || d.season, d: Math.round(+sp.d) || 1, paid: CM.clamp(Math.round(+sp.paid) || 0, 0, 12), fails: CM.clamp(Math.round(+sp.fails) || 0, 0, FAIL_LIMIT - 1), missions: ms });
    });
    d.sponsors = out;
    d.offerWk = Math.floor((d.day - 1) / 7);   // siempre coherente con el día (no se puede forzar otra semana)
    d.offersTaken = (Array.isArray(d.offersTaken) ? d.offersTaken : []).filter(function (x) { return typeof x === 'string' && /^o\d+-\d+-\d$/.test(x); }).slice(0, 12);
    d.sponsors.forEach(function (sp) { if (d.offersTaken.indexOf(sp.id) < 0 && /^o\d+-\d+-\d$/.test(sp.id)) d.offersTaken.push(sp.id); });
    refreshOffers(d);   // las ofertas nunca se leen del archivo: se regeneran a partir del estado
  }
  CM.sanitizeSponsors = sanitizeSponsors;

  var KEY = 'clanmanager_save_v2';
  CM.save = function (S) { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } };
  CM.load = function () { try { var s = localStorage.getItem(KEY); return s ? CM.sanitizeSave(JSON.parse(s)) : null; } catch (e) { return null; } };
  CM.wipe = function () { try { localStorage.removeItem(KEY); localStorage.removeItem('clanmanager_replays_v1'); localStorage.removeItem('clanmanager_ilreps_v1'); } catch (e) { } if (CM._resetReplayCache) CM._resetReplayCache(); };
})(typeof window !== 'undefined' ? window : globalThis);
