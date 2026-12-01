# Juega varias partidas como usuario y resume marcadores, MVP y sorpresas. python3 tools/play_matches.py [n]
import asyncio, os, sys, json
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from browser_path import chrome_path
from playwright.async_api import async_playwright
N=int(sys.argv[1]) if len(sys.argv)>1 else 6
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path=chrome_path(),args=['--no-sandbox'])
    pg=await (await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)).new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)+' | '+(e.stack or '')[:600]))
    await pg.goto(os.environ.get('GAME_URL') or 'file://'+os.path.abspath('dist/index.html')); await pg.fill('#ng-name','Underdogs'); await pg.fill('#ng-tag','UDG'); await pg.click('[data-act=newgame]'); await pg.wait_for_timeout(200)
    # capturar cada partido: engancho applyMatch
    await pg.evaluate("""()=>{window.__log=[];const orig=CM.applyMatch;CM.applyMatch=function(S,M,kind){const r=orig.apply(this,arguments);
      const ut=M.teams[0].user?0:1;const rows=[];M.teams.forEach((tm,ti)=>tm.players.forEach(p=>{const s=M.stats[p.id];rows.push({t:ti===ut?'yo':'rival',nick:p.nick,lvl:Math.round(CM.avgSkill(p)),k:s.k,d:s.d,rt:+M.rating(p.id).toFixed(2)})}));
      const lvl=ti=>Math.round(M.teams[ti].players.reduce((a,p)=>a+CM.avgSkill(p),0)/5);
      window.__log.push({kind,score:M.score[ut]+'-'+M.score[1-ut],won:M.winner===ut,yo:lvl(ut),rival:lvl(1-ut),mvp:r.mvp&&r.mvp.nick,rows});return r;}}""")
    played=0; live=0
    while played<N:
      if await pg.query_selector('[data-act=scrim][data-mode=quick]') and played%3==2:
        await pg.click('[data-act=scrim][data-mode=quick]'); await pg.wait_for_timeout(300); await pg.click('[data-act=res-ok]'); played+=1; continue
      if await pg.query_selector('[data-act=play]'):
        if live<2:
          await pg.click('[data-act=play][data-mode=live]'); await pg.wait_for_timeout(500)
          await pg.click('[data-c=speed]',force=True); await pg.click('[data-c=speed]',force=True)  # 8x
          await pg.wait_for_timeout(12000); await pg.screenshot(path=f'/tmp/pt/match_live{live}.png')
          await pg.click('[data-c=end]',force=True); await pg.wait_for_timeout(800); live+=1
        else:
          await pg.click('[data-act=play][data-mode=quick]'); await pg.wait_for_timeout(300)
        await pg.click('[data-act=res-ok]'); played+=1; continue
      await pg.click('[data-act=advance]'); await pg.wait_for_timeout(60)
    log=await pg.evaluate("()=>window.__log")
    for m in log:
      mine=[r for r in m['rows'] if r['t']=='yo']; rows=sorted(m['rows'],key=lambda r:-r['rt'])
      top=rows[0]; worst_lvl=min(m['rows'],key=lambda r:r['lvl'])
      print(f"{m['kind']:6} {m['score']:>6} {'VICTORIA' if m['won'] else 'derrota '}  nivel medio yo {m['yo']} vs rival {m['rival']} · MVP {top['nick']} (nivel {top['lvl']}, {top['k']}-{top['d']}, {top['rt']})")
      ups=[r for r in rows[:4] if r['lvl']<=sorted(x['lvl'] for x in m['rows'])[3]]
      if ups: print('        sorpresa: jugadores de nivel bajo en el top 4 →',', '.join(f"{r['nick']} (nv {r['lvl']}, {r['k']}-{r['d']})" for r in ups))
    print('errores JS:',errs or 'ninguno'); await b.close()
asyncio.run(main())
