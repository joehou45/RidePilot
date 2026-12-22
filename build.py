import numpy as np,json,zipfile,pyproj,shapely.geometry as g
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import RegularGridInterpolator
w,p,r=json.load(open('local.json'))
ways={i:(t,l,n) for i,t,l,n in w}
ids=[1360614549,1013421087,1013421088,315623580,666109871]
proj=pyproj.Transformer.from_crs(4326,3826,always_xy=True)
def xy(l):
 e,n=proj.transform(*l)
 return [round(e-278400,2),round(2750800-n,2)]
path=[];nodes=[];stages=[]
for i in ids:
 t,l,n=ways[i]
 assert t['oneway']=='yes' and t['ref']=='4' and not set(t)&{'access','motorcycle','motor_vehicle','vehicle'}
 if path:assert nodes[-1]==n[0]
 stages.append([i,t['name'],round(g.LineString(path).length) if path else 0])
 path.extend(map(xy,l[bool(path):]));nodes.extend(n[bool(nodes):])
assert not [k for k in r if any(j[0] in ids for j in k[2])]
assert not [i for i,t,l in p if i in nodes and 'barrier' in t]
line=g.LineString(path); L=line.length
print(L,stages,line.bounds)
# TWD97 20 m samples. Clip to rectangular window in east/south.
x0,z0,x1,z1=(np.round(np.array(line.bounds)/20).astype(int)+[-68,-68,68,68])*20
X=np.arange(x0,x1+1,20);Z=np.arange(z0,z1+1,20)
a=np.full((len(Z),len(X)),np.nan)
z=zipfile.ZipFile('tao.zip'); tiles=[]
for name in z.namelist():
 if not name.endswith('hdr'):continue
 d=z.read(name).decode('cp950','replace').splitlines()
 x=int(d[10])-278400;y=2750800-int(d[11])
 if x>x1 or y<z0 or x+3400<x0 or y-3400>z1:continue
 e,n,h=np.loadtxt(z.open(name.replace('hdr','grd'))).T
 col=(e-278400-x0)/20;row=(2750800-n-z0)/20
 m=(col>=0)&(col<len(X))&(row>=0)&(row<len(Z))
 if m.any():
  assert d[3]=='TWVD2001' and d[5:7]==['20','20'] and np.all(col%1==0) and np.all(row%1==0)
  tiles.append([d[1],d[0],d[2],d[19],d[21]])
  a[row[m].astype(int),col[m].astype(int)]=h[m]
print(tiles,np.isnan(a).sum(),np.nanmin(a),np.nanmax(a))
assert np.isfinite(a).all() and a.min()>0
height=RegularGridInterpolator((Z,X),a)
s=np.linspace(0,L,int(L/4)+1)
curve=np.array([line.interpolate(v).coords[0] for v in s])
alt=height(curve[:,::-1])
for k,i in enumerate(stages):
 if 'bridge' in ways[i[0]][0]:
  mask=(s>=i[2]-5)&(s<=stages[k+1][2]+5)
  alt[mask]=np.interp(s[mask],s[~mask],alt[~mask])
alt=gaussian_filter1d(alt,5)
print('height',alt.min(),alt.max(),'max grade',max(abs(np.diff(alt)))/4)
roads=[];houses=[];junctions=[];poi=[]
for i,t,l,n in w:
 pts=list(map(xy,l))
 if len(pts)<2:continue
 ls=g.LineString(pts)
 if line.distance(ls)>230:continue
 if 'building' in t and ls.is_ring:
  if line.distance(ls)>5:houses.append([i,pts[:-1]])
 if 'highway' in t and i not in ids:
  if set(n)&set(nodes):junctions.append([i,sorted(set(n)&set(nodes)),t.get('name','')])
  if t['highway'] in ['primary','secondary','tertiary','unclassified','residential','service','trunk','living_street','primary_link']:
   roads.append([i,t['highway'],pts])
 if t.get('amenity')=='fuel':
  pt=ls.centroid;poi.append([i,'加油站',list(pt.coords[0]),round(line.project(pt)),round(line.distance(pt))])
for i,t,l in p:
 if t.get('shop')=='convenience' or t.get('amenity')=='fuel':
  pt=g.Point(xy(l))
  if line.distance(pt)<115:poi.append([i,'便利商店' if 'shop' in t else '加油站',xy(l),round(line.project(pt)),round(line.distance(pt))])
print(len(roads),len(houses),len(junctions),poi)
json.dump(dict(stages=stages,path=path,nodes=nodes,roads=roads,houses=houses,junctions=junctions,poi=poi),open('osm.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(dict(x=int(x0),z=int(z0),a=np.round(a,1).tolist(),tiles=tiles,profile=alt.round(2).tolist()),open('dem.json','w'),ensure_ascii=False,separators=(',',':'))
