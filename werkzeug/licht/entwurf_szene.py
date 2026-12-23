import sys; sys.path.insert(0,'/home/claude/p9')
from kit import *
import cv2
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
ARG=dict(a.split('=') for a in sys.argv[1:] if '=' in a); CAM=ARG.get('cam','aussen'); ZEIT=ARG.get('zeit','abend'); INNEN=CAM in ('foyer','holz')
NACHT=ZEIT=='abend'
W,BK,F1,F2,NB=8.4,28.5,14.2,20.5,5.5; TX,TR,TH=-3.5,5.85,14.6; L1,L2,LR=3.6,7.2,10.8
# ---------- Materialien
def m_holz(nt,b,achse='z',c=('#20150e','#4d3727','#6d5039','#8a6c50'),grau='#857a6e',brett=.17,lang=2.6):
    """Altholz: einzelne Bretter, Jahresringe, Fasern, Äste, Risse, Nagellöcher"""
    n=N(nt); nw=nt.nodes.new; L=nt.links.new
    def ma(op,x,y=None,cl=False):
        m=nw('ShaderNodeMath'); m.operation=op; m.use_clamp=cl
        for q,v in ((0,x),(1,y)):
            if v is None: continue
            if isinstance(v,(int,float)): m.inputs[q].default_value=v
            else: L(v,m.inputs[q])
        return m.outputs[0]
    def comb(x,y,z):
        m=nw('ShaderNodeCombineXYZ')
        for q,v in enumerate((x,y,z)):
            if isinstance(v,(int,float)): m.inputs[q].default_value=v
            else: L(v,m.inputs[q])
        return m.outputs[0]
    s=nw('ShaderNodeSeparateXYZ'); L(n.obj,s.inputs[0]); X,Y,Z=s.outputs
    l,u,q={'z':(Z,ma('ADD',X,Y),ma('SUBTRACT',X,Y)),'x':(X,ma('ADD',Y,Z),ma('SUBTRACT',Y,Z)),'y':(Y,ma('ADD',X,Z),ma('SUBTRACT',X,Z))}[achse]
    ge=nw('ShaderNodeNewGeometry').outputs['Random Per Island']
    br=nw('ShaderNodeTexBrick'); L(comb(ma('ADD',l,ma('MULTIPLY',ge,7.3)),u,0),br.inputs[0]); br.offset=.37; br.offset_frequency=2; br.inputs['Scale'].default_value=1; br.inputs['Brick Width'].default_value=lang; br.inputs['Row Height'].default_value=brett; br.inputs['Mortar Size'].default_value=.0028; br.inputs['Mortar Smooth'].default_value=.3; br.inputs['Color1'].default_value=(0,0,0,1); br.inputs['Color2'].default_value=(1,1,1,1); br.inputs['Mortar'].default_value=(.5,.5,.5,1)
    idn=ma('FRACT',ma('ADD',br.outputs[0],ma('MULTIPLY',ge,3.7))); off=ma('MULTIPLY',idn,61)
    # Äste: gestreckte Zellen, verbiegen die Jahresringe
    kv=comb(ma('ADD',ma('MULTIPLY',l,1.15),off),ma('MULTIPLY',u,5.2),off); kd=n.vor(kv,1.0,'Distance'); ast=n.ramp(kd,[(.05,1.0),(.16,.4),(.36,0.0)])
    wv=comb(ma('ADD',ma('MULTIPLY',l,.55),off),ma('MULTIPLY',u,3.2),off); wo=n.noise(wv,1.6,4,.55,.8)
    ring=ma('ADD',ma('ADD',ma('MULTIPLY',u,9),ma('MULTIPLY',wo,7.5)),ma('MULTIPLY',ast,2.4)); rg=ma('ADD',ma('MULTIPLY',ma('SINE',ma('MULTIPLY',ring,6.283)),.5),.5); rg=n.ramp(rg,[(0,0.0),(.62,.35),(.93,1.0),(1,.75)])
    fa=n.noise(comb(ma('ADD',ma('MULTIPLY',l,2.2),off),ma('MULTIPLY',u,120),ma('MULTIPLY',q,120)),1,5,.7); fb=n.noise(comb(ma('ADD',ma('MULTIPLY',l,.8),off),ma('MULTIPLY',u,26),ma('MULTIPLY',q,26)),1,5,.6,.3)
    grund=n.ramp(idn,[(0,c[1]),(.3,c[2]),(.55,c[1]),(.78,c[3]),(1,c[2])]); wet=n.ramp(n.noise(comb(ma('ADD',ma('MULTIPLY',l,.4),off),ma('MULTIPLY',u,2),0),2.0,5,.65),[(.4,0.0),(.68,.72)]); col=n.mix(wet,grund,grau)
    col=n.mix(.62,col,n.ramp(rg,[(0,1.18),(1,.42)]),'MULTIPLY'); col=n.mix(.6,col,n.ramp(fa,[(.3,.5),(.68,1.3)]),'MULTIPLY'); col=n.mix(.45,col,n.ramp(fb,[(.3,.55),(.7,1.3)]),'MULTIPLY')
    col=n.mix(n.ramp(ast,[(.3,0.0),(.9,.92)]),col,c[0])
    ri=n.noise(comb(ma('ADD',ma('MULTIPLY',l,.9),off),ma('MULTIPLY',u,42),off),1,2,.5); riss=n.ramp(ri,[(.275,1.0),(.31,0.0)]); col=n.mix(n.mix(1,riss,.9,'MULTIPLY'),col,'#0d0806')
    nv=comb(ma('ADD',ma('MULTIPLY',l,.77),off),ma('MULTIPLY',u,1/brett),0); nd=n.vor(nv,1.0,'Distance'); nag=n.ramp(nd,[(.028,1.0),(.05,0.0)]); col=n.mix(nag,col,'#080504')
    col=n.mix(br.outputs[1],col,'#0f0906'); L(col,b.inputs['Base Color'])
    h=ma('SUBTRACT',ma('ADD',ma('MULTIPLY',fa,.5),ma('MULTIPLY',fb,.5)),ma('ADD',ma('MULTIPLY',riss,1.6),ma('MULTIPLY',br.outputs[1],1.8))); h=ma('SUBTRACT',h,ma('MULTIPLY',rg,.35)); h=ma('ADD',h,ma('MULTIPLY',idn,.5)); n.bump(h,b,.8,.004)
    L(n.ramp(fb,[(.25,.72),(.8,.5)]),b.inputs['Roughness'])
