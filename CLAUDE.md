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
- `test_tactics` (34 pruebas) con semilla fija (`SEED=n` para probar otra); el lurker ahora espera a que entre el grupo (antes a veces llegaba primero) y la prueba de retake ignora a los CT que ya estaban junto a la bomba.

## En curso / pendiente (v0.2, ver `docs/ROADMAP.md`)
- [ ] Afinar el trazado de Dust II (escala, coberturas, pit, B window).
- [ ] Revisar o cerrar las PR de Dependabot.
- Luego v0.3: Mirage, Inferno, Nuke, Overpass, Ancient, Train y veto al mejor de 3.

## Registro de sesiones
- 2026-12-01 — Revisión completa (todas las pruebas en verde; `feature_check` 87/87) y arreglos de la revisión en `claude/revision-v02`. Estadísticas por táctica y umbrales de eco hechos.
