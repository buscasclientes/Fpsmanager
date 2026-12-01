# Simulación de economía (5 temporadas)

`node tools/sim_economy.js 3 5 [estrategia]`: 9 estrategias × 3 partidas × 5 temporadas, con el prestigio del club y el arreglo del mercado (2026-12-01).
Todas juegan gestionando la energía y con liga interna; cambian en cómo gastan.

## Dinero y resultados

| Estrategia | Caja T1 → T5 | Días en rojo | Ventas forzosas | Mejor división | Skill medio |
|---|---|---|---|---|---|
| Ahorrador (no gasta, sin patrocinios) | 55.6k → **5,9k** | 0 | 0 | Plata | 30,7 → 40,7 |
| Ahorrador + patrocinios | 69k → **235k** | 0 | 0 | Plata | 30,7 → 40,9 |
| Inversor sin patrocinios (colchón 15k) | 25k → 1,8k | **27** (racha 20) | **1** | Plata | 30,7 → 40,9 |
| Inversor + patrocinios | 26k → 32k | 0 | 0 | Oro | 30,7 → 44,4 |
| Inversor prudente (colchón 30k) | 40k → 51k | 0 | 0 | Plata | 30,7 → 44,3 |
| Inversor a fondo (colchón 2k) | 18k → 37k | 1 | 0 | Oro | 30,7 → 44,6 |
| Todo + patrocinios | 25k → 68k | 0 | 0 | Oro | 30,7 → 47,7 |
| Club completo (+ RR. PP., ojeador, academia, hardware) | 25k → 56k | 0 | 0 | Oro | 30,7 → 46,9 |
| Todo + patrocinios + stream | 28k → 61k | 0 | 0 | Oro | 30,7 → 46,0 |

- **Los patrocinadores son imprescindibles.** Sin ellos los gastos fijos (salarios ≈ 21k/temporada, que suben con el skill) superan a los premios: el ahorrador se queda sin dinero en ~6 temporadas y el inversor pasa 27 días en rojo con una venta forzosa.
- **Con patrocinadores, invertir se recupera**: la temporada 1 cuesta 20–42k (salas y entrenador), desde la 2.ª el saldo es positivo y la caja sube. Invertir a fondo apenas roza el rojo (1 día).
- Patrocinios + misiones aportan ≈ 50–85k por temporada, más que los premios de liga (14–20k).
- Quien invierte progresa más (+14–17 de skill medio frente a +10) y llega a Oro en 5 temporadas.

## Lo que ofrece el juego según crece el club (media de las estrategias con patrocinio)

| Temporada | Medios | Patrocinio medio/sem | Mercado (media / límite) | Prospectos: límite medio (mejor) |
|---|---|---|---|---|
| T1 | Emergente–Reconocido | ~1.000 € | 31 / 48 | 54 (62) |
| T2 | En el foco | ~1.800 € | 34 / 51 | 57 (66) |
| T3 | En el foco–Cabeza de cartel | ~2.700 € | 39 / 56 | 60 (69) |
| T4 | Cabeza de cartel | ~4.400 € | 44 / 61 | 62 (71) |
| T5 | Cabeza de cartel | ~4.700 € | 47 / 64 | 63 (71) |
| T5 club completo (RR. PP. 4, ojeador 4) | Cabeza de cartel | **6.660 €** | 50 / 67 | **73 (84)** |

- Patrocinios, mercado y prospectos **suben solos** al ganar fama y ascender; RR. PP. y el ojeador lo multiplican.
- Joyas (monstruos): 0–0,7 por temporada en 5 temporadas; siguen siendo raras hasta Master con ojeador alto.

## Fallo encontrado y arreglado
El mercado de fichajes se **congelaba desde la 2.ª temporada**: las subastas que acababan después del día 28 no vencían nunca al volver al día 1 (igual pruebas de la academia, entrevistas y el análisis, que daba su bonus para siempre). Ahora `CM.shiftDeadlines` reajusta los plazos al cambiar de temporada y `CM.sanitizeSave` arregla las partidas guardadas atascadas.

## Límites de la simulación
- Las estrategias contratan el entrenador más barato una vez y no lo mejoran (por eso «entrenador nv 1»); un jugador real lo subiría al ganar prestigio.
- No ficha en el mercado ni vende jugadores salvo ventas forzosas.