def m_terr(nt,b):
    n=N(nt); col='#cfc9bf'
    base=n.mix(.35,col,n.ramp(n.noise(n.obj,.5,3),[(.3,'#c3bcb0'),(.7,'#ddd8cf')]))
    for sc,seed,thr,cs in ((46,0,.16,['#8f2a2e','#f3efe8','#6e6a66','#b99b74']),(23,7,.2,['#f5f2ec','#9b948b','#7b1f26','#e7dfd2']),(90,3,.17,['#57534f','#efeae2','#a98d6a','#ffffff'])):
        v=n.map((1,1,1),(seed,seed*2,0)); dist=n.vor(v,sc,'Distance'); c=n.vor(v,sc,'Color'); mask=n.ramp(dist,[(thr*1.35,1.0),(thr*1.6,0.0)]); pick=n.ramp(c,[(.2,cs[0]),(.4,cs[1]),(.6,cs[2]),(.8,cs[3])],'CONSTANT'); base=n.mix(mask,base,pick)
    n.to(base,b.inputs['Base Color']); n.to(n.ramp(n.noise(n.obj,3,4),[(.3,.09),(.75,.2)]),b.inputs['Roughness'])
def m_platten(nt,b,s=(1.2,.6),c=('#8e8a85','#a9a49d')):
    n=N(nt); t=nt.nodes.new('ShaderNodeTexBrick'); nt.links.new(n.obj,t.inputs[0]); t.inputs['Scale'].default_value=1; t.inputs['Brick Width'].default_value=s[0]; t.inputs['Row Height'].default_value=s[1]; t.inputs['Mortar Size'].default_value=.005; t.inputs['Mortar Smooth'].default_value=.2; t.inputs['Color1'].default_value=hexc(c[0]); t.inputs['Color2'].default_value=hexc(c[1]); t.inputs['Mortar'].default_value=hexc('#3a3835')
    f=n.noise(n.obj,9,8,.7); n.to(n.mix(.35,t.outputs[0],n.ramp(f,[(.3,.6),(.7,1.15)]),'MULTIPLY'),b.inputs['Base Color']); n.to(n.ramp(n.noise(n.obj,.55,4),[(.38,.16 if NACHT else .4),(.62,.5 if NACHT else .62)]),b.inputs['Roughness']); n.bump(n.mix(.5,f,t.outputs[1]),b,.12,.004)
def m_wiese(nt,b): n=N(nt); n.to(n.ramp(n.noise(n.obj,.25,6),[(.3,'#2c4418'),(.7,'#48652a')]),b.inputs['Base Color'])
def m_stein(nt,b): n=N(nt); f=n.noise(n.map((1,1,5)),3,8,.65,.4); n.to(n.ramp(f,[(.3,'#24252a'),(.7,'#3c3d43')]),b.inputs['Base Color']); n.bump(f,b,.25,.006)
def m_blatt(c1,c2):
    def fn(nt,b): n=N(nt); oi=nt.nodes.new('ShaderNodeNewGeometry'); n.to(n.ramp(oi.outputs['Random Per Island'],[(0,c1),(1,c2)]),b.inputs['Base Color']); b.inputs['Transmission Weight'].default_value=0; b.inputs['Subsurface Weight'].default_value=0
    return fn
def m_stoff(nt,b): n=N(nt); v=n.vor(n.obj,420,'Distance'); n.bump(v,b,.25,.002)
M={'weiss':mat('weiss','#f1eee8',.42,coat=.15),'decke':mat('decke','#efece6',.75),'dunkel':mat('dunkel','#1b1b1e',.35,.7),'bronze':mat('bronze','#a07a50',.28,1),'rot':mat('rot','#b30d20',.32,coat=.4),'eiche':mat('eiche',fn=m_holz),'eicheX':mat('eicheX',fn=lambda a,b:m_holz(a,b,'x')),'eicheY':mat('eicheY',fn=lambda a,b:m_holz(a,b,'y')),'nuss':mat('nuss',fn=lambda a,b:m_holz(a,b,'z',('#150d08','#38281c','#50392a','#67503c'),'#6b6157')),'terr':mat('terr',fn=m_terr),'platten':mat('platten',fn=m_platten),'wiese':mat('wiese',fn=m_wiese,rough=.9),'stein':mat('stein',fn=m_stein,rough=.55),
 'licht':mat('licht','#ffffff',emit='#ffdcb0',es=14 if NACHT else 7),'ring':mat('ring','#ffffff',emit='#ffe3bf',es=16 if NACHT else 8),'lichtR':mat('lichtR','#ff2030',emit='#ff1a2c',es=9),'stufe':mat('stufe','#ffffff',emit='#ffcf94',es=2.6),'schild':mat('schild','#ffffff',.4,emit='#fff3e2',es=1.1),'schrift':mat('schrift','#ffffff',.4,emit='#fff3e2',es=5 if NACHT else .4),'stoffR':mat('stoffR','#a20f1f',.85,fn=m_stoff,sheen=.4),'leder':mat('leder','#7d4a28',.42),'schwarz':mat('schwarz','#0c0c0e',.4),'gold':mat('gold','#e2ae52',.18,1),'silber':mat('silber','#d5d8dc',.16,1),'rinde':mat('rinde','#5c4a3a',.9),'topf':mat('topf','#e9e5dd',.5),'erde':mat('erde','#2a1f18',.95),
 'blatt':mat('blatt',rough=.45,transl=.35,fn=m_blatt('#46632a','#8aa84c')),'blatt2':mat('blatt2',rough=.32,transl=.2,fn=m_blatt('#1d3a1a','#3f6a2c')),'halm':mat('halm',rough=.55,transl=.3,fn=m_blatt('#36521b','#6c8a35')),'hecke':mat('hecke',rough=.5,fn=m_blatt('#1f3814','#3d5c24')),
 'glas':glas('glas','#eef6f5'),'glasG':glas('glasG','#f4faf9'),'wasser':mat('wasser','#0b1416',.03,coat=.3),'huegel':mat('huegel','#35452e',.95)}
