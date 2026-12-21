# FPSManager online — plan

## En marcha (2026-12-21): ligas online (nivel 2)
- **Supabase** `spxzjxzxauwqqxlkixip` (Europa). Esquema y funciones: `supabase/migrations/20261221000000_online.sql`.
- **Cuentas anónimas** con nick (sin correo ni contraseña; la sesión vive en el dispositivo, `localStorage` `fpsmanager_online_v1`).
- **Club subido** (`online_save_club`): tarjeta de `share.js` + tácticas de cada mapa (`tcm`). Se sube solo cada 15 min con el juego abierto. Plausibilidad: 5 jugadores × 8 skills en rango, media inicial ≤ 60 y luego como mucho +3 de media por día real. La tarjeta es privada (permiso por columnas): solo la lee el servidor; los rivales ven la alineación y la táctica en los partidos ya jugados.
- **Ligas**: privadas con código de 6 letras (2-8 equipos, las empieza quien las crea) y **liga rápida** pública (8 equipos; empieza al llenarse o a las 24 h si hay 4+). Doble vuelta, **una jornada al día a las 22:00 de Madrid** desde el día siguiente; mapas rotando Medina/Borgo/Depósito. Máximo 3 ligas a la vez por club.
- **Servidor de partidos**: `tools/online_runner.js` en GitHub Actions (`.github/workflows/online.yml`, cada 10 min; secreto `FPS_SUPABASE_SECRET`). Las Edge Functions gratis cortan a 2 s de CPU y un partido gasta 1-4 s. Guarda marcador, tarjetas usadas (para ver el partido con el mismo resultado) y ELO; cierra la liga al acabar.
- **Escritura** solo por funciones `SECURITY DEFINER`; las tablas son de solo lectura para los clientes. Las funciones del servidor (`online_due`, `online_apply_result`, `online_autostart`) solo las ejecuta la clave secreta.
- **Código de recuperación** (`online_new_code` / `online_recover`, migración `20261221010000_recover_moderation.sql`): 16 caracteres (80 bits, guardado como SHA-256), se muestra al entrar y desde «Código de recuperación». En otro dispositivo, «Recupéralo con tu código» pasa perfil, club, ligas y denuncias a la cuenta nueva; la vieja se queda sin club. 10 intentos por hora. Tras recuperar no se sube el club solo hasta que el jugador lo sube (para importar antes su partida).
- **Moderación**: `_bad_name` (lista de palabras en es/en/fr/de/it/pt; palabras cortas solo enteras para no vetar «Computadora» ni «Lobo Negro»; normaliza acentos, números tipo l33t y letras repetidas). Nick y nombre de liga vetados → error; club vetado → «Clan NNN»; jugadores vetados → «jugadorN». Botón de denuncia junto a cada club: con 3 denuncias de cuentas distintas el club pasa a «Clan NNN» para siempre (`clubs.renamed`). Denuncias en `public.reports` (revisarlas por SQL).
- Pruebas: `node tools/test_online.js` (integración contra el servidor real, 31 comprobaciones). Borrar datos de prueba: ver `CLAUDE.md`.
- Pendiente: notificaciones push, retos 1 contra 1 online.

Estado a 2026-12-03 y pasos para jugar online con amigos y con desconocidos usando **Supabase**.

## Ya hecho: retos entre amigos sin servidor (nivel 1)
- `src/js/share.js` (lógica) y `src/js/shareui.js` (interfaz, Club → «Retos entre amigos»).
- El retador crea un enlace `…/#reto=<código>` con su **tarjeta de equipo**: 5 titulares (skills, rasgos, talentos, forma, energía) y su táctica de Dust II. También van el mapa y una **semilla**.
- El retado lo abre, juega una vez con su alineación y devuelve `…/#res=<código>` con las dos tarjetas.
- El partido depende solo de (tarjeta A, tarjeta B, mapa, semilla). El retador lo vuelve a simular en su móvil y los dos ven el mismo partido; también se puede ver en el visor.
- Código del enlace: JSON → `deflate-raw` (`CompressionStream`) → base64url, prefijo `z`. Sin compresión el prefijo es `j`. Un reto ocupa unos 1,9 KB y un resultado unos 2,5 KB.
- Todo lo que llega se limpia (`CM.share.clean`):
  - textos con lista blanca de caracteres;
  - skills y números acotados;
  - rasgos, talentos, armas y mapas solo de los que existen;
  - tácticas con claves simples y puntos dentro del mapa.
  Si la táctica falla al simular, se juega con las de serie.
- Es una exhibición: no toca dinero, energía, XP ni agenda. El historial va en `localStorage` (`fpsmanager_duels_v1`), fuera de la partida.
- Pruebas: `node tools/test_share.js` (incluido en `npm test`).

