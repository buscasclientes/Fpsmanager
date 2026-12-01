/* Foto de perfil de cada jugador: retrato SVG original generado a partir de p.face (sin fotos de personas reales).
   CM.avatar(p, tamaño, colorEquipo) → cadena <svg>. */
(function (G) {
  var CM = G.CM;
  var SKIN = [['#f6d3b8', '#e2b394'], ['#eec19c', '#d6a27c'], ['#d9a37a', '#bf875f'], ['#b97d55', '#9e6643'], ['#8d5a3b', '#734630'], ['#5f3b27', '#4b2d1e']];
  var HC = ['#1d1915', '#3b2a1e', '#6a4428', '#a8743f', '#d9b26f', '#8a3b22', '#2d2d33'];
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function c(v) { return Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))); }
    return '#' + ((1 << 24) + (c(r) << 16) + (c(g) << 8) + c(b)).toString(16).slice(1);
  }
  function hair(f, col, dark) {
    switch (f.hair) {
      case 0: return '<path d="M19 27c0-10 6-16 13-16s13 6 13 16c-2-5-6-8-13-8s-11 3-13 8z" fill="' + col + '"/>'; // corto
      case 1: return '<path d="M18 29c-1-12 6-19 15-19 8 0 14 6 13 17-3-6-8-9-14-8-4 0-6-3-6-3s-4 6-8 13z" fill="' + col + '"/>'; // raya
      case 2: return '<path d="M16 30c-4-14 4-22 16-22s20 8 16 22c-1-6-4-10-6-11-3 2-17 2-20 0-2 1-5 5-6 11z" fill="' + col + '"/><circle cx="20" cy="17" r="5" fill="' + col + '"/><circle cx="44" cy="17" r="5" fill="' + col + '"/><circle cx="32" cy="11" r="6" fill="' + col + '"/>'; // rizos
      case 3: return '<path d="M30 9h4l2 14h-8z" fill="' + col + '"/><path d="M20 26c1-6 4-9 6-10M44 26c-1-6-4-9-6-10" stroke="' + dark + '" stroke-width="2" fill="none" opacity=".5"/>'; // cresta
      case 4: return '<path d="M17 44c-3-20 2-34 15-34s18 14 15 34c-1-8-2-16-4-20-4 2-18 2-22 0-2 4-3 12-4 20z" fill="' + col + '"/>'; // largo
      case 5: return '<path d="M20 25c1-8 6-12 12-12s11 4 12 12c-3-3-7-5-12-5s-9 2-12 5z" fill="' + col + '" opacity=".55"/>'; // rapado
      case 6: return '<path d="M18 28c0-11 6-17 14-17 9 0 15 6 14 15l-5-3-3 3-3-4-4 4-3-4-4 4-3-3z" fill="' + col + '"/>'; // flequillo
      case 7: return '<path d="M18 30c-1-12 5-19 14-19s15 7 14 19c-2-7-6-10-8-11 1 3 0 5 0 5-3-4-8-6-14-4-3 2-5 6-6 10z" fill="' + col + '"/>'; // tupé
      default: return ''; // calvo
    }
  }
  CM.avatar = function (p, size, tc) {
    var f = p.face || (p.face = CM.genFace(p)), sk = SKIN[f.skin] || SKIN[0], col = HC[f.hc] || HC[0];
    if (p.age >= 34) col = shade(col, 0.45); else if (p.age >= 31 && f.hc < 3) col = shade(col, 0.15);
    var dark = shade(col, -0.35), team = /^#[0-9a-f]{6}$/i.test(tc || '') ? tc : '#5a6b82', id = 'av' + (p.id || '').replace(/[^a-z0-9]/gi, '');
    var h = '<svg class="avatar" viewBox="0 0 64 64" width="' + size + '" height="' + size + '" aria-hidden="true">';
    h += '<defs><linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + shade(team, -0.55) + '"/><stop offset="1" stop-color="' + shade(team, -0.25) + '"/></linearGradient></defs>';
    h += '<rect width="64" height="64" rx="14" fill="url(#' + id + 'b)"/>';
    h += '<path d="M32 18l12 46H20z" fill="#fff" opacity=".05"/>'; // destello
    if (f.hair === 4) h += '<path d="M17 44c-3-20 2-34 15-34s18 14 15 34z" fill="' + dark + '"/>'; // pelo detrás
    // camiseta del equipo
    h += '<path d="M8 64c1-11 9-17 24-17s23 6 24 17z" fill="' + team + '"/><path d="M8 64c1-11 9-17 24-17s23 6 24 17" fill="none" stroke="#000" stroke-opacity=".25"/>';
    h += '<path d="M25 48l7 7 7-7" fill="none" stroke="' + shade(team, -0.45) + '" stroke-width="2.4"/><rect x="14" y="56" width="7" height="2" rx="1" fill="#fff" opacity=".5"/>';
    // cuello y cabeza
    h += '<path d="M26 40h12v9c-3 3-9 3-12 0z" fill="' + sk[1] + '"/>';
    h += '<ellipse cx="19.5" cy="31" rx="3" ry="4" fill="' + sk[1] + '"/><ellipse cx="44.5" cy="31" rx="3" ry="4" fill="' + sk[1] + '"/>';
    h += '<path d="M20 27c0-9 5-15 12-15s12 6 12 15v4c0 8-6 13-12 13s-12-5-12-13z" fill="' + sk[0] + '"/>';
    h += '<path d="M38 40c3-2 5-5 6-9" stroke="' + sk[1] + '" stroke-width="3" fill="none" opacity=".6"/>';
    // barba
    if (f.beard === 1) h += '<path d="M22 33c1 7 5 11 10 11s9-4 10-11c-2 4-5 6-10 6s-8-2-10-6z" fill="' + dark + '" opacity=".3"/>';
    else if (f.beard === 2) h += '<path d="M21 31c0 9 5 14 11 14s11-5 11-14c-2 4-4 5-6 5-1-2-3-2-5-2s-4 0-5 2c-2 0-4-1-6-5z" fill="' + dark + '"/>';
    else if (f.beard === 3) h += '<path d="M26 37c2-2 4-2 6-1 2-1 4-1 6 1-2 0-4 1-6 1s-4-1-6-1z" fill="' + dark + '"/><path d="M30 41h4v3h-4z" fill="' + dark + '" opacity=".8"/>';
    // ojos y cejas
    var ey = 29, ex = [26.5, 37.5];
    ex.forEach(function (x) {
      if (f.eyes === 0) h += '<ellipse cx="' + x + '" cy="' + ey + '" rx="1.6" ry="1.9" fill="#1a1410"/>';
      else if (f.eyes === 1) h += '<ellipse cx="' + x + '" cy="' + ey + '" rx="2.4" ry="1.7" fill="#fff"/><circle cx="' + x + '" cy="' + ey + '" r="1.3" fill="#2a1e15"/>';
      else h += '<path d="M' + (x - 2.2) + ' ' + ey + 'q2.2-1.6 4.4 0" stroke="#1a1410" stroke-width="1.5" fill="none"/>';
      var bw = [1.6, 2.4, 1.2][f.brow], tilt = f.brow === 2 ? (x < 32 ? 1 : -1) : 0;
      h += '<path d="M' + (x - 3) + ' ' + (ey - 4 + tilt) + 'L' + (x + 3) + ' ' + (ey - 4 - tilt) + '" stroke="' + dark + '" stroke-width="' + bw + '" stroke-linecap="round"/>';
    });
    // nariz y boca
    h += ['<path d="M32 30v5h-2" stroke="' + sk[1] + '" stroke-width="1.6" fill="none" stroke-linecap="round"/>', '<path d="M31 31l-2 5h4" stroke="' + sk[1] + '" stroke-width="1.6" fill="none" stroke-linejoin="round"/>', '<ellipse cx="32" cy="35" rx="2.6" ry="1.6" fill="' + sk[1] + '"/>'][f.nose];
    h += ['<path d="M28.5 39q3.5 2 7 0" stroke="#6b3b2c" stroke-width="1.6" fill="none" stroke-linecap="round"/>', '<path d="M29 39.5h6" stroke="#6b3b2c" stroke-width="1.6" stroke-linecap="round"/>', '<path d="M28.5 38.6q3.5 3.4 7 0z" fill="#6b3b2c"/>'][f.mouth];
    if (f.gl) h += '<g fill="none" stroke="#14181f" stroke-width="1.6"><rect x="22" y="26" width="9" height="6.5" rx="2"/><rect x="33" y="26" width="9" height="6.5" rx="2"/><path d="M31 28.5h2M22 28l-2-1M42 28l2-1"/></g>';
    // pelo / gorra
    if (f.cap) h += '<path d="M19 26c0-9 6-15 13-15s13 6 13 15z" fill="' + shade(team, -0.2) + '"/><path d="M19 26h30c2 0 2 3 0 3H19z" fill="' + shade(team, -0.45) + '"/><circle cx="32" cy="12" r="1.6" fill="' + shade(team, -0.45) + '"/>';
    else h += hair(f, col, dark);
    // cascos de gamer
    if (f.hs) h += '<path d="M17 30c0-13 7-20 15-20s15 7 15 20" fill="none" stroke="#1a1f28" stroke-width="3"/><rect x="14" y="27" width="6" height="10" rx="3" fill="#232a36"/><rect x="44" y="27" width="6" height="10" rx="3" fill="#232a36"/><path d="M17 36c0 5 4 7 9 7" stroke="#232a36" stroke-width="1.6" fill="none"/><circle cx="27" cy="43" r="1.6" fill="' + team + '"/>';
    return h + '</svg>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
