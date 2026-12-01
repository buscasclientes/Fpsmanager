# Prueba de juego completa como usuario (Chrome headless, móvil). python3 tools/playtest.py
import asyncio, os, json
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from browser_path import chrome_path
from playwright.async_api import async_playwright
URL=os.environ.get('GAME_URL') or 'file://'+os.path.abspath('dist/index.html'); OUT='/tmp/pt'; os.makedirs(OUT,exist_ok=True)
LOG=[]
def log(*a): s=' '.join(str(x) for x in a); LOG.append(s); print(s, flush=True)

# Táctica T propia: los 5 por túneles a B, sincro en túnel superior, humo a puertas B y flash a B, plantar en B
T_PLAN={'name':'Prueba B Túneles','players':[
  [('move',(16,51)),('sync',(11,34),('smoke',(17,14))),('hold',(9,8))],
  [('move',(15,52)),('sync',(12,36),('flash',(10,10))),('hold',(13,14))],
  [('move',(18,52)),('sync',(11,38)),('hold',(6,10))],
  [('move',(17,51)),('sync',(12,40)),('hold',(15,7))],
  [('move',(20,51)),('wait',(11,44)),('hold',(11,41))],   # lurker: espera y se queda vigilando el túnel
]}
# Táctica CT propia: 4 en A y 1 en B, mirando a long / catwalk
CT_PLAN={'name':'Prueba 4A-1B','players':[
  [('hold',(52,14),('look',(50,30)))],
  [('hold',(41,13),('look',(39,18)))],
  [('hold',(57,8),('look',(51,18)))],
  [('hold',(46,6),('look',(46,15)))],
  [('hold',(10,16),('look',(6,21)))],
]}

async def tap_world(pg,x,y):
    g=await pg.evaluate('''()=>{const c=document.querySelector('.ed-stage canvas');const r=c.getBoundingClientRect();return {l:r.left,t:r.top,w:c.clientWidth,h:c.clientHeight}}''')
    s=min(g['w']/64,g['h']/64); ox=(g['w']-64*s)/2; oy=(g['h']-64*s)/2
    await pg.mouse.click(g['l']+ox+(x+0.5)*s, g['t']+oy+(y+0.5)*s); await pg.wait_for_timeout(380)

async def build_plan(pg,side,plan):
    await pg.click(f'[data-act=newplan][data-side={side}]'); await pg.wait_for_timeout(500)
    await pg.fill('.ed-name',plan['name'])
    for i,wps in enumerate(plan['players']):
        await pg.click(f'[data-pl="{i}"]')
        for wp in wps:
            k,(x,y)=wp[0],wp[1]
            await pg.click(f'[data-m={k}]'); await tap_world(pg,x,y)
            if k=='wait':
                for _ in range(5): await pg.click('[data-e=wp]')   # 5 s -> 10 s
            if len(wp)>2:
                ek,(ex,ey)=wp[2]; await pg.click(f'[data-m={ek}]'); await tap_world(pg,ex,ey)
    await pg.screenshot(path=f'{OUT}/editor_{side}.png')
    await pg.click('[data-e=test]'); await pg.wait_for_timeout(4000)
    log(f'  Prueba del editor ({side}):', await pg.inner_text('#toast'))
    await pg.click('[data-e=save]'); await pg.wait_for_timeout(300)

async def only_custom(pg,side):
    # desactiva todas las tácticas predefinidas de ese bando
    while True:
        n=await pg.evaluate(f'''()=>{{const t=CM.S.tac.dust2.{side};const i=t.findIndex(p=>!p.custom&&!p.off);return i}}''')
        if n<0: break
        await pg.click(f'[data-act=ptoggle][data-side={side}][data-i="{n}"]'); await pg.wait_for_timeout(120)

