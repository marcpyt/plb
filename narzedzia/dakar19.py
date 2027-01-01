"""Przeliczenie terenu Dakar Drift z arkusza GUGiK M-34-62-B-b-3-1.
NMT 1 m, skanowanie laserowe 10.04.2019, PL-EVRF2007-NH, PL-1992.
https://opendata.geoportal.gov.pl/NumDaneWys/NMT/72836/72836_864085_M-34-62-B-b-3-1.asc

Z katalogu paczki uruchom python narzedzia/dakar19.py ruda2019.asc.
Skrypt wymaga numpy, scipy i pyproj. Oś, drzewa i odnośnik do ortofotomapy
są wczytywane z istniejącego dist/assets/dakar.js.
"""
import argparse
import base64
import json
from pathlib import Path

import numpy as np
from pyproj import Transformer
from scipy import ndimage as ndi
from scipy.interpolate import CubicHermiteSpline
from scipy.spatial import cKDTree

ASSET = Path(__file__).resolve().parents[1] / "dist/assets/dakar.js"
CENTER_E, CENTER_N = 6563036., 5572733.990731717  # PL-2000 strefa 6
Z, X = np.mgrid[-220:221, -220:221]


def read_grid(filename):
    """Próbkowanie NMT zgodne z pikselami wycinka ortofotomapy."""
    east, north = Transformer.from_crs(2177, 2180, always_xy=True).transform(
        CENTER_E + X, CENTER_N - Z)
    with open(filename, encoding="ascii") as f:
        header = dict(f.readline().split() for _ in range(6))
        header = {key.lower(): float(value) for key, value in header.items()}
        if header["cellsize"] != 1:
            raise ValueError("Oczekiwano arkusza NMT 1 m")
        x0 = header.get('xllcenter', header.get('xllcorner', 0) + .5)
        y0 = header.get('yllcenter', header.get('yllcorner', 0) + .5)
        rows = y0 + header["nrows"] - 1 - north
        start, last = int(np.floor(rows.min())), int(np.ceil(rows.max()))
        if start < 0 or last >= header["nrows"]:
            raise ValueError("Arkusz nie obejmuje obszaru gry")
        # Do interpolacji wystarczą wiersze z obszaru mapy i obie próbki brzegowe.
        grid = np.loadtxt(f, skiprows=start, max_rows=last-start+1)
    if grid.shape != (last-start+1, header["ncols"]):
        raise ValueError("Brak części danych NMT w obrębie toru")
    raw = ndi.map_coordinates(grid, [rows - start, east - x0], order=1)
    if not (270 < raw.min() and raw.max() < 340):
        raise ValueError("Sprawdź zakres i układ współrzędnych arkusza 72836_864085")
    return raw


def route_profile(loop):
    """Zamknięta krzywa Catmulla–Roma, interpolacja dośrodkowa tak jak w grze."""
    p = np.array(loop)
    edges = np.roll(p, -1, axis=0) - p
    steps = np.sqrt(np.linalg.norm(edges, axis=1))
    v = edges / steps[:, None]
    prev = np.roll(steps, 1)
    derivative = ((np.roll(v, 1, axis=0) * steps[:, None] + v * prev[:, None])
                  / (steps + prev)[:, None])
    knots = np.r_[0, steps.cumsum()]
    spline = CubicHermiteSpline(knots, np.vstack((p, p[0])),
                               np.vstack((derivative, derivative[0])))
    pts = spline(np.linspace(0, knots[-1], 20001))
    dist = np.r_[0, np.linalg.norm(np.diff(pts, axis=0), axis=1).cumsum()]
    s = np.linspace(0, dist[-1], round(dist[-1] * 10), endpoint=False)
    points = np.column_stack([np.interp(s, dist, a) for a in pts.T])
    return s, points


def route_data():
    module = ASSET.read_text(encoding="utf-8")
    return json.loads(module.split("export const dakarRoute = ", 1)[1].strip().rstrip(";"))


def profile(terrain, points):
    x, z = points.T
    return ndi.map_coordinates(terrain, [z + 220, x + 220], order=1)


# Położenie na osi (m od bramy), docelowa wysokość (m), długości podjazdu i zjazdu.
# Współrzędne wierzchołków odpowiadają trzem lokalnym maksimom NMT z 2019 r.
# Podana wysokość dotyczy całej hopki ponad linią łączącą jej podstawy.
JUMPS = [
    (1.4, 1.5, 10.6, 12.5),
    (808.2, 2.0, 16., 19.),
    (1335.7, 1.5, 12., 13.),
]


