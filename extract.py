import osmium as o,json
ways=[];poi=[];rules=[]
for ob in o.FileProcessor('tw.osm.pbf').with_locations('sparse_mem_array').with_filter(o.filter.KeyFilter('highway','building','shop','amenity','tourism','restriction','barrier','natural','waterway')):
 if ob.is_relation():
  if 'restriction' in ob.tags: rules.append([ob.id,dict(ob.tags),[(m.ref,m.role) for m in ob.members]])
  continue
 loc=ob.location if ob.is_node() else ob.nodes[0].location
 if loc.valid() and 121.22<loc.lon<121.32 and 24.79<loc.lat<24.90:
  if ob.is_node():poi.append([ob.id,dict(ob.tags),[loc.lon,loc.lat]])
  else:ways.append([ob.id,dict(ob.tags),[[n.lon,n.lat] for n in ob.nodes],[n.ref for n in ob.nodes]])
ids={w[0] for w in ways}
json.dump([ways,poi,[r for r in rules if any(m[0] in ids for m in r[2])]],open('local.json','w'),ensure_ascii=False)
print(len(ways),len(poi))
