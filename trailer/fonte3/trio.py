import json, os, sys, math, glob, subprocess
from functools import lru_cache
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageEnhance
Image.MAX_IMAGE_PIXELS=None
T='/tmp/claude-0/s/292046133791/scratchpad/t3/'; W,H=1920,1080; TOTAL=4296; exp=math.exp; sen=math.sin
AM,VI,CR,VM=(255,201,56),(156,98,255),(245,244,239),(232,70,54)
VOZ=[(0.0,52.4,1.2),(52.7,53.6,0.75),(54.0,58.36,1.7),(58.42,60.1,2.6),(60.5,63.4,2.7),(63.8,81.36,3.2),(81.42,92.8,6.6),(93.0,136.7,6.9),(137.0,148.4,7.1),(149.0,159.7,7.6),(160.2,163.7,8.2)]
B=dict(lb=1)
C=[(0,'amanha',0,.49,dict(lb=1,vhs=1)),(107,'foto78',0,0,dict(lb=1,vhs=1,lento=.10)),(218,'foto78',1,0,dict(lb=1,vhs=1,lento=.04)),
(270,'cNocka',4,1,B),(300,'cNocka',34,0,dict(lb=1,lento=.09,z=.24,foco=(.36,.45),fixo=1)),(388,'mapa',0,1,B),(474,'carta',0,.78,B),(560,'mae',0,1,B),(612,'boom',0,1,B),(632,'estouro',0,1,B),(650,'queda',0,1,B),
(672,'r_praia',4,1,{}),(680,'r_mata',4,1,{}),(688,'r_campina',4,1,{}),(695,'r_sombria',4,1,{}),(703,'r_violeta',4,1,{}),(711,'r_brasa',4,1,{}),(718,'r_areal',4,1,{}),(725,'r_mesas',4,1,{}),(732,'r_serra',4,1,{}),
(742,'capim',28,1,{}),(785,'golpeP',20,1,{}),(798,'mCai',0,1,{}),(856,'emCima',18,1,{}),
(892,'a_gaivota',0,1,{}),(921,'a_iguana',2,1,{}),(938,'a_siri',2,1,{}),(954,'peixes',16,1,dict(z=.34)),(985,'a_veado',0,1,{}),(1002,'a_arara',8,1,{}),(1017,'a_tartaruga',8,1,{}),(1038,'a_graxaim',36,1,{}),
(1103,'a_veado',40,1,{}),(1124,'cLanca',0,1,{}),(1168,'cMachado',0,1,{}),(1197,'cArco',0,1,{}),(1309,'cTira',0,1,{}),(1334,'carga',12,.74,{}),(1358,'dApara',0,1,{}),(1458,'dEsquiva',6,1,{}),(1514,'oOnca',0,1,{}),(1603,None,0,1,{}),
(1605,'rItens',0,1,{}),(1795,'rCriar',0,1,{}),(1968,'itens',0,1,{}),
(2112,'mp_machado',17,1,{}),(2136,'mMina',8,1,{}),(2156,'mCarpir',4,1,{}),(2182,'mPlanta',0,1,{}),(2198,'mCresce',0,1.55,{}),(2228,'mPesca',2,1,{}),(2245,'mCozinha',0,1,{}),(2260,'monta1',0,1,{}),(2309,'pulsoP',20,1,{}),(2328,'vitais',0,1,{}),(2381,'horaW',0,1,{}),
(2394,'v1-fp_vazia',10,.75,dict(vhs=1)),(2448,'praia1',0,1,dict(z=.34)),(2497,'pintada',0,1,{}),(2569,'festa',0,1,{}),
(2658,'geral',0,.75,{}),(2697,'mat_palha',0,1,{}),(2705,'mat_bambu',0,1,{}),(2713,'mat_madeira',0,1,{}),(2722,'mat_pedra',0,1,{}),(2730,'mat_ferro',0,1,{}),(2739,'jipe',0,1,{}),(2764,'barco',0,1,{}),(2787,'plana',0,1,{}),(2828,'a_cabra',10,1,{}),(2850,'mCozinha',0,1,{}),(2872,'cNocka',4,1,{}),(2888,'cPuxa',8,1,{}),(2902,'cSolta',4,1,{}),(2918,'quatro',0,.79,{}),(2996,'raio2',3,1,{}),(3018,'olhos3',0,.9,{}),(3064,'chefe',0,.93,{}),(3108,'convite',0,1,{}),(3190,'telas',0,1,{}),
(3240,'turbL',0,1,B),(3300,'gruta',10,1,B),(3335,'turbP',0,1,B),(3368,'bosque',30,1,B),(3400,'bussola',0,1,B),(3452,'farolraio',0,1,B),(3511,'clarao',14,.62,B),(3594,'navio',0,1,B),(3655,'doChao',8,1,B),(3694,'engole',0,1,B),
(3737,None,0,1,B),(3752,'foto78',0,0,dict(lb=1,lento=.12)),(3795,'foto78',0,0,dict(lb=1,lento=.5,foco=(.35,.42))),(3850,'verso',0,1,B),(3893,'cracha',0,1,B),(3965,'costa',0,.92,B),
(4030,'dial',0,1,B),(4123,'fim',124,1,B),(4213,None,0,1,B)]
REG=dict(r_praia='PRAIA',r_mata='MATA FUNDA',r_campina='CAMPINA DO MEIO',r_sombria='MATA SOMBRIA',r_violeta='BOSQUE VIOLETA',r_brasa='MONTE BRASA',r_areal='AREAL DA SEDE',r_mesas='MESAS VERMELHAS',r_serra='SERRA DO ASSOBIO')
NOM=dict(a_gaivota='Gaivota',a_iguana='Iguana-de-crista',a_siri='Siri-fantasma',peixes='11 tipos de peixe',a_veado='Veado-da-ilha',a_arara='Arara-vermelha',a_tartaruga='Tartaruga-verde',a_graxaim='Graxaim',cLanca='Lança',cMachado='Machado',cArco='Arco e flecha',cTira='Javali',carga='Javali',dApara='Aparar',dEsquiva='Esquivar',oOnca='Onça-da-bruma',a_cabra='Cabra-da-serra',mat_palha='Palha',mat_bambu='Bambu',mat_madeira='Madeira',mat_pedra='Pedra',mat_ferro='Ferro',jipe='Jipe',barco='Barco',plana='Planador')
# ---- texto ----
@lru_cache(None)
def F(n,z): return ImageFont.truetype(T+f'fontes/{n}.ttf',int(z))
lerp=lambda a,b,u:a+(b-a)*u
def sst(a,b,x): u=min(1,max(0,(x-a)/(b-a))); return u*u*(3-2*u)
def cola(im,L,x,y,a=1.):
    m=L.getchannel('A'); a=max(0,min(1,a)); m=m.point(lambda v:int(v*a)) if a<1 else m; im.paste(L.convert('RGB'),(int(x),int(y)),m)
