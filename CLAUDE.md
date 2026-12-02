# FPSManager — contexto para sesiones de Claude

Manager táctico de Counter-Strike en 2D (PWA, JavaScript sin dependencias, ~5.800 líneas en `src/js`).
Este archivo es el punto de entrada para cualquier sesión nueva: léelo antes de tocar nada y **actualízalo al cerrar cada bloque de trabajo**.

## Arquitectura
- `src/js/engine.js` — motor del partido: pathfinding, visión, combate, granadas, bomba, economía.
- `src/js/game.js` — gestión (plantilla, liga, entrenamiento, staff), guardado/carga en `localStorage` con `CM.sanitizeSave`.
- `src/js/ui.js` / `clubui.js` — interfaz; `viewer.js` — visor en directo; `editor.js` — editor de tácticas por waypoints.
- `src/js/maps.js` (Dust II 64x64), `data.js`, `wiki.js` (27 temas y ayudas «?»).
- Documentación: `docs/GDD.md`, `docs/ROADMAP.md` (hoja de ruta con casillas), `docs/FUNCIONES.md`, `docs/PLATAFORMAS.md`, `docs/SEGURIDAD.md`.

## Construir y probar
- `npm run build` → `dist/index.html`. **Reconstruir y commitear `dist/` en cada commit que toque `src/`** (estuvo desfasado desde `f7f45e4`).
- La web pública sale de la rama `gh-pages`; el flujo de Pages es manual.
- `npm test` (motor + temporada), `npm run balance` (`stats.js 15` + `sens.js 16`).
- Otras pruebas en `tools/`: `test_club`, `test_sponsors`, `test_sessions`, `test_sync`, `test_coach`, `test_traits`, `test_balance_skills`, `test_tactics`, `anomalies.js` (T atascados por plan y punto), `duels.js`, `upsets.js`.
- Pruebas de interfaz con Playwright (Python): `tools/feature_check.py` (87+ comprobaciones), `ui_test.py`, `playtest.py`, `screens.py`, `play_matches.py`. Necesitan `pip install playwright`. El navegador se localiza con `tools/browser_path.py` (variable `CHROME`, `google-chrome`, `/opt/pw-browsers/chromium` o `chromium`).
- En los scripts de interfaz, tras avanzar o jugar aparece una ventana de progreso: cierra los modales (`#modal [data-act=close]` mientras exista `#modal.on`) antes del siguiente clic.

## Cómo trabajamos (varias sesiones a la vez)
- Hay **otra sesión de Claude que commitea en `main`** con frecuencia. No reescribas `main` ni hagas force-push.
- Las sesiones de revisión y desarrollo trabajan en la rama `claude/revision-v02`. Haz `git fetch origin main && git merge origin/main` a menudo y resuelve los conflictos de `dist/` reconstruyendo.
- Nunca uses `git stash` ni `git add -A` si comparte árbol con otros agentes: añade solo tus archivos.
- No abras PR sin que el usuario lo pida. Hay 4 PR de Dependabot (acciones de Pages y checkout) pendientes de revisar.
- Textos de usuario en `innerHTML`: siempre con `E()`/`CM.esc` o `textContent`.

