import subprocess, os, sys, json
from PIL import Image, ImageDraw, ImageFont, ImageFilter
SP=sys.argv[1]; OUT=sys.argv[2]; os.makedirs(OUT,exist_ok=True)
LANG=os.environ.get('REEL_LANG','es')  # REEL_LANG=en: textos en inglés y vídeos *_en de capture.py
TX={'es':('Manager táctico 5 contra 5','Beta abierta: 13 de enero','Gratis en el navegador · móvil y PC','Síguenos','Comenta','Enlace en el perfil'),
    'en':('5v5 tactical manager','Open beta: January 13','Free in your browser · mobile & PC','Follow','Comment','Link in bio')}[LANG]
W,H,FPS=1080,1920,30
BG=(15,18,24); GOLD=(240,182,72); WHITE=(245,247,250); MUTED=(160,170,185)
FB='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'; FR='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def font(s,b=True): return ImageFont.truetype(FB if b else FR,s)
def run(a): subprocess.run(a,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
def wrap(d,t,f,maxw):
    words=t.split(); lines=[]; cur=''
    for w in words:
        x=(cur+' '+w).strip()
        if d.textlength(x,font=f)<=maxw: cur=x
        else: lines.append(cur); cur=w
    lines.append(cur); return lines
def caption(path,big,small=None,accent=False):
    im=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(im)
    fs=font(46,False)
    for sz in (84,78,72,66,60):
        fb=font(sz); L=sum((wrap(d,part,fb,W-160) for part in big.split('\n')),[])
        if len(L)<=2: break
    S=wrap(d,small,fs,W-160) if small else []
    hb=len(L)*96; hs=len(S)*60; bh=hb+hs+70+(16 if S else 0)
    y0=1580-bh//2
    d.rounded_rectangle((50,y0,W-50,y0+bh),radius=36,fill=(10,12,18,225),outline=GOLD if accent else (255,255,255,40),width=5 if accent else 2)
    y=y0+35
    for l in L:
        tw=d.textlength(l,font=fb); d.text(((W-tw)/2,y),l,font=fb,fill=GOLD if accent else WHITE); y+=96
    y+=16
    for l in S:
        tw=d.textlength(l,font=fs); d.text(((W-tw)/2,y),l,font=fs,fill=MUTED if not accent else WHITE); y+=60
    im.save(path)
def segment(src,ss,dur,layout,out):
    if layout=='crop':  # mapa grande arriba, banda limpia abajo para los textos
        vf=f"crop=900:1020:0:0,scale={W}:1224,pad={W}:{H}:0:50:color=0x0f1218,fps={FPS},format=yuv420p"
    else:
        vf=f"scale={W}:{H},fps={FPS},format=yuv420p"
    run(['ffmpeg','-y','-ss',str(ss),'-t',str(dur),'-i',src,'-vf',vf,'-an','-c:v','libx264','-preset','veryfast','-crf','20',out])
def endcard(out,question):
    fr=os.path.join(SP,'end'); os.makedirs(fr,exist_ok=True)
    logo=Image.open('/home/user/Fpsmanager/src/icons/icon-512.png').convert('RGBA').resize((300,300))
    N=int(3.6*FPS)
    for i in range(N):
        t=i/FPS; im=Image.new('RGB',(W,H),BG); d=ImageDraw.Draw(im)
        for r in range(0,900,6): d.ellipse((W/2-r,700-r,W/2+r,700+r),outline=(18+int(10*(1-r/900)),22+int(14*(1-r/900)),32+int(10*(1-r/900))))
        a=min(1,t/0.35)
        im.paste(logo,(W//2-150,330+int(40*(1-a))),logo)
        def ctext(s,y,f,c): tw=d.textlength(s,font=f); d.text(((W-tw)/2,y),s,font=f,fill=c)
        qf=66
        while d.textlength(question,font=font(qf))>W-100: qf-=2
        ctext(question,140,font(qf),WHITE)
        f=font(110); t1,t2='FPS','Manager'; w1=d.textlength(t1,font=f); w2=d.textlength(t2,font=f); x=(W-w1-w2)/2
        d.text((x,690),t1,font=f,fill=WHITE); d.text((x+w1,690),t2,font=f,fill=GOLD)
        ctext(TX[0],830,font(48,False),MUTED)
        ctext(TX[1],920,font(60),GOLD)
        ctext(TX[2],1000,font(44,False),WHITE)
        def button(cx,label,press_t,filled_col):
            p=t>=press_t; k=1.0
            if press_t<=t<press_t+0.18: k=0.9
            bw,bh=int(400*k),int(130*k); x0,y0=cx-bw//2,1250-bh//2
            fill=filled_col if p else (0,0,0)
            d.rounded_rectangle((x0,y0,x0+bw,y0+bh),radius=bh//2,fill=fill,outline=filled_col,width=6)
            ff=font(int(56*k)); tw=d.textlength(label,font=ff); d.text((cx-tw/2,1250-int(34*k)),label,font=ff,fill=BG if p else filled_col)
            if press_t-0.25<=t<press_t+0.3:  # dedo
                fx,fy=cx+90,1290+int(40*max(0,press_t-t)*4)
                d.ellipse((fx-34,fy-34,fx+34,fy+34),fill=(255,255,255),outline=(0,0,0),width=4)
        button(W//2-230,TX[3],1.1,GOLD); button(W//2+230,TX[4],1.9,WHITE)
        ctext(TX[5],1460,font(42,False),MUTED)
        im.save(os.path.join(fr,f'{i:04d}.png'))
    run(['ffmpeg','-y','-framerate',str(FPS),'-i',os.path.join(fr,'%04d.png'),'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p',out])
def reel(name,segs,caps,question):
    parts=[]
    for i,(src,ss,dur,lay) in enumerate(segs):
        p=os.path.join(SP,f'{name}_s{i}.mp4'); segment(os.path.join(SP,src),ss,dur,lay,p); parts.append(p)
    body=os.path.join(SP,f'{name}_body.mp4')
    lst=os.path.join(SP,f'{name}.txt'); open(lst,'w').write(''.join(f"file '{p}'\n" for p in parts))
    run(['ffmpeg','-y','-f','concat','-safe','0','-i',lst,'-c','copy',body])
    # textos
    inputs=['-i',body]; flt=[]; last='0:v'
    for j,(a,b,big,small,acc) in enumerate(caps):
        cp=os.path.join(SP,f'{name}_c{j}.png'); caption(cp,big,small,acc); inputs+=['-i',cp]
        flt.append(f"[{last}][{j+1}:v]overlay=0:0:enable='between(t,{a},{b})'[v{j}]"); last=f'v{j}'
    capd=os.path.join(SP,f'{name}_cap.mp4')
    run(['ffmpeg','-y']+inputs+['-filter_complex',';'.join(flt),'-map',f'[{last}]','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p',capd])
    end=os.path.join(SP,f'{name}_end.mp4'); endcard(end,question)
    lst2=os.path.join(SP,f'{name}_2.txt'); open(lst2,'w').write(f"file '{capd}'\nfile '{end}'\n")
    silent=os.path.join(SP,f'{name}_silent.mp4')
    run(['ffmpeg','-y','-f','concat','-safe','0','-i',lst2,'-c','copy',silent])
    # pista de audio muda (algunas redes rechazan vídeos sin audio)
    out=os.path.join(OUT,f'{name}.mp4')
    run(['ffmpeg','-y','-i',silent,'-f','lavfi','-i','anullsrc=r=44100:cl=stereo','-shortest','-c:v','copy','-c:a','aac','-b:a','96k','-movflags','+faststart',out])
    print(name, subprocess.run(['ffprobe','-v','error','-show_entries','format=duration,size','-of','csv=p=0',out],capture_output=True,text=True).stdout.strip())
R={
 'fpsm-beta-partido':( [('match.mp4',5,16,'crop')],
   [(0,3,'Tú no disparas.','Tú das las órdenes.',False),(3,7,'Manager táctico\n5 contra 5',None,False),(7,11,'Ficha, entrena y\ndiseña las jugadas',None,False),(11,16,'BETA ABIERTA\n13 DE ENERO','Gratis en el navegador, en móvil y PC',True)],
   '¿Te apuntas a la beta?'),
 'fpsm-beta-tactica':( [('editor.mp4',5.0,3.0,'crop'),('editor.mp4',8.2,11.6,'crop')],
   [(0,3,'Dibuja tu jugada\npunto a punto',None,False),(3,7,'Pruébala\nal momento',None,False),(7,10.6,'Tus 5 jugadores\nla ejecutan',None,False),(10.6,14.6,'BETA ABIERTA\n13 DE ENERO','Gratis en el navegador',True)],
   '¿Qué jugada harías tú?'),
 'fpsm-beta-club':( [('club.mp4',2.8,3,'full'),('club.mp4',6,3,'full'),('club.mp4',10,3,'full'),('club.mp4',14.5,1.7,'full'),('club.mp4',16.3,3.6,'full'),('match.mp4',24,4,'crop')],
   [(0,3,'Lleva tu club de\nHierro a Máster',None,False),(3,6,'Cada jugador,\nsu ficha','Skills, energía, forma y trayectoria',False),(6,9,'Ficha en\nsubastas',None,False),(9,10.7,'Construye tus\ninstalaciones',None,False),(10.7,14.3,'Ligas online\ncada noche','Contra otros mánagers',False),(14.3,18.3,'BETA ABIERTA\n13 DE ENERO','Gratis en el navegador',True)],
   '¿Hasta qué división llegarías?'),
}
R_EN={
 'fpsm-beta-partido-en':( [('match_en.mp4',5,16,'crop')],
   [(0,3,"You don't shoot.",'You give the orders.',False),(3,7,'5v5 tactical\nmanager',None,False),(7,11,'Sign players, train\nand draw the plays',None,False),(11,16,'OPEN BETA\nJANUARY 13','Free in your browser, on mobile and PC',True)],
   'Joining the beta?'),
 'fpsm-beta-tactica-en':( [('editor_en.mp4',5.0,3.0,'crop'),('editor_en.mp4',8.2,11.6,'crop')],
   [(0,3,'Draw your play\nwaypoint by waypoint',None,False),(3,7,'Test it\ninstantly',None,False),(7,10.6,'Your 5 players\nrun it',None,False),(10.6,14.6,'OPEN BETA\nJANUARY 13','Free in your browser',True)],
   'What play would you call?'),
 'fpsm-beta-club-en':( [('club_en.mp4',2.4,3,'full'),('club_en.mp4',6.5,3,'full'),('club_en.mp4',11.8,3,'full'),('club_en.mp4',15.5,1.5,'full'),('club_en.mp4',16.8,3.2,'full'),('match_en.mp4',24,4,'crop')],
   [(0,3,'Take your club from\nIron to Master',None,False),(3,6,'Every player has\na profile','Skills, energy, form and career',False),(6,9,'Sign players\nat auction',None,False),(9,10.5,'Build your\nfacilities',None,False),(10.5,13.7,'Online leagues\nevery night','Against other managers',False),(13.7,17.7,'OPEN BETA\nJANUARY 13','Free in your browser',True)],
   'How far would you climb?'),
}
if LANG=='en': R=R_EN
only=sys.argv[3:] or list(R)
for k in only: reel(k,*R[k])