@lru_cache(256)
def tagim(s,z,c):
    f=F('b',z); L=Image.new('RGBA',(int(f.getlength(s)+z*1.7),int(z*1.8))); d=ImageDraw.Draw(L); d.rounded_rectangle((0,0,L.width-1,L.height-1),7,fill=(16,17,20,214)); d.rectangle((0,0,8,L.height),fill=c+(255,)); d.text((z*.9,L.height/2),s,font=f,fill=CR+(255,),anchor='lm'); return L
def tag(im,s,x,y,k=99,z=40,c=AM,dr=0):
    L=tagim(s,z,c); e=exp(-k/1.6); cola(im,L,x-(L.width if dr else 0)+(50 if dr else -50)*e,y,1-e*.9)
@lru_cache(128)
def gig(s,z,c=CR,o=7,f='s'):
    ft=F(f,z); w=int(ft.getlength(s))+90; L=Image.new('RGBA',(w,int(z*1.55))); ImageDraw.Draw(L).text((w/2,L.height/2),s,font=ft,fill=c+(255,),anchor='mm',stroke_width=o,stroke_fill=(10,11,14,255)); return L
def grande(im,s,y,z,k=99,c=CR,o=7,f='s',x=W/2):
    L=gig(s,z,c,o,f); q=1+.5*exp(-k/1.4)
    if q>1.02: L=L.resize((int(L.width*q),int(L.height*q)),Image.BILINEAR)
    cola(im,L,x-L.width/2,y-L.height/2,min(1,.35+k/3))
@lru_cache(4)
def carimbo(s='CORTADO'):
    f=F('s',190); w=int(f.getlength(s))+130; L=Image.new('RGBA',(w,300)); d=ImageDraw.Draw(L); d.rounded_rectangle((8,8,w-9,291),18,outline=VM+(255,),width=16,fill=(20,8,8,120)); d.text((w/2,150),s,font=f,fill=VM+(255,),anchor='mm'); return L.rotate(8,Image.BICUBIC,expand=True)
# ---- legendas ----
PW=json.load(open(T+'voz/tudo.json'))
def filme(t):
    for a,b,d in VOZ:
        if t<=b: return t+d
    return t+VOZ[-1][2]
TI=[filme(w[1]+.01)-.01 for w in PW]; TF=[filme(w[2]-.01)+.01 for w in PW]
PAL=[w[0] for w in PW]; PAL[208]='3D!'; PAL[209]=''; PAL[322]='PC.'; PAL[323]=''; PAL[387]='Caetano'
INI=[0,6,17,20,25,29,30,35,40,46,51,56,59,65,67,72,78,87,92,96,100,103,104,105,106,114,118,120,122,127,130,131,133,137,143,145,147,149,154,156,160,163,169,172,173,178,183,184,190,199,200,202,210,212,214,217,218,219,221,222,223,229,237,244,247,248,255,256,264,265,272,274,277,280,284,286,288,293,295,298,302,306,310,315,318,320,324,330,332,334,338,342,346,349,352,356,364,369,375,380,387,389,395,396,403,408]
G=[(a,(INI+[412])[j+1]-1) for j,a in enumerate(INI)]
@lru_cache(64)
def leg(g,at,cine):
    f=F('b',42 if cine else 74); ws=[(PAL[i],i) for i in range(G[g][0],G[g][1]+1) if PAL[i]]; e=f.getlength(' '); tot=sum(f.getlength(w)+e for w,_ in ws); nl=1 if cine else math.ceil(tot/1500); ln=[[]]; x=0
    for w,i in ws:
        l=f.getlength(w)
        if x+l*.5>tot/nl*1.04 and len(ln)<nl: ln.append([]); x=0
        ln[-1].append((w,i,l)); x+=l+e
    hh=58 if cine else 92; L=Image.new('RGBA',(W,hh*len(ln)+30)); d=ImageDraw.Draw(L)
    for j,q in enumerate(ln):
        x=(W-sum(l+e for *_,l in q)+e)/2
        for w,i,l in q: d.text((x,15+hh*(j+.5)),w,font=f,fill=(AM if i==at else CR)+(255,),anchor='lm',stroke_width=3 if cine else 8,stroke_fill=(8,9,12,255)); x+=l+e
    return L
