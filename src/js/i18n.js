/* Idiomas: el juego se escribe en español y esta capa lo traduce en pantalla, sin tocar el resto del código.
   - Idioma: localStorage 'fpsmanager_lang' ('es' | 'en'); si no hay, el del navegador (español, catalán, gallego o
     euskera → 'es'; cualquier otro → 'en'). CM.i18n.set('en') lo cambia y recarga.
   - Traducción: diccionario exacto (src/js/lang_en.js). Si no está la frase entera, se prueba con los números
     cambiados por {0}, {1}… («Día {0} de {1}») y después por trozos separados por « · », « — », « | » o «: ».
   - Dónde: nodos de texto y atributos placeholder/title/aria-label (MutationObserver), textos pintados en canvas
     (fillText/strokeText/measureText), alert/confirm/prompt y el título de la página.
   - Lo que falte se queda en español y se apunta en CM.i18n.miss (para ampliar el diccionario: tools/i18n). */
(function (G) {
  var CM = G.CM = G.CM || {};
  var KEY = 'fpsmanager_lang';
  function pick() {
    try { var v = localStorage.getItem(KEY); if (v === 'es' || v === 'en') return v; } catch (e) {}
    if (G.navigator && navigator.webdriver) return 'es'; // pruebas automáticas: español salvo que se elija otro
    var n = String((G.navigator && (navigator.languages && navigator.languages[0] || navigator.language)) || 'es').toLowerCase();
    return /^(es|ca|gl|eu)\b/.test(n) ? 'es' : 'en';
  }
  var I = CM.i18n = { lang: pick(), dict: {}, frag: {}, miss: {}, cache: new Map(), out: new Set() };
  I.set = function (l) { try { localStorage.setItem(KEY, l === 'en' ? 'en' : 'es'); } catch (e) {} if (G.location) location.reload(); };
  I.add = function (o) { for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) I.dict[k] = o[k]; I.cache.clear(); };
  // trozos de frase (de las cadenas del código): se sustituyen dentro de textos que mezclan frases fijas y nombres
  var fragRe = null;
  I.addFrag = function (o) { for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k) && k.length >= 4) I.frag[k] = o[k]; fragRe = null; I.cache.clear(); };
  function esc(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function frags(core) {
    if (!fragRe) {
      var ks = Object.keys(I.frag).sort(function (a, b) { return b.length - a.length; });
      if (!ks.length) return null;
      fragRe = new RegExp('(^|[^A-Za-zÁ-úÀ-ÿ])(' + ks.map(esc).join('|') + ')(?=$|[^A-Za-zÁ-úÀ-ÿ])', 'g');
    }
    var hit = false, out = core.replace(fragRe, function (m, pre, k) { hit = true; return pre + I.frag[k]; });
    return hit ? out : null;
  }

  var NUM = /\d+(?:[.,]\d+)*/g, SEP = /( · | — | – | \| |: )/;
  function look(core, depth) {
    var d = I.dict, v = d[core];
    if (v != null) return v;
    if (/\d/.test(core)) {
      var nums = [], k = core.replace(NUM, function (m) { nums.push(m); return '{' + (nums.length - 1) + '}'; });
      v = d[k];
      if (v != null) return v.replace(/\{(\d+)\}/g, function (m, i) { return nums[+i] != null ? nums[+i] : m; });
    }
    if (depth < 2 && SEP.test(core)) {
      var parts = core.split(SEP), hit = false;
      for (var i = 0; i < parts.length; i += 2) { var p = parts[i], t = p && tr(p, depth + 1, true); if (t != null && t !== p) { parts[i] = t; hit = true; } }
      if (hit) return parts.join('');
    }
    // signos sueltos en los extremos («· texto», «(texto)», «texto:»…)
    var pm = /^([·•\-–—«“"(\s]+)?([\s\S]*?)([.:,;»”")\s]+)?$/.exec(core);
    if (depth < 3 && pm && (pm[1] || pm[3]) && pm[2]) {
      var iv = look(pm[2], depth + 1); if (iv != null) return (pm[1] || '') + iv + (pm[3] || '');
      if (pm[1] && pm[3]) { iv = look(pm[2] + pm[3].trim(), depth + 1); if (iv != null) return pm[1] + iv + pm[3].replace(/^\S+/, ''); }
    }
    return frags(core);
  }
  // traduce un texto conservando los espacios de los extremos; null en `soft` si no hay traducción
  function tr(s, depth, soft) {
    if (!s || I.lang === 'es') return s;
    var c = I.cache.get(s); if (c !== undefined) return c;
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2], out = s;
    if (core && /[A-Za-zÁÉÍÓÚÑáéíóúñ¿¡]/.test(core)) {
      var v = look(core, depth || 0);
      if (v != null) out = m[1] + v + m[3];
      else if (!soft && core.length < 400 && /[a-záéíóúñ]{2}/i.test(core) && !I.out.has(core)) I.miss[core] = (I.miss[core] || 0) + 1;
      if (out !== s) I.out.add(out.trim());
    }
    if (I.cache.size > 20000) I.cache.clear();
    I.cache.set(s, out);
    return out;
  }
  I.t = function (s) { return tr(String(s == null ? '' : s)); };
  CM.t = I.t;

  // ------------------------------------------------------------------ selector de idioma (pantalla de crear club y Club → Partida)
  function langRow() {
    var d = document.createElement('div'); d.className = 'lang-row'; d.setAttribute('data-i18n-skip', '1');
    d.innerHTML = '<span>🌐</span><button type="button" data-l="es" class="' + (I.lang === 'es' ? 'on' : '') + '">Español</button><button type="button" data-l="en" class="' + (I.lang === 'en' ? 'on' : '') + '">English</button>';
    d.addEventListener('click', function (e) { var b = e.target.closest('[data-l]'); if (b && b.getAttribute('data-l') !== I.lang) I.set(b.getAttribute('data-l')); });
    return d;
  }
  function placeLang() {
    var a = document.getElementById('ng-name');
    if (a) { var f = a.closest('section, .card, form, div'); if (f && !f.querySelector('.lang-row')) f.insertBefore(langRow(), f.firstChild); }
    var t = document.querySelector('[data-act="tut-restart"]');
    if (t && !t.parentNode.querySelector('.lang-row')) t.parentNode.insertBefore(langRow(), t);
  }
  if (G.document && G.MutationObserver) {
    var lt = null, go = function () { new MutationObserver(function () { if (!lt) lt = setTimeout(function () { lt = null; placeLang(); }, 60); }).observe(document.body, { childList: true, subtree: true }); placeLang(); };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  }
  if (I.lang === 'es') return;

  // ------------------------------------------------------------------ DOM
  var done = new WeakMap(), ATTR = ['placeholder', 'title', 'aria-label'];
  function textNode(n) {
    var v = n.nodeValue; if (!v || done.get(n) === v) return;
    var p = n.parentNode; if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE')) return;
    var t = tr(v); done.set(n, t); if (t !== v) n.nodeValue = t;
  }
  function attrs(el) {
    for (var i = 0; i < ATTR.length; i++) { var a = el.getAttribute(ATTR[i]); if (a) { var t = tr(a); if (t !== a) el.setAttribute(ATTR[i], t); } }
  }
  function walk(root) {
    if (root.nodeType === 3) { textNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (root.nodeName === 'SCRIPT' || root.nodeName === 'STYLE' || root.hasAttribute('data-i18n-skip')) return; attrs(root); }
    var w = document.createTreeWalker(root, 5 /* SHOW_ELEMENT | SHOW_TEXT */), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) textNode(n); else if (n.nodeName !== 'SCRIPT' && n.nodeName !== 'STYLE') { if (n.hasAttribute('placeholder') || n.hasAttribute('title') || n.hasAttribute('aria-label')) attrs(n); } }
  }
  function start() {
    document.documentElement.lang = 'en';
    walk(document.body);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'childList') { for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]); }
        else if (m.type === 'characterData') textNode(m.target);
        else if (m.type === 'attributes' && m.target.nodeType === 1) attrs(m.target);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
    var ti = document.querySelector('title'); if (ti) { var tt = tr(document.title); if (tt !== document.title) document.title = tt; }
  }
  if (G.document) { if (document.body) start(); else document.addEventListener('DOMContentLoaded', start); }

  // ------------------------------------------------------------------ canvas y ventanas del navegador
  if (G.CanvasRenderingContext2D) {
    var P = CanvasRenderingContext2D.prototype;
    ['fillText', 'strokeText', 'measureText'].forEach(function (k) {
      var o = P[k]; P[k] = function (t) { var a = Array.prototype.slice.call(arguments); if (typeof t === 'string') a[0] = tr(t); return o.apply(this, a); };
    });
  }
  ['alert', 'confirm', 'prompt'].forEach(function (k) {
    var o = G[k]; if (typeof o === 'function') G[k] = function (msg) { var a = Array.prototype.slice.call(arguments); if (typeof msg === 'string') a[0] = tr(msg); return o.apply(G, a); };
  });
})(typeof window !== 'undefined' ? window : globalThis);
