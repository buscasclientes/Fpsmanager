# FPSManager

Manager táctico de shooter 5 contra 5 en 2D, inspirado en los managers clásicos del género.
Se gestiona un clan: fichajes por subasta, academia, entrenamiento diario y tácticas por waypoints. Los partidos se ven en directo en un visor cenital.

**Juega gratis:** https://buscasclientes.github.io/Fpsmanager/ (móvil y PC; se puede instalar como app).

**Idiomas:** español e inglés (se elige al crear el club o en Club → Partida). *Also available in English: a 2D tactical 5v5 shooter manager — sign players at auction, train them, draw your plays and watch matches live. Free in the browser.*

**Estado:** jugable (v0.3 en curso), con tres mapas de 5 contra 5: Medina, Borgo y Depósito.

## Probarlo
- Abre `dist/index.html` en cualquier navegador (móvil o PC). Es un único archivo, sin servidor.
- La partida se guarda en el dispositivo (localStorage) y se puede exportar/importar desde *Club*.

## Estructura
```
src/
  index.html        shell
  css/style.css     estilos (móvil primero; visor/editor en horizontal)
  js/util.js        utilidades
  js/data.js        skills, armas (stats CS:GO), rasgos, talentos, divisiones, staff, eventos
  js/maps.js        mapas en rejilla 64x64 (Medina, Borgo, Depósito) y los de la liga interna
  js/engine.js      motor de partido (pathfinding, visión, combate, granadas, bomba, economía)
  js/game.js        gestión (jugadores, entrenamiento, edad, liga, subastas, academia, patrocinios)
  js/sfx.js         sonidos sintetizados (Web Audio)
  js/viewer.js      render del mapa + visor en directo con zoom táctil
  js/editor.js      editor de tácticas por waypoints
  js/ui.js          pantallas
tools/
  build.js          empaqueta todo en dist/index.html
  test_engine.js    pruebas del motor (conectividad del mapa, equilibrio)
  stats.js          estadísticas de equilibrio (T/CT, plants, HS%, planes)
  duels.js          dónde se producen y quién gana los primeros duelos
  test_sync.js      comprueba que una táctica propia se ejecuta punto por punto
  playtest.py       partida completa como jugador (editor, partido, gestión, temporada)
  sens.js           sensibilidad a la diferencia de nivel
  test_season.js    simula temporadas completas
  ui_test.py        prueba de UI en Chrome headless (viewport móvil)
docs/               diseño, plataformas y hoja de ruta
```

## Comandos
```
npm run build      # genera dist/index.html
npm test           # motor + temporada
npm run balance    # estadísticas de equilibrio
```

## Equilibrio actual (Medina, equipos iguales; Borgo y Depósito, parecido: `node tools/stats.js 40 borgo`)
T gana ~47% de rondas · plant en ~68% · T gana ~65% tras plantar · ~6,9 bajas/ronda · ~34% HS.
+5 de nivel medio ⇒ ~62% de rondas (~80% de partidos); +10 ⇒ 70–80% de rondas.