B=Batch()
# ---------- Formen
haus=rect(0,-W,BK,W); haus=haus.buffer(-2.4).buffer(2.4,32); turm=Point(TX,0).buffer(TR,96); 
A=unary_union([haus,turm.buffer(.001)]).buffer(1.9,32).buffer(-1.9,32)          # Grundriss EG+1.OG, Übergang fließend
mitte=rect(-1,-NB,BK-.2,NB); mitte=mitte.buffer(-1.6).buffer(1.6,24); U=unary_union([mitte,turm]).buffer(1.6,32).buffer(-1.6,32)   # Oberteil
loch1=A.buffer(-.28).intersection(rect(-20,-20,F1,20)); loch2=unary_union([turm.buffer(-.28),rect(-3,-NB+.15,F2,NB-.15)])
def band(name,g,aus,z,h,loch=None,m='weiss'):
    p=g.buffer(aus,32); p=p.difference(loch) if loch is not None else p; prism(name,p.simplify(.004),z,z+h,M[m],.05,3)
band('b1',A,.8,3.3,.36,loch1); band('b2',A,.8,6.9,.36,loch2); 
band('b3',U,.95,LR-.02,.34,unary_union([turm.buffer(-.28),rect(-3,-NB+.55,F2-.3,NB-.55)]))
prism('sockel',A.buffer(.35,32).simplify(.004),-.02,.12,M['stein'],.02); prism('boden',A.buffer(-.05).simplify(.004),.1,.13,M['terr'])
# Lichtkante unter jedem Band
for g,aus,z in ((A,.62,3.285),(A,.62,6.885),(U,.76,LR-.035)):
    q=g.buffer(aus,32); prism('lk',q.difference(q.buffer(-.035)),z,z+.016,M['licht'])
# ---------- Fassade: Glas, Lamellen, Stein entlang der Umrisse
TUER=1.5
def fassade(g,z0,z1,typ,step=.24,fin=None,pf=1.45):
    r=g.exterior; n=round(r.length/step); P=[r.interpolate(i/n,normalized=True).coords[0] for i in range(n+1)]; gv=[];gf=[]; lang=0
    for i in range(n):
        a,b=P[i],P[i+1]; mx,my=(a[0]+b[0])/2,(a[1]+b[1])/2; t=typ(mx,my); rz=math.atan2(b[1]-a[1],b[0]-a[0]); l=math.hypot(b[0]-a[0],b[1]-a[1])
        if t is None: continue
        if t=='offen': 
            k=len(gv); gv+=[(a[0],a[1],z0+2.95),(b[0],b[1],z0+2.95),(b[0],b[1],z1),(a[0],a[1],z1)]; gf.append((k,k+1,k+2,k+3)); continue
        if t=='stein': B.box('stein',mx,my,z0,l+.01,.18,z1-z0,rz); continue
        k=len(gv); gv+=[(a[0],a[1],z0),(b[0],b[1],z0),(b[0],b[1],z1),(a[0],a[1],z1)]; gf.append((k,k+1,k+2,k+3))
        nx,ny=math.sin(rz),-math.cos(rz)
        if t=='lam': B.box('eiche',mx+nx*.16,my+ny*.16,z0,.055,.2,z1-z0,rz)
        B.box('dunkel',mx,my,z0,l+.004,.07,.05,rz); B.box('dunkel',mx,my,z1-.05,l+.004,.07,.05,rz)
        if i%round(pf/step)==0: B.box('dunkel',a[0],a[1],z0,.045,.11,z1-z0,rz)
    if gv: mesh('gl',gv,gf,M['glas'],True)
g0=A.buffer(-.02)
def t0(x,y):
    if x<-8 and abs(y)<TUER: return 'offen'
    if x<13.6: return 'glas'
    if x>BK-.6: return 'glas' if 1.6<abs(y)<7 else 'stein'
    return 'lam' if 15.4<x<21.8 else 'glas' if x>22.6 else 'stein'
fassade(g0,.12,3.31,t0)
fassade(A.buffer(-.02),3.66,6.9,lambda x,y:'glas')
fassade(U.buffer(-.02),7.26,LR-.01,lambda x,y:'lam' if x>F2+.4 and x<BK-1.6 else 'glas')
# ---------- Turm: Bronze-Finnen, Dach, Wappen
nf=84
def tiefe(a,z): return .1+.34*(.5+.5*math.sin(2*a+z*.42-1.0))**1.35
fv=[];ff=[]
for i in range(nf):
    a=2*math.pi*i/nf; vorn=TX+math.cos(a)*TR<-1.0; z0=(3.3 if abs(a-math.pi)<.33 else .12) if vorn else LR+.32; n=max(6,int((TH-z0)/.22)); u=(-math.sin(a),math.cos(a)); k=len(fv)
    for j in range(n+1):
        z=z0+(TH-z0)*j/n; 
        for rr,s in ((TR+.05,-1),(TR+.05+tiefe(a,z),-1),(TR+.05+tiefe(a,z),1),(TR+.05,1)): fv.append((TX+math.cos(a)*rr+u[0]*s*.019,math.sin(a)*rr+u[1]*s*.019,z))
    for j in range(n):
        for q in range(4): ff.append((k+j*4+q,k+j*4+(q+1)%4,k+j*4+4+(q+1)%4,k+j*4+4+q))
