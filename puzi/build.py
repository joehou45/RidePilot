"""Create separate OSM and government terrain datasets for the Puzi map."""
import json,zipfile,base64
from pathlib import Path
import numpy as np, shapely as g
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
w,p,outer,rules=json.load(open('regional.json'))
city=g.Polygon(g.line_merge(g.MultiLineString(outer)))
assert city.is_valid and 49e6<city.area<51e6
g.prepare(city)
dest=Path('../../docs/puzi')
dest.mkdir(exist_ok=True,parents=True)
def write(key,data):
 (dest/(key+'.json')).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
def name(t):
 return t.get('name:zh') or t.get('name') or t.get('ref','')
shops=[]
categories={'restaurant':'餐飲','fast_food':'餐飲','food_court':'餐飲','cafe':'咖啡','ice_cream':'甜點','fuel':'加油站','bank':'銀行','pharmacy':'藥局','clothes':'服飾','convenience':'便利商店','supermarket':'超市','hairdresser':'美髮','books':'書店','motorcycle':'機車行','motorcycle_repair':'機車行','florist':'花店','bakery':'烘焙','electronics':'電器','laundry':'洗衣','beverages':'飲料','pastry':'甜點','stationery':'文具','variety_store':'百貨'}
def label(i,t,pt,kind='node'):
 n=name(t)
 key=t.get('shop')
 if t.get('amenity') in categories:key=t['amenity']
 if key and key not in ('no','vacant','closed','abandoned'):
  if g.contains_xy(city,*pt):shops.append([n,*pt,i,categories.get(key,'商店'),kind])
  return
 if t.get('amenity') not in ['school','hospital','university','townhall','place_of_worship','library','police','marketplace','post_office','fire_station'] and not (t.get('tourism') in ['attraction','museum'] or t.get('leisure')=='park' or t.get('place') in ['village','hamlet','neighbourhood','suburb']):return
 if n and g.contains_xy(city,*pt):places.append([n,*pt,i])
def allow(t):
 v=next((t[k] for k in ['motorcycle','motor_vehicle','vehicle','access'] if k in t),'yes')
 return v in ('yes','designated','permissive','official') and not any('conditional' in k for k in t)
def unpack(geom):
 if geom.geom_type in ['MultiLineString','GeometryCollection','MultiPolygon']:
  for a in geom.geoms:yield from unpack(a)
 elif not geom.is_empty and geom.geom_type in ['LineString','Polygon']:
  yield [list(map(lambda x:round(x,1),v)) for v in (geom.exterior if geom.geom_type=='Polygon' else geom).coords]
places=[];blocked=set();houses=[];water=[];areas=[];lines=[];points=[];indices={};streets=[];pairs=[]
for i,t,pt in p:
 label(i,t,pt)
 if not allow(t) or t.get('barrier','no') not in ('no','entrance','cattle_grid','toll_booth'):blocked.add(i)
def idx(k,pt):
 if k not in indices:
  indices[k]=len(points);points.append([*pt,k])
 return indices[k]
classes={'primary':4,'secondary':3,'tertiary':3,'unclassified':2,'residential':2,'living_street':1,'service':1}
use=set()
for i,t,pts,ns in w:
 if len(pts)<2:continue
 way=g.LineString(pts)
 if not city.intersects(way):continue
 if ns[0]==ns[-1] and len(pts)>=4:
  poly=g.Polygon(pts)
  if not poly.is_valid:poly=poly.buffer(0)
  if poly.is_empty:continue
  label(i,t,[round(x,1) for x in poly.representative_point().coords[0]],'way')
  kind='water' if t.get('natural')=='water' or t.get('landuse') in ('aquaculture','reservoir','basin') else 'park' if t.get('leisure')=='park' or t.get('landuse') in ['forest','grass','orchard'] else 'urban' if t.get('landuse') in ['residential','industrial','commercial','retail'] else ''
  if t.get('building') and poly.area>8:houses.append([i,pts[:-1]])
  elif kind:
   for chunk in unpack(city.intersection(poly)):areas.append([kind,chunk])
 if 'waterway' in t:
  for chunk in unpack(city.intersection(way)):water.append([t['waterway'],chunk])
 h=t.get('highway','')
 if not h or h in ['proposed','construction','abandoned','platform']:continue
 size=classes.get(h.replace('_link',''),0)
 if t.get('area')=='yes' or t.get('service') in ('driveway','parking_aisle','emergency_access','drive-through') or not allow(t):size=0
 oneway=t.get('oneway:motorcycle',t.get('oneway','yes' if t.get('junction')=='roundabout' else 'no'))
 if oneway not in ('yes','1','true','-1','no','0','false'):size=0
 if not size:
  for chunk in unpack(city.intersection(way)):lines.append([name(t),chunk])
  continue
 if oneway=='-1':pts=pts[::-1];ns=ns[::-1]
 one=oneway not in ('no','0','false')
 for j,(a,b) in enumerate(zip(ns,ns[1:])):
  piece=g.LineString(pts[j:j+2])
  if piece.length<.01:continue
  if a in blocked or b in blocked or not city.covers(piece):
   for chunk in unpack(city.intersection(piece)):lines.append([name(t),chunk])
   continue
  u,v=idx(a,pts[j]),idx(b,pts[j+1])
  pairs.append((u,v))
  if not one:pairs.append((v,u))
  streets.append([u,v,size,int(one),name(t),i])
  use.add(i)