CHECK_JS = r'''(expect)=>{
  // Analiza la ronda actual del visor: ¿los jugadores del usuario siguen sus waypoints?
  const V=CM.UI.viewer, M=V.M, r=V.rd, ut=V.ut, side=r.tI===ut?'T':'CT';
  const plan=expect[side]; if(!plan) return {side, skip:true};
  const out={side, r:r.r, planUsed: side==='T'?r.planT:r.planC, site:r.site, planted:r.planted, win:r.winTeam===ut, reason:r.reason, players:[]};
  const smokes=r.events.filter(e=>e.k==='smoke').map(e=>[+e.x.toFixed(1),+e.y.toFixed(1)]);
  const flashes=r.events.filter(e=>e.k==='flash').map(e=>[+e.x.toFixed(1),+e.y.toFixed(1)]);
  out.smokes=smokes; out.flashes=flashes;
  // agentes del usuario en orden de slot (T: slot = pi; CT: orden de creación)
  const mine=r.agents.filter(a=>a.ti===ut);
  mine.forEach((a,slot)=>{
    const wps=plan[slot]; let reached=0, deathT=null, firstContact=null;
    const fr=r.frames; let wi=0, tReach=[];
    for(let f=0;f<fr.length;f++){
      const k=a.id*6, x=fr[f].a[k], y=fr[f].a[k+1], alive=fr[f].a[k+4]&1;
      if(!alive){deathT=fr[f].t;break;}
      if(wi<wps.length && Math.hypot(x-(wps[wi][0]+.5),y-(wps[wi][1]+.5))<2.6){reached++;tReach.push(fr[f].t);wi++;}
    }
    // ¿murió antes de poder llegar? (no cuenta como desobediencia)
    out.players.push({nick:a.nick,reached,total:wps.length,deathT,tReach});
  });
  return out;}'''

