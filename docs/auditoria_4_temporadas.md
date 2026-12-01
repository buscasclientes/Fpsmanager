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
