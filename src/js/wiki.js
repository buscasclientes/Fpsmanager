/* Wiki del juego: ayuda dentro de la app para que cualquiera entienda cómo funciona FPSManager.
   - CM.wiki.open(temaId?) abre una ventana a pantalla completa con buscador, índice y temas.
   - Los números salen del propio código (CM.SKILLS, CM.WEAPONS, CM.TROOMS, CM.STAFF, CM.DIVS…): si cambian los datos, la wiki se actualiza sola.
   - Los valores que viven dentro de funciones del motor (fórmulas de fire(), buy(), weekly()…) están copiados a mano: al tocar esas fórmulas hay que revisar el tema correspondiente.
   - Botón «?» en la cabecera (data-act="wiki") y enlaces contextuales «?» que se añaden solos junto a los títulos de las tarjetas (ver CTX). */
(function (G) {
  var CM = G.CM, E = CM.esc, W = CM.wiki = {};
  CM.UIX = CM.UIX || {};
  var UIX = CM.UIX;
  var st = { q: '', topic: null, hist: [], prev: null, idxScroll: 0 };
  var IDX = {};   // texto plano de cada tema (para buscar)

  // ------------------------------------------------------------------ utilidades de maquetación
  function X() { return CM.UI && CM.UI.x; }
  function sk(k) { return CM.SKILLS.filter(function (s) { return s.k === k; })[0]; }
  function M(n) { return CM.money(n).replace(/ /g, '\u00a0'); }
  function h4(t) { return '<h4>' + t + '</h4>'; }
  function p(t) { return '<p>' + t + '</p>'; }
  function ul(a) { return '<ul>' + a.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; }
  function tip(t) { return '<p class="wk-tip">' + t + '</p>'; }
  function kv(rows) { return '<div class="kv wk-kv">' + rows.map(function (r) { return '<span>' + r[0] + '</span><b>' + r[1] + '</b>'; }).join('') + '</div>'; }
  function tbl(head, rows) {
    return '<div class="wk-tw"><table class="wk-t"><tr>' + head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  }
  function lnk(id, label) { return '<button class="wk-l" data-act="wk-open" data-id="' + id + '">' + label + '</button>'; }
  function chips(a) { return '<div class="wk-chips">' + a.map(function (x) { return '<span class="chip">' + E(x) + '</span>'; }).join('') + '</div>'; }
  function pct(x, d) { return (Math.round(x * 1000 * Math.pow(10, d || 0)) / Math.pow(10, d || 0) / 10).toString().replace('.', ','); }
  function num(x, d) { return (+x).toFixed(d == null ? 0 : d).replace('.', ','); }
  function lvls(a) { return a.slice(1).map(function (v) { return CM.fmt(v); }).join(' / '); }

  // ------------------------------------------------------------------ temas
  var T = [];
  function topic(id, g, n, ic, d, kw, body) { T.push({ id: id, g: g, n: n, ic: ic, d: d, kw: kw, body: body }); }
  var GROUPS = ['Empezar', 'Tus jugadores', 'Tu club', 'El partido', 'Referencia'];

  // ---------------------------------------------------------------- EMPEZAR
  topic('juego', 'Empezar', 'Cómo se juega', 'play', 'El bucle del día, la temporada de 28 días y qué hacer al empezar.', 'dia temporada jornada avanzar bucle empezar guia primeros pasos pestañas guardado', function () {
    var D = CM.DIVS;
    return p('Diriges un <b>clan de 5 titulares</b> (empiezas con 6 jugadores y <b>' + M(60000) + '</b>). El objetivo es subir desde la división <b>' + D[7].n + '</b> hasta la <b>' + D[1].n + '</b>: hay ' + Object.keys(D).length + ' divisiones.') +
      h4('El día') +
      p('En <b>Inicio</b> pulsas «Avanzar al día N». Cada día que pasa:') +
      ul(['Tus jugadores <b>entrenan, hacen stream o descansan</b> según la actividad que les hayas puesto (' + lnk('actividades', 'Entrenar / Stream / Descansar') + ').',
        'Recuperan energía, avanzan las subastas (las entrevistas de la academia van por horas reales).',
        'En los <b>días pares</b> (2, 4, 6… 28) hay <b>partido de liga</b>. Tienes que jugarlo antes de poder avanzar. Puedes verlo en directo o pedir el «Resultado rápido».',
        'Una vez al día puedes jugar un ' + lnk('scrims', 'PCW (scrim)') + ' y una ' + lnk('liga-interna', 'liga interna') + '.',
        '<b>Miércoles, sábado y domingo</b> hay ' + lnk('torneos', 'torneos') + ' con premio para los 3 primeros si te has inscrito el día antes.',
        'Cada <b>7 días</b> (días 7, 14, 21 y 28) es el <b>cierre semanal</b>: se pagan salarios, personal y mantenimiento, cobras patrocinios, y llegan ofertas, candidatos y misiones nuevas (' + lnk('economia', 'Economía del club') + ').']) +
      h4('La temporada') +
      p('Una temporada dura <b>' + CM.SEASON_DAYS + ' días</b>: 8 equipos en liga a doble vuelta (ida y vuelta) = <b>14 jornadas</b>, una cada 2 días. Cuando llegas al día ' + CM.SEASON_DAYS + ' y avanzas, la temporada termina: premio por posición, ascensos y descensos, nuevos rivales y se acaban los contratos de patrocinio (' + lnk('liga', 'Liga y divisiones') + ').') +
      p('Cada temporada es también <b>un año de edad</b> para los jugadores: cumplen años en un día al azar de la temporada (' + lnk('progresion', 'Edad, nivel y liderazgo') + ').') +
      h4('Las 6 pestañas') +
      tbl(['Pestaña', 'Para qué sirve'], [
        ['Inicio', 'Avanzar el día, jugar el partido, torneos, PCW del día, último partido y noticias.'],
        ['Equipo', 'Alineación (5 titulares), banquillo, academia. Toca un jugador para ver su ficha.'],
        ['Tácticas', 'Planes de ataque y defensa de cada mapa y política económica (' + lnk('tacticas', 'Tácticas') + ').'],
        ['Fichajes', 'Subastas de jugadores y prospectos de la academia (' + lnk('fichajes', 'Fichajes') + ').'],
        ['Liga', 'Clasificación, jornadas y vitrina de trofeos.'],
        ['Club', 'Instalaciones, finanzas, medios, patrocinadores, personal y liga interna.']]) +
      h4('Tus primeros minutos') +
      ul(['En <b>Equipo</b> mira la alineación: los 5 primeros son los titulares y el <b>primero es el líder</b>.',
        'En <b>Club</b> toca una sala (empiezas con la de puntería y la táctica) y mete a tus jugadores a entrenar. Una sala solo admite tantos jugadores como plazas tenga (' + lnk('salas', 'Salas') + ').',
        'Revisa la <b>energía</b>: con poca energía rinden peor (' + lnk('energia', 'Energía, forma y sobrecarga') + ').',
        'Juega el partido del día 2. El día 7 cobras y pagas por primera vez: mira el balance en Club → Finanzas.',
        'Con ' + M(60000) + ' puedes construir salas nuevas o contratar personal, pero ojo: cada sala y cada persona cobra mantenimiento o sueldo cada semana.']) +
      p('Al empezar una partida, un <b>tutorial</b> te enseña las 6 pestañas con una tarjeta flotante que no bloquea: puedes pulsar «Siguiente» o «Saltar». Se repite desde Club → Partida → «Repetir el tutorial».') +
      p('Para ir más allá: ' + lnk('calendario', 'la semana de un vistazo') + ', ' + lnk('consejos', 'estrategia y consejos') + ' y ' + lnk('faq', 'preguntas frecuentes') + '.') +
      tip('La partida se guarda sola en este dispositivo. En Club → Partida puedes exportarla como texto e importarla en otro. Si el navegador no deja guardar, verás un aviso: exporta la partida para no perderla.');
  });

  topic('calendario', 'Empezar', 'La semana de un vistazo', 'news', 'Qué pasa cada día de la semana: liga, torneos, cierre semanal y renovaciones.', 'calendario semana dias lunes martes miercoles jueves viernes sabado domingo cierre semanal torneo liga horario mercado 12 horas renovacion', function () {
    var rows = [0, 1, 2, 3, 4, 5, 6].map(function (wd) {
      var day = wd + 1, ev = [];
      ev.push(day % 2 === 0 ? '<b>Partido de liga</b> (día par)' : 'Sin liga');
      for (var k in CM.CUPS) if (CM.CUPS[k].wd === wd) ev.push('<b>' + E(CM.CUPS[k].n) + '</b> a las ' + CM.CUPS[k].h);
      if (wd === 6) ev.push('<b>Cierre semanal</b> al avanzar: salarios, patrocinios, ofertas, candidatos, misiones, mercado y prospectos nuevos');
      return ['<b>' + CM.WEEKDAYS[wd] + '</b>', ev.join(' · ')];
    });
    return p('El día 1 de cada temporada es <b>lunes</b> y la temporada dura 4 semanas (' + CM.SEASON_DAYS + ' días). La cabecera muestra siempre el día de la semana («Mié · Día 3 de 28»). La liga se juega los <b>días pares</b> (2, 4, 6… 28), así que en las semanas 1 y 3 cae en martes, jueves y sábado, y en las semanas 2 y 4 en lunes, miércoles, viernes y domingo. La semana 1:') +
      tbl(['Día', 'Qué pasa'], rows) +
      h4('Todos los días') +
      ul(['Entrenamiento, stream o descanso de cada jugador, recuperación de energía y vuelta de la forma hacia lo normal.', 'Un ' + lnk('scrims', 'PCW') + ' contra el equipo que elijas (los de la IA se anotan solos con una hora) y una ' + lnk('liga-interna', 'liga interna') + '.', 'Las subastas que acaban ese día se resuelven al avanzar; si quedan menos de 8, entran jugadores nuevos.', 'Las entrevistas de la academia avanzan y los cumpleaños caen en un día al azar.']) +
      h4('En tiempo real (aunque no avances días)') +
      ul(['<b>Mercado de fichajes:</b> cada <b>12 horas reales</b> las subastas sin pujas se cambian por jugadores nuevos (' + lnk('fichajes', 'Fichajes') + ').', '<b>Sesiones de entrenamiento:</b> duran ' + Object.keys(CM.SESSION || {}).map(function (k) { return CM.SESSION[k].min; }).join(' / ') + ' minutos reales (' + lnk('salas', 'Salas') + ').']) +
      h4('Fin de temporada') +
      p('Al avanzar el día ' + CM.SEASON_DAYS + ': premio por posición, ascensos y descensos, fin de los contratos de patrocinio, se van libres los jugadores cuyo contrato acaba y no renovaste, <b>vacaciones</b> (todos empiezan la temporada nueva con la energía al máximo y sin sobrecargas), se borran las inscripciones a torneos y los plazos que pasaban de temporada (subastas, pruebas, entrevistas) se ajustan al nuevo calendario.');
  });

  topic('consejos', 'Empezar', 'Estrategia y consejos', 'bulb', 'Qué funciona mejor según cientos de temporadas simuladas: dinero, entrenamiento y fichajes.', 'consejos estrategia guia ayuda como ganar ascender dinero rentable invertir ahorrar fichar entrenar intensidad simulacion', function () {
    return p('Estos consejos salen de <b>simular cientos de temporadas</b> con distintas formas de llevar el club (herramientas <code>sim_season</code> y <code>sim_economy</code>). Los números son orientativos: tu partida variará.') +
      h4('El dinero') +
      tbl(['Forma de llevar el club (4 temporadas)', 'Caja al final', 'Qué pasa'], [
        ['No gastar, sin patrocinios ni torneos', '≈42.000 €', 'Los salarios suben con el nivel: <b>pierde dinero</b> cada temporada.'],
        ['No gastar + torneos', '≈69.000 €', 'Los torneos dan ≈15.000 € por temporada: ya no se arruina.'],
        ['Invertir en salas + patrocinios + torneos', '≈60.000 €', 'La 1.ª temporada cuesta ≈40.000 €; desde la 2.ª se recupera. Llega a Plata u Oro.'],
        ['Fichar con los premios', '≈70.000–160.000 €', 'El que más progresa: nivel medio de 30 a 50–56 y Oro en 4 temporadas.']]) +
      ul(['<b>Firma patrocinadores cuanto antes</b> (necesitas ' + lnk('staff', 'RR. PP.') + '): cuota + misiones dan 30.000–60.000 € por temporada, más que la liga.', '<b>Inscríbete en todos los ' + lnk('torneos', 'torneos') + '</b>: son gratis y pagan bien. Solo cuidado con la energía (−10 por partido).', 'Construir salas sale caro el primer año pero se nota en el nivel; el mantenimiento semanal suma: mira el balance en Club → Finanzas.', 'Nunca te quedes en ' + lnk('economia', 'números rojos') + ': a los 21 días la directiva vende a tu mejor jugador.']) +
      h4('El entrenamiento') +
      tbl(['Hábito (1 temporada)', 'Puntos de skill del equipo'], [['Solo jugar los partidos', '≈+54'], ['Entrenar siempre en Normal', '≈+160'], ['Gestionar la energía (Intensa con energía, descanso si baja)', '≈+176'], ['Gestionar + liga interna diaria', '≈+188'], ['Todo a la vez gestionando (salas, sesiones, liga interna, PCW)', '≈+259']]) +
      p('Un club que entrena en Normal sube la media de sus jugadores unos 3,4 puntos la primera temporada y unos 8 en tres temporadas. Casi la mitad sale de los <b>partidos oficiales</b>: jugarlos (y ganarlos con buena nota) es lo que más hace progresar. Ojo: los rivales de la IA también mejoran (unos 2 por temporada, ' + lnk('progresion', 'ver aquí') + '): sin gestionar, la primera temporada se acaba a mitad de tabla; gestionando, en dos o tres temporadas los pasas.') +
      ul(['<b>Intensa</b> rinde un 45 % más, pero con menos de ' + CM.OVERLOAD_EN + ' de energía puede causar <b>sobrecarga</b> (3–5 días fuera y −10 % en partido). Regla que funciona: Intensa con 55 o más de energía, descanso por debajo de 35 (' + lnk('energia', 'Energía') + ').', 'Los <b>jóvenes progresan mucho más rápido</b>: el factor de edad del entrenamiento es 3 por debajo de 18 años, 2 hasta 23, 1,5 hasta 28 y 1 hasta 35. Desde los 28 empieza el declive (' + lnk('progresion', 'Edad') + ').', 'Cuando una skill llega a su <b>límite</b> ya no sube: cambia la skill que entrena o pásalo a otra sala (el juego lo hace solo si hay hueco).', 'La ' + lnk('liga-interna', 'liga interna') + ' y el ' + lnk('scrims', 'PCW') + ' son baratos y sirven sobre todo para que progresen los suplentes, que no juegan los oficiales.']) +
      h4('Los fichajes') +
      ul(['Mira el <b>potencial</b> (límites) y la edad, no solo el nivel actual: un jugador de 19 años con potencial alto valdrá el doble en dos temporadas.', 'Las pujas que vas ganando <b>reservan</b> ese dinero: no pujes por más de lo que puedes pagar.', 'Vuelve cada 12 horas: el mercado se renueva y puede salir una ganga.', 'El ' + lnk('prestigio', 'prestigio') + ' trae mejores prospectos y personal: ascender y salir en los medios compensa.']);
  });

  topic('liga', 'Empezar', 'Liga, divisiones y premios', 'trophy', 'Puntos, ascensos, descensos y cuánto se cobra por cada puesto.', 'liga division hierro bronce plata oro esmeralda diamante master ascenso descenso premio clasificacion puntos', function () {
    var D = CM.DIVS, mult = [1, 0.7, 0.5, 0.4, 0.3, 0.25, 0.2, 0.15];
    var rows = [7, 6, 5, 4, 3, 2, 1].map(function (d) { var x = D[d]; return ['<b>' + E(x.n) + '</b><br><small>nivel ' + x.lvl + '</small>', M(x.win), M(x.prize), '×' + num(x.sponsor, 2)]; });
    return p('Cada división es una liga de <b>8 equipos</b> que se juegan entre sí dos veces. Una <b>victoria da 3 puntos</b>; no hay empates (si empatan a rondas se alarga con prórroga). Se ordena por puntos, luego por diferencia de rondas y luego por rondas a favor.') +
      h4('Ascensos y descensos') +
      ul(['<b>Los 2 primeros suben</b> de división (salvo en ' + E(D[1].n) + ').', '<b>Los 2 últimos bajan</b> (7º y 8º; salvo en ' + E(D[7].n) + ').', 'Quien termina 1º gana además un trofeo en la vitrina (pestaña Liga).', 'Si no cambias de división, se quedan los equipos que acabaron entre el 3º y el 6º; el resto se sustituye por equipos nuevos de ese nivel.']) +
      h4('Las 7 divisiones') +
      tbl(['División', 'Por victoria', 'Premio 1º', 'Patroc.'], rows) +
      p('<small>«Nivel» es la media de skills con la que se generan los equipos de esa división. «Patroc.» multiplica las cuotas que ofrecen los patrocinadores.</small>') +
      h4('Premio de final de temporada') +
      p('Es el premio de la división multiplicado por tu posición final: ' + mult.map(function (m, i) { return (i + 1) + 'º ×' + num(m, 2); }).join(' · ') + '. Ejemplo en ' + E(D[7].n) + ': 1º ' + M(D[7].prize) + ', 4º ' + M(Math.round(D[7].prize * 0.4)) + '.') +
      p('Aparte, <b>cada victoria de liga</b> paga el premio por victoria de tu división y suma <b>3 puntos de medios</b> (una derrota, 0,5). Ver ' + lnk('economia', 'Economía del club') + '.') +
      h4('Torneos semanales') +
      p('Miércoles, sábado y domingo hay torneos de 8 equipos con premio para los 3 primeros. No suman a la clasificación de la liga. Todo en ' + lnk('torneos', 'Torneos semanales') + '.');
  });

  // ---------------------------------------------------------------- JUGADORES
  topic('skills', 'Tus jugadores', 'Las 8 skills', 'scope', 'Qué hace cada skill en el partido y en qué sala se entrena.', 'skills habilidades puntería control rapidez determinación percepción movimiento lectura equipo aim fallo headshot retroceso reaccion', function () {
    var info = {
      aim: 'Es la que más pesa. <b>Fallo base</b> de cada disparo: ≈50% con 30, 38% con 50, 29% con 70, 22% con 90 y 16% con 100. También sube el <b>headshot</b>: 15% con PUN 50, 21% con 70, 26% con 90.',
      hand: 'Reduce el castigo por <b>distancia</b> (hasta −30% con 100) y por <b>ráfaga</b>: con armas automáticas (AK, M4, Galil, FAMAS, subfusiles) cada bala seguida añade fallo (hasta +25%) y CTL lo recorta. El primer disparo es más limpio: −0,22% de fallo por cada punto sobre 60.',
      quick: 'Es el <b>tiempo de reacción</b> al ver a un rival: ≈0,15 s con RAP 65; cada punto más o menos cambia ≈6,5 ms (con 30 tarda ≈0,38 s). También gira más rápido hacia los ruidos. Con 100 o más mejora el primer disparo.',
      det: 'Con <b>menos de 60 de vida</b> la puntería empeora (hasta +12% de fallo); DET lo reduce: nada con 40 o menos, −22% de ese castigo con 70 y −45% con 100. En inferioridad numérica o herido, por encima de 75 resta fallo y por debajo suma (±0,22% por punto). Decide también si se retira herido: con menos de 45 de vida lo hace con probabilidad 60% × (1 − DET/100).',
      awa: 'Probabilidad de <b>notar a un rival que le llega por un lado</b> (fuera de su campo de visión): ≈4% + 0,8% por punto (PER 50 → 44%; PER 80 → 68%; ×0,7 si va en movimiento). Gira antes hacia flancos. Los CT atentos reaccionan antes a pasos y rotaciones.',
      mov: 'Es una skill defensiva: <b>hace fallar al rival</b>. Cada punto sobre 30 suma +0,26% de fallo al que le dispara (×1,2 si va en movimiento): MOV 70 ≈ +12%. Con 100 o más le quita además headshots. Y le ayuda a disparar justo después de parar.',
      gs: '<b>Elige mejor el objetivo</b> y la granada: es la «cabeza» del jugador. Quieto en su ángulo, apunta mejor (−0,18% de fallo por punto sobre 60). Con armas lentas (AWP, SSG) y LEC 100+ mete más headshots. Ayuda a decidir cuándo <b>salvar</b> el arma.',
      tp: 'Premia <b>jugar agrupado</b>: si dispara al mismo rival que un compañero, resta fallo (−0,26% por punto sobre 40: EQP 80 ≈ −10%). Y con compañeros pegados (a menos de 2,2 celdas) sufre menos el castigo por apilarse (−1,1% por punto). Mejora los tradeos.'
    };
    var h = p('Cada jugador tiene <b>8 skills</b> de 0 a 100 (pueden llegar a 110 con bonus). Cada una tiene un <b>límite natural</b> (la marca blanca en la ficha): no se puede entrenar por encima. La media de las 8 es el número grande que ves en cada jugador.') +
      p('Estas son las 8 y lo que hacen realmente en el motor (resumido de <code>fire()</code>):');
    h += CM.SKILLS.map(function (s) {
      var r = CM.roomOfSkill(s.k), R = r && CM.TROOMS[r];
      return '<div class="wk-card"><div class="wk-ct"><i>' + CM.ic(s.ic) + '</i><b>' + E(s.n) + '</b><span class="tag">' + s.s + '</span></div><p class="wk-sm">' + E(s.d) + '</p><p>' + info[s.k] + '</p><p class="wk-room">Se entrena en: <b>' + (R ? E(R.n) : '—') + '</b></p></div>';
    }).join('');
    h += h4('Cómo se mejoran') +
      p('Se entrenan en las <b>salas de entrenamiento</b> del club. Cada sala trabaja una o dos skills (' + lnk('salas', 'Salas') + '). Qué tanto sube cada día depende de la edad, del nivel de la skill, del personal y de las instalaciones (' + lnk('actividades', 'Entrenar') + ').') +
      p('También suben un poco con los partidos de ' + lnk('liga-interna', 'liga interna') + ' y las revisiones del analista (' + lnk('staff', 'Personal') + ').') +
      tip('Tocar una skill en la ficha de un jugador lo cambia a la sala que la entrena (si está construida y tiene plaza).');
    return h;
  });

  topic('estrellas', 'Tus jugadores', 'Estrellas y potencial', 'star', 'Cómo se calculan las estrellas, qué es el potencial y los límites ocultos.', 'estrellas potencial limite marca blanca joya entrevista valoracion nivel medio', function () {
    return p('Las <b>estrellas</b> resumen la media de las 8 skills del jugador:') +
      ul(['Media <b>28 o menos</b> → ½ estrella.', 'Media <b>90 o más</b> → 5 estrellas.', 'Entre medias, sube de ½ en ½ de forma lineal (media 59 ≈ 3 estrellas; media 75 ≈ 4).']) +
      h4('Potencial') +
      p('El <b>potencial</b> es hasta dónde puede llegar: cada skill tiene un <b>límite</b> (en la ficha, la marca blanca sobre la barra y el número tras la barra: <code>62/78</code>). Las estrellas de potencial se dibujan en otro color tras las estrellas actuales y <b>solo aparecen cuando conoces los 8 límites</b> del jugador.') +
      p('En las subastas de Fichajes ves «Potencial NN»: es la <b>media de sus 8 límites</b>.') +
      h4('Límites ocultos (?)') +
      p('A los <b>prospectos de la academia</b> no les ves los límites (se muestran como «?»). Se descubren con la <b>sala de entrevistas</b>: la entrevista dura unas horas reales (6 h con el ojeador inicial, 1 h menos por nivel) y va revelando los límites poco a poco. Al fichar a un prospecto se revelan todos. Ver ' + lnk('fichajes', 'Fichajes y academia') + '.') +
      h4('Subir el límite') +
      p('Los jugadores de academia y los de <b>20 años o menos</b> ganan <b>1 punto de límite en cada cumpleaños</b> (etiqueta dorada «+N límite»). En la ficha aparece un botón «+1» junto a cada skill para subir su límite. Quien ficha de la academia con 15 años o menos recibe 5 puntos de límite de golpe.') +
      p('Las <b>joyas</b> (etiqueta dorada) son prospectos de 15 años con límites mucho más altos. Son raros (≈0,3% por prospecto, más con mejor ojeador y más prestigio del club).');
  });

  topic('energia', 'Tus jugadores', 'Energía, forma y sobrecarga', 'bolt', 'Qué pasa cuando tu equipo está cansado o en mala racha.', 'energia forma sobrecarga cansancio cansado agotado racha fisio psicologo lesion descanso gimnasio zona de descanso', function () {
    var I = CM.INTENSITY;
    return p('Cada jugador del primer equipo tiene dos barras de 0 a 100: <b>energía</b> (empieza en 100) y <b>forma</b> (empieza en 50).') +
      h4('Energía') +
      tbl(['Energía', 'Estado'], [['75 o más', 'Fresco'], ['50–74', 'Bien'], ['30–49', 'Cansado'], ['15–29', 'Agotado'], ['menos de 15', 'Al límite']]) +
      ul(['<b>En el partido:</b> por debajo de 50, todas sus skills bajan hasta un <b>−12%</b> (con 25 de energía, −6%).',
        '<b>Entrenando:</b> por debajo de 50 progresa menos (con 25 de energía, el 67% de lo normal; con 0, el 35%).',
        '<b>Se gasta</b> al entrenar (Suave ' + I.light.en + ', Normal ' + I.normal.en + ', Intensa ' + I.hard.en + ' por día), al jugar un partido oficial (−10), un scrim (−6) y una liga interna (−6).',
        '<b>Se recupera cada día</b> más cuanto más cansado está: +' + CM.ENREC.base + ' de base y +' + String(CM.ENREC.k).replace('.', ',') + ' por cada punto que le falte hasta 100 (con 80 de energía, +10; con 30, +17), +4 por nivel de la zona de descanso, +2 por nivel del fisioterapeuta; descansando, +' + CM.ENREC.rest + ' extra; haciendo stream, 3 menos.',
        '<b>Cómo se equilibra:</b> entrenando en Normal y jugando la liga, la energía se queda hacia 70 (sin castigo). En Intensa todos los días baja de 30 tras los partidos y llegan las sobrecargas, así que conviene alternarla con días de descanso: es lo que más progreso da sin lesiones. Con PCW y liga interna cada día en Intensa, la zona de descanso a nivel 3–4 evita casi todas las sobrecargas (de unas 10 por temporada a menos de 1) y el equipo llega a la liga con energía.']) +
      p('En Inicio sale un aviso si alguien de la alineación tiene menos de 30 de energía.') +
      h4('Forma') +
      tbl(['Forma', 'Estado'], [['75 o más', 'En racha'], ['60–74', 'Bien'], ['40–59', 'Normal'], ['25–39', 'Bajo'], ['menos de 25', 'Hundido']]) +
      ul(['<b>Efecto:</b> entre −6% (forma 0) y +6% (forma 100) en todas las skills del partido; además ±10% en el progreso de entrenamiento.',
        '<b>Sube o baja tras cada partido</b> según su rating y si ganasteis (hasta ±9, y ±2 por ganar o perder). Los scrims cuentan la mitad.',
        '<b>Vuelve sola a 50</b>: un 6% de la distancia cada día (más rápido si está por debajo y tienes psicólogo).']) +
      h4('Sobrecarga') +
      p('Entrenar en <b>intensidad Intensa y quedarse por debajo de ' + CM.OVERLOAD_EN + ' de energía</b> puede lesionar: cada día hay una probabilidad de hasta el 30% (mayor cuanto menos energía). Si ocurre, el jugador queda <b>3–5 días de descanso obligatorio</b>, no entrena ni hace stream, pierde 8 de forma y, si lo alineas, <b>juega un 10% peor</b>. El fisioterapeuta la reduce un 8% por nivel y su especialidad «Prevención» a la mitad.') +
      tip('Receta sencilla: Intensa mientras tenga 55 o más de energía, Normal por debajo y un día de descanso si baja de 35. Es lo que más mejora sin lesiones (Intensa todos los días mejora parecido pero con 1–2 sobrecargas por jugador y temporada), y construye la zona de descanso y el gimnasio (' + lnk('salas', 'Salas') + ').');
  });

  topic('actividades', 'Tus jugadores', 'Entrenar, Stream y Descansar', 'train', 'Las 3 actividades diarias de un jugador y cuánto da cada una.', 'entrenar stream descansar actividad intensidad suave normal intensa progreso entrenamiento puntos dia hardware', function () {
    var I = CM.INTENSITY;
    return p('En la ficha de cada jugador del primer equipo eliges su actividad. Se aplica <b>cada día</b> al avanzar.') +
      h4('Entrenar') +
      p('Necesita una <b>sala con plaza libre</b> (' + lnk('salas', 'Salas') + '). Cada día suma <i>puntos de progreso</i> a una skill: <b>100 puntos = +1 de skill</b>. Los puntos son:') +
      p('<code>(0,5 × nivel del entrenador + factor edad + factor skill + nivel de hardware) × 12</code>, y luego se multiplica por la sala, la intensidad, la energía y la forma.') +
      tbl(['Edad', 'Factor', 'Nivel de la skill', 'Factor'], [['Menos de 18', '3', 'Menos de 39', '2,5'], ['18–23', '2', '39–55', '1,5'], ['24–28', '1,5', '56–74', '0,75'], ['29–35', '1', '75–89', '0,5'], ['36 o más', '0', '90 o más', '0']]) +
      ul(['<b>Ejemplo:</b> 19 años, skill 50, sin entrenador y hardware nivel 1: (0 + 2 + 1,5 + 1) × 12 = 54 puntos al día → ≈0,5 de skill al día en una sala de nivel 1.',
        'Con entrenador nivel 3 y hardware nivel 3 serían (1,5 + 2 + 1,5 + 3) × 12 = 96 puntos. Con skills bajas (menos de 39) se sube mucho más rápido: así los primeros meses se notan.',
        '<b>Intensidad:</b> Suave ×' + I.light.mult + ' (−' + I.light.en + ' energía), Normal ×' + I.normal.mult + ' (−' + I.normal.en + '), Intensa ×' + I.hard.mult.toString().replace('.', ',') + ' (−' + I.hard.en + '; riesgo de sobrecarga, ver ' + lnk('energia', 'Energía') + ').',
        '<b>Sala:</b> ×1 / ×1,18 / ×1,36 / ×1,55 según su nivel (1–4). La especialidad del entrenador suma ×1,2 en su sala. El rasgo «Prodigio» suma ×1,25.',
        'Una skill <b>nunca pasa de su límite</b>. Si la skill entrenada llega al tope, el asistente cambia a la otra de la sala, o a otra sala; si no queda nada que mejorar, el jugador pasa a descansar y te avisa.']) +
      h4('Stream') +
      p('Gana dinero y fama, pero <b>no entrena</b> y recupera 3 de energía menos al día.') +
      ul(['Espectadores = (fama × 30 + 40) × (1,2 si es Showman) × (1 + 5% por nivel de medios).', 'Ingresos = 60 € fijos (donaciones y suscripciones) + espectadores × 0,6 € (+15% con un community manager). Con fama 0 son ≈84 € al día; con fama 5, ≈174 €.', 'Cada día de stream da +0,15 de fama, y hay un 4% de que ocurra un evento (podcast: +2 medios; donación: +300 €).', 'Cuenta para las misiones de patrocinadores «Haz N días de stream».']) +
      h4('Descansar') +
      p('Recupera <b>+22 de energía extra</b> al día (además de lo normal). No entrena ni cobra stream. Es lo que hace automáticamente un jugador sin sala o sin nada que entrenar.') +
      h4('Academia') +
      p('Los canteranos <b>no eligen actividad</b>: se entrenan solos cada día en su skill de foco (al 85% de eficacia y sin gastar energía). En su ficha tocas una skill para fijar el foco.');
  });

  topic('salas', 'Tus jugadores', 'Salas de entrenamiento', 'club', 'Qué sala sube cada skill, plazas, costes y mantenimiento por nivel.', 'salas entrenamiento instalaciones aimlab reflejos tactica mentalidad equipo gimnasio descanso hardware pantalla academia entrevistas construir mejorar plazas mantenimiento', function () {
    var cards = CM.TROOM_KEYS.map(function (k) {
      var R = CM.TROOMS[k], c = R.cost.slice(1);
      return '<div class="wk-card"><div class="wk-ct"><i>' + CM.ic(R.ic) + '</i><b>' + E(R.n) + '</b>' + (R.sk.length ? R.sk.map(function (q) { return '<span class="tag">' + sk(q).s + '</span>'; }).join('') : '') + '</div><p class="wk-sm">' + E(R.d) + '</p>' +
        '<div class="kv wk-kv"><span>Coste nv 1 / 2 / 3 / 4</span><b>' + lvls([0].concat(c)) + '</b><span>Mantenimiento/sem</span><b>' + lvls(R.upkeep) + '</b></div></div>';
    }).join('');
    var other = Object.keys(CM.ROOMS).map(function (k) { var R = CM.ROOMS[k]; return ['<b>' + E(R.n) + '</b><br><small>' + E(R.d) + ' Hasta nivel ' + R.max + '.</small>', lvls(R.cost.slice(1)), lvls(R.upkeep.slice(1))]; });
    var s = p('Las <b>salas de entrenamiento</b> son donde se mejoran las skills. Están en el plano de <b>Club</b>: toca una sala para construirla, mejorarla, ver quién está dentro y elegir la skill y la intensidad de cada uno.') +
      h4('Qué sala sube qué') +
      cards +
      p('<small>Empiezas con la sala de puntería y la sala táctica en nivel 1; el resto hay que construirlas. El coste de cada nivel se paga al construir o mejorar; el mantenimiento, <b>cada semana</b>.</small>') +
      h4('Niveles') +
      tbl(['Nivel', 'Plazas', 'Multiplicador'], [['1', '3', '×1'], ['2', '4', '×1,18'], ['3', '5', '×1,36'], ['4', '6', '×1,55']]) +
      ul(['Las <b>plazas</b> son los jugadores que pueden entrenar a la vez en esa sala. Si está llena, hay que mejorarla o sacar a alguien.', 'El <b>multiplicador</b> es sobre los puntos de progreso diarios (' + lnk('actividades', 'Entrenar') + ').']) +
      h4('Gimnasio y zona de descanso') +
      ul(['<b>Gimnasio:</b> entrenar gasta un <b>8% menos de energía por nivel</b> (nivel 4: −32%).', '<b>Zona de descanso:</b> todos recuperan <b>+4 de energía al día por nivel</b>.']) +
      h4('Otras instalaciones') +
      tbl(['Instalación', 'Coste desde nv 2', 'Mant./sem desde nv 2'], other) +
      ul(['<b>Hardware:</b> cada nivel suma 12 puntos de progreso diarios a todos los que entrenan. Es la mejora más rentable al principio.', '<b>Pantalla de análisis:</b> potencia las sesiones de análisis (nivel 2: +5, nivel 3: +10 a la base del analista). Necesita un analista (' + lnk('staff', 'Personal') + ').', '<b>Academia:</b> 4 / 6 / 8 plazas de canteranos.', '<b>Sala de entrevistas:</b> 1 o 2 entrevistas a la vez.', 'Estas instalaciones empiezan en nivel 1 y <b>se pueden bajar</b> devolviéndote la mitad del coste del nivel.']);
    if (CM.SESSION) {
      s += h4('Sesiones en tiempo real') +
        p('Además del entrenamiento diario, puedes arrastrar a un jugador a una sala para una <b>sesión en tiempo real</b> que dura unos minutos reales y suma sus puntos al terminar:') +
        tbl(['Intensidad', 'Duración', 'Energía', 'Progreso'], Object.keys(CM.SESSION).map(function (k) { var q = CM.SESSION[k]; return [E(q.n), q.min + ' min', '−' + q.en, '×' + num(q.mult, 1)]; })) +
        p('<small>La energía se paga al empezar y lo que se gana queda fijado desde el principio. Hace falta energía suficiente (coste + 5) y que la skill no esté en su límite. Las sesiones tienen sus propios puestos (tantos como plazas tiene la sala), aparte de quienes entrenan allí cada día; un jugador puede hacer las dos cosas, pero la sesión le quita energía y eso rebaja su entrenamiento diario.</small>');
    }
    return s;
  });

  topic('staff', 'Tus jugadores', 'Personal y especialidades', 'team', 'Entrenador, analista, fisio, psicólogo, RR. PP. y ojeador.', 'staff personal entrenador analista fisioterapeuta psicologo relaciones publicas ojeador especialidad sueldo contratar despedir candidatos analisis', function () {
    var rows = CM.STAFF_ROLES.map(function (k) { var S = CM.STAFF[k]; return ['<b>' + E(S.n) + '</b>', E(S.d), lvls(S.wage)]; });
    var h = p('El <b>personal</b> se gestiona en Club → Personal del club. Cada puesto lo ocupa <b>una persona</b> con un nivel (1–5) y una <b>especialidad</b>. Cobra un sueldo semanal según su nivel. Los candidatos <b>se renuevan cada semana</b>.') +
      tbl(['Puesto', 'Qué hace', 'Sueldo/sem nv 1…5'], rows) +
      ul(['<b>Fichar</b> a un candidato cuesta ≈2 semanas de su sueldo (de −20% a +25% según la persona).', '<b>Despedir</b> cuesta 2 semanas de sueldo; si fichas a alguien que sustituye a otro, pagas ese despido.', 'Empiezas con relaciones públicas y ojeador de nivel 1.']) +
      h4('Qué hace cada uno exactamente') +
      ul(['<b>Entrenador:</b> +6 puntos de progreso al día por nivel para todos (el progreso base de un joven suele ser ≈48).',
        '<b>Analista:</b> activa la <b>sesión de análisis</b> de un jugador: durante 7 días entrena más (+(2 × nivel del analista + bonus de la pantalla) × 12 puntos al día). Es gratis, solo una a la vez y máximo 2 por jugador y temporada. Además, tras cada partido oficial revisa a un jugador y le da +0,2 de skill por cada nivel del analista.',
        '<b>Fisioterapeuta:</b> +2 de energía al día por nivel y menos riesgo de sobrecarga.',
        '<b>Psicólogo:</b> las derrotas bajan menos la forma (−10% por nivel) y la forma baja se recupera antes.',
        '<b>Relaciones públicas:</b> <b>imprescindible para tener patrocinadores</b>. Cada nivel añade una oferta más y sube un 8% las cuotas (' + lnk('patrocinadores', 'Patrocinadores') + ').',
        '<b>Ojeador:</b> más prospectos en la academia (2 + nivel), que se quedan más días, entrevistas más cortas (6 h con nivel 0–1, 5 h, 4 h, 3 h y 2 h con nivel 5; también acorta las que están en marcha) y más probabilidad de joyas (' + lnk('fichajes', 'Fichajes') + ').']) +
      h4('Prestigio del club') +
      p('El <b>prestigio</b> va de 0 a 12: la división (Hierro 0 … Master 6) más el nivel en los medios (0–6). El personal de nivel alto solo ficha por clubes con prestigio: hasta nivel 2 cualquiera, nivel 3 con prestigio 3, nivel 4 con 6 y nivel 5 con 9. Quien ya trabaja en tu club se queda aunque bajes. El prestigio también atrae mejores prospectos a la academia: cada punto sube su nivel en 1 y sus límites en 0,8, y hace más probables las joyas (+10 % por punto).') +
      h4('Especialidades');
    h += tbl(['Puesto', 'Especialidad', 'Efecto'], Object.keys(CM.STAFF_SPECS).reduce(function (a, k) {
      CM.STAFF_SPECS[k].forEach(function (s) { a.push([E(CM.STAFF[k].n), '<b>' + E(s.n) + '</b>', E(s.d)]); }); return a;
    }, []));
    return h;
  });

  topic('talentos', 'Tus jugadores', 'Talentos y rasgos', 'gem', 'Rol en el campo, carácter y talentos que se compran al subir de nivel.', 'talentos rasgos roles entry awper soporte lurker ancla cerebro rifler clutcher temporizador leal longevo toxico tryhard fragger specials traits talents nivel puntos', function () {
    var roles = Object.keys(CM.TRAITS).filter(function (k) { return CM.TRAITS[k].role; });
    var pers = Object.keys(CM.TRAITS).filter(function (k) { return !CM.TRAITS[k].role; });
    function trow(k) { var q = CM.TRAITS[k]; return '<div class="trow ' + (q.role ? 'role' : q.good ? 'good' : 'bad') + '"><i>' + CM.ic(q.ic) + '</i><div><b>' + E(q.n) + '</b><small>' + E(q.d) + '</small></div></div>'; }
    function srow(k) { var q = CM.SPECIALS[k]; return '<div class="trow ' + (q.good === 1 ? 'good' : q.good === 0 ? 'bad' : 'role') + '"><i>' + CM.ic(q.good === 0 ? 'minus' : 'plus') + '</i><div><b>' + E(q.n) + '</b><small>' + E(q.d) + '</small></div></div>'; }
    var cats = {}, ord = [];
    Object.keys(CM.TALENTS).forEach(function (k) { var q = CM.TALENTS[k]; if (!cats[q.cat]) { cats[q.cat] = []; ord.push(q.cat); } cats[q.cat].push(q); });
    return p('Un jugador tiene tres tipos de «etiquetas», que no hay que confundir:') +
      h4('1. Rasgos de juego (en el partido)') +
      p('Su <b>rol</b> (el primero) y a veces una <b>personalidad</b>. Cambian ligeramente cómo juega en el motor. Se ven en la ficha, en «Rasgos en partido».') +
      '<div class="traits wk-tr"><small>Roles</small>' + roles.map(trow).join('') + '<small style="margin-top:6px">Personalidad</small>' + pers.map(trow).join('') + '</div>' +
      h4('2. Carácter (fuera del partido)') +
      p('Afectan a salario, progreso, edad y rachas. Tienen 0, 1 o 2 por jugador. Se ven en la ficha, en «Carácter fuera del partido».') +
      '<div class="traits wk-tr">' + Object.keys(CM.SPECIALS).map(srow).join('') + '</div>' +
      h4('3. Talentos (se compran)') +
      p('Al subir de nivel el jugador gana <b>1 punto de talento</b> (etiqueta «+N talento» en la plantilla). Se gasta en la ficha, sección Talentos, con el botón «+». Cada talento tiene un nivel mínimo del jugador y un máximo de niveles. Los rivales de la IA los reparten solos.') +
      p('<b>Experiencia:</b> subir del nivel N al siguiente cuesta 60 + 25 × N de XP (nivel 1 → ' + CM.xpNeeded(1) + ', nivel 10 → ' + CM.xpNeeded(10) + '). Un partido oficial da 30 XP a menores de 25 años (26 hasta 29, 22 hasta 36, 12 de ahí en adelante); un scrim solo 10/8/6/4; la liga interna 5. «Aprende rápido» ×1,25 y «Aprende lento» ×0,75.') +
      ord.map(function (c) {
        return '<h5>' + E(c) + '</h5>' + tbl(['Talento', 'Nivel mín.', 'Máx.', 'Efecto'], cats[c].map(function (q) { return ['<b>' + E(q.n) + '</b>', q.req, q.max, E(q.d)]; }));
      }).join('');
  });

  topic('progresion', 'Tus jugadores', 'Edad, nivel, corazones y liderazgo', 'heart', 'Cómo evolucionan los jugadores con los años y los partidos.', 'edad retirada declive cumpleaños liderazgo lider corazones afinidad fama mapa favorito arma favorita salario valor', function () {
    return h4('Edad') +
      ul(['Una temporada (' + CM.SEASON_DAYS + ' días) = <b>un año</b>. Cada jugador cumple en un día de la temporada.', 'A partir de <b>28 años</b> las skills empiezan a bajar poco a poco (desde los 30 con «Longevo» y desde los 26 con «Efímero»): suave hasta los 31 y más rápido desde los 32 (tabla abajo).', 'Se <b>retiran</b> a los 40 (42 «Longevo», 38 «Efímero»). Si te quedas con menos de 5 jugadores llega un refuerzo de emergencia de nivel bajo.', 'Los de academia que cumplen 20 años tienen <b>14 días</b> para subirlos al primer equipo: si no, se venden solos por el 70% de su valor.']) +
      tbl(['Edad', 'Pérdida al día', 'Media perdida por temporada'], [28, 29, 30, 31, 32, 33, 34, 35, 36, 37].map(function (a) { var d = CM.declinePts(a); return [a, (d / 100).toFixed(2).replace('.', ',') + ' de skill', '−' + (d * CM.SEASON_DAYS / 100 / 8).toFixed(1).replace('.', ',')]; })) +
      h4('Jugar también hace mejorar') +
      p('Tras cada partido tus jugadores suben skills según lo que hicieron (bajas → puntería, headshots → manejo, primeras bajas → rapidez, clutches → decisión, asistencias → trabajo en equipo, plantes y desactivados → sentido de juego). Un <b>partido oficial</b> (liga o torneo) reparte unos ' + Math.round(CM.MATCH_SP.official * 3) + ' puntos de progreso por jugador; un PCW, ' + Math.round(CM.MATCH_SP.scrim * 3) + '. Se multiplica por su nota en el partido (×0,6 a ×1,6) y por la edad (×1,15 hasta 24 años, ×0,8 desde 30). Los oficiales son la actividad que más hace progresar por partido.') +
      h4('Los rivales también mejoran') +
      p('Los equipos de la IA progresan como un club normal: <b>entrenan cada día</b> con instalaciones propias que dependen de la división (en Hierro, hardware 1 y sin entrenador; en Master, hardware 3 y entrenador 4) y <b>mejoran jugando</b> liga, torneos y PCW, aunque sacan la mitad de cada partido que tus jugadores. También envejecen igual. En una temporada sus titulares suben unos 2 puntos de media; un club que entrena sube unos 3–4, así que <b>gestionar bien es lo que te hace pasarles</b>.') +
      h4('Corazones (afinidad con el club)') +
      p('Cada <b>partido oficial</b> con tu club suma afinidad (10 puntos; ×1,25 con «Leal», ×0,8 con «Antisocial»). Al llegar a ciertos umbrales ganan un corazón, que da un bonus a <b>todas sus skills en el partido</b>:') +
      tbl(['Corazón', 'Partidos oficiales', 'Bonus'], CM.HEARTS.map(function (h) { return [E(h.n), Math.round(h.pp / 10), '+' + pct(h.b, 1) + '%']; })) +
      p('<small>Al fichar a alguien la afinidad vuelve a 0.</small>') +
      h4('Nombre') +
      p('Puedes <b>cambiar el nombre</b> de cualquier jugador de tu equipo desde su ficha (botón «Cambiar nombre», encima de «Quitar de la alineación»): entre 2 y 16 caracteres, con letras, números, espacio, _ - . y distinto del de tus otros jugadores. Se guarda al momento y sale un aviso en Noticias.') +
      h4('Liderazgo') +
      ul(['<b>Liderazgo</b> es una skill más de la ficha (0–100, con su límite natural), aparte de las 8 de juego: no cuenta en la media ni en las estrellas.', 'El <b>jugador en posición 1 de la alineación</b> es el líder. Para cambiarlo: en su ficha, «Hacer líder».', 'Su Liderazgo da <b>a todas las skills de los 5 jugadores</b> un bono de hasta <b>+5 %</b> (Liderazgo 40 = +2 %, 100 = +5 %). Solo cuenta el del líder.', 'No se entrena en salas: <b>solo sube jugando de líder</b>, y cada punto <b>cuesta la mitad</b> que en cualquier otra skill: unos +1 por partido oficial y +0,3 por PCW (×1,25 si es «Líder nato», que además empieza con más liderazgo y más techo). Los puntos de límite de los canteranos también se pueden poner en Liderazgo.', 'Los veteranos suelen tener más liderazgo que los jóvenes. Cada punto suma 1,5 € al salario.']) +
      h4('Misma nacionalidad') +
      p('Si <b>todos los titulares son del mismo país</b>, se entienden mejor: <b>+3 % a la skill Equipo</b> de cada uno durante el partido (también los rivales de la IA). En Equipo → Alineación se indica si lo cumples.') +
      h4('Fama') +
      p('Sube +0,25 por partido oficial (+1 si eres el MVP) y +0,15 por día de stream. Aumenta el <b>salario</b> (+20 € por punto) y el <b>valor</b> del jugador, las visitas de su stream y los puntos de medios del club.') +
      h4('Favoritos') +
      p('Cada jugador tiene un <b>arma favorita</b> (la prefiere al comprar y falla un 2% menos con ella al primer disparo) y un <b>mapa favorito</b> (+3% a todas sus skills en ese mapa; en liga, torneos y PCW se juega en Medina, Borgo y Depósito).') +
      h4('Salario y valor') +
      p('<b>Salario semanal</b> = 0,8 × total de skills + 3,5 × nivel + 10 × liderazgo + 20 × fama, con ajustes por rasgos de carácter («Barato» −20%, «Codicioso» +20%) y por el nivel de medios del club (hasta +75%). Un jugador de media 50 cobra unos 350 € a la semana.') +
      p('<b>Valor de mercado</b>: crece de forma exponencial con el total de skills, con la fama y, si es joven, con el margen que le queda hasta su límite. Es lo que se usa para subastas y ventas.');
  });

  // ---------------------------------------------------------------- CLUB
  topic('liga-interna', 'Tu club', 'Liga interna 1v1 / 2v2 / 3v3', 'games', 'Duelos entre tus propios jugadores para ganar experiencia y skill.', 'liga interna 1v1 2v2 3v3 duelos ranking entrenamiento interno partido a medida alineación equipos amistoso programar jornada enfrentamientos crear partidos hora agenda horario minutos directo en vivo reloj programado', function () {
    var L = CM.ILEAGUE;
    return p('En Club → Liga interna pulsas <b>1 contra 1</b>, <b>2 contra 2</b> o <b>3 contra 3</b>. <b>Se puede jugar una vez al día</b>.') +
      ul(['Participan los jugadores del primer equipo sin sobrecarga y con <b>15 o más de energía</b>. Necesitas al menos el doble de jugadores que el tamaño del equipo (4 para 2v2, 6 para 3v3).', 'Los equipos se forman <b>al azar</b>. Si sobra gente, esa no juega.', 'Se juega una liguilla todos contra todos con <b>partidos de verdad</b> (el mismo motor que la liga): en Arena gana quien llega a 5 rondas y en Patio quien llega a 7, con cambio de lado a mitad y prórroga si empatan.', 'Gana quien tiene más victorias; desempata la diferencia de rondas.']) +
      h4('Qué reciben los jugadores') +
      ul(['<b>−6 de energía</b> a cada participante.', '<b>+5 de experiencia</b> a cada uno.', '<b>Una skill al azar</b> de las 2 del modo sube ≈0,2 (≈0,3 los ganadores). Es un complemento para los suplentes: un partido oficial hace progresar bastante más.', '<b>Forma:</b> +3 al equipo campeón, −1,5 al último y +0,5 al resto.']) +
      tbl(['Modo', 'Mapa', 'Entrena'], [1, 2, 3].map(function (m) {
        return ['<b>' + E(L[m].n) + '</b>', E(CM.MAPS[L[m].map].name), L[m].sk.map(function (q) { return sk(q).s; }).join(' + ')];
      })) +
      h4('Los mapas') +
      ul(['Para 1v1 y 2v2 eliges el mapa de puntería (Arena o Plaza) encima de los botones; el 3v3 siempre es en Patio.', '<b>Arena (puntería)</b>, para 1v1 y 2v2: una sala rectangular con tres carriles (izquierda, centro y derecha), muros cortos y cajas. Sin bomba ni compras: todos salen con rifle, chaleco y deagle, y cada uno avanza por un carril hasta encontrar al rival. Rondas de 1 minuto: gana quien elimina al otro equipo. Premia la puntería y la rapidez.', '<b>Plaza (puntería)</b>, para 1v1 y 2v2: un patio de arena con grupos de cajas (de madera y militares verdes) y dos pasarelas de piedra elevadas en forma de L: arriba a la izquierda (pasarela del fondo con escalera al patio y plataforma con borde escalonado) y su copia girada abajo a la derecha. Los CT salen en el rincón de arriba a la izquierda y los T en el de abajo a la derecha; en las otras esquinas están la torre y la caseta. Desde lo alto se ve el patio, pero el borde tapa a quien está justo debajo. Mismas reglas que Arena: rifle para todos y sin bomba.', '<b>Patio (bomba)</b>, para 3v3: un mapa pequeño con dos sitios arriba (B a la izquierda, A a la derecha), la base CT entre los dos, un pasillo largo hacia cada sitio y un medio con conectores que suben a ambos. Se compra como en un partido normal y se planta la bomba. Premia el juego en equipo.']) +
      p('Tras jugar, en la lista de partidos hay un botón <b>Ver</b> para ver cualquiera de ellos en el visor (es la repetición exacta). Se pueden ver los de la última liga interna hasta que recargues el juego.') +
      p('Cuenta tu <b>energía y forma</b>: un jugador cansado rinde peor en los duelos.') +
      h4('La hora de cada partido') +
      p('Cada partido dura una hora y <b>no pueden coincidir dos</b>. En la tarjeta ves la <b>agenda de hoy</b> y eliges la hora con minutos: <b>cualquier hora del día</b>, de 00:00 a 23:59 (por ejemplo, 18:15). Si choca con algo, te avisa debajo.') +
      h4('En directo a la hora que elijas') +
      ul(['La hora es la del <b>reloj de tu móvil</b>. Si eliges una hora que todavía no ha llegado, el partido queda <b>programado</b>: sale en la agenda «en espera» y en «Programado» con la cuenta atrás.',
        'Cuando llega la hora, el partido se juega y <b>se abre solo en el visor</b> para que lo veas en directo (si tienes la app abierta). Si la tenías cerrada, se juega al volver a abrirla y lo ves con «Ver».',
        'Si la hora ya ha pasado o es ahora, se juega al momento y se abre el visor.',
        'En una <b>jornada programada</b> cada partido se juega a su hora: puedes ver uno a las 18:15 y el siguiente a las 19:30.', 'Si vuelves a abrir «Crear partidos» con la jornada ya programada, la ves entera (jugados y pendientes): puedes <b>añadir más partidos</b> (hasta 8, del mismo modo) o quitar con la X los que aún no se han jugado. Si los quitas todos antes de jugar ninguno, puedes volver a programar la liga ese día.', 'Los <b>amistosos</b> del día se ven todos en la tarjeta («Amistosos de hoy»), cada uno con su botón «Ver».',
        '<b>Ya</b> adelanta un partido programado para jugarlo ahora; la <b>X</b> lo cancela y libera la hora.',
        'Si <b>avanzas de día</b> antes de la hora, lo programado se juega al cerrar el día (sin directo).']) +
      ul(['El <b>partido de liga</b> es a las ' + CM.hh(CM.AGENDA.league) + '.', 'Los <b>torneos</b> ocupan ' + CM.AGENDA.cupDur + ' horas desde su hora (Copa del Miércoles 16:00, Sábado y Domingo 18:00).', 'El <b>PCW</b> se juega a la hora en que se anotó el rival; si a esa hora ya tienes algo, elige otro rival.', 'La <b>liga interna</b> ocupa 1 hora. En una jornada programada cada partido lleva su propia hora y se juegan en ese orden.', 'Cada <b>amistoso</b> ocupa 1 hora.']) +
      h4('Crear partidos: tú eliges quién juega') +
      p('Los botones 1 contra 1, 2 contra 2 y 3 contra 3 sortean los equipos. Con <b>Crear partidos</b> los montas tú. Para cada partido pones a cada jugador en el lado <b>A</b>, en el <b>B</b> o fuera (–). El lado A empieza atacando.') +
      ul(['<b>Jornada de liga</b>: eliges el modo (1v1, 2v2 o 3v3) y el mapa, y vas añadiendo enfrentamientos (hasta ' + CM.IL_PLAN_MAX + '). Un jugador puede jugar varios. Es la liga interna del día, así que <b>cuenta para el ranking</b> (+3 puntos por victoria y +1 por derrota) y da experiencia y skill como la normal. Cuesta 6 de energía el primer partido y 2 más por cada partido extra. Solo juega el primer equipo.', '<b>Amistoso</b>: de 1 contra 1 a 5 contra 5, también con la <b>academia</b>. Mapas: Arena y Plaza siempre, Patio desde 2 contra 2, Medina, Borgo y Depósito solo en 5 contra 5. Se juegan <b>hasta ' + CM.CUSTOM.max + ' al día</b> y no gastan la liga del día. Frente a la liga interna gastan un 75 % menos de energía (' + CM.fmt1(CM.CUSTOM.en) + ') y dan un 25 % menos de experiencia (' + CM.fmt1(CM.CUSTOM.xp) + '); <b>no dan skill, forma, dinero ni puntos de ranking</b>.', '<b>Equilibrar por nivel</b> hace dos lados parejos con los jugadores que hayas marcado (o con el primer equipo si no has marcado a nadie).', 'Al pulsar <b>Jugar y ver</b> (o cuando llega la hora programada) se abre el visor. En una jornada, al acabar cada partido eliges si ver el siguiente o terminar. Después, el botón <b>Ver la jornada</b> la vuelve a poner entera; funciona hasta que recargues.']) +
      h4('Ranking de la temporada') +
      p('Cada modo tiene su ranking de jugadores que se reinicia cada temporada: puntos = (equipos − posición) × 2 + victorias, sumados partida a partida. Se muestran V, D y títulos (veces campeón).') +
      tip('Es una forma barata de dar experiencia y algo de skill a los suplentes, a costa de un poco de energía.');
  });

  topic('amigos', 'Tu club', 'Retos entre amigos', 'games', 'Reta a tus amigos con un enlace y mira el partido los dos.', 'amigos reto retos retar enlace compartir whatsapp exhibicion revancha resultado', function () {
    return p('En <b>Club → Retos entre amigos</b> puedes retar a cualquier amigo que tenga FPSManager a un partido suelto. No hace falta cuenta: tu equipo viaja dentro del enlace. Para jugar una liga entera contra otros mánagers, mira <b>Ligas online</b>.') +
      h4('Cómo funciona') +
      ul(['<b>Retar a un amigo</b>: eliges el mapa (Medina, Borgo, Depósito, Patio, Plaza o Arena) y se crea un enlace con tu alineación de ahora (skills, forma y energía) y, en los mapas de 5 contra 5, tu táctica de ese mapa. Compártelo por WhatsApp, cópialo o usa el botón Compartir del móvil.',
        'Tu amigo abre el enlace, ve tus 5 jugadores contra los suyos y pulsa <b>Jugar el reto</b>. Se juega una sola vez: si vuelve a abrirlo, ve el mismo resultado.',
        'Al acabar le sale el marcador, <b>Ver el partido</b> y <b>Enviar el resultado</b>. Cuando te llega ese enlace, tu móvil vuelve a simular el partido con los mismos datos: veis exactamente el mismo partido, ronda a ronda.',
        'Si alguien abre un enlace que no es suyo ni para él, solo ve el resultado (como espectador).']) +
      h4('Qué cuenta y qué no') +
      ul(['Es una <b>exhibición</b>: no gasta energía ni ocupa hora en la agenda, y no da dinero, experiencia ni puntos de skill.',
        'En la tarjeta ves tu balance contra amigos y los últimos retos (se guardan en este dispositivo, fuera de la partida).',
        'Si la táctica que llega no se puede usar, el partido se juega con las tácticas de serie (te lo avisa).']) +
      tip('En iPhone, la app instalada en la pantalla de inicio guarda su partida aparte de Safari. Si el enlace se abre en Safari, cópialo y pégalo en la app: <b>Club → Retos entre amigos → Tengo un enlace</b>.');
  });
  topic('online', 'Tu club', 'Ligas online', 'cloud', 'Juega una liga contra tus amigos u otros mánagers: un partido cada día a las 22:00.', 'online multijugador liga ligas amigos codigo unirse liga rapida ranking elo nick cuenta recuperar recuperacion codigo denunciar 22:00 jugadores reales internet', function () {
    return p('En <b>Club → Ligas online</b> juegas contra otros mánagers de verdad, de España y del resto de Europa. Es una competición <b>aparte de tu temporada</b>: tu liga de siempre sigue igual.') +
      h4('Empezar') +
      ul(['Escribe un <b>nick</b> y pulsa <b>Entrar y subir mi club</b>. No pide correo ni contraseña.',
        'Te sale un <b>código de recuperación</b> (16 letras y números). <b>Guárdalo</b> (una captura vale): es lo único que te devuelve tu club si cambias de móvil o borras los datos del navegador. No se lo pases a nadie.']) +
      h4('Tres formas de jugar') +
      ul(['<b>Liga rápida</b>: entras en una liga abierta con otros jugadores. Empieza sola cuando hay 8 equipos, o a las 24 horas si hay 4 o más.',
        '<b>Liga con amigos</b>: la creas, pasas el <b>código de 6 letras</b> (hay botón de WhatsApp) y, cuando estéis todos (de 2 a 8), pulsas <b>Empezar la liga</b>.',
        '<b>Unirme con un código</b>: para entrar en la liga de un amigo.']) +
      h4('Cómo se juega') +
      ul(['Hay <b>un partido cada día a las 22:00</b> (hora de Madrid), a doble vuelta: contra cada rival, uno en casa y otro fuera. La primera jornada es el día después de empezar.',
        'Los partidos <b>se juegan solos en el servidor</b>, aunque no tengas el juego abierto. Al día siguiente ves el marcador, la clasificación y puedes <b>ver el partido</b> entero.',
        'Juega <b>tu equipo de ahora</b>: tu alineación, su forma, su energía y tus tácticas de cada mapa (Medina, Borgo y Depósito). Mientras tienes el juego abierto, tu club se actualiza solo cada 15 minutos. Antes de las 22:00, abre el juego o pulsa <b>Actualizar mi club ahora</b>.',
        'Entrenar y fichar en tu partida mejora también tu equipo online, pero <b>como mucho +3 de media al día</b>: así nadie puede inflar su equipo de golpe.',
        '3 puntos por victoria; a igualdad de puntos manda la diferencia de rondas. El <b>Ranking</b> ordena a todos los clubes por ELO (sube más si ganas a uno mejor que tú).',
        'Puedes jugar hasta 3 ligas a la vez. De una liga que ya ha empezado no se puede salir.']) +
      h4('Respeto') +
      ul(['Los nicks, nombres de liga y de club ofensivos no se admiten. Si tu club se llama de forma ofensiva, online aparece como «Clan» y un número.',
        'Si ves un nombre ofensivo, pulsa el icono que hay junto al club para denunciarlo. Con varias denuncias pasa a un nombre neutro.']) +
      tip('Lo que ven los demás: tu nick, el nombre y escudo del club, la media de tu equipo y tus resultados. Tu alineación y tus tácticas solo se ven en los partidos ya jugados.');
  });
  topic('torneos', 'Tu club', 'Torneos semanales', 'trophy', 'Copa del Miércoles, Torneo del Sábado y Open del Domingo: inscripción, cuadro y premios.', 'torneo torneos copa open miercoles sabado domingo inscripcion inscribirse premio cuadro cuartos semifinal final tercer puesto invitados', function () {
    var rows = [7, 6, 5, 4, 3, 2, 1].map(function (d) {
      return ['<b>' + E(CM.DIVS[d].n) + '</b>'].concat(Object.keys(CM.CUPS).map(function (k) { var b = CM.DIVS[d].win * CM.CUPS[k].f; return [1, 0.5, 0.25].map(function (x) { return CM.fmt(Math.round(b * x / 50) * 50); }).join(' / '); }));
    });
    return p('Cada semana hay <b>tres torneos</b> de 8 equipos por eliminatorias: cuartos de final, semifinal, final y partido por el tercer puesto. Se juegan el mismo día, uno tras otro.') +
      tbl(['Torneo', 'Día y hora', 'Participantes'], Object.keys(CM.CUPS).map(function (k) { var C = CM.CUPS[k]; return ['<b>' + E(C.n) + '</b>', CM.WEEKDAYS[C.wd] + ', ' + C.h, 'Tu división + ' + C.guests + ' invitado' + (C.guests > 1 ? 's' : '') + ' de la división superior (' + (C.guests + 1) + ' en Hierro, Bronce y Plata' + (C.guests >= 3 ? ', uno de ellos de dos divisiones más arriba' : '') + ')']; })) +
      h4('Inscripción') +
      ul(['En <b>Inicio → Torneos</b> ves los torneos de los próximos 7 días con sus premios. Pulsa <b>Inscribirse</b>; es gratis y se puede cancelar.', 'La inscripción <b>se cierra el día anterior</b>: el mismo día del torneo ya no puedes apuntarte.', 'Los equipos de la IA <b>se inscriben solos</b>. En cada torneo ves quiénes están ya inscritos (por ejemplo «Inscritos: ZENI, XENO, UMBR, FNRO + 3 invitados · queda 1 plaza»).', 'Si no te inscribes, el torneo se juega sin ti y no aparece el cuadro.']) +
      h4('El día del torneo') +
      ul(['Al empezar el día ves a quién te toca en cuartos. El partido aparece en Inicio con «Ver en directo» o «Resultado rápido». Si ese día también hay liga, juegas primero la liga.', 'Si ganas, pasas a semifinal y luego a la final; si pierdes en semifinal, juegas el <b>tercer puesto</b>. Si caes en cuartos, se acaba para ti.', 'Si avanzas el día sin jugar tus partidos, se juegan solos en resultado rápido.', 'El cuadro con todos los resultados se ve en la tarjeta de Torneos durante 3 días.']) +
      h4('Premios (1º / 2º / 3º)') +
      tbl(['División'].concat(Object.keys(CM.CUPS).map(function (k) { return E(CM.CUPS[k].n); })), rows) +
      ul(['El premio del campeón es un número de victorias de liga de tu división: ' + Object.keys(CM.CUPS).map(function (k) { return E(CM.CUPS[k].n) + ' ' + String(CM.CUPS[k].f).replace('.', ','); }).join(', ') + '. El 2º cobra la mitad y el 3º un cuarto.', 'El campeón suma <b>4 puntos de medios</b> y un <b>trofeo</b> en la vitrina; el 2º, 2 puntos, y el 3º, 1. Cada victoria suma 1 punto de medios más.']) +
      h4('Cómo cuentan') +
      tbl(['', 'Liga', 'Torneo', 'PCW'], [['Puntos en la clasificación', 'Sí', 'No', 'No'], ['Dinero por victoria', 'Sí', 'No (solo el premio final)', 'No'], ['Experiencia, fama, corazones', 'Oficial', 'Oficial', 'Reducida'], ['Energía por partido', '−10', '−10', '−6'], ['Misiones de victorias y bajas', 'Sí', 'Sí', 'No']]) +
      tip('Un torneo completo son hasta 3 partidos el mismo día (−30 de energía). Si el domingo hay liga y torneo, deja a los titulares descansar el sábado o rota con el banquillo.');
  });

  topic('scrims', 'Tu club', 'PCW (scrims)', 'play', 'Partidos de entrenamiento contra otros equipos: el tablón diario y los PCW de la IA.', 'scrim scrims pcw amistoso entrenamiento rival mision tablon anotado aceptar', function () {
    return p('Un <b>PCW</b> (<i>practice clan war</i>, también llamado <b>scrim</b>) es un partido amistoso contra cualquier equipo de tu liga. Se juega desde <b>Inicio → PCW del día</b>, <b>una vez al día</b>, en directo o rápido.') +
      ul(['Cada día <b>los equipos de la IA se anotan solos</b> en el tablón de PCW con una hora («busca PCW 19:00»); cambian de un día a otro.', 'Puedes <b>elegir rival</b> entre todos los equipos de tu liga (por defecto, el anotado más cercano a ti en la tabla). <b>Aceptan al momento</b>, estén anotados o no.', 'Los anotados que no juegan contigo hacen PCW entre ellos al acabar el día (ganan experiencia y algo de skill). Los resultados salen al día siguiente en la misma tarjeta.']) +
      tbl(['', 'Partido oficial', 'Scrim'], [
        ['Puntos de liga y premios', 'Sí', 'No'], ['Experiencia de los jugadores', '12–30 (según edad)', '4–10 (según edad)'], ['Experiencia de liderazgo', '24', '7'],
        ['Energía', '−10', '−6'], ['Forma', 'Normal', 'La mitad'], ['Fama, corazones y estadísticas de temporada', 'Sí', 'No'],
        ['Progreso de skills por jugar (tus jugadores)', '≈22 puntos según su rating', 'La mitad'],
        ['Misión «Juega N scrims»', 'No', 'Sí'], ['Misiones de victorias, rondas y bajas', 'Sí', 'No']]) +
      p('Sirven para <b>probar tácticas</b> sin arriesgar la clasificación, dar experiencia a los jugadores y cumplir misiones de patrocinador. Pero cuestan energía: no los hagas con el equipo agotado antes de un partido de liga.');
  });

  topic('economia', 'Tu club', 'Economía del club', 'sell', 'De dónde sale y a dónde va el dinero; el cierre semanal.', 'dinero economia finanzas salarios mantenimiento premios ingresos gastos semanal medios numeros rojos balance', function () {
    return p('En Club → Finanzas ves el saldo y el <b>balance semanal fijo</b> (patrocinios − salarios − personal − instalaciones). Los pagos se hacen cada <b>7 días</b> (4 cierres por temporada).') +
      h4('Ingresos') +
      ul(['<b>Premio por victoria de liga</b> (según división, ver ' + lnk('liga', 'Liga') + ').', '<b>Premio de final de temporada</b> según tu posición.', '<b>Torneos</b> semanales: premio para los 3 primeros (' + lnk('torneos', 'Torneos') + ').', '<b>Patrocinadores:</b> la cuota semanal y las misiones cumplidas (' + lnk('patrocinadores', 'Patrocinadores') + ').', '<b>Stream</b> de los jugadores (' + lnk('actividades', 'Stream') + ').', '<b>Ventas</b> de jugadores y eventos (donaciones de 300 €, entrevistas tras ser MVP de 500 €).']) +
      h4('Gastos') +
      ul(['<b>Salarios</b> del primer equipo, cada semana. Los de la academia no cobran.', '<b>Personal:</b> sueldo semanal de cada puesto.', '<b>Instalaciones:</b> mantenimiento semanal de cada sala y mejora construida (' + lnk('salas', 'Salas') + ').', '<b>Fichajes</b>, compras de personal y obras: se pagan al momento.', '<b>Concentración</b> (Club): una semana en la que el primer equipo entrena un 30 % más; cuesta 3 victorias de liga de tu división. Es en qué gastar el dinero cuando las salas ya están al máximo.', '<b>Despidos:</b> 2 semanas de sueldo.', '<b>Multas</b> por eventos tras perder (800 € por toxicidad, 500 € por pelea; ≈5% y 3% tras cada derrota).', '<b>Penalización</b> por rescindir un patrocinio.']) +
      h4('Números rojos') + ul(['Con saldo negativo <b>no puedes fichar, construir ni contratar personal</b>.', 'Desde el <b>3.er día</b> en rojo los jugadores cobran tarde y pierden <b>1 de forma al día</b>.', 'A los <b>14 días</b>, aviso de la directiva; a los <b>21</b>, <b>venta forzosa</b> de tu jugador más valioso al 70% de su valor (si solo tienes 5 en el primer equipo, se vende uno de la academia o se despide al personal más caro). Si sigues en rojo, otra medida cada 7 días.', 'Para salir: vende jugadores, haz stream, baja salas de nivel o firma patrocinadores.']) +
      h4('Medios') +
      p('Los <b>puntos de medios</b> miden lo conocido que es tu club y suben las cuotas de patrocinio, los streams y los salarios. Detalle en ' + lnk('prestigio', 'Medios y prestigio') + '.') +
      h4('Cuánto se mueve en una temporada') +
      tbl(['Concepto (Hierro–Plata)', 'Por temporada'], [['Premios de liga', '17.000–34.000 €'], ['Torneos (inscrito en todos)', '12.000–36.000 €'], ['Patrocinio + misiones', '30.000–65.000 €'], ['Salarios', '18.000–35.000 €'], ['Personal y mantenimiento', '3.500–15.000 €']]) +
      p('<small>Medias de las simulaciones de economía; ver ' + lnk('consejos', 'Estrategia y consejos') + '.</small>');
  });

  topic('prestigio', 'Tu club', 'Medios y prestigio', 'star', 'Lo conocido que es tu club y lo que eso te abre: patrocinios, personal y prospectos.', 'prestigio medios fama puntos de medios nivel emergente reconocido foco cartel prime time mundial personal prospectos joyas', function () {
    var M0 = CM.MEDIA, mx = function (pr) { return Math.min(5, 2 + Math.floor(pr / 3)); };
    return p('Dos medidas de lo grande que es tu club: los <b>medios</b> (puntos que vas sumando) y el <b>prestigio</b> (división + nivel de medios).') +
      h4('Puntos de medios') +
      ul(['Victoria de liga <b>+3</b> (derrota +0,5); victoria en torneo +1; podio de torneo +4 / +2 / +1.', 'Cada misión de patrocinador cumplida, +1.', 'Eventos: podcast o meet & greet de tus streamers (+2), gran victoria (+1)…', 'Cada cierre semanal, un 4 % de la fama de los 5 titulares (la fama sube jugando partidos oficiales y siendo MVP).']) +
      tbl(['Nivel de medios', 'Puntos', 'Cuota base de patrocinio/sem'], M0.map(function (m) { return [E(m.n), m.mp, M(m.fee)]; })) +
      p('Más medios = mejores cuotas de patrocinio, más espectadores en los streams y, también, <b>salarios más altos</b> (hasta +75 %).') +
      h4('Prestigio (0–12)') +
      p('Prestigio = <b>(7 − división)</b> (Hierro 0 … Master 6) + <b>nivel de medios</b> (0 Fuera del radar … 6 Escenario mundial).') +
      tbl(['Prestigio', 'Nivel máximo del personal que ficha', 'Prospectos de la academia'], [0, 3, 6, 9, 12].map(function (pr) { return [String(pr), String(mx(pr)), '+' + pr + ' de nivel, +' + num(pr * 0.8, 1) + ' de límite, joyas ×' + num(1 + pr * 0.1, 1)]; })) +
      ul(['El personal que ya trabaja contigo <b>se queda</b> aunque bajes de prestigio.', 'En el modal de candidatos verás un aviso si el prestigio te limita.']) +
      h4('Qué ofrece el juego según creces') +
      tbl(['Temporada (media simulada)', 'Medios', 'Patrocinio medio/sem', 'Mercado (nivel medio / límite)', 'Prospectos (límite medio)'], [
        ['1.ª', 'Emergente–Reconocido', '≈1.000 €', '31 / 48', '54'], ['2.ª', 'En el foco', '≈1.800 €', '34 / 51', '57'], ['3.ª', 'En el foco–Cabeza de cartel', '≈2.700 €', '39 / 56', '60'], ['5.ª', 'Cabeza de cartel', '≈4.700 €', '47 / 64', '63 (73 con ojeador y RR. PP. al máximo)']]) +
      tip('Ascender y salir en los medios se retroalimentan: más prestigio trae mejor personal y mejores canteranos, que te hacen ganar más.');
  });

  topic('patrocinadores', 'Tu club', 'Patrocinadores', 'mega', 'Contratos, misiones semanales, penalización por rescindir y cooldown.', 'patrocinio patrocinador contrato mision cuota penalizacion rescindir cooldown relaciones publicas oferta racha derrotas', function () {
    var Ms = CM.MISSIONS;
    return p('Los patrocinadores son marcas ficticias que <b>pagan una cuota cada semana</b> a cambio de que cumplas sus misiones. Necesitas un <b>responsable de relaciones públicas</b> (' + lnk('staff', 'Personal') + ').') +
      h4('Ofertas y contratos') +
      ul(['Cada semana ves <b>1 oferta más que tu nivel de RR. PP.</b> (hasta 6). Son siempre las mismas esa semana: no sirve subir y bajar el nivel para «re-tirar».', 'Cada oferta indica cuota semanal, duración (en semanas) y hasta qué día es válida (cierre semanal).', 'La cuota depende de tu <b>nivel de medios</b>, de la <b>división</b> y de RR. PP. (+8% por nivel). Ejemplo en Hierro, medios «Fuera del radar», RR. PP. 1: entre ≈570 y ≈950 € por semana.', 'Máximo <b>3 contratos a la vez</b>. Un mismo patrocinador no se repite.', 'Los contratos <b>no pasan de una temporada</b>: al acabarla se terminan todos.', 'No firmará nadie contigo si llevas <b>4 derrotas seguidas</b>.']) +
      h4('Misiones') +
      p('Cada patrocinador te propone <b>3 misiones por semana</b> (se renuevan en el cierre semanal). Solo cuenta lo que haces <b>después de firmar</b>. Al completar una cobras su recompensa y ganas +1 de medios.') +
      tbl(['Misión', 'Objetivo (mín–máx)'], Ms.map(function (m) { return [E(m.n.replace('{x}', 'N')), m.min + '–' + m.max]; })) +
      p('<small>La recompensa de cada misión es una fracción de la cuota (entre ≈20% y ≈60%), con +10% por cada 100 puntos de medios.</small>') +
      h4('Si no cumples') +
      ul(['Si una semana no completas <b>ninguna</b> misión de un patrocinador, suma un aviso. A los 2 avisos te lo advierte; a los <b>3 rompe el contrato</b> (esa semana no paga) y no vuelve a negociar contigo en 28 días.', 'También se marchan si llevas <b>4 o más derrotas seguidas</b>.']) +
      h4('Rescindir') +
      p('Puedes romper un contrato desde Club → Patrocinadores. Pagas una penalización según las semanas que queden: <b>2 × la cuota</b> (queda 1 semana), <b>2,5 ×</b> (2 semanas) o <b>3 ×</b> (3 o más). Esa marca <b>no negociará contigo durante 21 días</b>.') +
      tip('Los 3 huecos de patrocinio son la mejor fuente de dinero fijo. Firma ofertas de la duración que pueda cubrir la temporada y cumple al menos una misión a la semana.');
  });

  topic('fichajes', 'Tu club', 'Fichajes, subastas y academia', 'transfer', 'Pujar por jugadores, vender y fichar canteranos.', 'fichajes subastas pujar vender jugadores academia prospectos entrevista cantera ojeador traspaso despedir valor transferibles', function () {
    var seats = [4, 6, 8];
    return h4('Subastas') +
      p('En Fichajes → Subastas hay <b>14 jugadores a la venta</b> en cada momento. Cada subasta dura de 1 a 4 días y se resuelve al <b>pasar el día</b> en que acaba. Su nivel depende de tu división. Más o menos la <b>mitad son jóvenes de 17 a 21 años</b> con margen de mejora; del resto, la mayoría está en su mejor edad (22–29) y solo unos pocos pasan de 30.') +
      h4('Mercado renovado cada 12 horas') +
      ul(['Cada <b>12 horas reales</b>, al abrir el juego, las subastas en las que <b>nadie ha pujado</b> se cambian por jugadores nuevos con otras edades y estadísticas. La lista de transferibles muestra cuánto falta («Jugadores nuevos en 5 h 20 min»).', 'Las subastas con pujas (tuyas o de la IA) y tus jugadores a la venta <b>se quedan</b>: no pierdes un fichaje a medias.', 'En Noticias sale un aviso con el mejor jugador nuevo.', 'Además, al cerrar cada semana se repone la lista, y cuando quedan menos de 8 subastas entran jugadores nuevos.', 'Cambiar la hora del dispositivo no adelanta nada: si el reloj va hacia atrás se reinicia la cuenta, y esperar varios días da una sola renovación.']) +
      h4('Pujar') +
      ul(['Salida: el 45% del valor del jugador. Cada puja debe superar la anterior en un 5% (mínimo 500 €).', 'Los clanes de la IA <b>pueden pujar contra ti</b>, en el momento (≈30 %) o al final del día (≈30 % cada día), pero cada uno tiene un tope entre la mitad y 1,1 veces el valor del jugador: si pujas hasta su valor y vuelves a pujar cuando te superan, sueles ganarlo. Debajo de cada jugador ves <b>cuándo termina</b> la subasta (se cierra al cerrar ese día), cuántas pujas lleva, la salida, la siguiente puja mínima y las <b>3 últimas pujas</b> con su hora y qué club las hizo: por cada subasta compiten hasta 3 clubes de tu división, que se turnan. Si pujaste y otro club se lo lleva, te avisa en Noticias. Si lideras al acabar, <b>pagas la puja</b> y el jugador entra en tu equipo (si no tienes el dinero, lo pierdes).', 'En la lista ves sus 8 límites (potencial), el salario que cobraría y <b>de dónde viene</b> (último club, división y puesto, títulos) o si aún no ha debutado.', 'En su ficha, <b>Trayectoria</b>: títulos (ligas y torneos) y cada temporada anterior con su edad, equipo, división, puesto y balance del equipo (victorias-derrotas), partidos que jugó y bajas/muertes. Al cerrar cada temporada se apunta la nueva; las de tu club llevan «TU CLUB».', 'Máximo <b>10 jugadores</b> en total (contando la academia) para pujar; el primer equipo admite hasta 10.', '<b>Dinero reservado:</b> lo que pujas en las subastas que vas ganando queda reservado hasta que cierran: no puedes usarlo para otras pujas, salas ni personal. Si aun así al cerrar no te llega (por salarios o gastos de la semana), te avisamos el día antes y, si no pagas, el fichaje se cae.']) +
      h4('Vender') +
      p('En la ficha de un jugador, «Poner en venta»: sale <b>3 días</b> en la lista con salida del 60% de su valor. Si alguien puja, se vende al final; si no, se queda. Necesitas <b>al menos 5 jugadores</b> en el primer equipo.') +
      h4('Contratos') +
      ul(['Cada jugador de tu primer equipo tiene contrato hasta el final de una temporada (lo ves en su ficha). Los fichajes y los que suben de la academia firman 2 temporadas; tu plantilla inicial acaba en la 1.ª, 2.ª o 3.ª.', 'En su <b>última temporada</b> sale la etiqueta «fin de contrato» y en su ficha el botón <b>Renovar</b>: 2 temporadas más por una prima de ' + CM.CTR.weeks + ' semanas de sueldo (más si está muy por encima de tu división). Una semana antes del final te llega un aviso.', 'Si no renuevas, <b>se va libre</b> al acabar la temporada. Nunca te quedas con menos de 5: en ese caso los que hagan falta renuevan solos y se cobra la prima.']) +
      h4('Despedir') +
      p('Cuesta una indemnización de <b>2 semanas de salario</b> (los canteranos, gratis) y se va para siempre.') +
      h4('Academia') +
      p('En Fichajes → Academia ves <b>prospectos de 13–17 años</b>: fichar es <b>gratis</b>, pero necesitas plaza en la academia (' + seats.join(' / ') + ' según su nivel) y que el club tenga menos de 14 jugadores. Se renuevan cada semana; cada prospecto se queda unos 4 días más tu nivel de ojeador.') +
      ul(['Sus <b>límites no se ven</b> (?) hasta que los <b>entrevistas</b>: la entrevista dura <b>6 h reales</b> con el ojeador de nivel 1 (1 h menos por cada nivel más, 2 h con nivel 5) y va revelando los 8 límites repartidos en ese tiempo; cada límite nuevo sale en Noticias y en Fichajes ves el tiempo que falta. Mientras le entrevistas no se va. Solo caben tantas entrevistas a la vez como la sala permita (1 o 2).', 'Al <b>fichar</b> se te revelan todos los límites. Si tiene 15 años o menos, recibe 5 puntos de límite.', 'Los canteranos <b>entrenan solos</b>, no cobran salario y ganan un punto de límite por cumpleaños.', '«Subir al primer equipo» los pasa a la plantilla (con salario). Con 20 años tienes 14 días para hacerlo o se venden.', 'Completar entrevistas cuenta para la misión «Termina N entrevistas».']) +
      tip('Los prospectos de más potencial no se ven a simple vista: entrevistar a los que ya tienen buenas skills actuales suele merecer la pena.');
  });

  // ---------------------------------------------------------------- PARTIDO
  topic('reglas', 'El partido', 'Reglas de un partido', 'bomb', 'Rondas, tiempos, bomba, prórroga y qué significan las estadísticas.', 'reglas partido ronda bomba plantar desactivar prorroga mitad lado rating adr kast hs mvp tiempo', function () {
    var E1 = CM.ENG;
    return p('Un partido es un <b>5 contra 5 táctico</b> en uno de los tres mapas: Medina, Borgo o Depósito (ver ' + lnk('mapa', 'Mapas') + '). Un equipo ataca (T) con la bomba y el otro defiende (CT).') +
      ul(['<b>Gana quien llegue a ' + (E1.MR + 1) + ' rondas</b> (' + E1.MR + ' por mitad). Tras la ronda ' + E1.MR + ' <b>se cambia de lado</b>. El equipo local empieza de T.', 'Si llegáis a ' + E1.MR + '–' + E1.MR + ', hay <b>prórroga</b> en bloques de 3 rondas: hay que llegar a ' + (E1.MR + 4) + ' (si se vuelve a empatar a ' + (E1.MR + 3) + ', a ' + (E1.MR + 7) + '). En cada bloque todos reciben 10.000 € y se cambia de lado.', 'Una ronda dura <b>' + E1.RT + ' segundos</b>. Los CT ganan si se acaba el tiempo y no hay bomba plantada.', 'Los T ganan eliminando a los 5 CT o <b>haciendo explotar la bomba</b>, que tarda <b>' + E1.BT + ' s</b> desde que se planta. Plantar tarda 3,2 s y solo se puede en A o B.', 'Los CT ganan eliminando a los 5 T, o <b>desactivando</b> la bomba: 10 s (<b>5 s con kit</b> de desactivación). Son los tiempos reales de CS. El kit cuesta 400 €; en el visor el CT que lo lleva tiene un cuadradito verde, y al plantar o desactivar sale un anillo con el progreso y los segundos que faltan.']) +
      h4('Estadísticas del resultado') +
      tbl(['Columna', 'Significa'], [
        ['K / D / A', 'Bajas, muertes y asistencias.'], ['ADR', 'Daño medio por ronda.'], ['KAST', '% de rondas en las que hizo una baja, una asistencia, sobrevivió o fue tradeado (vengado).'],
        ['HS%', '% de bajas con disparo a la cabeza.'], ['Rating', 'Valoración global (≈1,00 es la media). Verde si ≥1,10, rojo si &lt;0,90. El mejor es el <b>MVP</b>.']]) +
      p('El rating sube con KAST, bajas por ronda, daño y asistencias, y baja con las muertes. El MVP del partido gana +1 de fama extra.') +
      p('Mira también: ' + lnk('economia-partida', 'Economía en partida') + ', ' + lnk('tacticas', 'Tácticas') + ', ' + lnk('ver', 'Ver el partido') + '.');
  });

  topic('economia-partida', 'El partido', 'Economía en partida y armas', 'sell', 'Dinero por ronda, tipos de compra y tabla de armas con precios.', 'economia ronda compra armas precios ak47 m4a1 awp glock eco force full pistola kevlar granadas bonus derrotas dinero', function () {
    var W = CM.WEAPONS, N = CM.NADES, cls = { pistol: 'Pistola', smg: 'Subfusil', rifle: 'Fusil', sniper: 'Francotirador' };
    var rows = Object.keys(W).map(function (k) { var w = W[k]; return ['<b>' + E(w.n) + '</b><br><small>' + cls[w.c] + ' · ' + (w.side || 'T y CT') + ' · ' + num(w.rps, w.rps % 1 ? 1 : 0) + ' disp./s</small>', M(w.price), Math.round(w.d[1]) + ' / ' + Math.round(w.d[2]), M(w.rew)]; });
    return p('Cada jugador tiene su propio dinero dentro del partido (no es el del club).') +
      h4('Cuánto se gana por ronda') +
      tbl(['Concepto', 'Dinero'], [
        ['Inicio de cada mitad (rondas 1 y ' + (CM.ENG.MR + 1) + ')', M(800) + ' a cada uno'], ['Ganar la ronda', M(3250) + ' (' + M(3500) + ' si la bomba explota o se desactiva)'],
        ['Perder la ronda', M(1400) + ' + ' + M(500) + ' por cada derrota seguida adicional (máx. ' + M(3400) + ')'], ['T que planta y pierde', '+' + M(800)],
        ['T que sobrevive sin plantar hasta el final', 'No cobra por perder'], ['Plantar o desactivar la bomba', '+' + M(300)], ['Baja', 'Según el arma (columna «Baja»)'],
        ['Máximo acumulado', M(CM.ENG.MAXMONEY)]]) +
      h4('Tipos de compra') +
      ul(['<b>Pistolas</b> (primera ronda de cada mitad): kevlar (' + M(650) + ') o granadas; Desert Eagle si es su favorita.', '<b>Eco:</b> no se compra nada para ahorrar. Se guarda lo que hay.', '<b>Forzada (force):</b> se compra lo que se pueda —Galil/FAMAS o subfusil, kevlar y flash— aun sin dinero para todo.', '<b>Compra completa (full):</b> fusil (AK-47 o M4A1-S), AWP si es su favorita y le llega, kevlar con casco (' + M(1000) + '), kit para algunos CT (' + M(400) + '), humo, flash, HE y molotov.']) +
      p('El equipo elige el tipo de compra solo, según el dinero de los jugadores y la <b>política económica</b> que fijes en Tácticas:') +
      ul(['<b>Normal:</b> compra completa si 4 de 5 pueden; fuerza en rondas decisivas (cuando alguno está a 1–2 rondas de ganar), en la 2ª ronda de cada mitad si ganaste la de pistolas, o tras 3 derrotas seguidas, siempre con dinero medio ≥ 2.300; si no, eco.', '<b>Conservadora (ahorrar):</b> solo compra completa si el dinero medio supera 4.500.', '<b>Agresiva (forzar):</b> compra completa con 3 de 5 y fuerza con dinero medio ≥ 1.400.', '<b>Personalizada:</b> tú fijas los umbrales: cuántos de los 5 deben poder comprar fusil y chaleco para ir a compra completa, a partir de qué dinero medio se fuerza (o nunca) y si se fuerza en rondas decisivas. Si no se cumple nada, eco.']) +
      h4('Armas') +
      tbl(['Arma', 'Precio', 'Daño cuerpo / cabeza', 'Baja'], rows) +
      h4('Granadas y equipo') +
      tbl(['Objeto', 'Precio'], Object.keys(N).map(function (k) { return [E(N[k].n), M(N[k].price)]; }).concat([['Kevlar', M(650)], ['Kevlar + casco', M(1000) + ' (' + M(350) + ' si ya tienes kevlar)'], ['Kit de desactivación (CT)', M(400)]])) +
      p('<small>«Baja» es el dinero que ganas por matar con esa arma. «Daño» es el de una bala a corta distancia sin armadura. El daño baja con la distancia (más con subfusiles y pistolas) y la armadura lo reduce según la penetración del arma. Los fusiles automáticos pierden precisión en ráfaga (ver CTL en ' + lnk('skills', 'Las 8 skills') + ').</small>');
  });

  topic('tacticas', 'El partido', 'Tácticas y editor', 'map', 'Planes de ataque y defensa; waypoints, sincronización, granadas y edición de grupos.', 'tacticas editor plan waypoint sincro sincronizar granadas humo flash molotov he varios todos peso politica economica rush split default ejecucion postplant post-plant retake reagrupar salvar umbrales estadisticas roles', function () {
    var pr = CM.presetPlans(CM.MAPS.dust2), bt = { any: 'Cualquiera', full: 'Compra completa', pistol: 'Pistolas', eco: 'Eco', force: 'Forzada' };
    function prow(pl) { return ['<b>' + E(pl.name) + '</b>', bt[pl.buy || 'any'], num(pl.w == null ? 1 : pl.w, 1)]; }
    return p('En la pestaña <b>Tácticas</b> ves los planes por bando, <b>Ataque (T)</b> y <b>Defensa (CT)</b>. Cada ronda, el equipo elige <b>un plan al azar</b> entre los activos que valgan para ese tipo de compra, con más probabilidad cuanto mayor sea su <b>peso</b>.') +
      h4('Gestionar planes') +
      ul(['Cada plan muestra su mini-mapa, su tipo de compra, un <b>peso</b> (con − y ＋ en pasos de 0,2; de 0,2 a 5) y el % de rondas que se espera que use.', '<b>Activar / Desactivar</b> un plan (siempre debe quedar al menos uno).', '<b>Editar</b> un plan de fábrica crea una copia tuya («(mía)») y desactiva el original. «Nueva» crea un plan vacío. «Solo mis tácticas» apaga todos los de fábrica.', '<b>Tipo de compra:</b> un plan marcado «Compra completa» se usa también en rondas forzadas; «Toda ronda» sirve siempre.', 'El plan <b>«Default (info)»</b> decide con información durante la ronda: no se puede editar, pero sí desactivar o cambiar su peso.', 'Abajo, <b>«Restaurar tácticas por defecto»</b> borra las tuyas.', 'Cada plan muestra sus <b>estadísticas</b>: rondas jugadas, % ganadas y % en que se planta (T) o te plantan (CT). Se acumulan en todos tus partidos.']) +
      h4('Tras plantar y retakes') +
      p('Cada plan tiene un selector para la fase de bomba plantada:') +
      ul(['<b>T · Tras plantar:</b> «Posiciones del mapa» (los puntos clásicos de post-plant), «Cerca de la bomba» (fuego cruzado pegados a ella) o, en tus tácticas, «Mis puntos finales» (se quedan donde los dejaste).', '<b>CT · Si plantan:</b> «Cada uno a la bomba» (todos van directos), «Reagrupar y entrar juntos» (se juntan a unas 14 casillas y entran cuando hay 3, o todos los vivos, o se acaba el tiempo; avisan «¡Entramos!») o «Salvar si van perdiendo» (con 2 o menos CT contra más T, guardan el arma).']) +
      h4('Roles en las tácticas de fábrica') +
      p('Con los planes de fábrica cada jugador ocupa el hueco que le pide su rol: el <b>Entry</b> abre por la ruta principal, el <b>Soporte</b> va detrás con la utilidad (y coge los humos del Default), el <b>AWPer</b> cierra la ruta principal, el <b>Lurker</b> va por la secundaria, sale tarde y no espera a la sincronización, y el <b>Ancla</b> defiende B y no rota nunca. Con un <b>Cerebro</b> vivo, el Default decide antes. En tus tácticas propias manda el editor: cada hueco es el jugador que elegiste.') +
      h4('Planes de fábrica') +
      tbl(['Plan T', 'Compra', 'Peso'], pr.T.map(prow)) + tbl(['Plan CT', 'Compra', 'Peso'], pr.CT.map(prow)) +
      p('<small>Ejecución: entrar sincronizados con humos y flashes. Rush: correr rápido a un site. Split: dividirse y entrar por dos lados. Default: repartirse por el mapa, recoger información y decidir. Cargar A/B (stack): reforzar un site con 3 CT.</small>') +
      h4('El editor') +
      p('Se abre con «Editar» o «Nueva». Eliges un jugador (1 a 5) y le dibujas su <b>ruta</b> tocando el mapa. Cada toque añade un <b>punto</b>; arrastra un punto para moverlo. Herramientas:') +
      tbl(['Herramienta', 'Qué hace'], [
        ['<b>Ir</b>', 'Corre hasta el punto.'], ['<b>Sigilo</b>', 'Llega andando, sin hacer ruido (no lo oyen).'], ['<b>Esperar</b>', 'Se queda en el punto N segundos (ajustas con − y +).'],
        ['<b>Sincro</b>', 'Espera ahí hasta que los demás jugadores que también tengan Sincro lleguen a la suya (o 14 s como máximo). Sirve para entrar todos a la vez.'],
        ['<b>Posición</b>', 'Es la posición final. Si está en A o B, el T que llegue <b>planta</b> la bomba allí.'], ['<b>Mirar</b>', 'Toca hacia dónde mira desde el punto elegido.'],
        ['<b>Humo / Flash / HE / Molotov</b>', 'Lanza esa granada desde el punto elegido hacia donde toques. El humo dura 17 s; el molotov bloquea la zona 7 s. Desde un mismo punto puede tirar varias (humo, flash, HE y molotov, una de cada): las lanza seguidas y cada una tiene su X para quitarla. Compra una de cada, así que no le pongas dos del mismo tipo.']]) +
      ul(['<b>Varios:</b> activa la edición de grupo; toca jugadores para añadirlos o quitarlos y todo lo que hagas se aplica a los elegidos.', '<b>Todos (5):</b> cada punto que añadas se crea en los 5 jugadores a la vez.', '<b>Deshacer</b> revierte el último cambio. Los botones + / − / ver todo del mapa controlan el zoom.', 'Bajo el mapa está la lista de puntos del jugador: toca uno para ajustarlo (segundos de espera, granada, mirada), convertirlo en posición final o borrarlo.', '<b>Ver</b> juega 5 rondas de prueba en directo; el matraz <b>simula 20 rondas</b> y te dice cuántas ganas y, en ataque, cuántas veces plantas.', 'Al guardar, todos los jugadores deben tener ruta. En ataque, si nadie termina en A o B, se avisa: la bomba se llevará al final.']) +
      tip('Una táctica propia se ejecuta tal cual la dibujas (con tus tiempos). Empieza copiando una de fábrica y cambia solo un jugador o una granada.');
  });

  topic('coach', 'El partido', 'Coach y tiempos muertos', 'mega', 'Cómo cambiar el plan durante un partido en directo.', 'coach instrucciones tiempo muerto timeout partido directo agresivos calma utilidad site', function () {
    var C = CM.COACH;
    return p('En un partido en directo tienes dos botones en los controles: <b>Coach</b> y <b>Timeout</b>.') +
      h4('Coach (no gasta tiempos muertos)') +
      p('Se aplica <b>desde la siguiente ronda</b> y se mantiene hasta que lo cambies. Modifica un poco la personalidad de los 5 jugadores:') +
      tbl(['Instrucción', 'Efecto'], Object.keys(C).map(function (k) { return ['<b>' + E(C[k].n) + '</b>', E(C[k].d)]; })) +
      p('Además puedes elegir el <b>site</b> de la próxima ronda: <b>«Ir a A/B»</b> si vas de T y <b>«Reforzar A/B»</b> si defiendes. Solo vale para esa ronda y fuerza un plan que use ese site.') +
      h4('Tiempo muerto') +
      p('Tienes <b>4 por partido</b>. Al pulsarlo, el botón pasa a «Tras ronda»: la pausa llega al terminar la ronda actual. Entonces puedes:') +
      ul(['Forzar un <b>plan de ataque</b> y uno de <b>defensa</b> para las próximas rondas, o dejar «Variar (automático)».', 'Cambiar la <b>política económica</b> (conservadora, normal, agresiva).']) +
      p('Los cambios del timeout valen solo para ese partido: no cambian tus tácticas guardadas.') +
      p('Los rivales de la IA también cambian de instrucciones si encadenan 3 rondas perdidas o al cambiar de lado.');
  });

  topic('ver', 'El partido', 'Ver el partido en directo', 'eye', 'Zoom, seguir a un jugador, nombres y controles.', 'ver partido directo repeticion repeticiones replay zoom seguir jugador nombres zonas velocidad pausa saltar final sonido pantalla completa camara', function () {
    return p('Pulsa <b>Ver en directo</b> en Inicio. Verás el mapa en 2D con los 10 jugadores, las granadas y el marcador.') +
      h4('Mover la cámara') +
      ul(['<b>Un dedo:</b> arrastrar el mapa.', '<b>Dos dedos:</b> pellizcar para acercar o alejar. En ordenador, la rueda del ratón.', '<b>Doble toque:</b> vuelve a ver todo el mapa.', 'Botones del mapa: <b>＋ / −</b> para acercar o alejar, <b>ver todo</b>, y el engranaje si los controles están plegados.']) +
      h4('Seguir a un jugador') +
      ul(['<b>Toca a un jugador</b> en el mapa (o su fila en la lista de equipos) y la cámara lo sigue acercándose; verás un aro amarillo discontinuo y un cartel «Siguiendo a…».', 'Toca otra vez al mismo jugador o el cartel «Dejar de seguir» para soltarlo. Si arrastras el mapa, también se suelta.', 'Si el jugador seguido muere, la cámara salta tras un momento al compañero vivo más cercano.']) +
      h4('Nombres') +
      ul(['<b>Nombres de jugadores:</b> el botón con el icono de texto oculta o muestra los nicks sobre cada jugador.', '<b>Nombres del mapa:</b> el botón del mapa oculta o muestra las bases y los sitios A y B. Se <b>recuerda</b> para los próximos partidos.']) +
      h4('Controles') +
      tbl(['Botón', 'Función'], [['Pausa', 'Detiene y reanuda.'], ['2x', 'Cambia la velocidad: 1x, 2x, 4x, 8x.'], ['Ronda', 'Salta al final de la ronda en curso.'], ['Coach', 'Instrucciones (' + lnk('coach', 'Coach y timeouts') + ').'], ['Timeout', 'Tiempo muerto para después de la ronda.'], ['Final', 'Simula el resto del partido de golpe.'], ['Sonido y Pantalla completa', 'Activar/desactivar el audio y el modo a pantalla completa.']]) +
      p('Sobre el mapa aparece el <b>feed</b> de bajas y acciones y, arriba, el plan que usa cada equipo en esa ronda (nombre, tipo de compra e instrucción del coach). Al terminar ves el resultado con la tabla de estadísticas (' + lnk('reglas', 'Reglas') + ').') +
      h4('Repeticiones') +
      p('Se guardan tus <b>últimos 5 partidos</b> en este dispositivo. En el resultado, pestaña <b>Rondas</b>, pulsa el botón de reproducir de una ronda para volver a verla tal cual fue; los partidos anteriores están en Inicio, «Repeticiones de rondas». Se borran al borrar la partida.');
  });

  topic('mapa', 'El partido', 'Mapas', 'map', 'Los tres mapas de 5 contra 5, qué mapa toca en cada partido, coberturas y alturas.', 'mapa mapas medina borgo deposito depósito zonas sitio a b medio caminos alturas rotación', function () {
    var s = p('La liga, los torneos y los PCW se juegan en <b>tres mapas</b>: Medina, Borgo y Depósito (la ' + lnk('liga-interna', 'liga interna') + ' usa tres mapas pequeños: Arena, Plaza y Patio). En todos los ' + E('T') + ' aparecen abajo y los CT arriba, y hay <b>dos sitios de bomba</b>: A y B.') +
      ul(['<b>Qué mapa toca</b>: en la liga cambia cada jornada, en los torneos cada ronda y el PCW tiene un mapa por día. En Inicio, bajo el rival, ves el mapa del partido; en ' + lnk('tacticas', 'Tácticas') + ' el de hoy lleva la marca «hoy».', '<b>Tácticas por mapa</b>: cada mapa tiene sus planes, sus pesos y su política económica. Prepara los tres.', '<b>Mapa favorito</b>: el jugador rinde un 3 % más en el suyo.']) +
      h4('Medina') +
      p('Ciudad de arena. A arriba a la derecha y B arriba a la izquierda. Tres caminos: por la izquierda (un pasillo cubierto) hacia B, por el centro hacia cualquiera de los dos y por la derecha (un pasillo largo y abierto) hacia A. Tiene <b>alturas</b>: la base T y los sitios están altos; la zona CT del centro y algunos pasos, abajo.') +
      h4('Borgo') +
      p('Pueblo de tejados de teja. B arriba a la izquierda, con una <b>fuente</b> en medio, sarcófagos de piedra, un rincón oscuro y unas ruinas: se llega por un <b>pasillo largo y curvo</b> (sacos terreros a media altura y un coche arriba) o por la plaza y el callejón. A a la derecha, <b>elevado</b>, con el <b>foso</b> debajo: por los <b>apartamentos</b> (escalera, sala de calderas, pasillo, dormitorio y balcón) o por la plaza y el atajo. Los CT salen por la obra hacia B y por el arco y la biblioteca hacia A.') +
      h4('Depósito') +
      p('Zona industrial con naves de chapa. A arriba a la izquierda, grande, con un camión, contenedores y una carretilla: por el <b>pasillo principal</b>, que tiene una puerta lateral, o por el medio y el <b>conector en Z</b>. B arriba a la derecha, con <b>cajas en damero</b> y una <b>plataforma alta</b> al fondo: por su pasillo (con la sala soleada a un lado) o por los <b>conductos</b> que salen del medio. El medio es una nave larga con el garaje en el lado T; un muro y un camión cortan la línea de tiro.') +
      h4('Coberturas y alturas') +
      p('Las <b>cajas</b>, los <b>coches</b> y los <b>camiones</b> tapan la visión y no se pueden atravesar. Las barandillas y los bordes bajos dejan ver y disparar por encima.') +
      ul(['<b>Desde abajo no se ve lo que hay arriba de un borde</b> (los tres mapas tienen alturas: el sitio A de Borgo y su foso, la plataforma alta de B en Depósito…): la visión se corta si algo más alto queda entre los ojos de los dos jugadores.', 'Las alturas <b>no cambian por dónde se puede andar</b>, solo lo que se ve.']) +
      h4('Armas en el suelo') +
      p('Al morir, un jugador suelta su arma y una granada. Los demás la recogen si les sirve (un riflero cambia una pistola por un rifle, pero no su AK por un AWP salvo que sea AWPer) y pueden desviarse unos pasos a por ella. Lo recogido se conserva para la ronda siguiente si sobrevive.');
    return s + tip('Los plantes solo se pueden hacer en A y B.');
  });

  // ---------------------------------------------------------------- REFERENCIA
  topic('faq', 'Referencia', 'Preguntas frecuentes', 'news', 'Respuestas rápidas a las dudas más habituales.', 'faq preguntas dudas no puedo avanzar pujar dinero mejora limite sobrecarga ascender perder partida guardar privacidad datos borrar cuenta rgpd', function () {
    function q(t, a) { return '<div class="wk-card"><div class="wk-ct"><b>' + t + '</b></div><p class="wk-sm">' + a + '</p></div>'; }
    return q('No puedo avanzar el día', 'Hay un partido pendiente: los días pares se juega la liga y hay que jugarla antes de avanzar (en directo o con «Resultado rápido»). Los partidos de torneo, en cambio, se juegan solos si avanzas.') +
      q('¿Ganar partidos da dinero?', 'Sí: cada victoria de liga paga el premio por victoria de tu división, y al final de la temporada cobras según tu puesto. Los torneos pagan a los 3 primeros. Los PCW no dan dinero (' + lnk('economia', 'Economía') + ').') +
      q('No me deja pujar', 'Puede ser por: números rojos (no se puede fichar), falta de dinero <b>libre</b> (lo que pujas en subastas que vas ganando queda reservado) o tener ya 10 jugadores contando esas pujas (' + lnk('fichajes', 'Fichajes') + ').') +
      q('Mi jugador no mejora', 'Mira su ficha: si una skill ha llegado a su <b>límite</b> ya no sube; elige otra o súbele el límite (puntos de límite de los jóvenes). También rinde menos con poca energía (por debajo de 50) o con sobrecarga, y desde los 28 años empieza el declive.') +
      q('¿Qué es la sobrecarga?', 'Entrenar en Intensa con menos de ' + CM.OVERLOAD_EN + ' de energía puede dejar a un jugador 3–5 días sin entrenar, con −8 de forma y −10 % de rendimiento si juega (' + lnk('energia', 'Energía') + ').') +
      q('¿Por qué no aparecen patrocinadores?', 'Necesitas un responsable de <b>relaciones públicas</b> (empiezas con uno de nivel 1) y no llevar 4 derrotas seguidas. Las ofertas cambian cada cierre semanal (' + lnk('patrocinadores', 'Patrocinadores') + ').') +
      q('¿Cómo asciendo?', 'Terminando entre los 2 primeros de tu división. Para eso: entrena con cabeza, ficha jóvenes con potencial y usa una táctica que encaje con tus jugadores (' + lnk('consejos', 'Estrategia') + ').') +
      q('¿Cada cuánto cambian los jugadores del mercado?', 'Cada 12 horas reales se cambian los que nadie ha pujado; además, cada semana de juego y cuando quedan menos de 8 (' + lnk('fichajes', 'Fichajes') + ').') +
      q('Los equipos de la IA, ¿juegan PCW y torneos?', 'Sí: se anotan solos al tablón de PCW y aceptan tu reto al momento; los que no juegan contigo hacen PCW entre ellos. También se inscriben solos en los torneos (' + lnk('scrims', 'PCW') + ', ' + lnk('torneos', 'Torneos') + ').') +
      q('¿Se puede perder la partida?', 'No hay «game over», pero con 21 días en números rojos la directiva vende a tu mejor jugador. La partida se guarda sola; si el navegador no deja guardar, exporta la partida desde Club → Partida.') +
      q('¿Qué datos guarda el juego? ¿Cómo borro mi cuenta online?', 'Tu partida se guarda solo en este dispositivo. Si entras en las ligas online se guardan en el servidor (en Europa) tu nick, tu club y tus partidos online, sin correo ni contraseña. Puedes borrarlo todo con «Borrar mi cuenta online» en Club → Ligas online. Detalles en la <a href="privacidad.html" target="_blank" rel="noopener">política de privacidad</a>.') +
      q('He encontrado un fallo o tengo una idea', 'Cuéntanoslo en <a href="https://github.com/buscasclientes/Fpsmanager/issues" target="_blank" rel="noopener">github.com/buscasclientes/Fpsmanager/issues</a> (hace falta una cuenta de GitHub, gratis). Di qué hacías, en qué pantalla y desde qué móvil u ordenador. Si es de un partido, la repetición de la ronda ayuda mucho.');
  });

  topic('glosario', 'Referencia', 'Glosario táctico', 'news', 'Entry, lurk, trade, eco, force, retake, post-plant y más.', 'glosario terminos entry lurk trade eco force retake post-plant pistol full buy save clutch ace stack rush execute default peek spray awp igl rotar rotacion flash smoke molo he site kit', function () {
    var G1 = [
      ['Entry (entry fragger)', 'El primero que entra a un site para abrir el espacio; busca la primera baja aunque suponga arriesgarse.'],
      ['Lurk / lurker', 'Jugador que va solo por un flanco, lejos del grupo, para castigar a quienes rotan o atacar por la espalda.'],
      ['Trade (tradeo)', 'Vengar al compañero: matar al enemigo que acaba de matarlo, enseguida. Un buen equipo siempre «tradea».'],
      ['Eco', 'Ronda en la que no se compra (o muy poco) para ahorrar dinero para la siguiente.'],
      ['Force (forzada)', 'Compra con el dinero que haya aunque no alcance para todo, para aprovechar un momento débil del rival.'],
      ['Full buy', 'Compra completa: fusil, armadura con casco y granadas.'],
      ['Pistol round', 'Primera ronda de cada mitad: todos con pistola y 800 €.'],
      ['Retake', 'Los CT recuperan un site en el que ya hay bomba plantada y la desactivan.'],
      ['Post-plant', 'Lo que ocurre tras plantar: los T defienden la bomba mientras los CT intentan recuperarla.'],
      ['Save (salvar)', 'No arriesgar el arma cuando la ronda está perdida, para conservarla en la siguiente.'],
      ['Clutch / 1vX', 'Quedarse solo contra X rivales y ganar la ronda.'],
      ['Stack', 'Cargar un site con más jugadores de lo normal (por ejemplo, 3 CT en A).'],
      ['Rush', 'Ir todos juntos y rápido a un site, sin utilidad.'],
      ['Execute (ejecución)', 'Ataque coordinado a un site con humos, flashes y molotovs.'],
      ['Split', 'Atacar un site desde dos direcciones a la vez.'],
      ['Default', 'Repartirse por el mapa a ganar información antes de elegir site.'],
      ['Rotar', 'Cambiar de site para ayudar a defender el otro.'],
      ['Peek', 'Asomar para disparar; «preaim» es llevar ya la mira donde sale el rival.'],
      ['Spray', 'Ráfaga continua con un arma automática; el retroceso la desvía (ver Control).'],
      ['AWPer', 'Jugador especializado en el francotirador AWP.'],
      ['Soporte', 'Quien lanza granadas por el equipo y facilita las entradas.'],
      ['IGL', 'Líder en juego que decide la estrategia (aquí, el rol «Cerebro» y el líder de la alineación).'],
      ['Ancla', 'CT que aguanta su site pase lo que pase.'],
      ['Flash', 'Granada que ciega unos segundos. Humo: tapa la visión 17 s. HE: explosiva. Molotov: fuego que bloquea una zona 7 s.'],
      ['Kit', 'Kit de desactivación: baja de 10 a 5 s el tiempo de desactivar la bomba.'],
      ['ADR', 'Daño medio por ronda.'],
      ['KAST', '% de rondas con Baja, Asistencia, Supervivencia o Tradeo. Mide el impacto constante.'],
      ['HS (headshot)', 'Disparo a la cabeza: hace muchísimo más daño.'],
      ['Ace', 'Un jugador mata a los 5 rivales en una ronda.'],
      ['Rating', 'Nota global del partido, ≈1,00 es el promedio.'],
      ['MVP', 'El mejor jugador del partido por rating.'],
      ['Scrim', 'Partido de práctica entre clanes que no puntúa.'],
      ['Corazón', '(Del juego) bonus de afinidad de un jugador con tu club.']
    ];
    return p('Los términos que más se repiten en el juego. Si ves una palabra rara, búscala aquí.') +
      '<dl class="wk-dl">' + G1.map(function (g) { return '<dt>' + E(g[0]) + '</dt><dd>' + E(g[1]) + '</dd>'; }).join('') + '</dl>';
  });

  // ------------------------------------------------------------------ búsqueda
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function textOf(t) {
    if (IDX[t.id]) return IDX[t.id];
    var html = '', d = document.createElement('div');
    try { html = t.body(); } catch (e) { html = '<p>Contenido no disponible.</p>'; }
    d.innerHTML = html.replace(/<\/(p|li|tr|h4|h5|div|dt|dd)>/g, '$& ').replace(/<\/(td|th)>/g, '$& · ').replace(/<\/(span|b)>/g, '$& ');
    if (CM.i18n && CM.i18n.lang !== 'es') { var w = document.createTreeWalker(d, 4), n; while ((n = w.nextNode())) n.nodeValue = CM.t(n.nodeValue); } // buscar en el idioma de la pantalla
    return (IDX[t.id] = d.textContent.replace(/\s+/g, ' ').trim());
  }
  function find(q) {
    var words = norm(q).split(/\s+/).filter(function (w) { return w.length > 1; }), out = [];
    if (!words.length) return out;
    T.forEach(function (t) {
      var tt = norm(t.n + ' ' + t.d + (CM.i18n && CM.i18n.lang !== 'es' ? ' ' + CM.t(t.n) + ' ' + CM.t(t.d) : '')), kw = norm(t.kw), body = norm(textOf(t)), score = 0, ok = true;
      words.forEach(function (w) {
        var s = 0;
        if (tt.indexOf(w) >= 0) s += 12;
        if (kw.indexOf(w) >= 0) s += 6;
        var i = body.indexOf(w), n = 0; while (i >= 0 && n < 6) { n++; i = body.indexOf(w, i + w.length); }
        s += n; if (!s) ok = false; score += s;
      });
      if (ok) {
        var raw = textOf(t), nb = norm(raw), pos = nb.indexOf(words[0]);
        if (pos < 0) { var j = 0; while (j < words.length && pos < 0) pos = nb.indexOf(words[j++]); }
        var snip = pos >= 0 ? raw.slice(Math.max(0, pos - 40), pos + 110) : t.d;
        if (pos > 40) snip = '…' + snip; if (pos >= 0 && pos + 110 < raw.length) snip += '…';
        out.push({ t: t, score: score, snip: snip, words: words });
      }
    });
    return out.sort(function (a, b) { return b.score - a.score; });
  }
  function mark(txt, words) {
    var e = E(txt), n = norm(txt);
    // resalta cada palabra (sin tildes) conservando la longitud
    var spans = [];
    words.forEach(function (w) { var i = n.indexOf(w); while (i >= 0) { spans.push([i, i + w.length]); i = n.indexOf(w, i + w.length); } });
    if (!spans.length) return e;
    spans.sort(function (a, b) { return a[0] - b[0]; });
    var out = '', last = 0;
    spans.forEach(function (s) { if (s[0] < last) return; out += E(txt.slice(last, s[0])) + '<mark>' + E(txt.slice(s[0], s[1])) + '</mark>'; last = s[1]; });
    return out + E(txt.slice(last));
  }

  // ------------------------------------------------------------------ vistas
  function byId(id) { return T.filter(function (t) { return t.id === id; })[0]; }
  function indexHtml() {
    if (st.q.trim()) {
      var r = find(st.q);
      if (!r.length) return '<p class="wk-empty">Sin resultados para «<b>' + E(st.q.trim()) + '</b>». Prueba con otra palabra: <i>energía, skills, patrocinio, AWP, scrim, tácticas…</i></p>';
      return '<p class="wk-cnt">' + r.length + (r.length === 1 ? ' tema' : ' temas') + '</p>' + r.map(function (x) {
        return '<button class="wk-row" data-act="wk-open" data-id="' + x.t.id + '"><i>' + CM.ic(x.t.ic) + '</i><span><b>' + E(x.t.n) + '</b><small>' + mark(x.snip, x.words) + '</small></span></button>';
      }).join('');
    }
    return GROUPS.map(function (g) {
      var list = T.filter(function (t) { return t.g === g; });
      return '<h3 class="wk-g">' + E(g) + '</h3>' + list.map(function (t) { return '<button class="wk-row" data-act="wk-open" data-id="' + t.id + '"><i>' + CM.ic(t.ic) + '</i><span><b>' + E(t.n) + '</b><small>' + E(t.d) + '</small></span></button>'; }).join('');
    }).join('');
  }
  function shell(head, body) {
    return '<div class="wk"><div class="wk-top">' + head + '</div><div class="wk-body" id="wk-body">' + body + '</div></div>';
  }
  function showIndex() {
    st.topic = null;
    X().modal(shell('<div class="wk-bar"><b class="wk-h">Wiki del juego</b><button class="wk-x" data-act="wk-close" aria-label="Cerrar la wiki">Cerrar</button></div>' +
      '<input id="wk-q" type="search" class="wk-q-in" placeholder="Buscar: energía, skills, patrocinio, AWP…" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Buscar en la wiki" value="' + E(st.q) + '">', indexHtml()), 'wiki');
    var b = document.getElementById('wk-body'); if (b) b.scrollTop = st.idxScroll || 0;
  }
  function showTopic(id) {
    var t = byId(id); if (!t) return showIndex();
    st.topic = id;
    var rel = T.filter(function (o) { return o.g === t.g && o.id !== id; }).slice(0, 6);
    var body = '<div class="wk-art">' + t.body() + '</div><h3 class="wk-g">Más temas</h3>' + rel.map(function (o) { return '<button class="wk-row" data-act="wk-open" data-id="' + o.id + '"><i>' + CM.ic(o.ic) + '</i><span><b>' + E(o.n) + '</b><small>' + E(o.d) + '</small></span></button>'; }).join('');
    X().modal(shell('<div class="wk-bar"><button class="wk-back" data-act="wk-back" aria-label="Volver">' + CM.ic('chevL') + '<span>' + (st.hist.length ? 'Atrás' : 'Índice') + '</span></button><button class="wk-x" data-act="wk-close" aria-label="Cerrar la wiki">Cerrar</button></div><h2 class="wk-title"><i>' + CM.ic(t.ic) + '</i>' + E(t.n) + '</h2>', body), 'wiki');
  }
  function curScroll() { var b = document.getElementById('wk-body'); return b ? b.scrollTop : 0; }

  // abre la wiki (en un tema concreto, o en el índice)
  W.open = function (id) {
    if (!X()) return;
    var m = document.getElementById('modal');
    if (!document.querySelector('#modal .sheet.wiki')) st.prev = m && m.className.indexOf('on') >= 0 && m.innerHTML ? m.innerHTML : null;
    st.hist = [];
    if (id && byId(id)) showTopic(id); else showIndex();
  };
  W.close = function () {
    var m = document.getElementById('modal');
    if (st.prev && m) { m.innerHTML = st.prev; m.className = 'on'; st.prev = null; } else { st.prev = null; X().closeModal(); }
  };
  // enlace contextual «?» (HTML) para usar desde otros archivos
  W.link = function (id, label) { return '<button class="wk-q" data-act="wiki" data-id="' + E(id) + '" aria-label="' + E(label || 'Ayuda') + '" title="' + E(label || 'Ayuda') + '">?</button>'; };
  W.topics = function () { return T.map(function (t) { return { id: t.id, n: t.n }; }); };
  W.search = function (q) { return find(q).map(function (x) { return x.t.id; }); };

  UIX.wiki = function (el, id) { W.open(id || null); };
  UIX['wk-open'] = function (el, id) {
    if (!document.querySelector('#modal .sheet.wiki')) return W.open(id);
    if (st.topic) st.hist.push(st.topic); else st.idxScroll = curScroll();
    showTopic(id);
  };
  UIX['wk-back'] = function () {
    if (st.hist.length) showTopic(st.hist.pop()); else showIndex();
  };
  UIX['wk-close'] = function () { W.close(); };

  document.addEventListener('input', function (e) {
    var t = e.target; if (!t || t.id !== 'wk-q') return;
    st.q = t.value; st.idxScroll = 0;
    var b = document.getElementById('wk-body'); if (b) { b.innerHTML = indexHtml(); b.scrollTop = 0; }
  });

  // ------------------------------------------------------------------ enlaces contextuales «?»
  // Se añaden solos junto a los títulos de tarjeta (.ch > b) cuyo texto empieza por lo indicado. No hace falta tocar ui.js para cada pantalla.
  var CTX = [
    ['Finanzas', 'economia'], ['Medios', 'economia'], ['Patrocinadores', 'patrocinadores'], ['Personal del club', 'staff'], ['Liga interna', 'liga-interna'], ['Retos entre amigos', 'amigos'], ['Ligas online', 'online'],
    ['Instalaciones del club', 'salas'], ['PCW del día', 'scrims'], ['Torneos', 'torneos'], ['Alineación', 'progresion'], ['Academia', 'fichajes'], ['Lista de transferibles', 'fichajes'],
    ['Prospectos', 'fichajes'], ['Talentos', 'talentos'], ['Medina', 'tacticas'], ['Borgo', 'tacticas'], ['Depósito', 'tacticas'], ['Sala de entrenamiento', 'actividades'], ['Candidatos', 'staff']
  ];
  var busy = false;
  function inject() {
    busy = false;
    if (!document.getElementById('view')) return;
    var heads = document.querySelectorAll('#view .ch > b, #modal .sheet:not(.wiki) .ch > b');
    for (var i = 0; i < heads.length; i++) {
      var b = heads[i]; if (b.querySelector('.wk-q')) continue;
      var tx = b.textContent.replace(/^\s+/, '');
      for (var j = 0; j < CTX.length; j++) if (tx.indexOf(CTX[j][0]) === 0) { b.insertAdjacentHTML('beforeend', W.link(CTX[j][1], 'Ayuda: ' + CTX[j][0])); break; }
    }
    // energía y forma en la ficha del jugador
    var pc = document.querySelectorAll('#modal .pm-cond > div > span > b');
    for (var k = 0; k < pc.length; k++) if (!pc[k].querySelector('.wk-q')) pc[k].insertAdjacentHTML('beforeend', W.link('energia', 'Ayuda: energía y forma'));
  }
  function schedule() { if (busy) return; busy = true; (G.requestAnimationFrame || setTimeout)(inject); }
  function watch() {
    if (typeof MutationObserver === 'undefined') return;
    var mo = new MutationObserver(schedule);
    ['app', 'modal'].forEach(function (id) { var n = document.getElementById(id); if (n) mo.observe(n, { childList: true, subtree: true }); });   // #view se crea dentro de #app al empezar la partida
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})(typeof window !== 'undefined' ? window : globalThis);
