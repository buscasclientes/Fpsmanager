# Plataformas y publicación

El núcleo es HTML5/JavaScript sin dependencias, y eso permite reutilizar el mismo código en casi todas las plataformas.

| Plataforma | Cómo | Esfuerzo | Notas |
|---|---|---|---|
| Web / PWA | Alojar `dist/` (GitHub Pages, Netlify…) + manifest + service worker | Bajo | Instalable en el móvil desde el navegador. Primer paso recomendado. |
| Android (Google Play) | Capacitor envolviendo `dist/` | Medio | Cuenta de desarrollador de Google Play (pago único). |
| iOS (App Store) | Capacitor + Xcode (requiere un Mac) | Medio | Apple Developer Program (cuota anual) y revisión de Apple. |
| Steam (PC) | Electron o Tauri + steamworks.js (logros, nube) | Medio | Steam Direct (pago por juego). Conviene adaptar la UI a ratón y pantalla ancha. |
| YouTube Playables | Build HTML5 con el SDK de Playables | Medio | Programa con solicitud de acceso; limita el tamaño y obliga a usar su SDK para guardar. |
| Roblox | Reescribir en Luau (Roblox Studio) | Alto | No ejecuta JavaScript. Se portaría la lógica (`engine.js`, `game.js`) a Luau, con UI y guardado propios (DataStores). El plugin `roblox-dev` ayuda con esto. |

## Orden recomendado
1. Web/PWA, para iterar rápido con jugadores reales.
2. Android e iOS con Capacitor.
3. Steam.
4. YouTube Playables.
5. Roblox (proyecto aparte).

## ⚠️ Riesgo legal: mapas y marca
Counter-Strike, "CS", CS:GO y los mapas (Dust II, Mirage, Inferno…) con sus nombres y trazados son propiedad de Valve.
- Para un proyecto gratuito de fans el riesgo es menor, pero las tiendas (App Store, Google Play, Steam) retiran apps por quejas de propiedad intelectual.
- Antes de vender o publicar en tiendas conviene renombrar los mapas y redibujar los trazados como originales "inspirados en" (el motor ya admite cualquier mapa) y evitar "CS" en el nombre del juego.
- Los nombres de armas reales (AK-47, M4…) suelen ser aceptables, pero conviene revisarlo con un abogado antes del lanzamiento comercial.
