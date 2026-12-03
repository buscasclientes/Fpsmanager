# Seguridad de FPSManager

## Ya aplicado en el código
- **Sin servidor, cuentas ni pagos:** no hay base de datos que atacar; cada partida vive en el dispositivo del jugador.
- **Enlaces de reto (`#reto=`, `#res=`):** todo lo que llega se limpia en `CM.share.clean` antes de usarse (lista blanca de caracteres en textos, números acotados, solo rasgos/talentos/armas/mapas existentes, tácticas con claves simples y puntos dentro del mapa, tamaño máximo) y se pinta con `CM.esc`. No toca la partida (exhibición). Pruebas con enlaces manipulados en `tools/test_share.js`.
- **Política de seguridad de contenido (CSP):** la página solo ejecuta su propio código y solo carga fuentes de Google. Bloquea scripts de otros sitios, `<object>`, cambios de `<base>` y envío de formularios.
- **Partidas importadas validadas:** se limpian claves peligrosas (`__proto__`, `constructor`), se limitan tamaños y se validan colores, nombres, skills, armas, rasgos y talentos. Todo texto se muestra escapado. Se ha probado con una partida manipulada con código en el color, el nombre y el nick: no se ejecutó nada.
- **Publicación automática segura:** las acciones de GitHub están fijadas por SHA exacto (no por etiqueta), usan permisos mínimos y no hay secretos ni dependencias externas. Dependabot avisa de versiones nuevas.
- **Modo sin conexión (service worker):** solo guarda archivos del propio sitio y las fuentes.
- **`.gitignore`** excluye `.env`, claves y credenciales.

## Ajustes que debe activar el dueño del repositorio en GitHub (una vez)
1. **Cuenta:** activar la verificación en dos pasos (Settings → Password and authentication).
2. **Rama `main` protegida** (Settings → Rules → Rulesets → New branch ruleset, objetivo `main`): bloquear el borrado y el *force push*, y exigir pull request para cambios de otras personas.
3. **Actions** (Settings → Actions → General):
   - "Allow buscasclientes, and select non-buscasclientes, actions": solo acciones creadas por GitHub.
   - "Workflow permissions": Read repository contents.
   - Exigir aprobación para workflows de forks.
4. **Seguridad** (Settings → Code security): activar Dependabot alerts, Secret scanning + Push protection y Private vulnerability reporting.
5. **Colaboradores:** no añadir a nadie que no sea necesario. Para que Claude pueda subir cambios, instalar la app de GitHub de Claude solo en este repositorio.
