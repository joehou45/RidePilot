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
    'night': (17, [(3235, 3776), (2975, 3878), (2640, 4073), (2620, 4025), (2596, 3967), (2695, 3900), (2830, 3785), (2943, 3692),
                   (2968, 3668), (2935, 3632), (2878, 3560), (3023, 3463), (3165, 3510), (3205, 3630)]),
    'dusk': (18, [(2975, 3878), (2640, 4073), (2672, 4160), (2650, 4300), (2600, 4450), (2890, 4465), (2968, 4472), (2990, 4490), (3030, 4470),
                  (3035, 4435), (3055, 4260), (3062, 4177), (3095, 4135), (3055, 4050)]),
    'dawn': (19, [(3240, 3780), (3588, 3843), (3425, 4040), (3390, 4430), (3355, 4530), (3250, 4340), (3150, 4255), (3062, 4177),
                  (3095, 4135), (2975, 3878), (3087, 3815)]),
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