o=mesh('finnen',fv,ff,mat('finne',fn=lambda a,b:m_holz(a,b,'z',('#24170e','#5f412b','#80593c','#99714c'),'#857566',.5,5.2))); o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=.6)
gt=[];gf=[]; q=96
for i in range(q):
    a,b=2*math.pi*i/q,2*math.pi*(i+1)/q; k=len(gt); gt+=[(TX+math.cos(a)*TR,math.sin(a)*TR,LR+.32),(TX+math.cos(b)*TR,math.sin(b)*TR,LR+.32),(TX+math.cos(b)*TR,math.sin(b)*TR,TH),(TX+math.cos(a)*TR,math.sin(a)*TR,TH)]; gf.append((k,k+1,k+2,k+3))
mesh('tg',gt,gf,M['glas'],True)
prism('tdach',Point(TX,0).buffer(TR+.85,96).difference(Point(TX,0).buffer(3.0,64)),TH,TH+.3,M['weiss'],.06); q2=Point(TX,0).buffer(TR+.66,96); prism('tl',q2.difference(q2.buffer(-.04)),TH-.012,TH+.004,M['licht']); prism('oc',Point(TX,0).buffer(3.0,64),TH+.16,TH+.19,M['glasG'])
for i in range(4): B.box('weiss',TX,0,TH+.04,6.1,.09,.13,i*math.pi/4)
# Wappen als Körper
im=cv2.imread('/home/claude/p9/wappen.png',cv2.IMREAD_UNCHANGED); h_,w_=im.shape[:2]; cs,_=cv2.findContours((im[:,:,3]>128).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); c=max(cs,key=cv2.contourArea)[:,0,:]; wh=3.3; sc=wh/h_
sh=Polygon([((x-w_/2)*sc,(h_/2-y)*sc) for x,y in c]).buffer(0).simplify(.008)
def wappen(x,y,z,rz,s=1,es=0):
    o=prism('wk',sh.buffer(.035),-.07,.07,M['weiss'],.015); o.rotation_euler=(math.pi/2,0,rz); o.location=(x,y,z); o.scale=(s,s,s)
    for k in (0,1): f=flaeche('wf',w_*sc*s,wh*s,x+math.sin(rz+k*math.pi)*.075*s,y-math.cos(rz+k*math.pi)*.075*s,z,rz+k*math.pi,bild('wappen','/home/claude/p9/wappen.png',es,True))
wappen(TX-4.7,0,TH+2.45,{'aussen':-1.9,'luft':-2.5}.get(CAM,-1.6),1.0,.9 if NACHT else 0); B.box('bronze',TX-4.7,0,TH+.28,.1,.1,.6)
# Eingang: rotes Portal, Vordach
for s in (-1,1):
    a=math.pi+s*.262; B.box('rot',TX+math.cos(a)*(TR+.05),math.sin(a)*(TR+.05),.12,.5,.14,2.95,a)
def sektor(r0,r1,a0,a1,k=24): return Polygon([(TX+math.cos(math.pi+a0+(a1-a0)*i/k)*r1,math.sin(math.pi+a0+(a1-a0)*i/k)*r1) for i in range(k+1)]+[(TX+math.cos(math.pi+a1-(a1-a0)*i/k)*r0,math.sin(math.pi+a1-(a1-a0)*i/k)*r0) for i in range(k+1)])
prism('sturz',sektor(TR-.2,TR+.3,-.28,.28),2.95,3.1,M['rot'],.01); prism('vor',sektor(TR+.1,TR+2.5,-.36,.36),3.12,3.24,M['weiss'],.03); prism('vl',sektor(TR+2.3,TR+2.36,-.32,.32),3.105,3.12,M['licht'])
prism('tuerL',sektor(TR-.04,TR-.02,-.44,-.22),.14,2.9,M['glasG']); prism('tuerR',sektor(TR-.04,TR-.02,.22,.44),.14,2.9,M['glasG'])
# Schriftzug auf dem Band
text('FC HENNEF 05',1.05,20.6,-W-.12,5.3,0,M['schrift'],.05); text('FC HENNEF 05',1.05,20.6,W+.12,5.3,math.pi,M['schrift'],.05)
# ---------- Innen: Decken, Treppen, Galerie
decke1=A.buffer(-.3).difference(rect(-20,-20,F1-.02,20)); prism('d1',decke1,3.24,3.32,M['decke']); prism('d2',A.buffer(-.3).difference(loch2.buffer(.02)),6.8,6.92,M['decke']); prism('bo2',decke1,3.62,3.68,M['eicheX']); prism('bo3',U.intersection(rect(F2,-20,40,20)).buffer(-.2),7.24,7.3,M['eicheX'])
for s in (-1,1):   # Traufe Mittelschiff, Dachlicht der Seitenschiffe
    B.box('weiss',F2/2+.4,s*(NB-.02),6.86,F2-.6,.24,.42)
for i in range(13): B.box('eicheY',.9+i*1.55,0,LR-.36,.13,2*NB-.5,.44)
mesh('gd',[(.2,-NB+.5,LR+.12),(F2-.3,-NB+.5,LR+.12),(F2-.3,NB-.5,LR+.12),(.2,NB-.5,LR+.12)],[(0,1,2,3)],M['glasG'])
def treppe(x0,x1,y,w,z0,z1,n,podest):
    run=(x1-x0)/n; rise=(z1-z0)/n
    for i in range(n): B.box('eicheY',x0+run*(i+.5),y,z0+rise*(i+1)-.06,run+.05,w,.06); B.box('stufe',x0+run*i+.03,y,z0+rise*(i+1)-.075,.018,w-.16,.014)
    sl=(z1-z0)/(x1-x0)
    for s in (-1,1):
        yy=y+s*(w/2+.035); v=[(x0-.12,yy-.03,z0),(x0+.28,yy-.03,z0),(x1,yy-.03,z1-.42),(x1,yy-.03,z1+.02),(x0-.02,yy-.03,z0+.2)]; v2=[(a,yy+.03,c) for a,_,c in v]; B.add('weiss',v+v2,[(0,1,2,3,4),(9,8,7,6,5)]+[(i,i+5,(i+1)%5+5,(i+1)%5) for i in range(5)])
        k=len(v); mesh('tg',[(x0+.05,yy,z0+.25),(x1,yy,z1+.05),(x1,yy,z1+1.0),(x0+.05,yy,z0+1.12)],[(0,1,2,3)],M['glasG']); B.bar('bronze',(x0,yy,z0+1.14),(x1,yy,z1+1.02),.05,.035)
    v=[(x0+.28,y-w/2,z0),(x0+.28,y+w/2,z0),(x1,y+w/2,z1-.4),(x1,y-w/2,z1-.4)]; mesh('us',v,[(0,1,2,3)],M['weiss'])
    if podest>x1: B.box('eicheX',(x1+podest)/2,y,z1-.1,podest-x1+.02,w,.1); B.box('weiss',(x1+podest)/2,y,z1-.42,podest-x1+.02,w+.12,.32); [ (mesh('pg',[(x1,y+s*(w/2+.035),z1),(podest,y+s*(w/2+.035),z1),(podest,y+s*(w/2+.035),z1+1),(x1,y+s*(w/2+.035),z1+1)],[(0,1,2,3)],M['glasG']),B.bar('bronze',(x1,y+s*(w/2+.035),z1+1.02),(podest,y+s*(w/2+.035),z1+1.02),.05,.035)) for s in (-1,1)]
