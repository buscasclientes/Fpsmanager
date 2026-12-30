import sys, os, pathlib, shutil
sys.path.insert(0,'/home/user/Fpsmanager/tools')
from browser_path import chrome_path
from playwright.sync_api import sync_playwright
SP=sys.argv[1]; URL=pathlib.Path('/home/user/Fpsmanager/dist/index.html').as_uri()
VW,VH=450,800
def ctx(b,name):
    d=os.path.join(SP,'rec',name); shutil.rmtree(d,ignore_errors=True)
    c=b.new_context(viewport={'width':VW,'height':VH},device_scale_factor=2,has_touch=True,is_mobile=True)
    os.makedirs(d,exist_ok=True); c._fdir=d
    return c
def newgame(pg):
    pg.goto(URL); pg.wait_for_timeout(600)
    pg.fill('#ng-name','Los Invencibles del Norte'); pg.fill('#ng-tag','INV'); pg.click('[data-act=newgame]'); pg.wait_for_timeout(500)
    while pg.locator('#modal.on [data-act=close]').count(): pg.locator('#modal.on [data-act=close]').first.click(); pg.wait_for_timeout(200)
which=sys.argv[2]; LANG=sys.argv[3] if len(sys.argv)>3 else 'es'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=chrome_path())
    c=ctx(b,which+('_'+LANG if LANG!='es' else ''))
    if LANG!='es': c.add_init_script("localStorage.setItem('fpsmanager_lang','%s')"%LANG)
    pg=c.new_page()
    import base64, time
    frames=[]; cdp=c.new_cdp_session(pg)
    def onf(e):
        cdp.send('Page.screencastFrameAck',{'sessionId':e['sessionId']})
        fn=os.path.join(c._fdir,'%05d.jpg'%len(frames)); open(fn,'wb').write(base64.b64decode(e['data'])); frames.append((fn,time.time()))
    cdp.on('Page.screencastFrame',onf)
    cdp.send('Page.startScreencast',{'format':'jpeg','quality':92,'maxWidth':900,'maxHeight':1600,'everyNthFrame':1})
    T0=time.time()
    newgame(pg)
    t0=None
    if which=='match':
        pg.click('[data-tab=home]'); pg.click('[data-act=advance]'); pg.wait_for_timeout(800)
        while pg.locator('#modal.on [data-act=close]').count(): pg.locator('#modal.on [data-act=close]').first.click(); pg.wait_for_timeout(200)
        pg.click('[data-act=play][data-mode=live]'); pg.wait_for_timeout(45000)
    elif which=='editor':
        pg.click('[data-tab=tactics]'); pg.wait_for_timeout(800)
        pg.get_by_text('Borgo',exact=True).first.click(); pg.wait_for_timeout(1200)
        pg.click('[data-act=pedit] >> nth=1'); pg.wait_for_timeout(2500)
        v=pg.locator('text=Ver' if LANG=='es' else 'text=Watch').first
        if v.count(): v.click()
        pg.wait_for_timeout(12000)
    elif which=='club':
        pg.click('[data-tab=squad]'); pg.wait_for_timeout(1800)
        pg.click('.prow >> nth=0'); pg.wait_for_timeout(1800)
        for i in range(4): pg.evaluate("document.querySelector('.sheet').scrollBy({top:260,behavior:'smooth'})"); pg.wait_for_timeout(900)
        pg.click('[data-act=close]'); pg.wait_for_timeout(500)
        pg.click('[data-tab=market]'); pg.wait_for_timeout(2500)
        pg.mouse.wheel(0,400); pg.wait_for_timeout(1500)
        pg.click('[data-tab=club]'); pg.wait_for_timeout(1000)
        pg.evaluate("document.getElementById('on-card')&&document.getElementById('on-card').scrollIntoView({behavior:'smooth',block:'center'})"); pg.wait_for_timeout(3000)
    pg.wait_for_timeout(300); cdp.send('Page.stopScreencast'); T1=time.time()
    # vídeo a 30 fps: cada fotograma dura hasta el siguiente
    lst=os.path.join(c._fdir,'list.txt')
    with open(lst,'w') as f:
        for i,(fn,t) in enumerate(frames):
            nxt=frames[i+1][1] if i+1<len(frames) else T1
            f.write("file '%s'\nduration %.4f\n"%(fn,max(0.001,nxt-t)))
        f.write("file '%s'\n"%frames[-1][0])
    import subprocess
    subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',lst,'-vf','fps=30,scale=900:1600,format=yuv420p','-c:v','libx264','-crf','16','-preset','veryfast',os.path.join(SP,which+('_'+LANG if LANG!='es' else '')+'.mp4')],check=True)
    print('frames',len(frames),'t0',round(frames[0][1]-T0,2))
    c.close(); b.close()
print('ok',which)