**Límites del nivel 1**, que el servidor resuelve:
- Se puede hacer trampa: editar el guardado y retar con jugadores de 99, o borrar el historial y repetir un reto.
- No hay emparejamiento ni ranking global.
- En iPhone la app instalada y Safari no comparten la partida: hay que pegar el enlace en la app.
- La simulación usa `Math.sin`/`atan2`…, que pueden diferir en el último bit entre motores (V8 frente a Safari). Un resultado podría salir distinto en otro dispositivo. La interfaz lo avisa si el marcador no coincide.

## Nivel 2: Supabase (cuentas + ligas privadas con amigos)
Supabase da Postgres, autenticación (Google, Apple, enlace por correo), Row Level Security, Edge Functions (Deno, que ejecuta nuestro JS tal cual) y Realtime. El plan gratuito basta para empezar.

### Tablas (primer borrador)
| Tabla | Campos clave | Notas |
|---|---|---|
| `profiles` | `id` (= auth.uid), `nick`, `created_at` | Nick limpio con la misma regla que `CM.cleanNick`. |
| `clubs` | `id`, `owner`, `name`, `tag`, `color`, `card` (jsonb), `save` (jsonb), `rating`, `updated_at` | `card` = tarjeta de `CM.share.card`. `save` = copia de la partida, solo para sincronizar el móvil. |
| `challenges` | `id`, `from_club`, `to_club` (nulo = enlace abierto), `map`, `seed`, `card_a`, `card_b`, `score_a`, `score_b`, `status` (`open`/`played`/`expired`), `created_at`, `played_at` | Mismo formato que los enlaces de ahora (`k:'r'` / `k:'x'`). |
| `friendships` | `a`, `b`, `status` | Para retar sin enlace, desde una lista. |
| `leagues`, `league_members`, `league_matches` | código de invitación, calendario, marcadores, `seed` | Liga privada entre amigos. |

RLS:
- cada uno lee y escribe solo su club;
- los retos los leen sus dos clubes;
- **nadie escribe marcadores desde el cliente**: los escribe una Edge Function.

### Dónde se juega el partido
1. El cliente pide `play_challenge(id)` a una Edge Function.
2. La función carga las dos tarjetas desde la base de datos, no las que manda el cliente, y ejecuta `engine.js` (el mismo archivo, empaquetado para Deno).
3. Guarda el marcador y la semilla.
4. El cliente reproduce el partido con la semilla para verlo, como ahora.

Si la reproducción de un móvil diverge, manda el marcador del servidor.

### Antitrampas, por pasos
1. Fase 2a: la tarjeta se sube desde el móvil con límites de plausibilidad: skills ≤ límite de su división + margen, nada por encima de 110, y no puede crecer más de X por día real.
2. Fase 2b: el servidor guarda el club «de verdad» y aplica entrenamiento, mercado y economía. Exige mover a funciones del servidor `advanceDay` y lo que toca dinero o skills (gran trabajo).

### Reloj de las ligas online
En solitario el día avanza cuando tú quieres. En una liga online no puede ser así: los días tienen que pasar a horas reales fijas. Por ejemplo, un día de juego por día real y la liga a las 22:00, que ya es la hora de la agenda (`CM.AGENDA.league`). Una tarea programada de Supabase (`pg_cron` + Edge Function) avanza la jornada y juega los partidos.

### Pasos de implementación
1. Proyecto Supabase y claves en el despliegue. La clave `anon` es pública y va en el cliente; la `service_role` solo en las Edge Functions.
2. Login opcional: el juego sigue funcionando sin cuenta. Con cuenta, «Subir mi club» guarda `save` y `card`.
3. Retos online: «Retar a un amigo» crea la fila `challenges` y comparte un enlace corto `#c=<id>`, en vez del código largo de ahora. El retado juega y el servidor guarda el marcador. Los enlaces largos de ahora siguen funcionando sin conexión.
4. Bandeja de retos en Club (Realtime o consulta al abrir) y lista de amigos.
5. Ligas privadas con código de invitación y jornadas programadas.
6. Nivel 3 (desconocidos): emparejamiento por `rating` (ELO), ranking global, moderación (denunciar nombres), límites por usuario.

## Antes de abrirlo a desconocidos
- Política de privacidad y RGPD (correo, nick). Cuidado con menores: sin chat libre y sin pagos al principio.
- Nombres de marca: «Counter-Strike», «Dust II» y las armas (ver `docs/PLATAFORMAS.md`). Conviene cambiarlos por nombres propios antes del nivel 3.
- Notificaciones push (web instalada, también iPhone con la app en pantalla de inicio) para «te han retado» y «empieza tu partido».
- Coste: gratis al principio. El plan Pro de Supabase (unos 25 $/mes) cuando haya usuarios de verdad.
