import sys,re; sys.path.insert(0,'/home/claude/p9')
src=open('/home/claude/p9/szene.py').read()
from kit import *
NACHT=True
i=src.index('def m_holz'); j=src.index('def m_platten'); exec(src[i:j])
import cv2
def render(fn,wx,wy,px,out,hoehe=False):
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); S=bpy.context.scene
    m=mat('t',fn=fn); nt=m.node_tree; b=nt.nodes['Principled BSDF']; e=nt.nodes.new('ShaderNodeEmission')
    if hoehe: s=b.inputs['Normal'].links[0].from_node.inputs['Height'].links[0].from_socket; mr=nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-2.2; mr.inputs[2].default_value=1.4; nt.links.new(s,mr.inputs[0]); nt.links.new(mr.outputs[0],e.inputs[0])
    else: nt.links.new(b.inputs['Base Color'].links[0].from_socket,e.inputs[0])
    nt.links.new(e.outputs[0],nt.nodes['Material Output'].inputs[0])
    mesh('p',[(0,0,0),(wx,0,0),(wx,wy,0),(0,wy,0)],[(0,1,2,3)],m); c=D.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=max(wx,wy); o=link(D.objects.new('c',c)); o.location=(wx/2,wy/2,5); S.camera=o
    S.render.engine='CYCLES'; S.cycles.samples=6; S.cycles.use_denoising=False; S.view_settings.view_transform='Raw' if hoehe else 'Standard'; S.render.resolution_x=round(px*wx); S.render.resolution_y=round(px*wy); S.render.image_settings.file_format='PNG'; S.render.filepath=out; bpy.ops.render.render(write_still=True); return cv2.imread(out).astype('float32')
def naht(i,n,ax):   # letzte n Pixel über den Anfang blenden
    i=np.moveaxis(i,ax,0); L=i.shape[0]-n; w=np.linspace(0,1,n)[:,None,None]; a=i[:L].copy(); a[:n]=i[L:]*(1-w)+i[:n]*w; return np.moveaxis(a,0,ax)
Z='/home/claude/coaching-app/vh/tex/'; import os; os.makedirs(Z,exist_ok=True)
H=lambda nt,b: m_holz(nt,b,'x',c=('#2a1c12','#604630','#835f43','#a17d5c'),grau='#94887a',brett=2.5/12,lang=2.75)
px=2048/2.5; f=.28
for hh in (False,True):
    i=render(H,2.5+f,2.5,px,'/tmp/h.png',hh); i=naht(i,i.shape[1]-2048,1)[:2048,:2048]; 
    if hh: i=cv2.resize(i,(1024,1024),interpolation=cv2.INTER_AREA)
    cv2.imwrite(Z+('altholz_h.webp' if hh else 'altholz.webp'),i,[cv2.IMWRITE_WEBP_QUALITY,82]); print(i.shape,i.mean((0,1)))
i=render(m_terr,3.3,3.3,2048/3,'/tmp/t.png'); i=naht(naht(i,i.shape[0]-2048,0),i.shape[1]-2048,1)[:2048,:2048]; cv2.imwrite(Z+'terrazzo.webp',i,[cv2.IMWRITE_WEBP_QUALITY,80]); print(i.mean((0,1)))
