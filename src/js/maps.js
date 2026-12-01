/* Mapas en rejilla 64x64. La planta (grid: '.' suelo, '#' muro) se ha trazado a partir de un radar de referencia
   para respetar proporciones, esquinas y distancias. Encima: cajas (blocks, tapan visión), coberturas bajas
   (low: no se pisan pero se dispara por encima), zonas (sites/spawns), puntos con nombre (pts) y rutas.
   Coordenadas [x, y] en celdas; 1 celda ≈ 70 unidades de CS. */
(function (G) {
  var CM = G.CM;
  CM.MAPS = {};

  CM.MAPS.dust2 = {
    id: 'dust2', name: 'Dust II', w: 64, h: 64,
    theme: { bg: '#141008', floor: '#c9a96b', floor2: '#b8955a', wall: '#3a2c18', edge: '#7a5f37', siteA: 'rgba(255,90,60,.18)', siteB: 'rgba(255,90,60,.18)' },
    grid: [
      '################################################################',
      '####...#########################################################',
      '####...############################################.........####',
      '####...############################################.........####',
      '####...############################################.........####',
      '####..........#####################################.........####',
      '####...........#########################....................####',
      '###................#####################....................####',
      '###.................####################....................####',
      '###........................##########.......................####',
      '###........................##########.......................####',
      '###............................######.......................####',
      '###............................#####........................####',
      '##.............................................................#',
      '##.............................................................#',
      '##.............................................................#',
      '###............############..........###...#######.............#',
      '###............############....#########...############........#',
      '###............###########.....#########...############........#',
      '###...........############.....#########...############........#',
      '#####.###....##############....#########...###########.......###',
      '#####.###...###############....#########...###########......####',
      '#####.####.#################...#########...###########......####',
      '#####.######################...##....##....############.....####',
      '#####.###########..........................############.....####',
      '####......#######..........................############.....####',
      '##........#######..........#.......##..###############......####',
      '##..................########......#####################.....####',
      '##..................########......###########...............####',
      '##.................#########......##########................####',
      '##................##########......##########................####',
      '########....################......#########....................#',
      '#########..#################......#########....................#',
      '#########..#################......#########....................#',
      '#########..#################......##########..###..............#',
      '#######.......############........##########...###.............#',
      '######........############........##########...###.............#',
      '####............##########........##########...###.............#',
      '####............########..........##########...###.............#',
      '####............#########..................#...###.............#',
      '####............#########..................#...###.............#',
      '####............#########.....#######......#...###....#.....####',
      '####............###########...########.........####...#.....####',
      '#####............###########..#######..........#################',
      '#####...........############..########.........#################',
      '#####.........##############..########.........#################',
      '#####.........##############..########.........#################',
      '####..........##############..########.........#################',
      '####...........###...#######..########.........#################',
      '####.................#######..#######..........#################',
      '####.................#######..#######..........#################',
      '####.................#######...######....#######################',
      '####.................#######.............#######################',
      '###..................#######.............#######################',
      '##...................#....................######################',
      '##.........................................#####################',
      '##.........................................#####################',
      '##.........................................#####################',
      '##.........................................#####################',
      '##........................................######################',
      '###.................#..#...###........##########################',
      '###############################.......##########################',
      '################################################################',
      '################################################################'
    ],
    blocks: [
      // A: cajas de la referencia (radar CSNADES). Coordenadas = celdas que ocupa cada caja en el radar.
      [51, 9, 1, 2],   // A: caja gorda (la pila de dos cajas junto al punto de plante)
      [54, 9, 1, 1],   // A: caja del fondo del site
      [45, 6, 2, 1],   // A: caja blanca
      [44, 12, 2, 1],  // A: cajas bajo el borde (salto / elevador)
      [60, 15, 2, 3],  // coche de fondo, al pie de la rampa del site
      [42, 17, 1, 1],  // corto: caja arriba de la escalera
      [42, 25, 1, 1],  // corto: caja al pie de la baranda
      [47, 28, 2, 2],  // caja azul
      [46, 35, 1, 2],  // casita: caja
      [45, 45, 1, 3],  // previa de fondo: coche
      [38, 45, 1, 3],  // previa de fondo: pila de cajas
      [30, 25, 2, 1],  // medio: xbox
      [26, 35, 1, 1],  // medio: caja bajo el coquero inverso
      [23, 26, 1, 1], [17, 24, 3, 1], [15, 27, 2, 1], [2, 26, 2, 2], // oscuro: cajas
      [9, 48, 3, 1], [9, 49, 1, 1], [14, 44, 2, 1], [13, 45, 1, 2], [20, 51, 1, 3], // terraza / previa de oscuro / pilar base T
      [11, 6, 1, 1], [10, 9, 1, 1], [14, 7, 1, 2], [13, 8, 1, 1], // B: cajas del site y pila de la ventana
      [8, 11, 1, 2],   // B: caja gorda
      [10, 19, 2, 1], [11, 18, 2, 1], [7, 19, 1, 1], [11, 21, 1, 1], // B: coche y caja de oscuro
      [18, 15, 2, 1],  // puerta B: cajas
      [21, 9, 2, 2],   // coche de medio
      [6, 1, 1, 1],    // piscina: caja del fondo
      // Puerta medio y puerta B: abiertas como en el radar (el paso de medio ya mide 3 celdas en el trazado fiel; las hojas medio cerradas ya no hacen falta).
      [33, 13, 2, 3, 'wall'],  // base CT: muro/cajas que cierran la base hacia medio CT (queda un paso por abajo). Se mantiene por equilibrio: sin él el T baja ~3 pp.
      [32, 37, 1, 2],  // top mid: caja junto al coquero (tapa el cruce desde puerta medio)
      [27, 44, 3, 9, 'wall']   // suicida: el salto desde la base T solo es de bajada (no se sube), aquí cuenta como muro
    ],
    low: [
      { r: [47, 11, 5, 1], k: 'ledge' },   // borde del site A elevado: se sube por el salto, en el hueco que dejan las cajas y el borde (col. 46)
      { r: [51, 12, 4, 1], k: 'ledge' },   // borde sur de la plataforma del site
      { r: [55, 5, 1, 8], k: 'rail' },     // barandilla entre la rampa del site y el site
      { r: [9, 5, 1, 6], k: 'rail' },      // B: barandilla entre piscina y site
      { r: [15, 8, 1, 5], k: 'rail' },     // B: muro bajo de la ventana (se ve y se dispara por encima)
      { r: [19, 8, 1, 1], k: 'rail' },     // andamio de B
      { r: [32, 27, 1, 8], k: 'rail' },    // medio: valla larga del lado este
      { r: [54, 34, 1, 7], k: 'rail' },    // fosa: barandilla oeste
      { r: [59, 35, 1, 6], k: 'rail' },    // fosa: barandilla este
      { r: [39, 9, 1, 7], k: 'rail' },     // puente (short): barandilla oeste, sobre la base CT
      { r: [43, 11, 1, 5], k: 'rail' }     // puente (short): barandilla este, sobre rampa CT
    ],
    // Dos alturas: el short es un puente que pasa POR ENCIMA de la base CT. Por debajo, los CT van de su base
    // a rampa CT por el paso inferior (enlaces); quien va por debajo no ve ni es visto desde el puente.
    bridges: [{ r: [39, 9, 5, 7], o: 'v' }],
    links: [{ a: [38, 13], b: [44, 13] }, { a: [38, 14], b: [44, 14] }, { a: [38, 15], b: [44, 15] }],
    sites: { A: [50, 8, 5, 4], B: [10, 5, 5, 6] },
    spawnT: [17, 54, 14, 6], spawnCT: [37, 9, 3, 7],
    pts: {
      A: [52, 10], B: [12, 8],
      outsideLong: [41, 47], longDoors: [44, 40], longMid: [53, 31], longCorner: [57, 20],
      midLow: [25, 40], midXbox: [29, 31], topMid: [29, 25], midDoors: [28, 20], ctMid: [25, 13],
      catBottom: [41, 24], catTop: [41, 17],
      upperTun: [9, 43], tunHold: [10, 34], tunTop: [8, 28], lowerTun: [21, 25], bTunExit: [5, 19], bDoors: [17, 14],
      midHold: [26, 41],
      aLong: [57, 12], aShort: [41, 12], aGoose: [54, 3], bPlat: [8, 13], bWindow: [17, 8], bBack: [5, 5],
      pit: [57, 38], suicide: [28, 42], bWindowOut: [20, 10], bCloset: [3, 19], elevator: [50, 12], ctMidHold: [27, 14],
      cross: [48, 14], ninja: [47, 9], casita: [44, 36], plataforma: [61, 38],
      pushA: [52, 30], pushB: [8, 31], pushMid: [29, 30]
    },
    routes: {
      A: [['outsideLong', 'longDoors', 'longMid', 'longCorner', 'A'], ['midLow', 'midXbox', 'catBottom', 'catTop', 'A']],
      B: [['upperTun', 'tunHold', 'tunTop', 'bTunExit', 'B'], ['midLow', 'lowerTun', 'tunTop', 'bTunExit', 'B']]
    },
    tDefault: ['outsideLong', 'midHold', 'tunHold'],
    postplant: { A: ['longCorner', 'catTop', 'aGoose', 'A'], B: ['bBack', 'bTunExit', 'bWindow', 'B'] },
    ct: {
      A: [['aLong', 'longMid'], ['aShort', 'catTop'], ['aGoose', 'longCorner']],
      B: [['bPlat', 'bTunExit'], ['bWindow', 'bTunExit'], ['bBack', 'bDoors']],
      mid: [['ctMidHold', 'topMid']],
      push: { A: ['pushA', 'longDoors'], B: ['pushB', 'upperTun'], mid: ['pushMid', 'midLow'] }
    },
    smokes: { A: [[37, 12], [50, 14]], B: [[16, 7], [18, 13]] },
    midSmoke: { at: 'midLow', p: [28, 21] }, // humo de puerta medio al cruzar medio
    // Acabados (solo visuales; no afectan a la simulación)
    materials: [
      { r: [36, 9, 8, 8], m: 'tile' },               // base CT: losas
      { r: [44, 3, 12, 9], m: 'stone' },             // site A: piedra
      { r: [3, 1, 13, 13], m: 'stone' },             // site B: piedra
      { r: [27, 16, 7, 36], m: 'concrete' },         // medio
      { r: [16, 9, 16, 8], m: 'tile' },              // medio CT: losas
      { r: [2, 24, 16, 8], m: 'indoor' }, { r: [9, 31, 3, 5], m: 'indoor' }, { r: [17, 23, 10, 5], m: 'indoor' }, { r: [5, 20, 1, 4], m: 'indoor' }, // oscuro
      { r: [44, 35, 3, 7], m: 'indoor' },            // casita
      { r: [51, 16, 11, 27], m: 'sand2' }            // fondo: arena suelta
    ],
    stairs: [
      { r: [4, 48, 3, 7], dir: 'v' },    // rampa T
      { r: [56, 4, 3, 9], dir: 'v' },    // rampa del site A
      { r: [5, 20, 1, 4], dir: 'v' },    // subida de oscuro a B
      { r: [40, 20, 3, 2], dir: 'v' }    // escalera del corto (catwalk)
    ],
    doors: [
      { x: 44, y: 40, len: 3, o: 'h' },  // puertas de fondo
      { x: 28, y: 22, len: 3, o: 'h' },  // puerta medio (hojas entreabiertas, como en el radar)
      { x: 15, y: 13, len: 3, o: 'v' }   // puerta B
    ],
    decor: [
      ['barrel', 40.6, 6.4], ['barrel', 41.3, 6.8], ['barrel', 48.7, 6.4], ['barrel', 49.5, 6.9], ['pallet', 47.5, 4.6], ['barrel', 55.6, 4.3],
      ['barrel', 8.6, 5.9], ['barrel', 7.9, 7.7], ['pallet', 15.4, 10.6], ['barrel', 3.6, 16.5], ['pallet', 23.6, 12.5], ['barrel', 33.4, 15.6],
      ['barrel', 61.2, 34.4], ['pallet', 42.6, 52.6], ['plant', 37.4, 11.6], ['plant', 25.6, 41.4], ['pallet', 12.6, 52.6], ['barrel', 6.4, 46.5],
      ['pallet', 40.6, 44.6], ['barrel', 2.6, 29.5]
    ],
    labels: [
      ['Base T', 24, 57], ['Base CT', 36, 14], ['A', 52, 10, 1], ['B', 12, 8, 1],
      ['Piscina', 7, 7], ['Ninja', 14, 6], ['Ventana', 17, 7], ['Andamio', 19, 9], ['Caja gorda', 7, 12], ['Puerta B', 16, 14],
      ['Medio CT', 27, 14], ['Coche de medio', 25, 10], ['Caja', 8, 17], ['Coche', 12, 20], ['Esquina', 3, 19],
      ['Oscuro', 9, 29], ['Oscuro bajo', 23, 25], ['Puerta medio', 29, 22], ['Medio', 30, 31], ['Xbox', 30, 27], ['Baranda', 38, 25],
      ['Coquero', 33, 37], ['Coquero inverso', 26, 40], ['Suicida', 29, 42], ['Previa oscuro', 10, 41], ['Terraza', 12, 50], ['Rampa T', 6, 51],
      ['Previa fondo', 42, 45], ['Casita', 45, 37], ['Caja azul', 47, 30], ['Fondo', 55, 31], ['Lado fosa', 52, 37], ['Fosa', 57, 37], ['Plataforma', 61, 40],
      ['Coche', 59, 19], ['Rampa site', 57, 8], ['Graffiti', 54, 2], ['Caja blanca', 45, 7], ['Caja gorda', 50, 9], ['Salto', 45, 10], ['Puente', 41, 13], ['Paso inferior', 37, 15], ['Elevador', 50, 12], ['Rampa CT', 49, 14]
    ]
  };

  CM.MAP_POOL = ['dust2']; // de momento un solo mapa hasta pulirlo
})(typeof window !== 'undefined' ? window : globalThis);