## Estado (2026-12-01)
`main` = `97298c6`. La rama `claude/revision-v02` añade, encima de `main`:
- `dist/` reconstruido.
- `ui_test.py` arreglado (cierra modales, despliega el zoom, navegador localizado).
- Aviso (una sola vez) si el navegador no deja guardar: «expórtala desde Club». `CM.toast(t, ms, urgent)`.
- `anomalies.js`: la espera del plan «Default (info)» ya no cuenta como atasco (0 atascos reales en 407 rondas).
- `test_engine`: el reparto T/CT se mide solo en partidos igualados (60v60).
- Estadísticas por táctica (rondas, % ganadas y plantes por plan), visibles en Tácticas; `tools/test_tactics.js`.
- Umbrales de eco: política «Personalizada» (cuántos deben poder comprar, dinero para forzar, forzar en rondas decisivas).
- IA por roles (entry, soporte, AWPer, lurker, ancla, Cerebro) en las tácticas predefinidas (`bcc666b`).
- Post-plant y retakes elegibles por táctica (cerca de la bomba, reagrupar y entrar juntos, salvar); llamadas «Roto» y «¡Entramos!» en el visor.
- Repetición de rondas (últimos 5 partidos): cada ronda guarda semilla + estado (`Match.rep`) y `CM.replayMatch(rep, n)` la vuelve a simular idéntica. Toda la aleatoriedad del motor debe pasar por `CM.rnd` y consumirse igual con o sin grabación de fotogramas.
- **Alturas de Dust II**: capa `alt` en `maps.js` (64 filas, 0 = bajo … 9 = alto, `#` = muro; `eye: 2.5` = ojos en niveles). Sacada del radar de alturas que pasó el usuario (verde = alto, azul = bajo), alineado con la rejilla al 96 %. Base T 9; sites A y B, corto y túnel superior 7; largo, medio superior y previa de oscuro 3; medio CT, oscuro bajo y fosa 0–1; puente del corto fijado a 7. `CM.compileMap` la guarda en `m.hz`; `los()` corta la visión si una celda intermedia queda por encima de la línea entre los ojos de los dos (desde debajo de un borde alto no se ve lo de arriba). **No cambia por dónde se anda** (el radar exagera algunos desniveles, p. ej. B frente a la salida del túnel, y cortaría rutas). Visor: lo alto más claro y bordes con sombra donde el suelo baja ≥ 2 niveles. Equilibrio con alturas: T 46–48 % de rondas (antes 41 %). Capturas en `docs/capturas/`.
- **Recoger del suelo** (`engine.js`, `ground`/`dropGear`/`gearLogic`): al morir cae el arma en la mano y una granada (molotov > HE > humo > flash). Quien no está peleando ni plantando/desactivando recoge lo que tenga a los pies si le sirve, o se desvía (≤ 7,5 celdas; ≤ 3,5 para granadas) si compensa. Valor del arma = precio, +400 rifles, AWP solo para AWPers/favorita (los rifleros no cambian su AK por un AWP), +700 su arma favorita. Al cambiar, deja la suya en el suelo. Evento `grab` (visor: «Recojo», el arma sale del suelo y cae la vieja). Los supervivientes conservan lo recogido para la ronda siguiente. Equilibrio: T 48–54 % (30 partidos). No usa azar: las repeticiones siguen idénticas.
- Planta comparada con el radar de CSNADES (foto del usuario): coinciden 4.083/4.096 celdas; las 13 restantes son líneas blancas finas del radar (barandillas en el juego).
- **Energía y forma equilibradas** (`club.js`): recuperación diaria proporcional al cansancio (`CM.ENREC = {base 7, k 0.15, rest 22}` + zona de descanso/fisio), sobrecarga si se entrena en Intensa y queda por debajo de `CM.OVERLOAD_EN` = 30 (hasta 30 % diario, 3–5 días de baja, −8 forma) y **jugar con sobrecarga resta 10 %** en `CM.condMult` (antes jugaba igual); aviso en Inicio. `tools/sim_condition.js [temporadas]` simula hábitos: Normal siempre ≈205 puntos de skill, Intensa siempre ≈222 con ~12 sobrecargas, gestionando (Intensa ≥55 de energía, descanso <35) ≈229 sin sobrecargas.
- **Stream**: `CM.streamMoney` = 60 € fijos + 0,6 €/espectador (con fama 0, ≈84 €/día; antes 24 €).
- **Subastas**: `CM.committed`/`CM.freeMoney`: el dinero de las pujas que vas ganando queda reservado (no se puede usar en otras pujas, salas ni personal); el límite de 10 jugadores cuenta las pujas ganadoras; aviso el día antes si al cerrar no te llega; Fichajes muestra reservado y libre.
- **Números rojos** (`redDay` en `game.js`, `S.red`): sin fichar, construir ni contratar; desde el 3.er día −1 de forma diario; aviso a los 14 días; a los 21 venta forzosa del jugador más valioso al 70 % (o de la academia, o despido del personal más caro si solo hay 5) y otra medida cada 7 días.
- **Tutorial** (`src/js/tutorial.js`, `S.tut`: 0 no empezado, 1..7 paso, 99 hecho): tarjeta flotante que no bloquea y recorre las 6 pestañas + la ayuda; «Saltar» o «Siguiente»; «Repetir el tutorial» en Club → Partida. Con `navigator.webdriver` (pruebas automáticas) se salta salvo `CM.tutStart(true)`.
- **Ventana de progreso animada** (`progress.js`, `animate()`): tras el día, el partido o una sesión, los jugadores aparecen de uno en uno (650 ms) y cada skill tiene una barra del avance hacia el siguiente punto que se llena en 1,7 s mientras el número sube (truncado a 2 decimales); al cruzar un entero, destello «+1» y número en amarillo. Tocar la ventana salta la animación; respeta `prefers-reduced-motion`.
- `test_club`: la prueba de intensidades usa semilla fija (ya no falla ~1/30).
- Controles del visor (rueda dentada) abajo a la derecha: en vertical tapaban el site A.
- `tools/sim_season.js [partidas] [temporadas] [estrategia]` (`JSON_OUT=archivo`): temporada completa con 12 formas de llevar el club; resultados en `docs/simulacion_temporada.md` (solo partidos +20 puntos de skill, Normal +106, gestionado +118, todo a la vez gestionando +219; un partido tarda ~1 s: lanzar estrategias en paralelo).
- **Prestigio del club** (`CM.clubPrestige` = (7 − división) + nivel de medios, 0–12): el personal ofrecido se limita a `CM.staffMaxLvl` = 2 + ⌊prestigio/3⌋ (quien ya está se queda); los prospectos de la academia suben +1 de nivel y +0,8 de límite por punto y +10 % de joyas por punto (límite medio 53 en Hierro → 74 en Master con ojeador 1). Aviso en el modal de candidatos y en la ayuda (Personal). Pruebas en `test_club` (41). `tools/sim_economy.js [rep] [temporadas] [estrategia]`: economía a varias temporadas (ingresos/gastos, números rojos, ventas forzosas) y lo que ofrece el juego por temporada (patrocinios, medios, mercado, prospectos).
- **Plazos entre temporadas** (`CM.shiftDeadlines`): subastas, pruebas, entrevistas y análisis se reajustan al cambiar de temporada (antes el mercado se congelaba desde la 2.ª); `sanitizeSave` arregla partidas atascadas. Economía a 5 temporadas en `docs/simulacion_economia.md`: sin patrocinadores el club se arruina; con ellos invertir se recupera desde la T2.
- `test_tactics` (34 pruebas) con semilla fija (`SEED=n` para probar otra); el lurker ahora espera a que entre el grupo (antes a veces llegaba primero) y la prueba de retake ignora a los CT que ya estaban junto a la bomba.

