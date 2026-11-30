/* Arranque. */
(function (G) {
  var CM = G.CM;
  function boot() { CM.UI.start(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