# Reject any new turn restrictions until reviewed, instead of silently ignoring them.
assert not [r for r in rules if any(m[0] in use and m[2]=='w' for m in r[2])]
n,comp=connected_components(csr_matrix((np.ones(len(pairs)),tuple(zip(*pairs))),shape=(len(points),len(points))),connection='strong')
main=np.argmax(np.bincount(comp))
roads=[]
for edge in streets:
 u,v,_,_,s,_=edge
 if comp[u]==comp[v]==main:roads.append(edge)
 else:lines.append([s,[points[u][:2],points[v][:2]]])
km=sum(np.linalg.norm(np.subtract(points[a][:2],points[b][:2])) for a,b,*_ in roads)/1000
print('roads',len(roads),'km',km,'nodes',sum(comp==main),'buildings',len(houses),'places',len(places),'names',len(set(r[4] for r in roads)),'excluded',len(lines))
print([v for v in places if v[0] in ['朴子國小','配天宮','朴子市公所','東石高中','朴子國中','便利商店','加油站']][:18])
print('central', [r for r in roads if r[4]=='山通路' and 2500<points[r[0]][0]<3500][:8])
print('shops',len(shops),'named',sum(bool(p[0]) for p in shops))
write('streets',dict(shops=shops,boundary=list(city.exterior.coords),points=points,roads=roads,lines=lines,houses=houses,areas=areas,water=water,places=places,length=round(km,1)))
# Keep the 20 m grid separate. Outside the county, use nearest valid cell only for the horizon.
from scipy.ndimage import distance_transform_edt
x,z,X,Z=(np.round(np.array(city.bounds)/20).astype(int)+[-20,-20,20,20])*20
a=np.full(((Z-z)//20+1,(X-x)//20+1),np.nan)
tiles=[]
with zipfile.ZipFile('cy.zip') as f:
 for k in f.namelist():
  if not k.endswith('.hdr'):continue
  d=f.read(k).decode('cp950','replace').splitlines()
  lo=int(d[10])-170000;hi=2600000-int(d[11])
  if lo>X or lo+3600<x or hi<z or hi-3600>Z:continue
  assert d[3]=='TWVD2001' and d[5:7]==['20','20']
  e,n,h=np.loadtxt(f.open(k.replace('.hdr','.grd'))).T
  u=(e-170000-x)/20;v=(2600000-n-z)/20
  m=(u>=0)&(u<a.shape[1])&(v>=0)&(v<a.shape[0])&(h>-50)&(h<500)
  if not m.any():continue
  assert np.all(u%1==0) and np.all(v%1==0)
  a[v[m].astype(int),u[m].astype(int)]=h[m]
  tiles.append([d[1],d[0],d[19],d[21]])
missing=np.isnan(a)
r,c=np.where(missing)
print('tiles',len(tiles),'elevation',np.nanmin(a),np.nanmax(a),'missing in city',g.contains_xy(city,x+c*20,z+r*20).sum())
assert not g.contains_xy(city,x+c*20,z+r*20).any()
a=a[tuple(distance_transform_edt(missing,return_distances=False,return_indices=True))]
write('terrain',dict(x=int(x),z=int(z),w=a.shape[1],h=a.shape[0],tiles=tiles,grid=base64.b64encode(np.round(a*10).astype('<i2').tobytes()).decode()))
