# Hoja de ruta

## v0.1 — Prototipo jugable (hecho)
- [x] Motor 2D con Dust II, armas y economía de CS:GO, granadas y bomba
- [x] Equilibrio medido (T ~49%, plant ~76%)
- [x] Gestión: 8 skills con límites, entrenamiento diario, envejecimiento, talentos, liderazgo, corazones, rasgos
- [x] Liga de 7 divisiones con ascensos y descensos
- [x] Subastas, academia con prospectos y entrevistas, patrocinadores con misiones, staff e instalaciones
- [x] Visor en directo con zoom táctil y diseño vertical/horizontal, tiempos muertos
- [x] Editor de tácticas por waypoints, con prueba de 20 rondas

## v0.2 — Pulir Dust II (en curso)
- [x] Personalidad de juego según skills (agresivo, paciente, compañero, atento, cerebral, frágil)
- [x] Oído, sigilo, molotov/incendiaria, salvar el arma, mira colocada, retroceder en inferioridad
- [x] Velocidades y precios reales de CS:GO
- [x] Efectos (fogonazos, impactos, fuego, armas caídas, bocadillos) y sonidos
- [x] Movimiento suavizado, sin zigzag
- [x] Alturas de Dust II (10 niveles por celda): tapan la visión y se ven en el mapa
- [ ] Afinar el trazado de Dust II (escala, coberturas, pit, B window)
- [x] Perfiles por rol que ajustan la IA: entry abre la ruta principal, soporte coge humos/flashes, AWPer detrás, lurker por la secundaria y tarde, ancla en B sin rotar, Cerebro adelanta la decisión del Default
- [x] Post-plant y retakes en cada táctica: tras plantar (posiciones del mapa / cerca de la bomba / mis puntos) y retake (cada uno / reagrupar y entrar juntos / salvar en inferioridad)
- [x] Ajustes de eco avanzados: política «Personalizada» con umbrales (cuántos deben poder comprar, dinero para forzar, forzar en rondas decisivas)
- [x] Repetición de rondas de los últimos 5 partidos (semilla + estado por ronda: la ronda se vuelve a simular idéntica)
- [x] Estadísticas de tácticas (rondas, % ganadas y plantes por plan y mapa, en la pestaña Tácticas)

## v0.3 — Más mapas
- [x] Borgo (pueblo de calles estrechas) y Depósito (zona industrial), de diseño propio; el mapa principal pasa a llamarse Medina y sin nombres de zonas (2026-12-21)
- [x] Rotación de mapas: liga por jornada, torneo por ronda, PCW por día; tácticas por mapa; retos y amistosos en los tres
- [ ] Más mapas propios
- [ ] Veto de mapas al mejor de 3

## v0.4 — Competición
- [ ] Copa por temporada, ladder y torneos de academia 2v2
- [ ] Gear (equipamiento con desgaste)
- [ ] Perks de liderazgo

## v1.0 — Online (plan en `docs/ONLINE.md`)
- [x] Retos entre amigos por enlace, sin servidor (`share.js`): el retado juega y devuelve el resultado; los dos ven el mismo partido
- [x] Supabase: cuentas anónimas con nick, subir el club, marcador calculado en el servidor (GitHub Actions con `engine.js`)
- [x] Ligas privadas con código y liga rápida pública, jornada diaria a las 22:00 (Madrid), ranking ELO
- [x] Código de recuperación de la cuenta y moderación de nombres (filtro + denuncias)
- [ ] Retos 1 contra 1 online y notificaciones push
- [ ] Emparejamiento con desconocidos (ELO), ranking global y moderación
- [ ] Servidor dueño del club (mundo persistente, subastas entre humanos)
- [ ] PWA → Android/iOS (Capacitor) → Steam → YouTube Playables
- [ ] Port a Roblox (Luau)
