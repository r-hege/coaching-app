import bpy, math, random, numpy as np
from shapely.geometry import Polygon, Point, box as rect, LineString, MultiPolygon
from shapely.ops import unary_union
import shapely
D=bpy.data
def hexc(h,a=1):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(a,)
MATS={}
def mat(name,col='#ffffff',rough=.5,metal=0,emit=None,es=0,coat=0,spec=.5,fn=None,sheen=0,transl=0):
    if name in MATS: return MATS[name]
    m=D.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=hexc(col); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08; b.inputs['Specular IOR Level'].default_value=spec; b.inputs['Sheen Weight'].default_value=sheen
    if emit: b.inputs['Emission Color'].default_value=hexc(emit); b.inputs['Emission Strength'].default_value=es
    if fn: fn(nt,b)
    if transl:
        tr=nt.nodes.new('ShaderNodeBsdfTranslucent'); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=transl; src=b.inputs['Base Color'].links[0].from_socket; nt.links.new(src,tr.inputs[0]); nt.links.new(b.outputs[0],mx.inputs[1]); nt.links.new(tr.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],nt.nodes['Material Output'].inputs[0])
    MATS[name]=m; return m
class N:   # kleine Hilfe für Shader-Knoten
    def __init__(s,nt): s.nt=nt; tc=nt.nodes.new('ShaderNodeTexCoord'); s.obj=tc.outputs['Object']; s.uv=tc.outputs['UV']
    def map(s,scale=(1,1,1),loc=(0,0,0),rot=(0,0,0),src=None):
        n=s.nt.nodes.new('ShaderNodeMapping'); n.inputs['Scale'].default_value=scale; n.inputs['Location'].default_value=loc; n.inputs['Rotation'].default_value=rot; s.nt.links.new(src or s.obj,n.inputs[0]); return n.outputs[0]
    def noise(s,v,scale=5,detail=4,rough=.55,dist=0):
        n=s.nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough; n.inputs['Distortion'].default_value=dist; s.nt.links.new(v,n.inputs['Vector']); return n.outputs[0]
    def vor(s,v,scale=5,out='Color',feat='F1'):
        n=s.nt.nodes.new('ShaderNodeTexVoronoi'); n.feature=feat; n.inputs['Scale'].default_value=scale; s.nt.links.new(v,n.inputs['Vector']); return n.outputs[out]
    def ramp(s,f,stops,interp='LINEAR'):
        n=s.nt.nodes.new('ShaderNodeValToRGB'); cr=n.color_ramp; cr.interpolation=interp
        while len(cr.elements)<len(stops): cr.elements.new(.5)
        for e,(p,c) in zip(cr.elements,sorted(stops)): e.position=p; e.color=hexc(c) if isinstance(c,str) else (c,c,c,1)
        s.nt.links.new(f,n.inputs[0]); return n.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        n=s.nt.nodes.new('ShaderNodeMix'); n.data_type='RGBA'; n.blend_type=mode
        for i,v in ((0,f),(6,a),(7,b)):
            if isinstance(v,str): n.inputs[i].default_value=hexc(v)
            elif isinstance(v,(int,float)): n.inputs[i].default_value=v if i==0 else (v,v,v,1)
            else: s.nt.links.new(v,n.inputs[i])
        return n.outputs[2]
    def bump(s,h,b,strength=.2,dist=.01):
        n=s.nt.nodes.new('ShaderNodeBump'); n.inputs['Strength'].default_value=strength; n.inputs['Distance'].default_value=dist; s.nt.links.new(h,n.inputs['Height']); s.nt.links.new(n.outputs[0],b.inputs['Normal'])
    def to(s,o,i): s.nt.links.new(o,i)
def glas(name,tint='#eaf4f4',rough=0.0,boost=1.0):
    if name in MATS: return MATS[name]
    m=D.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); L=nt.links.new
    o=nt.nodes.new('ShaderNodeOutputMaterial'); t=nt.nodes.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=hexc(tint); g=nt.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=rough
    f=nt.nodes.new('ShaderNodeFresnel'); ge=nt.nodes.new('ShaderNodeNewGeometry'); mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value=1.45; mr.inputs[4].default_value=1/1.45; L(ge.outputs['Backfacing'],mr.inputs[0]); L(mr.outputs[0],f.inputs[0]); mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=boost; mu.use_clamp=True; L(f.outputs[0],mu.inputs[0])
    lp=nt.nodes.new('ShaderNodeLightPath'); mm=nt.nodes.new('ShaderNodeMath'); mm.operation='MULTIPLY'; inv=nt.nodes.new('ShaderNodeMath'); inv.operation='SUBTRACT'; inv.inputs[0].default_value=1; L(lp.outputs['Is Shadow Ray'],inv.inputs[1]); L(mu.outputs[0],mm.inputs[0]); L(inv.outputs[0],mm.inputs[1])
    x=nt.nodes.new('ShaderNodeMixShader'); L(mm.outputs[0],x.inputs[0]); L(t.outputs[0],x.inputs[1]); L(g.outputs[0],x.inputs[2]); L(x.outputs[0],o.inputs[0]); MATS[name]=m; return m
