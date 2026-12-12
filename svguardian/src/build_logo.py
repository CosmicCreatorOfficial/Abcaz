import sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from shapely.geometry import Point, box, Polygon
from shapely.ops import unary_union
from shapely.geometry.polygon import orient
from fontTools.pens.basePen import BasePen

FONT = sys.argv[1]
f = TTFont(FONT); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm

class PolyPen(BasePen):
    def __init__(s, gs): super().__init__(gs); s.rings=[]; s.cur=[]
    def _moveTo(s,p): s.cur=[p]
    def _lineTo(s,p): s.cur.append(p)
    def _curveToOne(s,a,b,c):
        p0=s.cur[-1]
        for i in range(1,17):
            t=i/16; mt=1-t
            s.cur.append((mt**3*p0[0]+3*mt*mt*t*a[0]+3*mt*t*t*b[0]+t**3*c[0], mt**3*p0[1]+3*mt*mt*t*a[1]+3*mt*t*t*b[1]+t**3*c[1]))
    def _qCurveToOne(s,a,b):
        p0=s.cur[-1]
        for i in range(1,13):
            t=i/12; mt=1-t
            s.cur.append((mt*mt*p0[0]+2*mt*t*a[0]+t*t*b[0], mt*mt*p0[1]+2*mt*t*a[1]+t*t*b[1]))
    def _closePath(s):
        if len(s.cur)>2: s.rings.append(s.cur)
        s.cur=[]
    _endPath=_closePath

def glyph_geom(ch):
    pen = PolyPen(gs); gs[cmap[ord(ch)]].draw(pen)
    geom = None
    polys = [Polygon(r).buffer(0) for r in pen.rings]
    polys.sort(key=lambda p: -p.area)
    # even-odd composition
    g = Polygon()
    for p in polys: g = g.symmetric_difference(p)
    return g

def to_path(geom):
    out=[]
    for g in getattr(geom,"geoms",[geom]):
        g=orient(g,1.0)
        for r in [g.exterior,*g.interiors]:
            pts=list(r.coords)[:-1]
            out.append("M"+"L".join(f"{x:.2f} {y:.2f}" for x,y in pts)+"Z")
    return "".join(out)

from shapely import affinity
W,H0,R=100,48,74
top = box(0,0,W,H0)
c1 = Point(R,H0).buffer(R,quad_segs=96); c2 = Point(W-R,H0).buffer(R,quad_segs=96)
bottom = c1.intersection(c2).intersection(box(0,H0,W,300))
shield = unary_union([top,bottom]).buffer(-5,join_style="round").buffer(5,join_style="round")
minx,miny,maxx,maxy = shield.bounds

S = glyph_geom("S")
S = affinity.scale(S,1,-1,origin=(0,0))  # flip y
sx0,sy0,sx1,sy1 = S.bounds
target_h = 74
k = target_h/(sy1-sy0)
S = affinity.scale(S,k,k,origin=(0,0))
sx0,sy0,sx1,sy1 = S.bounds
cx = W/2; cy = 52   # optical centre sits above geometric centre of shield
S = affinity.translate(S, cx-(sx0+sx1)/2, cy-(sy0+sy1)/2)
mark = shield.difference(S.buffer(0.6))

pad=0
vb=f"{minx-pad:.1f} {miny-pad:.1f} {maxx-minx+2*pad:.1f} {maxy-miny+2*pad:.1f}"
for name,fill in [("mark-navy","#14284B"),("mark-black","#000"),("mark-white","#FFFFFF"),("mark-gold","#B8873B")]:
    open(f"../logo/{name}.svg","w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}"><path fill="{fill}" d="{to_path(mark)}"/></svg>')
open("mark_path.txt","w").write(vb+"\n"+to_path(mark))
print("ok",vb)
