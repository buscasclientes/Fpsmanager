# FPSManager — contexto para sesiones de Claude

Manager táctico de Counter-Strike en 2D (PWA, JavaScript sin dependencias, ~5.800 líneas en `src/js`).
Este archivo es el punto de entrada para cualquier sesión nueva: léelo antes de tocar nada y **actualízalo al cerrar cada bloque de trabajo**.

## Arquitectura
- `src/js/engine.js` — motor del partido: pathfinding, visión, combate, granadas, bomba, economía.
- `src/js/game.js` — gestión (plantilla, liga, entrenamiento, staff), guardado/carga en `localStorage` con `CM.sanitizeSave`.
- `src/js/ui.js` / `clubui.js` — interfaz; `viewer.js` — visor en directo; `editor.js` — editor de tácticas por waypoints.
- `src/js/maps.js` (Dust II 64x64), `data.js`, `wiki.js` (22 temas y ayudas «?»).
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
- Controles del visor (rueda dentada) abajo a la derecha: en vertical tapaban el site A.
- `test_tactics` (34 pruebas) con semilla fija (`SEED=n` para probar otra); el lurker ahora espera a que entre el grupo (antes a veces llegaba primero) y la prueba de retake ignora a los CT que ya estaban junto a la bomba.

## En curso / pendiente (v0.2, ver `docs/ROADMAP.md`)
- [ ] Afinar el trazado de Dust II (escala, coberturas, pit, B window). Alturas hechas; posible siguiente paso: caídas de un solo sentido explícitas (corto → medio, largo → fosa) y ventaja leve por altura en los duelos, midiendo el equilibrio con `npm run balance`.
- [ ] Reparto (2026-12-01, tareas de la conversación anterior del usuario): la sesión de desarrollo hace forma/energía equilibradas, tutorial inicial, stream al principio, subastas sin dinero y consecuencias del saldo negativo (game.js, club.js, interfaz, wiki). La revisión hace engine.js y maps.js.
- [ ] Publicar en `gh-pages`: la web publicada es anterior (las fotos del usuario muestran los controles del visor tapando el site A y la ficha de jugador antigua).
- [ ] Revisar o cerrar las PR de Dependabot.
- Luego v0.3: Mirage, Inferno, Nuke, Overpass, Ancient, Train y veto al mejor de 3.

## Registro de sesiones
- 2026-12-01 — Revisión completa (todas las pruebas en verde; `feature_check` 87/87) y arreglos de la revisión en `claude/revision-v02`. Estadísticas por táctica y umbrales de eco hechos.
- 2026-12-01 (tarde) — Alturas de Dust II desde el radar de alturas del usuario; visión por desniveles; controles del visor abajo. La sesión de desarrollo hizo la repetición de rondas y arregló `test_tactics`.