- **Premios más altos** (`DIVS.win`/`prize` en `data.js`, p. ej. Hierro 1.300 por victoria y 9.000 de premio final) para que se pueda fichar.
- **Torneos semanales** (`game.js`, `CM.CUPS`): miércoles 16:00, sábado y domingo 18:00; 8 equipos (cuartos, semis, final y 3.er puesto), los del fin de semana con 3 invitados de la división superior (se crean al empezar y se borran al acabar). Hay que inscribirse como tarde el día anterior (`S.cupReg`, `CM.cupRegister`); premio a los 3 primeros (`CM.cupPrizes` = victoria de liga × f × [1, ½, ¼]); cuentan como oficiales (XP, fama, −10 energía) pero sin tabla ni dinero por victoria. Los equipos de la IA se inscriben solos: `CM.cupEntrants` (sorteo fijo por partida/temporada/día) y se ven en la tarjeta antes de apuntarte.
- **PCW del día** (antes «Scrim del día»): `CM.pcwBoard(S, day)` — cada día ~60 % de los equipos de la IA se anotan solos con una hora (sorteo fijo, no cambia al recargar) y aceptan al momento cualquier PCW, estén anotados o no. Los anotados que no juegan contigo hacen PCW entre ellos al acabar el día (`aiPcws`, `quickMatch`, XP de scrim) y el resultado sale al día siguiente (`S.pcwRes`; `S.scrimOpp` = tu rival de hoy). Pruebas en `test_club` (58).
- **Mercado cada 12 h reales** (`CM.marketTick(S, now)`, llamado en cada `render()`): las subastas sin pujas se cambian por jugadores nuevos (se borran los viejos), aviso en Noticias y cuenta atrás en Fichajes (`CM.marketNext`). `S.mkt` = última renovación; reloj hacia atrás → reinicia la cuenta; esperar días → una sola renovación. Copa del Miércoles bajada a 1,5 victorias (el fichador sin patrocinios ganaba demasiado).
- **Auditoría (2026-12-01)**: los prospectos caducados de la academia no se borraban (+12 jugadores sueltos por temporada en el guardado) → arreglado y `sanitizeSave` limpia jugadores sin equipo/subasta/prueba/entrevista; `S.rooms` ahora se valida (solo claves de `CM.ROOMS` y nivel 1..max); fuera la sala muerta «Sillas». Las 11 salas comprobadas (cada una entrena solo sus skills; plazas y multiplicador por nivel; gimnasio y descanso hacen efecto). Las sesiones en tiempo real tienen puestos propios aparte del entrenamiento diario (decisión de diseño, documentada en la wiki).
- **Wiki ampliada a 27 temas**: nuevos «La semana de un vistazo», «Estrategia y consejos» (datos de las simulaciones), «Torneos semanales», «Medios y prestigio» y «Preguntas frecuentes»; PCW, mercado cada 12 h, alturas y armas en el suelo, tutorial. Si cambian los números de las simulaciones, revisar las tablas de `consejos`, `economia` y `prestigio` (están copiadas a mano).
- Economía con torneos (4 temporadas): `sim_economy.js` tiene estrategias con torneos y fichajes. Sin patrocinios pero con torneos el club ya no se arruina (+15k/temporada de torneos); fichando con los premios se llega a Oro con 7,5 fichajes/temporada.

