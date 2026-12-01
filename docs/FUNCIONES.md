# Funciones de FPSManager y comprobación

Comprobación automática del 01/12/2026: **88 de 88 correctas**. Se ejecuta con `python3 tools/feature_check.py` (Chrome sin pantalla, móvil de 390×844).


## Partida y guardado

| Función | Estado | Detalle |
|---|---|---|
| Crear clan con nombre, tag y color | ✅ | {"n": "Check Clan", "t": "CHK", "c": "#2ecc71", "p": 6} |
| Guardado automático (recargar conserva la partida) | ✅ |  |
| Exportar partida (texto copiable) | ✅ | 70 KB |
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
| Resultado final: estadísticas de los 2 equipos, detalle por jugador, comparativa y rondas | ✅ | {"rows": 10, "mvp": true, "det": 9, "cmp": 14, "rounds": 19} |
| Volver a ver las estadísticas del último partido | ✅ |  |
| El resultado cuenta en la clasificación | ✅ |  |
| Scrim diario (uno por día) | ✅ |  |
| Resultado rápido | ✅ |  |
| Ventana de progreso tras avanzar día / tras el partido | ✅ | [data-act=advance], [data-act=res-ok], [data-act=res-ok], [data-act=advance] |

## Motor de partido (CS:GO)

| Función | Estado | Detalle |
|---|---|---|
| Economía y compras: pistolas, eco, forzada y completa | ✅ | pistol, force, eco, full |
| Bomba: plantar, detonar, desactivar | ✅ | plantas 84 · desactivadas 14 · detonadas 1 |
| Bomba caída y recogida por otro T | ✅ | caídas 134 · recogidas 85 |
| Granadas: humo, flash, HE y molotov | ✅ | humos 103 · flashes 78 · HE 109 · molotov 50 |
| Personalidad: trade, retroceder, asomarse, herido, salvar | ✅ | fallback, rotate, trade, retreat, peek, go, save |
| Ronda de 1:55 y bomba de 40 s | ✅ |  |
| Azar: un equipo peor puede ganar | ✅ | el equipo de 52 ganó 1/3 contra uno de 60 en esta muestra (~6-19% esperado) |

## Tácticas

| Función | Estado | Detalle |
|---|---|---|
| Tácticas predefinidas T (7) y CT (4) | ✅ |  |
| Ajustar el peso de cada táctica y ver su % de uso | ✅ |  |
| Activar/desactivar tácticas | ✅ |  |
| Política económica | ✅ |  |
| Probar una táctica (20 rondas) | ✅ | Mi táctica T: 6/20 rondas ganadas · plantó 9 veces |
| Editor: crear táctica con Ir/Sigilo, Esperar, Sincro, Posición, Mirar y las 4 granadas | ✅ | "m~ w s+smoke h+L" |
| Solo mis tácticas | ✅ |  |
| Los jugadores ejecutan la táctica creada | ✅ | usada en 6/6 rondas · puntos alcanzados por los supervivientes 16/16 |
| Borrar táctica propia | ✅ |  |

## Jugadores

| Función | Estado | Detalle |
|---|---|---|
| 8 skills con límite y progreso | ✅ |  |
| Tocar una skill sin su sala construida no cambia el foco | ✅ |  |
| Elegir foco de entrenamiento (pasa a la sala de reflejos) | ✅ |  |
| Ficha: estrellas, energía y forma visibles | ✅ |  |
| Entrenar / Stream / Descansar | ✅ |  |
| Estilo de juego visible en la ficha | ✅ | Individualista |
| Rasgos, arma y mapa favoritos | ✅ |  |
| El entrenamiento diario sube las skills | ✅ | puntería 32→34 · 42 puntos/día (100 = +1) |
| Cumpleaños y edad | ✅ | 28→29 |
| Declive por edad (veteranos) | ✅ | jugador de 33 años: total 443→433 en 10 días |
| Experiencia, niveles y talentos | ✅ | talento pistols → nivel 1 |
| Liderazgo del jugador en posición 1 | ✅ | {"lead": 3, "lvl": 2, "pp": 90, "heart": "Corazón pequeño"} |
| Corazones por partidos jugados | ✅ | 90 puntos · Corazón pequeño |
| Alineación: meter, quitar y elegir líder | ✅ |  |
| Sesión de análisis (requiere analista) | ✅ | Necesitas contratar un analista. |