treppe(8.2,18.9,0,3.1,.13,L2+.08,36,F2); 
for s in (-1,1): treppe(9.1,14.05,s*6.95,2.1,.13,3.68,18,F1)
# Rückwand Foyer EG: Eichenlamellen mit drei beleuchteten Türen
TU=[(2.75,1.3,'KABINE'),(5.0,1.0,'MATERIAL'),(-4.0,1.15,'KRAFTRAUM')]
prism('rw',rect(F1+.02,-8.2,F1+.1,8.2),.12,3.3,M['schwarz']); i=0; y=-8.2
while y<8.2:
    if not any(abs(y-c)<w/2+.1 for c,w,_ in TU): B.box('eiche',F1-.03,y,.13,.09,.05,3.18)
    y+=.095
for c,w,t in TU:
    for s in (-1,1): B.box('bronze',F1-.05,c+s*(w/2+.05),.13,.2,.05,2.55)
    B.box('bronze',F1-.05,c,2.68,.2,w+.15,.05); B.box('nuss',F1+.0,c,.13,.05,w,2.55); B.box('bronze',F1-.05,c+w/2-.14,.9,.04,.03,.7); B.box('licht',F1-.1,c,2.735,.03,w,.02); text(t,.2,F1-.1,c,3.0,-math.pi/2,M['schild'],.012)
# Galerie 1. OG: Glaswand zu Trainerraum und Scouting, dahinter Licht und Holz
for s in (-1,1):
    mesh('gw',[(F1+.02,s*1.75,3.68),(F1+.02,s*8.2,3.68),(F1+.02,s*8.2,6.8),(F1+.02,s*1.75,6.8)],[(0,1,2,3)],M['glasG'])
    for k in range(6): B.box('bronze',F1+.02,s*(1.75+k*1.29),3.68,.09,.04,3.12)
    B.box('weiss',F1-.12,s*4.95,3.3,.3,6.6,.4)
    B.box('eiche',F2-.2,s*5.1,3.68,.12,6.5,3.1); B.box('nuss',17.2,s*5.0,4.38,2.6,1.1,.06); [B.box('dunkel',17.2+a,s*5.0+b,3.68,.05,.05,.7) for a in (-1.2,1.2) for b in (-.45,.45)]
    for k in (-1,0,1):
        for r in (-1,1): B.box('stoffR',17.2+k*.8,s*5.0+r*.95,4.1,.46,.46,.08); B.box('stoffR',17.2+k*.8,s*5.0+r*1.17,4.1,.46,.06,.5)
    B.box('licht',17.2,s*5.0,5.85,2.4,.06,.04); B.box('licht',17.3,s*7.4,6.78,5.4,.05,.02); B.box('licht',24.6,s*7.0,6.78,7,.05,.02); B.box('licht',24.6,s*3.0,6.78,7,.05,.02); B.box('licht',25.6,s*7.6,3.225,5,.05,.02)
    B.box('eiche',21.0,s*5,.13,.1,6.4,3.1); B.box('eicheX',24.5,s*2.0,3.7,7.5,.1,3.1)
    for k in range(5): B.box(['nuss','dunkel','stoffR'][k%3],22.4+k*1.35,s*6.6,3.68,.75,.75,.45+.12*(k%2))
B.box('eiche',F2+.4,2.9,7.3,.1,2.4,3.3); B.box('eiche',F2+.4,-2.9,7.3,.1,2.4,3.3); B.box('licht',24.6,0,LR-.06,7,.06,.02); B.box('nuss',25.4,0,8.0,1,2.4,.07); [B.box('nuss',25.4,s*1.1,7.3,.9,.07,.7) for s in (-1,1)]
for s in (-1,1): B.box('licht',7,s*(NB-.18),6.845,13.5,.04,.015); B.box('licht',7,s*(NB+.35),6.785,13.2,.05,.02)
# ---------- Foyer-Einrichtung
torus('m1',3.35,.02,TX,0,.13,M['bronze']); torus('m2',TR-.55,.02,TX,0,.13,M['bronze']); 
f=mesh('bodenwappen',[(-2,-2.55,0),(2,-2.55,0),(2,2.55,0),(-2,2.55,0)],[(0,1,2,3)],bild('wappenB','/home/claude/p9/wappen.png',0,True,.14),uv=[(0,0),(1,0),(1,1),(0,1)]); f.location=(TX,0,.136); f.rotation_euler=(0,0,-math.pi/2)
for r,z,dx in ((3.3,11.9,0),(2.35,10.3,.25),(1.45,8.8,-.2)):
    torus('r1',r,.045,TX+dx,0,z,M['ring'],160); torus('r2',r+.05,.03,TX+dx,0,z+.06,M['bronze'],160)
    for k in range(3): a=k*2.094+.4; B.bar('dunkel',(TX+dx+math.cos(a)*r,math.sin(a)*r,z),(TX+dx+math.cos(a)*min(r,2.7),math.sin(a)*min(r,2.7),TH+.1),.008,.008)
