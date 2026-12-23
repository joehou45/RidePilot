"""Trace three closed circuits on the mapped Puzi road graph and round their corners for racing.

Run from the repository root. Writes puzi/race/tracks.json.
"""
import heapq
import json
import math

import numpy as np

CITY = json.load(open('docs/puzi/streets.json'))
P = np.array([p[:2] for p in CITY['points']])
CIRCUITS = {
    # name: (minimum centre-line radius, waypoints in projected metres)
    'night': (21, [(2490, 4155), (2480, 3900), (2474, 3680), (2840, 3408), (3165, 3510), (3240, 3772), (2980, 3880), (2680, 4060)]),
    'dusk': (30, [(1990, 3930), (2474, 3660), (2840, 3408), (3165, 3510), (3240, 3780), (3585, 3840), (3410, 4090), (3390, 4500),
                  (3190, 4745), (2500, 4738), (2075, 4700), (2010, 4400)]),
    'dawn': (24, [(3590, 3835), (3890, 3900), (4190, 4230), (4440, 4640), (4670, 4750), (4535, 4890), (4290, 5230), (4000, 5070),
                  (3560, 4860), (3370, 4600), (3405, 4300), (3425, 4060)]),
}
graph = {}
names = {}
for a, b, size, one, name, way in CITY['roads']:
    # A closed circuit ignores one-way rules; prefer main roads over lanes.
    cost = float(np.hypot(*(P[a] - P[b]))) * [0, 4, 1.7, 1, 1][size]
    graph.setdefault(a, []).append((b, cost))
    graph.setdefault(b, []).append((a, cost))
    names[a, b] = names[b, a] = name


def path(a, b):
    dist, prev, queue = {a: 0}, {}, [(0, a)]
    while queue:
        d, n = heapq.heappop(queue)
        if n == b:
            break
        if d > dist[n]:
            continue
        for m, c in graph[n]:
            if d + c < dist.get(m, math.inf):
                dist[m] = d + c
                prev[m] = n
                heapq.heappush(queue, (d + c, m))
    out = [b]
    while out[-1] != a:
        out.append(prev[out[-1]])
    return out[::-1]


def resample(q, step):
    q = np.vstack([q, q[:1]])
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    n = round(s[-1] / step)
    t = np.arange(n) * s[-1] / n
    return np.c_[np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])]


def curvature(q):
    a, b, c = np.roll(q, 3, 0), q, np.roll(q, -3, 0)
    u, v = b - a, c - b
    turn = np.arctan2(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0], (u * v).sum(1))
    return turn / (np.hypot(*u.T) + np.hypot(*v.T)) * 2


out = {}
for key, (radius, points) in CIRCUITS.items():
    nodes = [min(graph, key=lambda i: np.hypot(*(P[i] - w))) for w in points]
    ids = []
    for a, b in zip(nodes, nodes[1:] + nodes[:1]):
        ids += path(a, b)[:-1]
    # Remove spurs where a waypoint sits on the opposite carriageway.
    again = True
    while again:
        again = False
        for i in range(len(ids)):
            if ids[i - 1] == ids[(i + 1) % len(ids)]:
                for j in sorted({i, (i + 1) % len(ids)}, reverse=True):
                    ids.pop(j)
                again = True
                break
    raw = P[ids]
    q = resample(raw, 2)
    for _ in range(4000):
        k = np.abs(curvature(q))
        tight = np.convolve(np.r_[k[-9:], k, k[:9]] > 1 / radius, np.ones(19), 'same')[9:-9] > 0
        if not tight.any():
            break
        mean = (np.roll(q, 1, 0) + np.roll(q, -1, 0)) / 2
        q[tight] = mean[tight]
    for _ in range(12):
        q = (np.roll(q, 1, 0) + 2 * q + np.roll(q, -1, 0)) / 4
    q = resample(q, 8)
    streets = []
    for i, (a, b) in enumerate(zip(ids, ids[1:] + ids[:1])):
        mid = (P[a] + P[b]) / 2
        streets.append([int(np.argmin(np.hypot(*(q - mid).T))), names[a, b]])
    streets.sort()
    streets = [s for i, s in enumerate(streets) if s[1] and (i == 0 or s[1] != streets[i - 1][1])]
    gap = min(np.hypot(*(q[i] - q[j])) for i in range(len(q)) for j in range(i) if 14 < i - j < len(q) - 14)
    print(key, len(q) * 8, 'm, radius', round(1 / np.abs(curvature(resample(q, 2))).max(), 1), 'closest approach', round(gap, 1), streets)
    out[key] = {'p': np.round(q, 1).tolist(), 'streets': streets}
json.dump(out, open('puzi/race/tracks.json', 'w'), ensure_ascii=False, separators=(',', ':'))
