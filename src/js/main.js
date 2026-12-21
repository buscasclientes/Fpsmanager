/* Arranque + aviso de actualizaciones. */
(function (G) {
  var CM = G.CM;
  CM.BUILD = '__BUILD__';
  function boot() { var fromCh = false; try { fromCh = !!(CM.share && CM.share.parseLink && CM.share.parseLink(location.hash)); } catch (e) { } CM.UI.start(); if (CM.evOpen) CM.evOpen(!!CM.S, fromCh); if (CM.tutShow) CM.tutShow(); if (CM.shareUI) CM.shareUI.boot(); if (CM.onlineUI) CM.onlineUI.boot(); setTimeout(checkUpdate, 2500); }
  // Comprueba si hay una versión publicada más nueva (al abrir y al volver a la app)
  var shown = false;
  function checkUpdate() {
    if (shown || !/^https?:$/.test(location.protocol) || CM.BUILD.indexOf('BUILD') >= 0) return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) {
      if (!j || !j.v || j.v === CM.BUILD) return;
      shown = true;
      var bar = document.createElement('div'); bar.className = 'upd';
      bar.innerHTML = '<span><b>Nueva versión disponible</b><small>Tu partida se conserva.</small></span><button class="primary" type="button">Actualizar</button>';
      bar.querySelector('button').addEventListener('click', function () {
        var go = function () { location.reload(); };
        if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (rg) { if (rg) rg.update().then(go, go); else go(); }, go); else go();
      });
      document.body.appendChild(bar);
    }).catch(function () {});
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') checkUpdate(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
