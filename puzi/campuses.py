"""Run after build.py in the directory containing regional.json."""
import json
from pathlib import Path
from shapely.geometry import Polygon, LineString, Point

dest = Path(__file__).resolve().parents[1]/'docs/puzi'
city = json.loads((dest/'streets.json').read_text())
ways = {i:(t,p) for i,t,p,_ in json.loads(Path('regional.json').read_text())[0]}
roads = [(way, name, LineString([city['points'][a][:2],city['points'][b][:2]]))
         for a,b,_,_,name,way in city['roads']]
schools = []
for name,x,z,i in city['places']:
    if i not in ways or ways[i][0].get('amenity') != 'school':
        continue
    poly = Polygon(ways[i][1])
    candidates = []
    for a,b in zip(ways[i][1],ways[i][1][1:]):
        wall = LineString([a,b])
        if wall.length < 18:
            continue
        # Datong Elementary's published address is on Datong Road.
        mid = wall.interpolate(.5, normalized=True)
        for way,street,line in roads:
            if i==222311622 and street!='大同路':
                continue
            if line.distance(mid)>25 or poly.contains(line.interpolate(line.project(mid))):
                continue
            cost = line.distance(mid) + (0 if street else 6) - min(100,wall.length)*.06
            candidates.append((cost,a,b,street,way))
    _,a,b,street,way = min(candidates)
    ids = [bid for bid,shape in city['houses'] if poly.contains(Polygon(shape).representative_point())]
    print(name,street,way,len(ids),a,b)
    schools.append(dict(name=name,id=i,poly=ways[i][1][:-1],front=[a,b],street=street,road=way,buildings=ids))
assert len(schools)==8
(dest/'campuses.json').write_text(json.dumps(schools,ensure_ascii=False,separators=(',',':'))+'\n')
