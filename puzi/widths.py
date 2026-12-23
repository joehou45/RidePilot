"""Generate metre-based Puzi cross sections from the same Taiwan OSM extract as streets.json."""
from collections import Counter, defaultdict
import hashlib
import json
import math
from pathlib import Path
import re
from statistics import median
import sys

import osmium

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'docs/puzi'
SNAPSHOT = '8300829f4668c08b91bf0bf0f663689c68f3dacfb4d5dc6a4221ed0b931e2244'
# Approximate match to the 2.3 km Puzi project, excluding the boundary bridge.
PROJECT = {182406881, 182406884, 963134182}
ENGINEER = 'https://www.tylin.com.tw/ProjectPage?ID=09BD4BEAE05D72881258AA622C8DB16E'
KEYS = ('highway', 'ref', 'name', 'oneway', 'lanes', 'width', 'width:carriageway',
        'est_width', 'service', 'area', 'access', 'junction', 'lanes:forward', 'lanes:backward')


def metres(value):
    match = re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*(?:m|公尺)?\s*', value or '')
    if match and 1 <= float(match[1]) <= 50:
        return float(match[1])


def recorded(tags):
    for key in ('width:carriageway', 'width'):
        w = metres(tags.get(key))
        if w:
            return key, w
    return None, None


def count(tags):
    n = tags.get('lanes', '')
    if n.isdigit() and 1 <= int(n) <= 10:
        return int(n)


def group(t, one):
    h = t['highway'].removesuffix('_link')
    # Too few distinct named primary/secondary roads to use separate medians.
    if h in ('primary', 'secondary', 'tertiary'):
        h = 'arterial'
    if t.get('service') == 'alley':
        h = 'alley'
    return h + ('/one' if one else '/both')


def calibrate(samples):
    buckets = defaultdict(lambda: defaultdict(list))
    for way, t in samples:
        if t.get('area') == 'yes' or t.get('access') in ('private', 'no'):
            continue
        if t['highway'] not in ('primary', 'secondary', 'tertiary', 'residential',
                                'living_street', 'service', 'unclassified'):
            continue
        _, w = recorded(t)
        if not w or not 2.4 <= w <= 26:
            continue
        n = count(t)
        if n and w/n < 2.4:
            continue
        key = group(t, t.get('oneway') in ('yes', '1', 'true', '-1'))
        identity = t.get('name') or t.get('ref') or way
        buckets[key][identity].append(w)
        buckets[key.split('/')[0]][identity].append(w)
        if n and n >= 2 and 2.6 <= w/n <= 4.5:
            buckets['lane'][identity].append(w/n)
    result = {}
    for key, by_name in sorted(buckets.items()):
        values = [median(v) for v in by_name.values()]
        result[key] = dict(m=round(median(values), 2), groups=len(values),
                           ways=sum(map(len, by_name.values())))
    return result


def spacing(city, local):
    """Median separation from an opposite, parallel centreline. Used only for estimates."""
    lines = []
    for a, b, _, one, _, way in city['roads']:
        if not one:
            continue
        x, z = city['points'][a][:2]
        u, v = city['points'][b][:2]
        length = math.hypot(u-x, v-z)
        lines.append((way, x, z, (u-x)/length, (v-z)/length, length))
    pairs = defaultdict(list)
    for way, x, z, dx, dz, length in lines:
        t = local[way]
        for other, u, v, du, dv, span in lines:
            if way == other or dx*du+dz*dv > -.97:
                continue
            if not any(t.get(k) and t[k] == local[other].get(k) for k in ('name', 'ref')):
                continue
            a, b = x+dx*length/2-u, z+dz*length/2-v
            dist = abs(a*dv-b*du)
            if 0 <= a*du+b*dv <= span and 4 <= dist <= 24:
                pairs[way].append(dist)
    return {way: round(median(d), 1) for way, d in pairs.items()}


def section(way, t, one, stats, gap=None):
    n = count(t)
    key, width = recorded(t)
    unit = stats['lane']['m']
    divider = 0
    if width:
        source = key
    elif metres(t.get('est_width')):
        source, width = 'est_width', metres(t['est_width'])
    elif n:
        source, width = 'lanes', n*unit
    elif way in PROJECT and t.get('ref') == '167' and not one:
        source, n, divider = 'project', 4, 3
        width = n*unit + divider
        assert width <= 24
    elif one and t['highway'].endswith('_link'):
        source, n, width = 'connector', 1, unit
    elif one and group(t, one) == 'arterial/one':
        # Typical ratio of lane space to centreline separation on local pairs.
        # Leave room for margins and separation, never treat the gap as asphalt.
        if gap:
            source = 'paired'
            width = min(stats['arterial/one']['m'], gap*stats['paired']['ratio'])
        else:
            source = 'local'
            n = stats['paired']['lanes']
            width = unit*n
    else:
        key = group(t, one)
        if stats.get(key, {}).get('groups', 0) < 5:
            key = key.split('/')[0]
        if key == 'alley' and key not in stats:
            key = 'service'
        source, width = key, stats[key]['m']
    p = dict(source=source)
    if source == 'paired':
        p['spacing'] = gap
    if gap and source not in ('width', 'width:carriageway', 'est_width') and gap < width:
        p['spacing'] = gap
        width = gap
    if not n:
        n = max(1, round(width/unit)) if one else (2 if width >= 5.2 else 1)
    p.update(m=round(width, 2), lanes=n, divider=divider)
    return p


def build(path):
    with path.open('rb') as f:
        assert hashlib.file_digest(f, 'sha256').hexdigest() == SNAPSHOT, 'Recheck project limits for a new extract'
    city = json.loads((DEST/'streets.json').read_text())
    ids = {r[-1]: bool(r[3]) for r in city['roads']}
    local, samples = {}, []
    def read(w):
        return {k: v for k, v in w.tags if k in KEYS}
    for w in osmium.FileProcessor(str(path), osmium.osm.WAY).with_filter(osmium.filter.IdFilter(list(ids))):
        local[w.id] = read(w)
    for w in osmium.FileProcessor(str(path), osmium.osm.WAY).with_filter(osmium.filter.KeyFilter('width', 'width:carriageway')):
        if 'highway' in w.tags:
            samples.append((w.id, read(w)))
    assert local.keys() == ids.keys()
    stats = calibrate(samples)
    gaps = spacing(city, local)
    ratios = defaultdict(list)
    counts = []
    for i, gap in gaps.items():
        t = local[i]
        n = count(t)
        if n and group(t, True) == 'arterial/one':
            ratios[t.get('name') or i].append(stats['lane']['m']*n/gap)
            counts.append(n)
    stats['paired'] = dict(ratio=round(median(median(v) for v in ratios.values()), 4),
                           groups=len(ratios), ways=len(counts), lanes=median(counts))
    profiles = {i: section(i, t, ids[i], stats, gaps.get(i)) for i, t in local.items()}
    result = dict(license='© OpenStreetMap contributors · ODbL 1.0', snapshot=SNAPSHOT,
                  project=dict(url=ENGINEER, corridor=24, ways=sorted(PROJECT)),
                  stats=stats, tags=local, profiles=profiles)
    (DEST/'widths.json').write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':'))+'\n')
    print(stats)
    print('ways', Counter(p['source'] for p in profiles.values()))
    print('links', Counter(profiles[r[-1]]['source'] for r in city['roads']))
    print('constrained', sum('spacing' in p for p in profiles.values()))


if __name__ == '__main__':
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT/'.transfer/puzi/tw.osm.pbf')