def legenda(im,n,cine):
    t=n/24; g=max((j for j,(a,b) in enumerate(G) if TI[a]-.05<=t),default=-1)
    if g<0 or t>TF[G[g][1]]+.45: return
    a,b=G[g]; at=max((i for i in range(a,b+1) if TI[i]<=t+.02),default=a); at=at if PAL[at] else at-1; L=leg(g,-1 if cine else at,cine)
    cola(im,L,0,(1011-L.height/2) if cine else 1000-L.height)
# ---- imagens ----
@lru_cache(None)
def pasta(i):
    for p in (f'f/agora-{i}',f'f/{i}',f'q/agora-{i}'):
        fs=sorted(int(os.path.basename(x)[:-4]) for x in glob.glob(T+p+'/[0-9]*.jpg'))
        if fs: return T+p,fs
    print('FALTA',i); return None,[]
@lru_cache(8)
def foto(i,k):
    p,fs=pasta(i)
    if not fs: return Image.new('RGB',(1600,900),(90,10,10))
    return Image.open(f'{p}/{min(fs,key=lambda x:abs(x-k)):04d}.jpg').convert('RGB')
@lru_cache(16)
def fundo(i,k,e=.35): return foto(i,k).resize((240,135)).filter(ImageFilter.GaussianBlur(5)).resize((W,H),Image.BICUBIC).point(lambda v:int(v*e))
def corta(im,x,y,z): w,h=im.size; bw=min(w,h*16/9)/z; bh=bw*9/16; x=max(0,min(x-bw/2,w-bw)); y=max(0,min(y-bh/2,h-bh)); return im.resize((W,H),Image.BICUBIC,box=(x,y,min(w,x+bw),min(h,y+bh)))
def fone(im):
    b=im.resize((240,135)).filter(ImageFilter.GaussianBlur(6)).resize((W,H),Image.BICUBIC).point(lambda v:int(v*.34)); w=1640; h=int(w*im.height/im.width); x,y=(W-w)//2,122; d=ImageDraw.Draw(b); d.rounded_rectangle((x-16,y-16,x+w+15,y+h+15),60,fill=(9,10,12),outline=(96,100,110),width=4); m=Image.new('L',(w,h)); ImageDraw.Draw(m).rounded_rectangle((0,0,w-1,h-1),44,fill=255); b.paste(im.resize((w,h),Image.BICUBIC),(x,y),m); return b
# ---- cartelas ----
KM=18.11320754716981; P=lambda lo,la:((lo+72)*KM,(16-la)*KM-60)
@lru_cache(1)
def mbase():
    im=Image.new('RGB',(W,1140),(13,24,33)); d=ImageDraw.Draw(im)
    for g in range(-70,40,10): d.line((P(g,16),P(g,-48)),fill=(24,38,48),width=2)
    for g in range(-40,20,10): d.line((P(-72,g),P(34,g)),fill=(24,38,48),width=2)
    for p in json.load(open(T+'mapa.json'))['d'].split('Z'):
        if len(p)>9:
            q=[tuple(map(float,v.split(','))) for v in p[1:].split('L')]
            if len(q)>2: d.polygon([(x,y-60) for x,y in q],fill=(52,60,56),outline=(132,140,124))
    return im
def c_mapa(k,N,n):
    im=mbase().copy(); d=ImageDraw.Draw(im); A,Z,Q=P(-38.5,-12.97),P(13.23,-8.84),P(-20.45,-28.0167); M=(lerp(A[0],Z[0],.5),A[1]-30); u=sst(2,58,k)
    for j in range(0,64,2): d.line([(lerp(A[0],Z[0],v/64),lerp(A[1],Z[1],v/64)) for v in (j,j+1)],fill=(150,152,140),width=3)
    q=[((1-v)**2*A[0]+2*v*(1-v)*M[0]+v*v*Q[0],(1-v)**2*A[1]+2*v*(1-v)*M[1]+v*v*Q[1]) for v in [u*j/50 for j in range(51)]]; d.line(q,fill=AM,width=7,joint='curve')
    for (x,y),s,an in ((A,'Salvador','rm'),(Z,'Luanda','lm')): d.ellipse((x-10,y-10,x+10,y+10),fill=CR); d.text((x+(-24 if an=='rm' else 24),y),s,font=F('b',38),fill=CR,anchor=an,stroke_width=4,stroke_fill=(10,14,18))
    x,y=q[-1]
    if k<58: d.ellipse((x-13,y-13,x+13,y+13),fill=AM)
    else:
        for r in (0,9,18):
            m=k-58-r
            if m>0: R=12+m*5; e=max(0,1-m/30); d.ellipse((x-R,y-R,x+R,y+R),outline=tuple(int(c*e) for c in VI),width=5)
        d.ellipse((x-11,y-11,x+11,y+11),fill=VI); d.text((x+34,y+4),"28°01'S  20°27'O",font=F('b',27),fill=(200,180,255),anchor='lm')
    return corta(im,lerp(1020,960,k/N),lerp(480,560,k/N),1.08+.22*k/N)