def bild(name,path,es=0,alpha=False,rough=.4):
    if name in MATS: return MATS[name]
    m=mat(name,rough=rough); nt=m.node_tree; b=nt.nodes['Principled BSDF']; t=nt.nodes.new('ShaderNodeTexImage'); t.image=D.images.load(path); nt.links.new(t.outputs[0],b.inputs['Base Color'])
    if es: nt.links.new(t.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=es
    if alpha: nt.links.new(t.outputs[1],b.inputs['Alpha'])
    return m
COL=None
def link(o): (COL or bpy.context.scene.collection).objects.link(o); return o
def mesh(name,v,f,m,smooth=False,uv=None):
    me=D.meshes.new(name); me.from_pydata([tuple(map(float,p)) for p in v],[],[tuple(int(i) for i in q) for q in f]); 
    if uv is not None:
        l=me.uv_layers.new(name='UVMap'); 
        for i,lo in enumerate(me.loops): l.data[i].uv=uv[lo.vertex_index]
    me.materials.append(m); me.validate(); me.update()
    if smooth: me.shade_smooth()
    return link(D.objects.new(name,me))
class Batch:
    def __init__(s): s.d={}
    def add(s,key,v,f):
        V,F=s.d.setdefault(key,([],[])); n=len(V); V.extend(v); F.extend([tuple(i+n for i in q) for q in f])
    def box(s,key,cx,cy,z0,w,d,h,rz=0,ry=0):
        c,sn=math.cos(rz),math.sin(rz); v=[]
        for z in (0,h):
            for x,y in ((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)): v.append((cx+x*c-y*sn,cy+x*sn+y*c,z0+z))
        s.add(key,v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    def bar(s,key,p,q,w,h):   # Quader von p nach q, w quer, h hoch
        import mathutils; p=mathutils.Vector(p); q=mathutils.Vector(q); d=(q-p); L=d.length; d.normalize(); up=mathutils.Vector((0,0,1)); 
        if abs(d.z)>.99: up=mathutils.Vector((1,0,0))
        sd=d.cross(up).normalized(); u=sd.cross(d).normalized(); v=[]
        for e in (p,q):
            for a,b in ((-1,-1),(1,-1),(1,1),(-1,1)): v.append(tuple(e+sd*(a*w/2)+u*(b*h/2)))
        s.add(key,v,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)])
    def flush(s,mats,bevel=None):
        for k,(v,f) in s.d.items():
            o=mesh('b_'+k,v,f,mats[k])
            if bevel and k in bevel:
                b=o.modifiers.new('b','BEVEL'); b.width=bevel[k]; b.segments=2; b.limit_method='ANGLE'; b.harden_normals=True; o.data.shade_smooth()
        s.d={}
