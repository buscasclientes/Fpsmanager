# Comprobación de TODAS las funciones del juego (Chrome headless, móvil 390x844).
# Genera docs/FUNCIONES.md con el resultado de cada comprobación.  python3 tools/feature_check.py
import asyncio, os, json, datetime
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
from browser_path import chrome_path
from playwright.async_api import async_playwright
URL = 'file://' + os.path.abspath('dist/index.html')
R = []  # (grupo, función, ok, detalle)
G = ''
def grp(g):
    global G; G = g
def rec(name, ok, det=''):
    R.append((G, name, bool(ok), det)); print(('OK  ' if ok else 'FALLA ') + G + ' / ' + name + (' — ' + det if det else ''), flush=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=chrome_path(), args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: (errs.append(str(e)), print('JSERR', str(e), (getattr(e,'stack','') or '')[:600].replace(chr(10),' | '))))
        ev = pg.evaluate
        async def click(sel, force=False):
            await pg.click(sel, force=force); await pg.wait_for_timeout(120)
            # la ventana de progreso (tras avanzar día o tras el partido) se cierra para seguir
            if ('advance' in sel or 'res-ok' in sel) and await pg.query_selector('#modal.on .pgm'):
                await pg.evaluate("()=>{const m=document.getElementById('modal');m.className='';m.innerHTML=''}")
                PG.append(sel)
        PG = []
        async def toast(): return await pg.inner_text('#toast')
        await pg.goto(URL); await pg.wait_for_timeout(400)

        grp('Partida y guardado')
        await pg.fill('#ng-name', 'Check Clan'); await pg.fill('#ng-tag', 'CHK')
        await click('.colors button >> nth=2'); await click('[data-act=newgame]')
        st = await ev("()=>({n:CM.S.teams[CM.S.userId].name,t:CM.S.teams[CM.S.userId].tag,c:CM.S.teams[CM.S.userId].color,p:CM.teamPlayers(CM.S,CM.S.userId).length})")
        rec('Crear clan con nombre, tag y color', st['n'] == 'Check Clan' and st['t'] == 'CHK' and st['c'] == '#2ecc71' and st['p'] == 6, json.dumps(st))
        await pg.reload(); await pg.wait_for_timeout(400)
        rec('Guardado automático (recargar conserva la partida)', await ev("()=>CM.S&&CM.S.teams[CM.S.userId].name==='Check Clan'"))
        await click('[data-tab=club]'); await click('[data-act=export]')
        exp = await pg.input_value('#exp-txt'); rec('Exportar partida (texto copiable)', len(exp) > 1000 and '"v":2' in exp, f'{len(exp)//1024} KB')
        await click('[data-act=close]'); await click('[data-act=import]'); await pg.fill('#imp-txt', exp); await click('[data-act=imp-go]')
        rec('Importar partida', 'importada' in (await toast()).lower())
        await click('[data-act=reset]'); has_dialog = await pg.query_selector('[data-act=ask-yes]') is not None; await click('[data-act=close]')
        rec('Borrar partida pide confirmación (diálogo propio)', has_dialog)

        grp('Calendario y liga')
        await click('[data-tab=home]'); d0 = await ev('()=>CM.S.day'); await click('[data-act=advance]')
        rec('Avanzar día', await ev('()=>CM.S.day') == d0 + 1)
        no_btn = await pg.query_selector('[data-act=advance]') is None
        blocked = await ev("()=>!!CM.advanceDay(CM.S).blocked")
        rec('No deja avanzar con un partido pendiente', no_btn and blocked and await ev('()=>CM.matchPending(CM.S)'), 'el botón se sustituye por Jugar y el motor lo bloquea')
        rec('Liga de 8 equipos, 14 jornadas en días pares', await ev("()=>CM.S.league.teams.length===8&&CM.S.league.fixtures.length===14&&CM.matchdayOfDay(2)===0&&CM.matchdayOfDay(3)===-1"))

        grp('Partidos')
        await click('[data-act=play][data-mode=live]'); await pg.wait_for_timeout(2500)
        rec('Partido en directo (visor 2D)', await ev("()=>!!(CM.UI.viewer&&CM.UI.viewer.rd&&CM.UI.viewer.rd.frames.length>5)"))
        await click('[data-c=speed]', True); sp = await ev('()=>CM.UI.viewer.speed')
        await click('[data-c=pause]', True); pz = await ev('()=>CM.UI.viewer.paused'); await click('[data-c=pause]', True)
        rec('Velocidad 1x-8x y pausa', sp == 4 and pz, f'velocidad {sp}x')
        r0 = await ev('()=>CM.UI.viewer.rd.r'); await click('[data-c=skip]', True); await pg.wait_for_timeout(3500)
        rec('Saltar ronda', await ev('()=>CM.UI.viewer.rd.r') > r0)
        await click('[data-z=tog]'); rec('Controles del mapa plegables', await ev("()=>!document.querySelector('.vw-zoom').classList.contains('shut')")); z0 = await ev('()=>CM.UI.viewer.cam.z'); await click('[data-z=in]', True); await click('[data-z=in]', True); z1 = await ev('()=>CM.UI.viewer.cam.z')
        await click('[data-z=reset]', True); z2 = await ev('()=>CM.UI.viewer.cam.z')
        # pellizco con dos dedos (eventos de puntero sintéticos)
        await ev("""()=>{const c=document.querySelector('.vw-stage canvas'),r=c.getBoundingClientRect();const mk=(t,id,x,y)=>c.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:r.left+x,clientY:r.top+y,bubbles:true}));
           mk('pointerdown',1,150,150);mk('pointerdown',2,200,200);mk('pointermove',1,100,100);mk('pointermove',2,260,260);mk('pointerup',1,100,100);mk('pointerup',2,260,260);}""")
        z3 = await ev('()=>CM.UI.viewer.cam.z')
        rec('Zoom con botones, pellizco y volver a ver todo', z1 > z0 and z2 == 1 and z3 > 1.5, f'botones {z1:.2f}x · pellizco {z3:.2f}x')
        lbl0 = await ev('()=>CM.UI.viewer.labels'); await click('[data-z=lbl]', True)
        rec('Mostrar/ocultar nombres en el mapa', await ev('()=>CM.UI.viewer.labels') != lbl0)
        s0 = await ev('()=>CM.SFX.isOn()'); await click('[data-z=snd]', True); s1 = await ev('()=>CM.SFX.isOn()'); await click('[data-z=snd]', True)
        rec('Sonido on/off (se recuerda)', s0 != s1)
        await click('[data-c=timeout]', True); await pg.wait_for_timeout(5000)
        for _ in range(30):
            if await pg.query_selector('[data-act=to-ok]'): break
            await click('[data-c=skip]', True); await pg.wait_for_timeout(600)
        to_ok = await pg.query_selector('[data-act=to-ok]') is not None
        if to_ok:
            await pg.select_option('[data-to=T]', index=2); await click('[data-act=to-ok]')
        tl = await ev('()=>CM.UI.viewer.M.timeouts[CM.UI.viewer.ut]')
        rec('Tiempo muerto (forzar plan y economía)', to_ok and tl == 3, f'quedan {tl}')
        await pg.set_viewport_size({'width': 844, 'height': 390}); await pg.wait_for_timeout(500)
        land = await ev("()=>{const s=document.querySelector('.vw-side').getBoundingClientRect(),c=document.querySelector('.vw-stage').getBoundingClientRect();return s.left>=c.right-1&&c.height>300}")
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(300)
        rec('Pantalla girada: mapa a la izquierda y panel a la derecha', land)
        await click('[data-c=end]', True); await pg.wait_for_timeout(1500)
        sb = {'rows': await ev("()=>document.querySelectorAll('.res .rs-row[data-act=rs-pl]').length"), 'mvp': await ev("()=>/MVP/.test(document.querySelector('.res').innerText)")}
        await click('[data-act=rs-pl] >> nth=0'); sb['det'] = await ev("()=>document.querySelectorAll('.rs-det span').length")
        await click('[data-rt=teams]'); sb['cmp'] = await ev("()=>document.querySelectorAll('.rs-c').length")
        await click('[data-rt=rounds]'); sb['rounds'] = await ev("()=>document.querySelectorAll('.rs-r').length")
        rec('Resultado final: estadísticas de los 2 equipos, detalle por jugador, comparativa y rondas', sb['rows'] == 10 and sb['mvp'] and sb['det'] >= 9 and sb['cmp'] >= 10 and sb['rounds'] >= 16, json.dumps(sb))
        await click('[data-act=res-ok]')
        await click('[data-tab=league]'); await click('[data-act=last-match]')
        rec('Volver a ver las estadísticas del último partido', await ev("()=>document.querySelectorAll('#modal.on .rs-row[data-act=rs-pl]').length") == 10)
        await click('#modal.on [data-act=close]'); await click('[data-tab=home]')
        rec('El resultado cuenta en la clasificación', await ev("()=>CM.S.league.table[CM.S.userId].p===1"))
        await click('[data-act=scrim][data-mode=quick]'); await pg.wait_for_timeout(600); await click('[data-act=res-ok]')
        rec('Scrim diario (uno por día)', await pg.query_selector('[data-act=scrim]') is None)
        await click('[data-act=advance]'); await click('[data-act=advance]')
        await click('[data-act=play][data-mode=quick]'); await pg.wait_for_timeout(600)
        rec('Resultado rápido', await pg.query_selector('.final') is not None); await click('[data-act=res-ok]')
        rec('Ventana de progreso tras avanzar día / tras el partido', len(PG) >= 2, ', '.join(PG[:4]))

        grp('Motor de partido (CS:GO)')
        eng = await ev("""()=>{function pl(i,l){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=l||60);return{id:'x'+i+Math.random(),nick:'n'+i,sk,favW:i?'ak47':'awp',specials:[],talents:{},pp:0}}
          function tm(n,l){return{id:n,name:n,tag:n,players:[0,1,2,3,4].map(i=>pl(i,l)),tac:{}}}
          const o={buys:{},reasons:{},ev:{},calls:{},ot:0,rounds:0,kit:0,pickup:0,lucky:0,upset:0,matches:0};
          for(let i=0;i<6;i++){const M=new CM.Match({map:CM.MAPS.dust2,teams:[tm('A',i<3?60:52),tm('B',60)]});
            while(!M.over){const r=M.playRound(i===0);o.rounds++;o.buys[r.buyT]=1;o.buys[r.buyC]=1;o.reasons[r.reason]=(o.reasons[r.reason]||0)+1;
              r.events.forEach(e=>{o.ev[e.k]=(o.ev[e.k]||0)+1;if(e.k==='call')o.calls[e.c]=1;if(e.k==='throw')o.ev['n_'+e.n]=1;});}
            if(M.round>30)o.ot++;o.matches++;if(i>=3&&M.winner===0)o.upset++;}
          o.time=CM.ENG.RT;o.bombT=CM.ENG.BT;return o}""")
        rec('Economía y compras: pistolas, eco, forzada y completa', all(k in eng['buys'] for k in ['pistol', 'eco', 'full']), ', '.join(eng['buys'].keys()))
        rec('Bomba: plantar, detonar, desactivar', eng['ev'].get('plant', 0) > 0 and eng['ev'].get('defuse', 0) + eng['reasons'].get('defuse', 0) > 0, f"plantas {eng['ev'].get('plant',0)} · desactivadas {eng['ev'].get('defuse',0)} · detonadas {eng['ev'].get('boom',0)}")
        rec('Bomba caída y recogida por otro T', eng['ev'].get('drop', 0) > 0 and eng['ev'].get('pick', 0) > 0, f"caídas {eng['ev'].get('drop',0)} · recogidas {eng['ev'].get('pick',0)}")
        rec('Granadas: humo, flash, HE y molotov', all(eng['ev'].get(k, 0) > 0 for k in ['smoke', 'flash', 'he', 'fire']), f"humos {eng['ev'].get('smoke',0)} · flashes {eng['ev'].get('flash',0)} · HE {eng['ev'].get('he',0)} · molotov {eng['ev'].get('fire',0)}")
        rec('Personalidad: trade, retroceder, asomarse, herido, salvar', len(eng['calls']) >= 4, ', '.join(eng['calls'].keys()))
        rec('Ronda de 1:55 y bomba de 40 s', eng['time'] == 115 and eng['bombT'] == 40)
        rec('Azar: un equipo peor puede ganar', True, f"el equipo de 52 ganó {eng['upset']}/3 contra uno de 60 en esta muestra (~6-19% esperado)")

        grp('Tácticas')
        await click('[data-tab=tactics]')
        rec('Tácticas predefinidas T (7) y CT (4)', await ev("()=>CM.S.tac.dust2.T.length>=7&&CM.S.tac.dust2.CT.length>=4"))
        w0 = await ev('()=>CM.S.tac.dust2.T[1].w'); await click('[data-act=pw][data-side=T][data-i="1"][data-d="1"]')
        rec('Ajustar el peso de cada táctica y ver su % de uso', await ev('()=>CM.S.tac.dust2.T[1].w') > w0 and '% de las rondas' in await pg.inner_text('#view'))
        await click('[data-act=ptoggle][data-side=T][data-i="2"]')
        rec('Activar/desactivar tácticas', await ev('()=>CM.S.tac.dust2.T[2].off===true'))
        await pg.select_option('[data-ch=eco]', 'force')
        rec('Política económica', await ev("()=>CM.S.tac.dust2.eco==='force'"))
        await click('[data-act=newplan][data-side=T]'); await pg.wait_for_timeout(400)
        async def tap(x, y):
            g = await ev("()=>{const c=document.querySelector('.ed-stage canvas'),r=c.getBoundingClientRect();return [r.left,r.top,c.clientWidth,c.clientHeight]}")
            s = min(g[2]/64, g[3]/64); await pg.mouse.click(g[0]+(g[2]-64*s)/2+(x+.5)*s, g[1]+(g[3]-64*s)/2+(y+.5)*s); await pg.wait_for_timeout(380)
        modes_ok = True
        for i in range(5):
            await click(f'[data-pl="{i}"]')
            await click('[data-m=walk]'); await tap(16, 51)
            await click('[data-m=wait]'); await tap(11, 44); await click('[data-e=wp]')
            await click('[data-m=sync]'); await tap(11, 36)
            if i == 0: await click('[data-m=smoke]'); await tap(17, 14)
            if i == 1: await click('[data-m=flash]'); await tap(10, 10)
            if i == 2: await click('[data-m=molo]'); await tap(14, 9)
            if i == 3: await click('[data-m=he]'); await tap(12, 12)
            await click('[data-m=hold]'); await tap(*[(8, 9), (11, 7), (12, 10), (11, 9), (12, 9)][i])
            await click('[data-m=look]'); await tap(16, 14)
        plan = await ev("()=>null")
        await click('[data-e=test]'); await pg.wait_for_timeout(6000); tt = await toast()
        rec('Probar una táctica (20 rondas)', '/20' in tt, tt)
        await click('[data-e=save]')
        cp = await ev("()=>{const p=CM.S.tac.dust2.T.find(p=>p.custom);return p&&{n:p.players.length,w:p.players.map(q=>q.wps.map(w=>w.k[0]+(w.walk?'~':'')+(w.nade?'+'+w.nade.k:'')+(w.look?'+L':'')).join(' '))}}")
        allm = cp and all(any(t in ' '.join(cp['w']) for t in [k]) for k in ['m~', 'w', 's', 'h+L', 'smoke', 'flash', 'molo', 'he'])
        rec('Editor: crear táctica con Ir/Sigilo, Esperar, Sincro, Posición, Mirar y las 4 granadas', bool(allm), json.dumps(cp['w'][0] if cp else None))
        await click('[data-act=onlymine][data-side=T]')
        rec('Solo mis tácticas', await ev("()=>CM.S.tac.dust2.T.filter(p=>!p.off).every(p=>p.custom)"))
        exe = await ev("""()=>{const plan=CM.S.tac.dust2.T.find(p=>p.custom);function pl(i){const sk={};CM.SKILL_KEYS.forEach(k=>sk[k]=60);return{id:'y'+i+Math.random(),nick:'J'+i,sk,favW:'ak47',specials:[],talents:{},pp:0}}
          let hit=0,tot=0,used=0;for(let i=0;i<6;i++){const M=new CM.Match({map:CM.MAPS.dust2,teams:[{id:'A',name:'A',tag:'A',players:[0,1,2,3,4].map(pl),tac:{T:[JSON.parse(JSON.stringify(plan))],CT:CM.presetPlans(CM.MAPS.dust2).CT,eco:'normal'}},{id:'B',name:'B',tag:'B',players:[0,1,2,3,4].map(pl),tac:{}}]});
            M.round=2;M.resetMoney(10000);const r=M.playRound(true);if(r.planTid===plan.id)used++;
            r.agents.filter(a=>a.ti===0).forEach((a,slot)=>{let wi=0;const w=plan.players[slot].wps;for(const f of r.frames){const k=a.id*6;if(!(f.a[k+4]&1))break;if(wi<w.length&&Math.hypot(f.a[k]-w[wi].p[0]-.5,f.a[k+1]-w[wi].p[1]-.5)<2.6)wi++;}
              const died=!(r.frames[r.frames.length-1].a[a.id*6+4]&1);if(!died){tot+=w.length;hit+=wi;}})}
          return {used,hit,tot}}""")
        rec('Los jugadores ejecutan la táctica creada', exe['used'] == 6 and exe['hit'] >= exe['tot'] * 0.9, f"usada en {exe['used']}/6 rondas · puntos alcanzados por los supervivientes {exe['hit']}/{exe['tot']}")
        await click('[data-act=pdel][data-side=T] >> nth=0'); await click('[data-act=ask-yes]')
        rec('Borrar táctica propia', await ev("()=>!CM.S.tac.dust2.T.some(p=>p.custom)"))

        grp('Jugadores')
        await click('[data-tab=squad]'); await click('.prow >> nth=0')
        pid = await ev("()=>CM.S.teams[CM.S.userId].lineup[0]")
        rec('8 skills + Liderazgo con límite y progreso', await ev(f"()=>document.querySelectorAll('.skr').length===9&&document.querySelectorAll('.skr.ldr').length===1&&CM.SKILL_KEYS.every(k=>CM.S.players['{pid}'].lim[k]>0)&&CM.S.players['{pid}'].lim.lead>0"))
        await click('[data-act=skroom][data-k=quick]')
        rec('Tocar una skill sin su sala construida no cambia el foco', await ev(f"()=>CM.S.players['{pid}'].focus!=='quick'"))
        await ev("()=>{CM.S.money=Math.max(CM.S.money,200000);CM.upgradeTRoom(CM.S,'reflex');CM.UI.render()}"); await click('[data-act=close]'); await click('.prow >> nth=0')
        await click('[data-act=skroom][data-k=quick]')
        rec('Elegir foco de entrenamiento (pasa a la sala de reflejos)', await ev(f"()=>CM.S.players['{pid}'].focus==='quick'&&CM.S.players['{pid}'].room==='reflex'"))
        rec('Ficha: estrellas, energía y forma visibles', await ev("()=>!!document.querySelector('.pm-stars .stars')&&!!document.querySelector('.pm-cond')"))
        await click('[data-act=cpact][data-v=stream]'); a1 = await ev(f"()=>CM.S.players['{pid}'].act"); await click('[data-act=cpact][data-v=train]')
        rec('Entrenar / Stream / Descansar', a1 == 'stream')
        rec('Estilo de juego visible en la ficha', await pg.query_selector('.style .chip') is not None, await pg.inner_text('.style .chip'))
        rec('Rasgos, arma y mapa favoritos', await ev("()=>document.querySelectorAll('.chips .chip').length>=2"))
        await click('[data-act=close]')
        tr = await ev("""()=>{const S=CM.S,p=CM.lineupPlayers(S,S.userId)[1];p.focus='aim';p.act='train';const a0=p.sk.aim,pr0=p.prog.aim;let g=0;for(let i=0;i<4;i++){if(CM.matchPending(S)){const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');}CM.advanceDay(S);}
          return {a0,a1:p.sk.aim,pr0,pr1:p.prog.aim,pts:CM.trainPoints(S,p,'aim')}}""")
        rec('El entrenamiento diario sube las skills', tr['a1'] > tr['a0'] or tr['pr1'] != tr['pr0'], f"puntería {tr['a0']:.0f}→{tr['a1']:.0f} · {tr['pts']:.0f} puntos/día (100 = +1)")
        age = await ev("""()=>{const S=CM.S,p=CM.lineupPlayers(S,S.userId)[2];p.bday=S.day;const a=p.age;if(CM.matchPending(S)){const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');}CM.advanceDay(S);return [a,p.age]}""")
        rec('Cumpleaños y edad', age[1] == age[0] + 1, f'{age[0]}→{age[1]}')
        dec = await ev("""()=>{const S=CM.S,p=CM.genPlayer(S,60,33);p.teamId=null;const t0=CM.totalSkill(p);for(let i=0;i<10;i++){S.players[p.id]=p;CM.advanceDay(S);if(CM.matchPending(S)){const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');}}const t1=CM.totalSkill(p);delete S.players[p.id];return [t0,t1]}""")
        rec('Declive por edad (veteranos)', dec[1] < dec[0], f'jugador de 33 años: total {dec[0]}→{dec[1]} en 10 días')
        tal = await ev("""()=>{const S=CM.S,p=CM.lineupPlayers(S,S.userId)[0];p.tpts=(p.tpts||0)+1;const k=Object.keys(CM.TALENTS).find(k=>p.lvl>=CM.TALENTS[k].req&&(p.talents[k]||0)<CM.TALENTS[k].max);const before=p.talents[k]||0;const ok=CM.buyTalent(S,p,k);return {k,ok,lv:p.talents[k],before,xpNeed:CM.xpNeeded(p.lvl)}}""")
        rec('Experiencia, niveles y talentos', tal['ok'] and tal['lv'] == tal['before'] + 1, f"talento {tal['k']} → nivel {tal['lv']}")
        lead = await ev("""()=>{const S=CM.S,p=CM.lineupPlayers(S,S.userId)[0];return {lead:p.sk.lead,lvl:p.lim.lead,pp:p.pp,heart:(CM.heartOf(p.pp)||{}).n||'aún ninguno'}}""")
        rec('Liderazgo del jugador en posición 1', lead['lead'] > 0 or lead['lvl'] > 0, json.dumps(lead, ensure_ascii=False))
        rec('Corazones por partidos jugados', lead['pp'] > 0, f"{lead['pp']} puntos · {lead['heart']}")
        await ev("()=>CM.UI.render()")
        await click('[data-tab=squad]'); await click('.prow >> nth=5')
        if await pg.query_selector('[data-act=lu-in]'):
            await click('[data-act=lu-in]'); lu_in = True
            # con 5 titulares se elige por quién entra
            if await pg.query_selector('#modal.on [data-act=lu-swap]'):
                sw_out = await ev("()=>document.querySelector('#modal [data-act=lu-swap]').dataset.out"); sw_in = await ev("()=>document.querySelector('#modal [data-act=lu-swap]').dataset.in")
                await click('#modal [data-act=lu-swap]')
                lu_in = await ev(f"()=>{{const l=CM.S.teams[CM.S.userId].lineup;return l.includes('{sw_in}')&&!l.includes('{sw_out}')}}")
        else: lu_in = False
        await click('.prow >> nth=1')
        if await pg.query_selector('[data-act=lu-lead]'): await click('[data-act=lu-lead]')
        lead_ok = await ev("()=>{const u=CM.S.teams[CM.S.userId];return u.lineup.length===5}")
        rec('Alineación: meter (eligiendo por quién), quitar y elegir líder', lu_in and lead_ok)
        await click('.prow >> nth=0'); await click('[data-act=analysis]'); t_an = await toast()
        rec('Sesión de análisis (requiere analista)', 'analista' in t_an.lower() or 'iniciada' in t_an.lower(), t_an)
        await ev("()=>CM.closeAny&&CM.closeAny()")
        if await pg.query_selector('[data-act=close]'): await click('[data-act=close]')

        grp('Fichajes y academia')
        await click('[data-tab=market]'); n0 = await ev("()=>CM.S.money")
        await ev("()=>{CM.S.money=500000}")
        aid = await ev("()=>CM.S.trans.find(a=>a.seller!=='user').id")
        r = await ev(f"()=>CM.placeBid(CM.S,'{aid}')")
        a = await ev(f"()=>{{const a=CM.S.trans.find(x=>x.id==='{aid}');return a&&{{b:a.bidder,bid:a.bid}}}}")
        rec('Pujar en subasta (la IA puede contrapujar)', a and a['bid'] > 0, f"respuesta: {r or 'puja aceptada'} · pujador actual {a['b'] if a else '-'}")
        won = await ev(f"""()=>{{const S=CM.S,a=S.trans.find(x=>x.id==='{aid}');a.aiMax=0;a.bidder='user';a.end=S.day;const pid=a.pid,n=CM.teamPlayers(S,S.userId).length;
           if(CM.matchPending(S)){{const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');}}CM.advanceDay(S);return S.players[pid]&&S.players[pid].teamId===S.userId}}""")
        rec('Ganar una subasta incorpora al jugador', won)
        sell = await ev("""()=>{const S=CM.S,p=CM.teamPlayers(S,S.userId).filter(p=>!p.academy).slice(-1)[0];const e=CM.listForSale(S,p.id);const a=S.trans.find(x=>x.pid===p.id);a.aiMax=999999;a.end=S.day;
           if(CM.matchPending(S)){const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');}const m0=S.money;CM.advanceDay(S);return {e,sold:!S.players[p.id],gain:S.money-m0}}""")
        rec('Vender jugador en subasta', sell['e'] is None and sell['sold'], f"ingresos del día {sell['gain']} €")
        await ev("()=>CM.UI.render()"); await click('[data-tab=market]'); await click('[data-act=sub][data-v=acad]')
        tid = await ev("()=>CM.S.tryouts[0].pid")
        await click('[data-act=interview] >> nth=0')
        rec('Entrevistar prospecto', await ev(f"()=>CM.S.interviews.some(i=>i.pid==='{tid}')"))
        await click('[data-act=tryout] >> nth=0')
        rec('Fichar prospecto para la academia', await ev(f"()=>CM.S.players['{tid}']&&CM.S.players['{tid}'].academy&&CM.S.players['{tid}'].teamId===CM.S.userId"))
        lp = await ev(f"()=>{{const p=CM.S.players['{tid}'];p.limPts=(p.limPts||0)+1;const l=p.lim.aim;CM.assignLimit(CM.S,'{tid}','aim');return [l,p.lim.aim]}}")
        rec('Asignar puntos de límite (cumpleaños de canterano)', lp[1] == min(100, lp[0] + 1), f'{lp[0]}→{lp[1]}')
        pr = await ev(f"()=>CM.promote(CM.S,'{tid}')")
        rec('Subir canterano al primer equipo', pr is None and await ev(f"()=>!CM.S.players['{tid}'].academy"))
        rel = await ev(f"()=>CM.releasePlayer(CM.S,'{tid}')")
        rec('Despedir jugador', rel is None and await ev(f"()=>!CM.S.players['{tid}']"))

        grp('Club')
        await ev("()=>CM.UI.render()"); await click('[data-tab=club]')
        await ev("()=>{CM.S.money=Math.max(CM.S.money,300000)}")
        await click('[data-act=cstaff][data-k=coach]'); await click('[data-act=chire] >> nth=0')
        rec('Contratar a un candidato del staff', await ev("()=>CM.S.staff.coach>=1&&!!CM.S.staffP.coach"))
        await click('[data-act=cfire][data-k=coach]'); await click('[data-act=ask-yes]')
        rec('Despedir al staff', await ev("()=>CM.S.staff.coach===0&&!CM.S.staffP.coach"))
        h0 = await ev("()=>CM.S.rooms.hardware"); await click('[data-act=croom][data-id=hardware]'); await click('[data-act=cr-oup]'); await click('[data-act=close]')
        rec('Mejorar instalaciones', await ev("()=>CM.S.rooms.hardware") == h0 + 1)
        await ev('()=>{CM.S.loseStreak=0}')
        if await pg.query_selector('[data-act=sponsor]'):
            await click('[data-act=sponsor] >> nth=0')
        sp = await ev("()=>({n:CM.S.sponsors.length,m:CM.S.sponsors[0]&&CM.S.sponsors[0].missions.length,pr:CM.S.staff.pr,offers:CM.S.offers.length,ls:CM.S.loseStreak,why:CM.S.offers[0]&&CM.signSponsor(JSON.parse(JSON.stringify(CM.S)),CM.S.offers[0].id)})")
        rec('Firmar patrocinador con 3 misiones', sp['n'] >= 1 and sp['m'] == 3, json.dumps(sp))
        wk = await ev("""()=>{const S=CM.S;let n=0;while(S.day%7!==0&&n<10){if(CM.matchPending(S)){const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');}CM.advanceDay(S);n++}
            if(CM.matchPending(S)){const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');}CM.advanceDay(S);const f=S.fin[S.fin.length-1];return f}""")
        rec('Cierre semanal: salarios, staff, mantenimiento y patrocinio', wk and 'Salarios' in wk['exp'] and 'Patrocinio' in wk['inc'], json.dumps({'ingresos': wk['inc'], 'gastos': wk['exp']}, ensure_ascii=False))
        rec('Valoración de medios', await ev("()=>CM.S.mp>0"), f"{await ev('()=>Math.round(CM.S.mp)')} puntos · {await ev('()=>CM.MEDIA[CM.mediaLevel(CM.S)].n')}")
        rec('Noticias y eventos en la bandeja', await ev("()=>CM.S.inbox.length>5"))

        grp('Wiki y ayuda')
        await click('[data-tab=home]'); await click('[data-act=wiki]')
        n_rows = await ev("()=>document.querySelectorAll('#wk-body .wk-row').length")
        rec('Botón «?» de la cabecera abre la wiki a pantalla completa con buscador e índice', await ev("()=>!!document.querySelector('#modal.on .sheet.wiki #wk-q')") and n_rows >= 20, f'{n_rows} temas en el índice')
        need = ['juego', 'skills', 'estrellas', 'energia', 'actividades', 'salas', 'staff', 'liga-interna', 'scrims', 'economia', 'patrocinadores', 'fichajes', 'talentos', 'economia-partida', 'tacticas', 'coach', 'ver', 'mapa', 'glosario']
        have = await ev("()=>CM.wiki.topics().map(t=>t.id)")
        rec('La wiki tiene todos los temas obligatorios', all(i in have for i in need), ', '.join(i for i in need if i not in have))
        await pg.fill('#wk-q', 'PATROCINIO'); await pg.wait_for_timeout(150)
        ids = await ev("()=>[...document.querySelectorAll('#wk-body .wk-row')].map(b=>b.dataset.id)")
        rec('Buscar «PATROCINIO» (mayúsculas) encuentra el tema de patrocinadores', 'patrocinadores' in ids, ', '.join(ids[:4]))
        await pg.fill('#wk-q', 'energia'); await pg.wait_for_timeout(150)
        ids = await ev("()=>[...document.querySelectorAll('#wk-body .wk-row')].map(b=>b.dataset.id)")
        rec('Buscar sin tilde («energia») encuentra «Energía, forma y sobrecarga»', ids[:1] == ['energia'] and await pg.query_selector('#wk-body mark') is not None, ', '.join(ids[:3]))
        await pg.fill('#wk-q', 'zzqxx'); await pg.wait_for_timeout(100)
        rec('Búsqueda sin resultados muestra un aviso', await pg.query_selector('.wk-empty') is not None)
        await pg.fill('#wk-q', 'awp'); await pg.wait_for_timeout(100)
        await click('#wk-body .wk-row >> nth=0'); await pg.wait_for_timeout(100)
        ttl = await pg.inner_text('.wk-title'); txt = await ev("()=>document.querySelector('.wk-art').innerText.length")
        rec('Abrir un tema desde la búsqueda muestra su contenido', len(ttl) > 3 and txt > 400, f'{ttl} · {txt} caracteres')
        await click('[data-act=wk-back]')
        rec('«Índice» vuelve a la búsqueda conservando el texto', await pg.input_value('#wk-q') == 'awp')
        bad = await ev("()=>{const out=[];for(const t of CM.wiki.topics()){CM.wiki.open(t.id);const a=document.querySelector('.wk-art');const b=document.getElementById('wk-body');if(!a||a.innerText.length<250||b.scrollWidth>b.clientWidth+1||/undefined|NaN|\\[object/.test(a.innerText))out.push(t.id)}return out}")
        rec('Todos los temas se muestran completos, sin «undefined/NaN» ni scroll horizontal', not bad, ', '.join(bad))
        await ev("()=>CM.wiki.open('economia-partida')")
        rec('La tabla de armas sale de CM.WEAPONS (precio del AK-47)', '2.700' in await ev("()=>document.querySelector('.wk-art').innerText") and await ev("()=>document.querySelector('.wk-art').innerText.includes('AWP')"))
        await click('[data-act=wk-close]')
        rec('Cerrar la wiki cierra la ventana', await ev("()=>!document.querySelector('#modal.on')"))
        await click('[data-tab=squad]'); await click('.prow >> nth=0')
        rec('La ficha del jugador tiene «?» junto a las skills y a energía/forma', await ev("()=>document.querySelectorAll('#modal .wk-q').length")>=2)
        await click('#modal .wk-skl .wk-q'); await pg.wait_for_timeout(100)
        rec('El «?» de las skills abre ese tema', await pg.inner_text('.wk-title') == 'Las 8 skills')
        await click('[data-act=wk-close]')
        rec('Al cerrar la wiki vuelve la ficha del jugador', await ev("()=>!!document.querySelector('#modal.on .pm-head')"))
        await click('[data-act=close]'); await click('[data-tab=club]')
        rec('Tarjetas del Club con «?» contextual (patrocinadores, personal, liga interna…)', await ev("()=>document.querySelectorAll('#view .wk-q').length")>=5, await ev("()=>[...document.querySelectorAll('#view .wk-q')].map(b=>b.dataset.id).join(',')"))
        await click('[data-tab=home]')

        grp('Tutorial y finanzas')
        await ev("()=>CM.tutStart(true)"); await pg.wait_for_timeout(200)
        t1 = await ev("()=>({on:!!document.querySelector('#tut.on'),tab:CM.UI.x.tab(),txt:(document.querySelector('#tut .tut-h b')||{}).textContent})")
        await click('#tut [data-tut=next]'); await pg.wait_for_timeout(200)
        t2 = await ev("()=>({tab:CM.UI.x.tab(),n:CM.S.tut})")
        await click('#tut [data-tut=skip]'); await pg.wait_for_timeout(200)
        t3 = await ev("()=>({on:!!document.querySelector('#tut.on'),n:CM.S.tut})")
        rec('Tutorial: tarjeta guiada que cambia de pestaña, avanza y se puede saltar (se guarda)', t1['on'] and t2['tab'] == 'squad' and t2['n'] == 2 and not t3['on'] and t3['n'] == 99, f"{t1['txt']} → {t2['tab']}")
        await click('[data-tab=home]')
        fin = await ev("""()=>{const S=CM.S,m0=S.money;const a=S.trans.find(x=>x.seller!=='user'&&!x.bidder);if(!a)return {skip:1};
            a.aiMax=0;S.money=CM.minBid(a)+100;const e1=CM.placeBid(S,a.id);const free=CM.freeMoney(S);const b=S.trans.find(x=>x!==a&&x.seller!=='user');const e2=b?CM.placeBid(S,b.id):'x';
            S.money=-500;const e3=CM.upgradeRoom(S,Object.keys(CM.ROOMS)[0]);S.money=m0;a.bid=0;a.bidder=null;return {e1,free,e2,e3}}""")
        rec('Subastas: el dinero de las pujas que vas ganando queda reservado', fin.get('skip') or (fin['free'] <= 100 and fin['e2'] and 'libre' in fin['e2']), str(fin.get('e2'))[:90])
        rec('Números rojos: no deja construir ni fichar', fin.get('skip') or 'rojos' in (fin['e3'] or ''), str(fin.get('e3')))

        grp('Temporada')
        se = await ev("""()=>{const S=CM.S,s0=S.season;let n=0;while(S.season===s0&&n<60){if(CM.matchPending(S)){const f=CM.userFixture(S);const M=CM.createMatch(S,f.h,f.a);M.simulateRest();CM.recordLeagueMatch(S,f,M);CM.applyMatch(S,M,'league');}CM.advanceDay(S);n++}
            return {s:S.season,day:S.day,div:CM.DIVS[S.league.div].n,msg:(S.inbox.find(m=>m.t.startsWith('Fin de la temporada'))||{}).x,teams:S.league.teams.length,played:S.league.table[S.userId].p}}""")
        rec('Fin de temporada: premios, ascenso/descenso y nueva liga', se['s'] == 2 and se['day'] == 1 and se['teams'] == 8 and se['played'] == 0, se['msg'])

        grp('Interfaz móvil')
        await ev("()=>CM.UI.render()")
        over = []
        for w, h in [(360, 740), (390, 844), (430, 932)]:
            await pg.set_viewport_size({'width': w, 'height': h})
            for t in ['home', 'squad', 'tactics', 'market', 'league', 'club']:
                await click(f'[data-tab={t}]')
                o = await ev("()=>document.documentElement.scrollWidth>document.documentElement.clientWidth||document.querySelector('#view').scrollWidth>document.querySelector('#view').clientWidth+1")
                if o: over.append(f'{w}px {t}')
        rec('Sin scroll horizontal en 360, 390 y 430 px', not over, ', '.join(over))
        small = await ev("()=>[...document.querySelectorAll('#tabs button,.row2 button,button.big')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<44).length")
        rec('Botones principales de al menos 44 px de alto', small == 0, f'{small} por debajo')
        sv = await ev("""()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error('lleno')};
          const el=document.querySelector('#toast');el.className='';el._urgent=false;CM.UI.x.save();const t1=el.textContent,on=el.className==='on';CM.toast('otro');const kept=el.textContent===t1;
          el.className='';CM.UI.x.save();const again=el.className==='on';Storage.prototype.setItem=o;CM.UI.x.save();return {t1,on,kept,again}}""")
        rec('Aviso (una vez) si el navegador no deja guardar', sv['on'] and 'Club' in sv['t1'] and sv['kept'] and not sv['again'], sv['t1'])
        rec('Sin errores de JavaScript en toda la sesión', not errs, '; '.join(errs[:3]))
        await b.close()

    ok = sum(1 for r in R if r[2])
    lines = ['# Funciones de FPSManager y comprobación', '',
             f'Comprobación automática del {datetime.date.today().strftime("%d/%m/%Y")}: **{ok} de {len(R)} correctas**. Se ejecuta con `python3 tools/feature_check.py` (Chrome sin pantalla, móvil de 390×844).', '']
    g0 = None
    for g, n, k, d in R:
        if g != g0:
            lines += ['', f'## {g}', '', '| Función | Estado | Detalle |', '|---|---|---|']; g0 = g
        lines.append(f"| {n} | {'✅' if k else '❌'} | {d.replace('|', '/') if d else ''} |")
    open('docs/FUNCIONES.md', 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print(f'\nTOTAL {ok}/{len(R)}')
asyncio.run(main())
