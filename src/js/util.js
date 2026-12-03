/* Utilidades comunes. Todo cuelga de CM (namespace global) para funcionar
   igual en navegador, en Node (tests) y empaquetado en un solo HTML. */
(function (G) {
  var CM = G.CM = G.CM || {};
  CM.rnd = Math.random;
  // generador con semilla (mulberry32): mismas semillas → mismas rondas (repeticiones)
  CM.seeded = function (seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  CM.ri = function (a, b) { return a + Math.floor(CM.rnd() * (b - a + 1)); };
  CM.rf = function (a, b) { return a + CM.rnd() * (b - a); };
  CM.pick = function (arr) { return arr[Math.floor(CM.rnd() * arr.length)]; };
  CM.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  CM.lerp = function (a, b, t) { return a + (b - a) * t; };
  CM.shuffle = function (a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(CM.rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  CM.gauss = function () {
    var u = 0, v = 0; while (!u) u = CM.rnd(); while (!v) v = CM.rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  CM.wpick = function (items, wf) { // elección ponderada
    var tot = 0, i; for (i = 0; i < items.length; i++) tot += wf(items[i]);
    var r = CM.rnd() * tot;
    for (i = 0; i < items.length; i++) { r -= wf(items[i]); if (r <= 0) return items[i]; }
    return items[items.length - 1];
  };
  CM.fmt = function (n) {
    n = Math.round(n); var s = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (n < 0 ? '-' : '') + s;
  };
  CM.fmt1 = function (n) { n = Math.round(n * 100) / 100; return String(n).replace('.', ','); }; // decimales con coma, sin ceros sobrantes
  CM.money = function (n) { return CM.fmt(n) + ' €'; };
  var idc = 0;
  CM.uid = function (p) { idc++; return (p || 'i') + Date.now().toString(36).slice(-5) + idc.toString(36) + Math.floor(CM.rnd() * 1296).toString(36); };
  CM.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  CM.angDiff = function (a, b) { var d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
})(typeof window !== 'undefined' ? window : globalThis);