def polys(g): return [g] if g.geom_type=='Polygon' else [p for p in getattr(g,'geoms',[]) if p.geom_type=='Polygon' and p.area>1e-4]
def prism(name,geom,z0,z1,m,bevel=0,seg=3):
    import bmesh; o=None
    for P in polys(geom):
        P=shapely.geometry.polygon.orient(P); bm=bmesh.new(); es=[]
        for ring in [P.exterior,*P.interiors]:
            pts=list(ring.coords)[:-1]; vs=[bm.verts.new((x,y,z0)) for x,y in pts]; es+=[bm.edges.new((vs[i],vs[(i+1)%len(vs)])) for i in range(len(vs))]
        r=bmesh.ops.triangle_fill(bm,edges=es,use_beauty=True); fs=[x for x in r['geom'] if isinstance(x,bmesh.types.BMFace)]
        e=bmesh.ops.extrude_face_region(bm,geom=fs); bmesh.ops.translate(bm,vec=(0,0,z1-z0),verts=[x for x in e['geom'] if isinstance(x,bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bmesh.ops.dissolve_limit(bm,angle_limit=.002,verts=bm.verts,edges=bm.edges)
        me=D.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m); o=link(D.objects.new(name,me)); me.shade_smooth()
        if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=.7; b.harden_normals=True
        else: me.set_sharp_from_angle(angle=.6)
    return o
def ringpts(g,step):
    r=g.exterior if hasattr(g,'exterior') else g; n=max(3,round(r.length/step)); return [r.interpolate(i/n,normalized=True).coords[0] for i in range(n+1)]
def torus(name,R,r,x,y,z,m,seg=128): 
    v=[];f=[];k=10
    for i in range(seg):
        a=2*math.pi*i/seg
        for j in range(k):
            b=2*math.pi*j/k; q=R+r*math.cos(b); v.append((x+q*math.cos(a),y+q*math.sin(a),z+r*math.sin(b)))
    for i in range(seg):
        for j in range(k): f.append((i*k+j,((i+1)%seg)*k+j,((i+1)%seg)*k+(j+1)%k,i*k+(j+1)%k))
    return mesh(name,v,f,m,True)
def lathe(name,prof,x,y,z,m,seg=40,s=1):
    v=[];f=[]
    for r,h in prof:
        for i in range(seg): a=2*math.pi*i/seg; v.append((x+r*s*math.cos(a),y+r*s*math.sin(a),z+h*s))
    for j in range(len(prof)-1):
        for i in range(seg): f.append((j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i))
    o=mesh(name,v,f,m,True); o.data.set_sharp_from_angle(angle=.9); return o
def flaeche(name,w,h,x,y,z,rz,m,tilt=0):  # Bildfläche, schaut nach -Y vor der Drehung
    o=mesh(name,[(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[(0,1,2,3)],m,uv=[(0,0),(1,0),(1,1),(0,1)]); o.location=(x,y,z); o.rotation_euler=(tilt,0,rz); return o
def text(s,size,x,y,z,rz,m,depth=.03,rx=math.pi/2,align='CENTER',sp=1):
    c=D.curves.new('t','FONT'); c.body=s; c.size=size; c.extrude=depth; c.align_x=align; c.align_y='CENTER'; c.space_character=sp; c.font=FONT(); c.materials.append(m); o=link(D.objects.new('t',c)); o.location=(x,y,z); o.rotation_euler=(rx,0,rz); return o
_f=[None]
def FONT():
    if not _f[0]: _f[0]=D.fonts.load('/home/claude/p9/a.ttf')
    return _f[0]
def area(x,y,z,w,h,watt,col='#ffd9ae',rx=0,ry=0,rz=0,vis=False):
    l=D.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=w; l.size_y=h; l.energy=watt; l.color=hexc(col)[:3]; o=link(D.objects.new('a',l)); o.location=(x,y,z); o.rotation_euler=(rx,ry,rz); o.visible_camera=vis; o.visible_glossy=False; return o
# ---------- Pflanzen
def baum(name,seed,hoehe=9,stamm=.17,n_leaf=26000,leaf=.13,kr=.62,spread=1.0,mst=None,mlf=None,astlos=.28):
    rnd=random.Random(seed); R=np.random.default_rng(seed); segs=[]; tips=[]
    def ast(p,d,l,r,lev):
        k=5 if lev<2 else 3
        for i in range(k):
            d=d+np.array([rnd.gauss(0,.13),rnd.gauss(0,.13),rnd.gauss(.03 if lev else .02,.07)]); d/=np.linalg.norm(d); q=p+d*l/k; r2=r*(1-.5*(i+1)/k); segs.append((p,q,r,r2)); 
            if lev>=2: tips.append((p,q,lev))
            if lev<4 and (lev>0 or (i+1)/k>astlos):
                for _ in range(2 if lev else 3):
                    a=rnd.uniform(0,6.283); s=rnd.uniform(.65,1.15)*spread; e=d*.75+np.array([math.cos(a)*s,math.sin(a)*s,rnd.uniform(-.05,.35)]); e/=np.linalg.norm(e); ast(q,e,l*rnd.uniform(.46,.66)*(kr/.62),r2*.62,lev+1)
            p,r=q,r2
        if lev<4: ast(p,d,l*.5,r*.8,lev+1)
    ast(np.zeros(3),np.array([0,0,1.]),hoehe*.52,stamm,0)
    v=[];f=[]
    for p,q,r0,r1 in segs:
        if r0<.004: continue
        k=7 if r0>.04 else 4; d=q-p; d=d/np.linalg.norm(d); a=np.cross(d,[.3,.9,.1]); a/=np.linalg.norm(a); b=np.cross(d,a); n=len(v)
        for c,r in ((p,r0),(q,r1)):
            for i in range(k): t=6.283*i/k; v.append(c+(a*math.cos(t)+b*math.sin(t))*r)
        f+=[(n+i,n+(i+1)%k,n+k+(i+1)%k,n+k+i) for i in range(k)]
    st=D.meshes.new(name+'_h'); st.from_pydata([tuple(x) for x in v],[],f); st.materials.append(mst); st.shade_smooth()
    T=[tips[i] for i in R.integers(0,len(tips),n_leaf)]; P=np.array([p+(q-p)*t for (p,q,_),t in zip(T,R.random(n_leaf))])+R.normal(0,.07*hoehe/9,(n_leaf,3))
    dr=R.normal(0,1,(n_leaf,3)); dr[:,2]=dr[:,2]*.5-.25; dr/=np.linalg.norm(dr,axis=1)[:,None]; nn=R.normal(0,.55,(n_leaf,3))+[0,0,1]; sd=np.cross(dr,nn); sd/=np.linalg.norm(sd,axis=1)[:,None]; up=np.cross(sd,dr); s=(leaf*R.uniform(.65,1.2,n_leaf))[:,None]
    a=P; b=P+dr*s*.45+sd*s*.3+up*s*.08; c=P+dr*s; d=P+dr*s*.45-sd*s*.3+up*s*.08; m1=P+dr*s*.5; V=np.stack([a,b,c,d,m1],1).reshape(-1,3); i=np.arange(n_leaf)*5; F=np.concatenate([np.stack([i,i+1,i+4],1),np.stack([i+1,i+2,i+4],1),np.stack([i+4,i+2,i+3],1),np.stack([i,i+4,i+3],1)])
    lf=D.meshes.new(name+'_l'); lf.vertices.add(len(V)); lf.vertices.foreach_set('co',V.ravel()); lf.loops.add(F.size); lf.loops.foreach_set('vertex_index',F.ravel()); lf.polygons.add(len(F)); lf.polygons.foreach_set('loop_start',np.arange(0,F.size,3)); lf.update(calc_edges=True); lf.materials.append(mlf); lf.shade_smooth(); return st,lf
def setz(b,x,y,z=0,s=1,rz=0):
    for me in b: o=link(D.objects.new('p',me)); o.location=(x,y,z); o.scale=(s,s,s); o.rotation_euler=(0,0,rz)
def streu(o,inst,dichte,smin,smax,seed=0,kipp=.15):   # Geometrie-Knoten: Büschel auf Fläche streuen
    ng=D.node_groups.new('streu','GeometryNodeTree'); ng.interface.new_socket('G',in_out='INPUT',socket_type='NodeSocketGeometry'); ng.interface.new_socket('G',in_out='OUTPUT',socket_type='NodeSocketGeometry'); nn=ng.nodes.new; L=ng.links.new
    i=nn('NodeGroupInput'); u=nn('NodeGroupOutput'); d=nn('GeometryNodeDistributePointsOnFaces'); d.inputs['Density'].default_value=dichte; d.inputs['Seed'].default_value=seed; oi=nn('GeometryNodeObjectInfo'); oi.inputs[0].default_value=inst; oi.inputs['As Instance'].default_value=True; p=nn('GeometryNodeInstanceOnPoints')
    r=nn('FunctionNodeRandomValue'); r.data_type='FLOAT_VECTOR'; ei=lambda n,k:[q for q in n.inputs if q.enabled and q.name==k][0]; eo=lambda n:[q for q in n.outputs if q.enabled][0]; ei(r,'Min').default_value=(-kipp,-kipp,0); ei(r,'Max').default_value=(kipp,kipp,6.283); s=nn('FunctionNodeRandomValue'); s.data_type='FLOAT'; ei(s,'Min').default_value=smin; ei(s,'Max').default_value=smax; j=nn('GeometryNodeJoinGeometry')
    L(i.outputs[0],d.inputs[0]); L(d.outputs[0],p.inputs['Points']); L(oi.outputs['Geometry'],p.inputs['Instance']); L(eo(r),p.inputs['Rotation']); L(eo(s),p.inputs['Scale']); L(i.outputs[0],j.inputs[0]); L(p.outputs[0],j.inputs[0]); L(j.outputs[0],u.inputs[0]); m=o.modifiers.new('s','NODES'); m.node_group=ng
