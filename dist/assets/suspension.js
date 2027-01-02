import {
  P as Vector3,
  il as InstancedMesh,
  bi as Group,
  fu as Cylinder,
  L as Material,
  dd as Sphere,
  pd as Tube,
  mu as Curve,
  xn as Quaternion,
  _r as Matrix4,
} from "./engine.js";

// Wymiary w metrach, w układzie ramy. Osie +X w lewo kierowcy, +Y w górę, +Z do przodu.
// Każdy wiersz opisuje przód, potem tył.
// [odsunięcie osi dolnej, Y, półrozstaw tulei, przesunięcie osi górnej, wysokość osi,
//  mocowanie sprężyny X,Y,ΔZ, część długości wahacza pod mocowanie, skok od wyprostu].
const frames = {
  barracuda: [
    [0.273, -0.455, 0.192, 0.025, 0.247, 0.306, 0.08, -0.102, 0.69, 0.305],
    [0.327, -0.46, 0.234, 0.028, 0.248, 0.399, 0.296, 0.345, 0.73, 0.318],
  ],
  st4: [
    [0.291, -0.474, 0.205, 0.031, 0.243, 0.382, 0.036, -0.074, 0.69, 0.283],
    [0.325, -0.48, 0.247, 0.025, 0.241, 0.414, 0.273, 0.279, 0.72, 0.285],
  ],
  sruba: [
    [0.242, -0.453, 0.197, 0.025, 0.246, 0.34, 0.044, -0.14, 0.71, 0.328],
    [0.306, -0.46, 0.247, 0.022, 0.251, 0.318, 0.355, 0.105, 0.76, 0.343],
  ],
  pawol: [
    [0.285, -0.478, 0.209, 0.029, 0.245, 0.375, 0.047, -0.098, 0.72, 0.3],
    [0.35, -0.48, 0.258, 0.025, 0.244, 0.443, 0.374, 0.106, 0.74, 0.307],
  ],
  luki: [
    [0.242, -0.472, 0.183, 0.026, 0.242, 0.318, 0.055, -0.112, 0.68, 0.283],
    [0.333, -0.48, 0.247, 0.024, 0.241, 0.456, 0.393, 0.019, 0.72, 0.3],
  ],
  wiktorowoz: [
    [0.254, -0.455, 0.171, 0.025, 0.25, 0.315, 0.135, -0.094, 0.69, 0.296],
    [0.296, -0.453, 0.205, 0.025, 0.244, 0.319, 0.395, 0.092, 0.73, 0.307],
  ],
  bujak: [
    [0.269, -0.471, 0.206, 0.029, 0.249, 0.371, 0.12, -0.097, 0.72, 0.315],
    [0.344, -0.477, 0.261, 0.027, 0.247, 0.445, 0.414, 0.042, 0.75, 0.322],
  ],
  cvtmt: [
    [0.26, -0.45, 0.191, 0.026, 0.244, 0.415, 0.206, -0.162, 0.71, 0.311],
    [0.323, -0.46, 0.222, 0.027, 0.242, 0.415, 0.431, 0.033, 0.73, 0.32],
  ],
  bakowoz: [
    [0.217, -0.472, 0.202, 0.031, 0.251, 0.391, 0.078, -0.186, 0.71, 0.327],
    [0.337, -0.477, 0.254, 0.026, 0.247, 0.44, 0.402, 0.02, 0.76, 0.332],
  ],
  kaimek: [
    [0.29, -0.474, 0.205, 0.031, 0.243, 0.36, 0.26, -0.2, 0.72, 0.32],
    [0.34, -0.48, 0.25, 0.025, 0.241, 0.44, 0.46, 0.26, 0.74, 0.33],
  ],
  jarecki: [
    [0.28, -0.474, 0.2, 0.03, 0.243, 0.37, -0.02, -0.08, 0.7, 0.3],
    [0.33, -0.48, 0.245, 0.025, 0.241, 0.44, 0.2, 0.22, 0.73, 0.3],
  ],
  tomalowoz: [
    [0.157, -0.535, 0.181, 0.028, 0.212, 0.45, 0.125, -0.054, 0.78, 0.305],
    [0.175, -0.515, 0.232, 0.015, 0.218, 0.385, 0.366, 0.120, 0.82, 0.328],
  ],
};
const cache = new Map();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const H = 0.268,
  hubOffset = 0.144,
  lowerOffset = 0.115;
