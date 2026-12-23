# Umrisse für die neue Hülle: wird nach vh/js/form.js geschrieben (x, z wie im Haus)
from shapely.geometry import Point, box as rect, LineString
from shapely.ops import unary_union
import json, math
W,BK,F2,NB,TX,TR=8.4,28.5,20.5,5.5,-3.5,5.85
turm=Point(TX,0).buffer(TR,64)
h=rect(0,-W,BK,W); vorn=h.buffer(-2.4).buffer(2.4,24); hint=h.buffer(-.5).buffer(.5,8)
haus=unary_union([vorn.intersection(rect(-1,-20,14,20)),hint.intersection(rect(13,-20,40,20))])
A=unary_union([haus,turm]).buffer(1.9,24).buffer(-1.9,24)
m=rect(-1,-NB,BK,NB); m=unary_union([m.buffer(-1.6).buffer(1.6,20).intersection(rect(-2,-20,14,20)),m.buffer(-.5).buffer(.5,8).intersection(rect(13,-20,40,20))]); U=unary_union([m,turm]).buffer(1.6,24).buffer(-1.6,24)
R=lambda g,tol=.004:[[round(x,3),round(y,3)] for x,y in list(g.simplify(tol).exterior.coords)[:-1]]
def weg(g,xmax):   # offener Linienzug vorne herum, von rechts hinten (+z) nach links hinten (−z)
    r=g.exterior; L=r.length; n=round(L/.3); P=[r.interpolate(i*L/n).coords[0] for i in range(n)]; k=[i for i,p in enumerate(P) if p[0]<xmax]; 
    # zusammenhängendes Stück finden
    s=[i for i in k if P[(i-1)%n][0]>=xmax][0]; o=[]; i=s
    while P[i%n][0]<xmax: o.append(P[i%n]); i+=1
    return [[round(x,3),round(y,3)] for x,y in o]
d={'A':R(A),'U':R(U),'A8':R(A.buffer(.8,24)),'A62':R(A.buffer(.64,24)),'U95':R(U.buffer(.95,24)),'U78':R(U.buffer(.79,24)),'A35':R(A.buffer(.35,24)),
 'L0':R(A.buffer(-.28).intersection(rect(-20,-20,14.2,20))),'L2':R(unary_union([turm.buffer(-.28),rect(-3,-NB+.15,F2,NB-.15)])),'LD':R(unary_union([turm.buffer(-.28),rect(-3,-NB+.55,F2-.3,NB-.55)])),
 'wA':weg(A.buffer(-.02),13.62),'wU':weg(U.buffer(-.02),F2+.02)}
open('/home/claude/coaching-app/vh/js/form.js','w').write('// Umrisse der Hülle (x, z), erzeugt mit werkzeug/licht/form.py. Nicht von Hand ändern.\nexport const FORM = '+json.dumps(d,separators=(',',':'))+';\n')
print({k:len(v) for k,v in d.items()}, d['wA'][:3], d['wA'][-3:])
