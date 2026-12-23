"""Sculpt the Driftway GP cars as signed distance fields and export compact half meshes.

Original fictional designs. Needs numpy, scipy, scikit-image and fast-simplification.
Run from the repository root. Writes puzi/race/cars.json.
"""
import base64
import json
import sys

import fast_simplification
import numpy as np
from scipy.interpolate import PchipInterpolator, RegularGridInterpolator
from skimage.measure import marching_cubes

STEP = .0095


def smax(a, b, k=.03):
    h = np.clip(.5 + .5 * (a - b) / k, 0, 1)
    return b + (a - b) * h + k * h * (1 - h)


def smin(a, b, k=.03):
    return -smax(-a, -b, k)


def curve(*pts):
    z, v = np.array(sorted(pts)).T
    f = PchipInterpolator(z, v)
    return lambda t: f(np.clip(t, z[0], z[-1]))


def poly(u, v, pts):
    """Signed distance to a polygon. u and v broadcast to a 2D plane."""
    pts = np.array(pts, float)
    d = np.inf
    inside = False
    for (a, b), (c, e) in zip(pts, np.roll(pts, -1, 0)):
        t = np.clip(((u - a) * (c - a) + (v - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2), 0, 1)
        d = np.minimum(d, np.hypot(u - a - t * (c - a), v - b - t * (e - b)))
        if b != e:
            inside = inside ^ (((v < b) != (v < e)) & (u < (c - a) * (v - b) / (e - b) + a))
    return np.where(inside, -d, d)


def box(x, y, z, c, s, r=.01):
    q = [np.abs(p - m) - h + r for p, m, h in zip((x, y, z), c, s)]
    return (np.sqrt(sum(np.maximum(p, 0) ** 2 for p in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0)) - r


def stalk(x, y, z, a, b, wide=.034, thick=.013):
    """Flattened arm from a to b. Both ends are buried so the mirror is carried by the door."""
    p = [g - m for g, m in zip((x, y, z), a)]
    d = [n - m for n, m in zip(b, a)]
    t = np.clip(sum(q * e for q, e in zip(p, d)) / sum(e * e for e in d), 0, 1)
    q = [g - t * e for g, e in zip(p, d)]
    return (np.sqrt((q[0] ** 2 + q[1] ** 2) / thick ** 2 + (q[2] / wide) ** 2) - 1) * thick


def bump(t):
    return np.exp(-t * t)


def car(c):
    x = np.arange(0, 1.14, STEP)[:, None, None]
    y = np.arange(.04, c['high'] + .3, STEP)[None, :, None]
    z = np.arange(-c['tail'] - .22, c['nose'] + .16, STEP)[None, None, :]
    zf, zr = c['axles']
    r = c['tyre']
    # Main volume: plan width, a tucked sill, a shoulder and muscular haunches.
    plan = c['plan'](z) + c['flare'][0] * bump((z - zf) / .42) + c['flare'][1] * bump((z - zr) / .5)
    # Haunches follow the arch, so they fade toward the sill instead of running full height.
    side = c['side'](y) - .035 * bump((y - c['crease']) / .05) * bump((z + .05) / .75)
    waist = -c['scallop'] * bump((y - .43) / .17) * bump((z - c.get('scallopz', -.05)) / .62)
    wide = np.abs(x) - (plan + side + waist)
    top = c['deck'](z) + c['crest'][0] * bump((x - .74) / .17) * bump((z - zf) / .5) + c['crest'][1] * bump((x - .76) / .19) * bump((z - zr) / .62)
    top = top - .20 * np.maximum(0, x - .80) ** 1.5 - c.get('hoodline', .018) * bump((x - .46) / .07) * (z > .8) * np.clip((z - .8) * 3, 0, 1)
    nose = z - (c['nose'] - c['wrap'] * (x / .95) ** 2.6 - c['rake'] * np.clip(y - .42, 0, 1) - .22 * np.clip(.26 - y, 0, 1))
    tail = -z - (c['tail'] - .13 * (x / .95) ** 3 - .42 * np.clip(.42 - y, 0, 1) - c.get('kamm', .10) * np.clip(y - .72, 0, 1))
    floor = c['floor'] + .30 * np.maximum(0, -z - (c['tail'] - .62)) + .05 * np.maximum(0, z - c['nose'] + .35) - y
    body = smax(smax(wide, (y - top) * .9, c['round']), smax(nose, tail, .02), .055)
    body = smax(body, floor, .02)
    # Glasshouse with tumblehome, blended on to the deck.
    roof = c['roof'](z) - .055 * (x / .6) ** 2.4
    belt = c['belt']
    cw = c['cabin'](z) - (c['lean'] * np.maximum(0, y - belt) + .22 * np.maximum(0, y - belt) ** 2)
    cabin = smax(np.abs(x) - cw, (y - roof) * .85, .06)
    cabin = smax(cabin, .55 - y + 0 * x, .01)
    cabin = smax(cabin, smax(nose, tail, .02) + .10, .05)
    shell = smin(body, cabin, c.get('blend', .035))
    whole = shell
    arches = np.minimum(np.hypot(z - zf, y - r) - r - .032, np.hypot(z - zr, y - r) - r - .032)
    well = smax(arches, .60 - x, .02)
    for cut in c['cuts'](x, y, z):
        shell = smax(shell, -cut, .012)
    shell = smax(shell, -well, .012)
    parts = {}
    # Side glass, screen and backlight sit 8 mm below the painted pillars.
    panes = [smax(poly(z, y, c['window']), .40 - x, .01)]
    screen, back = c['screen'], c['backlight']
    panes.append(smax(smax(x - screen[2](z), np.abs(z - (screen[0] + screen[1]) / 2) - (screen[1] - screen[0]) / 2, .04), z - screen[1] + .30 * x ** 2, .012))
    if back:
        panes.append(smax(smax(x - back[2](z), np.abs(z - (back[0] + back[1]) / 2) - (back[1] - back[0]) / 2, .04), back[0] + .22 * x ** 2 - z, .012))
    glass = panes[0]
    for p in panes[1:]:
        glass = np.minimum(glass, p)
    panel = np.maximum(glass, -(cabin + .05))
    panel = np.maximum(panel, .012 - body)
    shell_paint = smax(shell, -np.maximum(panel, whole - .02), .006)
    parts['glass'] = np.maximum(np.maximum(whole + .008, panel - .014), -(whole + .035))
    # Lamps are thin slices that follow the body surface.
    for name, sheet, depth in c['lamps'](x, y, z):
        shell_paint = smax(shell_paint, -np.maximum(sheet - .010, -(whole + depth + .025)), .006)
        slab = np.maximum(np.maximum(whole + depth, sheet), -(whole + depth + .02))
        parts[name] = np.minimum(parts[name], slab) if name in parts else slab
    # Dark lining fills lamp housings, vents and wheel wells.
    lining = np.maximum(smax(whole + .055, floor, .01), -np.maximum(arches - .012, .54 - x))
    trim = [lining] + [np.broadcast_to(t, whole.shape) for t in c['trim'](x, y, z)]
    t = trim[0]
    for p in trim[1:]:
        t = np.minimum(t, p)
    parts['trim'] = t
    parts['paint'] = shell_paint
    for name, f in c.get('extra', lambda *a: [])(x, y, z):
        parts[name] = np.minimum(parts[name], f) if name in parts else np.broadcast_to(f, whole.shape)
    grid = tuple(g.ravel() for g in (x, y, z))
    return {k: extract(np.broadcast_to(v, whole.shape).astype(np.float32), grid, c['budget'].get(k, 1500)) for k, v in parts.items()}


def extract(f, grid, budget, mirror=True):
    f = f.copy()
    for i in ((slice(None), 0), (slice(None), -1), (slice(None), slice(None), 0), (slice(None), slice(None), -1), (-1,)):
        f[i] = np.maximum(f[i], .01)
    # Reflect one cell so the centre seam is welded exactly at x = 0.
    v, t, _, _ = marching_cubes(f, 0, spacing=(1, 1, 1))
    lo = np.array([g[0] for g in grid])
    st = np.array([g[1] - g[0] for g in grid])
    v = v * st + lo
    sample = RegularGridInterpolator(grid, f, bounds_error=False, fill_value=None)
    # Keep seam vertices during simplification by simplifying the mirrored whole, then clipping back.
    if mirror:
        n = len(v)
        w = np.r_[v, v * [-1, 1, 1]]
        seam = v[:, 0] < 1e-6
        remap = np.arange(2 * n)
        remap[n:][seam] = np.arange(n)[seam]
        tt = np.r_[t, remap[t[:, ::-1] + n]]
    else:
        w, tt = v, t
    ratio = 1 - min(1, budget * (2 if mirror else 1) / len(tt))
    if ratio > 0:
        w, tt = fast_simplification.simplify(w.astype(np.float32), tt.astype(np.int32), target_reduction=ratio, agg=5)
    if mirror:
        w, tt = halve(w, tt)
    use, tt = np.unique(tt, return_inverse=True)
    w, tt = w[use], tt.reshape(-1, 3)
    # Gradient normals keep highlights smooth after decimation.
    e = STEP * .7
    n = np.zeros_like(w)
    for a in range(3):
        d = np.zeros(3)
        d[a] = e
        p, q = w + d, w - d
        if mirror:
            p, q = p * 1, np.c_[np.abs(q[:, 0]), q[:, 1:]]
        n[:, a] = sample(p) - sample(q)
    if mirror:
        n[w[:, 0] < 1e-5, 0] = 0
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    fn = np.cross(w[tt[:, 1]] - w[tt[:, 0]], w[tt[:, 2]] - w[tt[:, 0]])
    flip = (fn * n[tt].sum(1)).sum(1).sum() < 0
    if flip:
        tt = tt[:, ::-1]
    return w, n, tt


def halve(w, t):
    """Slice a symmetric mesh at x = 0 so that the mirrored half meets it exactly."""
    w = [tuple(p) for p in w]
    cut, out = {}, []

    def cross(i, j):
        key = (min(i, j), max(i, j))
        if key not in cut:
            a, b = np.array(w[i]), np.array(w[j])
            p = a + (b - a) * a[0] / (a[0] - b[0])
            p[0] = 0
            w.append(tuple(p))
            cut[key] = len(w) - 1
        return cut[key]
    for tri in t:
        ring = []
        for i, j in zip(tri, np.roll(tri, -1)):
            if w[i][0] >= 0:
                ring.append(int(i))
            if w[i][0] * w[j][0] < 0:
                ring.append(cross(int(i), int(j)))
        for k in range(1, len(ring) - 1):
            out.append((ring[0], ring[k], ring[k + 1]))
    return np.array(w, np.float32), np.array(out)


def pack(mesh):
    w, n, t = mesh
    assert len(w) < 65536
    b64 = lambda a: base64.b64encode(a.tobytes()).decode()
    return [b64(np.round(w * 10000).astype('<i2')), b64(np.round(n * 127).astype('i1')), b64(t.astype('<u2'))]


def rail(x, y, z, x0, y0, z0, z1, w, h):
    return box(x, y, z, (x0, y0, (z0 + z1) / 2), (w, h, (z1 - z0) / 2), .008)


# ---- 嵐 GT: long bonnet, fastback, ducktail.
def gt():
    window = [(-1.10, .985), (-.86, 1.10), (-.35, 1.205), (.05, 1.205), (.40, 1.09), (.62, .97), (.2, .955)]

    def cuts(x, y, z):
        yield np.maximum(poly(x, y, [(-.1, .17), (.50, .17), (.60, .24), (.52, .42), (-.1, .45)]), 1.93 - z)
        yield np.maximum(poly(x, y, [(.66, .17), (.83, .22), (.82, .42), (.72, .36)]), 1.85 - z)
        yield np.maximum(poly(z, x, [(.88, .20), (1.22, .24), (1.17, .42), (.95, .39)]), .72 - y)
        yield np.maximum(poly(z, y, [(.72, .34), (.92, .40), (.88, .60), (.78, .60)]), .80 - x)
        yield np.maximum(poly(x, y, [(-.1, .14), (.62, .14), (.70, .34), (-.1, .36)]), z + 2.12)

    def lamps(x, y, z):
        yield 'lens', np.maximum(poly(x, y, [(.52, .575), (.86, .64), (.90, .70), (.83, .69), (.56, .61)]), 1.5 - z), .006
        yield 'head', np.maximum(poly(x, y, [(.50, .535), (.88, .60), (.885, .625), (.52, .562)]), 1.5 - z), .002
        yield 'tail', np.maximum(poly(x, y, [(-.1, .755), (.60, .755), (.86, .72), (.88, .745), (.62, .785), (-.1, .785)]), z + 1.75), .002
        yield 'tail', np.maximum(poly(x, y, [(.60, .67), (.84, .64), (.85, .66), (.60, .695)]), z + 1.75), .002

    def trim(x, y, z):
        yield np.maximum(box(x, y, z, (0, .115, 2.02), (.86, .012, .36), .01), z - 2.40 + .22 * (x / .86) ** 2.5)
        yield rail(x, y, z, .855, .135, -.92, .92, .11, .018)
        for i in range(4):
            yield box(x, y, z, (.09 + i * .16, .275, -2.00), (.005, .055, .14), .004)
        yield stalk(x, y, z, (.72, .84, .60), (.97, .985, .63))
        for i in range(5):
            yield box(x, y, z, (0, .20 + i * .052, 2.10), (.55, .006, .06), .003)

    def extra(x, y, z):
        mirror = box(x, (y - .015 * (x - 1)), z - .25 * (x - 1), (1.0, 1.0, .64), (.085, .05, .045), .035)
        yield 'paint', mirror
        yield 'chrome', np.minimum(*(np.maximum(np.maximum(np.hypot(x - cx, y - .305) - .050, -(np.hypot(x - cx, y - .305) - .040)), np.abs(z + 2.12) - .10) for cx in (.44, .57)))
        lip = box(x, y - .13 * (-z - 2.1), z, (0, .925, -2.14), (.74, .010, .11), .008)
        yield 'paint', np.maximum(lip, x - .74)

    return dict(
        high=1.30, nose=2.34, tail=2.24, axles=(1.38, -1.36), tyre=.345, floor=.125, crease=.60,
        plan=curve((2.34, .80), (2.0, .875), (1.38, .905), (.6, .885), (0, .87), (-.7, .885), (-1.36, .915), (-2.0, .89), (-2.24, .84)),
        side=curve((.1, -.06), (.25, -.03), (.42, -.012), (.62, .0), (.74, -.012), (.86, -.05), (1.0, -.14)),
        flare=(.045, .07), scallop=.045, crest=(.055, .075), round=.075, wrap=.42, rake=.52,
        deck=curve((2.34, .52), (2.1, .605), (1.7, .70), (1.2, .775), (.8, .835), (.4, .87), (-1.0, .88), (-1.7, .90), (-2.1, .925), (-2.24, .935)),
        roof=curve((1.12, .72), (.95, .83), (.62, 1.02), (.30, 1.175), (0, 1.262), (-.30, 1.288), (-.7, 1.262), (-1.2, 1.155), (-1.7, 1.0), (-2.05, .90), (-2.2, .80)),
        cabin=curve((1.1, .70), (.6, .785), (0, .805), (-.6, .79), (-1.2, .735), (-1.8, .62), (-2.1, .50)), belt=.92, lean=.36,
        window=window, screen=(.18, .84, curve((.18, .50), (.6, .63), (1.0, .70))), backlight=(-1.66, -.66, curve((-1.78, .43), (-1.1, .50), (-.66, .46))),
        cuts=cuts, lamps=lamps, trim=trim, extra=extra, budget=BUDGET)


# ---- 雷 V: cab-forward mid-engine wedge with side pods and a rear wing.
def hyper():
    window = [(-.52, .845), (-.42, .99), (.02, 1.055), (.38, 1.0), (.86, .83), (.35, .845)]

    def cuts(x, y, z):
        yield np.maximum(poly(x, y, [(.40, .15), (.86, .18), (.90, .33), (.60, .40), (.47, .30)]), 1.80 - z)
        yield np.maximum(poly(x, y, [(-.1, .16), (.32, .16), (.36, .24), (-.1, .26)]), 1.95 - z)
        yield np.maximum(poly(z, y, [(-.92, .36), (-.42, .30), (-.36, .40), (-.60, .74), (-.88, .74)]), .70 - x)
        yield np.maximum(poly(z, x, [(1.10, .16), (1.50, .20), (1.46, .42), (1.16, .46)]), .52 - y)
        yield np.maximum(poly(x, y, [(-.1, .16), (.72, .16), (.80, .40), (.66, .52), (-.1, .54)]), z + 2.06)
        for i in range(5):
            yield np.maximum(poly(z, x, [(-1.02 - i * .15, -.1), (-1.10 - i * .15, -.1), (-1.13 - i * .15, .34), (-1.05 - i * .15, .34)]), .62 - y)

    def lamps(x, y, z):
        yield 'head', np.maximum(poly(x, y, [(.42, .505), (.88, .575), (.92, .61), (.70, .585), (.42, .525)]), 1.3 - z), .002
        yield 'head', np.maximum(poly(x, y, [(.70, .47), (.90, .52), (.895, .535), (.70, .49)]), 1.3 - z), .002
        yield 'lens', np.maximum(poly(x, y, [(.56, .535), (.70, .57), (.88, .61), (.86, .655), (.62, .60)]), 1.3 - z), .008
        yield 'tail', np.maximum(poly(x, y, [(.10, .675), (.80, .675), (.93, .75), (.93, .775), (.78, .70), (.10, .70)]), z + 1.6), .002
        yield 'tail', np.maximum(poly(x, y, [(.80, .60), (.90, .56), (.92, .57), (.84, .635), (.80, .635)]), z + 1.6), .002

    def trim(x, y, z):
        yield np.maximum(box(x, y, z, (0, .085, 1.98), (.94, .011, .42), .01), z - 2.44 + .25 * (x / .9) ** 2.5)
        yield rail(x, y, z, .845, .105, -.95, .90, .17, .016)
        for i in range(5):
            yield box(x, y, z, (.08 + i * .155, .265, -1.98), (.005, .085, .17), .004)
        # Swan-neck wing.
        chord = y - 1.045 - .16 * (-z - 2.02) - .10 * (z + 2.02) ** 2 / .16 + .05 * bump(x / .5)
        yield np.maximum(np.maximum(np.abs(chord) - .012, np.abs(z + 2.02) - .165), x - .90)
        yield box(x, y, z, (.905, 1.02, -2.02), (.008, .085, .19), .006)
        yield np.maximum(np.maximum(np.abs(x - .42) - .010, poly(z, y, [(-1.62, .74), (-1.86, .74), (-2.16, 1.09), (-2.02, 1.12), (-1.86, 1.08)])), 0 * y - 1)
        for i in range(6):
            yield box(x, y, z, (0, .24 + i * .048, -2.02), (.70, .005, .05), .003)

    def extra(x, y, z):
        yield 'paint', box(x, y - .1 * (x - 1), z - .3 * (x - 1), (1.02, .90, .78), (.075, .038, .05), .03)
        yield 'trim', stalk(x, y, z, (.72, .70, .74), (.98, .888, .765))
        yield 'chrome', np.maximum(np.maximum(np.hypot(x - .115, y - .585) - .068, -(np.hypot(x - .115, y - .585) - .056)), np.abs(z + 2.14) - .08)
        scoop = np.maximum(smax(np.abs(x) - .15, np.abs(y - 1.06 + .05 * (z + .4)) - .055, .04), np.abs(z + .72) - .42)
        yield 'paint', np.maximum(scoop, -np.maximum(np.maximum(np.abs(x) - .125, np.abs(y - 1.055) - .032), -.75 - z))

    return dict(
        high=1.16, nose=2.36, tail=2.22, axles=(1.33, -1.34), tyre=.338, floor=.095, crease=.55,
        plan=curve((2.36, .84), (2.0, .92), (1.33, .945), (.6, .89), (.1, .86), (-.4, .915), (-1.34, .96), (-2.0, .945), (-2.22, .90)),
        side=curve((.08, -.05), (.25, -.02), (.40, .0), (.56, .0), (.68, -.02), (.80, -.07), (.95, -.18)),
        flare=(.05, .05), scallop=.10, scallopz=.12, crest=(.20, .165), round=.06, wrap=.50, rake=1.15, kamm=.35,
        deck=curve((2.36, .40), (2.1, .475), (1.7, .555), (1.2, .625), (.8, .69), (.3, .74), (-.6, .775), (-1.3, .785), (-1.8, .765), (-2.22, .735)),
        roof=curve((1.45, .54), (1.2, .665), (.8, .85), (.45, .995), (.1, 1.085), (-.2, 1.112), (-.55, 1.085), (-1.1, .97), (-1.6, .85), (-2.1, .73)),
        cabin=curve((1.4, .52), (1.0, .69), (.5, .755), (0, .765), (-.5, .70), (-1.0, .54), (-1.6, .38), (-2.1, .28)), belt=.80, lean=.52,
        window=window, screen=(.22, 1.10, curve((.22, .50), (.7, .62), (1.32, .60))), backlight=None,
        cuts=cuts, lamps=lamps, trim=trim, extra=extra, budget=BUDGET)


# ---- 虎 RS: short, square-shouldered rally hatch.
def rally():
    window = [(-1.40, 1.065), (-1.28, 1.22), (-.80, 1.315), (0, 1.33), (.36, 1.24), (.66, 1.045), (.2, 1.02)]

    def cuts(x, y, z):
        yield np.maximum(poly(x, y, [(-.1, .18), (.46, .18), (.56, .30), (.50, .50), (-.1, .52)]), 1.82 - z)
        yield np.maximum(poly(x, y, [(.64, .20), (.84, .24), (.83, .46), (.68, .42)]), 1.75 - z)
        yield np.maximum(poly(x, y, [(-.1, .645), (.44, .645), (.48, .70), (-.1, .705)]), 1.85 - z)
        yield np.maximum(poly(z, x, [(.92, .16), (1.18, .20), (1.14, .40), (.98, .38)]), .80 - y)
        yield np.maximum(poly(x, y, [(-.1, .16), (.55, .16), (.62, .34), (-.1, .36)]), z + 1.88)

    def lamps(x, y, z):
        yield 'lens', np.maximum(poly(x, y, [(.52, .62), (.86, .65), (.88, .78), (.80, .79), (.54, .73)]), 1.3 - z), .008
        yield 'head', np.maximum(poly(x, y, [(.50, .595), (.88, .625), (.885, .65), (.50, .62)]), 1.3 - z), .002
        yield 'head', np.maximum(poly(x, y, [(.50, .595), (.525, .597), (.545, .74), (.52, .735)]), 1.3 - z), .002
        yield 'tail', np.maximum(poly(x, y, [(.62, .86), (.90, .84), (.90, .87), (.65, .89), (.65, .97), (.88, .96), (.88, .985), (.62, 1.0)]), z + 1.4), .002

    def trim(x, y, z):
        yield np.maximum(box(x, y, z, (0, .125, 1.86), (.88, .013, .34), .01), z - 2.18 + .16 * (x / .86) ** 2.5)
        yield rail(x, y, z, .875, .15, -.85, .85, .11, .022)
        for i in range(4):
            yield box(x, y, z, (.10 + i * .155, .29, -1.75), (.005, .055, .13), .004)
        yield np.maximum(np.maximum(np.abs(y - 1.42 - .10 * (-z - 1.7) - .04 * bump(x / .4)) - .013, np.abs(z + 1.72) - .17), x - .72)
        yield box(x, y, z, (.725, 1.39, -1.72), (.009, .10, .20), .008)
        yield np.maximum(np.abs(x - .34) - .012, poly(z, y, [(-1.36, 1.27), (-1.62, 1.18), (-1.86, 1.43), (-1.62, 1.43)]))
        for i in range(5):
            yield box(x, y, z, (0, .22 + i * .06, 1.90), (.50, .007, .05), .003)
        yield stalk(x, y, z, (.72, .90, .58), (.97, 1.035, .61), .040, .016)
        # Roof vent and mud flaps.
        yield box(x, y + .08 * (z - .05), z, (0, 1.415, .02), (.17, .032, .16), .02)

    def extra(x, y, z):
        yield 'paint', box(x, y - .02 * (x - 1), z - .2 * (x - 1), (1.02, 1.06, .62), (.085, .06, .05), .035)
        yield 'chrome', np.maximum(np.maximum(np.hypot(x - .48, y - .315) - .060, -(np.hypot(x - .48, y - .315) - .048)), np.abs(z + 1.86) - .10)
        # Four-lamp pod on the bonnet lip.
        for cx in (.16, .40):
            yield 'trim', np.maximum(np.hypot(x - cx, y - .80) - .098, np.abs(z - 1.86) - .055)
            yield 'lens', np.maximum(np.hypot(x - cx, y - .80) - .084, np.abs(z - 1.90) - .024)

    return dict(
        high=1.50, nose=2.10, tail=1.98, axles=(1.27, -1.26), tyre=.335, floor=.14, crease=.66,
        plan=curve((2.10, .82), (1.8, .875), (1.27, .885), (.6, .87), (0, .865), (-.6, .87), (-1.26, .885), (-1.8, .87), (-1.98, .85)),
        side=curve((.1, -.045), (.25, -.02), (.42, -.005), (.70, .0), (.82, -.01), (.94, -.04), (1.06, -.13)),
        flare=(.095, .105), scallop=.03, crest=(.05, .04), round=.05, wrap=.28, rake=.30, kamm=.16,
        deck=curve((2.10, .70), (1.9, .755), (1.5, .82), (1.0, .885), (.6, .925), (0, .95), (-1.0, .98), (-1.7, 1.0), (-1.98, 1.0)),
        roof=curve((1.05, .80), (.85, .95), (.55, 1.155), (.28, 1.32), (-.05, 1.40), (-.5, 1.42), (-1.1, 1.395), (-1.5, 1.30), (-1.75, 1.12), (-1.95, .94)),
        cabin=curve((1.05, .72), (.5, .79), (0, .80), (-.8, .79), (-1.4, .755), (-1.95, .69)), belt=.98, lean=.26,
        window=window, screen=(.16, .80, curve((.16, .56), (.5, .64), (.95, .70))), backlight=(-1.86, -1.40, curve((-1.86, .60), (-1.4, .55))),
        cuts=cuts, lamps=lamps, trim=trim, extra=extra, budget=BUDGET)


BUDGET = dict(paint=14000, glass=1500, trim=4600, head=500, tail=700, lens=500, chrome=300)


def wheel():
    """Forged ten-spoke rim, tyre, disc and caliper. Axis x, outboard +x, unit tyre radius."""
    s = .021
    x = np.arange(-.40, .42, s)[:, None, None]
    y = np.arange(-1.05, 1.06, s)[None, :, None]
    z = np.arange(-1.05, 1.06, s)[None, None, :]
    r = np.hypot(y, z)
    a = np.arctan2(z, y)
    shoulder = 1 - .055 * np.clip((np.abs(x) - .22) / .12, 0, 2) ** 2
    tyre = smax(smax(r - shoulder, np.abs(x) - .345 + .10 * np.abs(r - .84), .05), .735 - r, .02)
    for g in (-.13, 0, .13):
        tyre = smax(tyre, -np.maximum(np.abs(x - g) - .014, .965 - r), .01)
    barrel = np.maximum(np.maximum(r - .745, .69 - r), np.abs(x) - .335)
    lip = np.maximum(np.maximum(r - .765, .70 - r), np.abs(x - .315) - .022)
    k = 2 * np.pi / 5
    face = .285 - .13 * np.clip(1 - r / .70, 0, 1) ** 1.5
    spokes = np.inf
    for off in (-.17, .17):
        b = (a + off + k / 2) % k - k / 2
        w = .040 + .030 * np.clip(r - .15, 0, 1)
        spokes = np.minimum(spokes, np.abs(r * np.sin(b - off * .55 * np.clip(.72 - r, 0, 1))) - w)
    spokes = np.maximum(np.maximum(spokes, r - .73), np.abs(x - face + .035) - .035)
    hub = np.maximum(r - .165, np.abs(x - .135) - .05)
    nut = np.maximum(r - .058, np.abs(x - .20) - .035)
    rim = np.minimum(smin(np.minimum(spokes, lip), hub, .04), barrel)
    disc = np.maximum(np.maximum(r - .60, .24 - r), np.abs(x + .02) - .022)
    holes = np.hypot(((r - .42 + .06 * np.sin(6 * a)) % .11) - .055, (a * 28 / np.pi % 1 - .5) * .10) - .016
    disc = np.maximum(disc, -np.where((r > .32) & (r < .56), holes, 1))
    caliper = smax(np.maximum(np.maximum(r - .665, .40 - r), np.abs(x + .02) - .095), np.abs(z * 1 - .0) * 0 + np.abs(a - np.pi / 2 - .35) * .5 - .20, .02)
    grid = (x.ravel(), y.ravel(), z.ravel())
    ex = lambda f, n: extract(np.broadcast_to(f, np.broadcast_shapes(x.shape, y.shape, z.shape)).astype(np.float32), grid, n, False)
    return dict(tyre=ex(tyre, 1500), rim=ex(rim, 4200), nut=ex(nut, 80), disc=ex(disc, 900), caliper=ex(caliper, 220))


if __name__ == '__main__':
    out = {}
    only = sys.argv[1:]
    for name, spec in (('gt', gt), ('hyper', hyper), ('rally', rally)):
        meshes = car(spec())
        print(name, {k: (len(v[0]), len(v[2])) for k, v in meshes.items()})
        out[name] = {k: pack(v) for k, v in meshes.items()}
    meshes = wheel()
    print('wheel', {k: (len(v[0]), len(v[2])) for k, v in meshes.items()})
    out['wheel'] = {k: pack(v) for k, v in meshes.items()}
    s = json.dumps(out, separators=(',', ':'))
    open('puzi/race/cars.json', 'w').write(s)
    print(len(s))
