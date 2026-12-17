# Funciones de FPSManager y comprobación

Comprobación automática del 17/12/2026: **91 de 91 correctas**. Se ejecuta con `python3 tools/feature_check.py` (Chrome sin pantalla, móvil de 390×844).


## Partida y guardado

| Función | Estado | Detalle |
|---|---|---|
| Crear clan con nombre, tag y color | ✅ | {"n": "Check Clan", "t": "CHK", "c": "#2ecc71", "p": 6} |
| Guardado automático (recargar conserva la partida) | ✅ |  |
| Exportar partida (texto copiable) | ✅ | 101 KB |
| Importar partida | ✅ |  |
| Borrar partida pide confirmación (diálogo propio) | ✅ |  |

## Calendario y liga

| Función | Estado | Detalle |
|---|---|---|
| Avanzar día | ✅ |  |
| No deja avanzar con un partido pendiente | ✅ | el botón se sustituye por Jugar y el motor lo bloquea |
| Liga de 8 equipos, 14 jornadas en días pares | ✅ |  |

## Partidos

| Función | Estado | Detalle |
|---|---|---|
| Partido en directo (visor 2D) | ✅ |  |
| Velocidad 1x-8x y pausa | ✅ | velocidad 4x |
| Saltar ronda | ✅ |  |
| Controles del mapa plegables | ✅ |  |
| Zoom con botones, pellizco y volver a ver todo | ✅ | botones 1.96x · pellizco 3.20x |
| Mostrar/ocultar nombres en el mapa | ✅ |  |
| Sonido on/off (se recuerda) | ✅ |  |
| Tiempo muerto (forzar plan y economía) | ✅ | quedan 3 |
| Pantalla girada: mapa a la izquierda y panel a la derecha | ✅ |  |
| Resultado final: estadísticas de los 2 equipos, detalle por jugador, comparativa y rondas | ✅ | {"rows": 10, "mvp": true, "det": 17, "cmp": 22, "rounds": 17} |
| Volver a ver las estadísticas del último partido | ✅ |  |
| El resultado cuenta en la clasificación | ✅ |  |
| Scrim diario (uno por día) | ✅ |  |
| Resultado rápido | ✅ |  |
| Ventana de progreso tras avanzar día / tras el partido | ✅ | [data-act=advance], [data-act=res-ok], [data-act=res-ok], [data-act=advance] |

## Motor de partido (CS:GO)

| Función | Estado | Detalle |
|---|---|---|
| Economía y compras: pistolas, eco, forzada y completa | ✅ | pistol, eco, full, force |
| Bomba: plantar, detonar, desactivar | ✅ | plantas 78 · desactivadas 19 · detonadas 3 |
| Bomba caída y recogida por otro T | ✅ | caídas 132 · recogidas 84 |
| Granadas: humo, flash, HE y molotov | ✅ | humos 86 · flashes 230 · HE 124 · molotov 142 |
| Personalidad: trade, retroceder, asomarse, herido, salvar | ✅ | trade, rotate, fallback, nade, go, retreat, save, peek |
| Ronda de 1:55 y bomba de 40 s | ✅ |  |
| Azar: un equipo peor puede ganar | ✅ | el equipo de 52 ganó 0/3 contra uno de 60 en esta muestra (~6-19% esperado) |

## Tácticas

| Función | Estado | Detalle |
|---|---|---|
| Tácticas predefinidas T (7) y CT (4) | ✅ |  |
| Ajustar el peso de cada táctica y ver su % de uso | ✅ |  |
| Activar/desactivar tácticas | ✅ |  |
| Política económica | ✅ |  |
| Probar una táctica (20 rondas) | ✅ | Mi táctica T: 5/20 rondas ganadas · plantó 10 veces |
| Editor: crear táctica con Ir/Sigilo, Esperar, Sincro, Posición, Mirar y las 4 granadas | ✅ | "m~ w s+smoke h+L" |
| Solo mis tácticas | ✅ |  |
| Los jugadores ejecutan la táctica creada | ✅ | usada en 6/6 rondas · puntos alcanzados por los supervivientes 0/0 |
| Borrar táctica propia | ✅ |  |

## Jugadores

| Función | Estado | Detalle |
|---|---|---|
| 8 skills + Liderazgo con límite y progreso | ✅ |  |
| Tocar una skill sin su sala construida no cambia el foco | ✅ |  |
| Elegir foco de entrenamiento (pasa a la sala de reflejos) | ✅ |  |
| Ficha: estrellas, energía y forma visibles | ✅ |  |
| Entrenar / Stream / Descansar | ✅ |  |
| Estilo de juego visible en la ficha | ✅ | Individualista |
| Rasgos, arma y mapa favoritos | ✅ |  |
| El entrenamiento diario sube las skills | ✅ | puntería 31→34 · 66 puntos/día (100 = +1) |
| Cumpleaños y edad | ✅ | 19→20 |
| Declive por edad (veteranos) | ✅ | jugador de 33 años: total 493→490 en 10 días |
| Experiencia, niveles y talentos | ✅ | talento pistols → nivel 1 |
| Liderazgo del jugador en posición 1 | ✅ | {"lead": 40, "lvl": 45, "pp": 112.5, "heart": "Corazón mediano"} |
| Corazones por partidos jugados | ✅ | 112.5 puntos · Corazón mediano |
| Alineación: meter (eligiendo por quién), quitar y elegir líder | ✅ |  |
| Sesión de análisis (requiere analista) | ✅ | Necesitas contratar un analista. |