prism('theke',sektor(4.2,4.75,1.55,2.15).buffer(.02),.13,1.1,M['eiche'],.02); prism('thekeP',sektor(4.1,4.9,1.53,2.17),1.1,1.15,M['weiss'],.015); prism('thekeL',sektor(4.16,4.19,1.57,2.13),.2,.225,M['licht'])
# Vitrine
prism('v0',sektor(4.3,4.85,-2.15,-1.5),.13,.62,M['nuss'],.015); prism('v1',sektor(4.3,4.315,-2.15,-1.5),.62,2.3,M['glasG']); prism('v2',sektor(4.26,4.88,-2.17,-1.48),2.3,2.35,M['bronze'],.01); prism('v3',sektor(4.32,4.82,-2.13,-1.52),1.42,1.44,M['glasG']); prism('v4',sektor(4.38,4.44,-2.13,-1.52),2.28,2.3,M['licht'])
pok=[(0,0),(.1,0),(.1,.07),(.03,.1),(.022,.2),(.05,.24),(.1,.32),(.125,.46),(.13,.5),(.12,.5),(.09,.34),(0,.3)]
for k in range(6):
    a=math.pi-2.07+k*.1; 
    for z,s in ((.62,1.25+.25*(k%2)),(1.44,.95+.2*((k+1)%2))): lathe('pk',pok,TX+math.cos(a)*4.58,math.sin(a)*4.58,z,M['gold' if (k+(z>1))%3 else 'silber'],32,s)
for s in (-1,1): prism('bank',sektor(4.75,5.2,s*1.02-.3,s*1.02+.3).buffer(.05),.42,.58,M['stoffR'],.05,4); prism('bankf',sektor(4.82,5.13,s*1.02-.27,s*1.02+.27),.13,.42,M['eiche'],.01)
# Anzeigetafel und Brett
def tafel(pth,x,y,rz,rahmen,es):
    c,s=math.cos(rz),math.sin(rz); w,h=2.7,1.65; o=prism('ra',rect(-w/2-.05,-h/2-.05,w/2+.05,h/2+.05),-.05,.05,M[rahmen],.012); o.rotation_euler=(math.pi/2,0,rz); o.location=(x,y,1.95); flaeche('ta',w,h,x+s*.056,y-c*.056,1.95,rz,bild('b'+pth,'/home/claude/p9/'+pth,es))
    for k in (-1,1): B.box('dunkel',x+c*k*.9,y+s*k*.9,.13,.05,.05,1.0,rz)
    B.box('dunkel',x,y,.13,2.2,.5,.025,rz)
tafel('heute.png',5.2,6.7,-math.pi/2+.62,'schwarz',1.3 if NACHT else 1.0); tafel('brett.png',5.2,-6.7,-math.pi/2-.62,'nuss',.25)
def sessel(x,y,rz,m='leder'):
    c,s=math.cos(rz),math.sin(rz)
    for (cx,cy,w,d,z0,z1,r) in ((0,0,.72,.7,.32,.5,.09),(0,.36,.74,.16,.4,.95,.07),(-.4,.02,.13,.74,.3,.68,.06),(.4,.02,.13,.74,.3,.68,.06)): o=prism('se',rect(cx-w/2,cy-d/2,cx+w/2,cy+d/2).buffer(-r*.8).buffer(r*.8),z0,z1,M[m],r*.8,4); o.location=(x,y,0); o.rotation_euler=(0,0,rz)
    for a in (-.3,.3):
        for b in (-.28,.3): B.box('dunkel',x+a*c-b*s,y+a*s+b*c,.13,.03,.03,.2)
