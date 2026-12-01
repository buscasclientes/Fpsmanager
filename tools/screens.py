# Capturas de todas las pantallas en varios tamaños. python3 tools/screens.py
import asyncio, os
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from browser_path import chrome_path
from playwright.async_api import async_playwright
URL='file://'+os.path.abspath('dist/index.html'); OUT='/tmp/scr'; os.makedirs(OUT,exist_ok=True)
VPS={'s360':(360,740),'m390':(390,844),'l430':(430,932),'land':(844,390),'tab':(820,1180)}
async def shots(b,name,w,h,errs):
    ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=name!='tab',has_touch=True)
    pg=await ctx.new_page(); pg.on('pageerror',lambda e:errs.append(name+': '+str(e)))
    await pg.goto(URL); await pg.wait_for_timeout(500)
    async def snap(k): await pg.wait_for_timeout(250); await pg.screenshot(path=f'{OUT}/{name}_{k}.png')
    await snap('01intro')
    await pg.fill('#ng-name','Los Invencibles del Norte'); await pg.fill('#ng-tag','INV'); await pg.click('[data-act=newgame]')
    await snap('02home')
    await pg.click('[data-act=advance]'); await snap('03match')
    await pg.click('[data-tab=squad]'); await snap('04squad')
    await pg.click('.prow >> nth=0'); await snap('05player')
    await pg.evaluate("document.querySelector('.sheet').scrollTop=2000"); await snap('05player_b')
    await pg.click('[data-act=close]')
    await pg.click('[data-tab=tactics]'); await snap('06tactics')
    await pg.click('[data-act=pedit] >> nth=1'); await pg.wait_for_timeout(300); await snap('07editor'); await pg.click('[data-e=cancel]')
    await pg.click('[data-tab=market]'); await snap('08market')
    await pg.click('[data-act=sub][data-v=acad]'); await snap('09academy')
    await pg.click('[data-tab=league]'); await snap('10league')
    await pg.click('[data-tab=club]'); await snap('11club')
    await pg.click('[data-tab=home]'); await pg.click('[data-act=play][data-mode=live]'); await pg.wait_for_timeout(7000); await snap('12live')
    await pg.click('[data-c=end]',force=True); await pg.wait_for_timeout(1200); await snap('13result')
    # desbordes horizontales en cada pantalla
    ov=await pg.evaluate("()=>{const W=document.documentElement.clientWidth;return [...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>W+1&&getComputedStyle(e).position!=='fixed'}).slice(0,5).map(e=>e.className||e.tagName)}")
    if ov: errs.append(name+' desborde en resultado: '+str(ov))
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=chrome_path(),args=['--no-sandbox']); errs=[]
        for n,(w,h) in VPS.items(): await shots(b,n,w,h,errs)
        print('errores:',errs or 'ninguno'); await b.close()
asyncio.run(main())
