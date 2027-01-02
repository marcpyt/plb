// Fizyka klasyczna – wierne przeniesienie modelu z wersji plbsz (src/vehicle.js) dla trasy Olszyna Motopark.
// Zawieszenie liczy Rapier (DynamicRayCastVehicleController), opony i napęd własny model: krzywa Pacejki,
// elipsa tarcia, dynamika kół, napęd na sztywną tylną oś. Bez skrzyni biegów i bez kontroli trakcji gracza.

export const classicHandling = {
  muRoad: 1.4, muOff: 1.1, kPeak: 0.11, aPeak: 0.11, shape: 1.3, rearLat: 1.0,
  wheelI: 1.1, driveI: 2.2, brakeT: 900, hbT: 2600, hbGrip: 0.45, engineBrake: 70,
  vLow: 4, lift: 0.4, sub: 4, airDamp: 2.5, airLevel: 2.0, tcSlip: 0.13,
  steerLow: 0.72, steerLat: 14, steerOver: 1.25,
};
const classicDamage = { vmaxLoss: 0.25, powerLoss: 0.45, pull: 0.12 };

// Dane napędu z plbsz (masa [kg], moc na kołach [W], siła z miejsca [N], v-max [m/s]). Wszystkie z napędem na tył.
// Geometria (koła, rama, oczy kierowcy) zostaje z bieżących modeli gry, żeby koła pasowały do grafiki.
export const classicSpecs = {
  barracuda: { mass: 650, power: 40000, launch: 5600, vmax: 30, noReverse: true },
  st4: { mass: 520, power: 35000, launch: 4900, vmax: 29.5 },
  pawol: { mass: 600, power: 38000, launch: 5300, vmax: 29.5 },
  luki: { mass: 610, power: 40000, launch: 5500, vmax: 30 },
  wiktorowoz: { mass: 590, power: 39000, launch: 5400, vmax: 30 },
  bujak: { mass: 610, power: 39000, launch: 5400, vmax: 30 },
  cvtmt: { mass: 600, power: 42000, launch: 5600, vmax: 30.5 },
  bakowoz: { mass: 640, power: 41000, launch: 5600, vmax: 30 },
  tomalowoz: { mass: 650, power: 41000, launch: 5600, vmax: 30 },
  sruba: { mass: 600, power: 38000, launch: 5300, vmax: 30, noReverse: true },
};
// Pojazdy spoza plbsz (Kaimek, Jarecki) dostają średni stosunek mocy i siły startowej do masy z plbsz.
const avg = (f) => Object.values(classicSpecs).reduce((s, v) => s + f(v), 0) / Object.keys(classicSpecs).length;
const wattsPerKg = avg((v) => v.power / v.mass), launchPerKg = avg((v) => v.launch / v.mass);

export function applyClassicSpecs(vehicleSpecs) {
  for (const spec of Object.values(vehicleSpecs)) {
    const c = classicSpecs[spec.key];
    const mass = c ? c.mass : spec.mass;
    Object.assign(spec, {
      mass,
      power: c ? c.power : Math.round(mass * wattsPerKg),
      launch: c ? c.launch : Math.round(mass * launchPerKg / 100) * 100,
      vmax: c ? c.vmax : 30,
      drive: "rwd",
      noReverse: !!(c && c.noReverse),
    });
  }
}

const H = classicHandling;
const BN = Math.tan(Math.PI / (2 * H.shape));
const curve = (s) => Math.sin(H.shape * Math.atan(BN * s));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const brakeToward = (o, dw) => (Math.abs(o) <= dw ? 0 : o - Math.sign(o) * dw);

