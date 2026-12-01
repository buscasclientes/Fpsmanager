# Simulación de una temporada completa (2026-12-01)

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
- La liga interna es la acción más rentable (gratis, +38 % sobre Normal y sube la forma). Los scrims dan mejora y también más puntos de liga.
- Invertir en salas y entrenador es la mayor fuente de entrenamiento (+52 % en «entreno») pero vacía la caja en una temporada; el stream es la única estrategia que gana dinero.
- Hacerlo todo pero quemando a los jugadores (todo + intensa) rinde menos que hacerlo todo gestionando: 10 sobrecargas, forma 36 y quedan 5.º–6.º.
- Ritmo: incluso el mejor club sube la media de 30,4 a ~35 en una temporada (+4,6). La progresión es lenta y sostenida; no hace falta frenarla más.
