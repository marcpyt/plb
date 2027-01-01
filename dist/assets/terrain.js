import { P as Vector3 } from "./engine.js";
import { elevation } from "./elevation.js";

export const gridCells = 440,
  gridSize = gridCells + 1,
  gridArea = gridSize ** 2,
  cellSize = 440 / gridCells;
const limit = (n, a, b) => Math.max(a, Math.min(b, n));
const mod = (n, m) => ((n % m) + m) % m;
function readTerrain(encoded = elevation, cells = gridCells, borderScale = 1) {
  const size = cells+1, half=cells/2;
  const data = atob(encoded);
  if (data.length !== 2 * size * size) throw Error("Niekompletna siatka wysokości");
  const heights = new Float32Array(size*size);
  for (let i = 0; i < heights.length; i++) {
    const x = (i % size) - half,
      z = Math.floor(i / size) - half;
    const edge = Math.max(0, 30 - (half-Math.abs(x))*borderScale, 30 - (half-Math.abs(z))*borderScale);
    // Y=0 względem lokalnego poziomu odniesienia danego toru. Ogranicznik mapy poza obszarem wyścigu.
    heights[i] =
      (data.charCodeAt(2 * i) + 256 * data.charCodeAt(2 * i + 1)) * 0.01 - 30 + edge * edge * (borderScale < 1 ? 0.0016 : 0.015);
  }
  return heights;
}
function sample(values, x, z, triangles, step, gridCells) {
  const gridSize = gridCells+1;
  const u = limit(x / step + gridCells/2, 0, gridCells),
    v = limit(z / step + gridCells/2, 0, gridCells);
  const a = Math.min(Math.floor(u), gridCells - 1),
    b = Math.min(Math.floor(v), gridCells - 1);
  const s = u - a,
    t = v - b,
    i = b * gridSize + a;
  const h0 = values[i],
    h1 = values[i + 1],
    h2 = values[i + gridSize],
    h3 = values[i + gridSize + 1];
  if (triangles)
    return s + t <= 1 ? h0 + (h1 - h0) * s + (h2 - h0) * t : h3 + (h2 - h3) * (1 - s) + (h1 - h3) * (1 - t);
  return (h0 * (1 - s) + h1 * s) * (1 - t) + (h2 * (1 - s) + h3 * s) * t;
}
export function createTrack(config, count, Curve) {
  const data = config.data,
    gridCells = data.cells || 440, gridSize=gridCells+1, gridArea=gridSize*gridSize,
    cellSize = data.size / gridCells, half = data.size / 2,
    heights = readTerrain(data.elevation,gridCells,data.borderScale),
    heightsRapier = new Float32Array(gridArea);
  const heightAt = (x, z) => sample(heights, x, z, true, cellSize, gridCells);
  const curve = new Curve(
    data.loop.map(([x, z]) => new Vector3(x, 0, z)),
    true,
    "centripetal",
  );
  curve.arcLengthDivisions = 4000;
  let points = curve.getSpacedPoints(count).slice(0, count);
  const length = curve.getLength(),
    spacing = length / count;
  const start = new Vector3(data.start[0], 0, data.start[1]);
  const first = points.reduce(
    (best, p, i) => (p.distanceToSquared(start) < points[best].distanceToSquared(start) ? i : best),
    0,
  );
  points = points.slice(first).concat(points.slice(0, first));
  if (config.reverse) points = [points[0], ...points.slice(1).reverse()];
  const pointAt = (i) => points[mod(i, count)];
  const trackY = Float32Array.from(points, (p) => (p.y = heightAt(p.x, p.z)));
  const T = points.map((_, i) =>
    pointAt(i + 1)
      .clone()
      .sub(pointAt(i - 1))
      .setY(0)
      .normalize(),
  );
  const tangentAt = (i) => T[mod(i, count)];
  const curv = Float32Array.from(points, (_, i) => {
    const a = tangentAt(i - 6),
      b = tangentAt(i + 6);
    return Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.dot(b))) / (12 * spacing);
  });
  // Ujemne indeksy dojazdu istnieją tylko przed pierwszym wjazdem na pętlę.
  // Późniejsze okrążenia korzystają wyłącznie z zamkniętej trasy.
  let approach = null;
  if (data.entry) {
    const source = (config.reverse && data.entryReverse) || data.entry;
    const anchors=source.slice(0,-1).map(([x,z])=>new Vector3(x,0,z));
    anchors.push(new Vector3(points[0].x,0,points[0].z));
    const lane=new Curve(anchors,false,"centripetal");
    lane.arcLengthDivisions=512;
    const steps=Math.max(2,Math.round(lane.getLength()/spacing));
    const chain=lane.getSpacedPoints(steps);
    for(const p of chain)p.y=heightAt(p.x,p.z);
    const lanePoint=i=>i>=0?pointAt(i):chain[Math.max(0,steps+i)];
    const laneTangent=i=>i>=0?tangentAt(i):lanePoint(i+1).clone().sub(lanePoint(i-1)).setY(0).normalize();
    const laneBend=i=>{
      if(i>=0)return curv[mod(i,count)];
      const a=laneTangent(i-5), b=laneTangent(i+5);
      return Math.abs(Math.atan2(a.x*b.z-a.z*b.x,a.dot(b)))/(10*spacing);
    };
    approach={pointAt:lanePoint,tangentAt:laneTangent,curvAt:laneBend,steps,spacing,chain,length:lane.getLength()};
  }

  const dist = new Float32Array(gridArea).fill(100),
    nearest = new Int16Array(gridArea).fill(-1);
  const range = data.distRange || 34;
  // Szczegółowa mapa potrzebuje dystansu tylko w pasie otaczającym jezdnię.
  for (let k = -(approach?.steps || 0); k < count; k++) {
    const p = k < 0 ? approach.pointAt(k) : points[k],
      q = k < 0 ? approach.pointAt(k+1) : pointAt(k + 1),
      dx = q.x - p.x,
      dz = q.z - p.z,
      den = dx * dx + dz * dz || 1;
    const x0 = Math.max(0, Math.floor((p.x + half - range) / cellSize)),
      x1 = Math.min(gridCells, Math.ceil((p.x + half + range) / cellSize));
    const z0 = Math.max(0, Math.floor((p.z + half - range) / cellSize)),
      z1 = Math.min(gridCells, Math.ceil((p.z + half + range) / cellSize));
    for (let row = z0; row <= z1; row++)
      for (let col = x0; col <= x1; col++) {
        const i = row * gridSize + col,
          rx = col * cellSize - half - p.x,
          rz = row * cellSize - half - p.z;
        const t = limit((rx * dx + rz * dz) / den, 0, 1),
          d2 = (rx - t * dx) ** 2 + (rz - t * dz) ** 2;
        if (d2 < dist[i] * dist[i]) {
          dist[i] = Math.sqrt(d2);
          nearest[i] = k<0 ? 0 : t > 0.5 ? (k + 1) % count : k;
        }
      }
  }
  for (let row = 0; row < gridSize; row++)
    for (let col = 0; col < gridSize; col++) {
      heightsRapier[col * gridSize + row] = heights[row * gridSize + col];
    }
  return {
    ...config,
    heights,
    heightsRapier,
    dist,
    nearest,
    curve,
    length,
    spacing,
    P: points,
    T,
    curv,
    trackY,
    pointAt,
    tangentAt,
    curvAt: (i) => curv[mod(i, count)],
    heightAt,
    heightTri: heightAt,
    distAt: (x, z) => sample(dist, x, z, false, cellSize, gridCells),
    approach,
    jumps: (data.jumpMeters || []).map(m => ({
      i0: mod(Math.round((config.reverse ? -m : m) / spacing), count), up: 0
    })),
    craters: [],
  };
}
