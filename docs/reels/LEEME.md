# Reels FPSManager — beta abierta el 13-01-2027

Hechos el 30-12-2026 en la sesión de Claude de FPSManager, a petición de Dario, con el juego real (mapa Borgo, de trazado propio; sin el mapa calcado).
1080x1920, 18-22 s, sin música ni voz (llevan una pista muda). Final animado de la marca: pregunta, FPSManager, «Beta abierta: 13 de enero», botones Síguenos y Comenta que se pulsan.

| Vídeo | Gancho | Pregunta final |
|---|---|---|
| fpsm-beta-partido.mp4 | «Tú no disparas. Tú das las órdenes.» + partido en directo | ¿Te apuntas a la beta? |
| fpsm-beta-tactica.mp4 | «Dibuja tu jugada punto a punto» + editor y prueba | ¿Qué jugada harías tú? |
| fpsm-beta-club.mp4 | «Lleva tu club de Hierro a Máster» + ficha, subastas, instalaciones, ligas online | ¿Hasta qué división llegarías? |

- **Voz:** pedido en `REDES/VOCES/pedidos/2026-12-30-fpsmanager-beta.txt` (marca `buscasclientes`, voz 10, la de la cuenta donde se publican). Grabar con `C:\Users\dario\voces-ia` o en el PC de los vídeos («haz los pedidos de voz del CEO»).
- **Enlace del juego:** https://buscasclientes.github.io/Fpsmanager/ (con F mayúscula) — ponerlo en el perfil y en la descripción.
- **Programación prevista:** YouTube @BuscasClientes y TikTok @buscasclientes, del 2 al 12-01-2027, horas variadas (norma del 27-12). El conector Upload-Post no tiene cuentas conectadas y su plan gratis no publica en TikTok.

## Cómo se rehacen
`tools/reels/capture.py <carpeta> match|editor|club` graba el juego (`dist/index.html`) a 900x1600 con el screencast de Chromium (la grabación de vídeo de Playwright deja la imagen a la mitad en una esquina), y `tools/reels/build_reels.py <carpeta> docs/reels` monta los tres reels con ffmpeg y Pillow (textos, final animado y pista de audio muda). Copia en el repo CEO: `VIDEOJUEGOS/REELS/FPSMANAGER`.

## Versión en inglés (para fuera de España)
Los mismos tres reels grabados con el juego en inglés y textos en inglés: `fpsm-beta-partido-en.mp4` («You don't shoot. You give the orders.» → «Joining the beta?»), `fpsm-beta-tactica-en.mp4` («Draw your play waypoint by waypoint» → «What play would you call?») y `fpsm-beta-club-en.mp4` («Take your club from Iron to Master» → «How far would you climb?»). Final: «Open beta: January 13», «Free in your browser · mobile & PC», botones Follow / Comment, «Link in bio».
Rehacer: `capture.py <carpeta> match|editor|club en` y `REEL_LANG=en build_reels.py <carpeta> docs/reels`.
Texto sugerido para publicar: «FPSManager — a 5v5 tactical manager. You don't shoot: you sign players, train them and draw the plays. Open beta January 13, free in your browser. 🎮 Link in bio. #gaming #indiegame #esports #manager #tactics».
