"""Run in a working directory with Geofabrik tw.osm.pbf."""
import osmium as o,json
from pyproj import Transformer
proj=Transformer.from_crs(4326,3826,always_xy=True)
def xy(pt):
 x,y=proj.transform(pt.lon,pt.lat)
 return [round(x-170000,2),round(2600000-y,2)]
boundary=set();rules=[]
for r in o.FileProcessor('tw.osm.pbf',o.osm.RELATION):
 if r.id==2850256:
  boundary={m.ref for m in r.members if m.type=='w'}
  print('boundary',len(boundary),set(m.role for m in r.members))
 if 'restriction' in r.tags or 'restriction:motorcycle' in r.tags:
  rules.append([r.id,dict(r.tags),[(m.ref,m.role,m.type) for m in r.members]])
ways=[];nodes=[];outer=[]
keys=['name','name:zh','ref','access','vehicle','motor_vehicle','motorcycle','oneway','oneway:motorcycle','junction','highway','bridge','waterway','natural','landuse','leisure','building','amenity','shop','tourism','place','barrier','area','service','surface','lanes','religion','layer','railway','access:conditional','motor_vehicle:conditional','motorcycle:conditional']
def tags(t):
 return {k:v for k,v in t if k in keys}
f=o.FileProcessor('tw.osm.pbf',o.osm.NODE|o.osm.WAY).with_locations('sparse_mem_array').with_filter(o.filter.KeyFilter(*keys,'boundary'))
for ob in f:
 n=ob.is_node()
 pt=ob.location if n else ob.nodes[0].location
 if not n and ob.id in boundary:outer.append([xy(x) for x in ob.nodes])
 if pt.valid() and 120.13<pt.lon<120.36 and 23.33<pt.lat<23.56:
  if n:nodes.append([ob.id,tags(ob.tags),xy(pt)])
  else:ways.append([ob.id,tags(ob.tags),[xy(x) for x in ob.nodes],[x.ref for x in ob.nodes]])
print(len(ways),len(nodes),len(outer))
assert len(outer)==len(boundary)
ids={i for i,*rest in ways}
json.dump([ways,nodes,outer,[r for r in rules if any(m[0] in ids for m in r[2])]],open('regional.json','w'),ensure_ascii=False)
