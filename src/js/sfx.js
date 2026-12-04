/* Sonidos sintetizados con Web Audio (sin archivos): disparos por arma, bomba, granadas. */
(function (G) {
  var CM = G.CM, ctx = null, master = null, on = true, budget = 0, lastT = 0;
  try { on = localStorage.getItem('fps_sound') !== '0'; } catch (e) { }
  // iPhone/Safari solo deja sonar el audio si se crea o reanuda tras un toque del usuario: init() se llama en cualquier
  // toque (abajo), al abrir el visor y al volver a la app; resume() también cubre el estado 'interrupted' de iOS
  function wake() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') { try { var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () { }); } catch (e) { } } }
  function init() {
    if (ctx) { wake(); return; }
    var AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return;
    try {
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.32; master.connect(ctx.destination);
      var b = ctx.createBuffer(1, 1, 22050), src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); src.start(0); // desbloqueo en iOS
      wake();
    } catch (e) { ctx = null; }
  }
  if (typeof document !== 'undefined') {
    ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (on) init(); }, true); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') wake(); });
  }
  function ready() { if (!ctx || !on) return false; if (ctx.state !== 'running') wake(); return true; }
  function allow() { // limita sonidos simultáneos
    if (!ready()) return false; var now = ctx.currentTime;
    if (now - lastT > 0.25) { budget = 0; lastT = now; } if (budget > 6) return false; budget++; return true;
  }
  function noise(dur, freq, q, vol, decay, type) {
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur)), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay || 3);
    var s = ctx.createBufferSource(); s.buffer = b; var f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    var g = ctx.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function tone(freq, dur, vol, type, slide) {
    var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  CM.SFX = {
    init: init, isOn: function () { return on; },
    toggle: function () { on = !on; try { localStorage.setItem('fps_sound', on ? '1' : '0'); } catch (e) { } if (on) init(); return on; },
    shot: function (w, vol) {
      if (!allow()) return; var c = (CM.WEAPONS[w] || {}).c, v = (vol || 1);
      if (w === 'awp') { noise(0.45, 420, 0.6, 1.1 * v, 2.2, 'lowpass'); tone(90, 0.25, 0.25 * v, 'sine', 40); }
      else if (c === 'sniper') noise(0.3, 700, 0.7, 0.8 * v, 2.5, 'lowpass');
      else if (c === 'rifle') noise(0.14, w === 'm4a1' ? 2600 : 1300, 0.9, (w === 'm4a1' ? 0.35 : 0.7) * v, 3);
      else if (c === 'smg') noise(0.07, 2800, 1, 0.45 * v, 3.5);
      else noise(0.1, w === 'deagle' ? 900 : 2000, 0.9, (w === 'deagle' ? 0.8 : 0.45) * v, 3);
    },
    beep: function () { if (ready()) tone(2350, 0.09, 0.12, 'sine'); },
    plant: function () { if (ready()) { tone(880, 0.12, 0.12, 'square'); setTimeout(function () { tone(1320, 0.15, 0.12, 'square'); }, 140); } },
    defuse: function () { if (ready()) { tone(660, 0.1, 0.12, 'triangle'); setTimeout(function () { tone(990, 0.25, 0.12, 'triangle'); }, 120); } },
    boom: function () { if (ready()) { noise(1.6, 180, 0.5, 1.4, 1.4, 'lowpass'); tone(60, 1.2, 0.4, 'sine', 25); } },
    he: function () { if (allow()) { noise(0.7, 260, 0.6, 1, 1.8, 'lowpass'); } },
    flash: function () { if (allow()) { noise(0.25, 3500, 0.6, 0.5, 2); tone(3800, 0.4, 0.05, 'sine'); } },
    smoke: function () { if (allow()) noise(1.2, 900, 0.3, 0.25, 1.2, 'highpass'); },
    fire: function () { if (allow()) noise(0.9, 500, 0.4, 0.45, 1.5, 'lowpass'); },
    kill: function () { if (allow()) tone(240, 0.08, 0.05, 'triangle'); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