export function axleSetup(spec, k) {
  const id = spec.key + (k < 2 ? ":front" : ":rear");
  if (cache.has(id)) return cache.get(id);
  const [x, y, dz, dx, dy, topX, topY, topZ, ratio, travel] = frames[spec.key][k < 2 ? 0 : 1];
  const upperX = x + dx,
    upperY = y + dy,
    restY = spec.wheelY - spec.rest;
  // Geometria neutralna przy wstępnym ugięciu 9.81/(4 * 38).
  const ride = restY + 9.81 / 152,
    lowerY = ride - lowerOffset,
    ball = spec.wheelX - hubOffset;
  const L = Math.hypot(ball - x, lowerY - y),
    U = Math.hypot(ball - upperX, lowerY + H - upperY);
  function pose(a) {
    const lx = x + L * Math.cos(a),
      ly = y + L * Math.sin(a);
    // Górny sworzeń należy równocześnie do okręgu górnego wahacza i zwrotnicy.
    const vx = upperX - lx,
      vy = upperY - ly,
      d2 = vx * vx + vy * vy;
    const c = (H * H + d2 - U * U) / (2 * H * d2),
      s = Math.sqrt(Math.max(0, 1 / d2 - c * c));
    const nx = c * vx + s * vy,
      ny = c * vy - s * vx;
    return {
      lx,
      ly,
      ux: lx + H * nx,
      uy: ly + H * ny,
      camber: Math.atan2(-nx, ny),
      x: lx + lowerOffset * nx + hubOffset * ny,
      y: ly + lowerOffset * ny - hubOffset * nx,
    };
  }
  // Rozwiązanie odwrotne zapisujemy raz dla każdej osi. Między próbkami interpolujemy.
  const N = 256,
    table = [];
  for (let i = 0; i <= N; i++) {
    const goal = restY + (travel * i) / N;
    let lo = -1.05,
      hi = 1.05;
    for (let n = 0; n < 28; n++) {
      const a = (lo + hi) / 2;
      if (pose(a).y < goal) lo = a;
      else hi = a;
    }
    const p = pose((lo + hi) / 2);
    if (Math.abs(p.y - goal) > 1e-5 || Math.abs(Math.hypot(p.ux - upperX, p.uy - upperY) - U) > 1e-5)
      throw Error("Nieosiągalne położenie zawieszenia " + id);
    table.push(p);
  }
  const axle = {
    x,
    y,
    dz,
    upperX,
    upperY,
    topX,
    topY,
    topZ,
    ratio,
    travel,
    rest: spec.rest,
    ride,
    L,
    U,
    wheel(k, length, steer = 0) {
      const p = this.sample(length),
        sg = k % 2 ? -1 : 1,
        angle = k < 2 ? steer : 0;
      // Piasta obraca się wokół osi sworzni, nie wokół środka opony.
      const shift = hubOffset * (Math.cos(angle) - 1);
      p.x = sg * (p.x + shift * Math.cos(p.camber));
      p.y += shift * Math.sin(p.camber);
      p.z = (k < 2 ? spec.wheelZ : -spec.wheelZ) - sg * hubOffset * Math.sin(angle);
      return p;
    },
    sample(length) {
      const offset = clamp(((spec.rest - (Number.isFinite(length) ? length : spec.rest)) * N) / travel, 0, N);
      const idx = Math.min(N - 1, Math.floor(offset)),
        w = offset - idx,
        p = table[idx],
        q = table[idx + 1];
      return {
        x: p.x + (q.x - p.x) * w,
        y: p.y + (q.y - p.y) * w,
        lx: p.lx + (q.lx - p.lx) * w,
        ly: p.ly + (q.ly - p.ly) * w,
        ux: p.ux + (q.ux - p.ux) * w,
        uy: p.uy + (q.uy - p.uy) * w,
        camber: p.camber + (q.camber - p.camber) * w,
      };
    },
  };
  cache.set(id, axle);
  return axle;
}
export function makeAxles(spec) {
  return [0, 1, 2, 3].map((k) => axleSetup(spec, k));
}
export function syncWheels(vc, axles) {
  // Położenie promienia kontaktu podąża za łukiem wahacza z poprzedniego kroku fizyki.
  for (let k = 0; k < 4; k++) {
    const point = vc.wheelChassisConnectionPointCs(k),
      length = vc.wheelSuspensionLength(k);
    if (!point) continue;
    const p = axles[k].wheel(k, length > 0 ? length : axles[k].rest, k < 2 ? vc.wheelSteering(k) : 0);
    if (Math.abs(p.x - point.x) + Math.abs(p.z - point.z) > 0.00025) {
      point.x = p.x;
      point.z = p.z;
      vc.setWheelChassisConnectionPointCs(k, point);
    }
  }
}
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const UP = V(0, 1, 0),
  tube = new Cylinder(1, 1, 1, 10),
  ball = new Sphere(1, 10, 7);
