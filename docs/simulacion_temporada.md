# Simulación de una temporada completa (2026-12-01)

## Ajuste de progresión (2026-12-01, noche 6)
Cambios: los partidos reparten más progreso (`CM.MATCH_SP` oficial 22 → 40, PCW 11 → 14), la liga interna menos (35+20 → 20+10 puntos, 8 → 5 XP), el factor de skill del entrenamiento sube para skills bajas (<35: 2,5; 35–55: 1,5; 56–74: 0,75; 75–89: 0,5) y el declive por edad es más suave (`CM.declinePts`: 10/día a los 28 … 40 a los 31, +20 por año hasta los 35, luego ×1,4).

| Estrategia (1 temporada, 5 partidas) | + puntos skill | media jug. | entreno | liga | scrim | interna | sesiones | % vict. | asciende |
|---|---|---|---|---|---|---|---|---|---|
| solo partidos | 54 (antes 20) | +1,1 | 0 | 54 | 0 | 0 | 0 | 37 | 0 % |
| sin tocar nada (Normal) | 162 (106) | +3,4 | 89 | 74 | 0 | 0 | 0 | 71 | 60 % |
| gestionado | 177 (118) | +3,7 | 103 | 75 | 0 | 0 | 0 | 66 | 60 % |
| + liga interna | 188 (156) | +3,9 | 83 | 74 | 0 | 32 | 0 | 66 | 60 % |
| todo a la vez | 262 (219) | +5,4 | 86 | 72 | 55 | 17 | 32 | 53 | 20 % |

A 3 temporadas (4 partidas): sin tocar nada +8,2 de media (30,3 → 38,5; entreno 206, liga 194, declive −6), gestionado +8,7. Los partidos oficiales ya dan más que la liga interna (74 frente a 32 por temporada) y casi la mitad del progreso de un club normal. Los equipos de la IA no ganan progreso por partido, así que la ventaja relativa del jugador crece algo (más ascensos en la 1.ª temporada).

Retoque posterior: factor 2,5 hasta skill 39 (antes 35) y declive más suave (8/día a los 28, 32 a los 31, +15 por año hasta los 35, ×1,35 después). Sin tocar nada: entreno 89 → 95 por temporada; a 3 temporadas +8,2 de media (declive −5).

### La IA progresa como un club (2026-12-01, noche 7)
Antes los equipos de la IA solo entrenaban la mitad de los días (×1,4, con TU hardware y entrenador) y no ganaban skill jugando: sus titulares subían +0,8 por temporada y el jugador les pasaba sin esfuerzo. Ahora entrenan cada día (`CM.AI_TRAIN` = 0,6 de lo que da el entreno, con instalaciones propias por división, `CM.aiFacil`) y ganan skill en liga, torneos y PCW (`CM.AI_MATCH` = 0,5 de lo que gana un jugador tuyo). Sus titulares suben ≈+1,9 por temporada (con 0,9/1,0 subían +3,4 y el club pasivo acababa 7,8.º).

| Estrategia (1 temporada, 6 partidas) | + puntos skill | media jug. | % vict. | pos. | asciende |
|---|---|---|---|---|---|
| sin tocar nada | 159 | +3,3 | 49 | 4,0 | 33 % |
| gestionado | 176 | +3,7 | 52 | 4,0 | 33 % |
| + scrim diario | 196 | +4,1 | 35 | 5,8 | 0 % |
| todo a la vez | 259 | +5,4 | 46 | 4,7 | 17 % |

A 3 temporadas, gestionado: +8,7 de media, posición media 3,4 y 75 % termina ascendiendo. Los PCW diarios bajan la forma (37–38) y eso pesa más que la skill extra en la primera temporada.

Las tablas de abajo son de antes del ajuste.

`node tools/sim_season.js 5 1` — 12 formas de llevar el club, 5 partidas cada una, mismas plantillas iniciales (6 jugadores de 17–28 años, división 7, 60.000 €, aimlab 1 y táctica 1, sin entrenador). Media inicial de los jugadores: 30,4.

| Estrategia | + puntos skill (equipo) | media jug. | entreno | liga | scrim | interna | sesiones | % vict. | pos. | asciende | dinero | energía / forma | sobrecargas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| solo partidos (todos descansan) | 20 | +0,4 | 0 | 22 | 0 | 0 | 0 | 44 | 4,8 | 20 % | −3.617 | 100 / 48 | 0 |
| suave siempre | 74 | +1,5 | 48 | 27 | 0 | 0 | 0 | 59 | 3,6 | 40 % | +87 | 94 / 52 | 0 |
| sin tocar nada (Normal) | 106 | +2,2 | 79 | 29 | 0 | 0 | 0 | 54 | 3,4 | 0 % | −892 | 76 / 52 | 0 |
| intensa siempre | 110 | +2,3 | 88 | 25 | 0 | 0 | 0 | 39 | 5,6 | 20 % | −4.085 | 63 / 43 | 5 |
| gestionado (Intensa ≥55, descanso <35) | 118 | +2,4 | 93 | 27 | 0 | 0 | 0 | 56 | 3,8 | 60 % | −1.280 | 60 / 50 | 0 |
| streamer (2 jugadores en stream) | 83 | +1,7 | 60 | 26 | 0 | 0 | 0 | 50 | 4,8 | 20 % | **+6.570** | 55 / 50 | 0,2 |
| + 2 sesiones/día | 127 | +2,6 | 78 | 27 | 0 | 0 | 24 | 46 | 4,2 | 20 % | −2.929 | 58 / 49 | 1,8 |
| + scrim diario | 142 | +3,0 | 73 | 39 | 31 | 0 | 0 | 49 | 4,2 | 40 % | −2.507 | 53 / 46 | 0,2 |
| inversor (entrenador + salas) | 145 | +3,0 | 120 | 29 | 0 | 0 | 0 | 49 | 3,8 | 40 % | −37.357 | 65 / 48 | 0,2 |
| + liga interna | 156 | +3,2 | 73 | 29 | 0 | 56 | 0 | 56 | 3,4 | 40 % | −852 | 52 / 57 | 0 |
| todo + intensa | 183 | +3,8 | 84 | 39 | 32 | 8 | 23 | 39 | 5,8 | 20 % | −40.123 | 62 / 36 | 10 |
| **todo a la vez** (gestionado) | **219** | **+4,6** | 73 | 47 | 34 | 38 | 29 | **64** | **2,4** | 60 % | −34.712 | 53 / 51 | 2,6 |

## Conclusiones
- Un club activo mejora ~10 veces más que uno que solo juega partidos (219 frente a 20 puntos). La diferencia la marca la gestión, no la suerte.
- Entrenar en Intensa siempre no compensa: casi lo mismo que Normal, 5 sobrecargas, peor forma y peor clasificación. Gestionar la energía da más mejora y la mejor tasa de ascenso sin bajas.
- La liga interna es la acción más rentable (gratis, +47 % sobre Normal y sube la forma). Los scrims dan mejora y también más puntos de liga.
- Invertir en salas y entrenador es la mayor fuente de entrenamiento (+52 % en «entreno») pero vacía la caja en una temporada; el stream es la única estrategia que gana dinero.
- Hacerlo todo pero quemando a los jugadores (todo + intensa) rinde menos que hacerlo todo gestionando: 10 sobrecargas, forma 36 y quedan 5.º–6.º.
- Ritmo: incluso el mejor club sube la media de 30,4 a ~35 en una temporada (+4,6). La progresión es lenta y sostenida; no hace falta frenarla más.
