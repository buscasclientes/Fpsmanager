/* Métrica de uso sin cookies (GoatCounter). Solo cuenta eventos anónimos: no guarda nada en el dispositivo,
   no manda identificadores ni datos de la partida, y no se activa fuera de la web publicada, en pruebas
   automáticas ni si el navegador pide no ser rastreado. Cada evento es una "ruta" en el panel de GoatCounter:
   /abre/…, /alta, /tutorial/…, /partida/…, /compartir. */
(function (G) {
  var CM = G.CM = G.CM || {};
  var CODE = 'fpsmanager';                   // panel: https://fpsmanager.goatcounter.com
  var HOST = 'buscasclientes.github.io';     // solo se mide en la web publicada
  var sent = {};
  function on() {
    try {
      if (typeof location === 'undefined' || location.hostname !== HOST) return false;
      if (navigator.webdriver) return false;
      if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true) return false;
      return true;
    } catch (e) { return false; }
  }
  // ev('/partida/empieza/liga'): cuenta un evento. once = true: como mucho una vez por visita.
  CM.ev = function (path, once) {
    if (!on()) return;
    if (once) { if (sent[path]) return; sent[path] = 1; }
    var u = 'https://' + CODE + '.goatcounter.com/count?e=true&p=' + encodeURIComponent(path) +
      '&t=' + encodeURIComponent(path) + '&rnd=' + Math.random().toString(36).slice(2, 8);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(u)) return;
    } catch (e) { /* sin beacon: imagen */ }
    try { var i = new Image(); i.src = u; } catch (e) { }
  };
  // tamaño de pantalla (móvil, tablet o PC) para el panel; no identifica a nadie
  function scr() { try { return '&s=' + encodeURIComponent([screen.width, screen.height, devicePixelRatio || 1].join(',')); } catch (e) { return ''; } }
  // visita: cómo llega (nuevo, con partida guardada, desde un reto compartido, app instalada)
  CM.evOpen = function (hasSave, fromChallenge) {
    if (!on()) return;
    var pv = 'https://' + CODE + '.goatcounter.com/count?p=' + encodeURIComponent('/') + '&t=FPSManager' + scr() + '&rnd=' + Math.random().toString(36).slice(2, 8);
    try { if (!(navigator.sendBeacon && navigator.sendBeacon(pv))) { var i = new Image(); i.src = pv; } } catch (e) { }
    CM.ev(fromChallenge ? '/abre/desde-reto' : hasSave ? '/abre/con-partida' : '/abre/nuevo', true);
    try { if (matchMedia('(display-mode: standalone)').matches) CM.ev('/abre/app-instalada', true); } catch (e) { }
  };
})(typeof window !== 'undefined' ? window : globalThis);
