# Documento de diseño — Clan Manager

## Visión
Un manager de Counter-Strike en el que no apuntas tú: construyes el equipo, el plan y la carrera de tus jugadores, y lo ves funcionar (o fallar) en un visor 2D ronda a ronda. Toma lo mejor del CS-Manager clásico (gestión de clan multijugador, estilo Hattrick) y de CPL Manager (motor táctico por waypoints, evolución de jugadores a lo largo de su carrera), con una interfaz pensada para el móvil.

## Bucle principal
Día a día (28 días = 1 temporada = 1 año de edad):
1. Entrenamiento diario: cada jugador entrena una skill de foco, hace stream o descansa.
2. Partido de liga los días pares (14 jornadas): en directo o resultado rápido.
3. Un scrim al día opcional (experiencia + misiones).
4. Cada 7 días se cobran salarios y patrocinios, se renuevan las misiones, los prospectos y la lista de transferibles.
5. Fin de temporada: premios, ascensos (2) y descensos (2), cumpleaños, retiradas.

## Jugadores
- **8 skills (0–100, hasta 110 con bonus):** Puntería, Control, Rapidez, Determinación, Percepción, Movimiento, Lectura y Equipo. Cada una tiene un efecto concreto en el motor (ver `engine.js` → `fire`, `combat`).
- **Límites** individuales por skill (el techo natural). En la academia se descubren con entrevistas.
- **Entrenamiento**: progreso/día = (entrenador + edad + nivel de la skill + hardware) × 12, más el análisis (analista + pantalla). 100 puntos = +1. Prodigio ×1,25.
- **Edad**: crecen hasta los 27; desde los 28 decaen 20×(edad−27) puntos/día hasta los 33 y 20×1,4^(edad−28) desde los 34. Se retiran a los 40 (38 si son efímeros, 42 si son longevos).
- **Experiencia y nivel** por partido según la edad, con un punto de talento por nivel. Hay 13 talentos en 4 ramas: Armas, Agresión, Temple y Sinergia.
- **Liderazgo**: lo gana el jugador en la posición 1 y da un pequeño bonus al equipo.
- **Corazones** (afinidad con el club por partidos jugados): de +0,5% a +8% en todas las skills. Se pierden al cambiar de club.
- **Rasgos**: Leal, Longevo, Líder nato, Aprende rápido, Barato, Showman, Prodigio, Motivador, Aprende lento, Codicioso, Tóxico, Efímero, Antisocial, Se arruga, Fragger, Tryhard.
- **Arma y mapa favoritos.**
- **Salario** = 0,8×total + 3,5×nivel + 10×liderazgo + 20×fama, ajustado por rasgos y por la fama del club.

## Motor de partido
- Rejilla 64×64 (1 celda ≈ 70 unidades de CS) con Dijkstra cacheado por destino y línea de visión simétrica que bloquean los humos.
- Campo de visión de 90º. Para disparar hay que girar, fijar el objetivo y reaccionar (150 ms; 100 ms si es por la espalda) y después se dispara según la cadencia.
- Armas con stats de CS:GO (daño por zona, alcance, cadencia, penetración del blindaje, precio y recompensa).
- Economía de CS:GO: 800 $ al empezar, 3250/3500 $ por victoria, bonus por derrota de 1400 + 500 por racha (tope 3400), 800 $ por plantar aunque se pierda, MR15 y prórroga MR3 con 10 000 $.
- Bomba: 3,2 s para plantar, 40 s de temporizador y 10 s para desactivar (5 s con kit). La bomba cae al morir quien la lleva y otro T la recoge.
- Humo, flash y HE. Los CT rotan cuando ven a 2 o más T en un sitio. El "Default" T reúne información y elige sitio.
- Tácticas por waypoints (Ir, Esperar, Sincro, Posición, Mirar, granadas) y filtradas por tipo de compra (pistolas, eco, forzada o completa).

## Club
Staff (entrenador, analista, relaciones públicas y ojeador), instalaciones (hardware, sillas, pantalla de análisis, academia y sala de entrevistas), patrocinadores con 3 misiones semanales, 7 niveles de valoración de medios, streaming y eventos aleatorios.

## Pendiente de diseño
Modo online persistente, copas y torneos, apuestas (descartadas si va a Roblox o al público menor de edad), equipamiento (gear) y perks de liderazgo.
