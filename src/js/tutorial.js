/* Tutorial de la primera partida: una tarjeta flotante que lleva por las pestañas principales.
   No bloquea la pantalla (se puede tocar todo mientras está abierta). Se guarda en la partida (S.tut: 0 sin empezar,
   1..N paso actual, 99 terminado o saltado) y se puede repetir desde Club → Partida. */
(function (G) {
  var CM = G.CM;
  var STEPS = [
    { tab: 'home', t: 'Bienvenido a tu clan', x: 'Cada día pulsas <b>Avanzar día</b>: tus jugadores entrenan, descansan o hacen stream. Los días de liga sale <b>Jugar</b>: míralo en directo o pide el resultado rápido.' },
    { tab: 'squad', t: 'Tu plantilla', x: 'Toca un jugador para ver su ficha: skills, <b>energía</b> y <b>forma</b>. Toca una skill para mandarle a la sala que la entrena. Con menos de 50 de energía rinde peor.' },
    { tab: 'tactics', t: 'Tácticas', x: 'Elige el plan de T y de CT y cómo gastar el dinero en cada ronda. Cada mapa (Medina, Borgo y Depósito) tiene sus tácticas; con el editor dibujas tus propias jugadas.' },
    { tab: 'club', t: 'Tu club', x: 'Arrastra jugadores a las <b>salas de entrenamiento</b> para sesiones que mejoran una skill. Aquí también contratas personal, firmas patrocinadores y ves las finanzas.' },
    { tab: 'market', t: 'Fichajes', x: 'Puja por jugadores en las subastas. El dinero de las pujas que vas ganando queda <b>reservado</b> hasta que cierran. En Academia fichas jóvenes con potencial.' },
    { tab: 'league', t: 'La liga', x: '8 equipos, 14 jornadas. Los primeros suben de división y los últimos bajan. Cuidado con el saldo: en <b>números rojos</b> no puedes fichar ni construir.' },
    { tab: 'club', t: 'Juega online', x: 'Arriba en Club tienes las <b>Ligas online</b>: una liga contra tus amigos u otros mánagers, con un partido cada día a las 22:00 aunque no tengas el juego abierto. Entras con un nick y pasas un código a tus amigos.' },
    { tab: 'home', t: '¿Dudas?', x: 'El botón <b>?</b> de arriba abre la guía del juego con buscador, y muchas tarjetas tienen su propio «?». ¡Suerte!' }
  ];
  CM.TUT_STEPS = STEPS.length;
  function S() { return CM.UI && CM.UI.x ? CM.UI.x.S() : null; }
  function box() { var b = document.getElementById('tut'); if (!b) { b = document.createElement('div'); b.id = 'tut'; b.addEventListener('click', onClick); document.body.appendChild(b); } return b; }
  function hide() { var b = document.getElementById('tut'); if (b) b.className = ''; }
  function show() {
    var s = S(); if (!s || !(s.tut >= 1 && s.tut <= STEPS.length)) { hide(); return; }
    var st = STEPS[s.tut - 1], X = CM.UI.x, last = s.tut === STEPS.length;
    if (X.tab() !== st.tab) { X.tab(st.tab); X.render(); }
    var b = box();
    b.innerHTML = '<div class="tut-h"><b></b><small>' + s.tut + '/' + STEPS.length + '</small></div><p>' + st.x + '</p>' +
      '<div class="tut-b"><button data-tut="skip">' + (last ? 'Cerrar' : 'Saltar tutorial') + '</button><button class="primary" data-tut="next">' + (last ? '¡A jugar!' : 'Siguiente') + '</button></div>';
    b.querySelector('.tut-h b').textContent = st.t;
    b.className = 'on';
  }
  function onClick(e) {
    var el = e.target.closest('[data-tut]'); if (!el) return;
    var s = S(); if (!s) return;
    var from = s.tut;
    if (el.dataset.tut === 'next' && s.tut < STEPS.length) s.tut++; else s.tut = 99;
    if (CM.ev) CM.ev(s.tut !== 99 ? '/tutorial/paso-' + s.tut : from >= STEPS.length ? '/tutorial/terminado' : '/tutorial/saltado-en-' + from, true);
    CM.UI.x.save(); show();
  }
  CM.tutStart = function (force) {
    var s = S(); if (!s) return;
    // las pruebas automáticas de interfaz lo saltan salvo que lo pidan (force)
    if (!force && typeof navigator !== 'undefined' && navigator.webdriver) { s.tut = 99; return; }
    s.tut = 1; CM.UI.x.save(); show(); if (CM.ev) CM.ev('/tutorial/paso-1', true);
  };
  CM.tutShow = show;
  CM.UIX = CM.UIX || {};
  CM.UIX['tut-restart'] = function () { CM.UI.x.closeModal(); CM.tutStart(true); };
})(typeof window !== 'undefined' ? window : globalThis);
