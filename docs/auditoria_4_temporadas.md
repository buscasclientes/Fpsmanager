# Auditoría: 4 temporadas jugadas como usuario (2026-12-01)

`node tools/audit_seasons.js [temporadas] [semilla] [activo|pasivo]` (`LOAD_IN=partida.json` para seguir una partida, `SAVE_OUT=` para guardarla).
El usuario «activo» cada día: gestiona energía, alinea a los 5 mejores, lanza sesiones, se inscribe a todos los torneos, juega un PCW y la liga;
cada semana firma el mejor patrocinio, mejora salas, contrata entrenador, puja (y repuja) por jugadores mejores, ficha prospectos y asigna límites/talentos.
Cada día se comprueba el estado (dinero, plantilla ≥5, alineación, jugadores huérfanos, skills ≤ límite, energía/forma 0–100, subastas, sesiones)
y cada 5 días se guarda y se vuelve a cargar con `sanitizeSave` + `clubFix`.

## Estabilidad: sin fallos
3 partidas × 4 temporadas (+1 temporada extra): 0 excepciones, 0 estados incoherentes, 0 bloqueos, guardado/carga idéntico, guardado 88→108 KB.
Interfaz (Chrome móvil) con la partida de la temporada 4: las 6 pestañas, fichas, 4 días con partidos rápidos: 0 errores del juego.

## Resultados (activo, semilla 21)
| T | División | Pos. | Media titulares | Dinero fin |
|---|---|---|---|---|
| 1 | Hierro | 4 | 30,5 → 35,8 | 29.530 |
| 2 | Hierro → Bronce | 1 | 35,8 → 38,6 | 54.377 |
| 3 | Bronce → Plata | 2 | 38,6 → 40,9 | 63.285 |
| 4 | Plata → Oro | 2 | 40,9 → 48,3 | 77.458 |
| 5 | Oro → Plata | 8 | 47,2 → 49,2 | 47.774 (3V/11D) |

Pasivo (no toca nada): Hierro → Bronce → Plata y desciende en la T4.

## Problemas de diseño encontrados
1. **Muro en Oro (yo-yo)**: los rivales de Oro tienen media ~57 y el usuario 47. Cada división sube 8 de nivel y el equipo mejora ~3–5 por temporada.
2. **Fichar es casi imposible**: 15–16 candidatos y 14 pujas/repujas → 1 fichaje en 4 temporadas. La IA sobrepuja al instante (55 %) y otra vez al cierre (50 %), hasta 1,35× el valor.
3. **El mercado ofrece sobre todo veteranos** (en Oro: 8 de 14 con 29–33 años) y jóvenes malos caros (16 años, media 28, salida 12.400 €).
4. **Dinero sin uso**: con las salas al máximo (≈ T2) sobran 70–100 k€ y no hay en qué gastarlos.
5. **Torneos muy fáciles abajo**: 14–16 títulos en 4 temporadas (≈68 % de partidos ganados); son la mayor fuente de ingresos.
6. **Plantilla congelada**: los mismos 6 jugadores las 4 temporadas (sin contratos que venzan, sin peticiones de salida); la academia sube 1 jugador en 4 temporadas.
7. **Declive fuerte a partir de 30**: a los 32 pierde ~1 punto de skill al día (100 de progreso), ~28 por temporada.
8. **Se empieza temporada agotado**: no hay descanso entre temporadas (3–4 titulares con energía 27 el día 1).

## Arreglos de los problemas 1–4 (2026-12-02)
- **Muro en Oro**: los niveles de división se acercan (Hierro 34, Bronce 40, Plata 46, Oro 53, Esmeralda 61, Diamante 70, Master 80; antes de 8 en 8 hasta 82).
- **Fichar**: la IA responde al momento con un 30 % (antes 55 %), repuja cada día con un 30 % (antes 50 %) y su tope es 0,5–1,1× el valor (antes 0,55–1,35×). Pujando hasta el valor del jugador se gana ≈5 de cada 6 subastas. `CM.MKT`.
- **Mercado**: la mitad son jóvenes de 17–21 (antes 35 % de 16–20, más flojos); el resto 22–29 y solo un 15 % de 30–32 (antes 21–33 a partes iguales). El potencial de los jóvenes pesa menos en el precio (40 €/punto, antes 60).
- **Dinero**: nueva **Concentración** (`CM.startBoot`, tarjeta en Club): 7 días con +30 % de entrenamiento para el primer equipo; cuesta 3 victorias de liga de tu división.

Con los arreglos (activo, 5 temporadas):
| Semilla | T1 | T2 | T3 | T4 | T5 | Fichajes | Concentraciones |
|---|---|---|---|---|---|---|---|
| 21 | Hierro 6.º | Hierro 2.º ↑ | Bronce 1.º ↑ | Plata 3.º | Plata 1.º ↑ Oro | 2 | 9 |
| 7 | Hierro 4.º | Hierro 1.º ↑ | Bronce 1.º ↑ | Plata 1.º ↑ | Oro 1.º ↑ Esmeralda | 0 | 14 |

Mercado al empezar cada temporada: 4–11 de 14 jugadores mejores que tu peor titular (antes 1–7), 4–8 de ellos jóvenes (antes 0–5).
El bot de la auditoría solo puja una vez por semana por el más barato y no repuja a tiempo, así que sigue fichando poco; un usuario que repuja gana la mayoría.
Pendiente (5–8): torneos fáciles abajo, plantilla congelada (contratos), declive (ya suavizado), descanso entre temporadas.
