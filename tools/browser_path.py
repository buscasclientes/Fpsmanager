# Ruta del Chrome/Chromium para los scripts de Playwright (tools/*.py).
# Orden: variable CHROME, google-chrome del sistema, Chromium de Playwright preinstalado (/opt/pw-browsers).
# Si no hay ninguno, None: Playwright usa su propio navegador (playwright install chromium).
import os, shutil
def chrome_path():
    cands = [os.environ.get('CHROME'), '/usr/bin/google-chrome', shutil.which('google-chrome'),
             '/opt/pw-browsers/chromium', shutil.which('chromium'), shutil.which('chromium-browser')]
    for c in cands:
        if c and os.path.exists(c): return c
    return None