def ease(t):
    t = np.clip(t, 0., 1.)
    return t * t * (3 - 2 * t)


def along_grid(s, points, closed=True):
    """Odległość od osi i położenie wzdłuż pętli z rzutem na styczną."""
    coords = np.c_[X.ravel(), Z.ravel()]
    distance, nearest = cKDTree(points).query(coords)
    direction = np.roll(points, -1, axis=0) - np.roll(points, 1, axis=0)
    if not closed:
        direction[0] = points[1] - points[0]
        direction[-1] = points[-1] - points[-2]
    direction /= np.linalg.norm(direction, axis=1)[:, None]
    offset = np.sum((coords - points[nearest]) * direction[nearest], axis=1)
    return distance.reshape(X.shape), (s[nearest] + offset).reshape(X.shape)


def relief(y, s, location, up, down):
    """Wysokość wierzchołka względem nachylonej podstawy."""
    length = s[-1] + s[1]
    a, peak, b = np.interp([location - up, location, location + down],
                           s, y, period=length)
    return a, b, peak - (a * down + b * up) / (up + down)


def build_terrain(raw, loop):
    s, points = route_profile(loop)
    length = s[-1] + s[1]
    distance, _ = along_grid(s, points)

    # Wygładzenie pojedynczych odchyleń pomiaru, mocniejsze na jezdni.
    clean = raw + np.clip(ndi.median_filter(raw, 3) - raw, -1., 1.) * .52
    terrain = ndi.gaussian_filter(clean, .61)
    road = ndi.gaussian_filter(terrain, 1.22)
    terrain += (road - terrain) * ease((6 - distance) / 2)

    # Łagodne, szerokie najazdy w miejscach widocznych w profilu NMT.
    # Zachowujemy część nierówności i istniejące nachylenie podstawy.
    axis = profile(terrain, points)
    measured = profile(raw, points)
    for location, target, up, down in JUMPS:
        a, b, initial = relief(axis, s, location, up, down)
        # Rzut na fragment osi w obrębie hopki obejmuje także pobocza.
        # Tłumimy zmianę wysokości przy zbliżeniu do sąsiedniej nitki.
        local = (s - location + length / 2) % length - length / 2
        nearby = np.where(np.abs(local) < 36)[0]
        order = nearby[np.argsort(local[nearby])]
        lateral, delta = along_grid(local[order], points[order], closed=False)
        other = cKDTree(points[np.abs(local) >= 36]).query(np.c_[X.ravel(), Z.ravel()])[0]
        q = np.where(delta < 0, -delta / up, delta / down)
        weight = (ease((1 - q) / .32) * ease((8.5 - lateral) / 5.2)
                  * ease((other.reshape(X.shape) - 1.8) / 3.6))
        baseline = a + (b - a) * (delta + up) / (up + down)
        bump = .5 * (1 + np.cos(np.pi * np.minimum(1, q)))
        # Wysokość docelowa uwzględnia już istniejące wzniesienie.
        share = .92
        height = (target - (1 - share) * initial) / share
        terrain += weight * share * (baseline + height * bump - terrain)

    # Kodowanie z dokładnością do centymetra w tej samej siatce dla grafiki i kolizji.
    terrain = np.round(terrain, 2)
    result = profile(terrain, points)
    print(f"Długość {length:.1f} m, zakres na osi {result.min():.2f}–{result.max():.2f} m")
    for location, target, up, down in JUMPS:
        original = relief(measured, s, location, up, down)[2]
        current = relief(result, s, location, up, down)[2]
        print(f"Hopka {location:.1f} m od startu, NMT {original:.2f} m, gra {current:.2f} m")
    return terrain


def main():
    parser = argparse.ArgumentParser(description="Tworzy siatkę wysokości toru Dakar Drift")
    parser.add_argument("nmt", type=Path, help="NMT GUGiK 72836_864085_M-34-62-B-b-3-1.asc")
    args = parser.parse_args()
    data = route_data()
    terrain = build_terrain(read_grid(args.nmt), data["loop"])
    encoded = np.rint((terrain - 270) * 100).astype("<u2")
    data["elevation"] = base64.b64encode(encoded.tobytes()).decode("ascii")
    data["jumpMeters"] = [j[0] for j in JUMPS]
    header = "// Ruda Śląska, Dakar Drift. GUGiK. Orto 2015, drzewa LiDAR 2012, NMT 2019 z korektą trzech hopek.\n"
    module = "export const dakarRoute = " + json.dumps(data, separators=(",", ":")) + ";\n"
    ASSET.write_text(header + module, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
