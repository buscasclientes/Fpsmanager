/* Datos estáticos del juego: skills, armas, rasgos, talentos, divisiones, staff... */
(function (G) {
  var CM = G.CM;

  // ---------- Skills del jugador (8, escala 0-100, hasta 110 con bonus) ----------
  CM.SKILLS = [
    { k: 'aim', ic: 'scope', n: 'Puntería', s: 'PUN', d: 'Probabilidad de acertar y techo de headshot.' },
    { k: 'hand', ic: 'mouse', n: 'Control', s: 'CTL', d: 'Control del retroceso en ráfagas y a distancia.' },
    { k: 'quick', ic: 'bolt', n: 'Rapidez', s: 'RAP', d: 'Velocidad de giro y primer disparo.' },
    { k: 'det', ic: 'flame', n: 'Determinación', s: 'DET', d: 'Rinde igual con poca vida y en clutch.' },
    { k: 'awa', ic: 'eye', n: 'Percepción', s: 'PER', d: 'Detecta flancos y enemigos fuera de visión.' },
    { k: 'mov', ic: 'run', n: 'Movimiento', s: 'MOV', d: 'Hace fallar al rival y le quita headshots.' },
    { k: 'gs', ic: 'bulb', n: 'Lectura', s: 'LEC', d: 'Elige el objetivo correcto, más HS con armas lentas.' },
    { k: 'tp', ic: 'team', n: 'Equipo', s: 'EQP', d: 'Juega bien agrupado y en fuego cruzado.' }
  ];
  CM.SKILL_KEYS = CM.SKILLS.map(function (s) { return s.k; });
  // Liderazgo: skill aparte de las 8 de juego (no cuenta en la media ni en las estrellas). Solo sube jugando en la
  // posición 1 de la alineación, cada punto cuesta la mitad que en las demás skills y da al equipo hasta +5 % (100).
  CM.LEAD = { k: 'lead', ic: 'star', n: 'Liderazgo', s: 'LID', d: 'Solo cuenta si es el líder (posición 1): sube las skills de los 5 hasta un +5 %. Sube jugando de líder.' };
  // Misma nacionalidad: si todos los titulares son del mismo país, +3 % a la skill Equipo de cada uno (se entienden mejor)
  CM.SAME_NAT = 0.03;
  CM.sameNation = function (players) { if (!players || players.length < 2) return null; var c = players[0] && players[0].country; return c && players.every(function (p) { return p && p.country === c; }) ? c : null; };
  CM.LEAD_SP = { official: 50, scrim: 15, cost: 0.5, max: 0.05 }; // progreso por partido de líder; coste por punto ×0,5

  // ---------- Países ----------
  CM.COUNTRIES = [
    ['ES', '🇪🇸', 30], ['AR', '🇦🇷', 6], ['MX', '🇲🇽', 6], ['CL', '🇨🇱', 3], ['CO', '🇨🇴', 3], ['BR', '🇧🇷', 7],
    ['PT', '🇵🇹', 4], ['FR', '🇫🇷', 7], ['DE', '🇩🇪', 6], ['SE', '🇸🇪', 6], ['DK', '🇩🇰', 6], ['FI', '🇫🇮', 4],
    ['NO', '🇳🇴', 2], ['PL', '🇵🇱', 6], ['UA', '🇺🇦', 5], ['GB', '🇬🇧', 4], ['IT', '🇮🇹', 3], ['US', '🇺🇸', 4],
    ['CZ', '🇨🇿', 3], ['NL', '🇳🇱', 3], ['TR', '🇹🇷', 3], ['EE', '🇪🇪', 2]
  ];
  CM.flag = function (c) { for (var i = 0; i < CM.COUNTRIES.length; i++) if (CM.COUNTRIES[i][0] === c) return CM.COUNTRIES[i][1]; return '🏳️'; };

  // ---------- Generador de nicks ----------
  var SA = ['kra', 'zor', 'vex', 'nu', 'bla', 'tri', 'mo', 'ka', 'ze', 'ru', 'fi', 'lo', 'sha', 'dro', 'pi', 'gri', 'ta', 'ne', 'vo', 'qu', 'ri', 'sa', 'xe', 'ju', 'bo', 'ly', 'ste', 'fu', 'ra', 'do', 'mi', 'ko', 'ar', 'el', 'ix'];
  var SB = ['ken', 'x', 'ma', 'zy', 'lo', 'do', 'rk', 'ss', 'nn', 'po', 'ix', 'on', 'ar', 'ek', 'um', 'yo', 'al', 'is', 'ez', 'ox', 'ra', 'ty', 'ck', 'nd', 'ri', 'ko'];
  var ST = ['brisa', 'Kaos', 'mantis', 'r4yo', 'Zurdo', 'pixL', 'neblina', 'tr1ple', 'Gato', 'snak3', 'orc4', 'koru', 'Tuerca', 'lince', 'chispa', 'yeti', 'm4rea', 'sombra', 'Pulpo', 'v0lt', 'Grillo', 'eskar', 'Toro', 'nuk3', 'Rayo', 'faro', 'Dardo', 'bruma', 'k1wi', 'Halc0n', 'tifon', 'jabali', 'Ocelot', 'zeph', 'Quark', 'sputn1k', 'Mamba', 'glitch', 'Turbo', 'ciclon', 'fen1x', 'Bisonte', 'Cuervo', 'vortex', 'Polvora', 'tango', 'Rubik', 'Morsa', 'alce', 'pr1sma', 'Nebula', 'h4wk', 'Pinzas', 'Kuro', 'tesla', 'Barraca', 'Cometa', 'zarza', 'Bengala', 'lobo'];
  CM.genNick = function (used) {
    for (var t = 0; t < 60; t++) {
      var n = CM.rnd() < 0.4 ? CM.pick(ST) : CM.pick(SA) + CM.pick(SB);
      if (CM.rnd() < 0.2) n = n.replace('e', '3'); else if (CM.rnd() < 0.15) n = n.replace('a', '4');
      if (CM.rnd() < 0.3) n = n.charAt(0).toUpperCase() + n.slice(1);
      if (CM.rnd() < 0.12) n += CM.ri(1, 99);
      var key = n.toLowerCase();
      if (!used || !used[key]) { if (used) used[key] = 1; return n; }
    }
    return 'player' + CM.ri(100, 9999);
  };

  CM.TEAM_NAMES = ['Ascua', 'Polaris', 'Tormenta', 'Brecha', 'Neón Sur', 'Halcones', 'Atlas Five', 'Ronin Club', 'Cobalto', 'Vanguardia', 'Eclipse', 'Orbital', 'Frontera', 'Quimera', 'Sable', 'Titanio', 'Aurora', 'Delta Cero', 'Kraken', 'Fénix Rojo', 'Lobos Grises', 'Nexo', 'Vórtice', 'Magma', 'Glaciar', 'Zafiro', 'Centauro', 'Cerbero', 'Odisea', 'Pulsar', 'Relámpago', 'Saeta', 'Tifón', 'Umbral', 'Vértigo', 'Ámbar', 'Basalto', 'Corsarios', 'Dínamo', 'Espectro', 'Fuego Fatuo', 'Gárgola', 'Hidra', 'Ícaro', 'Jaguar', 'Krypto', 'Legión', 'Mistral', 'Nómadas', 'Obsidiana', 'Pretorianos', 'Quásar', 'Rúnicos', 'Silex', 'Trueno', 'Unión 5', 'Valquiria', 'Xenon', 'Yunque', 'Zenit'];
  CM.TEAM_COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#1abc9c', '#e67e22', '#ecf0f1', '#ff6b9d', '#00d2d3', '#c8d6e5', '#ff9f43', '#5f27cd', '#10ac84', '#ee5253', '#48dbfb'];

  // ---------- Armas (stats basados en CS:GO) ----------
  // d: daño piernas/pecho/cabeza; rng: modificador de alcance; rps: disparos/s (modelo de "taps");
  // pen: penetración de blindaje; spd: velocidad (celdas/s); rew: recompensa por baja
  CM.WEAPONS = {
    glock: { n: 'Glock-18', c: 'pistol', d: [22, 37, 119], rng: 0.72, rps: 2, pen: 0.475, price: 200, spd: 3.43, rew: 300, side: 'T' },
    p2000: { n: 'P2000', c: 'pistol', d: [26, 43, 139], rng: 0.75, rps: 2, pen: 0.505, price: 200, spd: 3.43, rew: 300, side: 'CT' },
    deagle: { n: 'Desert Eagle', c: 'pistol', d: [39, 65, 206], rng: 0.8, rps: 1.67, pen: 0.932, price: 700, spd: 3.29, rew: 300 },
    mac10: { n: 'MAC-10', c: 'smg', d: [21.75, 35, 116], rng: 0.6, rps: 10, pen: 0.575, price: 1050, spd: 3.43, rew: 600, side: 'T' },
    mp9: { n: 'MP9', c: 'smg', d: [19, 32, 103], rng: 0.62, rps: 10, pen: 0.6, price: 1250, spd: 3.43, rew: 600, side: 'CT' },
    galil: { n: 'Galil AR', c: 'rifle', d: [22, 37, 119], rng: 0.82, rps: 3.33, pen: 0.775, price: 1800, spd: 3.07, rew: 300, side: 'T' },
    famas: { n: 'FAMAS', c: 'rifle', d: [22, 37, 119], rng: 0.82, rps: 3.33, pen: 0.70, price: 2050, spd: 3.14, rew: 300, side: 'CT' },
    ak47: { n: 'AK-47', c: 'rifle', d: [26, 44, 143], rng: 0.88, rps: 3.33, pen: 0.775, price: 2700, spd: 3.07, rew: 300, side: 'T' },
    m4a1: { n: 'M4A1-S', c: 'rifle', d: [24, 41, 131], rng: 0.86, rps: 4.55, pen: 0.70, price: 2900, spd: 3.21, rew: 300, side: 'CT' },
    ssg08: { n: 'SSG 08', c: 'sniper', d: [65, 109, 351], rng: 1, rps: 0.63, pen: 0.85, price: 1700, spd: 3.29, rew: 300 },
    awp: { n: 'AWP', c: 'sniper', d: [86, 143, 459], rng: 1, rps: 0.5, pen: 0.975, price: 4750, spd: 2.86, rew: 100 }
  };
  CM.FAV_WEAPONS = ['ak47', 'm4a1', 'awp', 'deagle', 'galil', 'famas', 'mp9', 'mac10', 'ssg08'];
  CM.NADES = { smoke: { n: 'Humo', price: 300 }, flash: { n: 'Flash', price: 200 }, he: { n: 'HE', price: 300 }, molo: { n: 'Molotov', price: 400 } };

  // ---------- Rasgos especiales (inspirados en el clásico) ----------
  CM.SPECIALS = {
    loyal: { n: 'Leal', d: 'Gana corazones un 25% antes.', good: 1 },
    longlived: { n: 'Longevo', d: 'Decae desde los 30 y se retira a los 42.', good: 1 },
    leader: { n: 'Líder nato', d: 'Empieza con más liderazgo y más techo, y lo sube un 25% más rápido.', good: 1 },
    fastlearner: { n: 'Aprende rápido', d: '+25% de experiencia.', good: 1 },
    cheap: { n: 'Barato', d: 'Salario -20%.', good: 1 },
    entertaining: { n: 'Showman', d: '+20% de audiencia en streams.', good: 1 },
    prodigy: { n: 'Prodigio', d: '+25% de progreso al entrenar.', good: 1 },
    pusher: { n: 'Motivador', d: 'Racha de rondas perdidas: +0,5% skills al equipo (máx 5).', good: 1 },
    slowlearner: { n: 'Aprende lento', d: '-25% de experiencia.', good: 0 },
    greedy: { n: 'Codicioso', d: 'Salario +20%.', good: 0 },
    toxic: { n: 'Tóxico', d: 'Racha de rondas perdidas: -0,5% skills a él y a un compañero (máx 5).', good: 0 },
    shortlived: { n: 'Efímero', d: 'Decae desde los 26 y se retira a los 38.', good: 0 },
    antisocial: { n: 'Antisocial', d: 'Necesita un 25% más de partidos para los corazones.', good: 0 },
    choker: { n: 'Se arruga', d: '-2% de rendimiento en 1vsX.', good: 0 },
    fragger: { n: 'Fragger', d: '+2% MOV/RAP/DET, -2% EQP/LEC/PER.', good: 2 },
    tryhard: { n: 'Tryhard', d: '+2% PUN/RAP/DET con su arma favorita; decae un 25% más rápido.', good: 2 }
  };

  // ---------- Rasgos de juego (rol + personalidad en partido). Afectan un poco a cómo juega en el motor ----------
  // ps: cambios en la personalidad (agresividad, equipo, alerta, cerebro, nervios). miss: precisión en su situación.
  CM.TRAITS = {
    entry: { n: 'Entry', role: 1, ic: 'bolt', d: 'Abre los sites: en las tácticas predefinidas va el primero por la ruta principal y busca la primera baja.', ps: { aggr: 0.08, nerve: 0.03 } },
    awper: { n: 'AWPer', role: 1, ic: 'scope', d: 'Especialista en francotirador: con la AWP falla menos; de T entra el último de la ruta principal.', miss: { awp: -0.03 } },
    support: { n: 'Soporte', role: 1, ic: 'shield', d: 'Tira la utilidad para el equipo (coge los humos del Default, flashea en las ejecuciones) y llega a los tradeos.', ps: { smart: 0.1, team: 0.08 } },
    lurker: { n: 'Lurker', role: 1, ic: 'target', d: 'Juega solo por el flanco: va por la ruta secundaria, sale tarde y no espera a la sincronización; castiga rotaciones.', ps: { team: -0.08, alert: 0.1, aggr: -0.04 } },
    anchor: { n: 'Ancla', role: 1, ic: 'box', d: 'Aguanta su site de CT (B en las defensas predefinidas) y no rota nunca.', ps: { nerve: 0.07, aggr: -0.05 }, side: 'CT' },
    igl: { n: 'Cerebro', role: 1, ic: 'flask', d: 'Lee la partida: mejor criterio con granadas y para salvar; con él vivo, el Default decide sitio antes.', ps: { smart: 0.1 } },
    rifler: { n: 'Rifler', role: 1, ic: 'target', d: 'Sólido con rifles: algo más de precisión con AK, M4, Galil y FAMAS.', miss: { rifle: -0.015 } },
    clutcher: { n: 'Clutcher', role: 0, good: 1, ic: 'star', d: 'Cuando se queda solo, sube su nivel.', miss: { solo: -0.03 } },
    iceman: { n: 'Témpano', role: 0, good: 1, ic: 'shield', d: 'No le tiemblan las manos: casi nunca se retira por nervios.', ps: { nerve: 0.15 } },
    talker: { n: 'Comunicativo', role: 0, good: 1, ic: 'mega', d: 'Canta todo lo que ve: el equipo tradea mejor.', ps: { team: 0.12, alert: 0.04 } },
    hothead: { n: 'Cabeza caliente', role: 0, good: 0, ic: 'bolt', d: 'Se pica y persigue duelos que no debe.', ps: { aggr: 0.14, nerve: -0.08, smart: -0.05 } },
    distracted: { n: 'Despistado', role: 0, good: 0, ic: 'clock', d: 'Tarda en oír y ver los flancos.', ps: { alert: -0.1 } }
  };
  // rol según sus skills (y arma favorita) + a veces un rasgo de personalidad
  CM.genTraits = function (p) {
    var s = {}, r = [], m = 0;
    CM.SKILL_KEYS.forEach(function (k) { m += p.sk[k] / 8; }); CM.SKILL_KEYS.forEach(function (k) { s[k] = p.sk[k] - m; }); // fuerza relativa de cada skill
    var sc = {
      entry: (s.mov + s.quick) / 2, awper: p.favW === 'awp' ? 200 : -99, support: (s.tp + s.gs) / 2,
      lurker: (s.awa + s.det) / 2 - s.tp * 0.5, anchor: (s.det + s.awa) / 2, igl: s.gs, rifler: (s.aim + s.hand) / 2
    };
    var nz = {}; Object.keys(sc).forEach(function (k) { nz[k] = sc[k] + CM.rf(-4, 4); });
    var roles = Object.keys(sc).sort(function (a, b) { return nz[b] - nz[a]; });
    r.push(p.favW === 'awp' ? 'awper' : roles[0] === 'awper' ? roles[1] : roles[0]);
    if (CM.rnd() < 0.55) r.push(CM.pick(['clutcher', 'iceman', 'talker', 'clutcher', 'iceman', 'talker', 'hothead', 'distracted']));
    return r;
  };

  // ---------- Cara (foto de perfil generada, original) ----------
  CM.FACE_LIM = { skin: 6, hair: 9, hc: 7, beard: 4, eyes: 3, brow: 3, mouth: 3, nose: 3 };
  CM.genFace = function (p) {
    var L = CM.FACE_LIM, r = function (n) { return Math.floor(CM.rnd() * n); };
    return { skin: r(L.skin), hair: r(L.hair), hc: r(L.hc), beard: (p && p.age < 19) ? (CM.rnd() < 0.8 ? 0 : 1) : r(L.beard), eyes: r(L.eyes), brow: r(L.brow), mouth: r(L.mouth), nose: r(L.nose),
      hs: CM.rnd() < 0.45 ? 1 : 0, gl: CM.rnd() < 0.18 ? 1 : 0, cap: CM.rnd() < 0.1 ? 1 : 0 };
  };
  CM.cleanFace = function (f, p) {
    if (!f || typeof f !== 'object') return CM.genFace(p);
    var o = {}, L = CM.FACE_LIM;
    for (var k in L) o[k] = CM.clamp(Math.floor(+f[k] || 0), 0, L[k] - 1);
    o.hs = f.hs ? 1 : 0; o.gl = f.gl ? 1 : 0; o.cap = f.cap ? 1 : 0;
    return o;
  };

  // ---------- Corazones (afinidad con el club, por partidos oficiales jugados) ----------
  CM.HEARTS = [
    { pp: 50, n: 'Corazón pequeño', b: 0.005 }, { pp: 100, n: 'Corazón mediano', b: 0.01 },
    { pp: 200, n: 'Corazón grande', b: 0.03 }, { pp: 400, n: 'Corazón de oro', b: 0.05 },
    { pp: 600, n: 'Corazón de platino', b: 0.06 }, { pp: 800, n: 'Corazón de diamante', b: 0.08 }
  ];
  CM.heartOf = function (pp) { var h = null; CM.HEARTS.forEach(function (x) { if (pp >= x.pp) h = x; }); return h; };

  // ---------- Talentos (se compran con puntos de talento al subir de nivel) ----------
  // eff: tipo de efecto en el motor. v: valor por nivel. req: nivel mínimo del jugador.
  CM.TALENTS = {
    pistols: { n: 'Pistolero', cat: 'Armas', req: 2, max: 5, eff: 'hs', w: 'pistol', v: 0.01, d: '+1% HS por nivel con pistolas.' },
    smgs: { n: 'Subfusiles', cat: 'Armas', req: 2, max: 4, eff: 'miss', w: 'smg', v: 0.01, d: '-1% fallo por nivel con subfusiles.' },
    rifles: { n: 'Fusilero', cat: 'Armas', req: 10, max: 5, eff: 'hs', w: 'rifle', v: 0.01, d: '+1% HS por nivel con fusiles.' },
    sniper: { n: 'Francotirador', cat: 'Armas', req: 10, max: 4, eff: 'miss', w: 'sniper', v: 0.015, d: '-1,5% fallo por nivel con francos.' },
    hawk: { n: 'Ojo de halcón', cat: 'Armas', req: 20, max: 2, eff: 'range', v: 0.15, d: '-15% penalización por distancia por nivel.' },
    runner: { n: 'Corredor', cat: 'Agresión', req: 2, max: 2, eff: 'evade', v: 0.012, d: 'Moviéndose, el rival falla +1,2% por nivel.' },
    opening: { n: 'Duelo inicial', cat: 'Agresión', req: 25, max: 2, eff: 'opening', v: 0.035, d: 'Si abre la ronda: -3,5% fallo por nivel.' },
    calm: { n: 'Calma', cat: 'Temple', req: 2, max: 5, eff: 'still', v: 0.006, d: 'Quieto: -0,6% fallo por nivel.' },
    resilient: { n: 'Resiliente', cat: 'Temple', req: 2, max: 5, eff: 'lowhp', v: 0.035, d: '-3,5% penalización con poca vida por nivel.' },
    lone: { n: 'Llanero solitario', cat: 'Temple', req: 15, max: 4, eff: 'solo', v: 0.002, d: 'Último vivo: +0,2% skills por nivel.' },
    clutch: { n: 'Clutch', cat: 'Temple', req: 25, max: 2, eff: 'clutch', v: 0.025, d: 'Solo o con bomba plantada: +2,5% HS por nivel.' },
    focus: { n: 'Fuego concentrado', cat: 'Sinergia', req: 2, max: 5, eff: 'focus', v: 0.006, d: 'Mismo objetivo que un compañero: -0,6% fallo.' },
    trade: { n: 'Intercambio', cat: 'Sinergia', req: 20, max: 1, eff: 'trade', v: 0.04, d: '3 s tras perder a un compañero: +4% HS a su asesino.' }
  };

  // ---------- Divisiones (pirámide de 7) ----------
  CM.DIVS = {
    7: { n: 'Hierro', lvl: 34, sponsor: 1, win: 1300, prize: 9000 },
    6: { n: 'Bronce', lvl: 40, sponsor: 1.2, win: 1900, prize: 15000 },
    5: { n: 'Plata', lvl: 47, sponsor: 1.45, win: 2600, prize: 24000 },
    4: { n: 'Oro', lvl: 54, sponsor: 1.75, win: 3500, prize: 36000 },
    3: { n: 'Esmeralda', lvl: 62, sponsor: 2.1, win: 4600, prize: 55000 },
    2: { n: 'Diamante', lvl: 71, sponsor: 2.6, win: 6200, prize: 85000 },
    1: { n: 'Master', lvl: 80, sponsor: 3.2, win: 8500, prize: 130000 }
  };

  // ---------- Valoración de medios ----------
  CM.MEDIA = [
    { mp: 0, n: 'Fuera del radar', fee: 700 }, { mp: 15, n: 'Emergente', fee: 1100 }, { mp: 40, n: 'Reconocido', fee: 1600 },
    { mp: 90, n: 'En el foco', fee: 2300 }, { mp: 180, n: 'Cabeza de cartel', fee: 3200 }, { mp: 350, n: 'Prime-Time', fee: 4500 },
    { mp: 650, n: 'Escenario mundial', fee: 6500 }
  ];

  // ---------- Staff y salas ----------
  CM.STAFF = {
    coach: { n: 'Entrenador', d: 'Más progreso diario de entrenamiento.', wage: [0, 400, 800, 1300, 2000, 3000] },
    analyst: { n: 'Analista', d: 'Sesiones de análisis (+progreso) y revisión diaria tras los partidos.', wage: [0, 450, 900, 1500, 2300, 3400] },
    pr: { n: 'Relaciones públicas', d: 'Necesario para patrocinadores. Más ofertas y mejores.', wage: [0, 350, 700, 1100, 1700, 2500] },
    scout: { n: 'Ojeador', d: 'Más y mejores prospectos para la academia; entrevistas más rápidas.', wage: [0, 300, 600, 1000, 1500, 2200] }
  };
  CM.ROOMS = {
    hardware: { n: 'Hardware de entrenamiento', d: 'Más progreso para todo el primer equipo: +12 puntos de entrenamiento al día por nivel (≈ +25–30 %).', cost: [0, 0, 15000, 40000], upkeep: [0, 0, 400, 900], max: 3 },
    screen: { n: 'Pantalla de análisis', d: 'Potencia las sesiones de análisis.', cost: [0, 0, 20000, 50000], upkeep: [0, 0, 500, 1100], max: 3 },
    academy: { n: 'Academia (plazas)', d: 'Plazas para canteranos (4/6/8).', cost: [0, 0, 10000, 25000], upkeep: [0, 0, 300, 700], max: 3 },
    interview: { n: 'Sala de entrevistas', d: 'Entrevistar 1 o 2 prospectos a la vez.', cost: [0, 0, 3000], upkeep: [0, 0, 750], max: 2 }
  };

  // ---------- Eventos aleatorios ----------
  CM.EVENTS = [
    { id: 'podcast', t: 'Podcast', cond: 'stream', p: 0.03, money: 0, mp: 2, txt: '{n} ha ido a un podcast. +2 puntos de medios.' },
    { id: 'donation', t: 'Donación', cond: 'stream', p: 0.02, money: 300, mp: 1, txt: 'Un espectador ha donado 300 € durante el stream de {n}.' },
    { id: 'meet', t: 'Meet & greet', cond: 'any', p: 0.006, money: 0, mp: 2, txt: '{n} hizo un meet & greet con fans. +2 puntos de medios.' },
    { id: 'interview', t: 'Entrevista', cond: 'mvp', p: 0.15, money: 500, mp: 1, txt: 'Entrevistan a {n} tras ser MVP. +500 €.' },
    { id: 'greatwin', t: 'Gran victoria', cond: 'win', p: 0.2, money: 0, mp: 1, txt: 'La prensa destaca la victoria del equipo. +1 punto de medios.' },
    { id: 'toxic', t: 'Multa por toxicidad', cond: 'loss', p: 0.05, money: -800, mp: 0, txt: '{n} ha sido multado por comportamiento tóxico tras perder. -800 €.' },
    { id: 'fight', t: 'Pelea en el equipo', cond: 'loss', p: 0.03, money: -500, mp: 0, txt: '{n} discutió con un compañero. Multa de 500 €.' }
  ];

  // ---------- Misiones de patrocinador ----------
  CM.MISSIONS = [
    { k: 'winMatches', n: 'Gana {x} partidos oficiales', min: 1, max: 3, r: 1 },
    { k: 'winRounds', n: 'Gana {x} rondas oficiales', min: 15, max: 40, r: 0.9 },
    { k: 'gainSP', n: 'Sube {x} puntos de skill entrenando', min: 3, max: 10, r: 0.8 },
    { k: 'scrims', n: 'Juega {x} scrims', min: 1, max: 4, r: 0.7 },
    { k: 'interviews', n: 'Termina {x} entrevistas de academia', min: 1, max: 2, r: 0.7 },
    { k: 'streams', n: 'Haz {x} días de stream', min: 2, max: 6, r: 0.6 },
    { k: 'kills', n: 'Consigue {x} bajas en partidos oficiales', min: 25, max: 70, r: 0.9 }
  ];
  // Marcas 100% ficticias (ver CM.SPONSOR_INFO en brand.js para sector, eslogan y descripción)
  CM.SPONSOR_NAMES = ['Voltaje Zero', 'Brisko Energy', 'Pixelforja', 'Mesaplex', 'Kaijuro Wear', 'Zentia Pay', 'Lunaris Móvil', 'Kryo Fizz', 'Torrix PCs', 'Ergonia Sillas', 'Tostadero Brasa', 'Fibrazul', 'Escudo Norte Seguros', 'Cursorix', 'Burgata', 'Motores Kestrel', 'Memorix', 'Sonexa Audio'];
  // nombres antiguos (partidas guardadas) → marca ficticia equivalente
  CM.SPONSOR_LEGACY = { 'NitroByte': 'Voltaje Zero', 'Clutch Energy': 'Brisko Energy', 'PixelForge': 'Pixelforja', 'HyperDesk': 'Mesaplex', 'Kaiju Gear': 'Kaijuro Wear', 'Zentro Bank': 'Zentia Pay', 'Orbit Telecom': 'Lunaris Móvil', 'FrostCola': 'Kryo Fizz', 'Vektor PCs': 'Torrix PCs', 'Lumen Chairs': 'Ergonia Sillas', 'Aurum Café': 'Tostadero Brasa', 'Rayo Fibra': 'Fibrazul', 'Cumbre Seguros': 'Escudo Norte Seguros', 'Kinetic Mice': 'Cursorix', 'Delta Snacks': 'Burgata', 'Atlas Motors': 'Motores Kestrel', 'NovaRAM': 'Memorix', 'Quanta Headsets': 'Sonexa Audio' };
})(typeof window !== 'undefined' ? window : globalThis);
