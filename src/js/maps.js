/* Mapas en rejilla 64x64. Cada mapa se define con rectángulos transitables
   (carve), obstáculos (blocks), zonas (sites/spawns), puntos con nombre (pts)
   y rutas/posiciones que usan las tácticas predefinidas. 1 celda ≈ 70 unidades CS. */
(function (G) {
  var CM = G.CM;
  CM.MAPS = {};

  CM.MAPS.dust2 = {
    id: 'dust2', name: 'Dust II', w: 64, h: 64,
    theme: { bg: '#141008', floor: '#c9a96b', floor2: '#b8955a', wall: '#3a2c18', edge: '#7a5f37', siteA: 'rgba(255,90,60,.18)', siteB: 'rgba(255,90,60,.18)' },
    carve: [
      [22, 52, 18, 8],  // T spawn
      [40, 50, 9, 4],   // Outside long
      [45, 41, 4, 9],   // Long doors (desplazadas, como en el original)
      [47, 16, 8, 25],  // Long A
      [55, 32, 5, 9],   // Fosa (pit): hundida al final de larga, junto a las puertas
      [55, 29, 3, 3],   // Lado de fosa
      [38, 4, 22, 12],  // Site A
      [28, 4, 10, 9],   // CT spawn
      [38, 16, 4, 11],  // Short / escaleras
      [34, 24, 8, 3],   // Catwalk
      [28, 22, 6, 22],  // Mid
      [22, 44, 14, 3],  // Top mid + suicida (repisa sobre medio; quiebro: sin visión al spawn)
      [22, 47, 4, 5],   // Rampa desde spawn T
      [29, 17, 3, 5],   // Mid doors
      [24, 13, 10, 4],  // CT mid
      [16, 13, 8, 3],   // B doors
      [18, 9, 6, 2],    // Ventana de B (hueco en el muro hacia medio CT)
      [22, 11, 2, 2],   // Andamio: une la ventana con las puertas de B
      [4, 4, 14, 14],   // Site B
      [12, 50, 10, 4],  // Entrada túneles superiores
      [10, 30, 4, 24],  // Túneles superiores
      [14, 36, 14, 3],  // Túneles inferiores
      [5, 27, 9, 3],    // Codo de túneles
      [5, 18, 4, 9],    // Salida túneles B (desalineada: sin visión directa)
      [9, 18, 2, 2]     // Closet de B, junto al coche
    ],
    blocks: [
      [56, 5, 3, 2], [49, 9, 2, 2], [42, 12, 2, 2],   // A: goose, caja, coche
      [9, 12, 2, 2], [5, 5, 2, 2], [12, 8, 2, 2],     // B: coche, back plat, caja
      [30, 30, 2, 2],                                // xbox: arriba de medio, cerca de la baranda
      [47, 44, 2, 2],                                // caja azul (puertas de larga)
      [53, 19, 2, 3]                                 // coche de larga, cerca del site
    ],
    sites: { A: [38, 4, 22, 12], B: [4, 4, 14, 14] },
    spawnT: [24, 54, 14, 4], spawnCT: [29, 5, 8, 6],
    pts: {
      A: [46, 10], B: [10, 10],
      outsideLong: [42, 51], longDoors: [46, 46], longMid: [50, 30], longCorner: [51, 18],
      midLow: [27, 45], midXbox: [30, 35], topMid: [30, 24], midDoors: [30, 19], ctMid: [27, 14],
      catBottom: [36, 25], catTop: [39, 18],
      upperTun: [16, 51], tunHold: [11, 41], tunTop: [11, 32], lowerTun: [20, 37], bTunExit: [6, 21], bDoors: [19, 14],
      midHold: [25, 45],
      aLong: [52, 14], aShort: [41, 13], aGoose: [57, 8], bPlat: [10, 16], bWindow: [16, 9], bBack: [5, 9], pit: [57, 36], suicide: [33, 45], bWindowOut: [22, 10], bCloset: [9, 19], elevator: [39, 11], ctMidHold: [30, 15],
      pushA: [50, 32], pushB: [11, 34], pushMid: [30, 25]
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
    smokes: { A: [[38, 8], [44, 15]], B: [[17, 14], [19, 10]] },
    midSmoke: { at: 'midLow', p: [30, 20] }, // humo de Xbox/Mid doors al cruzar mid
    // Acabados (solo visuales; no afectan a la simulación)
    materials: [
      { r: [28, 4, 10, 9], m: 'tile' },              // CT spawn: losas
      { r: [38, 4, 22, 12], m: 'stone' },            // sitio A: piedra
      { r: [4, 4, 14, 14], m: 'stone' },             // sitio B: piedra
      { r: [28, 22, 6, 22], m: 'concrete' },         // mid
      { r: [24, 13, 10, 4], m: 'tile' },             // CT mid
      { r: [10, 30, 4, 24], m: 'indoor' }, { r: [14, 36, 14, 3], m: 'indoor' }, { r: [12, 50, 10, 4], m: 'indoor' },
      { r: [5, 18, 4, 9], m: 'indoor' }, { r: [5, 27, 9, 3], m: 'indoor' },   // túneles (a cubierto)
      { r: [47, 16, 8, 25], m: 'sand2' }             // long: arena suelta
    ],
    stairs: [
      { r: [38, 16, 4, 4], dir: 'v' },   // escaleras de short
      { r: [22, 47, 4, 4], dir: 'v' },   // rampa del spawn T
      { r: [5, 18, 4, 3], dir: 'v' },    // salida de túneles a B
      { r: [47, 16, 8, 2], dir: 'v' },   // rampa de A (el site está elevado)
      { r: [34, 24, 3, 3], dir: 'h' }    // subida a catwalk
    ],
    doors: [
      { x: 45, y: 43, len: 4, o: 'h' },  // long doors
      { x: 29, y: 18, len: 3, o: 'h' },  // mid doors
      { x: 20, y: 13, len: 3, o: 'v' }   // puertas de B
    ],
    decor: [
      ['barrel', 23.2, 33.4], ['barrel', 24, 33.6], ['pallet', 38.5, 53.5], ['barrel', 30.6, 58.4], ['pallet', 25, 57.5],
      ['barrel', 58.6, 14.5], ['pallet', 44.5, 4.6], ['barrel', 4.6, 16.5], ['pallet', 16.4, 4.6], ['barrel', 33.4, 12.5],
      ['barrel', 56.4, 33.2], ['plant', 36.4, 6.4], ['plant', 27.5, 5.5], ['plant', 52.5, 51.2], ['pallet', 12.6, 52.6]
    ],
    labels: [
      ['Base T', 31, 57], ['Base CT', 32, 7], ['A', 48, 8, 1], ['B', 9, 9, 1], ['Larga', 51, 26], ['Puertas larga', 41, 47],
      ['Fosa', 57, 37], ['Lado fosa', 56, 30], ['Baranda', 37, 23], ['Medio', 30, 40], ['Xbox', 30, 31], ['Puerta medio', 31, 19], ['Medio CT', 27, 15],
      ['Puertas B', 18, 15], ['Oscuro', 12, 44], ['Oscuro bajo', 21, 35], ['Previa larga', 44, 52], ['Previa oscuro', 16, 51],
      ['Graffiti', 57, 4], ['Caja A', 43, 14], ['Plat B', 10, 16], ['Ventana', 20, 9], ['Andamio', 22, 12], ['Coche B', 12, 13], ['Closet', 10, 19],
      ['Piscina', 6, 6], ['Caja gorda', 13, 7], ['Suicida', 34, 45], ['Top mid', 25, 45], ['Rampa T', 23, 50], ['Salto', 40, 21],
      ['Rampa A', 51, 16], ['Coche', 54, 22], ['Caja azul', 49, 45], ['Elevador', 41, 11], ['Rampa CT', 33, 12]
    ]
  };

  CM.MAP_POOL = ['dust2']; // de momento un solo mapa hasta pulirlo
})(typeof window !== 'undefined' ? window : globalThis);