prism('tep',Point(3.0,-7.0).buffer(1.55,48),.13,.15,mat('tep','#5a1019',.95,fn=m_stoff)); sessel(2.0,-6.6,2.0); sessel(3.9,-6.7,-2.2); lathe('ti',[(0,0),(.22,0),(.22,.02),(.03,.04),(.03,.4),(.38,.41),(.38,.44),(0,.44)],3.0,-7.1,.15,M['bronze'],48)
for s in (-1,1): B.box('eicheX',11.2,s*3.4,.47,2.4,.5,.09); [B.box('dunkel',11.2+a,s*3.4,.13,.05,.42,.34) for a in (-1,1)]
# Pflanzen innen
t1=baum('ficus',5,2.7,.035,2600,.2,.6,.9,M['rinde'],M['blatt2'],.35); t2=baum('olive',9,3.8,.07,9000,.1,.62,1.0,M['rinde'],M['blatt'],.4)
def topf(x,y,s,b,k=1): lathe('to',[(0,0),(.27,0),(.36,.62),(.33,.62),(.3,.54),(0,.54)],x,y,.13,M['topf'],48,s); lathe('er',[(0,.55),(.31,.55)],x,y,.13,M['erde'],32,s); setz(b,x,y,.13+.5*s,k,x*3)
topf(8.0,4.7,1.15,t1,1.1); topf(8.0,-4.7,1.15,t1,1.05); topf(13.3,1.95,.8,t1,.75); topf(13.3,-2.6,.8,t1,.75); topf(.9,-7.3,1.2,t2,.8); topf(.9,7.4,1.2,t2,.8)
B.flush(M,{'weiss':.02,'nuss':.008,'eicheX':.006,'eicheY':.005,'bronze':.003,'rot':.015,'stoffR':.02})
# ---------- Außen
weg=unary_union([rect(-46,-2.6,-9,2.6),Point(TX,0).buffer(13.5,96),rect(-6,-12.2,BK+3,12.2).buffer(-2).buffer(2)]); becken=[Polygon([(x,s*y) for x,y in ((-29,3.5),(-29,10.6),(-13.6,10.6),(-11.4,7.4),(-13.6,3.5))]).buffer(-.9).buffer(.9) for s in (-1,1)]; bk=unary_union(becken); weg=unary_union([weg,bk.buffer(.7)]).buffer(1.2).buffer(-1.2)
prism('platz',weg.difference(A.buffer(.3)).difference(bk),-.12,0,M['platten']); 
for p in becken: prism('w',p,-.3,-.05,M['wasser']); prism('wr',p.buffer(.12).difference(p),-.12,.03,M['stein'],.01); q=p.buffer(-.02); prism('wl',q.difference(q.buffer(-.03)),-.045,-.03,M['licht'])
if not INNEN or True:
    gr=rect(-130,-130,200,130).difference(weg); prism('wiese',gr,-.4,-.03,M['wiese'])
    R=np.random.default_rng(1); v=[];f=[]
    for k in range(46):
        a=R.uniform(0,6.283); r=.09*math.sqrt(R.random()); x,y=r*math.cos(a),r*math.sin(a); h=R.uniform(.035,.085); b=R.uniform(0,6.283); w=.0035; l=R.uniform(.1,.55)*h; n=len(v); dx,dy=math.cos(b),math.sin(b); v+=[(x-dy*w,y+dx*w,0),(x+dy*w,y-dx*w,0),(x+dx*l*.4+dy*w*.7,y+dy*l*.4-dx*w*.7,h*.6),(x+dx*l*.4-dy*w*.7,y+dy*l*.4+dx*w*.7,h*.6),(x+dx*l,y+dy*l,h)]; f+=[(n,n+1,n+2,n+3),(n+3,n+2,n+4)]
    halm=mesh('halm',v,f,M['halm']); halm.hide_render=True
    if not INNEN:
        nah=Point(-24,14).buffer(17).difference(weg.buffer(.03)); [streu(prism('nah',q,-.05,-.028,M['wiese']),halm,75,.8,1.5,1) for q in polys(nah)]
        fern=unary_union([Point(-12,0).buffer(42)]).difference(weg.buffer(.03)).difference(nah); [streu(prism('fern',q,-.05,-.028,M['wiese']),halm,7,1.8,3.0,2) for q in polys(fern)]
    # Hecken als dichte Blattkörper
    def hecke(x0,x1,y0,y1,h):
        n=int((x1-x0+.4)*(y1-y0+.4)*(h+.4)*2600); P=R.uniform((x0,y0,0),(x1,y1,h),(n,3)); q=R.integers(0,5,n); 
        for k,(ax,val) in enumerate(((0,x0),(0,x1),(1,y0),(1,y1),(2,h))): P[q==k,ax]=val+R.normal(0,.03,(q==k).sum())
        d=R.normal(0,1,(n,3)); d/=np.linalg.norm(d,axis=1)[:,None]; e=np.cross(d,R.normal(0,1,(n,3))); e/=np.linalg.norm(e,axis=1)[:,None]; s=.05; V=np.stack([P,P+d*s*.5+e*s*.35,P+d*s,P+d*s*.5-e*s*.35],1).reshape(-1,3); i=np.arange(n)*4; mesh('he',V,np.stack([i,i+1,i+2,i+3],1),M['hecke']); prism('hk',rect(x0+.05,y0+.05,x1-.05,y1-.05),-.1,h-.05,M['erde'])
    for s in (-1,1): 
        a,b=sorted((s*10.2,s*11.0)); hecke(2,26,a,b,.55)
    ts=[baum('b%d'%k,20+k,9.5+k*.7,.17,30000,.17,.66,1.05,M['rinde'],M['blatt']) for k in range(3)]
    RR=random.Random(3)
    for i in range(1,4):
        for s in (-1,): setz(ts[(i+(s>0))%3],-20-i*8,s*(19+i),-.05,RR.uniform(.78,.9),RR.uniform(0,6))
    for x,y,s in ((-3,60 if CAM=='luft' else 27,.95),(9,25,1.0),(24,17.5,1.0),(33,14,1.1),(5,-17,1),(15,-18.5,1.1),(26,-17,1),(34,-13,1.05)): setz(ts[int(x)%3],x,y,-.05,s,x)
    if NACHT:
        for x,y in ((-3,60 if CAM=='luft' else 27),(9,25),(24,17.5),(5,-17),(15,-18.5),(-28,-20)): area(x-.9,y-.9*(1 if y<0 else -1)*-1,.05,.5,.5,150,'#ffd9a0',rx=math.pi)
    beete=[Polygon([(-30,s*12),(-13.4,s*12),(-10.6,s*9.6),(-9.2,s*10.8),(-12.6,s*14),(-30,s*13.6)]).buffer(-.4).buffer(.4) for s in (-1,1)]
    for q in beete: streu(prism('beet',q,-.1,.0,M['erde']),halm,34,3.5,6.2,5,.25)
    for i in range(230):
        a=RR.uniform(-1.9,1.9); r=RR.uniform(52,120); x,y=20+r*math.cos(a)*1.0,r*math.sin(a)
        if abs(y)<32 and 36<x<118: continue
        setz(ts[i%3],x,y,-.3,RR.uniform(.8,1.45),RR.uniform(0,6))
    # Hügel
    v=[];f=[];nx,ny=90,8
    for j in range(ny):
        for i in range(nx): a=-2.3+4.6*i/(nx-1); r=150+j*45; h=(j/(ny-1))**.8*(26+16*math.sin(a*3.1+1)+9*math.sin(a*7.3)+4*math.sin(a*17+j)); v.append((20+r*math.cos(a),r*math.sin(a),h-1))
    for j in range(ny-1):
        for i in range(nx-1): f.append((j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i))
    mesh('hu',v,f,M['huegel'],True)
    # Stadion dahinter: Tribünendach und Flutlicht
    for x in (47,108):
        for y in (-36,36): B.box('dunkel',x,y,0,.35,.35,24); B.box('schwarz',x,y,23.4,.5,3.2,1.6); [B.box('ring' if NACHT else 'weiss',x-.3 if x>60 else x+.3,y-1.2+k*.6,23.6+j*.6,.06,.42,.42) for k in range(5) for j in range(2)]
    for x in np.arange(-10,-44,-6.0):
        for s in (-1,1): B.box('dunkel',x-4,s*2.95,0,.09,.09,.85); B.box('licht',x-4,s*2.95,.72,.1,.1,.06)
    fm=mat('fahne','#b30d20',.7); fw=mat('fahneW','#f2efe9',.7)
    for k in range(3):
        x,y=-13.5-k*.0,0; x=-7-k*2.5; y=-14.6; B.box('silber',x,y,0,.07,.07,8.2); v=[];f=[]
        for i in range(15):
            for j in range(25): u=i/14; w=j/24; v.append((x+.06+u*1.15,y+.13*math.sin(u*5+w*3+k)*u,7.9-w*3.4-.06*u))
        for i in range(14):
            for j in range(24): f.append((i*25+j,(i+1)*25+j,(i+1)*25+j+1,i*25+j+1))
        mesh('fa',v,f,fm if k%2==0 else fw,True)