- **Progresión ajustada (2026-12-01, noche 6)**: los oficiales hacen progresar más que la liga interna (`CM.MATCH_SP` oficial 40 / PCW 14; interna 20+10 puntos y 5 XP); entrenamiento más rápido con skills bajas (factor 2,5 bajo 39, 1,5 hasta 55, 0,75 hasta 74); declive más suave (`CM.declinePts`: 8/día a los 28 … 32 a los 31, +15 por año hasta los 35, luego ×1,35; a los 33 ≈ −2,2 de media por temporada). Una temporada sin tocar nada: +3,4 de media (antes +2,2); liga 74 frente a interna 32. Datos en `docs/simulacion_temporada.md` y tablas de la wiki (`consejos`, `progresion`) actualizadas. Pruebas en `test_club` (72).
- **La IA progresa como un club (noche 7)**: entrena cada día (`CM.AI_TRAIN` 0,6) con instalaciones propias según la división (`CM.aiFacil`; antes usaba TU hardware y entrenador) y gana skill en liga, torneos y PCW (`aiMatchSP`, `CM.AI_MATCH` 0,5; en `applyMatch` también el rival de tus partidos). Titulares de la IA ≈+1,9 por temporada (antes +0,8); un club pasivo acaba ≈4.º la primera temporada. `test_club` 75.
- **Coches de Dust II** (noche 8, con el radar en español del usuario): los 5 coches (B en diagonal, medio, larga, previa de fondo, base T) son `blocks` con kind `'car'` (bloquean igual que una caja) y se dibujan aparte desde `def.cars` (centro, largo, ancho, ángulo, color) con forma de coche; las palmeras ya no tapan coches. El «pilar base T» era el coche; el de previa de fondo baja una fila (radar: filas 46–48). Equilibrio tras el cambio: T 51 % (`stats.js 15`). Imagen: `docs/capturas/dust2_mapa_actual.png`.
- **Renombrar jugadores** (noche 9): `CM.renamePlayer(S, id, nombre)` solo para tu equipo; `CM.cleanNick` deja letras (con acentos), números, espacio y `_ - .` (2–16), sin repetir nombre en tu equipo; `sanitizeSave` también limpia los nombres. Campo + botón en la ficha (`CU.actionsHtml`, acción `rename`). Pruebas en `test_club` (81).