// Krok fizyki jednego auta (car = obiekt RaceCar gry). roadHalf = połowa szerokości drogi, rotate(q,x,y,z).
export function classicStep(car, dt, roadHalf, rotate) {
  const vc = car.vc, inp = car.input, body = car.body, S = car.spec, R = S.wheelRadius;
  const fwd = vc.currentVehicleSpeed();
  car.speed = fwd;
  const p = body.translation();
  const d = car.track.distAt(p.x, p.z);
  const onRoad = 1 - smooth(roadHalf - 1, roadHalf + 3, d);
  car.onRoad = onRoad;
  const dmg = car.damage;
  const vmax = S.vmax * car.speedFactor * (0.62 + 0.38 * onRoad) * (1 - classicDamage.vmaxLoss * dmg);
  const sp = Math.abs(fwd);
  const drag = 0.05 + car.zoneDrag;
  if (Math.abs(drag - car._drag) > 0.01) { body.setLinearDamping(drag); car._drag = drag; }

  const steerMax = Math.min(H.steerLow, Math.atan(S.wheelbase * H.steerLat * car.gripMul / Math.max(sp * sp, 1)) * H.steerOver);
  const steer = Math.max(-1, Math.min(1, inp.steer + car.pull * dmg * classicDamage.pull)) * steerMax;
  for (let i = 0; i < 4; i++) { vc.setWheelEngineForce(i, 0); vc.setWheelBrake(i, 0); if (i < 2) vc.setWheelSteering(i, steer); }
  vc.updateVehicle(dt, car.R.QueryFilterFlags.EXCLUDE_DYNAMIC);

  let throttle = inp.throttle, brake = inp.brake;
  if (throttle < -0.05 && fwd > 1.0) { brake = Math.max(brake, 1); throttle = 0; }
  else if (throttle < -0.05 && S.noReverse) { brake = Math.max(brake, -throttle); throttle = 0; }
  else if (throttle > 0.05 && fwd < -1.0) { brake = Math.max(brake, 1); throttle = 0; }
  const hb = inp.handbrake || 0;
  car.hb = hb;
  const mu = (H.muOff * car.tire.off * (1 - onRoad) + H.muRoad * car.tire.road * onRoad) * car.gripMul * car.zoneGrip;

  const q = body.rotation(), lin = body.linvel(), ang = body.angvel();
  const F = rotate(q, 0, 0, 1), Lf = rotate(q, 1, 0, 0);
  const c = rotate(q, 0, S.col.y, S.col.z || 0), com = { x: p.x + c.x, y: p.y + c.y, z: p.z + c.z };
  const W = [];
  for (let i = 0; i < 4; i++) {
    const w = { on: vc.wheelIsInContact(i), fz: 0 };
    W.push(w);
    if (!w.on) continue;
    const cp = vc.wheelContactPoint(i), n = vc.wheelContactNormal(i);
    if (!cp || !n) { w.on = false; continue; }
    const st = i < 2 ? steer : 0, cs = Math.cos(st), sn = Math.sin(st);
    let fx = F.x * cs + Lf.x * sn, fy = F.y * cs + Lf.y * sn, fz = F.z * cs + Lf.z * sn;
    const dn = fx * n.x + fy * n.y + fz * n.z; fx -= n.x * dn; fy -= n.y * dn; fz -= n.z * dn;
    const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    const lx = n.y * fz - n.z * fy, ly = n.z * fx - n.x * fz, lz = n.x * fy - n.y * fx;
    const rx = cp.x - com.x, ry = cp.y - com.y, rz = cp.z - com.z;
    const vx = lin.x + ang.y * rz - ang.z * ry, vy = lin.y + ang.z * rx - ang.x * rz, vz = lin.z + ang.x * ry - ang.y * rx;
    w.fz = Math.max(0, vc.wheelSuspensionForce(i) || 0);
    w.f = [fx, fy, fz]; w.l = [lx, ly, lz]; w.cp = cp; w.n = n;
    w.vx = vx * fx + vy * fy + vz * fz; w.vy = vx * lx + vy * ly + vz * lz;
    w.D = mu * w.fz * (i < 2 ? 1 : H.rearLat * (1 - (1 - H.hbGrip) * hb));
    w.ta = Math.tan(Math.atan2(w.vy, Math.max(Math.abs(w.vx), H.vLow)));
  }
  const tireF = (w, om) => {
    if (!w.on || w.D <= 0) return [0, 0];
    const k = (om * R - w.vx) / Math.max(Math.abs(w.vx), H.vLow);
    const sx = k / H.kPeak, sy = w.ta / H.aPeak, s = Math.hypot(sx, sy);
    if (s < 1e-6) return [0, 0];
    const Ft = w.D * curve(s);
    return [Ft * sx / s, -Ft * sy / s];
  };

  const wr = car.omega[2] * R;
  let Tdrive = 0;
  if (throttle > 0) Tdrive = throttle * (1 - classicDamage.powerLoss * dmg) * Math.min(S.launch, S.power / Math.max(Math.abs(wr), 0.5)) * R * Math.max(0, 1 - Math.pow(Math.max(0, wr) / vmax, 4));
  else if (throttle < 0) Tdrive = throttle * S.launch * 0.5 * R * Math.max(0, 1 - Math.pow(Math.max(0, -wr) / (vmax * 0.35), 3));
  // Kontrola trakcji tylko u botów (jak w plbsz). Gracz jedzie bez niej.
  if (car.tc && car.tc !== "player" && Tdrive !== 0) {
    const vr = (W[2].on ? W[2].vx : 0) + (W[3].on ? W[3].vx : 0), n = (W[2].on ? 1 : 0) + (W[3].on ? 1 : 0);
    if (n) { const k = (wr - vr / n) / Math.max(Math.abs(vr / n), H.vLow) * Math.sign(Tdrive); if (k > H.tcSlip) Tdrive *= Math.max(0.15, 1 - (k - H.tcSlip) * 6); }
  }
  const Tb = [brake * H.brakeT, brake * H.brakeT, brake * H.brakeT * 0.7 + hb * H.hbT / 2, brake * H.brakeT * 0.7 + hb * H.hbT / 2];
  if (Math.abs(throttle) < 0.05 && !brake && !hb) { Tb[2] += H.engineBrake / 2; Tb[3] += H.engineBrake / 2; }

  const h = dt / H.sub, acc = [[0, 0], [0, 0], [0, 0], [0, 0]], eps = 0.05;
  const om = car.omega;
  for (let k = 0; k < H.sub; k++) {
    for (let i = 0; i < 2; i++) {
      const w = W[i], f0 = tireF(w, om[i]), f1 = tireF(w, om[i] + eps), K = (f1[0] - f0[0]) / eps;
      let o = om[i] + h * (-R * f0[0]) / (H.wheelI + h * R * Math.max(K, 0));
      o = brakeToward(o, Tb[i] * h / H.wheelI);
      om[i] = o; acc[i][0] += f0[0]; acc[i][1] += f0[1];
    }
    const a0 = tireF(W[2], om[2]), b0 = tireF(W[3], om[2]), a1 = tireF(W[2], om[2] + eps), b1 = tireF(W[3], om[2] + eps);
    const K = (a1[0] + b1[0] - a0[0] - b0[0]) / eps, I = 2 * H.wheelI + H.driveI;
    let o = om[2] + h * (Tdrive - R * (a0[0] + b0[0])) / (I + h * R * Math.max(K, 0));
    o = brakeToward(o, (Tb[2] + Tb[3]) * h / I);
    om[2] = om[3] = o;
    acc[2][0] += a0[0]; acc[2][1] += a0[1]; acc[3][0] += b0[0]; acc[3][1] += b0[1];
  }
  const mw = S.mass / 4;
  for (let i = 0; i < 4; i++) {
    const w = W[i];
    if (!w.on) { car.slip[i] *= 0.9; continue; }
    let fx = acc[i][0] / H.sub, fy = acc[i][1] / H.sub;
    if (fy * w.vy < 0 && Math.abs(fy) * dt > mw * Math.abs(w.vy) * 0.9) fy = -Math.sign(w.vy) * mw * Math.abs(w.vy) * 0.9 / dt;
    if (fx * w.vx < 0 && Math.abs(om[i] * R) < 0.3 && Math.abs(fx) * dt > mw * Math.abs(w.vx) * 0.9) fx = -Math.sign(w.vx) * mw * Math.abs(w.vx) * 0.9 / dt;
    const ix = (w.f[0] * fx + w.l[0] * fy) * dt, iy = (w.f[1] * fx + w.l[1] * fy) * dt, iz = (w.f[2] * fx + w.l[2] * fy) * dt;
    body.applyImpulseAtPoint({ x: ix, y: iy, z: iz }, { x: w.cp.x + w.n.x * H.lift, y: w.cp.y + w.n.y * H.lift, z: w.cp.z + w.n.z * H.lift }, true);
    const slipV = Math.hypot(om[i] * R - w.vx, w.vy * 0.5);
    car.slip[i] += (Math.min(1, Math.max(0, (slipV - 1.5) / 6)) - car.slip[i]) * Math.min(1, dt * 10);
  }
  if (!W.some((w) => w.on)) {
    const U = rotate(q, 0, 1, 0), k = Math.min(1, dt * H.airDamp);
    const wy = ang.x * U.x + ang.y * U.y + ang.z * U.z;
    const cx = -U.z, cz = U.x;
    body.setAngvel({
      x: ang.x - (ang.x - U.x * wy) * k + cx * H.airLevel * dt,
      y: ang.y - (ang.y - U.y * wy) * k,
      z: ang.z - (ang.z - U.z * wy) * k + cz * H.airLevel * dt,
    }, true);
  }
  for (let i = 0; i < 4; i++) {
    if (!W[i].on && i >= 2 && Math.abs(Tdrive) < 1) om[i] *= 0.995;
    car.angle[i] += om[i] * dt;
  }
  // Skrzynia biegów nie wpływa na jazdę. Liczy tylko obroty dla dźwięku silnika i wskaźnika (zawsze automat).
  if (car.gearbox) {
    car.gearbox.assist = true;
    car.gearbox.update(dt, wr, fwd, Math.max(-1, Math.min(1, inp.throttle)));
  }
}

// Kałuże i błoto jak w plbsz (src/surfaces.js): 26 kałuż i 14 plam błota rozsianych wzdłuż trasy ze stałego
// losowania (ziarno 77). Pogoda decyduje, ile z nich jest widocznych (classicPuddles).
export const classicPuddles = { sunny: [5, 6], rain: [26, 14], fog: [10, 8] };
export function classicZones(track, count) {
  let seed = 77;
  const R = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const zones = [];
  const make = (type, n) => {
    for (let i = 0; i < n; i++) {
      const idx = 60 + Math.floor(((i + 0.15 + R() * 0.7) / n) * (count - 140));
      const p = track.pointAt(idx), t = track.tangentAt(idx);
      const off = (R() - 0.5) * (type === "mud" ? 5 : 8);
      const cx = p.x - t.z * off, cz = p.z + t.x * off;
      const rx = type === "mud" ? 3 + R() * 3 : 1.6 + R() * 1.8;
      const rz = type === "mud" ? 3 + R() * 2.6 : 1.4 + R() * 1.6;
      zones.push({ type, cx, cz, rx, rz, tx: t.x, tz: t.z, ph: R() * 6.28, order: i, visible: true });
    }
  };
  make("puddle", 26);
  make("mud", 14);
  return zones;
}
