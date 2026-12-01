# Prueba de UI en Chrome headless con viewport de móvil. python3 tools/ui_test.py
import asyncio, sys, os
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from browser_path import chrome_path
from playwright.async_api import async_playwright
URL='file://'+os.path.abspath('dist/index.html'); OUT=os.environ.get('SHOTS','/tmp/shots'); os.makedirs(OUT,exist_ok=True)
async def close_modals(pg):
    # tras avanzar/jugar sale la ventana de progreso (y a veces otras): cerrarlas todas antes de seguir
    for _ in range(8):
        if not await pg.query_selector('#modal.on'): return
        btn=await pg.query_selector('#modal [data-act=close]')
        if not btn: return
        await btn.click(); await pg.wait_for_timeout(150)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=chrome_path(),args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)))
        pg.on('console',lambda m:errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+'/01_intro.png')
        await pg.fill('#ng-name','Los Invencibles'); await pg.fill('#ng-tag','INV')
        await pg.click('[data-act=newgame]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+'/02_home.png')
        await pg.click('[data-act=advance]'); await pg.wait_for_timeout(200)
        await close_modals(pg)
        await pg.screenshot(path=OUT+'/03_home_match.png')
        await pg.click('[data-tab=squad]'); await pg.wait_for_timeout(200); await pg.screenshot(path=OUT+'/04_squad.png')
        await pg.click('.prow >> nth=0'); await pg.wait_for_timeout(200); await pg.screenshot(path=OUT+'/05_player.png',full_page=False)
        await pg.click('[data-act=close]')
        await pg.click('[data-tab=tactics]'); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'/06_tactics.png')
        await pg.click('[data-act=pedit] >> nth=0'); await pg.wait_for_timeout(400); await pg.screenshot(path=OUT+'/07_editor.png')
        await pg.click('[data-e=cancel]')
        await pg.click('[data-tab=market]'); await pg.wait_for_timeout(200); await pg.screenshot(path=OUT+'/08_market.png')
        await pg.click('[data-tab=league]'); await pg.wait_for_timeout(200); await pg.screenshot(path=OUT+'/09_league.png')
        await pg.click('[data-tab=club]'); await pg.wait_for_timeout(200); await pg.screenshot(path=OUT+'/10_club.png')
        await pg.click('[data-tab=home]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=play][data-mode=live]'); await pg.wait_for_timeout(9000)
        await pg.screenshot(path=OUT+'/11_live.png')
        if await pg.query_selector('.vw-zoom.shut'): await pg.click('[data-z=tog]')  # controles plegados por defecto
        for i in range(3): await pg.click('[data-z=in]')
        await pg.wait_for_timeout(500); await pg.screenshot(path=OUT+'/12_live_zoom.png')
        await pg.set_viewport_size({'width':844,'height':390}); await pg.wait_for_timeout(800)
        await pg.click('[data-z=reset]'); await pg.wait_for_timeout(2500); await pg.screenshot(path=OUT+'/13_live_landscape.png')
        await pg.click('[data-c=end]',force=True); await pg.wait_for_timeout(1500)
        await pg.set_viewport_size({'width':390,'height':844}); await pg.wait_for_timeout(300)
        await pg.screenshot(path=OUT+'/14_result.png')
        await pg.click('[data-act=res-ok]'); await pg.wait_for_timeout(300); await close_modals(pg)
        for i in range(6):
            await pg.click('[data-act=advance]'); await pg.wait_for_timeout(100); await close_modals(pg)
            if await pg.query_selector('[data-act=play][data-mode=quick]'):
                await pg.click('[data-act=play][data-mode=quick]'); await pg.wait_for_timeout(1500); await pg.click('[data-act=res-ok]'); await pg.wait_for_timeout(200); await close_modals(pg)
        await pg.screenshot(path=OUT+'/15_home_later.png')
        print('\n'.join(errs) or 'SIN ERRORES')
        await b.close()
asyncio.run(main())