- **Mapas de la liga interna** (noche 10): el motor admite equipos de 1 a 5 (`Match.n`, `roleOrderT(players, eco, n)`, `presetPlans(def, n)`) y el modo `def.mode === 'aim'` (sin bomba ni compras: AK/M4 + deagle + chaleco, planes «Cazar por izquierda/centro/derecha» desde `def.lanes`; bomba codificada 3 en los fotogramas). La liga interna juega partidos reales: 1v1 y 2v2 en **Arena** (`CM.MAPS.aim`) o **Plaza** (`CM.MAPS.plaza`, `CM.IL_AIM_MAPS`, selector en la tarjeta) y 3v3 en **Patio** (`CM.MAPS.patio`, con bomba; pasillos en zigzag para equilibrarlo, T 50 %). Botón «Ver» por partido (`CM._ilReps`, `UIX.cilsee`, `CM.replayFull`). 5v5 idéntico al motor anterior.
- **Plaza rehecha desde la imagen del usuario** (aim_map de patio): simetría central, pasarelas de piedra elevadas (`alt` 2) en L con escalera al patio y plataformas con borde escalonado (`low` + escalones `stairs`), torre y caseta en las otras esquinas, cajas verdes (`blocks` con kind `'green'`), salida CT arriba a la izquierda y T abajo a la derecha (las marcó el usuario). Generador en el scratchpad (`genplaza.js`); comprobar con 1v1/2v2 que salen 45–50 % T (el lado CT gana ~3 puntos de más también con los lados cambiados, así que es del motor, no del mapa).
- **Bocadillos** del visor en diagonal arriba a la derecha (no tapan nombre ni vida); si no caben, arriba a la izquierda.

## En curso / pendiente (v0.2, ver `docs/ROADMAP.md`)
- [ ] Afinar el trazado de Dust II (escala, coberturas, pit, B window). Alturas hechas; posible siguiente paso: caídas de un solo sentido explícitas (corto → medio, largo → fosa) y ventaja leve por altura en los duelos, midiendo el equilibrio con `npm run balance`.
- [x] Publicado en `gh-pages` (2026-12-01, versión 826cfc8552). Para publicar: worktree de `gh-pages` (fetch con refspec explícito `+refs/heads/gh-pages:refs/remotes/origin/gh-pages`), copiar `dist/index.html`, `sw.js` y `version.json`.
- [ ] Revisar o cerrar las PR de Dependabot.
- Luego v0.3: Mirage, Inferno, Nuke, Overpass, Ancient, Train y veto al mejor de 3.

- **Auditoría de 4 temporadas** (`tools/audit_seasons.js`, `docs/auditoria_4_temporadas.md`): estable (0 errores), pero muro en Oro, fichajes casi imposibles, dinero sin uso, torneos fáciles, plantilla congelada.

## Registro de sesiones
- 2026-12-01 — Revisión completa (todas las pruebas en verde; `feature_check` 87/87) y arreglos de la revisión en `claude/revision-v02`. Estadísticas por táctica y umbrales de eco hechos.
- 2026-12-01 (tarde) — Alturas de Dust II desde el radar de alturas del usuario; visión por desniveles; controles del visor abajo. La sesión de desarrollo hizo la repetición de rondas y arregló `test_tactics`.
- 2026-12-01 (noche) — Con la conversación anterior del usuario: recoger armas/granadas del suelo, planta comparada con el radar (4.083/4.096), energía/forma equilibradas, stream, subastas con dinero reservado, números rojos con consecuencias y tutorial. Lo hizo la sesión de revisión (el usuario lo pidió así).
- 2026-12-01 (noche, 2) — Publicado en `gh-pages`; resultados del entrenamiento animados; simulación de temporada con 12 estrategias (`docs/simulacion_temporada.md`).
- 2026-12-01 (noche, 3) — Prestigio del club (personal y prospectos); arreglo del mercado congelado entre temporadas; simulación de economía a 5 temporadas.
- 2026-12-01 (noche, 4) — Premios más altos, torneos semanales con inscripción, la IA se anota y acepta los PCW sola e inscribe sus equipos en los torneos.
- 2026-12-01 (noche, 5) — Mercado cada 12 h, Copa del Miércoles a 1,5; revisión de salas y auditoría (prospectos sueltos, `S.rooms` sin validar, sala muerta); wiki a 27 temas; publicado en `gh-pages`.
- 2026-12-01 (noche, 6) — Progresión: partidos oficiales pesan más, liga interna menos, comienzo más rápido (umbral 39) y declive más suave; imagen del mapa actual en `docs/capturas/dust2_mapa_actual.png`; publicado.
- 2026-12-01 (noche, 7) — La IA entrena cada día y progresa con los partidos como un club normal; publicado.
- 2026-12-01 (noche, 8) — Coches de Dust II dibujados como coches y colocados como en el radar; publicado.
- 2026-12-01 (noche, 9) — Cambiar el nombre de tus jugadores desde su ficha; publicado.
- 2026-12-02 (noche, 10) — Liga interna en mapas reales (Arena, Plaza, Patio) con botón «Ver»; Plaza rehecha como el aim_map de la imagen; bocadillos en diagonal; publicado.