B.flush(M)
# ---------- Licht
if NACHT:
    if CAM=='holz': area(11.2,4.2,2.6,2,1.2,120,'#ffe6c8',ry=-.9)
    area(TX,0,TH-.2,6,6,900); area(7,0,LR-.6,12,8,900); [area(7,s*7,6.7,12,2.4,420) for s in (-1,1)]
    for s in (-1,1): area(17.3,s*5,6.7,5,5,420); area(24.6,s*5,6.7,7,6,520); area(25.4,s*5,3.15,5,6,260); area(18.4,s*6.4,3.15,6,3,130)
    area(24.6,0,LR-.15,7,9,520); [(area(17.3,s*5.2,4.6,5,4.5,260,rx=math.pi),area(24.6,s*5.2,4.6,7,5,330,rx=math.pi),area(26,s*6,.9,4,4,130,rx=math.pi)) for s in (-1,1)]; area(24.6,0,8.2,7,7,300,rx=math.pi); area(17,0,6.7,5,3,160); area(TX-TR-1.3,0,3.05,1.5,3.6,70)
else:
    area(7,0,LR-.6,12,8,120); [area(24.6,s*5,6.7,7,6,160) for s in (-1,1)]
if NACHT and not INNEN and CAM!='turm':
    for l in D.lights:
        if l.type=='AREA' and l.energy>100: l.energy*=1.9
w=D.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']
if NACHT:
    tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'],sx.inputs[0]); r=nt.nodes.new('ShaderNodeValToRGB'); cr=r.color_ramp
    st=[(0,'#d98a5c'),(.045,'#e0a184'),(.12,'#b08aa0'),(.26,'#6a78a8'),(.55,'#40609a'),(1,'#33508c')]
    while len(cr.elements)<len(st): cr.elements.new(.5)
    for e,(p,c) in zip(cr.elements,st): e.position=p; e.color=hexc(c)
    nt.links.new(sx.outputs[2],r.inputs[0]); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.2,1.2,7); nt.links.new(tc.outputs['Generated'],mp.inputs[0]); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=2.3; no.inputs['Detail'].default_value=7; no.inputs['Distortion'].default_value=.5; nt.links.new(mp.outputs[0],no.inputs[0]); r2=nt.nodes.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position=.5; r2.color_ramp.elements[1].position=.78; r2.color_ramp.elements[1].color=(.55,.55,.55,1); nt.links.new(no.outputs[0],r2.inputs[0])
    mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; nt.links.new(r2.outputs[0],mx.inputs[0]); nt.links.new(r.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=hexc('#e6a894'); nt.links.new(mx.outputs[2],bg.inputs[0]); bg.inputs[1].default_value=2.1
else:
    sk=nt.nodes.new('ShaderNodeTexSky'); sk.sky_type='MULTIPLE_SCATTERING' if 'MULTIPLE_SCATTERING' in [i.identifier for i in sk.bl_rna.properties['sky_type'].enum_items] else 'NISHITA'; sk.sun_disc=False; sk.sun_elevation=.55; sk.sun_rotation=math.radians(float(ARG.get('sonne','200'))); nt.links.new(sk.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.11
    l=D.lights.new('s','SUN'); l.energy=7.5; l.color=(1,.9,.77); l.angle=.009; o=link(D.objects.new('s',l)); import mathutils; o.rotation_euler=mathutils.Vector((.62,-.62,-.5)).to_track_quat('-Z','Y').to_euler()
# ---------- Kamera
import mathutils
K={'aussen':((-36,14.6,1.5),(0.0,.1,8.6),26.5),'luft':((-31,31,18),(8.5,-2,5.2),31),'holz':((11.0,1.95,1.62),(14.2,3.75,1.55),30),'foyer':((-8.55,.0,1.78),(6,0,4.05),17.5),'turm':((-1.2,-4.6,1.5),(-4.4,1.2,9.5),16)}
p,t,l=K[CAM]; c=D.cameras.new('c'); c.lens=l; c.sensor_width=36; c.clip_end=2000; o=link(D.objects.new('c',c)); o.location=p; o.rotation_euler=(mathutils.Vector(t)-mathutils.Vector(p)).to_track_quat('-Z','Y').to_euler(); S.camera=o
if CAM=='aussen': c.shift_y=.0
S.render.engine='CYCLES'; cy=S.cycles; cy.device='CPU'; cy.samples=int(ARG.get('spp','40')); cy.use_adaptive_sampling=True; cy.adaptive_threshold=float(ARG.get('thr','.04')); cy.use_denoising=True; cy.max_bounces=9; cy.transparent_max_bounces=24; cy.diffuse_bounces=4; cy.glossy_bounces=4; cy.sample_clamp_indirect=6; cy.caustics_reflective=False; cy.caustics_refractive=False
S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=float(ARG.get('ev','0'))
S.render.resolution_x=int(ARG.get('w','800')); S.render.resolution_y=int(S.render.resolution_x*9/16); S.render.image_settings.file_format='PNG'; S.render.filepath='/home/claude/p9/'+ARG.get('out','t')+'.png'
import time; t0=time.time(); print('OBJ',len(D.objects)); bpy.ops.render.render(write_still=True); print('SEK',round(time.time()-t0))
