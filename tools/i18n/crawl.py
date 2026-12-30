"""Recorre el juego (dist/index.html) y apunta todos los textos visibles en español:
nodos de texto, atributos (placeholder, title, aria-label) y textos pintados en canvas.
Uso: python3 tools/i18n/crawl.py salida.json [estado]   (estado: d1 = día 1, d9 = tras 8 días)"""
import sys, json, pathlib, re
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from browser_path import chrome_path
from playwright.sync_api import sync_playwright
OUT = sys.argv[1]; STATE = sys.argv[2] if len(sys.argv) > 2 else 'd1'
EN = len(sys.argv) > 3 and sys.argv[3] == 'en'   # en inglés: al final guarda lo que quedó sin traducir (CM.i18n.miss)
URL = pathlib.Path(__file__).resolve().parents[2].joinpath('dist/index.html').as_uri()
GRAB = r"""() => {
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n; while ((n = w.nextNode())) { const p = n.parentElement; if (!p || /^(SCRIPT|STYLE)$/.test(p.tagName)) continue; const t = n.nodeValue.trim(); if (t) out.push(t); }
  document.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e => ['placeholder','title','aria-label'].forEach(a => { const v = e.getAttribute(a); if (v && v.trim()) out.push(v.trim()); }));
  (window.__cv || []).forEach(t => out.push(t)); window.__cv = [];
  return out;
}"""
PATCH = r"""(() => { window.__cv = []; const P = CanvasRenderingContext2D.prototype; ['fillText','strokeText'].forEach(k => { const o = P[k]; P[k] = function (t, ...a) { if (typeof t === 'string' && /[A-Za-zÁ-ú]{2}/.test(t) && window.__cv.length < 5000) window.__cv.push(t); return o.call(this, t, ...a); }; }); })()"""
seen = set(); missed = set()
def grab(pg):
    try:
        for t in pg.evaluate(GRAB): seen.add(t)
        if EN:
            for t in pg.evaluate("() => window.CM && CM.i18n ? Object.keys(CM.i18n.miss) : []"): missed.add(t)
    except Exception: pass
CLOSE = r"""() => {
  for (let k = 0; k < 8; k++) {
    const end = document.querySelector('[data-c=end]'); if (end && end.offsetParent) { end.click(); continue; }
    const ok = document.querySelector('#overlay.on [data-act=res-ok], [data-act=res-ok]'); if (ok && ok.offsetParent) { ok.click(); continue; }
    const m = document.querySelector('#modal.on'); if (!m) break;
    const x = m.querySelector('[data-act=close], [data-act=wk-close]'); if (x) x.click(); else break;
  }
}"""
def close(pg):
    try:
        for _ in range(3): pg.evaluate(CLOSE); pg.wait_for_timeout(120)
    except Exception: pass
def jsclick(pg, sel, i=0):
    return pg.evaluate("([s, i]) => { const e = document.querySelectorAll(s)[i]; if (!e) return null; const a = e.getAttribute('data-act') || ''; e.click(); return a; }", [sel, i])
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=chrome_path())
    c = b.new_context(viewport={'width': 430, 'height': 900}, has_touch=True, is_mobile=True)
    c.add_init_script(PATCH)
    if EN: c.add_init_script("try { localStorage.setItem('fpsmanager_lang', 'en') } catch (e) {}")
    errs = []
    pg = c.new_page(); pg.on('dialog', lambda d: (seen.add(d.message), d.accept())); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(500); grab(pg)
    pg.fill('#ng-name', 'Los Invencibles'); pg.fill('#ng-tag', 'INV'); jsclick(pg, '[data-act=newgame]'); pg.wait_for_timeout(400); grab(pg); close(pg)
    if STATE == 'd9':
        for i in range(8):
            jsclick(pg, '[data-tab=home]'); pg.wait_for_timeout(200)
            if jsclick(pg, '[data-act=play][data-mode=quick]') is not None: pg.wait_for_timeout(900); grab(pg); close(pg)
            if jsclick(pg, '[data-act=advance]') is not None: pg.wait_for_timeout(900); grab(pg); close(pg)
    # tutorial
    pg.evaluate("CM.tutStart && CM.tutStart(true)")
    for i in range(10):
        pg.wait_for_timeout(250); grab(pg)
        if jsclick(pg, '[data-act=tut-next]') is None: break
    snap = pg.evaluate("JSON.stringify(Object.assign({}, localStorage))")
    tabs = pg.eval_on_selector_all('[data-tab]', "els => els.map(e => e.dataset.tab)")
    for tab in tabs:
        jsclick(pg, f'[data-tab={tab}]'); pg.wait_for_timeout(300); grab(pg)
        n = pg.locator('#app [data-act]').count()
        for i in range(n):
            pg.evaluate("s => { localStorage.clear(); const o = JSON.parse(s); for (const k in o) localStorage.setItem(k, o[k]); }", snap)
            pg.reload(); pg.wait_for_timeout(250); close(pg)
            jsclick(pg, f'[data-tab={tab}]'); pg.wait_for_timeout(200)
            act = pg.evaluate("i => { const e = document.querySelectorAll('#app [data-act]')[i]; return e ? e.getAttribute('data-act') : null; }", i)
            if act is None: break
            if act in ('wipe', 'reset', 'newgame', 'import', 'export', 'tab'): continue
            try:
                jsclick(pg, '#app [data-act]', i); pg.wait_for_timeout(500); grab(pg)
                # un nivel más dentro de la ventana que se abra
                m = pg.locator('#modal.on [data-act]')
                for j in range(min(m.count(), 12)):
                    a2 = pg.evaluate("j => { const e = document.querySelectorAll('#modal.on [data-act]')[j]; return e ? e.getAttribute('data-act') : null; }", j)
                    if a2 is None: break
                    if a2 in ('close', 'wipe', 'reset', 'wk-close', 'newgame'): continue
                    try: jsclick(pg, '#modal.on [data-act]', j); pg.wait_for_timeout(350); grab(pg)
                    except Exception: pass
                pg.wait_for_timeout(2500 if act == 'play' else 0); grab(pg)
            except Exception: pass
            close(pg)
    # wiki entera
    ids = re.findall(r"topic\('([a-z0-9_-]+)'", open(pathlib.Path(__file__).resolve().parents[2].joinpath('src/js/wiki.js')).read())
    for t in [None] + ids:
        pg.evaluate("id => CM.wiki.open(id)", t); pg.wait_for_timeout(150); grab(pg)
    close(pg)
    if EN:
        miss = missed
        json.dump({'miss': sorted(miss), 'errors': errs[:50]}, open(OUT, 'w'), ensure_ascii=False, indent=0)
        print(len(miss), 'sin traducir;', len(errs), 'errores JS'); b.close(); sys.exit(0)
    b.close()
json.dump(sorted(seen), open(OUT, 'w'), ensure_ascii=False, indent=0)
print(len(seen), 'textos')