## Fichajes y academia

| Función | Estado | Detalle |
|---|---|---|
| Pujar en subasta (la IA puede contrapujar) | ✅ | respuesta: puja aceptada · pujador actual user |
| Ganar una subasta incorpora al jugador | ✅ |  |
| Vender jugador en subasta | ✅ | ingresos del día 5200 € |
| Entrevistar prospecto | ✅ |  |
| Fichar prospecto para la academia | ✅ |  |
| Asignar puntos de límite (cumpleaños de canterano) | ✅ | 58→59 |
| Subir canterano al primer equipo | ✅ |  |
| Despedir jugador | ✅ |  |

## Club

| Función | Estado | Detalle |
|---|---|---|
| Contratar a un candidato del staff | ✅ |  |
| Despedir al staff | ✅ |  |
| Mejorar instalaciones | ✅ |  |
| Firmar patrocinador con 3 misiones | ✅ | {"n": 1, "m": 3, "pr": 1, "offers": 1, "ls": 0, "why": null} |
| Cierre semanal: salarios, staff, mantenimiento y patrocinio | ✅ | {"ingresos": {"Premios de liga": 2600, "Eventos": 500, "Traspasos": 5200, "Patrocinio": 600}, "gastos": {"Fichajes": 3900, "Indemnizaciones": 412, "Fichajes de staff": 800, "Despidos": 800, "Instalaciones": 15000, "Salarios": 2292, "Staff": 650, "Mantenimiento": 400, "Salas de entrenamiento": 390}} |
| Valoración de medios | ✅ | 21 puntos · Emergente |
| Noticias y eventos en la bandeja | ✅ |  |

## Wiki y ayuda

| Función | Estado | Detalle |
|---|---|---|
| Botón «?» de la cabecera abre la wiki a pantalla completa con buscador e índice | ✅ | 28 temas en el índice |
| La wiki tiene todos los temas obligatorios | ✅ |  |
| Buscar «PATROCINIO» (mayúsculas) encuentra el tema de patrocinadores | ✅ | prestigio, patrocinadores, economia, juego |
| Buscar sin tilde («energia») encuentra «Energía, forma y sobrecarga» | ✅ | energia, consejos, actividades |
| Búsqueda sin resultados muestra un aviso | ✅ |  |
| Abrir un tema desde la búsqueda muestra su contenido | ✅ | Talentos y rasgos · 3649 caracteres |
| «Índice» vuelve a la búsqueda conservando el texto | ✅ |  |
| Todos los temas se muestran completos, sin «undefined/NaN» ni scroll horizontal | ✅ |  |
| La tabla de armas sale de CM.WEAPONS (precio del AK-47) | ✅ |  |
| Cerrar la wiki cierra la ventana | ✅ |  |
| La ficha del jugador tiene «?» junto a las skills y a energía/forma | ✅ |  |
| El «?» de las skills abre ese tema | ✅ |  |
| Al cerrar la wiki vuelve la ficha del jugador | ✅ |  |
| Tarjetas del Club con «?» contextual (patrocinadores, personal, liga interna…) | ✅ | salas,economia,economia,patrocinadores,staff,liga-interna,amigos |

## Tutorial y finanzas

| Función | Estado | Detalle |
|---|---|---|
| Tutorial: tarjeta guiada que cambia de pestaña, avanza y se puede saltar (se guarda) | ✅ | Bienvenido a tu clan → squad |
| Subastas: el dinero de las pujas que vas ganando queda reservado | ✅ | No tienes dinero libre suficiente: la puja es de 9.700 € y tienes 100 € libres (el resto e |
| Números rojos: no deja construir ni fichar | ✅ | Estás en números rojos: no puedes mejorar instalaciones. |

## Temporada

| Función | Estado | Detalle |
|---|---|---|
| Fin de temporada: premios, ascenso/descenso y nueva liga | ✅ | Has terminado 8º en Hierro. Premio: 1.350 €. Sigues en Hierro. |

## Interfaz móvil

| Función | Estado | Detalle |
|---|---|---|
| Sin scroll horizontal en 360, 390 y 430 px | ✅ |  |
| Botones principales de al menos 44 px de alto | ✅ | 0 por debajo |
| Aviso (una vez) si el navegador no deja guardar | ✅ | No se pudo guardar la partida en este navegador: expórtala desde Club para no perderla. |
| Sin errores de JavaScript en toda la sesión | ✅ |  |
