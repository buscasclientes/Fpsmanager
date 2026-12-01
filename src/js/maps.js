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
      [55, 26, 5, 9],   // Pit
      [38, 4, 22, 12],  // Site A
      [28, 4, 10, 9],   // CT spawn
      [38, 16, 4, 11],  // Short / escaleras
      [34, 24, 8, 3],   // Catwalk
      [28, 22, 6, 22],  // Mid
      [22, 44, 12, 3],  // Top mid / salida T a mid (quiebro: sin visión al spawn)
      [22, 47, 4, 5],   // Rampa desde spawn T
      [29, 17, 3, 5],   // Mid doors
      [24, 13, 10, 4],  // CT mid
      [16, 13, 8, 3],   // B doors
      [4, 4, 14, 14],   // Site B
      [12, 50, 10, 4],  // Entrada túneles superiores
      [10, 30, 4, 24],  // Túneles superiores
      [14, 36, 14, 3],  // Túneles inferiores
      [5, 27, 9, 3],    // Codo de túneles
      [5, 18, 4, 9]     // Salida túneles B (desalineada: sin visión directa)
    ],
    blocks: [
      [56, 5, 3, 2], [49, 9, 2, 2], [42, 12, 2, 2],   // A: goose, caja, coche
      [9, 12, 2, 2], [5, 5, 2, 2], [12, 8, 2, 2],     // B: coche, back plat, caja
      [30, 30, 2, 2],                                // xbox
      [47, 44, 2, 2]                                 // blue (long doors)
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
      aLong: [52, 14], aShort: [41, 13], aGoose: [57, 8], bPlat: [10, 16], bWindow: [14, 6], bBack: [5, 9], ctMidHold: [30, 15],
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
    smokes: { A: [[38, 8], [44, 15]], B: [[17, 14], [14, 6]] },
    midSmoke: { at: 'midLow', p: [30, 20] }, // humo de Xbox/Mid doors al cruzar mid
    labels: [
      ['T Spawn', 31, 57], ['CT Spawn', 32, 7], ['A', 48, 8, 1], ['B', 9, 9, 1], ['Long A', 51, 28], ['Long doors', 43, 47],
      ['Pit', 57, 30], ['Catwalk', 37, 23], ['Mid', 31, 42], ['Xbox', 31, 29], ['Mid doors', 31, 18], ['CT Mid', 26, 15],
      ['Puertas B', 19, 12], ['Túneles', 12, 44], ['Túneles inf.', 21, 35], ['Outside long', 45, 52]
    ]
  };

  CM.MAP_POOL = ['dust2']; // de momento un solo mapa hasta pulirlo
})(typeof window !== 'undefined' ? window : globalThis);