class Helix extends Curve {
  getPoint(t, out = V()) {
    const a = t * Math.PI * 2 * 9;
    return out.set(0.044 * Math.cos(a), t - 0.5, 0.044 * Math.sin(a));
  }
}
const coil = new Tube(new Helix(), 126, 0.0075, 6, false);

// Zamiast osobnych wywołań WebGL dla każdej tulei, każda para geometria/materiał ma własny bufor.
function makeBatch(root, geometry, mat, count) {
  const mesh = new InstancedMesh(geometry, mat, count);
  mesh.name = "Elementy zawieszenia";
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  root.add(mesh);
  const position = V(),
    rotation = new Quaternion(),
    size = V(),
    matrix = new Matrix4(),
    delta = V();
  let next = 0;
  return () => {
    const id = next++;
    if (id >= count) throw Error("Przekroczono pojemność bufora zawieszenia");
    mesh.count = next;
    return (a, b, r = 1) => {
      delta.subVectors(b, a);
      const h = delta.length();
      position.lerpVectors(a, b, 0.5);
      if (h > 1e-8) rotation.setFromUnitVectors(UP, delta.multiplyScalar(1 / h));
      matrix.compose(position, rotation, size.set(r, geometry === ball ? r : h, r));
      mesh.setMatrixAt(id, matrix);
      mesh.instanceMatrix.needsUpdate = true;
    };
  };
}
function framePoints(root) {
  const arrays = [];
  root.traverse((n) => {
    if (n.isMesh && /^(frame|lime|steel)$/.test(n.material?.name)) {
      n.updateWorldMatrix(true, false);
      const attr = n.geometry.attributes.position;
      for (let k = 0; k < attr.count; k++) {
        const p = V().fromBufferAttribute(attr, k).applyMatrix4(n.matrixWorld);
        if (Math.abs(p.z) > 0.53) arrays.push(p);
      }
    }
  });
  return (p) => {
    let result = null,
      limit = Infinity;
    for (const q of arrays) {
      const d = p.distanceToSquared(q);
      if (d < limit) {
        result = q;
        limit = d;
      }
    }
    return result;
  };
}
export function buildSuspension(root, spec, wheels, options) {
  const tomal = spec.key === "tomalowoz";
  // Punkty ramy modelu pokrywają się z osiami tulei.
  const nearest = tomal ? () => null : framePoints(root),
    rig = new Group();
  rig.name = "Zawieszenie";
  root.add(rig);
  const joints = new Material({ color: 0x586371, metalness: 0.67, roughness: 0.36 });
  const bright = new Material({ color: 0xc2c9ce, metalness: 0.75, roughness: 0.29 });
  const dark = new Material({ color: 0x24282b, metalness: 0.35, roughness: 0.72 });
  const metal = makeBatch(rig, tube, joints, 110),
    silver = makeBatch(rig, tube, bright, 72),
    rubber = makeBatch(rig, tube, dark, 48);
  const bits = makeBatch(rig, ball, joints, 48),
    bodies = makeBatch(rig, tube, options.shockMat, 4);
  const arms = [0, 1].map((i) =>
    makeBatch(rig, tube, Array.isArray(options.armMat) ? options.armMat[i] : options.armMat, 16),
  );
  // Dodatkowe ukośne profile spinające dolne trójkąty z podparciem sprężyny.
  const webs = tomal ? [0,1].map(i=>makeBatch(rig,tube,options.armMat,8)) : null;
  const reservoirs = tomal ? makeBatch(rig,tube,bright,4) : null;
  const helix = tomal ? new Tube(new Helix(), 144, .0105, 7, false) : coil;
  const springs = options.springMat.map((m) => makeBatch(rig, helix, m, 2));
  function mount(p, zAxis = true) {
    const q = nearest(p);
    if (q && p.distanceToSquared(q) > 0.0001) metal()(p, q, 0.023);
    const d = zAxis ? V(0, 0, 0.033) : V(0.033, 0, 0);
    rubber()(p.clone().sub(d), p.clone().add(d), 0.032);
    d.multiplyScalar(1.23);
    silver()(p.clone().sub(d), p.clone().add(d), 0.015);
  }
  const rackY = options.rack.y,
    rackZ = spec.wheelZ + options.rack.dz,
    diffY = options.diff.y;
  metal()(V(-0.224, rackY, rackZ), V(0.224, rackY, rackZ), 0.036);
  rubber()(V(-0.145, diffY, -spec.wheelZ), V(0.145, diffY, -spec.wheelZ), 0.102);
  metal()(V(-0.095, diffY, -spec.wheelZ), V(0.095, diffY, -spec.wheelZ), 0.119);
  const axles = makeAxles(spec);
  const corners = wheels.map((wheel, k) => {
    const g = axles[k],
      sign = Math.sign(wheel.x),
      z = wheel.z,
      front = k < 2,
      m = front ? 0 : 1;
    const point = (x, y, dz = 0) => V(sign * x, y, z + dz);
    const top = point(g.topX, g.topY, g.topZ);
    mount(top, false);
    if(tomal)metal()(top,point(g.topX,g.topY,g.topZ-.086),.019);
    const carrier = point(g.x, g.y),
      high = point(g.upperX, g.upperY);
    const low1 = point(g.x, g.y, g.dz),
      low2 = point(g.x, g.y, -g.dz);
    const high1 = point(g.upperX, g.upperY, g.dz * 0.86),
      high2 = point(g.upperX, g.upperY, -g.dz * 0.86);
    [low1, low2, high1, high2].forEach((p) => mount(p));
    metal()(low1, low2, 0.018);
    metal()(high1, high2, 0.017);
    metal()(low1, high1, 0.017);
    metal()(low2, high2, 0.017);
    metal()(top, high, 0.02);
    const bridge = front ? point(0.195, rackY, options.rack.dz) : point(0.13, diffY);
    metal()(bridge, carrier, 0.017);
    metal()(bridge, high, 0.015);
    const [legA, legB, legC, legD, cross, brace] = Array.from({ length: 6 }, arms[m]);
    const [upright, hub, shaft, rod, eye] = Array.from({ length: 5 }, metal);
    const [piston, topCap, baseCap, stub] = Array.from({ length: 4 }, silver);
    const [bootA, bootB, stop] = Array.from({ length: 3 }, rubber);
    // 4x4: przednia półoś od wyjścia dyferencjału (obudowa jest w modelu GLB) do piasty.
    const fd = front && options.frontDiff;
    const halfShaft = fd && [metal(), metal(), rubber(), rubber(), bits(), bits()];
    const fdIn = V(),
      fdZ = z - 0.03;
    const [upperPin, lowerPin, eyePin, topPin, knuckle, shaftPin] = Array.from({ length: 6 }, bits);
    const web=tomal ? [webs[m](),webs[m](),webs[m](),webs[m]()] : null;
    const can=tomal ? reservoirs() : null;
    const shock = bodies(),
      spring = springs[m]();
    topPin(top, top, 0.037);
    const lower = V(),
      upper = V(),
      inboard = V(),
      outer = V(),
      left = V(),
      right = V(),
      seat = V(),
      base = V(),
      end = V(),
      arm = V(),
      inner = V(),
      tmp = V();
    const local = V();
    wheel.pivot.name = front ? "Koło przednie" : "Koło tylne";
    return (length, steer, spin) => {
      const p = g.wheel(k, length, steer);
      lower.set(sign * p.lx, p.ly, z);
      upper.set(sign * p.ux, p.uy, z);
      inboard.lerpVectors(lower, upper, lowerOffset / H);
      outer.set(p.x, p.y, p.z);
      wheel.pivot.position.copy(outer);
      wheel.pivot.rotation.set(0, front ? steer : 0, sign * p.camber, "ZYX");
      wheel.spin.rotation.x = spin;
      legA(low1, lower, tomal && front ? .029 : .021);
      legB(low2, lower, tomal && front ? .029 : .021);
      legC(high1, upper, 0.017);
      legD(high2, upper, 0.017);
      left.lerpVectors(low1, lower, g.ratio);
      right.lerpVectors(low2, lower, g.ratio);
      cross(left, right, 0.021);
      if(web){
        const p=tmp.lerpVectors(low1,lower,.26),q=local.lerpVectors(low2,lower,.26);
        web[0](p,q,.015);
        web[1](p,right,.015);
        web[2](q,left,.015);
        web[3](low1,low2,.023);
      }
      brace(tmp.lerpVectors(high1, upper, 0.14), local.lerpVectors(high2, upper, 0.14), 0.013);
      // Dolne ucho leży na poprzeczce dolnego wahacza przy dowolnym ugięciu.
      base.lerpVectors(left, right, 0.5);
      eye(tmp.lerpVectors(left, right, 0.29), local.lerpVectors(left, right, 0.71), 0.029);
      eyePin(base, base, 0.037);
      upright(lower, upper, 0.035);
      hub(inboard, outer, 0.046);
      upperPin(upper, upper, 0.038);
      lowerPin(lower, lower, 0.04);
      stub(outer, tmp.copy(outer).addScaledVector(local.subVectors(outer, inboard), -0.73), 0.061);
      if(can){
        tmp.copy(top);tmp.z-=.086;
        local.lerpVectors(top,base,.31);local.z-=.086;
        can(tmp,local,.031);
      }
      const len = base.distanceTo(top);
      const along = (d) => tmp.lerpVectors(top, base, clamp(d / len, 0, 1));
      const bodyLen = Math.min(front ? 0.196 : 0.295, len * 0.68);
      shock(top, along(bodyLen), 0.029);
      piston(tmp.lerpVectors(top, base, 0.25), base, 0.015);
      stop(along(bodyLen), local.lerpVectors(top, base, (bodyLen + 0.035) / len), 0.026);
      seat.copy(along(0.041));
      end.copy(along(len - 0.063));
      spring(seat, end);
      topCap(seat, along(0.057), 0.056);
      baseCap(end, along(len - 0.079), 0.054);
      if (front) {
        inner.set(sign * 0.191 + Math.sin(steer) * 0.08, rackY, rackZ);

        arm
          .set(-sign * 0.024, 0.012, 0.123)
          .applyQuaternion(wheel.pivot.quaternion)
          .add(inboard);
        rod(inboard, arm, 0.018);
        shaft(inner, arm, 0.013);
      } else {
        inner.set(sign * 0.108, diffY, z);
        arm.copy(inboard);
        rod(inner, arm, 0.021);
        shaft(inner, tmp.lerpVectors(inner, arm, 0.48), 0.026);
      }
      if (fd) {
        const [rodF, tubeF, bootF1, bootF2, pinF1, pinF2] = halfShaft;
        fdIn.set(sign * 0.135, options.frontDiff.y, fdZ);
        rodF(fdIn, inboard, 0.02);
        tubeF(fdIn, tmp.lerpVectors(fdIn, inboard, 0.42), 0.025);
        bootF1(fdIn, tmp.lerpVectors(fdIn, inboard, 0.16), 0.038);
        bootF2(inboard, tmp.lerpVectors(fdIn, inboard, 0.86), 0.04);
        pinF1(fdIn, fdIn, 0.044);
        pinF2(inboard, inboard, 0.046);
      }
      bootA(inner, tmp.lerpVectors(inner, arm, 0.16), front ? 0.027 : 0.04);
      bootB(arm, tmp.lerpVectors(inner, arm, 0.87), front ? 0.024 : 0.042);
      knuckle(arm, arm, front ? 0.027 : 0.047);
      shaftPin(inner, inner, front ? 0.027 : 0.049);
    };
  });
  const update = (k, travel, steer, spin) => corners[k](travel, steer, spin);
  update.rig = rig;
  update.axles = axles;
  for (let k = 0; k < 4; k++) update(k, spec.rest, 0, 0);
  return update;
}