async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=chrome_path(),args=['--no-sandbox'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
        pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)))
        pg.on('console',lambda m:errs.append('CONSOLE '+m.text) if m.type=='error' else None)
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.fill('#ng-name','Prueba Esports'); await pg.fill('#ng-tag','PRB'); await pg.click('[data-act=newgame]'); await pg.wait_for_timeout(300)
        log('== 1. Crear tácticas propias en el editor (tocando el mapa) ==')
        await pg.click('[data-tab=tactics]'); await pg.wait_for_timeout(300)
        await build_plan(pg,'T',T_PLAN); await build_plan(pg,'CT',CT_PLAN)
        await only_custom(pg,'T'); await only_custom(pg,'CT')
        saved=await pg.evaluate('''()=>({T:CM.S.tac.dust2.T.filter(p=>!p.off).map(p=>({n:p.name,wps:p.players.map(q=>q.wps.map(w=>w.k[0]+'('+w.p+')'+(w.nade?'+'+w.nade.k:'')+(w.look?'+look':'')).join(' '))})),CT:CM.S.tac.dust2.CT.filter(p=>!p.off).map(p=>p.name)})''')
        log('  Tácticas activas guardadas:', json.dumps(saved,ensure_ascii=False))
        await pg.screenshot(path=f'{OUT}/tactics.png')
        expect={'T':[[w[1] for w in pl] for pl in T_PLAN['players']], 'CT':[[w[1] for w in pl] for pl in CT_PLAN['players']]}
        # reload: comprobar persistencia
        await pg.reload(); await pg.wait_for_timeout(400)
        n=await pg.evaluate("()=>CM.S.tac.dust2.T.filter(p=>p.custom).length+CM.S.tac.dust2.CT.filter(p=>p.custom).length")
        log('  Tras recargar, tácticas propias guardadas:', n)

        log('== 2. Partido en directo: ¿los jugadores ejecutan mi táctica? ==')
        await pg.click('[data-tab=home]'); await pg.click('[data-act=advance]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=play][data-mode=live]'); await pg.wait_for_timeout(1500)
        results=[]
        for rnd in range(30):
            res=await pg.evaluate(CHECK_JS, expect); results.append(res)
            if await pg.evaluate("()=>CM.UI.viewer.M.over"): break
            if rnd==2: await pg.screenshot(path=f'{OUT}/live_round3.png')
            if rnd==3:  # tiempo muerto: probar cambio de plan durante el partido
                await pg.click('[data-c=timeout]',force=True)
            await pg.click('[data-c=skip]',force=True); await pg.wait_for_timeout(250)
            # esperar a la siguiente ronda (o modal de tiempo muerto)
            for _ in range(40):
                if await pg.query_selector('[data-act=to-ok]'):
                    await pg.screenshot(path=f'{OUT}/timeout.png'); await pg.click('[data-act=to-ok]'); log('  Tiempo muerto usado y reanudado'); await pg.wait_for_timeout(300); break
                cur=await pg.evaluate("()=>CM.UI.viewer&&!CM.UI.viewer.closed?CM.UI.viewer.rd.r:-1")
                if cur!=res.get('r') : break
                await pg.wait_for_timeout(150)
            if await pg.query_selector('[data-act=res-ok]'): break
        await pg.wait_for_timeout(500)
        if not await pg.query_selector('[data-act=res-ok]'):
            await pg.click('[data-c=end]',force=True); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=f'{OUT}/result.png')
        score=await pg.inner_text('.final'); log('  Resultado:', score.replace('\n',' '))
        await pg.click('[data-act=res-ok]')
        # análisis
        for side in ('T','CT'):
            rs=[r for r in results if not r.get('skip') and r['side']==side]
            if not rs: continue
            used={}; [used.__setitem__(r['planUsed'],used.get(r['planUsed'],0)+1) for r in rs]
            ok=tot=0; died_early=0
            for r in rs:
                for pl in r['players']:
                    tot+=pl['total']; ok+=pl['reached']
                    if pl['deathT'] is not None and pl['reached']<pl['total']: died_early+=1
            log(f'  [{side}] rondas {len(rs)} · plan usado {used} · waypoints alcanzados {ok}/{tot} ({ok*100//max(1,tot)}%) · jugadores muertos antes de terminar su ruta: {died_early}')
            if side=='T':
                log('     sitio de la bomba por ronda:', [r['site'] for r in rs], '· plantadas', sum(1 for r in rs if r['planted']), '/', len(rs))
                log('     humos vistos:', [s for r in rs for s in r['smokes']][:6], '· flashes:', [s for r in rs for s in r['flashes']][:6])
                # sincro: ¿salen juntos del punto de sincro?
                sync_gaps=[]
                for r in rs:
                    t=[pl['tReach'][1] for pl in r['players'][:4] if len(pl['tReach'])>2]
                    t2=[pl['tReach'][2] for pl in r['players'][:4] if len(pl['tReach'])>2]
                    if len(t2)>=3: sync_gaps.append(round(max(t2)-min(t2),1))
                log('     dispersión de llegada al sitio tras la sincro (s):', sync_gaps)
            for r in rs[:2]:
                log('     ronda',r['r'],'·',[ (p['nick'],f"{p['reached']}/{p['total']}", p['deathT']) for p in r['players']])
        log('== 3. Ciclo de gestión ==')
        await pg.click('[data-tab=club]'); await pg.wait_for_timeout(200)
        await pg.evaluate("()=>{CM.setStaff(CM.S,'coach',1);CM.setStaff(CM.S,'analyst',1);CM.UI.render()}")
        if await pg.query_selector('[data-act=sponsor]'): await pg.click('[data-act=sponsor] >> nth=0'); log('  Patrocinador firmado')
        await pg.click('[data-act=croom][data-id=hardware]'); await pg.click('[data-act=cr-oup]'); await pg.click('[data-act=close]'); await pg.wait_for_timeout(150)
        log('  Staff:', await pg.evaluate("()=>JSON.stringify(CM.S.staff)"), '· hardware', await pg.evaluate("()=>CM.S.rooms.hardware"), '· dinero', await pg.evaluate("()=>CM.S.money"))
        await pg.click('[data-tab=market]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=bid] >> nth=1'); await pg.wait_for_timeout(200); log('  Puja:', await pg.inner_text('#toast'))
        await pg.click('[data-act=sub][data-v=acad]'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=interview] >> nth=0'); await pg.click('[data-act=tryout] >> nth=0'); await pg.wait_for_timeout(200)
        await pg.screenshot(path=f'{OUT}/academy.png')
        await pg.click('[data-tab=squad]'); await pg.wait_for_timeout(200)
        await pg.click('.prow >> nth=0'); await pg.wait_for_timeout(200)
        await pg.click('[data-act=skroom][data-k=quick]'); await pg.wait_for_timeout(150)
        await pg.click('[data-act=analysis]'); await pg.wait_for_timeout(150); log('  Análisis:', await pg.inner_text('#toast'))
        await pg.click('.prow >> nth=5'); await pg.wait_for_timeout(200)
        if await pg.query_selector('[data-act=cpact][data-v=stream]'): await pg.click('[data-act=cpact][data-v=stream]'); log('  Un jugador del banquillo pasa a hacer streams')
        if await pg.query_selector('[data-act=close]'): await pg.click('[data-act=close]')
        snap0=await pg.evaluate("()=>CM.teamPlayers(CM.S,CM.S.userId).map(p=>[p.nick,p.age,CM.totalSkill(p),p.lvl,p.focus,p.academy?1:0])")
        log('  Plantilla inicial:', snap0)
        log('== 4. Jugar el resto de la temporada como usuario (resultado rápido) + inicio de la T2 ==')
        await pg.click('[data-tab=home]')
        planT_counts={}; days=0; season0=await pg.evaluate("()=>CM.S.season")
        while days<40:
            if await pg.query_selector('[data-act=play][data-mode=quick]'):
                await pg.click('[data-act=play][data-mode=quick]'); await pg.wait_for_timeout(200)
                await pg.click('[data-act=res-ok]'); await pg.wait_for_timeout(100)
            if await pg.evaluate("()=>CM.S.season")>season0 and await pg.evaluate("()=>CM.S.day")>=3: break
            await pg.click('[data-act=advance]'); await pg.wait_for_timeout(80); days+=1
        await pg.screenshot(path=f'{OUT}/season2_home.png')
        st=await pg.evaluate("""()=>({season:CM.S.season,day:CM.S.day,div:CM.DIVS[CM.S.league.div].n,money:CM.S.money,mp:Math.round(CM.S.mp),
           players:CM.teamPlayers(CM.S,CM.S.userId).map(p=>[p.nick,p.age,CM.totalSkill(p),p.lvl,p.tpts,p.academy?1:0,(p.pp||0)]),
           news:CM.S.inbox.slice(0,40).map(m=>m.t), customStill:CM.S.tac.dust2.T.filter(p=>p.custom&&!p.off).map(p=>p.name),
           sponsors:CM.S.sponsors.length, fin:CM.S.fin.slice(-2)})""")
        log('  Estado:', json.dumps({k:v for k,v in st.items() if k not in('players','news','fin')},ensure_ascii=False))
        log('  Plantilla tras la temporada:', st['players'])
        from collections import Counter; log('  Tipos de noticias:', dict(Counter(st['news'])))
        log('  Finanzas últimas semanas:', json.dumps(st['fin'],ensure_ascii=False))
        # 5. táctica propia en la T2: partido rápido con historial
        hist=await pg.evaluate("""()=>{const f=CM.userFixture(CM.S);const M=CM.createMatch(CM.S,f?f.h:CM.S.userId,f?f.a:CM.scrimOpponent(CM.S));M.simulateRest();
            const ut=M.teams[0].user?0:1; const c={}; M.history.forEach(h=>{const mineT=h.tI===ut; const k=(mineT?'T:'+h.planT:'CT:'+h.planC); c[k]=(c[k]||0)+1}); return c}""")
        log('  T2 · planes usados por mi equipo en un partido:', hist)
        log('== Errores JS ==', errs if errs else 'ninguno')
        await b.close()
    open(OUT+'/log.txt','w').write('\n'.join(LOG))
asyncio.run(main())