def c_mae(k,N,n):
    im=fundo('cabine',70,.3).copy(); L=Image.new('RGBA',(430,860)); d=ImageDraw.Draw(L); d.rounded_rectangle((0,0,429,859),58,fill=(8,9,11,255),outline=(70,74,82,255),width=5); e=1-sst(30,46,k); f=lambda c:tuple(int(v*(.06+.94*e)) for v in c)+(255,)
    d.rounded_rectangle((18,18,411,841),44,fill=f((30,38,52))); d.ellipse((135,170,295,330),fill=f((92,112,140))); d.text((215,250),'M',font=F('b',84),fill=f(CR),anchor='mm'); d.text((215,410),'Mãe',font=F('b',72),fill=f(CR),anchor='mm'); d.text((215,482),'chamando'+'.'*(k//5%4) if k<26 else 'sem sinal',font=F('b',32),fill=f((190,200,214) if k<26 else (255,110,90)),anchor='mm'); d.ellipse((165,660,265,760),fill=f((220,60,50)))
    L=L.rotate(5-k*.05,Image.BICUBIC,expand=True); cola(im,L,W/2-L.width/2,H/2-L.height/2+20); return im
def claro(f): a=Image.open(T+'q/'+f+'.png').convert('RGB'); return ImageChops.lighter(a.point(lambda v:min(255,int(v*1.25))),Image.new('RGB',a.size,(28,30,34)))
IT=[('ARCO','puxa mais, bate mais'),('MACHADO DE EMERGÊNCIA','o que veio do avião'),('LANÇA DE FERRO','longe do dente')]
@lru_cache(1)
def mural(): return claro('itens')
@lru_cache(1)
def giros(): return claro('giros')
def c_itens(k,N,n):
    if k<78: u=sst(-14,92,k); x,y=lerp(20,1050,u),lerp(20,740,u); return mural().crop((int(x),int(y),int(x)+W,int(y)+H))
    j=min(2,(k-78)//22); m=(k-78)-22*j; u=1-exp(-m/5); im=Image.new('RGB',(W,H),(28,30,34)); y0=(0,1240,3100)[j]; q=giros().crop((4,y0+18,612,y0+616)).resize((1040,1024),Image.BICUBIC).rotate(lerp(-34,-14,u)-m*.35,Image.BICUBIC,fillcolor=(28,30,34)); z=1.02+.012*m; q=q.resize((int(1040*z),int(1024*z)),Image.BILINEAR); im.paste(q,(int(1340-q.width/2+140*exp(-m/2)),int(470-q.height/2)))
    s,b=IT[j]; pa=s.split(' DE ') if len(s)>16 else [s]; y=400
    for v,p in enumerate(pa): L=gig(('DE ' if v else '')+p,120 if len(p)<9 else 96); cola(im,L,90-40*exp(-m/2),y,min(1,m/3)); y+=120
    cola(im,tagim(b,38,AM),136,y+40,min(1,m/5)); return im
def c_pintada(k,N,n):
    a=np.asarray(foto('mat_madeira',min(20,6+k//5)).resize((1280,720)),dtype=np.float32); r,g,b=a[...,0],a[...,1],a[...,2]; m=np.clip((r-b-14)/26,0,1)*np.clip((r-g*.98)/8,0,1); yy,xx=np.mgrid[0:720,0:1280]; m=m*(np.abs(xx-640)<520); co=np.array([(255,96,176),(86,160,255),(255,212,60)][(k//24)%3],dtype=np.float32)/255; l=np.minimum(255,(r*.5+g*.4+b*.1)*1.9)[...,None]*co; m=m[...,None]*.85
    return Image.fromarray((a*(1-m)+l*m).astype(np.uint8))
FE=['t1/capa1','t1/mochila','t1/criar','t2/construir','t2/estado','t2/mapa','t3/pausa']
@lru_cache(8)
def velho(j): return Image.open(T+'../v2/ui/dep/'+FE[j]+'.jpg').convert('RGB')
def c_festa(k,N,n):
    j=min(6,k*7//N); m=k-j*N/7; im=velho(j); return ImageEnhance.Color(corta(im,im.width/2,im.height/2,1.02+.06*exp(-m/2))).enhance(1.25)
@lru_cache(1)
def bilhete():
    L=Image.new('RGBA',(1500,600)); d=ImageDraw.Draw(L); d.rounded_rectangle((0,0,1499,599),34,fill=(240,236,224,255)); d.rounded_rectangle((0,0,1499,128),34,fill=(24,25,30,255)); d.rectangle((0,90,1499,128),fill=(24,25,30,255)); d.text((50,64),'BETA FECHADO',font=F('s',78),fill=AM+(255,),anchor='lm'); d.text((1452,64),'VOO 417',font=F('b',40),fill=CR+(255,),anchor='rm')
    d.text((50,205),'só para os escolhidos',font=F('b',54),fill=(30,31,36,255),anchor='lm')
    for x,a,b in ((50,'PORTÃO','28'),(330,'ASSENTO','01A'),(680,'Nº','2027')): d.text((x,330),a,font=F('b',30),fill=(120,116,104,255),anchor='lm'); d.text((x,410),b,font=F('b',100),fill=(24,25,30,255),anchor='lm')
    d.text((50,540),'Destino: ilha que não está em nenhum mapa',font=F('b',30),fill=(120,116,104,255),anchor='lm')
    for y in range(140,600,24): d.line((1085,y,1085,y+12),fill=(150,146,134,255),width=4)
    r=np.random.default_rng(417); x=1140
    while x<1440: w=int(r.integers(3,12)); d.rectangle((x,190,x+w,470),fill=(24,25,30,255)); x+=w+int(r.integers(4,11))
    d.text((1290,520),'Celular e PC',font=F('b',34),fill=(24,25,30,255),anchor='mm'); return L
def c_convite(k,N,n):
    im=fundo('olhos3',40,.75).copy(); z=1+.7*exp(-k/2.4)-.03+.05*k/N; L=bilhete().rotate(-5+4*k/N,Image.BICUBIC,expand=True); L=L.resize((int(L.width*z),int(L.height*z)),Image.BILINEAR); cola(im,L,W/2-L.width/2,430-L.height/2,min(1,.3+k/4)); return im
def c_telas(k,N,n):
    im=Image.new('RGB',(W,H),(24,26,31)); d=ImageDraw.Draw(im); u=1-exp(-max(0,k-17)/3) if k>=17 else 0; X=lerp(W+60,760,u)
    if u: d.rounded_rectangle((X,130,X+1010,720),18,fill=(8,9,11),outline=(74,78,86),width=4); im.paste(foto('capim',30+k//2).resize((966,543),Image.BICUBIC),(int(X+22),152)); d.polygon([(X+440,720),(X+570,720),(X+620,810),(X+390,810)],fill=(52,55,62)); tag(im,'PC',X+30,170,k-19,44)
    x=lerp(560,110,sst(15,24,k)); y=330+60*exp(-k/3); d.rounded_rectangle((x,y,x+800,y+392),54,fill=(8,9,11),outline=(96,100,110),width=5); im.paste(foto('mp_machado',17+k//3).resize((730,411),Image.BICUBIC,box=(0,60,1600,840)).crop((0,0,730,356)),(int(x+35),int(y+18))); tag(im,'Celular',x+60,y+40,k,40); return im
def c_bussola(k,N,n):
    im=fundo('bosque',50,.55).copy(); L=Image.new('RGBA',(820,820)); d=ImageDraw.Draw(L); a=340*(sen(k*.09)*1.4+sen(k*.31)*.55)+k*9; d.ellipse((4,4,816,816),fill=(30,28,26,255),outline=(176,140,74,255),width=26); d.ellipse((44,44,776,776),fill=(226,216,190,255),outline=(70,56,34,255),width=4)
    for g in range(0,360,10): r=math.radians(g); q=300 if g%30==0 else 328; d.line((410+sen(r)*q,410-math.cos(r)*q,410+sen(r)*352,410-math.cos(r)*352),fill=(50,42,32,255),width=6 if g%30==0 else 3)
    for g,s in ((0,'N'),(90,'L'),(180,'S'),(270,'O')): r=math.radians(g); d.text((410+sen(r)*250,410-math.cos(r)*250),s,font=F('s',76),fill=(50,42,32,255),anchor='mm')
    A=Image.new('RGBA',(820,820)); e=ImageDraw.Draw(A); e.polygon([(410,120),(444,410),(376,410)],fill=VI+(255,)); e.polygon([(410,700),(444,410),(376,410)],fill=(60,62,70,255)); e.ellipse((384,384,436,436),fill=(176,140,74,255)); S=Image.new('RGBA',(820,820))
    for j in range(3): R=A.rotate(-(a+j*7*(1+sen(k*.31))),Image.BICUBIC); S=Image.alpha_composite(Image.composite(R,Image.new('RGBA',R.size),R.getchannel('A').point(lambda v,j=j:int(v*(.3+.35*j)))),S)
    L=Image.alpha_composite(L,S); cola(im,L,W/2-410+sen(k*2.3)*7,H/2-410+sen(k*3.1)*6); return im
@lru_cache(2)
def papel(s):
    r=np.random.default_rng(s); a=np.zeros((H,W,3),np.float32)+np.array((214,196,160)); m=sum(np.asarray(Image.fromarray((r.random((h,w))*255).astype(np.uint8)).resize((W,H),Image.BICUBIC),dtype=np.float32)*v for h,w,v in ((5,8,.16),(17,30,.10),(270,480,.05),(1080,1920,.05))); a+=(m-46)[...,None]*np.array((.8,.95,1.1)); return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
def c_verso(k,N,n):
    im=papel(3).copy(); d=ImageDraw.Draw(im); t=(38,44,84); d.text((960,330),'Ilha, setembro de 1978',font=F('c',96),fill=t,anchor='mm'); d.text((960,520),'Irene    Noemi    Caetano Brandt',font=F('c',116),fill=t,anchor='mm'); f=F('c',116); x0=960+f.getlength('Irene    Noemi    Caetano Brandt')/2-f.getlength('Caetano Brandt'); d.line((x0+f.getlength('Ca'),580,x0+f.getlength('Caetan'),576),fill=(170,40,36),width=6)
    if k>8: u=min(1,(k-8)/14); d.arc((x0-50,430,x0+f.getlength('Caetano Brandt')+50,625),-120,-120+370*u,fill=(180,36,32),width=9)
    d.text((960,740),'operador de rádio',font=F('c',72),fill=t,anchor='mm'); return corta(im,985,520,1.03+.08*k/N)
def c_cracha(k,N,n):
    im=fundo('carta',30,.3).copy(); L=Image.new('RGBA',(1120,640)); d=ImageDraw.Draw(L); d.rounded_rectangle((0,0,1119,639),30,fill=(236,234,226,255)); d.rounded_rectangle((0,0,1119,110),30,fill=(24,58,84,255)); d.rectangle((0,70,1119,110),fill=(24,58,84,255)); d.text((40,56),'TORRE 3  LUANDA',font=F('b',44),fill=CR+(255,),anchor='lm'); d.rounded_rectangle((520,14,600,34),10,fill=(10,12,14,255))
    L.paste(rosto(),(44,150)); d.text((440,215),'Ethan',font=F('b',86),fill=(24,26,32,255),anchor='lm'); v=TI[395]*24-n
    if v>0: d.rounded_rectangle((436,275,960,365),8,fill=(24,26,32,255))
    else: d.text((440,322),'BRANDT',font=F('b',104),fill=VM+(255,),anchor='lm')
    d.text((440,440),'27 anos, Salvador',font=F('b',38),fill=(84,86,92,255),anchor='lm'); d.text((440,500),'Técnico de torre de rádio',font=F('b',38),fill=(84,86,92,255),anchor='lm')
    q=1+.06*k/N+(.08*exp(v/3) if v<=0 else 0); L=L.rotate(-3+2*k/N,Image.BICUBIC,expand=True).resize((int(1165*q),int(700*q)),Image.BICUBIC); cola(im,L,W/2-L.width/2,H/2-L.height/2); return im
CARA=('cPuxa',15,(745,190,1035,555))
@lru_cache(1)
def rosto(): i,k,b=CARA; im=foto(i,k); e=im.width/1600; return im.resize((350,440),Image.BICUBIC,box=tuple(v*e for v in b))
def c_dial(k,N,n):
    im=Image.new('RGB',(W,H),(14,12,10)); d=ImageDraw.Draw(im); v=28.01+4.2*(1-sst(0,60,k))+(.16*sen(k*.5)*exp(-abs(k-44)/9)); d.rounded_rectangle((180,300,1740,640),26,fill=(58,40,20),outline=(150,116,64),width=8); d.rounded_rectangle((204,324,1716,616),16,fill=(196,146,70))
    for j in range(200,400):
        q=j/10; x=960+(q-v)*270
        if 215<x<1705: g=j%10==0; d.line((x,340,x,430 if g else (400 if j%5==0 else 376)),fill=(52,34,14),width=6 if g else 3); g and d.text((x,500),str(j//10),font=F('b',74),fill=(52,34,14),anchor='mm')
    d.rectangle((955,318,965,622),fill=(214,40,28)); l=Image.new('L',(96,54)); ImageDraw.Draw(l).ellipse((6,4,90,50),fill=255); im=ImageChops.multiply(im,Image.merge('RGB',[l.filter(ImageFilter.GaussianBlur(9)).resize((W,H),Image.BICUBIC).point(lambda x,g=g:int(40*g+x*.84*g)) for g in (1,.94,.84)])); d=ImageDraw.Draw(im)
    d.rounded_rectangle((800,690,1120,810),12,fill=(20,10,4),outline=(90,66,34),width=4); d.text((960,752),f'{v:05.2f}',font=F('b',74),fill=(255,150,40),anchor='mm'); return corta(im,960,540,1.04+.1*k/N)
# ---- acabamento ----
yy,xx=np.mgrid[0:H,0:W]; rr=np.hypot((xx-W/2)/(W/2),(yy-H/2)/(H/2)); VIG=Image.fromarray(np.repeat((255*(1-.34*np.clip((rr-.55)/.85,0,1)**2)).astype(np.uint8)[...,None],3,2)); _r=np.random.default_rng(5); GR=[Image.fromarray(np.repeat(np.clip(_r.normal(128,3.4,(H,W)),0,255).astype(np.uint8)[...,None],3,2)) for _ in range(5)]
def curva(g,s,c=1.07): return [int(min(255,max(0,((v/255-.45)*c+.45)*255*g+s))) for v in range(256)]
LV=curva(1.02,0)+curva(1.01,0)+curva(1,0); LC=curva(.97,-1,1.1)+curva(.99,1,1.1)+curva(1.04,3,1.1); LF=curva(1.06,16,.9)+curva(.98,10,.9)+curva(.80,8,.9)
CL=[(218,VI,.95,9),(612,(255,170,80),.6,5),(632,(255,170,80),.5,5),(1422,CR,.35,4),(2996,(210,220,255),.4,5),(3511,VI,.75,12),(4123,CR,.0,1)]
FD=[(0,18,0),(270,8,0),(1096,0,0),(3240,8,0),(3752,8,0),(4030,8,0)]; FO=[(3190+44,6),(4203,10)]
def ev(i,nome):
    try: return {round(e[0]*24):e[2] for e in json.load(open(pasta(i)[0]+'/eventos.json')) if len(e)>2 and e[1]==nome}
    except Exception as x: return {}
EV={}
def quadro(n):
    j=max(q for q,c in enumerate(C) if c[0]<=n); a,i,k0,v,o=C[j]; fim=C[j+1][0] if j+1<len(C) else TOTAL; k=n-a; N=fim-a; u=k/max(1,N-1); lb=o.get('lb'); f0=k0+k*v
    if i is None: im=Image.new('RGB',(W,H))
    else:
        card='c_'+i in globals(); im=globals()['c_'+i](k,N,n) if card else foto(i,round(f0)); roda=i in('rItens','rCriar'); z=1+o.get('z',0)+o.get('lento',0)*u+(0 if lb or card or roda else .05*exp(-k/2.2)); cx,cy=o.get('foco',(.5,.5)); s=sst(0,1,u) if 'foco' in o and 'fixo' not in o else 1
        if roda: im=fone(im)
        elif z>1.001 or im.size!=(W,H): im=corta(im,lerp(.5,cx,s)*im.width,lerp(.5,cy,s)*im.height,z)
        if i in REG and k<2: im=im.resize((60 if k==0 else 160,H),Image.BOX).resize((W,H),Image.BILINEAR)
        if not card and not roda:
            if o.get('vhs'): im=ImageEnhance.Color(im).enhance(.5).point(LF); im=im.resize((960,540),Image.BILINEAR).resize((W,H),Image.BILINEAR)
            else: im=ImageEnhance.Color(im).enhance(.95 if lb else 1.12).point(LC if lb else LV)
        if i=='farolraio':
            im=im.point(lambda v:int(255*(v/255)**.68)); m=n-TI[346]*24; e=min(1,max(0,m/8)); q=sst(0,1,(f0-20)/30); X,Y=lerp(.527,.519,q)*480,lerp(.361,.367,q)*270
            if e>0:
                g=Image.new('L',(480,270)); d=ImageDraw.Draw(g)
                for ph in (0,math.pi): a=m*.085+.5+ph; c=math.cos(a); l=140+520*abs(c); h=8+30*(1-abs(c)); sg=1 if c>0 else -1; d.polygon([(X,Y-1.5),(X+sg*l,Y+22*sen(a)-h),(X+sg*l,Y+22*sen(a)+h),(X,Y+1.5)],fill=int(200*e))
                R=9+9*abs(sen(m*.085+.5)); d.ellipse((X-R,Y-R,X+R,Y+R),fill=int(255*e)); vy,vx=np.mgrid[0:270,0:480]; g=Image.fromarray((np.asarray(g.filter(ImageFilter.GaussianBlur(2.6)),dtype=np.float32)*np.clip(1.15*np.exp(-np.hypot(vx-X,vy-Y)/105)-.03,0,1)).astype(np.uint8)).resize((W,H),Image.BICUBIC); im=ImageChops.screen(im,Image.merge('RGB',[g.point(lambda v,c=c:int(v*c)) for c in (1,.92,.74)]))
        if i=='chefe':
            m=im.convert('L').point(lambda v:max(0,min(255,(v-120)*4))); h=m.resize((240,135)).filter(ImageFilter.GaussianBlur(9)).resize((W,H),Image.BICUBIC); im=ImageChops.multiply(im,Image.new('RGB',(W,H),(150,140,190))); im=ImageChops.screen(im,Image.merge('RGB',[h.point(lambda v,c=c:int(v*c/255*(.95+.25*sen(k*.5)))) for c in VI])); im.paste((5,4,9),(0,0),m.filter(ImageFilter.MaxFilter(5))); q=math.tan(math.radians(21.14))/math.tan(math.radians(22-2.5*f0/58)); e=min(1,max(0,(k-9)/5))
            if e>0:
                g=Image.new('L',(W,H)); d=ImageDraw.Draw(g)
                for ex,ey in ((.4335,.418),(.4455,.409)): X,Y=(.5+(ex-.5)*q)*W,(.5+(ey-.5)*q)*H; d.ellipse((X-7,Y-5,X+7,Y+5),fill=int(255*e))
                h=g.resize((480,270)).filter(ImageFilter.GaussianBlur(4)).resize((W,H),Image.BICUBIC); im=ImageChops.add(ImageChops.add(im,Image.merge('RGB',[h.point(lambda v,c=c:min(255,int(v*c*3))) for c in (.8,.45,1)])),Image.merge('RGB',(g,g,g)))
        if not roda: im=ImageChops.multiply(im,VIG); im=ImageChops.add(im,GR[n%5],1,-128)
        if o.get('vhs'): im=ImageChops.offset(im,int(3*sen(n*2.7)),int(2*sen(n*1.9))); im=ImageEnhance.Brightness(im).enhance(1+.05*sen(n*3.7)); d=ImageDraw.Draw(im); x=int(960+700*sen(n//7*2.1)); n%5<3 and d.line((x,0,x+4,H),fill=(200,190,160),width=1)
    for q,c,s,t in CL:
        if 0<=n-q<t*4 and s: im=Image.blend(im,Image.new('RGB',(W,H),c),s*exp(-(n-q)/t))
    for q,t,_ in FD:
        if 0<=n-q<t: im=im.point(lambda v:int(v*(n-q)/t))
    for q,t in FO:
        if 0<=n-q<t: im=im.point(lambda v:int(v*(1-(n-q+1)/t)))
    d=ImageDraw.Draw(im)
    if lb: d.rectangle((0,0,W,137),fill=0); d.rectangle((0,H-138,W,H),fill=0)
    # rótulos
    if i in REG: grande(im,REG[i],520,150,k)
    if i in NOM and n<2697 or i in('a_cabra',): tag(im,NOM[i],70,70,k)
    if 2697<=n<2828: grande(im,NOM[i].upper(),470 if n<2739 else 200,140,k)
    if 24<=n<107: s='Setembro de 1978'[:(n-24)//2]; d.text((150,860),s,font=F('b',46),fill=(255,236,190),stroke_width=4,stroke_fill=(20,16,10))
    if 270<=n<388:
        t=n/24; y=265
        for w,s,z,ft in ((24,'ETHAN',150,'s'),(25,'27 anos',54,'b'),(29,'Salvador, Bahia',54,'b'),(30,'técnico de torre de rádio',54,'b')):
            m=(t-TI[w])*24
            if m>0: L=gig(s,z,AM if ft=='s' else CR,5,ft); cola(im,L,70-40*exp(-m/2),y-L.height/2,min(1,m/4))
            y+=135 if ft=='s' else 74
    if i=='cArco':
        q=EV.setdefault('f',ev(i,'forca')); w=q.get(round(f0),0); w=w[0] if isinstance(w,list) else w
        if w: R=62-14*w; d.arc((960-R,540-R,960+R,540+R),0,360,fill=(20,20,24),width=9); d.arc((960-R,540-R,960+R,540+R),-90,-90+360*min(1,w),fill=AM if w>=.98 else CR,width=6)
    if i in('rItens','rCriar'):
        t=n/24; p=[(TI[160],'Segure'),(TI[169],'Deslize'),(TI[172],'Solte')] if i=='rItens' else [(TI[183],'Segure'),(TI[190],'Deslize'),(TI[199],'Solte')]; at=sum(t>=x-.1 for x,_ in p)-1; x=600
        for q,(_,s) in enumerate(p): f=F('b',40); w=250; d.rounded_rectangle((x,40,x+w-16,104),32,fill=AM if q==at else (22,24,28)); d.text((x+(w-16)/2,73),s,font=f,fill=(20,20,22) if q==at else (150,152,150),anchor='mm'); x+=w
    for q,e in((2481,2497),(2547,2569),(2631,2658)):
        if q<=n<e: L=carimbo(); z=1+1.1*exp(-(n-q)/1.3); L=L.resize((int(L.width*z),int(L.height*z)),Image.BILINEAR) if z>1.02 else L; cola(im,L,W/2-L.width/2,430-L.height/2,min(1,.4+(n-q)/3))
    if i=='pintada': tag(im,'Conceito',W-70,70,k,34,VI,1)
    if i=='festa': tag(im,'Menu antigo',W-70,70,k,34,VI,1)
    if i in('v1-fp_vazia','praia1'): tag(im,'Primeira ideia',W-70,70,k,34,VI,1)
    if i=='geral': grande(im,'PRÓXIMA',430,170,k,AM); grande(im,'ATUALIZAÇÃO',610,170,k-3 if k>3 else 0)
    if 2697<=n<3190: tag(im,'Em desenvolvimento',W-60,60,n-2697,34,AM,1)
    if i=='quatro':
        q=EV.setdefault('n',ev(i,'nomes')); w=q.get(min(q,key=lambda x:abs(x-f0))) if q else []
        for (x,y),s in zip(w,('Ethan','Jogador 2','Jogador 3','Jogador 4')): f=F('b',30); l=f.getlength(s)/2+16; d.rounded_rectangle((x-l,y-62,x+l,y-18),8,fill=(16,17,20)); d.text((x,y-40),s,font=f,fill=AM if s=='Ethan' else CR,anchor='mm')
    if i=='farolraio' and k<50: tag(im,'Janeiro de 1979',150,190,k,44,VI)
    if n>=4215: m=n-4215; grande(im,'ISLAND SURVIVAL 3D',480,178,m+1); m>14 and grande(im,'Celular e PC',640,56,m-14,AM,3,'b'); m>30 and grande(im,'em breve',730,44,m-30,(190,186,176),2,'b')
    if n<4205: legenda(im,n,bool(lb))
    return im
if __name__=='__main__':
    if sys.argv[1]=='-v':
        q=[int(x) for x in sys.argv[2].split(',')]; c=int(sys.argv[4]); w=320; S=Image.new('RGB',(w*c,180*math.ceil(len(q)/c)))
        for j,n in enumerate(q): im=quadro(n).resize((w,180),Image.LANCZOS); ImageDraw.Draw(im).text((4,2),str(n),fill=(255,255,0)); S.paste(im,(j%c*w,j//c*180))
        S.save(sys.argv[3],quality=84)
    else:
        a,b=int(sys.argv[1]),int(sys.argv[2]); p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1920x1080','-r','24','-i','-','-c:v','libx264','-preset','ultrafast','-crf','9','-pix_fmt','yuv420p',T+f'hd/{a:05d}.mkv'],stdin=subprocess.PIPE)
        for n in range(a,b): p.stdin.write(quadro(n).tobytes())
        p.stdin.close(); p.wait(); print('ok',a,b)
