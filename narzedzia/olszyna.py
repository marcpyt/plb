"""Korekta Olszyny po wygenerowaniu bazowego NMT skryptem teren.py.

Uruchomienie z katalogu paczki:
    python narzedzia/olszyna.py [plik-bazowy.js]
Bez argumentu pobiera bazę z dist/assets/elevation.js. Zachowuje oryginalną
oś i budynki, a w dist/assets aktualizuje route.js i elevation.js.
Zależności: Python 3, numpy i scipy.
"""
import base64
import json
import re
import sys
from pathlib import Path

import numpy as np
from scipy.interpolate import CubicHermiteSpline
from scipy.spatial import cKDTree


ASSETS = Path(__file__).resolve().parents[1] / "dist" / "assets"
ROUTE = ASSETS / "route.js"
ELEVATION = ASSETS / "elevation.js"

# Środek płaskiego grzbietu (x od około 25 do 39 m, ok. 309,3 m n.p.m.).
# Poprzednia brama [10,-96] znajdowała się jeszcze na podjeździe.
START = [31.5, -93]

# Koleiny są modelowane na potrzeby gry. Położenie nie zależy od kierunku jazdy.
# Wskazanie wierzchołka zakrętu x, z, zasięg z obu stron i głębokość w cm.
BENDS = [
    (81, 101.5, 31, 11),
    (-48.4, -69.9, 23, 9),
    (39, 21.6, 21, 8),
    (43.5, 65.6, 26, 10),
    (-98, -14.1, 23, 9),
]
STAMP = "// Olszyna Motopark · koleiny w zakrętach"


def centerline(loop):
    """Zamknięty Catmull–Rom z parametryzacją dośrodkową, jak w terrain.js."""
    dt = np.sqrt(np.linalg.norm(np.roll(loop, -1, axis=0) - loop, axis=1))
    knots = np.r_[0, np.cumsum(dt)]
    slopes = (np.roll(loop, -1, axis=0) - loop) / dt[:, None]
    prev = np.roll(dt, 1)
    tangents = (slopes * prev[:, None] + np.roll(slopes, 1, axis=0) * dt[:, None])
    tangents /= (dt + prev)[:, None]
    curve = CubicHermiteSpline(knots, np.vstack((loop, loop[0])),
                               np.vstack((tangents, tangents[0])))
    samples = np.linspace(0, knots[-1], 30001)
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(curve(samples), axis=0), axis=1))]

    def at(distance):
        return curve(np.interp(np.mod(distance, arc[-1]), arc, samples))

    return at, np.interp(knots[:-1], samples, arc)


def wheel_paths(loop):
    """Przebieg pary śladów po wewnętrznej stronie każdego łuku."""
    at, station = centerline(loop)
    for k, (x, z, span, depth) in enumerate(BENDS):
        apex = station[np.argmin(np.sum((loop - [x, z]) ** 2, axis=1))]
        d = np.linspace(-span, span, span * 20 + 1)
        p = at(apex + d)
        tangent = at(apex + d + 2.2) - at(apex + d - 2.2)
        tangent /= np.linalg.norm(tangent, axis=1)[:, None]
        normal = np.column_stack((-tangent[:, 1], tangent[:, 0]))
        inside = np.sign((at(apex + 5) - at(apex)) @ normal[len(d) // 2])
        # Łagodne przejście od szerokiego najazdu do ścięcia zakrętu.
        center = inside * (0.25 + 0.85 * np.cos(np.pi * d / span))
        center += 0.12 * np.sin(d * 0.32 + k)
        fade = np.clip((span - abs(d)) / (span * 0.52), 0, 1)
        fade = fade * fade * (3 - 2 * fade)
        for side in (-1, 1):
            line = p + normal * (center + 0.84 * side)[:, None]
            weight = fade * (0.92 + 0.08 * np.sin(0.65 * d + k + side))
            yield line, weight, depth


def shape_and_paint(loop):
    """Wyżłobienia i podniesione krawędzie na siatce fizyki o kroku 1 m.

    Ta sama linia trafia na teksturę śladów. Stałe współrzędne w metrach
    pozostają w układzie świata także przy odwróceniu kierunku wyścigu.
    """
    drop = np.zeros((441, 441))
    paint = []
    for line, weight, depth in wheel_paths(loop):
        x0, z0 = np.floor(line.min(axis=0) - 2).astype(int)
        x1, z1 = np.ceil(line.max(axis=0) + 2).astype(int)
        zz, xx = np.mgrid[z0:z1+1, x0:x1+1]
        r, j = cKDTree(line).query(np.stack((xx, zz), axis=-1))
        groove = np.exp(-0.5 * (r / 0.43) ** 2)
        rim = 0.17 * np.exp(-0.5 * ((r - 0.92) / 0.26) ** 2)
        drop[zz + 220, xx + 220] += depth * weight[j] * (groove - rim)
        paint.append(np.round(np.column_stack((line, weight))[::8], 2).tolist())
    return np.rint(drop).astype(int), paint


def main(source):
    route = ROUTE.read_text(encoding="utf-8")
    base = source.read_text(encoding="utf-8")
    if STAMP in base:
        raise SystemExit("Koleiny są już w tej siatce. Podaj świeży wynik teren.py jako argument.")
    loop = np.array(json.loads(re.search(r"loop:(.*?),start:", route)[1]))
    raw = base64.b64decode(re.search(r'elevation\s*=\s*"([^"]+)"', base)[1])
    grid = np.frombuffer(raw, "<u2").reshape(441, 441).astype(int)
    drop, paint = shape_and_paint(loop)
    payload = base64.b64encode((grid - drop).astype("<u2").tobytes()).decode("ascii")
    src = base.split("export const elevation", 1)[0].rstrip()
    heights = f'{src}\n{STAMP}\nexport const elevation = "{payload}";\n'
    route = re.sub(r"start:\[[^\]]+\]", "start:" + json.dumps(START), route, count=1)
    route = re.sub(r",ruts:\[.*?\](?=\s*\};)", "", route, flags=re.S)
    paint_js = ",\n".join(json.dumps(a, separators=(",", ":")) for a in paint)
    route = route.rstrip().removesuffix("};") + ",ruts:[\n" + paint_js + "\n]};\n"
    route = "// Olszyna Motopark. Oś i hala z dist2, start na grzbiecie, koleiny [x,z,nacisk].\n" + route[route.index("export const route"):]
    ROUTE.write_text(route, encoding="utf-8")
    ELEVATION.write_text(heights, encoding="utf-8")
    print("Olszyna: start", START, "zakrętów", len(BENDS),
          "obniżenie do", drop.max(), "cm, brzegi do", -drop.min(), "cm")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else ELEVATION)