## Fichajes y academia

| Función | Estado | Detalle |
|---|---|---|
| Pujar en subasta (la IA puede contrapujar) | ✅ | respuesta: ai · pujador actual ai |
| Ganar una subasta incorpora al jugador | ✅ |  |
| Vender jugador en subasta | ✅ | ingresos del día 8500 € |
| Entrevistar prospecto | ✅ |  |
| Fichar prospecto para la academia | ✅ |  |
| Asignar puntos de límite (cumpleaños de canterano) | ✅ | 67→68 |
| Subir canterano al primer equipo | ✅ |  |
| Despedir jugador | ✅ |  |

## Club

| Función | Estado | Detalle |
|---|---|---|
| Contratar a un candidato del staff | ✅ |  |
| Despedir al staff | ✅ |  |
| Mejorar instalaciones | ✅ |  |
| Firmar patrocinador con 3 misiones | ✅ | {"n": 1, "m": 3, "pr": 1, "offers": 1, "ls": 0, "why": null} |
| Cierre semanal: salarios, staff, mantenimiento y patrocinio | ✅ | {"ingresos": {"Premios de liga": 1800, "Traspasos": 8500, "Patrocinio": 1150}, "gastos": {"Fichajes": 10700, "Multas": 500, "Indemnizaciones": 342, "Fichajes de staff": 950, "Despidos": 800, "Instalaciones": 15000, "Salarios": 1975, "Staff": 650, "Mantenimiento": 400, "Salas de entrenamiento": 390}} |
| Valoración de medios | ✅ | 22 puntos · Emergente |
| Noticias y eventos en la bandeja | ✅ |  |

## Wiki y ayuda

| Función | Estado | Detalle |
|---|---|---|
| Botón «?» de la cabecera abre la wiki a pantalla completa con buscador e índice | ✅ | 22 temas en el índice |
| La wiki tiene todos los temas obligatorios | ✅ |  |
| Buscar «PATROCINIO» (mayúsculas) encuentra el tema de patrocinadores | ✅ | patrocinadores, economia, juego, staff |
| Buscar sin tilde («energia») encuentra «Energía, forma y sobrecarga» | ✅ | energia, actividades, salas |
| Búsqueda sin resultados muestra un aviso | ✅ |  |
| Abrir un tema desde la búsqueda muestra su contenido | ✅ | Talentos y rasgos · 3615 caracteres |
| «Índice» vuelve a la búsqueda conservando el texto | ✅ |  |
| Todos los temas se muestran completos, sin «undefined/NaN» ni scroll horizontal | ✅ |  |
| La tabla de armas sale de CM.WEAPONS (precio del AK-47) | ✅ |  |
| Cerrar la wiki cierra la ventana | ✅ |  |
| La ficha del jugador tiene «?» junto a las skills y a energía/forma | ✅ |  |
| El «?» de las skills abre ese tema | ✅ |  |
| Al cerrar la wiki vuelve la ficha del jugador | ✅ |  |
| Tarjetas del Club con «?» contextual (patrocinadores, personal, liga interna…) | ✅ | salas,economia,economia,patrocinadores,staff,liga-interna |

## Temporada

| Función | Estado | Detalle |
|---|---|---|
| Fin de temporada: premios, ascenso/descenso y nueva liga | ✅ | Has terminado 1º en Hierro. Premio: 6.000 €. ¡ASCENSO a Bronce! |

## Interfaz móvil

| Función | Estado | Detalle |
|---|---|---|
| Sin scroll horizontal en 360, 390 y 430 px | ✅ |  |
| Botones principales de al menos 44 px de alto | ✅ | 0 por debajo |
| Aviso (una vez) si el navegador no deja guardar | ✅ | No se pudo guardar la partida en este navegador: expórtala desde Club para no perderla. |
| Sin errores de JavaScript en toda la sesión | ✅ |  |
