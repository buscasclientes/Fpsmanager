/* Marcas de patrocinio (todas ficticias): ficha comercial y logotipo SVG generado de forma determinista a partir del nombre. */
(function (G) {
  var CM = G.CM = G.CM || {};

  // sector, eslogan y descripción de cada marca (sin apuestas)
  CM.SPONSOR_INFO = {
    'Voltaje Zero': { sector: 'Bebida energética', slogan: 'Cero pausas, todo voltaje.', desc: 'Lata energética nacida en los cibercafés de Valencia. Patrocina a cualquier clan que aguante una maratón de scrims sin pestañear.' },
    'Brisko Energy': { sector: 'Bebida energética', slogan: 'Ataca la ronda con sabor.', desc: 'Bebida con sabor a cítricos y mucho ruido de marketing. Busca caras jóvenes para sus campañas en directos.' },
    'Pixelforja': { sector: 'Hardware', slogan: 'Forjamos tus fotogramas.', desc: 'Fabricante de tarjetas gráficas y monitores de alta frecuencia. Valora los clubes que enseñan su equipo en cada stream.' },
    'Mesaplex': { sector: 'Mobiliario gaming', slogan: 'Tu escritorio, tu campo de batalla.', desc: 'Escritorios elevables y soportes de monitor para jugadores. Quiere ver sus mesas en todas las fotos de equipo.' },
    'Kaijuro Wear': { sector: 'Ropa urbana', slogan: 'Viste como un monstruo.', desc: 'Marca de sudaderas y camisetas con estética de criaturas gigantes. Diseña las equipaciones oficiales de los clanes con los que firma.' },
    'Zentia Pay': { sector: 'Fintech', slogan: 'Paga rápido, juega más.', desc: 'Aplicación de pagos y tarjeta prepago para jóvenes. Le interesa la comunidad de jugadores y su fidelidad.' },
    'Lunaris Móvil': { sector: 'Telecomunicaciones', slogan: 'Conexión que no hace lag.', desc: 'Operador de móvil con tarifas de datos pensadas para jugar y ver streams. Paga bien a cambio de visibilidad.' },
    'Kryo Fizz': { sector: 'Refrescos', slogan: 'Frío como la última ronda.', desc: 'Refresco con gas de sabores helados. Apuesta por patrocinios largos en clubes con afición fiel.' },
    'Torrix PCs': { sector: 'Ordenadores', slogan: 'Potencia sin excusas.', desc: 'Montadores de PCs a medida para jugadores exigentes. Ofrece buenas cuotas a los clanes que ganan.' },
    'Ergonia Sillas': { sector: 'Sillas ergonómicas', slogan: 'Sentado hasta la final.', desc: 'Sillas con soporte lumbar para jornadas larguísimas. Valora la imagen de seriedad y trabajo del club.' },
    'Tostadero Brasa': { sector: 'Café', slogan: 'Despierta antes que tu rival.', desc: 'Tostadores artesanales de café de especialidad. Le gusta aparecer en los vídeos de entrenamiento matutino.' },
    'Fibrazul': { sector: 'Fibra óptica', slogan: 'Ping bajo, nervios de acero.', desc: 'Proveedor de internet por fibra simétrica. Exige resultados, pero paga puntual.' },
    'Escudo Norte Seguros': { sector: 'Seguros', slogan: 'Cubrimos tu próxima jugada.', desc: 'Aseguradora tradicional que quiere rejuvenecer su imagen. Prefiere contratos estables y clubes sin escándalos.' },
    'Cursorix': { sector: 'Periféricos', slogan: 'Precisión a un clic.', desc: 'Ratones y alfombrillas de competición. Busca clubes con buena puntería para sus anuncios.' },
    'Burgata': { sector: 'Comida rápida', slogan: 'Una burger por cada victoria.', desc: 'Cadena de hamburgueserías con presencia en centros comerciales. Regala menús a los fans en cada partido.' },
    'Motores Kestrel': { sector: 'Automoción', slogan: 'Llega primero a la final.', desc: 'Concesionario de coches deportivos compactos. Patrocina a equipos que aspiran a ascender de división.' },
    'Memorix': { sector: 'Memoria y almacenamiento', slogan: 'Nunca olvides una jugada.', desc: 'Módulos de memoria y discos SSD de gama alta. Valora la presencia en medios más que los resultados puros.' },
    'Sonexa Audio': { sector: 'Auriculares', slogan: 'Escucha los pasos primero.', desc: 'Auriculares con sonido posicional para shooters. Quiere que tus jugadores los lleven puestos en cámara.' }
  };
  CM.sponsorInfo = function (name) {
    return CM.SPONSOR_INFO[name] || { sector: 'Empresa', slogan: '', desc: '' };
  };

  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function initials(name) {
    var w = String(name).replace(/[^A-Za-zÀ-ÿ0-9 ]/g, '').split(/\s+/).filter(Boolean);
    var t = w.length > 1 ? w[0].charAt(0) + w[1].charAt(0) : (w[0] || '?').slice(0, 2);
    return t.charAt(0).toUpperCase() + t.slice(1, 2).toLowerCase();
  }
  // emblemas dentro de un lienzo 100x100 (centrados)
  var SHAPES = [
    function (f) { return '<path d="M50 12 L82 24 V50 C82 70 68 82 50 90 C32 82 18 70 18 50 V24 Z" fill="' + f + '"/>'; },                           // escudo
    function (f) { return '<path d="M50 10 L84 30 V70 L50 90 L16 70 V30 Z" fill="' + f + '"/>'; },                                                   // hexágono
    function (f) { return '<circle cx="50" cy="50" r="38" fill="' + f + '"/>'; },                                                                      // círculo
    function (f) { return '<path d="M56 8 L24 54 H46 L40 92 L76 42 H54 Z" fill="' + f + '"/>'; },                                                     // rayo
    function (f) { return '<path d="M10 30 Q30 10 50 30 T90 30 V74 Q70 94 50 74 T10 74 Z" fill="' + f + '"/>'; },                                    // ola
    function (f) { return '<path d="M50 8 L90 50 L50 92 L10 50 Z" fill="' + f + '"/>'; },                                                             // rombo
    function (f) { return '<path d="M50 12 L92 84 H8 Z" fill="' + f + '" stroke-linejoin="round"/>'; }                                                // triángulo
  ];
  // logo SVG (cadena HTML segura): nombre → paleta, emblema e iniciales, siempre iguales para la misma marca
  CM.sponsorLogo = function (name, size) {
    size = CM.clamp(Math.round(+size || 40), 12, 400);
    var h = hash(name), hue = h % 360, hue2 = (hue + 30 + (h >>> 9) % 70) % 360, shape = (h >>> 3) % SHAPES.length, bg = (h >>> 12) % 3;
    var id = 'lg' + h.toString(36), c1 = 'hsl(' + hue + ',72%,56%)', c2 = 'hsl(' + hue2 + ',78%,42%)', dark = 'hsl(' + hue + ',35%,12%)';
    var ini = CM.esc(initials(name));
    var bgFill = bg === 0 ? dark : bg === 1 ? 'hsl(' + hue + ',30%,18%)' : 'hsl(' + hue2 + ',32%,14%)';
    var txt = shape === 3 || shape === 6 ? 'hsl(' + hue + ',40%,12%)' : '#fff';
    var ty = shape === 6 ? 74 : 62, fs = shape === 6 ? 26 : 34;
    return '<svg class="slogo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="' + size + '" height="' + size + '" role="img" aria-label="' + CM.esc(name) + '">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c1 + '"/><stop offset="1" stop-color="' + c2 + '"/></linearGradient></defs>' +
      '<rect width="100" height="100" rx="22" fill="' + bgFill + '"/>' +
      '<rect x="1.5" y="1.5" width="97" height="97" rx="21" fill="none" stroke="' + c1 + '" stroke-opacity=".35" stroke-width="3"/>' +
      '<g>' + SHAPES[shape]('url(#' + id + ')') + '</g>' +
      '<text x="50" y="' + ty + '" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="' + fs + '" fill="' + txt + '" letter-spacing="1">' + ini + '</text></svg>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
