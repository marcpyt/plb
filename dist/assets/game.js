// Kod gry wydzielony z dist2.zip. Nazwy skrócone pochodzą z kompilacji.
import {
  Cc,
  Cd,
  Cl,
  Cu,
  Cx,
  F,
  I,
  L,
  N,
  P,
  Sc,
  Sf,
  Sh,
  Sp,
  Tl,
  Tp,
  _a,
  _c,
  _f,
  _m,
  _o,
  _r,
  a,
  bi,
  bn,
  bp,
  c,
  cd,
  cp,
  dd,
  dl,
  dr,
  dt,
  du,
  ei,
  em,
  ep,
  es,
  fd,
  ft,
  fu,
  gs,
  hs,
  hv,
  i,
  il,
  is,
  l,
  ld,
  lo,
  mr,
  mu,
  n,
  na,
  o,
  op,
  ou,
  pd,
  po,
  rf,
  rm,
  rp,
  ru,
  s,
  sd,
  t,
  ta,
  tm,
  tr,
  ts,
  ud,
  us,
  uu,
  vc,
  vt,
  wd,
  wl,
  wp,
  xd,
  xf,
  xn,
  yf,
  yi,
  yl,
  yt,
} from "./engine.js";
import { makePowertrain } from "./powertrain.js?v=shift2";
import { installMotors } from "./motorUI.js?v=shift2";
import { route } from "./route.js?v=plb1";
import { olszynaSzRoute } from "./olszyna-sz.js?v=sz2";
import { applyClassicSpecs, classicStep, classicZones, classicPuddles } from "./classic.js?v=sz2";
import { mxRoute } from "./stanislawka.js?v=plb1";
import { dakarRoute } from "./dakar.js?v=plb1";
import { createTrack } from "./terrain.js?v=klapowo2";
import { olszyna2Route } from "./olszyna2.js?v=plb1";
import { radomRoute } from "./radom.js?v=plb1";
import { laskRoute } from "./lask.js?v=plb1";
import { wrakiCurrent, wraki2024 } from "./wraki.js?v=jw2";
import { wrakiSurface } from "./wrakisurface.js?v=jw2";
import { installWalls } from "./tirewalls.js?v=jw2";
import { terrainPuddles } from "./puddles.js?v=jw2";
import { klapowoRoute } from "./klapowo.js?v=klapowo2";
import { courseKey } from "./directions.js?v=klapowo2";
import { laskMesh } from "./laskmesh.js?v=plb1";
import { axleSetup, makeAxles, syncWheels, buildSuspension } from "./suspension.js?v=tomal1";
import { setupShowroom } from "./showroom.js?v=m1";
import { createNet } from "./net.js?v=plb1";
// Ustawienia prywatności mogą wyłączać pamięć przeglądarki.
const preferences = {
  getItem(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {}
  },
};
// Gra działa wyłącznie online: bez botów, tylko gracze połączeni przez WebRTC (assets/net.js).
const onlineMode = true;
let net = null;
// Przeładowanie zwalnia poprzednią scenę WebGL i świat Rapiera.
const tracks = {
  // Olszyna Motopark działa jak w wersji plbsz: trasa, teren, fizyka i dane pojazdów (assets/olszyna-sz.js, assets/classic.js).
  tor: {key:"tor", name:"Olszyna Motopark", roadHalf:4.6, data:olszynaSzRoute,
    region:"Dolny Śląsk", credit:"Trasa © OpenStreetMap contributors (ODbL) · ortofotomapa i NMT z LiDAR © GUGiK · fizyka klasyczna"},
  olszyna2: {key:"olszyna2", name:"Olszyna Motopark II", roadHalf:3.72, data:olszyna2Route,
    region:"Dolny Śląsk  ·  2017", credit:"Układ z 2017 r. według szkicu · ortofotomapa i NMT 2016, skan LiDAR 2021 © GUGiK"},
  lask: {key:"lask", name:"Wrak Race Łask", roadHalf:3.85, data:laskRoute,
    region:"Torfianka  ·  Łódzkie", credit:"Torfianka · ortofotomapa i północny nawrót 2018 · LiDAR 2024 © GUGiK · siatka toru 25 cm"},
  jelenie: {key:"jelenie", name:"Jelenie Wraki", roadHalf:3.25, data:wrakiCurrent,
    region:"Jelenia Góra  ·  2025", credit:"LiDAR 2024 i ortofotomapa 2025 © GUGiK · beton, ziemia i gruz · siatka 25 cm"},
  jelenie24: {key:"jelenie24", name:"Jelenie Wraki 2024", roadHalf:3.25, data:wraki2024,
    region:"Jelenia Góra  ·  2024", credit:"LiDAR i ortofotomapa z lipca 2024 © GUGiK · układ według szkicu · siatka 25 cm"},
  klapowo: {key:"klapowo", name:"Wylewisko Klapowo", roadHalf:3.85, data:klapowoRoute,
    region:"Klapowo  ·  2024", credit:"Ortofotomapa i LiDAR 2024 © GUGiK · siatka 25 cm · wydłużony północny nawrót według szkicu"},
  radom: {key:"radom", name:"Radom", roadHalf:3.58, data:radomRoute,
    region:"Mazowsze  ·  2017", credit:"Trasa według szkicu gracza · ortofotomapa, NMT i wysokości koron drzew z LiDAR 2017 © GUGiK"},
  dakar: {key:"dakar", name:"Dakar Drift", roadHalf:3.65, data:dakarRoute,
    region:"Ruda Śląska", credit:"Ortofotomapa 2015, zieleń 2012, NMT z LiDAR 2019 © GUGiK · trzy profilowane hopki"},
  stanislawka: {key:"stanislawka", name:"MX Stanisławka", roadHalf:3.55, data:mxRoute,
    region:"Lubelskie  ·  2014", credit:"Przebieg według szkicu z 2014 r. · LiDAR i NMT 2013, ortofotomapa 2015 © GUGiK"}
};
const trackQuery = new URLSearchParams(location.search).get("tor") || preferences.getItem("wyscig.tracks5") || "radom",
  reverseMode = trackQuery.endsWith("_rev"),
  baseKey = Object.hasOwn(tracks,trackQuery.replace(/_rev$/,"")) ? trackQuery.replace(/_rev$/,"") : "radom",
  activeKey = baseKey + (reverseMode ? "_rev":""),
  trackInfo = tracks[baseKey],
  isDakar = baseKey === "dakar",
  isMX = baseKey === "stanislawka",
  isOlszyna = baseKey === "tor",
  classicPhysics = isOlszyna,
  isO2 = baseKey === "olszyna2",
  isRadom = baseKey === "radom",
  isLask = baseKey === "lask",
  isKlapowo = baseKey === "klapowo",
  isJelenie = baseKey === "jelenie" || baseKey === "jelenie24",
  highDetail = isLask || isKlapowo || isJelenie,
  sideStart = isKlapowo || isJelenie,
  gridCells = trackInfo.data.cells || 440,
  gridSize = gridCells + 1,
  gridArea = gridSize*gridSize,
  directionLabel = reverseMode ? "Odwrotny" : "Normalny",
  mapHalf = trackInfo.data.size/2;
document.getElementById("loading").textContent = "Wczytywanie · " + trackInfo.name + " · " + directionLabel;
var terrainStep = trackInfo.data.size/gridCells,
  roadHalfWidth = 6.5,
  routeSamples = isJelenie ? 1120 : isKlapowo ? 1200 : isLask ? 900 : isO2 ? 1600 : isRadom ? 1400 : 1000;
function onSlab(x,z) {
  return isJelenie && surface.road[surface.at(x,z)]>127;
}
function onConcrete(x,z) {
  return isJelenie && surface.concrete(x,z);
}
function t5(e, t) {
  let n = Math.imul(e, 374761393) ^ Math.imul(t, 668265263);
  return (((n = Math.imul(n ^ (n >>> 13), 0x4bf19f61)) ^ (n >>> 16)) >>> 0) / 4294967296;
}
function n5(e, t) {
  let n = Math.floor(e),
    r = Math.floor(t),
    i = e - n,
    a = t - r,
    o = i * i * (3 - 2 * i),
    s = a * a * (3 - 2 * a),
    c = t5(n, r),
    l = t5(n + 1, r),
    u = t5(n, r + 1),
    d = t5(n + 1, r + 1);
  return c + (l - c) * o + (u - c) * s + (c - l - u + d) * o * s;
}
function r5(e, t, n = 4) {
  let r = 0,
    i = 0.5,
    a = 1,
    o = 0;
  for (let s = 0; s < n; s++) ((r += n5(e * a, t * a) * i), (o += i), (i *= 0.5), (a *= 2));
  return r / o;
}
// Adres i menu opisują wybrany kierunek. Ranking i pokoje zachowują
// dotychczasowe klucze fizycznego przebiegu, także dla starszych klientów.
const physicalKey = courseKey(activeKey);
var trackConfig = {...trackInfo,key:physicalKey,reverse:physicalKey.endsWith("_rev")},
  tireSpecs = {
    bighorn: {
      key: `bighorn`,
      name: `Duro Big Horn`,
      short: `Big Horn`,
      width: 0.27,
      road: 0.95,
      off: 1.08,
      pattern: {
        pitches: 20,
        period: 2,
        h: 0.03,
        round: 0.04,
        lugs: [
          { x: 0.11, w: 0.22, p: 0, l: 0.56, a: 0.1 },
          { x: 0.11, w: 0.22, p: 1, l: 0.56, a: 0.1 },
          { x: -0.11, w: 0.22, p: 0.5, l: 0.56, a: -0.1 },
          { x: -0.11, w: 0.22, p: 1.5, l: 0.56, a: -0.1 },
          { x: 0.335, w: 0.37, p: 0.5, l: 0.52, a: 0.06, wrap: 0.06 },
          { x: 0.415, w: 0.21, p: 1.5, l: 0.52, a: 0.06, wrap: 0.038 },
          { x: -0.335, w: 0.37, p: 1, l: 0.52, a: -0.06, wrap: 0.06 },
          { x: -0.415, w: 0.21, p: 0, l: 0.52, a: -0.06, wrap: 0.038 },
        ],
      },
    },
  };
Object.keys(tireSpecs);
// Własności brył kolizyjnych i układów napędowych. Odległości w metrach, moc w watach (1 KM = 735,5 W).
// Moc: 10 KM na każde 100 kg masy, więc wszystkie pojazdy mają ten sam stosunek mocy do masy.
// launch = siła napędowa przy ruszaniu ≈ 0,95 g · masa, powyżej ogranicza ją moc.
var vehicleSpecs = {
  barracuda: {
    key: `barracuda`,
    name: `Barachłuda`,
    wheelbase: 2.255,
    wheelX: 0.86,
    wheelRadius: 0.36,
    rest: 0.5,
    wheelY: -0.02,
    mass: 600,
    vmax: 30,
    drive: `rwd`,
    noReverse: !0,
    power: 44130, // 60 KM
    launch: 5600,
    eye: { x: 0, y: 0.38, z: 0.17 },
    col: { hx: 0.72, hy: 0.3, hz: 1.5, y: -0.2, z: -0.15 },
    baseY: -0.48,
  },
  st4: {
    key: `st4`,
    name: `Padlina`,
    wheelbase: 2.3,
    wheelX: 0.8,
    wheelRadius: 0.36,
    rest: 0.56,
    wheelY: -0.02,
    mass: 900,
    vmax: 29.5,
    drive: `rwd`,
    power: 66195, // 90 KM
    launch: 8400,
    eye: { x: 0.273, y: 0.29, z: 0.006 },
    col: { hx: 0.72, hy: 0.3, hz: 1.55, y: -0.2, z: -0.12 },
    baseY: -0.5,
  },
  pawol: {
    key: `pawol`,
    name: `Pawol`,
    wheelbase: 2.3,
    wheelX: 0.84,
    wheelRadius: 0.37,
    rest: 0.56,
    wheelY: -0.02,
    mass: 600,
    vmax: 29.5,
    drive: `awd`,
    power: 44130, // 60 KM
    launch: 5300,
    eye: { x: 0.27, y: 0.34, z: -0.22 },
    col: { hx: 0.74, hy: 0.3, hz: 1.55, y: -0.2, z: -0.12 },
    baseY: -0.5,
  },
  luki: {
    key: `luki`,
    name: `Luki`,
    wheelbase: 2.3,
    wheelX: 0.82,
    wheelRadius: 0.36,
    rest: 0.56,
    wheelY: -0.02,
    mass: 600,
    vmax: 30,
    drive: `rwd`,
    power: 44130, // 60 KM
    launch: 5600,
    eye: { x: 0.26, y: 0.34, z: -0.22 },
    col: { hx: 0.72, hy: 0.3, hz: 1.5, y: -0.2, z: -0.14 },
    baseY: -0.5,
  },
  wiktorowoz: {
    key: `wiktorowoz`,
    name: `Wiktorowóz`,
    wheelbase: 2.3,
    wheelX: 0.84,
    wheelRadius: 0.36,
    rest: 0.5,
    wheelY: -0.02,
    mass: 800,
    vmax: 30,
    drive: `rwd`,
    power: 58840, // 80 KM
    launch: 7500,
    eye: { x: 0, y: 0.4, z: -0.22 },
    col: { hx: 0.72, hy: 0.3, hz: 1.45, y: -0.2, z: -0.14 },
    baseY: -0.48,
  },
  bujak: {
    key: `bujak`,
    name: `Bujak ST4`,
    wheelbase: 2.3,
    wheelX: 0.86,
    wheelRadius: 0.36,
    rest: 0.56,
    wheelY: -0.02,
    mass: 1000,
    vmax: 30,
    drive: `rwd`,
    power: 73550, // 100 KM
    launch: 9300,
    eye: { x: 0.27, y: 0.34, z: -0.22 },
    col: { hx: 0.74, hy: 0.3, hz: 1.5, y: -0.2, z: -0.13 },
    baseY: -0.5,
  },
  cvtmt: {
    key: `cvtmt`,
    name: `CVT MT`,
    wheelbase: 2.3,
    wheelX: 0.86,
    wheelRadius: 0.37,
    rest: 0.52,
    wheelY: -0.02,
    mass: 820,
    vmax: 30.5,
    drive: `awd`,
    power: 60311, // 82 KM
    launch: 7600,
    eye: { x: 0, y: 0.4, z: -0.22 },
    col: { hx: 0.74, hy: 0.3, hz: 1.5, y: -0.2, z: -0.14 },
    baseY: -0.48,
  },
  bakowoz: {
    key: `bakowoz`,
    name: `Bąkowóz`,
    wheelbase: 2.3,
    wheelX: 0.88,
    wheelRadius: 0.37,
    rest: 0.56,
    wheelY: -0.02,
    mass: 1200,
    vmax: 30,
    drive: `awd`,
    power: 88260, // 120 KM
    launch: 11200,
    eye: { x: 0.27, y: 0.34, z: -0.22 },
    col: { hx: 0.74, hy: 0.3, hz: 1.5, y: -0.2, z: -0.14 },
    baseY: -0.5,
  },
  tomalowoz: {
    key: `tomalowoz`,
    name: `Tomalowóz`,
    wheelbase: 2.6,
    wheelX: 0.815,
    wheelRadius: 0.34,
    rest: 0.5,
    wheelY: -0.005,
    mass: 880,
    vmax: 30,
    drive: `rwd`,
    power: 64724, // 88 KM
    launch: 8200,
    eye: { x: 0.273, y: 0.346, z: -0.205 },
    col: { hx: 0.565, hy: 0.382, hz: 1.535, y: -0.115, z: -0.015 },
    baseY: -0.5,
  },
  sruba: {
    key: `sruba`,
    name: `Śruba`,
    wheelbase: 2.3,
    wheelX: 0.9,
    wheelRadius: 0.36,
    rest: 0.5,
    wheelY: -0.02,
    mass: 600,
    vmax: 30,
    drive: `rwd`,
    noReverse: !0,
    power: 44130, // 60 KM
    launch: 5600,
    eye: { x: 0, y: 0.4, z: -0.22 },
    col: { hx: 0.74, hy: 0.3, hz: 1.5, y: -0.2, z: -0.15 },
    baseY: -0.48,
  },
  kaimek: {
    key: `kaimek`,
    name: `Kaimek`,
    wheelbase: 2.6,
    wheelX: 0.86,
    wheelRadius: 0.37,
    rest: 0.56,
    wheelY: -0.02,
    mass: 880,
    vmax: 30.5,
    drive: `awd`,
    power: 64724, // 88 KM
    launch: 8200,
    eye: { x: 0.29, y: 0.33, z: -0.12 },
    col: { hx: 0.76, hy: 0.3, hz: 1.68, y: -0.2, z: 0 },
    baseY: -0.5,
  },
  jarecki: {
    key: `jarecki`,
    name: `Jarecki`,
    wheelbase: 2.2,
    wheelX: 0.84,
    wheelRadius: 0.36,
    rest: 0.56,
    wheelY: -0.02,
    mass: 700,
    vmax: 30,
    drive: `rwd`,
    power: 51485, // 70 KM
    launch: 6500,
    eye: { x: 0.28, y: 0.27, z: -0.22 },
    col: { hx: 0.72, hy: 0.3, hz: 1.42, y: -0.2, z: -0.03 },
    baseY: -0.5,
  },
};
for (let e of Object.values(vehicleSpecs)) e.wheelZ = e.wheelbase / 2;
// Na Olszynie masy, moce i napęd jak w plbsz (wszystkie pojazdy z napędem na tył).
if (classicPhysics) applyClassicSpecs(vehicleSpecs);
var handling = {
    muRoad: 1.4,
    muOff: 1.1,
    kPeak: 0.11,
    aPeak: 0.11,
    shape: 1.3,
    rearLat: 1,
    wheelI: 1.1,
    driveI: 2.2,
    brakeT: 900,
    // Hamulec ręczny jak na Olszynie (fizyka klasyczna): mocny, natychmiastowy, zarzuca tyłem.
    hbT: 2600,
    hbGrip: 0.45,
    hbOn: 0.001,
    hbOff: 0.001,
    engineBrake: 70,
    vLow: 4,
    lift: 0.4,
    sub: 4,
    airDamp: 2.5,
    airLevel: 2,
    tcSlip: 0.13,
    tcSlipPlayer: 0.22,
    steerLow: 0.72,
    steerLat: 14,
    steerOver: 1.25,
    // Napęd 4x4: część momentu na przednią oś i lepkie sprzęgło między osiami (N·m·s/rad).
    awdFront: 0.35,
    awdLock: 50,
  },
  damageConfig = {
    threshold: 6e3,
    impulse0: 700,
    impulse1: 14e3,
    weight: { tireWall: .38, tree: 1, rock: 0.9, building: 1, car: 0.6, ground: 0.35 },
    powerLoss: 0.45,
    vmaxLoss: 0.25,
    pull: 0.12,
  },
  d5 = Math.tan(Math.PI / (2 * handling.shape));
vehicleSpecs.barracuda;
var f5 = (e, t, n) => {
    let r = Math.min(1, Math.max(0, (n - e) / (t - e)));
    return r * r * (3 - 2 * r);
  },
  RaceCar = class {
    constructor(
      e,
      t,
      n,
      {
        x: r,
        z: i,
        yaw: a,
        name: o,
        color: s,
        speedFactor: c = 1,
        spec: l = vehicleSpecs.barracuda,
        tire: u = null,
      },
    ) {
      ((this.tire = u || tireSpecs.bighorn),
        (this.spec = l),
        (this.gearbox = makePowertrain(l)),
        (this.gripMul = 1),
        (this.zoneGrip = 1),
        (this.zoneDrag = 0),
        (this._drag = 0.05),
        (this.R = e),
        (this.world = t),
        (this.track = n),
        (this.name = o),
        (this.color = s),
        (this.speedFactor = c),
        (this.input = { throttle: 0, steer: 0, brake: 0, handbrake: 0 }),
        (this.hb = 0),
        (this.speed = 0),
        (this.tc = !1),
        (this.omega = [0, 0, 0, 0]),
        (this.angle = [0, 0, 0, 0]),
        (this.slip = [0, 0, 0, 0]),
        (this.damage = 0),
        (this.pull = 0));
      let d = n.heightAt(r, i) + 1.6,
        f = t.createRigidBody(
          e.RigidBodyDesc.dynamic()
            .setTranslation(r, d, i)
            .setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
            .setLinearDamping(0.05)
            .setAngularDamping(0.6)
            .setCcdEnabled(!0)
            .setCanSleep(!1),
        );
      ((this.collider = t.createCollider(
        e.ColliderDesc.cuboid(l.col.hx, l.col.hy, l.col.hz)
          .setTranslation(0, l.col.y, l.col.z || 0)
          .setMass(l.mass)
          .setFriction(0.3)
          .setRestitution(0.05)
          .setActiveEvents(e.ActiveEvents.CONTACT_FORCE_EVENTS)
          .setContactForceEventThreshold(damageConfig.threshold),
        f,
      )),
        (this.body = f));
      let p = t.createVehicleController(f);
      ((p.indexUpAxis = 1), (p.setIndexForwardAxis = 2));
      let m = [
        [l.wheelX, l.wheelZ],
        [-l.wheelX, l.wheelZ],
        [l.wheelX, -l.wheelZ],
        [-l.wheelX, -l.wheelZ],
      ];
      for (let [e, t] of m)
        p.addWheel(
          { x: e, y: l.wheelY, z: t },
          { x: 0, y: -1, z: 0 },
          { x: -1, y: 0, z: 0 },
          l.rest,
          l.wheelRadius,
        );
      for (let e = 0; e < 4; e++)
        (p.setWheelSuspensionStiffness(e, 38),
          p.setWheelSuspensionCompression(e, 3.2),
          p.setWheelSuspensionRelaxation(e, 4.2),
          p.setWheelMaxSuspensionTravel(e, axleSetup(l, e).travel),
          p.setWheelMaxSuspensionForce(e, 6e4),
          p.setWheelFrictionSlip(e, 0),
          p.setWheelSideFrictionStiffness(e, 0));
      this.vc = p;
      this.suspension = makeAxles(l);
    }
    forward() {
      return rotateVector(this.body.rotation(), 0, 0, 1);
    }
    up() {
      return rotateVector(this.body.rotation(), 0, 1, 0);
    }
    step(e) {
      let t = this.vc,
        n = this.input,
        r = this.body,
        i = this.spec,
        a = handling,
        o = i.wheelRadius,
        s = t.currentVehicleSpeed();
      this.speed = s;
      let c = r.translation(),
        l = this.track.distAt(c.x, c.z),
        u = 1 - f5(roadHalfWidth - 1, roadHalfWidth + 3, l);
      if(isJelenie && onSlab(c.x,c.z))u=1;
      this.onRoad = u;
      let d = this.damage,
        f = i.vmax * this.speedFactor * (0.62 + 0.38 * u) * (1 - damageConfig.vmaxLoss * d),
        p = Math.abs(s),
        m = 0.05 + this.zoneDrag;
      Math.abs(m - this._drag) > 0.01 && (r.setLinearDamping(m), (this._drag = m));
      let h = Math.min(
          a.steerLow,
          Math.atan((i.wheelbase * a.steerLat * this.gripMul) / Math.max(p * p, 1)) * a.steerOver,
        ),
        g = Math.max(-1, Math.min(1, n.steer + this.pull * d * damageConfig.pull)) * h;
      for (let e = 0; e < 4; e++)
        (t.setWheelEngineForce(e, 0), t.setWheelBrake(e, 0), e < 2 && t.setWheelSteering(e, g));
      syncWheels(t, this.suspension);
      t.updateVehicle(e, this.R.QueryFilterFlags.EXCLUDE_DYNAMIC);
      let _ = n.throttle,
        v = n.brake;
      _ < -0.05 && s > 1
        ? ((v = Math.max(v, 1)), (_ = 0))
        : _ < -0.05 && i.noReverse
          ? ((v = Math.max(v, -_)), (_ = 0))
          : _ > 0.05 && s < -1 && ((v = Math.max(v, 1)), (_ = 0));
      let y = n.handbrake || 0;
      this.hb += Math.max(-e / a.hbOff, Math.min(e / a.hbOn, y - this.hb));
      let b = this.hb * this.hb * (3 - 2 * this.hb),
        x =
          (a.muOff * this.tire.off * (1 - u) + a.muRoad * this.tire.road * u) * this.gripMul * this.zoneGrip,
        S = r.rotation(),
        C = r.linvel(),
        w = r.angvel(),
        T = rotateVector(S, 0, 0, 1),
        E = rotateVector(S, 1, 0, 0),
        D = rotateVector(S, 0, i.col.y, i.col.z || 0),
        ee = { x: c.x + D.x, y: c.y + D.y, z: c.z + D.z },
        O = [];
      for (let e = 0; e < 4; e++) {
        let n = { on: t.wheelIsInContact(e), fz: 0 };
        if ((O.push(n), !n.on)) continue;
        let r = t.wheelContactPoint(e),
          i = t.wheelContactNormal(e);
        if (!r || !i) {
          n.on = !1;
          continue;
        }
        let o = e < 2 ? g : 0,
          s = Math.cos(o),
          c = Math.sin(o),
          l = T.x * s + E.x * c,
          u = T.y * s + E.y * c,
          d = T.z * s + E.z * c,
          f = l * i.x + u * i.y + d * i.z;
        ((l -= i.x * f), (u -= i.y * f), (d -= i.z * f));
        let p = Math.hypot(l, u, d) || 1;
        ((l /= p), (u /= p), (d /= p));
        let m = i.y * d - i.z * u,
          h = i.z * l - i.x * d,
          _ = i.x * u - i.y * l,
          v = r.x - ee.x,
          y = r.y - ee.y,
          S = r.z - ee.z,
          D = C.x + w.y * S - w.z * y,
          te = C.y + w.z * v - w.x * S,
          ne = C.z + w.x * y - w.y * v;
        // Każde koło może mieć inną przyczepność na granicy betonu i pobocza.
        // Zachowujemy mnożniki pogody, kałuż i ustawienia opon.
        let friction=x;
        if(isJelenie){
          friction=surface.grip(r.x,r.z,a.muRoad*1.10*this.tire.road,a.muOff*this.tire.off)*this.gripMul*this.zoneGrip;
        }
        ((n.fz = Math.max(0, t.wheelSuspensionForce(e) || 0)),
          (n.f = [l, u, d]),
          (n.l = [m, h, _]),
          (n.cp = r),
          (n.n = i),
          (n.vx = D * l + te * u + ne * d),
          (n.vy = D * m + te * h + ne * _),
          (n.D = friction * n.fz * (e < 2 ? 1 : a.rearLat * (1 - (1 - a.hbGrip) * b))),
          (n.ta = Math.tan(Math.atan2(n.vy, Math.max(Math.abs(n.vx), a.vLow)))));
      }
      let te = (e, t) => {
          if (!e.on || e.D <= 0) return [0, 0];
          let n = (t * o - e.vx) / Math.max(Math.abs(e.vx), a.vLow) / a.kPeak,
            r = e.ta / a.aPeak,
            i = Math.hypot(n, r);
          if (i < 1e-6) return [0, 0];
          let s = e.D * ((e) => Math.sin(handling.shape * Math.atan(d5 * e)))(i);
          return [(s * n) / i, (-s * r) / i];
        },
        awd = i.drive === `awd`,
        fs = awd ? a.awdFront : 0,
        ne = (awd ? fs * this.omega[0] + (1 - fs) * this.omega[2] : this.omega[2]) * o,
        force = this.gearbox.update(e,ne,s,_),
        re = 0;
      if (
        (_ > 0
          ? (re =
              (1 - damageConfig.powerLoss * d) *
              force *
              o *
              Math.max(0, 1 - (Math.max(0, ne) / f) ** 4))
          : _ < 0 && (re = -Math.min(force,i.launch*.5) * o * Math.max(0, 1 - (Math.max(0, -ne) / (f * 0.35)) ** 3)),
        this.tc && re !== 0)
      ) {
        // Kontrola trakcji: przy 100–320 KM i gazie 0/1 z klawiatury koła bez niej tylko buksują.
        // Gracz dostaje więcej poślizgu niż bot, żeby tył dalej dawał się wyrzucić. W 4x4 liczą się wszystkie koła.
        let e = 0,
          t = 0;
        for (let k = awd ? 0 : 2; k < 4; k++) O[k].on && ((e += O[k].vx), t++);
        if (t) {
          let lim = this.tc === `player` ? a.tcSlipPlayer : a.tcSlip,
            n = ((ne - e / t) / Math.max(Math.abs(e / t), a.vLow)) * Math.sign(re);
          n > lim && (re *= Math.max(0.15, 1 - (n - lim) * 6));
        }
      }
      let ie = [
        v * a.brakeT,
        v * a.brakeT,
        v * a.brakeT * 0.7 + (b * a.hbT) / 2,
        v * a.brakeT * 0.7 + (b * a.hbT) / 2,
      ];
      Math.abs(_) < 0.05 &&
        !v &&
        !b &&
        ((ie[0] += (a.engineBrake * this.gearbox.braking * fs) / 2),
        (ie[1] += (a.engineBrake * this.gearbox.braking * fs) / 2),
        (ie[2] += (a.engineBrake * this.gearbox.braking * (1 - fs)) / 2),
        (ie[3] += (a.engineBrake * this.gearbox.braking * (1 - fs)) / 2));
      let k = e / a.sub,
        ae = [
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
        ],
        oe = this.omega;
      for (let e = 0; e < a.sub; e++) {
        // 4x4: przednia oś jako sztywny wał z częścią momentu, sprzężona lepko z tylną.
        // Zaciągnięty ręczny rozłącza sprzęgło międzyosiowe, żeby przód nie napędzał zablokowanego tyłu.
        // Przy ręcznym przednie koła toczą się swobodnie (jak w aucie z napędem na tył), więc tył zarzuca tak samo.
        const frontSpool = awd && b < 0.5;
        let cpl = frontSpool ? a.awdLock * (oe[0] - oe[2]) : 0;
        if (frontSpool) {
          let f0 = te(O[0], oe[0]),
            f1 = te(O[1], oe[0]),
            g0 = te(O[0], oe[0] + 0.05),
            g1 = te(O[1], oe[0] + 0.05),
            dF = (g0[0] + g1[0] - f0[0] - f1[0]) / 0.05,
            sF = 2 * a.wheelI + a.driveI * fs,
            wF = oe[0] + (k * (re * fs - cpl - o * (f0[0] + f1[0]))) / (sF + k * o * Math.max(dF, 0));
          ((wF = m5(wF, ((ie[0] + ie[1]) * k) / sF)),
            (oe[0] = oe[1] = wF),
            (ae[0][0] += f0[0]),
            (ae[0][1] += f0[1]),
            (ae[1][0] += f1[0]),
            (ae[1][1] += f1[1]));
        } else for (let e = 0; e < 2; e++) {
          let t = O[e],
            n = te(t, oe[e]),
            r = (te(t, oe[e] + 0.05)[0] - n[0]) / 0.05,
            i = oe[e] + (k * (-o * n[0])) / (a.wheelI + k * o * Math.max(r, 0));
          ((i = m5(i, (ie[e] * k) / a.wheelI)), (oe[e] = i), (ae[e][0] += n[0]), (ae[e][1] += n[1]));
        }
        let e = te(O[2], oe[2]),
          t = te(O[3], oe[2]),
          n = te(O[2], oe[2] + 0.05),
          r = te(O[3], oe[2] + 0.05),
          i = (n[0] + r[0] - e[0] - t[0]) / 0.05,
          s = 2 * a.wheelI + a.driveI * (1 - fs),
          c = oe[2] + (k * (re * (1 - fs) + cpl - o * (e[0] + t[0]))) / (s + k * o * Math.max(i, 0));
        ((c = m5(c, ((ie[2] + ie[3]) * k) / s)),
          (oe[2] = oe[3] = c),
          (ae[2][0] += e[0]),
          (ae[2][1] += e[1]),
          (ae[3][0] += t[0]),
          (ae[3][1] += t[1]));
      }
      let se = i.mass / 4;
      for (let t = 0; t < 4; t++) {
        let n = O[t];
        if (!n.on) {
          this.slip[t] *= 0.9;
          continue;
        }
        let i = ae[t][0] / a.sub,
          s = ae[t][1] / a.sub;
        (s * n.vy < 0 &&
          Math.abs(s) * e > se * Math.abs(n.vy) * 0.9 &&
          (s = (-Math.sign(n.vy) * se * Math.abs(n.vy) * 0.9) / e),
          // Blokada pełzania na postoju nie dotyczy koła napędzanego przy wciśniętym gazie.
          i * n.vx < 0 &&
            Math.abs(oe[t] * o) < 0.3 &&
            (Math.abs(re) < 1 || (t < 2 && !awd)) &&
            Math.abs(i) * e > se * Math.abs(n.vx) * 0.9 &&
            (i = (-Math.sign(n.vx) * se * Math.abs(n.vx) * 0.9) / e));
        let c = (n.f[0] * i + n.l[0] * s) * e,
          l = (n.f[1] * i + n.l[1] * s) * e,
          u = (n.f[2] * i + n.l[2] * s) * e;
        r.applyImpulseAtPoint(
          { x: c, y: l, z: u },
          { x: n.cp.x + n.n.x * a.lift, y: n.cp.y + n.n.y * a.lift, z: n.cp.z + n.n.z * a.lift },
          !0,
        );
        let d = Math.hypot(oe[t] * o - n.vx, n.vy * 0.5);
        this.slip[t] += (Math.min(1, Math.max(0, (d - 1.5) / 6)) - this.slip[t]) * Math.min(1, e * 10);
      }
      if (!O.some((e) => e.on)) {
        let t = rotateVector(S, 0, 1, 0),
          n = Math.min(1, e * a.airDamp),
          i = w.x * t.x + w.y * t.y + w.z * t.z,
          o = -t.z,
          s = t.x;
        r.setAngvel(
          {
            x: w.x - (w.x - t.x * i) * n + o * a.airLevel * e,
            y: w.y - (w.y - t.y * i) * n,
            z: w.z - (w.z - t.z * i) * n + s * a.airLevel * e,
          },
          !0,
        );
      }
      for (let t = 0; t < 4; t++)
        (!O[t].on && t >= 2 && Math.abs(re) < 1 && (oe[t] *= 0.995), (this.angle[t] += oe[t] * e));
    }
    wheelAngle(e) {
      return this.angle[e];
    }
    hit(e, t) {
      let n = damageConfig.weight[t] ?? 1,
        r = (Math.max(0, e - damageConfig.impulse0) / damageConfig.impulse1) * n;
      return r <= 0
        ? 0
        : ((this.pull ||= Math.random() < 0.5 ? -1 : 1), (this.damage = Math.min(1, this.damage + r)), r);
    }
    repair() {
      ((this.damage = 0), (this.pull = 0));
    }
    wheelPose(e) {
      let t = this.vc,
        n = t.wheelSuspensionLength(e);
      return { y: this.hardY(e) - n, steer: t.wheelSteering(e), rot: this.angle[e] };
    }
    hardY(e) {
      return this.spec.wheelY;
    }
    place(e, t, n, r) {
      (this.body.setTranslation({ x: e, y: t, z: n }, !0),
        this.body.setRotation({ x: 0, y: Math.sin(r / 2), z: 0, w: Math.cos(r / 2) }, !0),
        this.body.setLinvel({ x: 0, y: 0, z: 0 }, !0),
        this.body.setAngvel({ x: 0, y: 0, z: 0 }, !0),
        this.omega.fill(0),
        this.gearbox.reset(),
        (this.hb = 0));
    }
  };
function m5(e, t) {
  return Math.abs(e) <= t ? 0 : e - Math.sign(e) * t;
}
function rotateVector(e, t, n, r) {
  let i = e.w * t + e.y * r - e.z * n,
    a = e.w * n + e.z * t - e.x * r,
    o = e.w * r + e.x * n - e.y * t,
    s = -e.x * t - e.y * n - e.z * r;
  return {
    x: i * e.w + s * -e.x + a * -e.z - o * -e.y,
    y: a * e.w + s * -e.y + o * -e.x - i * -e.z,
    z: o * e.w + s * -e.z + i * -e.y - a * -e.x,
  };
}
var difficultyPresets = {
    easy: { label: `Łatwy`, speed: 0.74, aLat: 7.5, noise: 0.9, look: 0.55, rubber: 0.1 },
    medium: { label: `Średni`, speed: 0.86, aLat: 9, noise: 0.55, look: 0.5, rubber: 0.07 },
    hard: { label: `Trudny`, speed: 0.97, aLat: 10.5, noise: 0.25, look: 0.45, rubber: 0.04 },
  },
  RaceProgress = class {
    constructor(e, t) {
      ((this.track = e),
        (this.entering = !!e.approach && t < 0),
        (this.idx = this.entering ? t : ((t % routeSamples) + routeSamples) % routeSamples),
        (this.cum = t),
        (this.lastGood = this.idx));
    }
    update(e, t) {
      if (this.entering) {
        const lane=this.track.approach;
        let best=Infinity,at=this.idx;
        for(let k=Math.max(-lane.steps,this.idx-10);k<=this.idx+10;k++){
          const p=lane.pointAt(k),dist=(p.x-e)**2+(p.z-t)**2;
          if(dist<best){best=dist;at=k}
        }
        this.idx=at;
        this.cum=at;
        this.offDist=Math.sqrt(best);
        if(at>=0){
          this.entering=false;
          this.idx=this.cum=lane.join+at;
        }
        return;
      }
      let n = this.track.P,
        r = Math.max(6, Math.round((isMX || highDetail || isRadom ? 13 : isO2 ? 15 : 26) / this.track.spacing)),
        i = 1e18,
        a = this.idx;
      for (let o = -r; o <= r; o++) {
        let r = (this.idx + o + routeSamples) % routeSamples,
          s = n[r].x - e,
          c = n[r].z - t,
          l = s * s + c * c;
        const hill=this.track.ridgeAt[r];
        if(hill) l=Math.min(l,(hill.x-e)**2+(hill.z-t)**2);
        l < i && ((i = l), (a = r));
      }
      ((this.cum +=
        ((((a - this.idx + routeSamples / 2) % routeSamples) + routeSamples) % routeSamples) -
        routeSamples / 2),
        (this.idx = a),
        (this.offDist = Math.sqrt(i)));
    }
    get lap() {
      return Math.floor(this.cum / routeSamples);
    }
    get metersDone() {
      return this.cum * this.track.spacing;
    }
  },
  v5 = 15,
  BotDriver = class {
    constructor(e, t, n, r) {
      ((this.car = e),
        (this.track = t),
        (this.lv = difficultyPresets[n]),
        (this.seed = r),
        (this.t = 0),
        (this.lane = ((r % 3) - 1) * 2.2),
        (this.stuck = 0),
        (this.reverse = 0),
        (this.mist = 0),
        (this.craters = (t.craters || []).map((e) => ({
          i: Math.round(e.at / t.spacing) % routeSamples,
          side: Math.sign(e.off),
          r: e.r,
        }))),
        (this.jumpAt = (t.jumps || []).map((e) => (e.i0 + Math.round(e.up / t.spacing)) % routeSamples)));
    }
    update(e, t, n) {
      let r = this.car,
        i = t.entering ? this.track.approach : this.track,
        a = this.lv;
      this.t += e;
      let o = r.body.translation(),
        s = r.speed,
        c = r.forward(),
        l = Math.atan2(c.x, c.z),
        u = Math.round(((isMX || highDetail || isRadom ? 5.3 : isO2 ? 5.8 : 7) + Math.abs(s) * a.look) / i.spacing),
        d = Math.sin(this.t * 0.35 + this.seed * 2.1) * a.noise * 1.6,
        f = (this.lane + d) * Math.min(1, roadHalfWidth / 6.5);
      for (let e of this.jumpAt) {
        let n = ((((e - t.idx) % routeSamples) + routeSamples) % routeSamples) * i.spacing;
        if (n < 30) {
          let e = i.pointAt(t.idx),
            r = i.tangentAt(t.idx),
            a = Math.max(
              -(roadHalfWidth - 2.6),
              Math.min(roadHalfWidth - 2.6, (o.x - e.x) * r.z - (o.z - e.z) * r.x),
            ),
            c = 1 - n / 30;
          ((f = f * (1 - c) - a * c), (u = Math.max(u, Math.round((n + Math.abs(s) * 0.8) / i.spacing))));
        }
      }
      for (let e of this.craters) {
        let n =
          (((((e.i - t.idx) % routeSamples) + routeSamples + routeSamples / 2) % routeSamples) -
            routeSamples / 2) *
          i.spacing;
        n > -e.r * 1.5 && n < 30 && (f = e.side * Math.min(2.4, roadHalfWidth - 1.8));
      }
      let p = t.idx + u,
        m = i.pointAt(p),
        h = i.tangentAt(p),
        g = m.x - h.z * f,
        _ = m.z + h.x * f,
        v = Math.atan2(g - o.x, _ - o.z) - l;
      v = Math.atan2(Math.sin(v), Math.cos(v));
      let y = Math.max(-1, Math.min(1, v * 1.7)),
        b = r.vc,
        x = 0;
      if (b) for (let e = 0; e < 4; e++) b.wheelIsInContact(e) || x++;
      let S = x === 0 ? 1 : x >= 2 ? 0.35 : 0.6;
      b &&
        s > 8 &&
        x &&
        (y = Math.max(-1, Math.min(1, y * (x >= 2 ? 0.35 : 0.6) - r.body.angvel().y * 0.25)));
      let C = 1e9,
        w = Math.round(55 / i.spacing),
        T = 3 * i.spacing;
      for (let e = 0; e <= w; e += 2) {
        let n = t.idx + e,
          o = i.curvAt(n),
          s = Math.max(0, (i.pointAt(n - 3).y - i.pointAt(n + 3).y) / (2 * T)),
          c =
            a.aLat *
            (r.gripMul || 1) *
            Math.max(0.55, 1 - 2.2 * s) *
            Math.min(1, 0.55 + 0.045 / Math.max(o, 0.001));
        C = Math.min(C, Math.sqrt(c / Math.max(o, 0.001)));
      }
      let E = 1 + Math.max(-a.rubber, Math.min(a.rubber, n)),
        D = Math.min(30 * a.speed * E, C * E);
      for (let e of this.jumpAt) {
        let n = ((((e - t.idx) % routeSamples) + routeSamples) % routeSamples) * i.spacing;
        n < 25 && (D = Math.min(D, v5 + n * 0.3));
      }
      let ee = Math.max(-1, Math.min(1, (D - s) * 0.6)),
        O = 0;
      (s > D + 3 && ((O = Math.min(1, (s - D) / 8)), (ee = 0)),
        Math.abs(y) > 0.95 && s > 5 && (ee = Math.min(ee, 0.15)));
      {
        let e = i.pointAt(t.idx),
          n = i.tangentAt(t.idx),
          r = (o.x - e.x) * n.z - (o.z - e.z) * n.x,
          a = (c.x * n.z - c.z * n.x) * s,
          l = roadHalfWidth - 1.6,
          u = Math.abs(r) - l;
        if (u > 0 && Math.sign(a) === Math.sign(r)) {
          let e = Math.min(1, u / 1.6 + Math.abs(a) / 8);
          ((y = Math.max(-1, Math.min(1, y - Math.sign(r) * e * 0.8 * S))),
            (ee = Math.min(ee, 1 - e)),
            e > 0.5 && s > 8 && (O = Math.max(O, (e - 0.5) * 1.2)));
        }
      }
      (x >= 3 && (O = 0),
        this.t > 4 && Math.abs(s) < 1.2 && this.reverse <= 0
          ? (this.stuck += e)
          : (this.stuck = Math.max(0, this.stuck - e)),
        this.stuck > 1.5 && ((this.reverse = 1.3), (this.stuck = 0)),
        this.reverse > 0 && ((this.reverse -= e), (ee = -1), (O = 0), (y = -y)),
        (r.input.throttle = ee),
        (r.input.steer = y),
        (r.input.brake = O));
    }
  },
  b5 = 0.9,
  TrackLimits = class {
    constructor(e, t) {
      ((this.track = e), this.reset(t));
    }
    reset(e) {
      this.entering=!!this.track.approach && e<0;
      ((this.idx = this.entering ? e : ((Math.round(e) % routeSamples) + routeSamples) % routeSamples),
        (this.outT = 0),
        (this.out = 0));
    }
    near(e, t, n, r) {
      let i = this.track.P,
        a = 1e18,
        o = n;
      for (let s = -r; s <= r; s++) {
        let r = this.entering ? Math.max(-this.track.approach.steps,n+s) : (n+s+routeSamples)%routeSamples,
          c = this.entering ? this.track.approach.pointAt(r) : i[r],
          l = this.entering ? this.track.approach.pointAt(r+1) : i[(r+1)%routeSamples],
          u = l.x - c.x,
          d = l.z - c.z,
          f = u * u + d * d || 1,
          p = Math.max(0, Math.min(1, ((e - c.x) * u + (t - c.z) * d) / f)),
          m = c.x + u * p - e,
          h = c.z + d * p - t,
          g = m * m + h * h;
        g < a && ((a = g), (o = p > 0.5 ? (r + 1) % routeSamples : r));
        // Druga nitka ma ten sam kilometraż i osobne krawędzie.
        if(!this.entering){
          const h=this.track.ridgeAt[r], q=this.track.ridgeAt[r+1];
          if(h && q){
            const dx=q.x-h.x, dz=q.z-h.z;
            const w=Math.min(1,Math.max(0,((e-h.x)*dx+(t-h.z)*dz)/(dx*dx+dz*dz||1)));
            const dist=(e-h.x-w*dx)**2+(t-h.z-w*dz)**2;
            if(dist<a){a=dist;o=r+(w>.5?1:0)}
          }
        }
      }
      return [Math.sqrt(a), o];
    }
    inCrater(e, t) {
      return this.track.craters.some((n) => Math.hypot(e - n.x, t - n.z) < n.r * 1.6);
    }
    update(e, t, n, r) {
      let i = this.track.spacing,
        a = Math.max(4, Math.round(10 / i));
      this.idx = this.near(e, t, this.idx, a)[1];
      if(this.entering && this.idx>=0){
        this.idx+=this.track.approach.join;
        this.entering=false;
      }
      let o = roadHalfWidth + b5,
        s = Math.max(6, Math.round(14 / i)),
        c = 0;
      for (let [e, t] of n) this.near(e, t, this.idx, s)[0] > o && !this.inCrater(e, t) && c++;
      return ((this.out = c), (this.outT = c >= 3 ? this.outT + r : 0), this.outT > 3);
    }
  },
  X = (e, t, n) => new P(e, t, n),
  S5 = X(0, 1, 0),
  C5 = new Map(),
  w5 = (e, t = 8) => {
    let n = e + `:` + t;
    return (C5.has(n) || C5.set(n, new fu(e, e, 1, t)), C5.get(n));
  };
function T5(e, t, n) {
  let r = n.clone().sub(t),
    i = r.length();
  (e.position.copy(t).addScaledVector(r, 0.5),
    e.quaternion.setFromUnitVectors(S5, r.normalize()),
    e.scale.set(1, i, 1));
}
function E5(e, t, n, r, i = 8) {
  let a = new I(w5(n, i), r);
  return ((a.castShadow = !0), T5(a, e, t), a);
}
var e7 = (e, t, n, r) => {
  let i = new I(new uu(e, t, n), r);
  return ((i.castShadow = !0), i);
};
function buildWheels(e, t, { rimColor: n = 0xe0e0dc, tyreColor: r = 1446930, tire: i } = {}) {
  let a = i || { width: 0.27, lugs: 14, lugH: 0.07, lugW: 0.1, lugL: 0.12, angle: 0.5, rows: 2 };
  if (a.pattern) return buildTreadedWheels(e, t, a, { rimColor: n, tyreColor: r });
  let o = a.width,
    s = new L({ color: r, roughness: 0.95 }),
    c = new L({ color: n, roughness: 0.55, metalness: 0.35 }),
    l = new L({ color: 5592405, roughness: 0.4, metalness: 0.8 }),
    u = t.wheelRadius,
    d = [],
    f = new uu(a.lugW, a.lugH, a.lugL),
    p = u - a.lugH + 0.012,
    m = u - a.lugH / 2,
    h = [
      [t.wheelX, t.wheelZ],
      [-t.wheelX, t.wheelZ],
      [t.wheelX, -t.wheelZ],
      [-t.wheelX, -t.wheelZ],
    ],
    g = X(1, 0, 0),
    _ = X(0, 0, 1),
    v = new xn(),
    y = new xn(),
    b = new xn(),
    x = new _r(),
    S = X(1, 1, 1);
  return (
    h.forEach(([n, r]) => {
      let i = new bi(),
        h = new bi(),
        C = new I(new fu(p, p, o, 24), s);
      ((C.rotation.z = Math.PI / 2), (C.castShadow = !0), h.add(C));
      let w = Math.sign(n),
        T =
          a.rows === 3
            ? [
                [-1, 0.33, 0],
                [1, 0.33, 0.5],
                [0, 0, 0.25],
              ]
            : [
                [-1, 0.31, 0],
                [1, 0.31, 0.5],
              ],
        E = new il(f, s, a.lugs * T.length),
        D = 0;
      for (let [e, t, n] of T)
        for (let r = 0; r < a.lugs; r++) {
          let i = ((r + n) / a.lugs) * Math.PI * 2;
          (v.setFromAxisAngle(g, -i),
            y.setFromAxisAngle(_, e * w * a.angle * (e === 0 ? 0.3 : 1)),
            b.copy(v).multiply(y),
            x.compose(X(e * o * t, Math.sin(i) * m, Math.cos(i) * m), b, S),
            E.setMatrixAt(D++, x));
        }
      ((E.castShadow = !0), h.add(E));
      let ee = u * 0.55,
        O = new I(new fu(ee, ee, o + 0.02, 18), c);
      ((O.rotation.z = Math.PI / 2), h.add(O));
      let te = new I(new fu(0.06, 0.06, o + 0.05, 10), l);
      ((te.rotation.z = Math.PI / 2), h.add(te));
      for (let e = 0; e < 5; e++) {
        let t = (e / 5) * Math.PI * 2,
          n = new I(new fu(0.017, 0.017, o + 0.06, 6), l);
        ((n.rotation.z = Math.PI / 2),
          n.position.set(0, Math.sin(t) * ee * 0.6, Math.cos(t) * ee * 0.6),
          h.add(n));
      }
      let ne = new du(0.034, 12),
        re = new L({ color: 789516, roughness: 0.9 });
      re.userData.noDirt = !1;
      let ie = new il(ne, re, 6);
      for (let e = 0; e < 6; e++) {
        let t = (e / 6) * Math.PI * 2;
        (b.setFromAxisAngle(_.clone().set(0, 1, 0), (w * Math.PI) / 2),
          x.compose(X(w * (o / 2 + 0.013), Math.sin(t) * ee * 0.68, Math.cos(t) * ee * 0.68), b, S),
          ie.setMatrixAt(e, x));
      }
      (h.add(ie),
        i.add(h),
        i.position.set(n, t.wheelY - t.rest, r),
        e.add(i),
        d.push({ pivot: i, spin: h, x: n, z: r }));
    }),
    d
  );
}
function buildTreadedWheels(e, t, n, { rimColor: r, tyreColor: i }) {
  let a = n.pattern,
    o = n.width,
    s = t.wheelRadius,
    c = new L({ color: i, roughness: 0.95 }),
    l = new L({ color: r, roughness: 0.55, metalness: 0.35 }),
    u = new L({ color: 5592405, roughness: 0.4, metalness: 0.8 }),
    d = s - a.h,
    f = s * 0.55,
    p = a.round,
    m = [new N(f, -o / 2 + 0.01), new N(d - p, -o / 2)];
  for (let e = 1; e <= 6; e++) {
    let t = ((e / 6) * Math.PI) / 2;
    m.push(new N(d - p + Math.sin(t) * p, -o / 2 + p - Math.cos(t) * p));
  }
  for (let e = m.length - 1; e >= 0; e--) m.push(new N(m[e].x, -m[e].y));
  let h = new cd(m, 36),
    g = new uu(1, 1, 1),
    _ = new L({ color: new F(i).offsetHSL(0, 0, 0.025), roughness: 0.82 }),
    v = (2 * Math.PI) / a.pitches,
    y = v * s,
    b = a.pitches / a.period,
    x = a.lugs,
    S = a.lugs.filter((e) => e.wrap),
    C = [
      [t.wheelX, t.wheelZ],
      [-t.wheelX, t.wheelZ],
      [t.wheelX, -t.wheelZ],
      [-t.wheelX, -t.wheelZ],
    ],
    w = X(1, 0, 0),
    T = X(0, 0, 1),
    E = new xn(),
    D = new xn(),
    ee = new xn(),
    O = new _r(),
    te = X(1, 1, 1),
    ne = [];
  return (
    C.forEach(([n, r]) => {
      let i = new bi(),
        p = new bi(),
        m = Math.sign(n),
        C = new I(h, c);
      ((C.rotation.z = Math.PI / 2), (C.castShadow = !0), p.add(C));
      let re = new il(g, _, b * (x.length + S.length)),
        ie = 0;
      for (let e = 0; e < b; e++) {
        for (let t of x) {
          let n = (e * a.period + t.p) * v;
          (E.setFromAxisAngle(w, -n), D.setFromAxisAngle(T, t.a * m), ee.copy(E).multiply(D));
          let r = a.h + 0.012,
            i = d + a.h / 2 - 0.006;
          (O.compose(X(t.x * o * m, Math.sin(n) * i, Math.cos(n) * i), ee, te.set(t.w * o, t.l * y, r)),
            re.setMatrixAt(ie++, O));
        }
        for (let t of S) {
          let n = (e * a.period + t.p) * v,
            r = d - t.wrap / 2 + 0.004;
          (E.setFromAxisAngle(w, -n),
            O.compose(
              X(Math.sign(t.x) * m * (o / 2 - 0.004), Math.sin(n) * r, Math.cos(n) * r),
              E,
              te.set(0.026, t.l * y * (r / s), t.wrap),
            ),
            re.setMatrixAt(ie++, O));
        }
      }
      ((re.castShadow = !0),
        p.add(re),
        (function (e, t, n, r, i, a) {
          let o = new I(new fu(n, n, t + 0.02, 20), i);
          ((o.rotation.z = Math.PI / 2), e.add(o));
          let s = new I(new fu(0.06, 0.06, t + 0.05, 10), a);
          ((s.rotation.z = Math.PI / 2), e.add(s));
          for (let r = 0; r < 5; r++) {
            let i = (r / 5) * Math.PI * 2,
              o = new I(new fu(0.017, 0.017, t + 0.06, 6), a);
            ((o.rotation.z = Math.PI / 2),
              o.position.set(0, Math.sin(i) * n * 0.6, Math.cos(i) * n * 0.6),
              e.add(o));
          }
          let c = new il(new du(0.034, 12), new L({ color: 789516, roughness: 0.9 }), 6),
            l = new xn().setFromAxisAngle(X(0, 1, 0), (r * Math.PI) / 2),
            u = new _r(),
            d = X(1, 1, 1);
          for (let e = 0; e < 6; e++) {
            let i = (e / 6) * Math.PI * 2;
            (u.compose(X(r * (t / 2 + 0.013), Math.sin(i) * n * 0.68, Math.cos(i) * n * 0.68), l, d),
              c.setMatrixAt(e, u));
          }
          e.add(c);
        })(p, o, f, m, l, u),
        i.add(p),
        i.position.set(n, t.wheelY - t.rest, r),
        e.add(i),
        ne.push({ pivot: i, spin: p, x: n, z: r }));
    }),
    ne
  );
}
function i7(e, t, n, r, i, a) {
  let o = new es();
  (o.setAttribute(`position`, new po([...n.toArray(), ...r.toArray(), ...i.toArray(), ...a.toArray()], 3)),
    o.setIndex([0, 1, 2, 0, 2, 3]),
    o.computeVertexNormals());
  let s = new I(o, t);
  return ((s.castShadow = !0), e.add(s), s);
}
function a7(
  e,
  { pos: t, head: n, wheelPos: r, helmet: i = 0xf2f2f2, suit: a = 2765120, belt: o = 0xb01418 },
) {
  let s = new L({ color: a, roughness: 0.85 }),
    c = new L({ color: i, roughness: 0.3, metalness: 0.2 }),
    l = new L({ color: 724498, roughness: 0.1, metalness: 0.6 }),
    u = new L({ color: o, roughness: 0.8 }),
    d = new bi();
  e.add(d);
  let f = e7(0.36, 0.5, 0.2, s);
  (f.position.copy(t), (f.rotation.x = 0.12), d.add(f));
  let p = new I(new dd(0.135, 16, 12), c);
  (p.position.copy(n), (p.castShadow = !0), d.add(p));
  let m = e7(0.2, 0.07, 0.1, l);
  (m.position.set(n.x, n.y + 0.01, n.z + 0.1), d.add(m));
  let h = e7(0.04, 0.02, 0.27, u);
  (h.position.set(n.x, n.y + 0.135, n.z), d.add(h));
  for (let e of [1, -1]) {
    let n = X(t.x + e * 0.2, t.y + 0.15, t.z + 0.02),
      i = X(r.x + e * 0.12, r.y, r.z);
    (d.add(E5(n, X((n.x + i.x) / 2 + e * 0.03, (n.y + i.y) / 2 - 0.08, (n.z + i.z) / 2), 0.04, s, 8)),
      d.add(E5(X((n.x + i.x) / 2 + e * 0.03, (n.y + i.y) / 2 - 0.08, (n.z + i.z) / 2), i, 0.035, s, 8)));
    let a = e7(0.05, 0.5, 0.012, u);
    (a.position.set(t.x + e * 0.09, t.y + 0, t.z + 0.108), (a.rotation.z = -e * 0.25), d.add(a));
  }
  return d;
}

function s7(
  e,
  { pos: t, tilt: n, radius: r = 0.15, rimColor: i = 1776411, mark: a = 0xffc21a, glove: o = 3159100 },
) {
  let s = new bi();
  (s.position.copy(t), (s.rotation.x = n), e.add(s));
  let c = new bi();
  s.add(c);
  let l = new L({ color: i, roughness: 0.75 }),
    u = new L({ color: 0x9aa0a6, roughness: 0.3, metalness: 0.9 }),
    d = new I(new fd(r, 0.019, 10, 28), l);
  ((d.castShadow = !0), c.add(d));
  let f = new L({ color: a, roughness: 0.6 }),
    p = new I(new fd(r, 0.021, 8, 6, 0.22), f);
  ((p.rotation.z = Math.PI / 2 - 0.11), c.add(p));
  for (let e of [0, Math.PI, -Math.PI / 2]) {
    let t = e7(r * 0.9, 0.032, 0.012, u);
    (t.position.set(Math.cos(e) * r * 0.5, Math.sin(e) * r * 0.5, 0), (t.rotation.z = e), c.add(t));
  }
  let m = new I(new fu(0.045, 0.045, 0.05, 16), u);
  ((m.rotation.x = Math.PI / 2), c.add(m));
  let h = new I(new fu(0.028, 0.028, 0.06, 12), new L({ color: 2060256, roughness: 0.4, metalness: 0.6 }));
  ((h.rotation.x = Math.PI / 2), (h.position.z = 0.045), c.add(h));
  let g = new L({ color: o, roughness: 0.85 });
  for (let e of [1, -1]) {
    let t = new I(new dd(0.04, 10, 8), g);
    (t.scale.set(1, 1.4, 1), t.position.set(e * r, 0, 0.012), c.add(t));
  }
  return c;
}
function c7(
  e,
  { pos: t, base: n, eye: r, shape: i = `round`, w: a = 0.13, h: o = 0.13, housing: s = 1316118 },
) {
  let c = new bi();
  (c.position.copy(t), e.add(c));
  let l = r.clone().sub(t).normalize(),
    u = X(0, 0, -1);
  c.lookAt(t.clone().add(l.add(u).normalize()));
  let d = new L({ color: s, roughness: 0.5, metalness: 0.3 }),
    f;
  if (i === `round`) {
    let e = new I(new fu(a / 2 + 0.012, a / 2 + 0.006, 0.045, 20), d);
    ((e.rotation.x = Math.PI / 2),
      (e.position.z = -0.012),
      (e.castShadow = !0),
      c.add(e),
      (f = new du(a / 2, 20)));
  } else {
    let e = e7(a + 0.025, o + 0.025, 0.045, d);
    ((e.position.z = -0.012), c.add(e), (f = new ld(a, o)));
  }
  let p = new I(f, new gs({ color: 9279391 }));
  return ((p.position.z = 0.0115), c.add(p), e.add(E5(n, t, 0.009, d)), p);
}
function l7(e, { pos: t, r: n, lensMat: r, rotX: i = 0, depth: a = 0.1, body: o = 1711134 }) {
  let s = new bi();
  (s.position.copy(t), (s.rotation.x = -i), e.add(s));
  let c = new L({ color: o, roughness: 0.5, metalness: 0.4 }),
    l = new L({ color: 0xd8dde2, roughness: 0.15, metalness: 1 }),
    u = new I(new fu(n, n * 0.8, a, 18), c);
  ((u.rotation.x = Math.PI / 2), (u.castShadow = !0), s.add(u));
  let d = new I(new fd(n * 0.96, n * 0.1, 8, 24), l);
  ((d.position.z = a / 2), s.add(d));
  let f = new I(new du(n * 0.9, 20), r);
  ((f.position.z = a / 2 + 0.003), s.add(f));
  let p = new I(new du(n * 0.35, 12), l);
  return ((p.position.z = a / 2 + 0.001), s.add(p), s);
}
function u7(e, t, n = 0xc9ced2) {
  let r = new il(new dd(0.0075, 6, 4), new L({ color: n, roughness: 0.3, metalness: 0.9 }), t.length),
    i = new _r();
  return (
    t.forEach((e, t) => {
      (i.makeTranslation(e.x, e.y, e.z), r.setMatrixAt(t, i));
    }),
    e.add(r),
    r
  );
}
function d7(e, t, n, r = X(0, 0, 0)) {
  let i = [];
  for (let a = 0; a <= n; a++)
    i.push(
      e
        .clone()
        .lerp(t, a / n)
        .add(r),
    );
  return i;
}
function f7(e, t, n, r = 9067051) {
  let i = new L({ color: 2763822, roughness: 0.4, metalness: 0.8 });
  e.add(E5(t, n, 0.011, i));
  let a = new I(new dd(0.03, 12, 10), new L({ color: r, roughness: 0.5 }));
  (a.position.copy(n), e.add(a));
}
function p7(e, { pos: t, w: n = 0.42, tilt: r = 0.5 }) {
  let i = new bi();
  (i.position.copy(t), (i.rotation.x = r), e.add(i));
  let a = (function (e, t, n) {
      let r = document.createElement(`canvas`);
      ((r.width = e), (r.height = t), n(r.getContext(`2d`), e, t));
      let i = new ou(r);
      return ((i.colorSpace = vt), (i.anisotropy = 4), i);
    })(256, 96, (e) => {
      ((e.fillStyle = `#1a1b1d`), e.fillRect(0, 0, 256, 96));
      for (let t of [60, 150]) {
        ((e.fillStyle = `#e9e9e2`),
          e.beginPath(),
          e.arc(t, 48, 34, 0, 7),
          e.fill(),
          (e.strokeStyle = `#222`),
          (e.lineWidth = 2));
        for (let n = 0; n < 9; n++) {
          let r = Math.PI * (0.75 + n * 0.1875);
          (e.beginPath(),
            e.moveTo(t + Math.cos(r) * 26, 48 + Math.sin(r) * 26),
            e.lineTo(t + Math.cos(r) * 32, 48 + Math.sin(r) * 32),
            e.stroke());
        }
        ((e.strokeStyle = `#d22`),
          (e.lineWidth = 3),
          e.beginPath(),
          e.moveTo(t, 48),
          e.lineTo(t - 18, 36),
          e.stroke());
      }
      [`#d22`, `#2a2`, `#fc2`, `#28f`].forEach((t, n) => {
        ((e.fillStyle = t), e.fillRect(200 + (n % 2) * 24, 22 + Math.floor(n / 2) * 30, 14, 20));
      });
    }),
    o = new I(
      new uu(n, n * 0.375, 0.03),
      [0, 0, 0, 0, 0, 0].map(
        (e, t) => new L(t === 5 ? { map: a, roughness: 0.6 } : { color: 1381911, roughness: 0.7 }),
      ),
    );
  return ((o.castShadow = !0), i.add(o), i);
}
new Int32Array(new Float64Array(1).buffer);
function m7(e, t) {
  if (t === 0)
    return (
      console.warn(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles.`),
      e
    );
  if (t === 2 || t === 1) {
    let n = e.getIndex();
    if (n === null) {
      let t = [],
        r = e.getAttribute(`position`);
      if (r !== void 0) {
        for (let e = 0; e < r.count; e++) t.push(e);
        (e.setIndex(t), (n = e.getIndex()));
      } else
        return (
          console.error(
            `THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible.`,
          ),
          e
        );
    }
    let r = n.count - 2,
      i = [];
    if (t === 2) for (let e = 1; e <= r; e++) (i.push(n.getX(0)), i.push(n.getX(e)), i.push(n.getX(e + 1)));
    else
      for (let e = 0; e < r; e++)
        e % 2 == 0
          ? (i.push(n.getX(e)), i.push(n.getX(e + 1)), i.push(n.getX(e + 2)))
          : (i.push(n.getX(e + 2)), i.push(n.getX(e + 1)), i.push(n.getX(e)));
    return (
      i.length / 3 !== r &&
        console.error(
          `THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.`,
        ),
      e.setIndex(i),
      e.clearGroups(),
      e
    );
  }
  return (console.error(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:`, t), e);
}
function h7(e) {
  let t = new Map(),
    n = new Map(),
    r = e.clone();
  return (
    g7(e, r, function (e, r) {
      (t.set(r, e), n.set(e, r));
    }),
    r.traverse(function (e) {
      if (!e.isSkinnedMesh) return;
      let r = t.get(e),
        i = r.skeleton.bones;
      ((e.skeleton = r.skeleton.clone()),
        e.bindMatrix.copy(r.bindMatrix),
        (e.skeleton.bones = i.map(function (e) {
          return n.get(e);
        })),
        e.bind(e.skeleton, e.bindMatrix));
    }),
    r
  );
}
function g7(e, t, n) {
  n(e, t);
  for (let r = 0; r < e.children.length; r++) g7(e.children[r], t.children[r], n);
}
var VehicleGLTFLoader = class extends ep {
  constructor(e) {
    (super(e),
      (this.dracoLoader = null),
      (this.ktx2Loader = null),
      (this.meshoptDecoder = null),
      (this.pluginCallbacks = []),
      this.register(function (e) {
        return new w7(e);
      }),
      this.register(function (e) {
        return new T7(e);
      }),
      this.register(function (e) {
        return new E7(e);
      }),
      this.register(function (e) {
        return new c9(e);
      }),
      this.register(function (e) {
        return new l9(e);
      }),
      this.register(function (e) {
        return new u9(e);
      }),
      this.register(function (e) {
        return new t9(e);
      }),
      this.register(function (e) {
        return new n9(e);
      }),
      this.register(function (e) {
        return new r9(e);
      }),
      this.register(function (e) {
        return new i9(e);
      }),
      this.register(function (e) {
        return new C7(e);
      }),
      this.register(function (e) {
        return new a9(e);
      }),
      this.register(function (e) {
        return new e9(e);
      }),
      this.register(function (e) {
        return new s9(e);
      }),
      this.register(function (e) {
        return new o9(e);
      }),
      this.register(function (e) {
        return new x7(e);
      }),
      this.register(function (e) {
        return new d9(e, b7.EXT_MESHOPT_COMPRESSION);
      }),
      this.register(function (e) {
        return new d9(e, b7.KHR_MESHOPT_COMPRESSION);
      }),
      this.register(function (e) {
        return new f9(e);
      }));
  }
  load(e, t, n, r) {
    let i = this,
      a;
    if (this.resourcePath !== ``) a = this.resourcePath;
    else if (this.path !== ``) {
      let t = tm.extractUrlBase(e);
      a = tm.resolveURL(t, this.path);
    } else a = tm.extractUrlBase(e);
    this.manager.itemStart(e);
    let o = function (t) {
        (r ? r(t) : console.error(t), i.manager.itemError(e), i.manager.itemEnd(e));
      },
      s = new rp(this.manager);
    (s.setPriority(this.priority),
      s.setCache(this.cache),
      s.setPath(this.path),
      s.setResponseType(`arraybuffer`),
      s.setRequestHeader(this.requestHeader),
      s.setWithCredentials(this.withCredentials),
      s.load(
        e,
        function (n) {
          try {
            i.parse(
              n,
              a,
              function (n) {
                (t(n), i.manager.itemEnd(e));
              },
              o,
            );
          } catch (e) {
            o(e);
          }
        },
        n,
        o,
      ));
  }
  setDRACOLoader(e) {
    return ((this.dracoLoader = e), this);
  }
  setKTX2Loader(e) {
    return ((this.ktx2Loader = e), this);
  }
  setMeshoptDecoder(e) {
    return ((this.meshoptDecoder = e), this);
  }
  register(e) {
    return (this.pluginCallbacks.indexOf(e) === -1 && this.pluginCallbacks.push(e), this);
  }
  unregister(e) {
    return (
      this.pluginCallbacks.indexOf(e) !== -1 &&
        this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e), 1),
      this
    );
  }
  parse(e, t, n, r) {
    let i,
      a = {},
      o = {},
      s = new TextDecoder();
    if (typeof e == `string`) i = JSON.parse(e);
    else if (e instanceof ArrayBuffer) {
      if (s.decode(new Uint8Array(e, 0, 4)) === p9) {
        try {
          a[b7.KHR_BINARY_GLTF] = new g9(e);
        } catch (e) {
          r && r(e);
          return;
        }
        i = JSON.parse(a[b7.KHR_BINARY_GLTF].content);
      } else i = JSON.parse(s.decode(e));
    } else i = e;
    if (i.asset === void 0 || i.asset.version[0] < 2) {
      r && r(Error(`THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported.`));
      return;
    }
    let c = new pS(i, {
      path: t || this.resourcePath || ``,
      crossOrigin: this.crossOrigin,
      priority: this.priority,
      cache: this.cache,
      withCredentials: this.withCredentials,
      requestHeader: this.requestHeader,
      manager: this.manager,
      ktx2Loader: this.ktx2Loader,
      meshoptDecoder: this.meshoptDecoder,
    });
    c.fileLoader.setRequestHeader(this.requestHeader);
    for (let e = 0; e < this.pluginCallbacks.length; e++) {
      let t = this.pluginCallbacks[e](c);
      (t.name || console.error(`THREE.GLTFLoader: Invalid plugin found: missing name`),
        (o[t.name] = t),
        (a[t.name] = !0));
    }
    if (i.extensionsUsed)
      for (let e = 0; e < i.extensionsUsed.length; ++e) {
        let t = i.extensionsUsed[e],
          n = i.extensionsRequired || [];
        switch (t) {
          case b7.KHR_MATERIALS_UNLIT:
            a[t] = new S7();
            break;
          case b7.KHR_DRACO_MESH_COMPRESSION:
            a[t] = new _9(i, this.dracoLoader);
            break;
          case b7.KHR_TEXTURE_TRANSFORM:
            a[t] = new v9();
            break;
          case b7.KHR_MESH_QUANTIZATION:
            a[t] = new y9();
            break;
          default:
            n.indexOf(t) >= 0 &&
              o[t] === void 0 &&
              console.warn(`THREE.GLTFLoader: Unknown extension "` + t + `".`);
        }
      }
    (c.setExtensions(a), c.setPlugins(o), c.parse(n, r));
  }
  parseAsync(e, t) {
    let n = this;
    return new Promise(function (r, i) {
      n.parse(e, t, r, i);
    });
  }
};
function v7() {
  let e = {};
  return {
    get: function (t) {
      return e[t];
    },
    add: function (t, n) {
      e[t] = n;
    },
    remove: function (t) {
      delete e[t];
    },
    removeAll: function () {
      e = {};
    },
  };
}
function y7(e, t, n) {
  let r = e.json.materials[t];
  return r.extensions && r.extensions[n] ? r.extensions[n] : null;
}
var b7 = {
    KHR_BINARY_GLTF: `KHR_binary_glTF`,
    KHR_DRACO_MESH_COMPRESSION: `KHR_draco_mesh_compression`,
    KHR_LIGHTS_PUNCTUAL: `KHR_lights_punctual`,
    KHR_MATERIALS_CLEARCOAT: `KHR_materials_clearcoat`,
    KHR_MATERIALS_DIFFUSE_ROUGHNESS: `KHR_materials_diffuse_roughness`,
    KHR_MATERIALS_DISPERSION: `KHR_materials_dispersion`,
    KHR_MATERIALS_IOR: `KHR_materials_ior`,
    KHR_MATERIALS_SHEEN: `KHR_materials_sheen`,
    KHR_MATERIALS_SPECULAR: `KHR_materials_specular`,
    KHR_MATERIALS_TRANSMISSION: `KHR_materials_transmission`,
    KHR_MATERIALS_IRIDESCENCE: `KHR_materials_iridescence`,
    KHR_MATERIALS_ANISOTROPY: `KHR_materials_anisotropy`,
    KHR_MATERIALS_UNLIT: `KHR_materials_unlit`,
    KHR_MATERIALS_VOLUME: `KHR_materials_volume`,
    KHR_TEXTURE_BASISU: `KHR_texture_basisu`,
    KHR_TEXTURE_TRANSFORM: `KHR_texture_transform`,
    KHR_MESH_QUANTIZATION: `KHR_mesh_quantization`,
    KHR_MATERIALS_EMISSIVE_STRENGTH: `KHR_materials_emissive_strength`,
    EXT_MATERIALS_BUMP: `EXT_materials_bump`,
    EXT_TEXTURE_WEBP: `EXT_texture_webp`,
    EXT_TEXTURE_AVIF: `EXT_texture_avif`,
    EXT_MESHOPT_COMPRESSION: `EXT_meshopt_compression`,
    KHR_MESHOPT_COMPRESSION: `KHR_meshopt_compression`,
    EXT_MESH_GPU_INSTANCING: `EXT_mesh_gpu_instancing`,
  },
  x7 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_LIGHTS_PUNCTUAL), (this.cache = { refs: {}, uses: {} }));
    }
    _markDefs() {
      let e = this.parser,
        t = this.parser.json.nodes || [];
      for (let n = 0, r = t.length; n < r; n++) {
        let r = t[n];
        r.extensions &&
          r.extensions[this.name] &&
          r.extensions[this.name].light !== void 0 &&
          e._addNodeRef(this.cache, r.extensions[this.name].light);
      }
    }
    _loadLight(e) {
      let t = this.parser,
        n = `light:` + e,
        r = t.cache.get(n);
      if (r) return r;
      let i = t.json,
        a = (((i.extensions && i.extensions[this.name]) || {}).lights || [])[e],
        o,
        s = new F(0xffffff);
      a.color !== void 0 && s.setRGB(a.color[0], a.color[1], a.color[2], yt);
      let c = a.range === void 0 ? 0 : a.range;
      switch (a.type) {
        case `directional`:
          ((o = new em(s)).target.position.set(0, 0, -1), o.add(o.target));
          break;
        case `point`:
          ((o = new wp(s)), (o.distance = c));
          break;
        case `spot`:
          ((o = new Sp(s)),
            (o.distance = c),
            (a.spot = a.spot || {}),
            (a.spot.innerConeAngle = a.spot.innerConeAngle === void 0 ? 0 : a.spot.innerConeAngle),
            (a.spot.outerConeAngle = a.spot.outerConeAngle === void 0 ? Math.PI / 4 : a.spot.outerConeAngle),
            (o.angle = a.spot.outerConeAngle),
            (o.penumbra = 1 - a.spot.innerConeAngle / a.spot.outerConeAngle),
            o.target.position.set(0, 0, -1),
            o.add(o.target));
          break;
        default:
          throw Error(`THREE.GLTFLoader: Unexpected light type: ` + a.type);
      }
      return (
        o.position.set(0, 0, 0),
        sS(o, a),
        a.intensity !== void 0 && (o.intensity = a.intensity),
        (o.name = t.createUniqueName(a.name || `light_` + e)),
        (r = Promise.resolve(o)),
        t.cache.add(n, r),
        r
      );
    }
    getDependency(e, t) {
      if (e === `light`) return this._loadLight(t);
    }
    createNodeAttachment(e) {
      let t = this,
        n = this.parser,
        r = n.json.nodes[e],
        i = ((r.extensions && r.extensions[this.name]) || {}).light;
      return i === void 0
        ? null
        : this._loadLight(i).then(function (e) {
            return n._getNodeRef(t.cache, i, e);
          });
    }
  },
  S7 = class {
    constructor() {
      this.name = b7.KHR_MATERIALS_UNLIT;
    }
    getMaterialType() {
      return gs;
    }
    extendParams(e, t, n) {
      let r = [];
      ((e.color = new F(1, 1, 1)), (e.opacity = 1));
      let i = t.pbrMetallicRoughness;
      if (i) {
        if (Array.isArray(i.baseColorFactor)) {
          let t = i.baseColorFactor;
          (e.color.setRGB(t[0], t[1], t[2], yt), (e.opacity = t[3]));
        }
        i.baseColorTexture !== void 0 && r.push(n.assignTexture(e, `map`, i.baseColorTexture, vt));
      }
      return Promise.all(r);
    }
  },
  C7 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_EMISSIVE_STRENGTH));
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      return (
        n === null || (n.emissiveStrength !== void 0 && (t.emissiveIntensity = n.emissiveStrength)),
        Promise.resolve()
      );
    }
  },
  w7 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_CLEARCOAT));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      if (n === null) return Promise.resolve();
      let r = [];
      if (
        (n.clearcoatFactor !== void 0 && (t.clearcoat = n.clearcoatFactor),
        n.clearcoatTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `clearcoatMap`, n.clearcoatTexture)),
        n.clearcoatRoughnessFactor !== void 0 && (t.clearcoatRoughness = n.clearcoatRoughnessFactor),
        n.clearcoatRoughnessTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `clearcoatRoughnessMap`, n.clearcoatRoughnessTexture)),
        n.clearcoatNormalTexture !== void 0 &&
          (r.push(this.parser.assignTexture(t, `clearcoatNormalMap`, n.clearcoatNormalTexture)),
          n.clearcoatNormalTexture.scale !== void 0))
      ) {
        let e = n.clearcoatNormalTexture.scale;
        t.clearcoatNormalScale = new N(e, e);
      }
      return Promise.all(r);
    }
  },
  T7 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_DIFFUSE_ROUGHNESS));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      if (n === null) return Promise.resolve();
      let r = [];
      return (
        (t.diffuseRoughness = n.diffuseRoughnessFactor === void 0 ? 0 : n.diffuseRoughnessFactor),
        n.diffuseRoughnessTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `diffuseRoughnessMap`, n.diffuseRoughnessTexture)),
        Promise.all(r)
      );
    }
  },
  E7 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_DISPERSION));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      return (n === null || (t.dispersion = n.dispersion === void 0 ? 0 : n.dispersion), Promise.resolve());
    }
  },
  e9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_IRIDESCENCE));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      if (n === null) return Promise.resolve();
      let r = [];
      return (
        n.iridescenceFactor !== void 0 && (t.iridescence = n.iridescenceFactor),
        n.iridescenceTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `iridescenceMap`, n.iridescenceTexture)),
        n.iridescenceIor !== void 0 && (t.iridescenceIOR = n.iridescenceIor),
        n.iridescenceThicknessMinimum !== void 0 &&
          (t.iridescenceThicknessMinimum = n.iridescenceThicknessMinimum),
        n.iridescenceThicknessMaximum !== void 0 &&
          (t.iridescenceThicknessMaximum = n.iridescenceThicknessMaximum),
        n.iridescenceThicknessTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `iridescenceThicknessMap`, n.iridescenceThicknessTexture)),
        Promise.all(r)
      );
    }
  },
  t9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_SHEEN));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      if (n === null) return Promise.resolve();
      let r = [];
      if (
        ((t.sheenColor = new F(0, 0, 0)),
        (t.sheenRoughness = 0),
        (t.sheen = 1),
        n.sheenColorFactor !== void 0)
      ) {
        let e = n.sheenColorFactor;
        t.sheenColor.setRGB(e[0], e[1], e[2], yt);
      }
      return (
        n.sheenRoughnessFactor !== void 0 && (t.sheenRoughness = n.sheenRoughnessFactor),
        n.sheenColorTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `sheenColorMap`, n.sheenColorTexture, vt)),
        n.sheenRoughnessTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `sheenRoughnessMap`, n.sheenRoughnessTexture)),
        Promise.all(r)
      );
    }
  },
  n9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_TRANSMISSION));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      if (n === null) return Promise.resolve();
      let r = [];
      return (
        n.transmissionFactor !== void 0 && (t.transmission = n.transmissionFactor),
        n.transmissionTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `transmissionMap`, n.transmissionTexture)),
        Promise.all(r)
      );
    }
  },
  r9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_VOLUME));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      if (n === null) return Promise.resolve();
      let r = [];
      ((t.thickness = n.thicknessFactor === void 0 ? 0 : n.thicknessFactor),
        n.thicknessTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `thicknessMap`, n.thicknessTexture)),
        (t.attenuationDistance = n.attenuationDistance || 1 / 0));
      let i = n.attenuationColor || [1, 1, 1];
      return ((t.attenuationColor = new F().setRGB(i[0], i[1], i[2], yt)), Promise.all(r));
    }
  },
  i9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_IOR));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      return (
        n === null || ((t.ior = n.ior === void 0 ? 1.5 : n.ior), t.ior === 0 && (t.ior = 1e3)),
        Promise.resolve()
      );
    }
  },
  a9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_SPECULAR));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      if (n === null) return Promise.resolve();
      let r = [];
      ((t.specularIntensity = n.specularFactor === void 0 ? 1 : n.specularFactor),
        n.specularTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `specularIntensityMap`, n.specularTexture)));
      let i = n.specularColorFactor || [1, 1, 1];
      return (
        (t.specularColor = new F().setRGB(i[0], i[1], i[2], yt)),
        n.specularColorTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `specularColorMap`, n.specularColorTexture, vt)),
        Promise.all(r)
      );
    }
  },
  o9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.EXT_MATERIALS_BUMP));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      if (n === null) return Promise.resolve();
      let r = [];
      return (
        (t.bumpScale = n.bumpFactor === void 0 ? 1 : n.bumpFactor),
        n.bumpTexture !== void 0 && r.push(this.parser.assignTexture(t, `bumpMap`, n.bumpTexture)),
        Promise.all(r)
      );
    }
  },
  s9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_MATERIALS_ANISOTROPY));
    }
    getMaterialType(e) {
      return y7(this.parser, e, this.name) === null ? null : Cd;
    }
    extendMaterialParams(e, t) {
      let n = y7(this.parser, e, this.name);
      if (n === null) return Promise.resolve();
      let r = [];
      return (
        n.anisotropyStrength !== void 0 && (t.anisotropy = n.anisotropyStrength),
        n.anisotropyRotation !== void 0 && (t.anisotropyRotation = n.anisotropyRotation),
        n.anisotropyTexture !== void 0 &&
          r.push(this.parser.assignTexture(t, `anisotropyMap`, n.anisotropyTexture)),
        Promise.all(r)
      );
    }
  },
  c9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.KHR_TEXTURE_BASISU));
    }
    loadTexture(e) {
      let t = this.parser,
        n = t.json,
        r = n.textures[e];
      if (!r.extensions || !r.extensions[this.name]) return null;
      let i = r.extensions[this.name],
        a = t.options.ktx2Loader;
      if (!a) {
        if (n.extensionsRequired && n.extensionsRequired.indexOf(this.name) >= 0)
          throw Error(`THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures`);
        return null;
      }
      return t.loadTextureImage(e, i.source, a);
    }
  },
  l9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.EXT_TEXTURE_WEBP));
    }
    loadTexture(e) {
      let t = this.name,
        n = this.parser,
        r = n.json,
        i = r.textures[e];
      if (!i.extensions || !i.extensions[t]) return null;
      let a = i.extensions[t],
        o = r.images[a.source],
        s = n.textureLoader;
      if (o.uri) {
        let e = n.options.manager.getHandler(o.uri);
        e !== null && (s = e);
      }
      return n.loadTextureImage(e, a.source, s);
    }
  },
  u9 = class {
    constructor(e) {
      ((this.parser = e), (this.name = b7.EXT_TEXTURE_AVIF));
    }
    loadTexture(e) {
      let t = this.name,
        n = this.parser,
        r = n.json,
        i = r.textures[e];
      if (!i.extensions || !i.extensions[t]) return null;
      let a = i.extensions[t],
        o = r.images[a.source],
        s = n.textureLoader;
      if (o.uri) {
        let e = n.options.manager.getHandler(o.uri);
        e !== null && (s = e);
      }
      return n.loadTextureImage(e, a.source, s);
    }
  },
  d9 = class {
    constructor(e, t) {
      ((this.name = t), (this.parser = e));
    }
    loadBufferView(e) {
      let t = this.parser.json,
        n = t.bufferViews[e];
      if (n.extensions && n.extensions[this.name]) {
        let e = n.extensions[this.name],
          r = this.parser.getDependency(`buffer`, e.buffer),
          i = this.parser.options.meshoptDecoder;
        if (!i || !i.supported) {
          if (t.extensionsRequired && t.extensionsRequired.indexOf(this.name) >= 0)
            throw Error(`THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files`);
          return null;
        }
        return r.then(function (t) {
          let n = e.byteOffset || 0,
            r = e.byteLength || 0,
            a = e.count,
            o = e.byteStride,
            s = new Uint8Array(t, n, r);
          return i.decodeGltfBufferAsync
            ? i.decodeGltfBufferAsync(a, o, s, e.mode, e.filter).then(function (e) {
                return e.buffer;
              })
            : i.ready.then(function () {
                let t = new ArrayBuffer(a * o);
                return (i.decodeGltfBuffer(new Uint8Array(t), a, o, s, e.mode, e.filter), t);
              });
        });
      }
      return null;
    }
  },
  f9 = class {
    constructor(e) {
      ((this.name = b7.EXT_MESH_GPU_INSTANCING), (this.parser = e));
    }
    createNodeMesh(e) {
      let t = this.parser.json,
        n = t.nodes[e];
      if (!n.extensions || !n.extensions[this.name] || n.mesh === void 0) return null;
      let r = t.meshes[n.mesh];
      for (let e of r.primitives)
        if (
          e.mode !== C9.TRIANGLES &&
          e.mode !== C9.TRIANGLE_STRIP &&
          e.mode !== C9.TRIANGLE_FAN &&
          e.mode !== void 0
        )
          return null;
      let i = n.extensions[this.name].attributes,
        a = [],
        o = {};
      for (let e in i) a.push(this.parser.getDependency(`accessor`, i[e]).then((t) => ((o[e] = t), o[e])));
      return a.length < 1
        ? null
        : (a.push(this.parser.createNodeMesh(e)),
          Promise.all(a).then((e) => {
            let t = e.pop(),
              n = t.isGroup ? t.children : [t],
              r = e[0].count,
              i = [];
            for (let e of n) {
              let t = new _r(),
                n = new P(),
                a = new xn(),
                s = new P(1, 1, 1),
                c = new il(e.geometry, e.material, r);
              for (let e = 0; e < r; e++)
                (o.TRANSLATION && n.fromBufferAttribute(o.TRANSLATION, e),
                  o.ROTATION && a.fromBufferAttribute(o.ROTATION, e),
                  o.SCALE && s.fromBufferAttribute(o.SCALE, e),
                  c.setMatrixAt(e, t.compose(n, a, s)));
              let l = null;
              for (let e in o)
                if (e === `_COLOR_0`) {
                  let t = o[e];
                  c.instanceColor = new Cc(t.array, t.itemSize, t.normalized);
                } else if (e !== `TRANSLATION` && e !== `ROTATION` && e !== `SCALE`) {
                  if (l === null) {
                    let e = c.geometry;
                    ((l = new es()), (l.name = e.name));
                    for (let t in e.attributes) l.setAttribute(t, e.attributes[t]);
                    for (let t in e.morphAttributes) l.morphAttributes[t] = e.morphAttributes[t];
                    (e.index !== null && l.setIndex(e.index),
                      (l.morphTargetsRelative = e.morphTargetsRelative));
                    for (let t of e.groups) l.addGroup(t.start, t.count, t.materialIndex);
                    (e.boundingBox !== null && (l.boundingBox = e.boundingBox.clone()),
                      e.boundingSphere !== null && (l.boundingSphere = e.boundingSphere.clone()),
                      (l.drawRange.start = e.drawRange.start),
                      (l.drawRange.count = e.drawRange.count),
                      (l.userData = Object.assign({}, e.userData)),
                      (c.geometry = l));
                  }
                  let t = o[e];
                  l.setAttribute(e, new Cc(t.array, t.itemSize, t.normalized));
                }
              (yi.prototype.copy.call(c, e), this.parser.assignFinalMaterial(c), i.push(c));
            }
            return t.isGroup ? (t.clear(), t.add(...i), t) : i[0];
          }));
    }
  },
  p9 = `glTF`,
  m9 = 12,
  h9 = { JSON: 0x4e4f534a, BIN: 5130562 },
  g9 = class {
    constructor(e) {
      ((this.name = b7.KHR_BINARY_GLTF), (this.content = null), (this.body = null));
      let t = new DataView(e, 0, m9),
        n = new TextDecoder();
      if (
        ((this.header = {
          magic: n.decode(new Uint8Array(e.slice(0, 4))),
          version: t.getUint32(4, !0),
          length: t.getUint32(8, !0),
        }),
        this.header.magic !== p9)
      )
        throw Error(`THREE.GLTFLoader: Unsupported glTF-Binary header.`);
      if (this.header.version < 2) throw Error(`THREE.GLTFLoader: Legacy binary file detected.`);
      let r = this.header.length - m9,
        i = new DataView(e, m9),
        a = 0;
      for (; a < r;) {
        let t = i.getUint32(a, !0);
        a += 4;
        let r = i.getUint32(a, !0);
        if (((a += 4), r === h9.JSON)) {
          let r = new Uint8Array(e, m9 + a, t);
          this.content = n.decode(r);
        } else if (r === h9.BIN) {
          let n = m9 + a;
          this.body = e.slice(n, n + t);
        }
        a += t;
      }
      if (this.content === null) throw Error(`THREE.GLTFLoader: JSON content not found.`);
    }
  },
  _9 = class {
    constructor(e, t) {
      if (!t) throw Error(`THREE.GLTFLoader: No DRACOLoader instance provided.`);
      ((this.name = b7.KHR_DRACO_MESH_COMPRESSION),
        (this.json = e),
        (this.dracoLoader = t),
        this.dracoLoader.preload());
    }
    decodePrimitive(e, t) {
      let n = this.json,
        r = this.dracoLoader,
        i = e.extensions[this.name].bufferView,
        a = e.extensions[this.name].attributes,
        o = {},
        s = {},
        c = {};
      for (let e in a) {
        let t = tS[e] || e.toLowerCase();
        o[t] = a[e];
      }
      for (let t in e.attributes) {
        let r = tS[t] || t.toLowerCase();
        if (a[t] !== void 0) {
          let i = n.accessors[e.attributes[t]];
          ((c[r] = w9[i.componentType].name), (s[r] = i.normalized === !0));
        }
      }
      return t.getDependency(`bufferView`, i).then(function (e) {
        return new Promise(function (t, n) {
          r.decodeDracoFile(
            e,
            function (e) {
              for (let t in e.attributes) {
                let n = e.attributes[t],
                  r = s[t];
                r !== void 0 && (n.normalized = r);
              }
              t(e);
            },
            o,
            c,
            yt,
            n,
          );
        });
      });
    }
  },
  v9 = class {
    constructor() {
      this.name = b7.KHR_TEXTURE_TRANSFORM;
    }
    extendTexture(e, t) {
      if (
        (t.texCoord === void 0 || t.texCoord === e.channel) &&
        t.offset === void 0 &&
        t.rotation === void 0 &&
        t.scale === void 0
      )
        return e;
      if (
        ((e = e.clone()),
        t.texCoord !== void 0 && (e.channel = t.texCoord),
        t.offset !== void 0 && e.offset.fromArray(t.offset),
        t.rotation !== void 0 && (e.rotation = t.rotation),
        t.scale !== void 0 && e.repeat.fromArray(t.scale),
        t.rotation !== void 0)
      ) {
        let t = Math.cos(e.rotation),
          n = Math.sin(e.rotation);
        (e.matrix.set(
          e.repeat.x * t,
          e.repeat.y * n,
          e.offset.x,
          -e.repeat.x * n,
          e.repeat.y * t,
          e.offset.y,
          0,
          0,
          1,
        ),
          (e.matrixAutoUpdate = !1));
      }
      return ((e.needsUpdate = !0), e);
    }
  },
  y9 = class {
    constructor() {
      this.name = b7.KHR_MESH_QUANTIZATION;
    }
  },
  b9 = class extends rf {
    constructor(e, t, n, r) {
      super(e, t, n, r);
    }
    copySampleValue_(e) {
      let t = this.resultBuffer,
        n = this.sampleValues,
        r = this.valueSize,
        i = e * r * 3 + r;
      for (let e = 0; e !== r; e++) t[e] = n[i + e];
      return t;
    }
    interpolate_(e, t, n, r) {
      let i = this.resultBuffer,
        a = this.sampleValues,
        o = this.valueSize,
        s = o * 2,
        c = o * 3,
        l = r - t,
        u = (n - t) / l,
        d = u * u,
        f = d * u,
        p = e * c,
        m = p - c,
        h = -2 * f + 3 * d,
        g = f - d,
        _ = 1 - h,
        v = g - d + u;
      for (let e = 0; e !== o; e++) {
        let t = a[m + e + o],
          n = a[m + e + s] * l,
          r = a[p + e + o],
          c = a[p + e] * l;
        i[e] = _ * t + v * n + h * r + g * c;
      }
      return i;
    }
  },
  x9 = new xn(),
  S9 = class extends b9 {
    interpolate_(e, t, n, r) {
      let i = super.interpolate_(e, t, n, r);
      return (x9.fromArray(i).normalize().toArray(i), i);
    }
  },
  C9 = {
    FLOAT: 5126,
    FLOAT_MAT3: 35675,
    FLOAT_MAT4: 35676,
    FLOAT_VEC2: 35664,
    FLOAT_VEC3: 35665,
    FLOAT_VEC4: 35666,
    LINEAR: 9729,
    REPEAT: 10497,
    SAMPLER_2D: 35678,
    POINTS: 0,
    LINES: 1,
    LINE_LOOP: 2,
    LINE_STRIP: 3,
    TRIANGLES: 4,
    TRIANGLE_STRIP: 5,
    TRIANGLE_FAN: 6,
    UNSIGNED_BYTE: 5121,
    UNSIGNED_SHORT: 5123,
  },
  w9 = {
    5120: Int8Array,
    5121: Uint8Array,
    5122: Int16Array,
    5123: Uint16Array,
    5125: Uint32Array,
    5126: Float32Array,
  },
  T9 = { 9728: i, 9729: s, 9984: a, 9985: c, 9986: o, 9987: l },
  E9 = { 33071: na, 33648: hs, 10497: ta },
  eS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 },
  tS = {
    POSITION: `position`,
    NORMAL: `normal`,
    TANGENT: `tangent`,
    TEXCOORD_0: `uv`,
    TEXCOORD_1: `uv1`,
    TEXCOORD_2: `uv2`,
    TEXCOORD_3: `uv3`,
    COLOR_0: `color`,
    WEIGHTS_0: `skinWeight`,
    JOINTS_0: `skinIndex`,
  },
  nS = { scale: `scale`, translation: `position`, rotation: `quaternion`, weights: `morphTargetInfluences` },
  rS = { CUBICSPLINE: void 0, LINEAR: ft, STEP: dt },
  iS = { OPAQUE: `OPAQUE`, MASK: `MASK`, BLEND: `BLEND` };
function aS(e) {
  return (
    e.DefaultMaterial === void 0 &&
      (e.DefaultMaterial = new L({
        color: 0xffffff,
        emissive: 0,
        metalness: 1,
        roughness: 1,
        transparent: !1,
        depthTest: !0,
        side: 0,
      })),
    e.DefaultMaterial
  );
}
function oS(e, t, n) {
  for (let r in n.extensions)
    e[r] === void 0 &&
      ((t.userData.gltfExtensions = t.userData.gltfExtensions || {}),
      (t.userData.gltfExtensions[r] = n.extensions[r]));
}
function sS(e, t) {
  t.extras !== void 0 &&
    (typeof t.extras == `object`
      ? Object.assign(e.userData, t.extras)
      : console.warn(`THREE.GLTFLoader: Ignoring primitive type .extras, ` + t.extras));
}
function cS(e, t) {
  if ((e.updateMorphTargets(), t.weights !== void 0))
    for (let n = 0, r = t.weights.length; n < r; n++) e.morphTargetInfluences[n] = t.weights[n];
  if (t.extras && Array.isArray(t.extras.targetNames)) {
    let n = t.extras.targetNames;
    if (e.morphTargetInfluences.length === n.length) {
      e.morphTargetDictionary = {};
      for (let t = 0, r = n.length; t < r; t++) e.morphTargetDictionary[n[t]] = t;
    } else console.warn(`THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.`);
  }
}
function lS(e) {
  let t,
    n = e.extensions && e.extensions[b7.KHR_DRACO_MESH_COMPRESSION];
  if (
    ((t = n
      ? `draco:` + n.bufferView + `:` + n.indices + `:` + uS(n.attributes)
      : e.indices + `:` + uS(e.attributes) + `:` + e.mode),
    e.targets !== void 0)
  )
    for (let n = 0, r = e.targets.length; n < r; n++) t += `:` + uS(e.targets[n]);
  return t;
}
function uS(e) {
  let t = ``,
    n = Object.keys(e).sort();
  for (let r = 0, i = n.length; r < i; r++) t += n[r] + `:` + e[n[r]] + `;`;
  return t;
}
function dS(e) {
  switch (e) {
    case Int8Array:
      return 1 / 127;
    case Uint8Array:
      return 1 / 255;
    case Int16Array:
      return 1 / 32767;
    case Uint16Array:
      return 1 / 65535;
    default:
      throw Error(`THREE.GLTFLoader: Unsupported normalized accessor component type.`);
  }
}
var fS = new _r(),
  pS = class {
    constructor(e = {}, t = {}) {
      ((this.json = e),
        (this.extensions = {}),
        (this.plugins = {}),
        (this.options = t),
        (this.cache = new v7()),
        (this.associations = new Map()),
        (this.primitiveCache = {}),
        (this.nodeCache = {}),
        (this.meshCache = { refs: {}, uses: {} }),
        (this.cameraCache = { refs: {}, uses: {} }),
        (this.lightCache = { refs: {}, uses: {} }),
        (this.sourceCache = {}),
        (this.textureCache = {}),
        (this.nodeNamesUsed = new Map()));
      let n = !1,
        r = -1,
        i = !1,
        a = -1;
      if (typeof navigator < `u` && navigator.userAgent !== void 0) {
        let e = navigator.userAgent;
        n = /^((?!chrome|android).)*safari/i.test(e) === !0;
        let t = e.match(/Version\/(\d+)/);
        ((r = n && t ? parseInt(t[1], 10) : -1),
          (i = e.indexOf(`Firefox`) > -1),
          (a = i ? e.match(/Firefox\/([0-9]+)\./)[1] : -1));
      }
      ((this.textureLoader =
        typeof createImageBitmap > `u` || (n && r < 17) || (i && a < 98)
          ? new op(this.options.manager)
          : new rm(this.options.manager)),
        this.textureLoader.setPriority(this.options.priority),
        this.textureLoader.setCache(this.options.cache),
        this.textureLoader.setCrossOrigin(this.options.crossOrigin),
        this.textureLoader.setWithCredentials(this.options.withCredentials),
        this.textureLoader.setRequestHeader(this.options.requestHeader),
        (this.fileLoader = new rp(this.options.manager)),
        this.fileLoader.setPriority(this.options.priority),
        this.fileLoader.setCache(this.options.cache),
        this.fileLoader.setResponseType(`arraybuffer`),
        (this.options.withCredentials || this.options.crossOrigin === `use-credentials`) &&
          this.fileLoader.setWithCredentials(!0));
    }
    setExtensions(e) {
      this.extensions = e;
    }
    setPlugins(e) {
      this.plugins = e;
    }
    parse(e, t) {
      let n = this,
        r = this.json,
        i = this.extensions;
      (this.cache.removeAll(),
        (this.nodeCache = {}),
        this._invokeAll(function (e) {
          return e._markDefs && e._markDefs();
        }),
        Promise.all(
          this._invokeAll(function (e) {
            return e.beforeRoot && e.beforeRoot();
          }),
        )
          .then(function () {
            return Promise.all([
              n.getDependencies(`scene`),
              n.getDependencies(`animation`),
              n.getDependencies(`camera`),
            ]);
          })
          .then(function (t) {
            let a = {
              scene: t[0][r.scene || 0],
              scenes: t[0],
              animations: t[1],
              cameras: t[2],
              asset: r.asset,
              parser: n,
              userData: {},
            };
            return (
              oS(i, a, r),
              sS(a, r),
              Promise.all(
                n._invokeAll(function (e) {
                  return e.afterRoot && e.afterRoot(a);
                }),
              ).then(function () {
                for (let e of a.scenes) e.updateMatrixWorld();
                e(a);
              })
            );
          })
          .catch(t));
    }
    _markDefs() {
      let e = this.json.nodes || [],
        t = this.json.skins || [],
        n = this.json.meshes || [];
      for (let n = 0, r = t.length; n < r; n++) {
        let r = t[n].joints;
        for (let t = 0, n = r.length; t < n; t++) e[r[t]].isBone = !0;
      }
      for (let t = 0, r = e.length; t < r; t++) {
        let r = e[t];
        (r.mesh !== void 0 &&
          (this._addNodeRef(this.meshCache, r.mesh), r.skin !== void 0 && (n[r.mesh].isSkinnedMesh = !0)),
          r.camera !== void 0 && this._addNodeRef(this.cameraCache, r.camera));
      }
    }
    _addNodeRef(e, t) {
      t !== void 0 && (e.refs[t] === void 0 && (e.refs[t] = e.uses[t] = 0), e.refs[t]++);
    }
    _getNodeRef(e, t, n) {
      if (e.refs[t] <= 1) return n;
      let r = n.clone(),
        i = (e, t) => {
          let n = this.associations.get(e);
          n != null && this.associations.set(t, n);
          for (let [n, r] of e.children.entries()) i(r, t.children[n]);
        };
      return (i(n, r), (r.name += `_instance_` + e.uses[t]++), r);
    }
    _invokeOne(e) {
      let t = Object.values(this.plugins);
      t.push(this);
      for (let n = 0; n < t.length; n++) {
        let r = e(t[n]);
        if (r) return r;
      }
      return null;
    }
    _invokeAll(e) {
      let t = Object.values(this.plugins);
      t.unshift(this);
      let n = [];
      for (let r = 0; r < t.length; r++) {
        let i = e(t[r]);
        i && n.push(i);
      }
      return n;
    }
    getDependency(e, t) {
      let n = e + `:` + t,
        r = this.cache.get(n);
      if (!r) {
        switch (e) {
          case `scene`:
            r = this.loadScene(t);
            break;
          case `node`:
            r = this._invokeOne(function (e) {
              return e.loadNode && e.loadNode(t);
            });
            break;
          case `mesh`:
            r = this._invokeOne(function (e) {
              return e.loadMesh && e.loadMesh(t);
            });
            break;
          case `accessor`:
            r = this.loadAccessor(t);
            break;
          case `bufferView`:
            r = this._invokeOne(function (e) {
              return e.loadBufferView && e.loadBufferView(t);
            });
            break;
          case `buffer`:
            r = this.loadBuffer(t);
            break;
          case `material`:
            r = this._invokeOne(function (e) {
              return e.loadMaterial && e.loadMaterial(t);
            });
            break;
          case `texture`:
            r = this._invokeOne(function (e) {
              return e.loadTexture && e.loadTexture(t);
            });
            break;
          case `skin`:
            r = this.loadSkin(t);
            break;
          case `animation`:
            r = this._invokeOne(function (e) {
              return e.loadAnimation && e.loadAnimation(t);
            });
            break;
          case `camera`:
            r = this.loadCamera(t);
            break;
          default:
            if (
              !(r = this._invokeOne(function (n) {
                return n != this && n.getDependency && n.getDependency(e, t);
              }))
            )
              throw Error(`Unknown type: ` + e);
        }
        this.cache.add(n, r);
      }
      return r;
    }
    getDependencies(e) {
      let t = this.cache.get(e);
      if (!t) {
        let n = this,
          r = this.json[e + (e === `mesh` ? `es` : `s`)] || [];
        ((t = Promise.all(
          r.map(function (t, r) {
            return n.getDependency(e, r);
          }),
        )),
          this.cache.add(e, t));
      }
      return t;
    }
    loadBuffer(e) {
      let t = this.json.buffers[e],
        n = this.fileLoader;
      if (t.type && t.type !== `arraybuffer`)
        throw Error(`THREE.GLTFLoader: ` + t.type + ` buffer type is not supported.`);
      if (t.uri === void 0 && e === 0) return Promise.resolve(this.extensions[b7.KHR_BINARY_GLTF].body);
      let r = this.options;
      return new Promise(function (e, i) {
        n.load(tm.resolveURL(t.uri, r.path), e, void 0, function () {
          i(Error(`THREE.GLTFLoader: Failed to load buffer "` + t.uri + `".`));
        });
      });
    }
    loadBufferView(e) {
      let t = this.json.bufferViews[e];
      return this.getDependency(`buffer`, t.buffer).then(function (e) {
        let n = t.byteLength || 0,
          r = t.byteOffset || 0;
        return e.slice(r, r + n);
      });
    }
    loadAccessor(e) {
      let t = this,
        n = this.json,
        r = this.json.accessors[e];
      if (r.bufferView === void 0 && r.sparse === void 0) {
        let e = eS[r.type],
          t = w9[r.componentType],
          n = r.normalized === !0,
          i = new t(r.count * e);
        return Promise.resolve(new lo(i, e, n));
      }
      let i = [];
      return (
        r.bufferView === void 0 ? i.push(null) : i.push(this.getDependency(`bufferView`, r.bufferView)),
        r.sparse !== void 0 &&
          (i.push(this.getDependency(`bufferView`, r.sparse.indices.bufferView)),
          i.push(this.getDependency(`bufferView`, r.sparse.values.bufferView))),
        Promise.all(i).then(function (e) {
          let i = e[0],
            a = eS[r.type],
            o = w9[r.componentType],
            s = o.BYTES_PER_ELEMENT,
            c = s * a,
            l = r.byteOffset || 0,
            u = r.bufferView === void 0 ? void 0 : n.bufferViews[r.bufferView].byteStride,
            d = r.normalized === !0,
            f,
            p;
          if (u && u !== c) {
            let e = Math.floor(l / u),
              n = `InterleavedBuffer:` + r.bufferView + `:` + r.componentType + `:` + e + `:` + r.count,
              c = t.cache.get(n);
            (c || ((f = new o(i, e * u, (r.count * u) / s)), (c = new ts(f, u / s)), t.cache.add(n, c)),
              (p = new is(c, a, (l % u) / s, d)));
          } else ((f = i === null ? new o(r.count * a) : new o(i, l, r.count * a)), (p = new lo(f, a, d)));
          if (r.sparse !== void 0) {
            let t = eS.SCALAR,
              n = w9[r.sparse.indices.componentType],
              s = r.sparse.indices.byteOffset || 0,
              c = r.sparse.values.byteOffset || 0,
              l = new n(e[1], s, r.sparse.count * t),
              u = new o(e[2], c, r.sparse.count * a);
            (i !== null && (p = new lo(p.array.slice(), p.itemSize, p.normalized)), (p.normalized = !1));
            for (let e = 0, t = l.length; e < t; e++) {
              let t = l[e];
              if (
                (p.setX(t, u[e * a]),
                a >= 2 && p.setY(t, u[e * a + 1]),
                a >= 3 && p.setZ(t, u[e * a + 2]),
                a >= 4 && p.setW(t, u[e * a + 3]),
                a >= 5)
              )
                throw Error(`THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.`);
            }
            p.normalized = d;
          }
          return p;
        })
      );
    }
    loadTexture(e) {
      let t = this.json,
        n = this.options,
        r = t.textures[e].source,
        i = t.images[r],
        a = this.textureLoader;
      if (i.uri) {
        let e = n.manager.getHandler(i.uri);
        e !== null && (a = e);
      }
      return this.loadTextureImage(e, r, a);
    }
    loadTextureImage(e, t, n) {
      let r = this,
        i = this.json,
        a = i.textures[e],
        o = i.images[t],
        s = (o.uri || o.bufferView) + `:` + a.sampler;
      if (this.textureCache[s]) return this.textureCache[s];
      let c = this.loadImageSource(t, n)
        .then(function (t) {
          ((t.flipY = !1),
            (t.name = a.name || o.name || ``),
            t.name === `` &&
              typeof o.uri == `string` &&
              o.uri.startsWith(`data:image/`) === !1 &&
              (t.name = o.uri));
          let n = (i.samplers || {})[a.sampler] || {};
          return (
            (t.magFilter = T9[n.magFilter] || 1006),
            (t.minFilter = T9[n.minFilter] || 1008),
            (t.wrapS = E9[n.wrapS] || 1e3),
            (t.wrapT = E9[n.wrapT] || 1e3),
            (t.generateMipmaps = !t.isCompressedTexture && t.minFilter !== 1003 && t.minFilter !== 1006),
            r.associations.set(t, { textures: e }),
            t
          );
        })
        .catch(function () {
          return null;
        });
      return ((this.textureCache[s] = c), c);
    }
    loadImageSource(e, t) {
      let n = this,
        r = this.json,
        i = this.options;
      if (this.sourceCache[e] !== void 0) return this.sourceCache[e].then((e) => e.clone());
      let a = r.images[e],
        o = self.URL || self.webkitURL,
        s = a.uri || ``,
        c = !1,
        l;
      if (t.isKTX2Loader === !0 && a.bufferView !== void 0)
        l = n.getDependency(`bufferView`, a.bufferView).then(function (e) {
          return new Promise(function (n, r) {
            t.parse(e, n, r);
          });
        });
      else {
        if (a.bufferView !== void 0)
          s = n.getDependency(`bufferView`, a.bufferView).then(function (e) {
            c = !0;
            let t = new Blob([e], { type: a.mimeType });
            return (s = o.createObjectURL(t));
          });
        else if (a.uri === void 0)
          throw Error(`THREE.GLTFLoader: Image ` + e + ` is missing URI and bufferView`);
        l = Promise.resolve(s).then(function (e) {
          return new Promise(function (n, r) {
            let a = n;
            (t.isImageBitmapLoader === !0 &&
              (a = function (e) {
                let t = new dr(e);
                ((t.needsUpdate = !0), n(t));
              }),
              t.load(tm.resolveURL(e, i.path), a, void 0, r));
          });
        });
      }
      let u = l
        .then(function (e) {
          var t;
          return (
            c === !0 && o.revokeObjectURL(s),
            sS(e, a),
            (e.userData.mimeType =
              a.mimeType ||
              ((t = a.uri).search(/\.jpe?g($|\?)/i) > 0 || t.search(/^data\:image\/jpeg/) === 0
                ? `image/jpeg`
                : t.search(/\.webp($|\?)/i) > 0 || t.search(/^data\:image\/webp/) === 0
                  ? `image/webp`
                  : t.search(/\.ktx2($|\?)/i) > 0 || t.search(/^data\:image\/ktx2/) === 0
                    ? `image/ktx2`
                    : `image/png`)),
            e
          );
        })
        .catch(function (e) {
          throw (console.error(`THREE.GLTFLoader: Couldn't load texture`, s), e);
        });
      return ((this.sourceCache[e] = u), u);
    }
    assignTexture(e, t, n, r) {
      let i = this;
      return this.getDependency(`texture`, n.index).then(function (a) {
        if (!a) return null;
        if (
          (n.texCoord !== void 0 && n.texCoord > 0 && ((a = a.clone()), (a.channel = n.texCoord)),
          i.extensions[b7.KHR_TEXTURE_TRANSFORM])
        ) {
          let e = n.extensions === void 0 ? void 0 : n.extensions[b7.KHR_TEXTURE_TRANSFORM];
          if (e) {
            let t = i.associations.get(a);
            ((a = i.extensions[b7.KHR_TEXTURE_TRANSFORM].extendTexture(a, e)), i.associations.set(a, t));
          }
        }
        return (r !== void 0 && (a.colorSpace = r), (e[t] = a), a);
      });
    }
    assignFinalMaterial(e) {
      let t = e.geometry,
        n = e.material,
        r = t.attributes.tangent === void 0,
        i = t.attributes.color !== void 0,
        a = t.attributes.normal === void 0;
      if (e.isPoints) {
        let e = `PointsMaterial:` + n.uuid,
          t = this.cache.get(e);
        (t ||
          ((t = new Tl()),
          us.prototype.copy.call(t, n),
          t.color.copy(n.color),
          (t.map = n.map),
          (t.sizeAttenuation = !1),
          this.cache.add(e, t)),
          (n = t));
      } else if (e.isLine) {
        let e = `LineBasicMaterial:` + n.uuid,
          t = this.cache.get(e);
        (t ||
          ((t = new dl()),
          us.prototype.copy.call(t, n),
          t.color.copy(n.color),
          (t.map = n.map),
          this.cache.add(e, t)),
          (n = t));
      }
      if (r || i || a) {
        let e = `ClonedMaterial:` + n.uuid + `:`;
        (r && (e += `derivative-tangents:`), i && (e += `vertex-colors:`), a && (e += `flat-shading:`));
        let t = this.cache.get(e);
        (t ||
          ((t = n.clone()),
          i && (t.vertexColors = !0),
          a && (t.flatShading = !0),
          r &&
            (t.normalScale && (t.normalScale.y *= -1),
            t.clearcoatNormalScale && (t.clearcoatNormalScale.y *= -1)),
          this.cache.add(e, t),
          this.associations.set(t, this.associations.get(n))),
          (n = t));
      }
      e.material = n;
    }
    getMaterialType() {
      return L;
    }
    loadMaterial(e) {
      let t = this,
        n = this.json,
        r = this.extensions,
        i = n.materials[e],
        a,
        o = {},
        s = i.extensions || {},
        c = [];
      if (s[b7.KHR_MATERIALS_UNLIT]) {
        let e = r[b7.KHR_MATERIALS_UNLIT];
        ((a = e.getMaterialType()), c.push(e.extendParams(o, i, t)));
      } else {
        let n = i.pbrMetallicRoughness || {};
        if (((o.color = new F(1, 1, 1)), (o.opacity = 1), Array.isArray(n.baseColorFactor))) {
          let e = n.baseColorFactor;
          (o.color.setRGB(e[0], e[1], e[2], yt), (o.opacity = e[3]));
        }
        (n.baseColorTexture !== void 0 && c.push(t.assignTexture(o, `map`, n.baseColorTexture, vt)),
          (o.metalness = n.metallicFactor === void 0 ? 1 : n.metallicFactor),
          (o.roughness = n.roughnessFactor === void 0 ? 1 : n.roughnessFactor),
          n.metallicRoughnessTexture !== void 0 &&
            (c.push(t.assignTexture(o, `metalnessMap`, n.metallicRoughnessTexture)),
            c.push(t.assignTexture(o, `roughnessMap`, n.metallicRoughnessTexture))),
          (a = this._invokeOne(function (t) {
            return t.getMaterialType && t.getMaterialType(e);
          })),
          c.push(
            Promise.all(
              this._invokeAll(function (t) {
                return t.extendMaterialParams && t.extendMaterialParams(e, o);
              }),
            ),
          ));
      }
      i.doubleSided === !0 && (o.side = 2);
      let l = i.alphaMode || iS.OPAQUE;
      if (
        (l === iS.BLEND
          ? ((o.transparent = !0), (o.depthWrite = !1))
          : ((o.transparent = !1),
            l === iS.MASK && (o.alphaTest = i.alphaCutoff === void 0 ? 0.5 : i.alphaCutoff)),
        i.normalTexture !== void 0 &&
          a !== gs &&
          (c.push(t.assignTexture(o, `normalMap`, i.normalTexture)),
          (o.normalScale = new N(1, 1)),
          i.normalTexture.scale !== void 0))
      ) {
        let e = i.normalTexture.scale;
        o.normalScale.set(e, e);
      }
      if (
        (i.occlusionTexture !== void 0 &&
          a !== gs &&
          (c.push(t.assignTexture(o, `aoMap`, i.occlusionTexture)),
          i.occlusionTexture.strength !== void 0 && (o.aoMapIntensity = i.occlusionTexture.strength)),
        i.emissiveFactor !== void 0 && a !== gs)
      ) {
        let e = i.emissiveFactor;
        o.emissive = new F().setRGB(e[0], e[1], e[2], yt);
      }
      return (
        i.emissiveTexture !== void 0 &&
          a !== gs &&
          c.push(t.assignTexture(o, `emissiveMap`, i.emissiveTexture, vt)),
        Promise.all(c).then(function () {
          let n = new a(o);
          return (
            i.name && (n.name = i.name),
            sS(n, i),
            t.associations.set(n, { materials: e }),
            i.extensions && oS(r, n, i),
            n
          );
        })
      );
    }
    createUniqueName(e) {
      let t = _m.sanitizeNodeName(e || ``);
      if (this.nodeNamesUsed.has(t)) {
        let e = this.nodeNamesUsed.get(t) + 1;
        return (this.nodeNamesUsed.set(t, e), t + `_` + e);
      }
      return (this.nodeNamesUsed.set(t, 0), t);
    }
    loadGeometries(e) {
      let t = this,
        n = this.extensions,
        r = this.primitiveCache;
      function i(e) {
        return n[b7.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(e, t).then(function (n) {
          return mS(n, e, t);
        });
      }
      let a = [];
      for (let n = 0, o = e.length; n < o; n++) {
        let o = e[n],
          s = lS(o),
          c = r[s];
        if (c) a.push(c.promise);
        else {
          let e;
          ((e = o.extensions && o.extensions[b7.KHR_DRACO_MESH_COMPRESSION] ? i(o) : mS(new es(), o, t)),
            o.mode === C9.TRIANGLE_STRIP
              ? (e = e.then((e) => m7(e, 1)))
              : o.mode === C9.TRIANGLE_FAN && (e = e.then((e) => m7(e, 2))),
            (r[s] = { primitive: o, promise: e }),
            a.push(e));
        }
      }
      return Promise.all(a);
    }
    loadMesh(e) {
      let t = this,
        n = this.json,
        r = this.extensions,
        i = n.meshes[e],
        a = i.primitives,
        o = [];
      for (let e = 0, t = a.length; e < t; e++) {
        let t = a[e].material === void 0 ? aS(this.cache) : this.getDependency(`material`, a[e].material);
        o.push(t);
      }
      return (
        o.push(t.loadGeometries(a)),
        Promise.all(o).then(async function (n) {
          let o = n.slice(0, n.length - 1),
            s = n[n.length - 1],
            c = [];
          for (let n = 0, l = s.length; n < l; n++) {
            let l = s[n],
              u = a[n],
              d,
              f = o[n];
            if (
              u.mode === C9.TRIANGLES ||
              u.mode === C9.TRIANGLE_STRIP ||
              u.mode === C9.TRIANGLE_FAN ||
              u.mode === void 0
            ) {
              let e = i.isSkinnedMesh === !0,
                t = l.hasAttribute(`skinIndex`) && l.hasAttribute(`skinWeight`);
              (e &&
                t === !1 &&
                console.warn(
                  `THREE.GLTFLoader: Missing skinIndex or skinWeight attributes. Skinning disabled.`,
                ),
                (d = e && t ? new _c(l, f) : new I(l, f)),
                d.isSkinnedMesh === !0 && d.normalizeSkinWeights());
            } else if (u.mode === C9.LINES) d = new Cl(l, f);
            else if (u.mode === C9.LINE_STRIP) d = new yl(l, f);
            else if (u.mode === C9.LINE_LOOP) d = new wl(l, f);
            else if (u.mode === C9.POINTS) d = new ru(l, f);
            else throw Error(`THREE.GLTFLoader: Primitive mode unsupported: ` + u.mode);
            (Object.keys(d.geometry.morphAttributes).length > 0 && cS(d, i),
              (d.name = t.createUniqueName(i.name || `mesh_` + e)),
              sS(d, i),
              u.extensions && oS(r, d, u),
              t.assignFinalMaterial(d),
              c.push(d));
          }
          for (let n = 0, r = c.length; n < r; n++) t.associations.set(c[n], { meshes: e, primitives: n });
          if (c.length === 1) return (i.extensions && oS(r, c[0], i), c[0]);
          let l = new bi();
          (i.extensions && oS(r, l, i), t.associations.set(l, { meshes: e }));
          for (let e = 0, t = c.length; e < t; e++) l.add(c[e]);
          return l;
        })
      );
    }
    loadCamera(e) {
      let t,
        n = this.json.cameras[e],
        r = n[n.type];
      if (!r) console.warn(`THREE.GLTFLoader: Missing camera parameters.`);
      else
        return (
          n.type === `perspective`
            ? (t = new bp(bn.radToDeg(r.yfov), r.aspectRatio || 1, r.znear || 1, r.zfar || 2e6))
            : n.type === `orthographic` && (t = new Tp(-r.xmag, r.xmag, r.ymag, -r.ymag, r.znear, r.zfar)),
          n.name && (t.name = this.createUniqueName(n.name)),
          sS(t, n),
          Promise.resolve(t)
        );
    }
    loadSkin(e) {
      let t = this.json.skins[e],
        n = [];
      for (let e = 0, r = t.joints.length; e < r; e++) n.push(this._loadNodeShallow(t.joints[e]));
      return (
        t.inverseBindMatrices === void 0
          ? n.push(null)
          : n.push(this.getDependency(`accessor`, t.inverseBindMatrices)),
        Promise.all(n).then(function (e) {
          let n = e.pop(),
            r = [],
            i = [];
          for (let a = 0, o = e.length; a < o; a++) {
            let o = e[a];
            if (o) {
              r.push(o);
              let e = new _r();
              (n !== null && e.fromArray(n.array, a * 16), i.push(e));
            } else console.warn(`THREE.GLTFLoader: Joint "%s" could not be found.`, t.joints[a]);
          }
          return new Sc(r, i);
        })
      );
    }
    loadAnimation(e) {
      let t = this.json,
        n = this,
        r = t.animations[e],
        i = r.name ? r.name : `animation_` + e,
        a = [],
        o = [],
        s = [],
        c = [],
        l = [];
      for (let e = 0, t = r.channels.length; e < t; e++) {
        let t = r.channels[e],
          n = r.samplers[t.sampler],
          i = t.target,
          u = i.node,
          d = r.parameters === void 0 ? n.input : r.parameters[n.input],
          f = r.parameters === void 0 ? n.output : r.parameters[n.output];
        i.node !== void 0 &&
          (a.push(this.getDependency(`node`, u)),
          o.push(this.getDependency(`accessor`, d)),
          s.push(this.getDependency(`accessor`, f)),
          c.push(n),
          l.push(i));
      }
      return Promise.all([
        Promise.all(a),
        Promise.all(o),
        Promise.all(s),
        Promise.all(c),
        Promise.all(l),
      ]).then(function (e) {
        let t = e[0],
          a = e[1],
          o = e[2],
          s = e[3],
          c = e[4],
          l = [];
        for (let e = 0, r = t.length; e < r; e++) {
          let r = t[e],
            i = a[e],
            u = o[e],
            d = s[e],
            f = c[e];
          if (r === void 0) continue;
          r.updateMatrix && r.updateMatrix();
          let p = n._createAnimationTracks(r, i, u, d, f);
          if (p) for (let e = 0; e < p.length; e++) l.push(p[e]);
        }
        let u = new Sf(i, void 0, l);
        return (sS(u, r), u);
      });
    }
    createNodeMesh(e) {
      let t = this.json,
        n = this,
        r = t.nodes[e];
      return r.mesh === void 0
        ? null
        : n.getDependency(`mesh`, r.mesh).then(function (e) {
            let t = n._getNodeRef(n.meshCache, r.mesh, e);
            return (
              r.weights !== void 0 &&
                t.traverse(function (e) {
                  if (e.isMesh)
                    for (let t = 0, n = r.weights.length; t < n; t++)
                      e.morphTargetInfluences[t] = r.weights[t];
                }),
              t
            );
          });
    }
    loadNode(e) {
      let t = this.json,
        n = this,
        r = t.nodes[e],
        i = n._loadNodeShallow(e),
        a = [],
        o = r.children || [];
      for (let e = 0, t = o.length; e < t; e++) a.push(n.getDependency(`node`, o[e]));
      let s = r.skin === void 0 ? Promise.resolve(null) : n.getDependency(`skin`, r.skin);
      return Promise.all([i, Promise.all(a), s]).then(function (e) {
        let t = e[0],
          n = e[1],
          r = e[2];
        r !== null &&
          t.traverse(function (e) {
            e.isSkinnedMesh && e.bind(r, fS);
          });
        for (let e = 0, r = n.length; e < r; e++) t.add(n[e]);
        if (t.userData.pivot !== void 0 && n.length > 0) {
          let e = t.userData.pivot,
            r = n[0];
          ((t.pivot = new P().fromArray(e)),
            (t.position.x -= e[0]),
            (t.position.y -= e[1]),
            (t.position.z -= e[2]),
            r.position.set(0, 0, 0),
            delete t.userData.pivot);
        }
        return t;
      });
    }
    _loadNodeShallow(e) {
      let t = this.json,
        n = this.extensions,
        r = this;
      if (this.nodeCache[e] !== void 0) return this.nodeCache[e];
      let i = t.nodes[e],
        a = i.name ? r.createUniqueName(i.name) : ``,
        o = [],
        s = r._invokeOne(function (t) {
          return t.createNodeMesh && t.createNodeMesh(e);
        });
      return (
        s && o.push(s),
        i.camera !== void 0 &&
          o.push(
            r.getDependency(`camera`, i.camera).then(function (e) {
              return r._getNodeRef(r.cameraCache, i.camera, e);
            }),
          ),
        r
          ._invokeAll(function (t) {
            return t.createNodeAttachment && t.createNodeAttachment(e);
          })
          .forEach(function (e) {
            o.push(e);
          }),
        (this.nodeCache[e] = Promise.all(o).then(function (t) {
          let o;
          if (
            (o = i.isBone === !0 ? new vc() : t.length > 1 ? new bi() : t.length === 1 ? t[0] : new yi()) !==
            t[0]
          )
            for (let e = 0, n = t.length; e < n; e++) o.add(t[e]);
          if (
            (i.name && ((o.userData.name = i.name), (o.name = a)),
            sS(o, i),
            i.extensions && oS(n, o, i),
            i.matrix !== void 0)
          ) {
            let e = new _r();
            (e.fromArray(i.matrix), o.applyMatrix4(e));
          } else
            (i.translation !== void 0 && o.position.fromArray(i.translation),
              i.rotation !== void 0 && o.quaternion.fromArray(i.rotation),
              i.scale !== void 0 && o.scale.fromArray(i.scale));
          if (!r.associations.has(o)) r.associations.set(o, {});
          else if (i.mesh !== void 0 && r.meshCache.refs[i.mesh] > 1) {
            let e = r.associations.get(o);
            r.associations.set(o, { ...e });
          }
          return ((r.associations.get(o).nodes = e), o);
        })),
        this.nodeCache[e]
      );
    }
    loadScene(e) {
      let t = this.extensions,
        n = this.json.scenes[e],
        r = this,
        i = new bi();
      (n.name && (i.name = r.createUniqueName(n.name)), sS(i, n), n.extensions && oS(t, i, n));
      let a = n.nodes || [],
        o = [];
      for (let e = 0, t = a.length; e < t; e++) o.push(r.getDependency(`node`, a[e]));
      return Promise.all(o).then(function (e) {
        for (let t = 0, n = e.length; t < n; t++) {
          let n = e[t];
          n.parent === null ? i.add(n) : i.add(h7(n));
        }
        return (
          (r.associations = ((e) => {
            let t = new Map();
            for (let [e, n] of r.associations) (e instanceof us || e instanceof dr) && t.set(e, n);
            return (
              e.traverse((e) => {
                let n = r.associations.get(e);
                n != null && t.set(e, n);
              }),
              t
            );
          })(i)),
          i
        );
      });
    }
    _createAnimationTracks(e, t, n, r, i) {
      let a = [],
        o = e.name ? e.name : e.uuid,
        s = [],
        c;
      function l(e) {
        e.morphTargetInfluences && s.push(e.name ? e.name : e.uuid);
      }
      switch (
        (nS[i.path] === nS.weights ? (l(e), e.isGroup && e.children.forEach(l)) : s.push(o), nS[i.path])
      ) {
        case nS.weights:
          c = _f;
          break;
        case nS.rotation:
          c = yf;
          break;
        case nS.translation:
        case nS.scale:
          c = xf;
          break;
        default:
          c = n.itemSize === 1 ? _f : xf;
      }
      let u = r.interpolation === void 0 ? ft : rS[r.interpolation],
        d = this._getArrayFromAccessor(n);
      for (let e = 0, n = s.length; e < n; e++) {
        let n = new c(s[e] + `.` + nS[i.path], t.array, d, u);
        (r.interpolation === `CUBICSPLINE` && this._createCubicSplineTrackInterpolant(n), a.push(n));
      }
      return a;
    }
    _getArrayFromAccessor(e) {
      let t = e.array;
      if (e.normalized) {
        let e = dS(t.constructor),
          n = new Float32Array(t.length);
        for (let r = 0, i = t.length; r < i; r++) n[r] = t[r] * e;
        t = n;
      }
      return t;
    }
    _createCubicSplineTrackInterpolant(e) {
      ((e.createInterpolant = function (e) {
        return new (this instanceof yf ? S9 : b9)(this.times, this.values, this.getValueSize() / 3, e);
      }),
        (e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline = !0));
    }
  };
function mS(e, t, n) {
  let r = t.attributes,
    i = [];
  function a(t, r) {
    return n.getDependency(`accessor`, t).then(function (t) {
      e.setAttribute(r, t);
    });
  }
  for (let t in r) {
    let n = tS[t] || t.toLowerCase();
    n in e.attributes || i.push(a(r[t], n));
  }
  if (t.indices !== void 0 && !e.index) {
    let r = n.getDependency(`accessor`, t.indices).then(function (t) {
      e.setIndex(t);
    });
    i.push(r);
  }
  return (
    tr.workingColorSpace !== `srgb-linear` &&
      `COLOR_0` in r &&
      console.warn(
        `THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${tr.workingColorSpace}" not supported.`,
      ),
    sS(e, t),
    (function (e, t, n) {
      let r = t.attributes,
        i = new _a();
      if (r.POSITION !== void 0) {
        let e = n.json.accessors[r.POSITION],
          t = e.min,
          a = e.max;
        if (t !== void 0 && a !== void 0) {
          if ((i.set(new P(t[0], t[1], t[2]), new P(a[0], a[1], a[2])), e.normalized)) {
            let t = dS(w9[e.componentType]);
            (i.min.multiplyScalar(t), i.max.multiplyScalar(t));
          }
        } else {
          console.warn(`THREE.GLTFLoader: Missing min/max properties for accessor POSITION.`);
          return;
        }
      } else return;
      let a = t.targets;
      if (a !== void 0) {
        let e = new P(),
          t = new P();
        for (let r = 0, i = a.length; r < i; r++) {
          let i = a[r];
          if (i.POSITION !== void 0) {
            let r = n.json.accessors[i.POSITION],
              a = r.min,
              o = r.max;
            if (a !== void 0 && o !== void 0) {
              if (
                (t.setX(Math.max(Math.abs(a[0]), Math.abs(o[0]))),
                t.setY(Math.max(Math.abs(a[1]), Math.abs(o[1]))),
                t.setZ(Math.max(Math.abs(a[2]), Math.abs(o[2]))),
                r.normalized)
              ) {
                let e = dS(w9[r.componentType]);
                t.multiplyScalar(e);
              }
              e.max(t);
            } else console.warn(`THREE.GLTFLoader: Missing min/max properties for accessor POSITION.`);
          }
        }
        i.expandByVector(e);
      }
      e.boundingBox = i;
      let o = new _o();
      (i.getCenter(o.center), (o.radius = i.min.distanceTo(i.max) / 2), (e.boundingSphere = o));
    })(e, t, n),
    Promise.all(i).then(function () {
      return t.targets === void 0
        ? e
        : (function (e, t, n) {
            let r = !1,
              i = !1,
              a = !1;
            for (let e = 0, n = t.length; e < n; e++) {
              let n = t[e];
              if (
                (n.POSITION !== void 0 && (r = !0),
                n.NORMAL !== void 0 && (i = !0),
                n.COLOR_0 !== void 0 && (a = !0),
                r && i && a)
              )
                break;
            }
            if (!r && !i && !a) return Promise.resolve(e);
            let o = [],
              s = [],
              c = [];
            for (let l = 0, u = t.length; l < u; l++) {
              let u = t[l];
              if (r) {
                let t =
                  u.POSITION === void 0 ? e.attributes.position : n.getDependency(`accessor`, u.POSITION);
                o.push(t);
              }
              if (i) {
                let t = u.NORMAL === void 0 ? e.attributes.normal : n.getDependency(`accessor`, u.NORMAL);
                s.push(t);
              }
              if (a) {
                let t = u.COLOR_0 === void 0 ? e.attributes.color : n.getDependency(`accessor`, u.COLOR_0);
                c.push(t);
              }
            }
            return Promise.all([Promise.all(o), Promise.all(s), Promise.all(c)]).then(function (t) {
              let n = t[0],
                o = t[1],
                s = t[2];
              return (
                r && (e.morphAttributes.position = n),
                i && (e.morphAttributes.normal = o),
                a && (e.morphAttributes.color = s),
                (e.morphTargetsRelative = !0),
                e
              );
            });
          })(e, t.targets, n);
    })
  );
}
var loadedModels = {};
// The supplied 313 body batches parts by material. Use its original triangles
// for the rotating steering assembly. Ranges are half-open triangle indices.
function padlinaCockpit(parent, body) {
  const ranges = {
    rubber: [3072, 3584, 9536], steel: [20430, 20598, 22602],
    chrome: [540, 660, 1572], dark: [2856, 3024, 3718],
  };
  const column = new bi(), wheel = new bi(), originalSpace = new bi();
  column.position.set(0.273, 0.055, 0.396);
  column.rotation.x = 0.386;
  originalSpace.rotation.x = -column.rotation.x;
  originalSpace.position.copy(column.position).negate().applyQuaternion(originalSpace.quaternion);
  parent.add(column);
  column.add(wheel);
  wheel.add(originalSpace);
  const parts = [];
  body.traverse(mesh => {
    if (!mesh.isMesh) return;
    const span = ranges[mesh.material.name];
    if (span && mesh.geometry.index?.count === span[2] * 3) parts.push([mesh,span]);
  });
  if (parts.length === 4) {
    for (const [mesh, [begin, end]] of parts) {
      const geo = mesh.geometry, idx = geo.index.array;
      const fixed = new geo.constructor(), moving = new geo.constructor();
      for (const [key, attribute] of Object.entries(geo.attributes)) {
        fixed.setAttribute(key, attribute);
        moving.setAttribute(key, attribute);
      }
      const keep = new idx.constructor(idx.length - 3 * (end - begin));
      keep.set(idx.subarray(0, 3 * begin));
      keep.set(idx.subarray(3 * end), 3 * begin);
      fixed.setIndex(new geo.index.constructor(keep, 1));
      moving.setIndex(new geo.index.constructor(idx.slice(3 * begin, 3 * end), 1));
      mesh.geometry = fixed;
      const part = new I(moving, mesh.material);
      part.castShadow = true;
      originalSpace.add(part);
    }
  }
  const glove = new L({color:0x30343a,roughness:0.83});
  for (const side of [-1,1]) {
    const hand = new I(new dd(0.036,10,8),glove);
    hand.position.set(0.145 * side,0,0.004);
    hand.scale.y = 1.28;
    column.add(hand);
  }
  // The model supplies both housings. Only add the live rear-view surfaces.
  const mirrors = [1,-1].map(side => {
    const carrier = new bi(), normal = X(0.40176*side, 0.15497, -0.90254).normalize();
    carrier.position.set(0.732*side,0.122,0.447);
    carrier.up.set(-0.219*side,0.973,0.069).normalize();
    carrier.lookAt(carrier.position.clone().add(normal));
    const glass = new I(new ld(0.106,0.058),new gs({color:9279391}));
    glass.position.z = 0.0043;
    carrier.add(glass);
    parent.add(carrier);
    return glass;
  });
  return { wheel, mirrors };
}

function cloneVehicle(e, t = {}) {
  let n = loadedModels[e];
  if (!n) return null;
  let r = n.clone(!0),
    i = {};
  return (
    r.traverse((e) => {
      if (!e.isMesh) return;
      let n = e.material.name;
      if (!i[n]) {
        let r = e.material.clone();
        (t[n] != null && r.color.set(t[n]), (i[n] = r));
      }
      ((e.material = i[n]), (e.castShadow = !0));
    }),
    { root: r, mats: i }
  );
}
var _S = vehicleSpecs.barracuda,
  vS = (e) => _S.wheelZ + 0.539 - e / 1e3,
  yS = (e) => _S.baseY + e / 1e3,
  bS = (e, t, n) => X(n, yS(t), vS(e)),
  xS = vehicleSpecs.st4,
  SS = xS.baseY,
  CS = -0.89 + 1.473,
  wS = vehicleSpecs.sruba,
  TS = wS.baseY,
  ES = vehicleSpecs.pawol,
  eC = ES.baseY,
  tC = vehicleSpecs.luki,
  nC = tC.baseY,
  rC = vehicleSpecs.wiktorowoz,
  iC = rC.baseY,
  aC = vehicleSpecs.bujak,
  oC = aC.baseY,
  sC = vehicleSpecs.cvtmt,
  cC = sC.baseY,
  lC = vehicleSpecs.bakowoz,
  uC = lC.baseY,
  dC = vehicleSpecs.tomalowoz,
  pC = `
float dh(vec3 p){ p = fract(p*0.3183099+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float dn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(dh(i+vec3(0,0,0)),dh(i+vec3(1,0,0)),f.x), mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x), mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x), f.y), f.z); }
`,
  withDirtShader =
    (e) =>
    (...t) => {
      let n = e(...t);
      return (
        (n.dirt = (function (e) {
          let t = {
              uDirt: { value: 0 },
              uBase: { value: 0 },
              uDamage: { value: 0 },
              uMud: { value: new F(3811348) },
            },
            n = new Set();
          return (
            e.traverse((e) => {
              if (e.isMesh || e.isInstancedMesh)
                for (let r of Array.isArray(e.material) ? e.material : [e.material])
                  r &&
                    !n.has(r) &&
                    r.isMeshStandardMaterial &&
                    !r.userData.noDirt &&
                    (n.add(r),
                    (r.onBeforeCompile = (e) => {
                      (Object.assign(e.uniforms, t),
                        (e.vertexShader = e.vertexShader
                          .replace(
                            `#include <common>`,
                            `#include <common>
varying vec3 vWPos;`,
                          )
                          .replace(
                            `#include <project_vertex>`,
                            `#include <project_vertex>
            vec4 dirtWP = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              dirtWP = instanceMatrix * dirtWP;
            #endif
            vWPos = (modelMatrix * dirtWP).xyz;`,
                          )),
                        (e.fragmentShader = e.fragmentShader
                          .replace(
                            `#include <common>`,
                            `#include <common>
            varying vec3 vWPos; uniform float uDirt; uniform float uBase; uniform float uDamage; uniform vec3 uMud;
            ${pC}`,
                          )
                          .replace(
                            `#include <color_fragment>`,
                            `#include <color_fragment>
            float dirtAmt = 0.0;
            {
              float hh = clamp(1.0 - (vWPos.y - uBase) / 1.5, 0.0, 1.0);
              float nn = dn(vWPos*6.0)*0.55 + dn(vWPos*19.0)*0.3 + dn(vWPos*53.0)*0.15;
              float d = uDirt*(0.15 + 1.25*hh) + (nn-0.5)*0.9*uDirt;
              dirtAmt = smoothstep(0.28, 0.62, d) * min(1.0, uDirt*3.0);
              diffuseColor.rgb = mix(diffuseColor.rgb, uMud * (0.7 + 0.6*nn), dirtAmt*0.93);
              // uszkodzenia: rysy (odsłonięty metal) i okopcenia, rosną z uDamage
              float sc = dn(vWPos*26.0) * 0.7 + dn(vWPos*61.0) * 0.3, so = dn(vWPos*3.0 + 17.0);
              float scratch = smoothstep(0.86 - uDamage*0.3, 0.9 - uDamage*0.3, sc) * step(0.05, uDamage);
              float soot = smoothstep(0.55, 0.85, so + uDamage*0.45) * uDamage;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.63, 0.64), scratch*0.8);
              diffuseColor.rgb *= 1.0 - soot*0.6;
            }`,
                          )
                          .replace(
                            `#include <roughnessmap_fragment>`,
                            `#include <roughnessmap_fragment>
 roughnessFactor = mix(roughnessFactor, 0.97, dirtAmt);`,
                          )
                          .replace(
                            `#include <metalnessmap_fragment>`,
                            `#include <metalnessmap_fragment>
 metalnessFactor *= (1.0 - dirtAmt);`,
                          )));
                    }),
                    (r.customProgramCacheKey = () => `dirt2`),
                    (r.needsUpdate = !0));
            }),
            t
          );
        })(n.group)),
        n
      );
    },
  vehicleCatalog = {
    barracuda: {
      key: `barracuda`,
      name: `Barachłuda`,
      spec: vehicleSpecs.barracuda,
      build: withDirtShader(function (e = 0xa4d11c, t = 27, n) {
        let r = new bi(),
          i = cloneVehicle(`barracuda`, {}),
          a,
          o;
        i
          ? (r.add(i.root), (a = i.mats.lamp), (o = i.mats.tail))
          : ({ lampGlass: a, tl: o } = (function (e, t) {
              let n = new L({ color: t, roughness: 0.4, metalness: 0.15 }),
                r = new L({ color: 1381911, roughness: 0.7, metalness: 0.1, side: 2 }),
                i = new L({ color: 0xdcdcd2, roughness: 0.55 }),
                a = new L({ color: 2303271, roughness: 0.6, metalness: 0.5 }),
                o = new L({ color: 0xfff6d8, emissive: 6709056, roughness: 0.1, metalness: 0.5 }),
                s = 0.019,
                c = 0.015,
                l = [0, 175, 0.13],
                u = [
                  [539, 0, 0.3],
                  [1193, 0, 0.4],
                  [1858, 0, 0.4],
                  [2405, 0, 0.4],
                ],
                d = [
                  [539, 294, 0.28],
                  [1193, 421, 0.43],
                  [1858, 565, 0.453],
                  [2405, 672, 0.45],
                  [2790, 758, 0.42],
                ],
                f = [962, 703, 0.33],
                p = [1285, 1043, 0.3],
                m = [1858, 1160, 0.205],
                h = [2667, 927, 0.25],
                g = [2405, 1002, 0.27],
                _ = [2790, 301, 0.42],
                v = (t, r, i = s) => {
                  for (let a of [1, -1]) e.add(E5(bS(t[0], t[1], t[2] * a), bS(r[0], r[1], r[2] * a), i, n));
                },
                y = (t, r = c) => e.add(E5(bS(t[0], t[1], t[2]), bS(t[0], t[1], -t[2]), r, n));
              v(l, u[0]);
              for (let e = 0; e < 3; e++) v(u[e], u[e + 1]);
              v(l, d[0]);
              for (let e = 0; e < 4; e++) v(d[e], d[e + 1]);
              (v(l, f),
                v(d[0], f),
                v(f, p),
                v(p, m),
                v(m, h),
                v(h, d[4]),
                v(u[0], d[0], c),
                v(u[1], d[1], c),
                v(u[3], d[3], c),
                v(d[3], g, c),
                v(d[4], _, c),
                v(d[0], u[1], c),
                v(u[1], d[2], c),
                v(d[3], _, c),
                v(f, d[1], c),
                v(g, h, c),
                [l, ...u, d[0], d[1], d[3], d[4], f, p, _, g].forEach((e) => y(e)));
              let b = vS(1858),
                x = (e, t) => X(e, yS(t), b);
              for (let t of [1, -1])
                (e.add(E5(x(0.4 * t, 0), x(0.453 * t, 540), s, n)),
                  e.add(E5(x(0.453 * t, 540), x(0.205 * t, 1160), s, n)));
              (e.add(E5(x(-0.205, 1160), x(0.205, 1160), s, n)),
                e.add(E5(x(-0.453, 540), x(0.453, 540), c, n)));
              let S = (t, n, i, a) => {
                let o = new es();
                (o.setAttribute(
                  `position`,
                  new po([...t.toArray(), ...n.toArray(), ...i.toArray(), ...a.toArray()], 3),
                ),
                  o.setIndex([0, 1, 2, 0, 2, 3]),
                  o.computeVertexNormals());
                let s = new I(o, r);
                ((s.castShadow = !0), e.add(s));
              };
              for (let e of [1, -1])
                (S(
                  bS(539, 0, 0.3 * e),
                  bS(2405, 0, 0.4 * e),
                  bS(2405, 672, 0.45 * e),
                  bS(539, 294, 0.28 * e),
                ),
                  S(
                    bS(0, 175, 0.13 * e),
                    bS(539, 294, 0.28 * e),
                    bS(962, 703, 0.33 * e),
                    bS(539, 400, 0.2 * e),
                  ));
              (S(bS(0, 175, 0.13), bS(0, 175, -0.13), bS(962, 703, -0.33), bS(962, 703, 0.33)),
                S(bS(539, 0, 0.3), bS(539, 0, -0.3), bS(2405, 0, -0.4), bS(2405, 0, 0.4)),
                S(bS(1285, 1043, 0.3), bS(1285, 1043, -0.3), bS(2405, 1002, -0.27), bS(2405, 1002, 0.27)));
              let C = e7(0.46, 0.1, 0.5, r);
              (C.position.set(0, yS(110), vS(1450)), e.add(C));
              let w = e7(0.46, 0.62, 0.1, r);
              (w.position.set(0, yS(430), vS(1700)),
                (w.rotation.x = -0.15),
                e.add(w),
                e.add(E5(bS(1180, 380, 0), bS(900, 660, 0), 0.02, a)));
              let T = e7(0.72, 0.5, 0.55, a);
              (T.position.set(0, yS(330), vS(2230)), e.add(T));
              for (let t of [1, -1])
                (e.add(E5(X(t * 0.27, yS(450), vS(2050)), X(t * 0.31, yS(560), vS(3180)), 0.062, a, 12)),
                  e.add(E5(bS(2790, 758, 0.42 * t), bS(3030, 1090, 0.45 * t), c, n)),
                  l7(e, { pos: X(t * 0.17, yS(1250), vS(1300)), r: 0.1, lensMat: o, depth: 0.11 }),
                  l7(e, { pos: X(t * 0.29, yS(430), vS(250)), r: 0.085, lensMat: o, rotX: 0.2 }));
              let E = e7(1.7, 0.035, 0.5, i);
              (E.position.set(0, yS(1100), vS(3060)), (E.rotation.x = 0.12), e.add(E));
              let D = new L({ color: 0xc22010, emissive: 5572608, roughness: 0.4 });
              for (let t of [1, -1]) {
                let n = e7(0.12, 0.1, 0.02, D);
                (n.position.set(t * 0.4, yS(755), vS(2850)), e.add(n));
              }
              let ee = [];
              for (let e of [1, -1])
                ee.push(...d7(bS(600, 10, 0.305 * e), bS(2380, 10, 0.4 * e), 16, X(0.012 * e, 0, 0)));
              return (u7(e, ee), { lampGlass: o, tl: D });
            })(r, e));
        // Kierownica w miejscu dawnej nieruchomej kierownicy z modelu (środek wieńca, nachylenie 19°).
        let s = s7(r, { pos: X(0, 0.071, 0.429), tilt: 0.334, radius: 0.151 });
        p7(r, { pos: bS(800, 640, 0), w: 0.36, tilt: 0.7 });
        let c = a7(r, {
            pos: bS(1560, 470, 0),
            head: bS(1600, 880, 0),
            wheelPos: X(0, 0.071, 0.429),
            helmet: [0xf2f2f2, 0xffb21a, 2060256, 0xe23a3a][t % 4],
            suit: 2435894,
          }),
          l = X(_S.eye.x, _S.eye.y, _S.eye.z),
          u = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.55, yS(870), vS(1010)),
              base: bS(1010, 740, 0.35 * e),
              eye: l,
              shape: `round`,
              w: 0.13,
            }),
          ),
          d = buildWheels(r, _S, { rimColor: 0xe0e0dc, tire: n }),
          f = new L({ color: 1316118, roughness: 0.7, side: 2 });
        for (let e of d)
          if (e.z < 0) {
            let t = new I(new fu(0.43, 0.43, 0.32, 18, 1, !0, Math.PI / 2 + 0.2 - 1, 2), f);
            ((t.rotation.z = Math.PI / 2), (t.castShadow = !0), e.pivot.add(t));
          }
        return {
          group: r,
          wheels: d,
          updateWheel: buildSuspension(r, _S, d, {
            diff: { y: yS(150) },
            rack: { y: yS(160), dz: 0.12 },
            armMat: [
              new L({ color: 5916214, roughness: 0.75, metalness: 0.5 }),
              new L({ color: 0xd6d6cf, roughness: 0.45, metalness: 0.4 }),
            ],
            shockMat: new L({ color: 0xb9bec2, roughness: 0.3, metalness: 0.9 }),
            springMat: [
              new L({ color: 0xc4c9cc, roughness: 0.3, metalness: 0.9 }),
              new L({ color: 2060256, roughness: 0.35, metalness: 0.4 }),
            ],
          }),
          spec: _S,
          lampMat: a,
          tailMat: o,
          driver: c,
          steerWheel: s,
          mirrors: u,
        };
      }),
      color: 0xa4d11c,
      number: 27,
    },
    st4: {
      key: `st4`,
      name: `Padlina`,
      spec: vehicleSpecs.st4,
      build: withDirtShader(function (e = 2764338, t = 313, n) {
        let r = new bi(),
          i = new F(e).multiplyScalar(0.8),
          a = cloneVehicle(`st4`, {}),
          o,
          s;
        a
          ? (r.add(a.root), (o = a.mats.lamp), (s = a.mats.tail))
          : ({ amber: o, tl: s } = (function (e, t, n) {
              let r = new L({ color: t, roughness: 0.55, metalness: 0.35 }),
                i = new L({ color: n, roughness: 0.75, metalness: 0.2, side: 2 }),
                a = new L({ color: 1711134, roughness: 0.6, metalness: 0.5 }),
                o = new L({ color: 0xffd27a, emissive: 8409882, roughness: 0.15, metalness: 0.4 }),
                s = new L({ color: 0xc22010, emissive: 5572608, roughness: 0.4 }),
                c = 0.015,
                l = (t, n, i = 0.02) => {
                  for (let a of [1, -1]) e.add(E5(X(t[0] * a, t[1], t[2]), X(n[0] * a, n[1], n[2]), i, r));
                },
                u = (t, n = c) => e.add(E5(X(t[0], t[1], t[2]), X(-t[0], t[1], t[2]), n, r)),
                d = [0.38, SS, 1.42],
                f = [0.5, SS, 0.75],
                p = [0.55, SS, 0],
                m = [0.55, SS, -0.9],
                h = [0.5, SS, -1.62],
                g = [0.52, 0.02, 0.55],
                _ = [0.55, 0.05, -0.55],
                v = [0.5, CS, 0.02],
                y = [0.52, CS, -0.55];
              (l(d, f),
                l(f, p),
                l(p, m),
                l(m, h),
                l([0.4, -0.05, 1.38], g),
                l(g, _),
                l(_, [0.55, 0, -1.05]),
                l(f, g, c),
                l(p, [0.55, 0.05, 0], c),
                l([0.55, 0.08, 0.5], v),
                l(v, y),
                l(y, _),
                l(y, [0.55, 0.3, -1], c),
                [d, f, p, m, h, g, _, v, y].forEach((e) => u(e)),
                i7(
                  e,
                  i,
                  X(0.58, CS, 0.03),
                  X(-0.58, CS, 0.03),
                  X(-0.55, 0.5630000000000001, -0.6),
                  X(0.55, 0.5630000000000001, -0.6),
                ));
              for (let t of [1, -1])
                i7(
                  e,
                  i,
                  X(t * 0.5, SS, 0.75),
                  X(t * 0.55, SS, -0.75),
                  X(t * 0.55, 0.05, -0.55),
                  X(t * 0.52, 0.02, 0.55),
                );
              (i7(e, i, X(0.4, 0, 1.38), X(-0.4, 0, 1.38), X(-0.52, 0.12, 0.55), X(0.52, 0.12, 0.55)),
                i7(e, i, X(0.5, SS, 0.75), X(-0.5, SS, 0.75), X(-0.55, SS, -0.9), X(0.55, SS, -0.9)));
              let b = e7(1, 0.2, 0.02, i);
              (b.position.set(0, 0.4830000000000001, 0.06), (b.rotation.x = Math.atan2(0.08, 0.2)), e.add(b));
              let x = new I(new fu(0.33, 0.33, 0.24, 24), new L({ color: 1512724, roughness: 0.95 }));
              (x.position.set(0, 0.7530000000000001, -0.3), e.add(x));
              let S = new L({ color: 1382170, roughness: 0.85 });
              for (let t of [0.15, -0.3]) {
                let n = e7(0.46, 0.62, 0.1, S);
                (n.position.set(t, -0.08, -0.4), (n.rotation.x = -0.15), e.add(n));
              }
              f7(e, X(-0.06, -0.38, 0.05), X(-0.04, -0.02, -0.03));
              let C = e7(0.7, 0.5, 0.7, a);
              (C.position.set(0, -0.2, -1.1), e.add(C));
              for (let t of [1, -1]) {
                let n = e7(0.14, 0.17, 0.05, s);
                (n.position.set(t * 0.46, -0.05, -1.66),
                  e.add(n),
                  l7(e, { pos: X(t * 0.36, 0.1, 1.38), r: 0.1, lensMat: o, depth: 0.12 }));
              }
              let w = [];
              for (let e of [1, -1])
                w.push(...d7(X(e * 0.52, 0.02, 0.5), X(e * 0.55, 0.05, -0.5), 14, X(0.01 * e, 0, 0)));
              return (u7(e, w), { amber: o, tl: s });
            })(r, e, i));
        const cabin = a && padlinaCockpit(r, a.root);
        let c = cabin ? cabin.wheel : s7(r, { pos: X(0.15, 0.04, 0.34), tilt: Math.PI / 2 - 0.5, radius: 0.15, mark: 0xd22a1a });
        if (!cabin) p7(r, { pos: X(0.05, 0.04, 0.52), w: 0.46, tilt: 0.6 });
        let l = a7(r, {
          pos: cabin ? X(0.273, -0.066, -0.037) : X(0.15, -0.08, -0.26),
          head: cabin ? X(0.273, 0.27, -0.092) : X(0.15, 0.27, -0.28),
          wheelPos: cabin ? X(0.273, 0.055, 0.396) : X(0.15, 0.05, 0.33),
          helmet: [0xf2f2f2, 0xffb21a, 2060256, 0xe23a3a][t % 4],
          suit: 2765120,
        });
        a7(r, {
          pos: cabin ? X(-0.273, -0.076, -0.037) : X(-0.3, -0.1, -0.26),
          head: cabin ? X(-0.273, 0.26, -0.092) : X(-0.3, 0.24, -0.28),
          wheelPos: cabin ? X(-0.273, -0.065, 0.266) : X(-0.3, -0.02, 0.1),
          helmet: 0xd9531e,
          suit: 3813162,
          belt: 1925072,
        });
        let u = X(xS.eye.x, xS.eye.y, xS.eye.z),
          d = cabin ? cabin.mirrors : [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.68, 0.26, 0.42),
              base: X(e * 0.55, 0.12, 0.47),
              eye: u,
              shape: `rect`,
              w: 0.16,
              h: 0.1,
            }),
          ),
          f = new L({ color: 7031350, roughness: 0.85, metalness: 0.4 }),
          p = buildWheels(r, xS, { rimColor: 0xb4412e, tire: n });
        return {
          group: r,
          wheels: p,
          updateWheel: buildSuspension(r, xS, p, {
            diff: { y: SS + 0.2 },
            rack: { y: SS + 0.12, dz: 0.12 },
            armMat: f,
            shockMat: new L({ color: 0xaab0b4, roughness: 0.3, metalness: 0.9 }),
            springMat: [
              new L({ color: 1925072, roughness: 0.35, metalness: 0.4 }),
              new L({ color: 2829099, roughness: 0.6, metalness: 0.6 }),
            ],
          }),
          spec: xS,
          lampMat: o,
          tailMat: s,
          driver: l,
          steerWheel: c,
          mirrors: d,
        };
      }),
      color: 2764338,
      number: 313,
      diesel: [-0.31, -0.31, -1.8],
    },
    sruba: {
      key: `sruba`,
      name: `Śruba`,
      spec: vehicleSpecs.sruba,
      build: withDirtShader(function (e = 0xa040c0, t = 33, n) {
        let r = new bi(),
          i = cloneVehicle(`sruba`, {}),
          a,
          o;
        i
          ? (r.add(i.root), (a = i.mats.lamp), (o = i.mats.tail))
          : ({ lamp: a, tl: o } = (function (e, t) {
              let n = new L({ color: t, roughness: 0.4, metalness: 0.2 }),
                r = new L({ color: 0xf4f8ff, emissive: 9082538, roughness: 0.1 }),
                i = new L({ color: 0xc22010, emissive: 5572608, roughness: 0.4 });
              for (let t of [1, -1]) {
                let r = [
                  X(0.3 * t, TS, 0.95),
                  X(0.33 * t, TS, -0.7),
                  X(0.29 * t, TS, -1.45),
                  X(0.33 * t, 0.3, -1.3),
                  X(0.28 * t, 0.76, -0.45),
                  X(0.28 * t, 0.74, 0.12),
                  X(0.34 * t, 0.04, 0.85),
                  X(0.47 * t, 0.03, 1.6),
                ];
                for (let t = 0; t < r.length - 1; t++) e.add(E5(r[t], r[t + 1], 0.02, n));
                e.add(E5(X(0.47 * t, 0.03, 1.6), X(0, -0.36, 1.5), 0.02, n));
              }
              return { lamp: r, tl: i };
            })(r, e));
        let s = s7(r, { pos: X(0, 0.1, 0.32), tilt: Math.PI / 2 - 0.55, radius: 0.15 });
        p7(r, { pos: X(0, 0.12, 0.52), w: 0.32, tilt: 0.7 });
        let c = a7(r, {
            pos: X(0, -0.04, -0.27),
            head: X(0, 0.36, -0.32),
            wheelPos: X(0, 0.1, 0.31),
            helmet: [1776413, 0xffb21a, 2060256, 0xe23a3a][t % 4],
            suit: 1842980,
            belt: 4113470,
          }),
          l = X(wS.eye.x, wS.eye.y, wS.eye.z),
          u = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.5, 0.42, 0.55),
              base: X(e * 0.32, 0.29, 0.59),
              eye: l,
              shape: `round`,
              w: 0.12,
            }),
          ),
          d = buildWheels(r, wS, { rimColor: 1842206, tire: n }),
          f = new L({ color: 1316118, roughness: 0.7, side: 2 });
        for (let e of d) {
          let t = e.z > 0,
            n = t ? 1.8 : 2.1,
            r = new I(
              new fu(0.43, 0.43, t ? 0.3 : 0.34, 18, 1, !0, Math.PI / 2 + (t ? 0.4 : 0.25) - n / 2, n),
              f,
            );
          ((r.rotation.z = Math.PI / 2), (r.castShadow = !0), e.pivot.add(r));
        }
        let p = new L({ color: 4113470, roughness: 0.5, metalness: 0.3 });
        return {
          group: r,
          wheels: d,
          updateWheel: buildSuspension(r, wS, d, {
            diff: { y: TS + 0.15 },
            rack: { y: TS + 0.16, dz: 0.12 },
            armMat: p,
            shockMat: new L({ color: 0xb9bec2, roughness: 0.3, metalness: 0.9 }),
            springMat: [p, new L({ color: 2056160, roughness: 0.35, metalness: 0.4 })],
          }),
          spec: wS,
          lampMat: a,
          tailMat: o,
          driver: c,
          steerWheel: s,
          mirrors: u,
        };
      }),
      color: 0xa040c0,
      number: 33,
    },
    pawol: {
      key: `pawol`,
      name: `Pawol`,
      spec: vehicleSpecs.pawol,
      build: withDirtShader(function (e = 4869714, t = 405, n) {
        let r = new bi(),
          i = cloneVehicle(`pawol`, {});
        i && r.add(i.root);
        let a = i ? i.mats : {},
          o = s7(r, { pos: X(0.27, 0.1, 0.32), tilt: Math.PI / 2 - 0.55, radius: 0.16, rimColor: 1118481 });
        p7(r, { pos: X(0.15, 0.1, 0.52), w: 0.42, tilt: 0.65 });
        let s = a7(r, {
          pos: X(0.27, -0.04, -0.27),
          head: X(0.27, 0.34, -0.32),
          wheelPos: X(0.27, 0.1, 0.31),
          helmet: 3820138,
          suit: 0xd8631e,
          belt: 2056144,
        });
        a7(r, {
          pos: X(-0.27, -0.06, -0.27),
          head: X(-0.27, 0.31, -0.32),
          wheelPos: X(-0.27, 0, 0.1),
          helmet: 2772890,
          suit: 2765120,
          belt: 2056144,
        });
        let c = X(ES.eye.x, ES.eye.y, ES.eye.z),
          l = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.66, 0.24, 0.5),
              base: X(e * 0.52, 0.14, 0.58),
              eye: c,
              shape: `rect`,
              w: 0.17,
              h: 0.11,
              housing: 1912171,
            }),
          ),
          u = buildWheels(r, ES, { rimColor: 1842206, tire: n }),
          d = new L({ color: 9225790, roughness: 0.5, metalness: 0.3 });
        return {
          group: r,
          wheels: u,
          updateWheel: buildSuspension(r, ES, u, {
            diff: { y: eC + 0.18 },
            frontDiff: { y: eC + 0.18 },
            rack: { y: eC + 0.14, dz: 0.12 },
            armMat: d,
            shockMat: new L({ color: 1974049, roughness: 0.4, metalness: 0.6 }),
            springMat: [
              new L({ color: 0xc0151a, roughness: 0.4, metalness: 0.3 }),
              new L({ color: 8002074, roughness: 0.5, metalness: 0.4 }),
            ],
          }),
          spec: ES,
          lampMat: a.lamp || a.led,
          tailMat: a.tail,
          driver: s,
          steerWheel: o,
          mirrors: l,
        };
      }),
      color: 4869714,
      number: 405,
    },
    luki: {
      key: `luki`,
      name: `Luki`,
      spec: vehicleSpecs.luki,
      build: withDirtShader(function (e = 2052032, t = 30, n) {
        let r = new bi(),
          i = cloneVehicle(`luki`, {});
        i && r.add(i.root);
        let a = i ? i.mats : {},
          o = s7(r, { pos: X(0.26, 0.1, 0.32), tilt: Math.PI / 2 - 0.55, radius: 0.15, rimColor: 1118481 });
        p7(r, { pos: X(0.15, 0.1, 0.52), w: 0.4, tilt: 0.65 });
        let s = a7(r, {
          pos: X(0.26, -0.04, -0.27),
          head: X(0.26, 0.34, -0.32),
          wheelPos: X(0.26, 0.1, 0.31),
          helmet: 1447446,
          suit: 1842210,
          belt: 0xd01a1e,
        });
        a7(r, {
          pos: X(-0.26, -0.06, -0.27),
          head: X(-0.26, 0.31, -0.32),
          wheelPos: X(-0.26, 0, 0.1),
          helmet: 2772890,
          suit: 0xd8461e,
          belt: 0xd01a1e,
        });
        let c = X(tC.eye.x, tC.eye.y, tC.eye.z),
          l = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.6, 0.42, 0.62),
              base: X(e * 0.36, 0.36, 0.66),
              eye: c,
              shape: `rect`,
              w: 0.13,
              h: 0.09,
            }),
          ),
          u = buildWheels(r, tC, { rimColor: 0xa83a2a, tire: n }),
          d = new L({ color: 0xe8c21c, roughness: 0.4, metalness: 0.4 });
        return {
          group: r,
          wheels: u,
          updateWheel: buildSuspension(r, tC, u, {
            diff: { y: nC + 0.18 },
            rack: { y: nC + 0.14, dz: 0.12 },
            armMat: new L({ color: 3813162, roughness: 0.7, metalness: 0.5 }),
            shockMat: new L({ color: 1974049, roughness: 0.4, metalness: 0.6 }),
            springMat: [d, d],
          }),
          spec: tC,
          lampMat: a.lamp,
          tailMat: a.tail,
          driver: s,
          steerWheel: o,
          mirrors: l,
        };
      }),
      color: 2052032,
      number: 30,
    },
    wiktorowoz: {
      key: `wiktorowoz`,
      name: `Wiktorowóz`,
      spec: vehicleSpecs.wiktorowoz,
      build: withDirtShader(function (e = 0xf06a1e, t = 57, n) {
        let r = new bi(),
          i = cloneVehicle(`wiktorowoz`, {});
        i && r.add(i.root);
        let a = i ? i.mats : {},
          o = s7(r, { pos: X(0, 0.1, 0.32), tilt: Math.PI / 2 - 0.55, radius: 0.15 });
        p7(r, { pos: X(0, 0.14, 0.5), w: 0.32, tilt: 0.7 });
        let s = a7(r, {
            pos: X(0, -0.04, -0.27),
            head: X(0, 0.36, -0.32),
            wheelPos: X(0, 0.1, 0.31),
            helmet: 1776413,
            suit: 9051682,
            belt: 0xd0161c,
          }),
          c = X(rC.eye.x, rC.eye.y, rC.eye.z),
          l = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.52, 0.4, 0.62),
              base: X(e * 0.34, 0.3, 0.66),
              eye: c,
              shape: `rect`,
              w: 0.12,
              h: 0.09,
            }),
          ),
          u = buildWheels(r, rC, { rimColor: 0xc8201e, tire: n }),
          d = new L({ color: 0xe8c21c, roughness: 0.4, metalness: 0.4 });
        return {
          group: r,
          wheels: u,
          updateWheel: buildSuspension(r, rC, u, {
            diff: { y: iC + 0.15 },
            rack: { y: iC + 0.16, dz: 0.12 },
            armMat: new L({ color: 0xe8e6e0, roughness: 0.45, metalness: 0.3 }),
            shockMat: new L({ color: 0xb9bec2, roughness: 0.3, metalness: 0.9 }),
            springMat: [d, d],
          }),
          spec: rC,
          lampMat: a.lamp,
          tailMat: a.tail,
          driver: s,
          steerWheel: o,
          mirrors: l,
        };
      }),
      color: 0xf06a1e,
      number: 57,
    },
    bujak: {
      key: `bujak`,
      name: `Bujak ST4`,
      spec: vehicleSpecs.bujak,
      build: withDirtShader(function (e = 0xe2dc3a, t = 3, n) {
        let r = new bi(),
          i = cloneVehicle(`bujak`, {});
        i && r.add(i.root);
        let a = i ? i.mats : {},
          o = s7(r, { pos: X(0.27, 0.1, 0.32), tilt: Math.PI / 2 - 0.55, radius: 0.16, rimColor: 1118481 });
        p7(r, { pos: X(0.15, 0.1, 0.52), w: 0.42, tilt: 0.65 });
        let s = a7(r, {
          pos: X(0.27, -0.04, -0.27),
          head: X(0.27, 0.34, -0.32),
          wheelPos: X(0.27, 0.1, 0.31),
          helmet: 0xc81e1e,
          suit: 0xe8b81a,
          belt: 0xd01a1e,
        });
        a7(r, {
          pos: X(-0.27, -0.06, -0.27),
          head: X(-0.27, 0.31, -0.32),
          wheelPos: X(-0.27, 0, 0.1),
          helmet: 2772890,
          suit: 2788040,
          belt: 0xd01a1e,
        });
        let c = X(aC.eye.x, aC.eye.y, aC.eye.z),
          l = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.66, 0.24, 0.5),
              base: X(e * 0.52, 0.14, 0.58),
              eye: c,
              shape: `rect`,
              w: 0.17,
              h: 0.11,
              housing: 1316118,
            }),
          ),
          u = buildWheels(r, aC, { rimColor: 1842206, tire: n }),
          d = new L({ color: 2772896, roughness: 0.5, metalness: 0.3 });
        return {
          group: r,
          wheels: u,
          updateWheel: buildSuspension(r, aC, u, {
            diff: { y: oC + 0.18 },
            rack: { y: oC + 0.14, dz: 0.12 },
            armMat: d,
            shockMat: new L({ color: 9067066, roughness: 0.4, metalness: 0.6 }),
            springMat: [
              new L({ color: 1710620, roughness: 0.5, metalness: 0.5 }),
              new L({ color: 1710620, roughness: 0.5, metalness: 0.5 }),
            ],
          }),
          spec: aC,
          lampMat: a.lamp,
          tailMat: a.tail,
          driver: s,
          steerWheel: o,
          mirrors: l,
        };
      }),
      color: 0xe2dc3a,
      number: 3,
    },
    cvtmt: {
      key: `cvtmt`,
      name: `CVT MT`,
      spec: vehicleSpecs.cvtmt,
      build: withDirtShader(function (e = 0xb3ae9f, t = 21, n) {
        let r = new bi(),
          i = cloneVehicle(`cvtmt`, {});
        i && r.add(i.root);
        let a = i ? i.mats : {},
          o = s7(r, { pos: X(0, 0.1, 0.32), tilt: Math.PI / 2 - 0.55, radius: 0.15 });
        p7(r, { pos: X(0, 0.14, 0.5), w: 0.32, tilt: 0.7 });
        let s = a7(r, {
            pos: X(0, -0.04, -0.27),
            head: X(0, 0.36, -0.32),
            wheelPos: X(0, 0.1, 0.31),
            helmet: 2763824,
            suit: 3818064,
            belt: 2056144,
          }),
          c = X(sC.eye.x, sC.eye.y, sC.eye.z),
          l = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.6, 0.42, 0.62),
              base: X(e * 0.44, 0.34, 0.66),
              eye: c,
              shape: `rect`,
              w: 0.12,
              h: 0.09,
            }),
          ),
          u = buildWheels(r, sC, { rimColor: 0xc8ccd0, tire: n }),
          d = new L({ color: 0xc81e1e, roughness: 0.4, metalness: 0.3 });
        return {
          group: r,
          wheels: u,
          updateWheel: buildSuspension(r, sC, u, {
            diff: { y: cC + 0.15 },
            frontDiff: { y: cC + 0.15 },
            rack: { y: cC + 0.16, dz: 0.12 },
            armMat: new L({ color: 1842720, roughness: 0.5, metalness: 0.5 }),
            shockMat: new L({ color: 1710877, roughness: 0.35, metalness: 0.7 }),
            springMat: [d, d],
          }),
          spec: sC,
          lampMat: a.lamp,
          tailMat: a.tail,
          driver: s,
          steerWheel: o,
          mirrors: l,
        };
      }),
      color: 0xb3ae9f,
      number: 21,
    },
    bakowoz: {
      key: `bakowoz`,
      name: `Bąkowóz`,
      spec: vehicleSpecs.bakowoz,
      build: withDirtShader(function (e = 4935507, t = 12, n) {
        let r = new bi(),
          i = cloneVehicle(`bakowoz`, {});
        i && r.add(i.root);
        let a = i ? i.mats : {},
          o = s7(r, { pos: X(0.27, 0.1, 0.32), tilt: Math.PI / 2 - 0.55, radius: 0.16, rimColor: 1118481 });
        p7(r, { pos: X(0.15, 0.1, 0.52), w: 0.42, tilt: 0.65 });
        let s = a7(r, {
          pos: X(0.27, -0.04, -0.27),
          head: X(0.27, 0.34, -0.32),
          wheelPos: X(0.27, 0.1, 0.31),
          helmet: 2047866,
          suit: 4869946,
          belt: 0xd01a1e,
        });
        a7(r, {
          pos: X(-0.27, -0.06, -0.27),
          head: X(-0.27, 0.31, -0.32),
          wheelPos: X(-0.27, 0, 0.1),
          helmet: 1776413,
          suit: 3817284,
          belt: 0xd01a1e,
        });
        let c = X(lC.eye.x, lC.eye.y, lC.eye.z),
          l = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.66, 0.24, 0.5),
              base: X(e * 0.52, 0.14, 0.58),
              eye: c,
              shape: `rect`,
              w: 0.17,
              h: 0.11,
              housing: 1316118,
            }),
          ),
          u = buildWheels(r, lC, { rimColor: 1842206, tire: n }),
          d = new L({ color: 2763822, roughness: 0.55, metalness: 0.5 });
        return {
          group: r,
          wheels: u,
          updateWheel: buildSuspension(r, lC, u, {
            diff: { y: uC + 0.18 },
            frontDiff: { y: uC + 0.18 },
            rack: { y: uC + 0.14, dz: 0.12 },
            armMat: d,
            shockMat: new L({ color: 1974049, roughness: 0.4, metalness: 0.6 }),
            springMat: [
              new L({ color: 1710620, roughness: 0.5, metalness: 0.5 }),
              new L({ color: 1710620, roughness: 0.5, metalness: 0.5 }),
            ],
          }),
          spec: lC,
          lampMat: a.lamp,
          tailMat: a.tail,
          driver: s,
          steerWheel: o,
          mirrors: l,
        };
      }),
      color: 4935507,
      number: 12,
    },
    tomalowoz: {
      key: `tomalowoz`,
      name: `Tomalowóz`,
      spec: vehicleSpecs.tomalowoz,
      build: withDirtShader(function (e = 1776672, t = 7, n) {
        let r = new bi(),
          i = cloneVehicle(`tomalowoz`, {});
        const a=i?.mats||{};
        // GLB zawiera kompletne podwozie w pozycji spoczynkowej. W grze jego
        // odpowiednik wyznacza cztery niezależne położenia z kontrolera Rapiera.
        const nodes=["FL","FR","RL","RR"].map(id=>i?.root.getObjectByName("Wheel_"+id));
        if(i){
          i.root.getObjectByName("Suspension_static")?.removeFromParent();
          i.root.getObjectByName("Mirrors_static")?.removeFromParent();
          r.add(i.root);
        }
        const u=nodes.every(Boolean) ? nodes.map((spin,k)=>{
          const pivot=new bi(),x=(k%2?-1:1)*dC.wheelX,z=(k<2?1:-1)*dC.wheelZ;
          spin.position.set(0,0,0);
          pivot.add(spin);r.add(pivot);
          return {pivot,spin,x,z};
        }) : buildWheels(r,dC,{rimColor:0x43ef24,tire:n});
        let o=i?.root.getObjectByName("Steering");
        if(o){
          o.rotation.x=.5;
        }else o=s7(r,{pos:X(.273,.108,.246),tilt:-.5,radius:.155});
        let s = a7(r, {
          pos: X(0.273, -0.04, -0.251),
          head: X(0.27, 0.34, -0.32),
          wheelPos: X(0.273, 0.108, 0.246),
          helmet: 1118740,
          suit: 2763824,
          belt: 0xd01a1e,
        });
        a7(r, {
          pos: X(-0.27, -0.06, -0.27),
          head: X(-0.27, 0.31, -0.32),
          wheelPos: X(-0.27, 0, 0.1),
          helmet: 7329310,
          suit: 3817284,
          belt: 0xd01a1e,
        });
        let c = X(dC.eye.x, dC.eye.y, dC.eye.z),
          l = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.675, 0.243, 0.501),
              base: X(e * 0.522, 0.192, 0.49),
              eye: c,
              shape: `rect`,
              w: 0.17,
              h: 0.1,
              housing: 1316118,
            }),
          );
        const p=new L({color:0x49df20,roughness:.36,metalness:.27});
        const spring=color=>new L({color,roughness:.32,metalness:.36});
        return {
          group: r,
          wheels: u,
          updateWheel: buildSuspension(r, dC, u, {
            diff: { y: -.395 },
            rack: { y: -.405, dz: .106 },
            armMat: p,
            shockMat: new L({ color: 0x343b47, roughness: 0.35, metalness: 0.7 }),
            springMat: [spring(0x289eee), spring(0x246adb)],
          }),
          spec: dC,
          lampMat: a.lamp,
          tailMat: a.tail,
          driver: s,
          steerWheel: o,
          mirrors: l,
        };
      }),
      color: 1776672,
      number: 7,
    },
    // Kaimek (skorki/kaimek): dwuosobowy buggy 4x4, kierowca po lewej (+X), niebieskie amortyzatory, stalowe felgi.
    kaimek: {
      key: `kaimek`,
      name: `Kaimek`,
      spec: vehicleSpecs.kaimek,
      build: withDirtShader(function (e = 0x3b4a35, t = 66, n) {
        const spec = vehicleSpecs.kaimek,
          r = new bi(),
          i = cloneVehicle(`kaimek`, {});
        i && r.add(i.root);
        let a = i ? i.mats : {},
          o = s7(r, { pos: X(0.29, 0.06, 0.36), tilt: Math.PI / 2 - 0.55, radius: 0.16, rimColor: 1118481 }),
          s = a7(r, {
            pos: X(0.29, -0.06, -0.15),
            head: X(0.29, 0.31, -0.2),
            wheelPos: X(0.29, 0.06, 0.35),
            helmet: 0x1a1c1e,
            suit: 0x1d2a44,
            belt: 0x2a5fd0,
          });
        a7(r, {
          pos: X(-0.29, -0.07, -0.15),
          head: X(-0.29, 0.29, -0.2),
          wheelPos: X(-0.29, -0.02, 0.12),
          helmet: 0xf2f2f2,
          suit: 0x2b2f33,
          belt: 0x2a5fd0,
        });
        let c = X(spec.eye.x, spec.eye.y, spec.eye.z),
          l = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.68, 0.22, 0.55),
              base: X(e * 0.58, 0.12, 0.6),
              eye: c,
              shape: `rect`,
              w: 0.15,
              h: 0.1,
            }),
          ),
          u = buildWheels(r, spec, { rimColor: 0xc8ccd0, tire: n }),
          d = new L({ color: 0x2a5fd0, roughness: 0.35, metalness: 0.4 });
        return {
          group: r,
          wheels: u,
          updateWheel: buildSuspension(r, spec, u, {
            diff: { y: spec.baseY + 0.18 },
            frontDiff: { y: spec.baseY + 0.18 },
            rack: { y: spec.baseY + 0.14, dz: 0.12 },
            armMat: new L({ color: 0x3b4a35, roughness: 0.6, metalness: 0.35 }),
            shockMat: new L({ color: 0xb9bec2, roughness: 0.3, metalness: 0.9 }),
            springMat: [d, d],
          }),
          spec,
          lampMat: a.lamp || a.led,
          tailMat: a.tail,
          driver: s,
          steerWheel: o,
          mirrors: l,
        };
      }),
      color: 0x3b4a35,
      number: 66,
    },
    // Jarecki (skorki/jarecki): dwuosobowy buggy z napędem na tył, bordowa rama, żółte amortyzatory z czerwonymi
    // sprężynami z przodu i czarnymi z tyłu, czerwone stalowe felgi, czerwona kierownica, kierowca po lewej (+X).
    jarecki: {
      key: `jarecki`,
      name: `Jarecki`,
      spec: vehicleSpecs.jarecki,
      build: withDirtShader(function (e = 0x6e1420, t = 3, n) {
        const spec = vehicleSpecs.jarecki,
          r = new bi(),
          i = cloneVehicle(`jarecki`, {});
        i && r.add(i.root);
        let a = i ? i.mats : {},
          o = s7(r, { pos: X(0.28, 0.0, 0.34), tilt: Math.PI / 2 - 0.5, radius: 0.17, rimColor: 0xb8281e }),
          s = a7(r, {
            pos: X(0.28, -0.08, -0.24),
            head: X(0.28, 0.26, -0.3),
            wheelPos: X(0.28, 0.0, 0.33),
            helmet: 0x1a1c1e,
            suit: 0x2b2f33,
            belt: 0xd8461e,
          });
        a7(r, {
          pos: X(-0.28, -0.09, -0.24),
          head: X(-0.28, 0.24, -0.3),
          wheelPos: X(-0.28, -0.08, 0.05),
          helmet: 0xd8461e,
          suit: 0x1d2a44,
          belt: 0xd8461e,
        });
        let c = X(spec.eye.x, spec.eye.y, spec.eye.z),
          l = [1, -1].map((e) =>
            c7(r, {
              pos: X(e * 0.66, 0.08, 0.5),
              base: X(e * 0.55, -0.02, 0.56),
              eye: c,
              shape: `round`,
              w: 0.13,
              h: 0.1,
            }),
          ),
          u = buildWheels(r, spec, { rimColor: 0xc0261e, tire: n });
        return {
          group: r,
          wheels: u,
          updateWheel: buildSuspension(r, spec, u, {
            diff: { y: spec.baseY + 0.18 },
            rack: { y: spec.baseY + 0.14, dz: 0.12 },
            armMat: new L({ color: 0x2a2d30, roughness: 0.5, metalness: 0.5 }),
            shockMat: new L({ color: 0xe8c21c, roughness: 0.35, metalness: 0.5 }),
            springMat: [
              new L({ color: 0xc8201e, roughness: 0.4, metalness: 0.3 }),
              new L({ color: 0x1a1a1a, roughness: 0.5, metalness: 0.4 }),
            ],
          }),
          spec,
          lampMat: a.lamp || a.led,
          tailMat: a.tail,
          driver: s,
          steerWheel: o,
          mirrors: l,
        };
      }),
      color: 0x6e1420,
      number: 3,
    },
  },
  vehicleKeys = Object.keys(vehicleCatalog),
  weatherProfiles = {
    sunny: {
      label: `Słonecznie`,
      icon: `☀️`,
      skyTop: 7315407,
      fog: isDakar ? 0xc5d5d9 : 0xc2d3b4,
      near: isDakar ? 68 : 50,
      far: 360,
      hemiSky: 0xdfeeff,
      hemiGround: 4872757,
      hemi: 0.9,
      sunColor: 0xfff0d0,
      sun: 2.4,
      sunDir: [-0.5, 0.8, 0.35],
      exposure: 1.05,
      grip: 1,
      wet: 0,
      rain: 0,
      night: 0,
      puddles: 0,
      mud: 6,
      env: 0.8,
      dirt: 0.8,
    },
    rain: {
      label: `Deszcz`,
      icon: `🌧️`,
      skyTop: 5069411,
      fog: 8095627,
      near: 18,
      far: 220,
      hemiSky: 0xaab6bd,
      hemiGround: 3489836,
      hemi: 0.85,
      sunColor: 0xcfd8e0,
      sun: 0.7,
      sunDir: [-0.4, 0.8, 0.3],
      exposure: 0.95,
      grip: 0.78,
      wet: 1,
      rain: 1,
      night: 0,
      puddles: 6,
      mud: 14,
      env: 0.45,
      dirt: 1.5,
    },
    fog: {
      label: `Mgła`,
      icon: `🌫️`,
      skyTop: 0xb7bfc2,
      fog: 0xc4cccc,
      near: 3,
      far: 85,
      hemiSky: 0xe4eaea,
      hemiGround: 5989968,
      hemi: 0.95,
      sunColor: 0xfff4e0,
      sun: 0.9,
      sunDir: [-0.5, 0.8, 0.35],
      exposure: 1,
      grip: 0.92,
      wet: 0.3,
      rain: 0,
      night: 0,
      puddles: 2,
      mud: 8,
      env: 0.6,
      dirt: 1.1,
    },
  };
Object.keys(weatherProfiles);
function vC(e) {
  let t = document.createElement(`canvas`);
  t.width = t.height = 128;
  let n = t.getContext(`2d`),
    r = n.createRadialGradient(64, 64, 0, 64, 64, 64);
  return (
    r.addColorStop(0, `#fff`),
    r.addColorStop(e ? 0.82 : 0.55, `#fff`),
    r.addColorStop(1, `#000`),
    (n.fillStyle = r),
    n.fillRect(0, 0, 128, 128),
    new ou(t)
  );
}
var yC = { uTime: { value: 0 }, uWind: { value: new N(0.8, 0.35) }, uStrength: { value: 1 } };
function bC(e) {
  let t = e >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let e = t;
    return (
      (e = Math.imul(e ^ (e >>> 15), e | 1)),
      (((e ^= e + Math.imul(e ^ (e >>> 7), e | 61)) ^ (e >>> 14)) >>> 0) / 4294967296
    );
  };
}
function xC(e, { amp: t = 0.3, height: n = 8, freq: r = 1.3, flutter: i = 0 } = {}) {
  let a = e.onBeforeCompile;
  return (
    (e.onBeforeCompile = (e, o) => {
      (a && a(e, o),
        Object.assign(e.uniforms, yC),
        (e.vertexShader = e.vertexShader
          .replace(
            `#include <common>`,
            `#include <common>
        uniform float uTime; uniform vec2 uWind; uniform float uStrength;`,
          )
          .replace(
            `#include <begin_vertex>`,
            `#include <begin_vertex>
        {
          vec3 ip = vec3(0.0);
          #ifdef USE_INSTANCING
            ip = instanceMatrix[3].xyz;
          #endif
          float hf = clamp(position.y / ${n.toFixed(2)}, 0.0, 1.0); hf *= hf;
          float ph = dot(ip.xz, uWind) * 0.08 + ip.x * 0.013;
          float gust = 0.6 + 0.4 * sin(uTime * 0.37 + ph * 0.5);
          float sway = (sin(uTime * ${r.toFixed(2)} + ph) * 0.7 + sin(uTime * ${(r * 2.3).toFixed(2)} + ph * 1.7) * 0.3) * gust;
          vec2 wd = normalize(uWind);
          transformed.xz += wd * sway * ${t.toFixed(3)} * hf * uStrength;
          ${i > 0 ? `transformed.y += sin(uTime * 7.0 + position.x * 9.0 + position.z * 7.0 + ph) * ${i.toFixed(3)} * hf * uStrength;` : ``}
        }`,
          )));
    }),
    (e.customProgramCacheKey = () => `wind` + t + n + r + i),
    e
  );
}
function SC(e, t, n) {
  let r = xC(new L({ map: e, color: t, alphaTest: 0.45, side: 2, roughness: 0.85 }), n),
    i = r.onBeforeCompile;
  return (
    (r.onBeforeCompile = (e, t) => {
      (i(e, t),
        (e.fragmentShader = e.fragmentShader.replace(
          `#include <normal_fragment_begin>`,
          `#include <normal_fragment_begin>
 normal = normalize(vNormal);`,
        )));
    }),
    { mat: r, depth: xC(new wd({ depthPacking: 3201, map: e, alphaTest: 0.45 }), n) }
  );
}
function CC(e, t, { repeat: n = !1 } = {}) {
  let r = document.createElement(`canvas`);
  ((r.width = r.height = e), t(r.getContext(`2d`), e));
  let i = new ou(r);
  return ((i.colorSpace = vt), (i.anisotropy = 4), n && (i.wrapS = i.wrapT = ta), i);
}
var wC = () =>
    CC(256, (e, t) => {
      let n = bC(5);
      for (let t = 0; t < 9; t++) {
        let r = 14 + t * 27,
          i = t % 2 ? 1 : -1;
        for (let t = 0; t < 160; t++) {
          let t = 128 + i * n() * 110 * (0.6 + n() * 0.4),
            a = r + (n() - 0.5) * 26,
            o = -Math.PI / 2 + (n() - 0.5) * 1.6,
            s = 14 + n() * 16;
          ((e.strokeStyle = `hsl(${100 + n() * 30},${30 + n() * 25}%,${18 + n() * 20}%)`),
            (e.lineWidth = 2.2),
            e.beginPath(),
            e.moveTo(t, a),
            e.lineTo(t + Math.cos(o) * s, a + Math.sin(o) * s * 0.6 + s * 0.5),
            e.stroke());
        }
        ((e.strokeStyle = `#3a2a1c`),
          (e.lineWidth = 3),
          e.beginPath(),
          e.moveTo(128, r),
          e.lineTo(128 + i * 105, r + 8),
          e.stroke());
      }
    }),
  TC = (e = 95) =>
    CC(256, (t, n) => {
      let r = bC(9);
      for (let n = 0; n < 420; n++) {
        let n = r() * 6.28,
          i = Math.sqrt(r()) * 112,
          a = 128 + Math.cos(n) * i,
          o = 128 + Math.sin(n) * i * 0.9;
        ((t.fillStyle = `hsl(${e + r() * 30},${45 + r() * 25}%,${24 + r() * 24}%)`),
          t.beginPath(),
          t.ellipse(a, o, 4 + r() * 4, 2.5 + r() * 2.5, r() * 3, 0, 7),
          t.fill());
      }
    }),
  EC = () =>
    CC(128, (e, t) => {
      let n = bC(3);
      for (let t = 0; t < 46; t++) {
        let t = 8 + n() * 112,
          r = 60 + n() * 64,
          i = (n() - 0.5) * 30;
        ((e.strokeStyle = `hsl(${60 + n() * 35},${18 + n() * 22}%,${45 + n() * 25}%)`),
          (e.lineWidth = 1.5 + n() * 2),
          e.beginPath(),
          e.moveTo(t, 128),
          e.quadraticCurveTo(t + i * 0.3, 128 - r * 0.6, t + i, 128 - r),
          e.stroke());
      }
    }),
  ew = () =>
    CC(128, (e) => {
      let t = bC(4);
      e.strokeStyle = `#3d6a22`;
      for (let n = 0; n < 5; n++) {
        let r = -Math.PI / 2 + (n - 2) * 0.45;
        ((e.lineWidth = 2), e.beginPath(), e.moveTo(64, 128));
        let i = 64 + Math.cos(r) * 60,
          a = 128 + Math.sin(r) * 110;
        (e.lineTo(i, a), e.stroke());
        for (let n = 1; n < 12; n++) {
          let r = n / 12,
            o = 64 + (i - 64) * r,
            s = 128 + (a - 128) * r,
            c = (1 - r) * 18 + 3;
          e.fillStyle = `hsl(${95 + t() * 20},50%,${25 + t() * 15}%)`;
          for (let t of [1, -1])
            (e.beginPath(), e.ellipse(o + t * c * 0.6, s, c * 0.6, 2.5, t * 0.5, 0, 7), e.fill());
        }
      }
    }),
  tw = (e) =>
    CC(
      128,
      (t, n) => {
        let r = bC(e ? 11 : 12);
        ((t.fillStyle = e ? `#e8e6de` : `#86603f`), t.fillRect(0, 0, n, n));
        for (let i = 0; i < (e ? 60 : 160); i++) {
          t.fillStyle = e
            ? `rgba(20,20,20,${0.5 + r() * 0.4})`
            : `rgba(${60 + r() * 50},${42 + r() * 26},${28 + r() * 16},0.8)`;
          let i = e ? 6 + r() * 22 : 2 + r() * 3,
            a = e ? 2 + r() * 3 : 10 + r() * 30;
          t.fillRect(r() * n, r() * n, i, a);
        }
      },
      { repeat: !0 },
    ),
  nw = (e) => {
    let t = 0;
    for (let n of e) t += n.attributes.position.count;
    let n = new Float32Array(t * 3),
      r = new Float32Array(t * 3),
      i = new Float32Array(t * 2),
      a = [],
      o = 0;
    for (let t of e) {
      let e = t.index ? t.index.array : [...Array(t.attributes.position.count).keys()];
      (n.set(t.attributes.position.array, o * 3),
        r.set(t.attributes.normal.array, o * 3),
        i.set(t.attributes.uv.array, o * 2));
      for (let t of e) a.push(t + o);
      o += t.attributes.position.count;
    }
    let s = new es();
    return (
      s.setAttribute(`position`, new lo(n, 3)),
      s.setAttribute(`normal`, new lo(r, 3)),
      s.setAttribute(`uv`, new lo(i, 2)),
      s.setIndex(a),
      s
    );
  };
function rw(e, t, n, r, i, a = [0, 0, 1, 1]) {
  let o = new ld(t, n);
  (o.translate(0, n / 2, 0), o.rotateX(-i), o.rotateY(r), o.translate(e.x, e.y, e.z));
  let s = o.attributes.normal;
  for (let e = 0; e < s.count; e++) {
    let t = o.attributes.position.getX(e),
      n = o.attributes.position.getZ(e),
      r = Math.hypot(t, n) || 1;
    s.setXYZ(e, (t / r) * 0.5, 0.8, (n / r) * 0.5);
  }
  let c = o.attributes.uv;
  for (let e = 0; e < c.count; e++)
    c.setXY(e, a[0] + c.getX(e) * (a[2] - a[0]), a[1] + c.getY(e) * (a[3] - a[1]));
  return o;
}
function iw(e, t, n, r = 7) {
  let i = new fu(n, t, e, r, 4, !0);
  i.translate(0, e / 2, 0);
  let a = i.attributes.uv;
  for (let t = 0; t < a.count; t++) a.setXY(t, a.getX(t) * 2, (a.getY(t) * e) / 2);
  return i;
}
function aw(e) {
  let t = 10 + e() * 4,
    n = iw(t, 0.24, 0.05),
    r = [];
  for (let n = 0; n < 9; n++) {
    let i = n / 8,
      a = t * (0.45 + i * 0.5),
      o = 3.2 * (1 - i * 0.75) + 0.6,
      s = 6 + Math.round(e() * 2);
    for (let t = 0; t < s; t++) {
      let i = (t / s) * Math.PI * 2 + n * 0.7 + e() * 0.4;
      r.push(rw(new P(0, a - o * 0.25, 0), o * 1.3, o * 1.1, i, 0.75 + e() * 0.3));
    }
  }
  for (let n = 0; n < 4; n++)
    r.push(rw(new P(0, t * 0.5, 0), 3.4 - n * 0.2, t * 0.48, n * 0.79 + e() * 0.2, 0));
  for (let e = 0; e < 3; e++) r.push(rw(new P(0, t * 0.86, 0), 1.3, 2, e * 1.05, 0.1));
  return { trunk: n, crown: nw(r), H: t };
}
function ow(e) {
  let t = 9 + e() * 3,
    n = iw(t, 0.16, 0.05),
    r = [];
  for (let n = 0; n < 16; n++) {
    let n = e() * 6.28,
      i = 0.6 + e() * 1.4,
      a = t * (0.5 + e() * 0.45),
      o = new P(Math.cos(n) * i * 0.6, a, Math.sin(n) * i * 0.6),
      s = 1.6 + e() * 1.2;
    (r.push(rw(o, s, s, n + e(), 0.4 + e() * 0.6)), r.push(rw(o, s, s, n + 1.57, 0.2 + e() * 0.4)));
  }
  return { trunk: n, crown: nw(r), H: t };
}
function sw(e, t, n = 3) {
  let r = [];
  for (let i = 0; i < n; i++) r.push(rw(new P(0, 0, 0), e, t, (i / n) * Math.PI, 0.05));
  let i = nw(r),
    a = i.attributes.normal;
  for (let e = 0; e < a.count; e++) a.setXYZ(e, 0, 1, 0);
  return i;
}
function cw(e, { trees: t, bushes: n, ferns: r, grass: i, colorAt: a, quality: o = 1 }) {
  let s = bC(77),
    c = new _r(),
    l = new xn(),
    u = new P(),
    d = new P(),
    f = new P(0, 1, 0),
    p = new F(),
    m = [],
    h = (t, n, r, i = !0) => {
      let a = new il(t, n.mat || n, Math.max(1, r.length));
      return (
        n.depth && (a.customDepthMaterial = n.depth),
        r.forEach((e, t) => {
          (l.setFromAxisAngle(f, e.rot),
            c.compose(d.set(e.x, e.y, e.z), l, u.set(e.s, e.s * (e.sy || 1), e.s)),
            a.setMatrixAt(t, c),
            e.c && a.setColorAt(t, e.c));
        }),
        (a.count = r.length),
        (a.castShadow = i),
        (a.receiveShadow = !0),
        e.add(a),
        m.push(a),
        a
      );
    },
    g = new L({ map: tw(!1), roughness: 0.95 }),
    _ = new L({ map: tw(!0), roughness: 0.8 });
  (xC(g, { amp: 0.12, height: 14 }), xC(_, { amp: 0.15, height: 12 }));
  let v = SC(wC(), 0xffffff, { amp: 0.35, height: 14, freq: 1.1 }),
    y = SC(TC(80), 0xffffff, { amp: 0.45, height: 12, freq: 1.6, flutter: 0.05 }),
    b = [aw(bC(1)), aw(bC(2)), aw(bC(3)), ow(bC(4)), ow(bC(5))],
    x = b.map(() => []);
  for (let e of t) {
    let t = e.kind === `birch` ? 3 + Math.floor(s() * 2) : Math.floor(s() * 3);
    (p.setHSL(0.25 + s() * 0.06, 0.35 + s() * 0.2, 0.42 + s() * 0.2),
      x[t].push({ ...e, rot: s() * 6.28, sy: e.height ? (e.height+.1) / (e.s*b[t].H) : 0.85 + s() * 0.35, c: p.clone() }));
  }
  b.forEach((e, t) => {
    let n = t >= 3;
    (h(e.trunk, n ? _ : g, x[t]), h(e.crown, n ? y : v, x[t]));
  });
  let S = SC(TC(70), 0xffffff, { amp: 0.15, height: 1.6, freq: 1.8, flutter: 0.03 });
  h(
    (function (e) {
      let t = [];
      for (let n = 0; n < 7; n++) {
        let n = e() * 6.28,
          r = 1 + e() * 0.8;
        t.push(rw(new P(Math.cos(n) * 0.3, 0, Math.sin(n) * 0.3), r * 1.3, r, n, 0.1 + e() * 0.3));
      }
      return nw(t);
    })(bC(6)),
    S,
    n.map((e) => ({ ...e, rot: s() * 6.28, c: p.setHSL(0.24 + s() * 0.05, 0.4, 0.45 + s() * 0.2).clone() })),
  );
  let C = SC(ew(), 0xffffff, { amp: 0.12, height: 1, freq: 2 });
  h(
    sw(1.2, 0.9, 3),
    C,
    r.map((e) => ({ ...e, rot: s() * 6.28 })),
    !1,
  );
  let w = SC(EC(), 0xffffff, { amp: 0.18, height: 0.7, freq: 2.2 });
  return (
    h(
      sw(0.9, 0.55, 3),
      w.mat,
      i.map((e) => {
        let t = a ? a(e.x, e.z) : p.setHSL(0.22, 0.45, 0.4);
        return { ...e, rot: s() * 6.28, sy: 0.7 + s() * 0.7, c: t.clone() };
      }),
      !1,
    ),
    { groups: m }
  );
}
var lw = async (e) => {
    let t = await e.json().catch(() => ({}));
    if (!e.ok || !Object.keys(t).length) throw Error(t.error || "ranking niedostępny");
    return t;
  },
  uw = (e, t) =>
    fetch(`api.php?action=` + e, {
      method: `POST`,
      headers: { "Content-Type": `application/json` },
      body: JSON.stringify(t),
    }).then(lw),
  dw = (e, t, n, r, i, a) =>
    uw(`start`, { difficulty: e, weather: t, vehicle: n, tire: r, laps: i, track: a }),
  fw = (e) => uw(`scores`, e),
  pw = (e, t, n, r) =>
    fetch(
      `api.php?action=scores&difficulty=` + e + `&weather=` + t + `&laps=` + n + `&track=` + (r || `tor`),
    ).then(lw),
  mw = (e) => document.getElementById(e),
  hw = (e, t, n) => {
    let r = Math.min(1, Math.max(0, (n - e) / (t - e)));
    return r * r * (3 - 2 * r);
  },
  formatTime = (e) => `${Math.floor(e / 6e4)}:${((e % 6e4) / 1e3).toFixed(3).padStart(6, `0`)}`;
function _w(e) {
  let t = e >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let e = t;
    return (
      (e = Math.imul(e ^ (e >>> 15), e | 1)),
      (((e ^= e + Math.imul(e ^ (e >>> 7), e | 61)) ^ (e >>> 14)) >>> 0) / 4294967296
    );
  };
}
var vw =
  matchMedia(`(pointer: coarse)`).matches || `ontouchstart` in window || location.hash.includes(`touch`);
(vw && document.body.classList.add(`touch`),
  await Promise.all([
    Cx.init(),
    (async function (e = vehicleKeys) {
      let t = new VehicleGLTFLoader();
      await Promise.all(
        e.map(async (e) => {
          try {
            loadedModels[e] = (await t.loadAsync(`models/${e}.glb?v=barr1`)).scene;
          } catch (t) {
            console.warn(`Model ${e}.glb niedostępny – używam modelu zastępczego`, t);
          }
        }),
      );
    })(),
  ]));
roadHalfWidth = trackConfig.roadHalf;
var raceTrack = createTrack(trackConfig, routeSamples, Cu),
  yw = raceTrack.key,
  bw = raceTrack.data
    ? await ((e) =>
        new Promise((t, n) => {
          let r = new Image();
          ((r.onload = () => t(r)), (r.onerror = n), (r.src = e));
        }))(raceTrack.data.ortho).catch(() => null)
    : null,
  surface = isJelenie ? wrakiSurface(raceTrack,bw) : null,
  xw = (() => {
    if (!bw) return null;
    let e = document.createElement(`canvas`);
    e.width = e.height = 512;
    let t = e.getContext(`2d`);
    t.drawImage(bw, 0, 0, 512, 512);
    let n = t.getImageData(0, 0, 512, 512).data,
      r = raceTrack.data.size,
      i = new F();
    return (e, t) => {
      let a = Math.min(511, Math.max(0, Math.floor((e / r + 0.5) * 512))),
        o = (Math.min(511, Math.max(0, Math.floor((t / r + 0.5) * 512))) * 512 + a) * 4;
      return i.setRGB(
        Math.min(1, (n[o] / 255) * 1.3),
        Math.min(1, (n[o + 1] / 255) * 1.32),
        Math.min(1, (n[o + 2] / 255) * 1.15),
        vt,
      );
    };
  })(),
  Sw = (() => {
    if (!bw) return null;
    let e = document.createElement(`canvas`);
    e.width = e.height = 256;
    let t = e.getContext(`2d`);
    t.drawImage(bw, 0, 0, 256, 256);
    let n = t.getImageData(0, 0, 256, 256).data,
      r = raceTrack.data.size,
      i = new Uint8Array(65536),
      a = new Uint8Array(65536);
    for (let e = 0; e < 65536; e++) {
      let t = n[e * 4],
        r = n[e * 4 + 1],
        a = n[e * 4 + 2];
      i[e] = +((t + r + a) / 765 < 0.3 && r >= t * 0.95 && r >= a);
    }
    for (let e = 1; e < 255; e++)
      for (let t = 1; t < 255; t++) {
        let n = 0;
        for (let r = -1; r <= 1; r++) for (let a = -1; a <= 1; a++) n += i[(e + r) * 256 + t + a];
        a[e * 256 + t] = +(n >= 7);
      }
    return (e, t) => {
      let n = Math.floor((e / r + 0.5) * 256),
        i = Math.floor((t / r + 0.5) * 256);
      return n < 0 || i < 0 || n >= 256 || i >= 256 ? 0 : a[i * 256 + n];
    };
  })(),
  renderer3D = new hv({ canvas: mw(`c`), antialias: !0 });
(renderer3D.setPixelRatio(Math.min(devicePixelRatio, vw ? 1.5 : 2)),
  (renderer3D.shadowMap.enabled = !0),
  (renderer3D.shadowMap.type = 1),
  (renderer3D.toneMapping = 4),
  (renderer3D.toneMappingExposure = 1.05));
var raceScene = new n();
raceScene.fog = new t(0xc2d3b4, 50, 360);
var raceCamera = new bp(62, 1, 0.3, 1200),
  Ew = new mr(vw ? 192 : 320, vw ? 96 : 160);
((Ew.texture.colorSpace = vt),
  (Ew.texture.wrapS = ta),
  Ew.texture.repeat.set(-1, 1),
  Ew.texture.offset.set(1, 0));
var eT = new bp(50, 2, 0.3, 320),
  tT = !1,
  nT = 0,
  rT;
{
  let e = new xd({
      side: 1,
      depthWrite: !1,
      fog: !1,
      uniforms: { top: { value: new F(7315407) }, bot: { value: new F(0xc2d3b4) } },
      vertexShader: `varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 bot; varying vec3 p; void main(){ float h = clamp(normalize(p).y*1.6, 0.0, 1.0); gl_FragColor = vec4(mix(bot, top, pow(h,0.7)),1.0); }`,
    }),
    t = new I(new dd(900, 24, 12), e);
  ((t.renderOrder = -1), raceScene.add(t), (rT = e));
}
var iT = new cp(0xdfeeff, 4872757, 0.9);
raceScene.add(iT);
var aT = new em(0xfff0d0, 2.4);
((aT.castShadow = !0),
  aT.shadow.mapSize.set(vw ? 1024 : 2048, vw ? 1024 : 2048),
  Object.assign(aT.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 200 }),
  (aT.shadow.bias = -6e-4),
  (aT.shadow.normalBias = 0.05),
  raceScene.add(aT, aT.target));
var oT = new P(-0.5, 0.8, 0.35).normalize(),
  tireMarks = (() => {
    let e = vw ? 1024 : 2048,
      t = raceTrack.data ? raceTrack.data.size : 440,
      n = e / t,
      r = document.createElement(`canvas`);
    r.width = r.height = e;
    let i = r.getContext(`2d`);
    ((i.lineCap = `round`), (i.lineJoin = `round`));
    let a = new ou(r);
    a.anisotropy = 4;
    let o = (n) => (n / t + 0.5) * e,
      s = (n) => (n / t + 0.5) * e,
      c = _w(55);
    for (let [e, t] of [
      [0, 0.5],
      [-1.5, 0.35],
      [1.3, 0.3],
      [-2.6, 0.18],
      [2.5, 0.16],
    ])
      for (let r of [-0.85, 0.85]) {
        ((i.strokeStyle = `rgba(0,0,0,${isJelenie ? t*.14 : highDetail ? t*.24 : t})`), (i.lineWidth = 0.38 * n), i.beginPath());
        for (let t = 0; t <= routeSamples; t++) {
          let n = raceTrack.P[t % routeSamples],
            a = raceTrack.T[t % routeSamples],
            l = e + r + Math.sin(t * 0.05 + e * 3) * 0.35 + (c() - 0.5) * 0.06,
            u = o(n.x + a.z * l),
            d = s(n.z - a.x * l);
          t ? i.lineTo(u, d) : i.moveTo(u, d);
        }
        i.stroke();
      }
    // Olszyna i Łask. Stałe ślady obejmują te same linie co zagłębienia w siatce kolizji.
    i.save();
    for (const path of raceTrack.data.ruts || []) {
      for (const [width, alpha, threshold] of [[1.05, 0.2, 0.07], [0.68, 0.37, 0.22], [0.38, 0.54, 0.45]]) {
        i.strokeStyle = "rgba(0,0,0," + alpha + ")";
        i.lineWidth = width * n;
        i.beginPath();
        let active = false;
        for (const [x, z, weight] of path) {
          if (weight < threshold) {
            active = false;
            continue;
          }
          if (active) i.lineTo(o(x), s(z));
          else i.moveTo(o(x), s(z));
          active = true;
        }
        i.stroke();
      }
    }
    i.restore();

    for(const ridge of raceTrack.ridges){
      i.save();
      for(const off of [-.87,.87]){
        i.beginPath();i.strokeStyle="rgba(61,40,25,.35)";i.lineWidth=.4*n;
        ridge.chain.forEach((p,k,pts)=>{
          const a=pts[Math.max(k-1,0)],b=pts[Math.min(pts.length-1,k+1)];
          const len=Math.hypot(b.x-a.x,b.z-a.z)||1;
          const x=o(p.x+off*(b.z-a.z)/len),z=s(p.z-off*(b.x-a.x)/len);
          k?i.lineTo(x,z):i.moveTo(x,z);
        });
        i.stroke();
      }
      i.restore();
    }
    if(raceTrack.approach){
      i.save();
      for(const off of [-2.32,-.62,.62,2.32]){
        i.beginPath();i.strokeStyle=isJelenie?"rgba(28,30,31,.13)":"rgba(52,29,21,.58)";i.lineWidth=.42*n;
        const lane=raceTrack.approach;
        for(let j=-lane.steps;j<=0;j++){
          const p=lane.pointAt(j),d=lane.tangentAt(j),x=o(p.x+d.z*off),z=s(p.z-d.x*off);
          j===-lane.steps?i.moveTo(x,z):i.lineTo(x,z);
        }
        i.stroke();
      }
      i.restore();
    }
    a.needsUpdate = !0;
    let l = new Map(),
      u = !1,
      d = 0;
    return {
      tex: a,
      mark(e, t, r, a) {
        let c = l.get(e);
        if ((l.set(e, [t, r]), !c || a <= 0)) return;
        let d = t - c[0],
          f = r - c[1];
        d * d + f * f < 0.09 ||
          d * d + f * f > 25 ||
          ((i.strokeStyle = `rgba(0,0,0,${Math.min(0.5, 0.05 + a * 0.25)})`),
          (i.lineWidth = 0.3 * n),
          i.beginPath(),
          i.moveTo(o(c[0]), s(c[1])),
          i.lineTo(o(t), s(r)),
          i.stroke(),
          (u = !0));
      },
      lift(e) {
        l.delete(e);
      },
      update(e) {
        ((d += e), u && d > 0.5 && ((a.needsUpdate = !0), (u = !1), (d = 0)));
      },
    };
  })();
function cT(e, t, n, r) {
  let i = 0,
    a = 0.5,
    o = 0;
  for (let s = 0; s < r; s++) {
    let r = n << s,
      c = e * r,
      l = t * r,
      u = Math.floor(c),
      d = Math.floor(l),
      f = c - u,
      p = l - d,
      m = (e, t) => {
        let n =
          Math.imul(((e % r) + r) % r, 374761393) ^
          Math.imul(((t % r) + r) % r, 668265263) ^
          (s * 0x3c6ef35f);
        return (((n = Math.imul(n ^ (n >>> 13), 0x4bf19f61)) ^ (n >>> 16)) >>> 0) / 4294967296;
      },
      h = f * f * (3 - 2 * f),
      g = p * p * (3 - 2 * p),
      _ = m(u, d),
      v = m(u + 1, d),
      y = m(u, d + 1),
      b = m(u + 1, d + 1);
    ((i += (_ + (v - _) * h + (y - _) * g + (_ - v - y + b) * h * g) * a), (o += a), (a *= 0.5));
  }
  return i / o;
}
// Staw przy pierwszym nawrocie. Współrzędne w lokalnym układzie toru.
function inPond(x,z) {
  return ((x-15)/13)**2+((z-92)/10)**2<1;
}
var terrainMesh = (function () {
  const dense = highDetail && bw ? laskMesh(raceTrack) : null;
  let a = new es();
  if (dense) {
    a.setAttribute("position",new lo(dense.positions,3));
    a.setAttribute("uv",new lo(dense.uv,2));
    a.setIndex(new lo(dense.indices,1));
    a.computeVertexNormals();
  } else {
  let e = new Float32Array(gridArea * 3),
    t = new Float32Array(gridArea * 3),
    n = new Float32Array(gridArea * 2);
  for (let t = 0; t < gridSize; t++)
    for (let r = 0; r < gridSize; r++) {
      let i = t * gridSize + r,
        a = -mapHalf + r * terrainStep,
        o = -mapHalf + t * terrainStep;
      (e.set([a, raceTrack.heights[i], o], i * 3), n.set([a / 7, o / 7], i * 2));
    }
  let r = new Uint32Array(gridCells * gridCells * 6),
    i = 0;
  for (let e = 0; e < gridCells; e++)
    for (let t = 0; t < gridCells; t++) {
      let n = e * gridSize + t,
        a = n + 1,
        o = n + gridSize,
        s = o + 1;
      ((r[i++] = n), (r[i++] = o), (r[i++] = a), (r[i++] = a), (r[i++] = o), (r[i++] = s));
    }
  (a.setAttribute(`position`, new lo(e, 3)),
    a.setAttribute(`uv`, new lo(n, 2)),
    a.setIndex(new lo(r, 1)),
    a.computeVertexNormals());
  let o = a.attributes.normal.array,
    s = new F(5914406),
    c = new F(4008730),
    l = new F(4156197),
    u = new F(7309874),
    d = new F(7828319),
    f = new F();
  for (let e = 0; e < gridSize; e++)
    for (let n = 0; n < gridSize; n++) {
      let r = e * gridSize + n,
        i = -mapHalf + n * terrainStep,
        a = -mapHalf + e * terrainStep,
        p = r5(i / 7, a / 7, 3),
        m = raceTrack.dist[r];
      (f.copy(l).lerp(u, r5(i / 40 + 3, a / 40, 3)), f.multiplyScalar(0.8 + 0.4 * p));
      let h = 1 - hw(roadHalfWidth - 1.2, roadHalfWidth + 2.2, m),
        g = s
          .clone()
          .lerp(c, hw(0.45, 0.8, r5(i / 9 + 40, a / 9, 3)))
          .multiplyScalar(0.85 + 0.3 * p);
      f.lerp(g, h);
      let _ = 1 - o[r * 3 + 1];
      (f.lerp(d, hw(0.18, 0.4, _) * (1 - h)), t.set([f.r, f.g, f.b], r * 3));
    }
  a.setAttribute(`color`,new lo(t,3));
  }
  if (bw)
    return (function (e) {
      let t = e.attributes.uv.array,
        n = raceTrack.data.size;
      if (!dense) for (let e = 0; e < gridSize; e++)
        for (let r = 0; r < gridSize; r++) {
          let i = e * gridSize + r,
            a = -mapHalf + r * terrainStep,
            o = -mapHalf + e * terrainStep;
          ((t[i * 2] = a / n + 0.5), (t[i * 2 + 1] = 0.5 - o / n));
        }
      ((e.attributes.uv.needsUpdate = !0), e.deleteAttribute(`color`));
      let r = new dr(bw);
      ((r.colorSpace = vt),
        (r.anisotropy = renderer3D.capabilities.getMaxAnisotropy()),
        (r.needsUpdate = !0));
      const distances = dense ? dense.dist : raceTrack.dist;
      let i = new Float32Array(distances.length);
      for (let e = 0; e < distances.length; e++)
        i[e] = 1 - hw(roadHalfWidth - 0.6, roadHalfWidth + 1.5, distances[e]);
      if(isJelenie){
        const loose=new Uint8Array(2*distances.length), xyz=e.attributes.position.array;
        for(let j=0;j<distances.length;j++){
          const cell=surface.at(xyz[3*j],xyz[3*j+2]);
          i[j]=surface.road[cell]/255;
          loose[2*j]=surface.earth[cell];
          loose[2*j+1]=surface.rubble[cell];
        }
        e.setAttribute("aLoose",new lo(loose,2,true));
      }
      e.setAttribute("aRoad",new lo(i,1));
      let { albedo: a, normal: o } = (function (e) {
          let t = new Float32Array(e * e),
            n = new Float32Array(e * e),
            r = _w(99);
          for (let r = 0; r < e; r++)
            for (let i = 0; i < e; i++) {
              let a = cT(i / e, r / e, 24, 3);
              ((t[r * e + i] = a * 0.35), (n[r * e + i] = 0.45 + 0.25 * a));
            }
          let i = Math.round((e * e) / 140);
          for (let a = 0; a < i; a++) {
            let i = r() * e,
              a = r() * e,
              o = ((0.8 + r() ** 2.6 * 4.2) * e) / 512,
              s = 0.45 + r() * 0.9,
              c = r() * Math.PI,
              l = r() < 0.5 ? 0.3 + r() * 0.25 : 0.6 + r() * 0.3,
              u = 0.25 + r() * 0.5,
              d = Math.cos(c),
              f = Math.sin(c),
              p = Math.ceil(o * 1.5) + 1;
            for (let r = -p; r <= p; r++)
              for (let c = -p; c <= p; c++) {
                let p = (c * d + r * f) / o,
                  m = (-c * f + r * d) / (o * s),
                  h = p * p + m * m;
                if (h >= 1) continue;
                let g = ((((Math.floor(a) + r) % e) + e) % e) * e + ((((Math.floor(i) + c) % e) + e) % e),
                  _ = Math.sqrt(1 - h);
                0.35 + u * _ > t[g]
                  ? ((t[g] = 0.35 + u * _ * 0.9), (n[g] = l * (0.8 + 0.2 * _)))
                  : (n[g] = n[g] * 0.85);
              }
          }
          let a = document.createElement(`canvas`),
            o = document.createElement(`canvas`);
          a.width = a.height = o.width = o.height = e;
          let s = a.getContext(`2d`).createImageData(e, e),
            c = o.getContext(`2d`).createImageData(e, e),
            l = (1.6 * e) / 512,
            u = (n, r) => t[((r + e) % e) * e + ((n + e) % e)];
          for (let t = 0; t < e; t++)
            for (let r = 0; r < e; r++) {
              let i = t * e + r,
                a = Math.max(0, Math.min(255, (n[i] * 255) | 0));
              s.data.set([a, a, a, 255], i * 4);
              let o = (u(r + 1, t) - u(r - 1, t)) * l,
                d = (u(r, t + 1) - u(r, t - 1)) * l,
                f = Math.hypot(o, d, 1);
              c.data.set(
                [((-o / f) * 0.5 + 0.5) * 255, ((d / f) * 0.5 + 0.5) * 255, ((1 / f) * 0.5 + 0.5) * 255, 255],
                i * 4,
              );
            }
          (a.getContext(`2d`).putImageData(s, 0, 0), o.getContext(`2d`).putImageData(c, 0, 0));
          let d = new ou(a),
            f = new ou(o);
          for (let e of [d, f]) ((e.wrapS = e.wrapT = ta), (e.anisotropy = 8));
          return ((f.colorSpace = ``), (d.colorSpace = ``), { albedo: d, normal: f });
        })(vw ? 256 : 512),
        s = document.createElement(`canvas`);
      s.width = s.height = 256;
      let c = s.getContext(`2d`),
        l = c.createImageData(256, 256);
      for (let e = 0; e < 256; e++)
        for (let t = 0; t < 256; t++) {
          let n = (150 + 105 * cT(t / 256, e / 256, 16, 4)) | 0;
          l.data.set([n, n, n, 255], (e * 256 + t) * 4);
        }
      c.putImageData(l, 0, 0);
      let u = new ou(s);
      ((u.wrapS = u.wrapT = ta), (u.anisotropy = 4));
      let d = n / 2.4;
      o.repeat.set(d, d);
      let f = new L({ map: r, roughness: 1, metalness: 0, normalMap: o, normalScale: new N(0.9, 0.9) });
      f.onBeforeCompile = (e) => {
        ((e.uniforms.uDetail = { value: u }),
          (e.uniforms.uRuts = { value: tireMarks.tex }),
          (e.uniforms.uGravel = { value: a }),
          (e.vertexShader = e.vertexShader
            .replace(
              `#include <common>`,
              `#include <common>
attribute float aRoad; varying float vRoad;
${isJelenie ? "attribute vec2 aLoose; varying vec2 vLoose;" : ""}`,
            )
            .replace(
              `#include <begin_vertex>`,
              `#include <begin_vertex>
vRoad = aRoad;
${isJelenie ? "vLoose = aLoose;" : ""}`,
            )),
          (e.fragmentShader = e.fragmentShader
            .replace(
              `#include <common>`,
              `#include <common>
uniform sampler2D uDetail; uniform sampler2D uRuts; uniform sampler2D uGravel; varying float vRoad;
${isJelenie ? "varying vec2 vLoose;" : ""}`,
            )
            .replace(
              `#include <map_fragment>`,
              `#include <map_fragment>
        float dOff = 0.8 + 0.4 * texture2D(uDetail, vMapUv * ${(n / 5).toFixed(1)}).r;
        float g1 = texture2D(uGravel, vMapUv * ${d.toFixed(1)}).r, g2 = texture2D(uGravel, vMapUv * ${(n / 7.3).toFixed(1)} + 0.37).r;
        float dRoad = 0.7 + 0.6 * (g1 * 0.7 + g2 * 0.3);                            // dwie skale – mniej widać powtarzanie kafla
        ${isDakar ? "diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.04,1.08,.91), vec3(.145,.139,.129) + diffuseColor.rgb*.24, vRoad);" : ""}
        ${isMX ? "diffuseColor.rgb = mix(diffuseColor.rgb*vec3(.99,1.04,.94), diffuseColor.rgb*vec3(.30,.23,.17)+vec3(.205,.125,.061),vRoad);" : ""}
        ${isO2 ? "diffuseColor.rgb = mix(diffuseColor.rgb*vec3(1.09,1.08,.96), min(diffuseColor.rgb,vec3(.58,.51,.42))*.23+vec3(.213,.14,.079),vRoad);" : ""}
        ${isRadom ? "diffuseColor.rgb = mix(diffuseColor.rgb*vec3(.98,1.04,.98), min(diffuseColor.rgb,vec3(.51,.42,.33))*.29+vec3(.198,.128,.077),vRoad);" : ""}
        ${isJelenie ? `
        // Betonowe płyty, drobne uziarnienie i ciemniejsze krawędzie spoin.
        vec2 localXZ = (vec2(vMapUv.x,1.0-vMapUv.y)-0.5)*320.0;
        vec2 slabUV = mat2(.932,.362,-.362,.932)*localXZ/vec2(4.0,5.0);
        vec2 seam = abs(fract(slabUV + (g1-.5)*.004 + .5)-.5);
        vec2 aa = max(fwidth(slabUV),vec2(.0001));
        vec2 joint = 1.0-smoothstep(vec2(.001),.003+aa,seam);
        vec3 slab = vec3(.315,.309,.29) + (g1-.5)*.052 + (g2-.5)*.025;
        slab += .023*sin(dot(floor(slabUV),vec2(17.39,7.53)));
        slab *= 1.0-.26*max(joint.x,joint.y)*clamp(.015/max(aa.x,aa.y),0.,1.);
        float loose = clamp(vLoose.x+vLoose.y,0.,1.);
        float scatter = smoothstep(.47,.62,g1+.20*(g2-.5));
        vec3 chips = mix(vec3(.103,.087,.07),vec3(.385,.342,.276),scatter);
        vec3 soil = vec3(.204,.132,.076)*(.64+.46*g1+.30*g2);
        vec3 cement = slab*.79+min(diffuseColor.rgb,vec3(.62))*.21;
        vec3 materialColor = cement*(1.-loose)+soil*vLoose.x+chips*vLoose.y;
        diffuseColor.rgb=mix(diffuseColor.rgb,materialColor,vRoad);
        dRoad=mix(dRoad,1.0,vRoad*(1.-loose));` : ""}
        ${highDetail && !isJelenie ? "diffuseColor.rgb = mix(diffuseColor.rgb*vec3(1.05,1.10,1.01),min(diffuseColor.rgb,vec3(.49,.43,.37))*.38+vec3(.158,.099,.063),vRoad);" : ""}
        diffuseColor.rgb *= mix(dOff, dRoad, vRoad);
        float rut = texture2D(uRuts, vMapUv).a;                                     // koleiny i ślady opon
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.52, 0.46, 0.40), rut);`,
            )
            .replace(
              `#include <normal_fragment_maps>`,
              `
        vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
        mapN.xy *= normalScale * mix(0.3, ${isJelenie ? "(.17+.49*vLoose.x+.78*vLoose.y)" : isDakar ? "0.37" : "1.0"}, vRoad) * (1.0 - 0.6 * texture2D(uRuts, vMapUv).a);   // wyjeżdżone koleiny gładsze
        normal = normalize(tbn * mapN);`,
            )
            .replace(
              `#include <roughnessmap_fragment>`,
              `#include <roughnessmap_fragment>
 roughnessFactor = mix(roughnessFactor, 0.75, texture2D(uRuts, vMapUv).a);`,
            )));
      };
      let p = new I(e, f);
      return ((p.receiveShadow = !0), p);
    })(a);
  let p = document.createElement(`canvas`);
  p.width = p.height = 256;
  let m = p.getContext(`2d`),
    h = m.createImageData(256, 256),
    g = _w(7);
  for (let e = 0; e < 65536; e++) {
    let t = (170 + g() * 85) | 0;
    h.data.set([t, t, t, 255], e * 4);
  }
  m.putImageData(h, 0, 0);
  let _ = new ou(p);
  ((_.wrapS = _.wrapT = ta), (_.colorSpace = vt), (_.anisotropy = 4));
  let v = new I(a, new L({ vertexColors: !0, map: _, roughness: 1, metalness: 0 }));
  return ((v.receiveShadow = !0), v);
})();
raceScene.add(terrainMesh);
// Olszyna: liczba widocznych kałuż i plam błota w danej pogodzie jak w plbsz.
if (classicPhysics)
  for (const [key, [puddles, mud]] of Object.entries(classicPuddles))
    if (weatherProfiles[key]) Object.assign(weatherProfiles[key], { puddles, mud });
var wetZones = (function (e, t) {
    let n = (function (e) {
        let t = 77;
        return () => {
          t = (t + 0x6d2b79f5) >>> 0;
          let e = t;
          return (
            (e = Math.imul(e ^ (e >>> 15), e | 1)),
            (((e ^= e + Math.imul(e ^ (e >>> 7), e | 61)) ^ (e >>> 14)) >>> 0) / 4294967296
          );
        };
      })(77),
      // Olszyna: kałuże i błoto dokładnie jak w plbsz. Pozostałe tory: kałuże w nieckach terenu.
      r = classicPhysics
        ? (e.data.zones ? e.data.zones.map((z) => ({ ...z, visible: true })) : classicZones(e, routeSamples))
        : terrainPuddles(e);
    // Błoto na torach ziemnych nie może przykrywać wyznaczonej tafli.
    if(!isJelenie && !classicPhysics)for(let k=0;k<14;k++){
      const index=60+Math.floor(((k+.15+n()*.7)/14)*(routeSamples-140));
      const p=e.pointAt(index),v=e.tangentAt(index),off=(n()-.5)*5;
      const cx=p.x-v.z*off,cz=p.z+v.x*off;
      if(r.some(zone=>zone.type==="puddle" && (zone.cx-cx)**2+(zone.cz-cz)**2<100))continue;
      r.push({type:"mud",cx,cz,rx:3+n()*3,rz:3+n()*2.6,tx:v.x,tz:v.z,ph:n()*6.28,order:k,visible:true});
    }
    let a = new L({
      color: 3950415,
      roughness: 0.03,
      metalness: 0.1,
      transparent: !0,
      opacity: 0.82,
      alphaMap: vC(!0),
      depthWrite: !1,
      polygonOffset: !0,
      polygonOffsetFactor: -3,
      envMapIntensity: 1.6,
    });
    a.userData.noDirt = !0;
    let o = new L({
      color: 1839882,
      roughness: 0.3,
      metalness: 0,
      transparent: !0,
      opacity: 0.95,
      alphaMap: vC(!1),
      depthWrite: !1,
      polygonOffset: !0,
      polygonOffsetFactor: -2,
    });
    for (let n of r) {
      let r = [],
        i = [],
        s = [];
      if(n.type==="puddle" && n.position){
        r=n.position;i=n.uv;s=n.index;
      }else{
        for (let t = 0; t <= 5; t++)
          for (let a = 0; a <= 28; a++) {
            let o = (a / 28) * Math.PI * 2,
              s = t / 5,
              c = 1 + 0.16 * Math.sin(3 * o + n.ph) + 0.09 * Math.sin(5 * o + n.ph * 1.7),
              l = Math.cos(o) * n.rx * s * c,
              u = Math.sin(o) * n.rz * s * c,
              d = n.cx + l * n.tx - u * n.tz,
              f = n.cz + l * n.tz + u * n.tx;
            (r.push(d, e.heightTri(d, f) + (n.type === `puddle` ? 0.07 : 0.06), f),
              i.push(0.5 + 0.5 * s * Math.cos(o), 0.5 + 0.5 * s * Math.sin(o)));
          }
        for (let e = 0; e < 5; e++)
          for (let t = 0; t < 28; t++) {
            let n = e * 29 + t,
              r = n + 1,
              i = n + 28 + 1,
              a = i + 1;
            s.push(n, r, i, r, a, i);
          }
      }
      let c = new es();
      (c.setAttribute(`position`, new po(r, 3)),
        c.setAttribute(`uv`, new po(i, 2)),
        c.setIndex(s),
        c.computeVertexNormals());
      let l = new I(c, n.type === `puddle` ? a : o);
      ((l.receiveShadow = !0), (l.renderOrder = 2), t.add(l), (n.mesh = l));
    }
    return {
      zones: r,
      matPuddle: a,
      matMud: o,
      apply(e, t) {
        for (let n of r)
          ((n.visible = n.order < (n.type === `puddle` ? e : t)), (n.mesh.visible = n.visible));
      },
      zoneAt(e, t) {
        for (let n of r) {
          if (!n.visible) continue;
          if(n.type==="puddle" && n.depthAt){
            const depth=n.depthAt(e,t);
            if(depth>0)return {type:n.type,depth};
            continue;
          }
          let r = e - n.cx,
            i = t - n.cz;
          if (r * r + i * i > (Math.max(n.rx, n.rz) * 1.3) ** 2) continue;
          let a = r * n.tx + i * n.tz,
            o = -r * n.tz + i * n.tx,
            s = (a / n.rx) ** 2 + (o / n.rz) ** 2;
          if (s < 0.85) return { type: n.type, depth: Math.min(1, 1.6 * (1 - Math.sqrt(s))) };
        }
        return null;
      },
    };
  })(raceTrack, raceScene),
  dT = [];
function fT(e, t, n, r = 30) {
  let i = Math.round(r / raceTrack.spacing),
    a = 1e9;
  for (let r = 0; r < routeSamples; r += 2) {
    let o = Math.abs(r - n);
    if (Math.min(o, routeSamples - o) < i) continue;
    let s = raceTrack.P[r],
      c = (s.x - e) ** 2 + (s.z - t) ** 2;
    c < a && (a = c);
  }
  return Math.sqrt(a);
}
((function () {
  let e = _w(1234),
    t = new _r(),
    n = new xn(),
    r = new P(),
    i = new P(),
    a = new ei(),
    o = (t, n, r, i, a) => {
      let o = 0,
        s = 0;
      for (; o < t && s++ < t * 40;) {
        let t = (e() * 2 - 1) * i,
          s = (e() * 2 - 1) * i,
          c = raceTrack.distAt(t, s);
        c < n || c > r || a(o++, t, raceTrack.heightAt(t, s), s);
      }
      return o;
    },
    s = [],
    c = [],
    l = [],
    u = [],
    d = Sw ? (vw ? 1e3 : 1600) : 900,
    f = 0;
  for (; !raceTrack.data.trees && s.length < d && f++ < d * 60;) {
    let t = (e() * 2 - 1) * (highDetail ? mapHalf-16:isO2 ? 253:205),
      n = (e() * 2 - 1) * (highDetail ? mapHalf-16:isO2 ? 253:205);
    if (raceTrack.distAt(t, n) < roadHalfWidth + (Sw ? 3 : 5.5)) continue;
    let r = Sw ? Sw(t, n) : 1;
    if (!r && !(Sw && e() < 0.004)) continue;
    let i = Sw && (!Sw(t + 6, n) || !Sw(t - 6, n) || !Sw(t, n + 6) || !Sw(t, n - 6)),
      a = 0.8 + e() * 0.5,
      o = raceTrack.heightAt(t, n) - 0.15;
    (s.push({ x: t, y: o, z: n, s: a, kind: !r || (i && e() < 0.5) || e() < 0.12 ? `birch` : `pine` }),
      dT.push({ type: `tree`, x: t, y: o, z: n, r: 0.22 * a, h: 3 * a }));
  }
  for (f = 0; !raceTrack.data.trees && c.length < (Sw ? 700 : 300) && f++ < 4e4;) {
    let t = (e() * 2 - 1) * (highDetail ? mapHalf-16:isO2 ? 253:205),
      n = (e() * 2 - 1) * (highDetail ? mapHalf-16:isO2 ? 253:205);
    if (raceTrack.distAt(t, n) < roadHalfWidth + 2.5) continue;
    let r = Sw ? Sw(t, n) : 0,
      i = Sw ? Sw(t + 8, n) || Sw(t - 8, n) || Sw(t, n + 8) || Sw(t, n - 8) : 1;
    r || (!i && e() > 0.05) || c.push({ x: t, y: raceTrack.heightAt(t, n) - 0.1, z: n, s: 0.7 + e() * 0.8 });
  }
  if (raceTrack.data.trees) {
    // Położenie i wysokości koron z pomiarów — chmura punktów lub różnica NMPT i NMT.
    for(const [x,z,height] of raceTrack.data.trees) {
      const y = raceTrack.heightAt(x,z) - 0.1, near = raceTrack.distAt(x,z);
      if (near < roadHalfWidth + (isJelenie ? 2.45 : 1.8) || onSlab(x,z)) continue;
      if (height < 4.2) {
        c.push({x,y,z,s:height/1.94});
        continue;
      }
      const kind = e() < (highDetail ? .74 : isRadom ? .53 : isO2 ? .77 : .91) ? "birch" : "pine";
      const size = Math.min(1.86, Math.max(.63,height/9.3*(.93+.26*e())));
      s.push({x,y,z,s:size,kind,height});
      dT.push({type:"tree",x,y,z,r:(kind==="birch" ? .16 : .23)*size,h:Math.max(3,.58*height)});
    }
  }
  for (f = 0; l.length < (vw ? 900 : 2200) && f++ < 6e4;) {
    let t = (e() * 2 - 1) * (highDetail ? mapHalf-16:isO2 ? 253:205),
      n = (e() * 2 - 1) * (highDetail ? mapHalf-16:isO2 ? 253:205);
    raceTrack.distAt(t, n) < roadHalfWidth + 1.5 ||
      (Sw && !Sw(t, n)) ||
      l.push({ x: t, y: raceTrack.heightAt(t, n), z: n, s: 0.6 + e() * 0.7 });
  }
  let p = highDetail ? (vw ? 7600 : 25000) : vw ? 14e3 : 5e4;
  for (f = 0; u.length < p && f++ < p * 8;) {
    let t = e() < 0.65,
      n = Math.floor(e() * routeSamples),
      r = raceTrack.P[n],
      i = t ? r.x + (e() * 2 - 1) * 40 : (e() * 2 - 1) * (highDetail ? mapHalf-16:isO2 ? 253:205),
      a = t ? r.z + (e() * 2 - 1) * 40 : (e() * 2 - 1) * (highDetail ? mapHalf-16:isO2 ? 253:205);
    (isDakar && (a < -155 || a > Math.max(49, 69 + i*.31))) ||
      (isMX && a < -166) ||
      (isRadom && xw && xw(i,a).r > .255) ||
      (isJelenie && (onSlab(i,a) || (xw && xw(i,a).r>.345))) ||
      (isKlapowo && (inPond(i,a) || (xw && xw(i,a).r>.29))) ||
      (isLask && ((xw && xw(i,a).r > .27) || (a>0 && i>4))) ||
      Math.abs(i) > (highDetail ? mapHalf-17:isMX ? 248:isO2 ? 258:210) ||
      Math.abs(a) > (highDetail ? mapHalf-17:isMX ? 248:isO2 ? 258:210) ||
      raceTrack.distAt(i, a) < roadHalfWidth + 0.7 ||
      (Sw && Sw(i, a) && e() < 0.85) ||
      u.push({ x: i, y: raceTrack.heightAt(i, a) - 0.03, z: a, s: 0.8 + e() * 0.6 });
  }
  cw(raceScene, { trees: s, bushes: c, ferns: l, grass: u, colorAt: xw });
  let m = new sd(1, 1),
    h = raceTrack.data.trees ? 0 : Sw ? 70 : 260,
    g = new il(m, new L({ color: 8749679, roughness: 1, flatShading: !0 }), h);
  ((g.count = o(h, roadHalfWidth + 2.5, 70, 195, (o, s, c, l) => {
    let u = 0.4 + e() ** 2 * 1.8;
    (a.set(e() * 3, e() * 6, e() * 3),
      n.setFromEuler(a),
      t.compose(i.set(s, c + u * 0.25, l), n, r.set(u * (1 + e() * 0.5), u * 0.7, u)),
      g.setMatrixAt(o, t),
      u > 0.6 && dT.push({ type: `rock`, x: s, y: c + u * 0.1, z: l, r: u * 0.75 }));
  })),
    (g.castShadow = !0),
    (g.receiveShadow = !0),
    raceScene.add(g));
})(),
  (function () {
    let e = roadHalfWidth + 0.9,
      t = Math.floor(raceTrack.length / 5),
      n = document.createElement(`canvas`);
    ((n.width = 64), (n.height = 8));
    let r = n.getContext(`2d`);
    for (let e = 0; e < 8; e++) ((r.fillStyle = e % 2 ? `#f4f4f4` : `#d81e1e`), r.fillRect(e * 8, 0, 8, 8));
    let i = new ou(n);
    ((i.wrapS = ta), (i.colorSpace = vt));
    let a = [],
      o = [],
      s = [],
      c = [];
    for (let n of [1, -1]) {
      let r = null,
        i = 0;
      for (let l = 0; l <= t; l++) {
        let t = Math.round((l * 5) / raceTrack.spacing) % routeSamples,
          u = raceTrack.P[t],
          d = raceTrack.T[t],
          f = u.x + d.z * e * n,
          p = u.z - d.x * e * n,
          m = Math.min(t, routeSamples - t) * raceTrack.spacing < 6,
          h = raceTrack.craters.some((e) => Math.hypot(f - e.x, p - e.z) < e.r * 1.6);
        if (!(
          !m &&
          !h &&
          fT(f, p, t) > roadHalfWidth + 1.2 &&
          raceTrack.distAt(f, p) > roadHalfWidth + 0.5
        )) {
          r = null;
          continue;
        }
        let g = raceTrack.heightAt(f, p);
        if ((a.push([f, g, p]), r)) {
          let e = Math.hypot(f - r[0], p - r[2]);
          if (e < 12.5) {
            let t = o.length / 3;
            (o.push(
              r[0],
              r[1] + 0.85,
              r[2],
              f,
              g + 0.85,
              p,
              f,
              g + 0.85 - 0.07,
              p,
              r[0],
              r[1] + 0.85 - 0.07,
              r[2],
            ),
              s.push(i, 1, i + e, 1, i + e, 0, i, 0),
              (i += e),
              c.push(t, t + 1, t + 2, t, t + 2, t + 3));
          }
        }
        r = [f, g, p];
      }
    }
    let l = new es();
    (l.setAttribute(`position`, new po(o, 3)),
      l.setAttribute(`uv`, new po(s, 2)),
      l.setIndex(c),
      l.computeVertexNormals(),
      i.repeat.set(1.25, 1));
    let u = new I(l, new L({ map: i, side: 2, roughness: 0.6 }));
    raceScene.add(u);
    let d = new fu(0.03, 0.03, 0.95, 5);
    d.translate(0, 0.425, 0);
    let f = new il(d, new L({ color: 0xe8e2d0, roughness: 0.7 }), a.length),
      p = new _r();
    (a.forEach(([e, t, n], r) => {
      (p.makeTranslation(e, t, n), f.setMatrixAt(r, p));
    }),
      (f.castShadow = !0),
      raceScene.add(f));
  })());
var crowd = (() => {
  let e = _w(2027),
    t = [],
    n = [0xd81e1e, 2056144, 0xf2c21a, 2984510, 0xf4f4f0, 2237480, 0xe8731a, 9059e3, 3817284, 7317724],
    r = [0xf1c8a6, 0xe0ac86, 0xc68a64, 0x9a6a4a],
    i = 0,
    a = 0;
  for (; i < 34 && a++ < 4e3;) {
    let a = Math.floor(e() * routeSamples);
    if (e() < 0.25) a = (routeSamples + Math.floor((e() - 0.6) * 60)) % routeSamples;
    else if (raceTrack.curv[a] < 0.04 && e() < 0.6) continue;
    let o = raceTrack.P[a],
      s = raceTrack.T[a],
      c = e() < 0.5 ? 1 : -1,
      l = roadHalfWidth + 2.2 + e() * 5,
      u = o.x + s.z * l * c,
      d = o.z - s.x * l * c;
    if (
      raceTrack.distAt(u, d) < roadHalfWidth + 1.8 ||
      fT(u, d, a) < roadHalfWidth + 2.5 ||
      (Sw && Sw(u, d)) ||
      (isJelenie && onSlab(u,d)) ||
      (isKlapowo && inPond(u,d)) ||
      Math.abs(u) > (highDetail ? mapHalf-17:isO2 ? 248:200) ||
      Math.abs(d) > (highDetail ? mapHalf-17:isO2 ? 248:200)
    )
      continue;
    let f = 2 + Math.floor(e() * 5);
    for (let i = 0; i < f; i++) {
      let i = u + (e() - 0.5) * 3,
        a = d + (e() - 0.5) * 3;
      raceTrack.distAt(i, a) < roadHalfWidth + 1.6 ||
        t.push({
          x: i,
          z: a,
          y: raceTrack.heightAt(i, a),
          yaw: Math.atan2(o.x - i, o.z - a) + (e() - 0.5) * 0.6,
          s: 0.92 + e() * 0.16,
          shirt: n[Math.floor(e() * n.length)],
          pants: e() < 0.5 ? 2896960 : 4869946,
          skin: r[Math.floor(e() * r.length)],
          cheer: e() < 0.35,
          ph: e() * 6.28,
        });
    }
    i++;
  }
  let o = t.length,
    s = new uu(0.42, 0.62, 0.24);
  s.translate(0, 1.18, 0);
  let c = new uu(0.36, 0.86, 0.2);
  c.translate(0, 0.43, 0);
  let l = new dd(0.13, 10, 8);
  l.translate(0, 1.66, 0);
  let u = new uu(0.11, 0.6, 0.11);
  u.translate(0, -0.27, 0);
  let d = (e, t) => {
      let n = new il(e, new L({ color: 0xffffff, roughness: 0.85 }), t);
      return ((n.castShadow = !0), raceScene.add(n), n);
    },
    f = d(s, o),
    p = d(c, o),
    m = d(l, o),
    h = d(u, o * 2),
    g = new F();
  t.forEach((e, t) => {
    (f.setColorAt(t, g.setHex(e.shirt)),
      h.setColorAt(t * 2, g),
      h.setColorAt(t * 2 + 1, g),
      p.setColorAt(t, g.setHex(e.pants)),
      m.setColorAt(t, g.setHex(e.skin)));
  });
  let _ = new _r(),
    v = new _r(),
    y = new _r(),
    b = new _r(),
    x = new xn(),
    S = new P(),
    C = new P(),
    w = new P(0, 1, 0);
  function T(e) {
    t.forEach((t, n) => {
      let r = t.cheer ? Math.max(0, Math.sin(e * 7 + t.ph)) * 0.12 : 0;
      (x.setFromAxisAngle(w, t.yaw),
        _.compose(C.set(t.x, t.y + r, t.z), x, S.set(t.s, t.s, t.s)),
        f.setMatrixAt(n, _),
        p.setMatrixAt(n, _),
        m.setMatrixAt(n, _));
      for (let r of [1, -1]) {
        let i = t.cheer ? 2.6 + Math.sin(e * 7 + t.ph + r) * 0.4 : 0.15;
        (v.makeTranslation(r * 0.27, 1.45, 0).multiply(y.makeRotationZ(r * i)),
          h.setMatrixAt(n * 2 + (r > 0 ? 0 : 1), b.copy(_).multiply(v)));
      }
    });
    for (let e of [f, p, m, h]) e.instanceMatrix.needsUpdate = !0;
  }
  return (new P(1, 0, 0), T(0), { update: T, count: o });
})();
{
  let e = raceTrack.pointAt(0),
    t = raceTrack.tangentAt(0),
    n = new ld(roadHalfWidth * 2, 1.2, 56, 8),
    r = document.createElement(`canvas`);
  ((r.width = 256), (r.height = 32));
  let i = r.getContext(`2d`);
  for (let e = 0; e < 16; e++)
    for (let t = 0; t < 2; t++)
      ((i.fillStyle = (e + t) % 2 ? `#111` : (isMX||highDetail||isRadom||isO2 ? `#ffd939` : `#fff`)), i.fillRect(e * 16, t * 16, 16, 16));
  let a = new I(
    n,
    new gs({
      map: new ou(r),
      transparent: !0,
      opacity: 0.9,
      depthWrite: !1,
      polygonOffset: !0,
      polygonOffsetFactor: -2,
    }),
  );
  a.rotation.x = -Math.PI / 2;
  const stripe = n.attributes.position;
  for (let k = 0; k < stripe.count; k++) {
    const dx = stripe.getX(k),
      dz = -stripe.getY(k);
    stripe.setZ(k, raceTrack.heightAt(e.x + dx * t.z + dz * t.x, e.z - dx * t.x + dz * t.z) - e.y + 0.021);
  }
  stripe.needsUpdate = true;
  let o = new bi();
  (o.add(a), (o.rotation.y = Math.atan2(t.x, t.z)), o.position.set(e.x, e.y, e.z), raceScene.add(o));
  let s = new L({ color: isOlszyna ? 0xd9531e : 0x343a3d, roughness: 0.6 }),
    c = Math.atan2(t.x, t.z),
    l = new bi();
  for (let sign of [-1, 1]) {
    const off = sign * (roadHalfWidth + (isRadom ? 2.6 : 1.2)),
      base = raceTrack.heightAt(e.x + t.z * off, e.z - t.x * off) - e.y - 0.18;
    const post = new I(new uu(0.5, 6 - base, 0.5), s);
    post.position.set(off, 3 + base / 2, 0);
    post.castShadow = true;
    l.add(post);
  }
  let u = new I(new uu((roadHalfWidth + (isRadom ? 2.6 : 1.2)) * 2 + 0.5, 0.9, 0.5), s);
  ((u.position.y = 6),
    (u.castShadow = !0),
    l.add(u),
    l.position.set(e.x, raceTrack.heightAt(e.x, e.z), e.z),
    (l.rotation.y = c),
    raceScene.add(l));
}
// Tablice, brama i opony oznaczają wybrany wariant trasy. Detale umowne.
if (isDakar || isMX || highDetail || isRadom || isO2) {
  const panel=(width,height,paint)=>{
    const canvas=document.createElement("canvas");
    canvas.width=width;canvas.height=height;
    paint(canvas.getContext("2d"));
    const map=new ou(canvas);map.colorSpace=vt;map.anisotropy=4;
    return new gs({map, toneMapped:false});
  };
  const ban=panel(1800,192,ctx=>{
    ctx.fillStyle="#151d22";ctx.fillRect(0,0,1800,192);
    ctx.fillStyle="#ff8035";ctx.fillRect(0,0,1800,8);ctx.fillRect(0,184,1800,8);
    for(const side of [0,1]){
      ctx.save();ctx.translate(side?1800:0,0);ctx.scale(side?-1:1,1);
      for(let j=0;j<4;j++)for(let k=0;k<6;k++){
        ctx.fillStyle=(j+k)%2===0?"#f3eddd":"#1d2527";
        ctx.fillRect(4+k*44,8+j*44,44,44);
      }
      ctx.transform(1,0,-.28,1,0,0);
      for(let i=0;i<3;i++){ctx.fillStyle=["#8a3920","#e9551f","#ff963b"][i];ctx.fillRect(349+i*47,22,32,148)}
      ctx.restore();
    }
    ctx.font="italic 900 126px Arial";ctx.textAlign="center";
    if(isO2) {
      ctx.font="italic 900 106px Arial";
      ctx.fillStyle="#fff6e8";ctx.fillText("OLSZYNA",709,117,450);
      ctx.fillStyle="#ff903f";ctx.fillText("MOTOPARK II",1128,117,390);
      ctx.font="bold 36px Arial";ctx.fillStyle="#ffda40";
      ctx.fillText("S T A R T   /   M E T A      ·      2 0 1 7",900,163);
    }else if(isJelenie) {
      ctx.font="italic 900 117px Arial";
      ctx.fillStyle="#fff6e8";ctx.fillText("JELENIE",693,117,466);
      ctx.fillStyle="#ff9745";ctx.fillText("WRAKI",1124,117,390);
      ctx.font="bold 34px Arial";ctx.fillStyle="#ffda40";
      ctx.fillText(baseKey==="jelenie24"?"J E L E N I A   G Ó R A    /    2 0 2 4":"J E L E N I A   G Ó R A    /    2 0 2 5",900,163);
    }else if(isKlapowo) {
      ctx.font="italic 900 106px Arial";
      ctx.fillStyle="#fff6e8";ctx.fillText("WYLEWISKO",717,117,496);
      ctx.fillStyle="#ff9745";ctx.fillText("KLAPOWO",1191,117,392);
      ctx.font="bold 34px Arial";ctx.fillStyle="#ffda40";
      ctx.fillText("S T A R T    /    M E T A",900,163);
    }else if(isLask) {
      ctx.font="italic 900 110px Arial";ctx.fillStyle="#fff6e8";ctx.fillText("WRAK RACE",800,117,612);
      ctx.fillStyle="#ff9745";ctx.fillText("ŁASK",1256,117,245);
      ctx.font="bold 34px Arial";ctx.fillStyle="#ffda40";
      ctx.fillText("T O R F I A N K A     /     S T A R T   •   M E T A",900,163);
    }else if(isRadom) {
      ctx.font="italic 900 126px Arial";ctx.fillStyle="#fff6e8";ctx.fillText("RADOM",900,123,740);
      ctx.font="bold 37px Arial";ctx.fillStyle="#ffdb4a";ctx.fillText("M E T A    /    P O M I A R    C Z A S U",900,171);
    }else if(isMX) {
      ctx.fillStyle="#ff9346";ctx.fillText("MX",592,123,199);
      ctx.fillStyle="#fff6e8";ctx.fillText("STANISŁAWKA",1007,123,620);
      ctx.font="bold 39px Arial";ctx.fillStyle="#ffda40";ctx.fillText("M E T A    /    2 0 1 4",900,170);
    }else{
      ctx.fillStyle="#ff863c";ctx.fillText("DAKAR",689,121,411);
      ctx.fillStyle="#fff6e8";ctx.fillText("DRIFT",1100,121,386);
      ctx.font="bold 38px Arial";ctx.fillText("R U D A   Ś L Ą S K A",900,168);
    }
  });
  const first=raceTrack.pointAt(0), facing=raceTrack.tangentAt(0);
  const gantry=new bi();
  gantry.rotation.y=Math.atan2(facing.x,facing.z);
  gantry.position.copy(first);raceScene.add(gantry);
  for(const sign of [-1,1]){
    const face=new I(new ld(2*roadHalfWidth+(isRadom ? 5.76 : 2.96),1.10),ban);
    face.rotation.y=sign<0?Math.PI:0;face.position.set(0,6,.26*sign);
    gantry.add(face);
  }
  const chevrons=[-1,1].map(turn=>panel(512,224,ctx=>{
    ctx.fillStyle="#ffedcd";ctx.fillRect(0,0,512,224);
    ctx.fillStyle="#191e20";ctx.fillRect(5,5,502,214);
    ctx.fillStyle=isO2?"#ffcd42":"#ff8036";
    if(turn<0){ctx.translate(512,0);ctx.scale(-1,1)}
    for(let i=0;i<3;i++){
      const left=i*160+22;
      ctx.beginPath();ctx.moveTo(left,17);ctx.lineTo(left+68,17);ctx.lineTo(left+148,112);ctx.lineTo(left+68,207);ctx.lineTo(left,207);ctx.lineTo(left+79,112);ctx.closePath();ctx.fill();
    }
  }));
  if(isMX || highDetail || isRadom || isO2){
    // Po obu stronach wjazdu przebieg pętli sygnalizują kierunkowe strzałki na nawierzchni.
    const arrow=panel(256,256,ctx=>{
      ctx.fillStyle=sideStart && raceTrack.approach?"#60c8ff":"#ffdd4c";ctx.strokeStyle="#372a1d";ctx.lineWidth=9;
      ctx.beginPath();ctx.moveTo(128,12);ctx.lineTo(239,126);ctx.lineTo(169,126);
      ctx.lineTo(169,234);ctx.lineTo(87,234);ctx.lineTo(87,126);ctx.lineTo(17,126);
      ctx.closePath();ctx.stroke();ctx.fill();
    });
    arrow.transparent=true;arrow.depthWrite=false;arrow.polygonOffset=true;arrow.polygonOffsetFactor=-3;
    const startLane=sideStart && raceTrack.approach;
    for(const k of (startLane?[-startLane.steps+9,-16]:highDetail?[10,24,routeSamples-11]:isO2?[8,20,routeSamples-13]:isRadom?[8,17,28,routeSamples-15]:[10,18,29,routeSamples-16])){
      const road=startLane||raceTrack,p=road.pointAt(k),t=road.tangentAt(k),geom=new ld(2.15,3.8,10,20);
      const positions=geom.attributes.position;
      for(let j=0;j<positions.count;j++){
        const dx=positions.getX(j),dz=-positions.getY(j);
        positions.setZ(j,raceTrack.heightAt(p.x-dx*t.z-dz*t.x,p.z+dx*t.x-dz*t.z)-p.y+.042);
      }
      const plane=new I(geom,arrow),anchor=new bi();
      plane.rotation.x=-Math.PI/2;
      anchor.rotation.y=Math.atan2(-t.x,-t.z);
      anchor.position.copy(p);anchor.add(plane);raceScene.add(anchor);
    }
  }
  if (isRadom) {
    // Miejsca na placu, po dwie pozycje w każdym rzędzie. Strona wjazdu zależy od kierunku.
    const lane=raceTrack.approach, chalk=new gs({color:0xf5ebce,transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});
    for(let row=0; row<5;row++){
      const index=radomGridIndex(row), p=lane.pointAt(index), v=lane.tangentAt(index);
      for(const side of [-1,1]){
        for(const [across,along,w,h] of [[0,2.1,2.42,.15],[1.14,1.68,.14,.81],[-1.14,1.68,.14,.81]]){
          const x=p.x+(1.47*side+across)*v.z+along*v.x, z=p.z-(1.47*side+across)*v.x+along*v.z;
          const anchor=new bi(), geom=new ld(w,h,6,2), attr=geom.attributes.position, plane=new I(geom,chalk);
          for(let j=0;j<attr.count;j++){
            const a=attr.getX(j), b=-attr.getY(j);
            attr.setZ(j,raceTrack.heightAt(x+a*v.z+b*v.x,z-a*v.x+b*v.z)+.032);
          }
          anchor.position.set(x,0,z);anchor.rotation.y=Math.atan2(v.x,v.z);
          plane.rotation.x=-Math.PI/2;anchor.add(plane);raceScene.add(anchor);
        }
      }
    }
  }
  if(sideStart && raceTrack.approach){
    const lane=raceTrack.approach, pt=lane.chain[0], t=lane.tangentAt(-lane.steps);
    const blue=new gs({color:0x42baff,side:2,polygonOffset:true,polygonOffsetFactor:-3});
    for(const side of [-1,1]){
      const x=pt.x+side*3.35*t.z,z=pt.z-side*3.35*t.x;
      const marker=new I(new uu(.15,1.3,.15),blue);
      marker.position.set(x,raceTrack.heightAt(x,z)+.65,z);raceScene.add(marker);
    }
  }
  const rubber=[],posts=[];
  function stack(x,z,stripe){
    if (raceTrack.distAt(x,z)<roadHalfWidth+.4)return;
    const floor=raceTrack.heightAt(x,z);
    for(let k=0;k<3;k++){
      rubber.push([x,floor+.09+.218*k,z,stripe&&k===1?0xe8dfce:0x222326]);
    }
    rubber.push([x,floor+.642,z,0x0d1010,.54]);
  }
  // Rozdzielenie sąsiednich pasów na prostej startowej.
  if(isDakar) for(let n=-29;n<=27;n++){
    const p=raceTrack.pointAt(n),t=raceTrack.tangentAt(n);
    const gap=fT(p.x,p.z,(n+routeSamples)%routeSamples);
    if(gap>16.5||gap<8.5)continue;
    for(const o of [0,.5]){
      const side=reverseMode?-1:1;
      const x=p.x+t.x*o*raceTrack.spacing-t.z*gap*.5*side,z=p.z+t.z*o*raceTrack.spacing+t.x*gap*.5*side;
      stack(x,z,Math.abs(n)%4<2);
    }
  }
  if(isKlapowo){
    // Wskaż główny przejazd na rozjazdach przy stawie i przy starej pętli.
    for(const [x0,z0,x1,z1] of raceTrack.data.dividers){
      const count=Math.ceil(Math.hypot(x1-x0,z1-z0)/.79);
      for(let j=0;j<=count;j++)stack(x0+(x1-x0)*j/count,z0+(z1-z0)*j/count,j%4<2);
    }
  }
  if(isLask){
    // Wąski pas pośrodku równoległych odnóg i beczki opon na łukach.
    for(let k=0;k<routeSamples;k+=4){
      const p=raceTrack.P[k], t=raceTrack.T[k], off=roadHalfWidth+.85;
      if(p.z > -60 || p.z < -119)continue;
      if(p.x>19 || p.x<-10)continue;
      for(const sign of [-1,1]){
        const x=p.x+t.z*off*sign,z=p.z-t.x*off*sign;
        if(fT(x,z,k)>10 || fT(x,z,k)<roadHalfWidth+.75)continue;
        if(x<p.x)continue;
        stack(x,z,(k%8)===0);
      }
    }
  }
  if(!isJelenie && (isDakar || isO2 || highDetail))for(const sign of [-1,1]){
    for(let j=-1;j<=1;j++){
      const offset=sign*(roadHalfWidth+1.23);
      stack(first.x+offset*facing.z+facing.x*.78*j,first.z-offset*facing.x+facing.z*.78*j,true);
    }
  }
  // Pomiar zmiany kierunku na łuku decyduje o stronie ustawienia strzałek.
  let previous=-50;
  for(let i=30;i<routeSamples-35;i++){
    const curve=raceTrack.curvAt(i);
    if(i-previous<34||curve<.038||curve<raceTrack.curvAt(i-1)||curve<raceTrack.curvAt(i+1))continue;
    const a=raceTrack.tangentAt(i-7),b=raceTrack.tangentAt(i+7);
    const turn=Math.sign(a.x*b.z-a.z*b.x);
    const p=raceTrack.pointAt(i),t=raceTrack.tangentAt(i),offset=turn*(roadHalfWidth+1.58);
    const x=p.x+offset*t.z,z=p.z-offset*t.x;
    if(fT(x,z,i)<5.4 || raceTrack.distAt(x,z)<roadHalfWidth+.85)continue;
    previous=i;
    const y=raceTrack.heightAt(x,z),from=raceTrack.pointAt(i-14);
    const board=new I(new ld(2.4,1.05),chevrons[turn>0?1:0]);
    board.position.set(x,y+1.64,z);board.rotation.y=Math.atan2(from.x-x,from.z-z);raceScene.add(board);
    posts.push([x,y+.72,z]);
    if(isDakar || (highDetail && !isJelenie && curve>.045) || ((isRadom || isO2) && curve>.063))for(let k=-3;k<=3;k++)stack(x+t.x*k*.8,z+t.z*k*.8,k%2===0);
  }
  const poles=new il(new uu(.09,1.76,.09),new L({color:0x96928a}),posts.length);
  const tires=new il(new fu(.385,.39,.206,16),new L({roughness:.92}),rubber.length);
  const mat=new _r(),col=new F();
  posts.forEach(([x,y,z],i)=>poles.setMatrixAt(i,mat.makeTranslation(x,y,z)));
  rubber.forEach(([x,y,z,c,size=1],i)=>{
    tires.setMatrixAt(i,mat.makeScale(size,size<1?.18:1,size).setPosition(x,y,z));
    tires.setColorAt(i,col.setHex(c));
  });
  tires.castShadow=tires.receiveShadow=true;
  raceScene.add(tires,poles);
}

var physicsWorld = new Cx.World({ x: 0, y: -9.81, z: 0 });
physicsWorld.timestep = 1 / 60;
var terrainCollider = physicsWorld.createCollider(
    Cx.ColliderDesc.heightfield(gridCells, gridCells, raceTrack.heightsRapier, {
      x: raceTrack.data.size,
      y: 1,
      z: raceTrack.data.size,
    }).setFriction(1),
  ),
  gT = new Map([[terrainCollider.handle, `ground`]]);
for (let e of dT) {
  let t =
    e.type === `tree`
      ? Cx.ColliderDesc.cylinder(e.h / 2, e.r).setTranslation(e.x, e.y + e.h / 2, e.z)
      : Cx.ColliderDesc.ball(e.r).setTranslation(e.x, e.y, e.z);
  gT.set(physicsWorld.createCollider(t.setFriction(0.6).setRestitution(0.1)).handle, e.type);
}
if(isJelenie)installWalls(raceTrack,raceScene,Cx,physicsWorld,gT,surface);
var _T = new Cx.EventQueue(!0);
// Zabudowa przy torze w Rudzie Śląskiej. Punkty na ortofotomapie z 2015 r.
// Wymiary rzutów i położenie w pikselach, wymiary detali w metrach.
// Wysokości hal według mediany punktów klasy 6 skanu ISOK (2012) nad NMT
// w promieniu ok. 4,5 m od środka rzutu. Podziały fasad są umowne.
function buildIndustry() {
  const parts = [], cylinders = [];
  const axis = new P(0, 1, 0), pos = new P(), scale = new P();
  const matrix = new _r(), rotation = new xn();
  const trim = 0x455158, windowBlue = 0x476170, zinc = 0xbec5c3;
  const pale = 0xd5cfbf, ochre = 0xc3ac86, brick = 0xac745c;
  // Współrzędne lokalne wzdłuż i w poprzek fasady.
  function local(px, py, angle) {
    const x = (px - 506) / 2.2, z = (py - 550) / 2.2;
    const c = Math.cos(angle), s = Math.sin(angle);
    function at(u, v) {
      return [x + c * u + s * v, z - s * u + c * v];
    }
    // Poza skrajem mapy jest sztuczna skarpa. Nie podnosimy na niej dachów.
    const clamp = n => Math.max(-188, Math.min(188, n));
    function ground(u, v) {
      const [a, b] = at(u, v);
      return raceTrack.heightAt(clamp(a), clamp(b));
    }
    function part(u, y, v, w, h, d, color, solid = false, round = false) {
      const [a, b] = at(u, v);
      (round ? cylinders : parts).push([a, y, b, w, h, d, angle, color]);
      if (solid) {
        const shape = Cx.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
          .setTranslation(a, y, b).setRotation(rotation.setFromAxisAngle(axis, angle));
        gT.set(physicsWorld.createCollider(shape).handle, "building");
      }
    }
    return { ground, part };
  }
  function hall(px, py, width, depth, h, angle, wall, roof, style = "") {
    const { ground, part } = local(px, py, angle);
    const w = width / 2.2, d = depth / 2.2;
    const samples = [];
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        samples.push(ground(i * w / 4, j * d / 4));
    const bottom = Math.min(...samples) - 0.9;
    const base = samples.sort((a, b) => a - b)[12], top = base + h;
    part(0, (bottom + top) / 2, 0, w, top - bottom, d, wall, true);
    part(0, top, 0, w + 0.55, 0.48, d + 0.55, roof);
    part(0, top - 0.43, 0, w + 0.12, 0.38, d + 0.12, trim);
    // Rytm okien i bram na elewacjach widocznych z drogi.
    for (const side of [-1, 1]) {
      if (style === "factory" && side === -1) continue;
      const spans = Math.max(1, Math.round(w / 6));
      for (let i = 0; i < spans; i++) {
        const u = (i + 0.5 - spans / 2) * w / spans;
        const v = side * (d / 2 + 0.075), span = w / spans;
        const door = i % 4 === 1 && h >= 4.5;
        if (door) {
          part(u, base + 1.65, v, 3.95, 4.5, 0.18, trim);
          part(u, base + 1.6, v + side * 0.12, 3.55, 4.1, 0.09, 0x74858a);
          part(u, base + 4, v + side * 0.5, 4.35, 0.15, 1.4, zinc);
        }
        for (let floor = top - 2.15; floor > base + (door ? 4.8 : 1.4); floor -= 3.25) {
          part(u, floor, v, span * 0.81, 1.45, 0.17, windowBlue);
          part(u, floor, v + side * 0.09, 0.11, 1.48, 0.12, zinc);
        }
        part(u - span / 2, top - h / 2, v, 0.22, h, 0.23, zinc);
      }
      if (d >= 10) for (let i = -d / 2 + 3; i < d / 2 - 1; i += 5)
        part(side * (w / 2 + 0.06), top - 2.2, i, 0.16, 1.4, 3.5, windowBlue);
    }
    if (style === "factory") {
      // Dwa pasma czternastu rzędów świetlików dachowych.
      for (let i = 0; i < 14; i++) {
        const u = -w / 2 + 6.1 + 12.22 * i;
        for (const v of [-d / 4, d / 4]) {
          part(u, top + 0.74, v, 3.65, 1.15, d / 2 - 4.4, 0x74939d);
          part(u, top + 1.42, v, 3.99, 0.26, d / 2 - 4.12, 0xe7e6dc);
        }
      }
    } else if (w >= 14 && d >= 10) {
      for (let i = -w / 2 + 4; i < w / 2 - 2; i += 8) {
        part(i, top + 0.76, 0, 1.3, 1.15, 1.3, zinc, false, true);
        part(i, top + 1.37, 0, 1.56, 0.15, 1.56, trim, false, true);
      }
    }
  }
  // Duża hala na północ od pasa lasu, trafostacja i odbiorniki przy drodze.
  hall(842, 50, 393, 145, 14.4, 0.139, 0xabb5b5, 0x586165, "factory");
  hall(766, 222, 26, 25, 7.1, 0.139, ochre, 0x56595c);
  {
    const { ground, part } = local(746, 175, 0.139);
    for (const u of [-7, -1.5, 2.7, 5, 7.3, 9.6]) {
      const y = ground(u, 0);
      part(u, y + 1.2, 0, 1.55, 3.1, 5.5, trim, true);
      part(u, y + 3, 0, 1.48, 0.6, 5.35, zinc);
    }
  }
  // Zespół warsztatów po południowej stronie toru.
  for (const row of [
    [405, 698, 36, 41, 16.8, brick, 0x635f5d],
    [444, 712, 47, 42, 10.1, pale, 0x716966],
    [406, 782, 33, 82, 8.1, ochre, 0xb5b6b0],
    [524, 758, 52, 33, 7.3, pale, 0x787c7e],
    [569, 773, 39, 32, 5.2, pale, 0xe3e1d7],
    [605, 792, 22, 46, 3.3, ochre, 0x696d71],
    [637, 821, 32, 59, 3.7, brick, 0x7e6256],
    [740, 836, 68, 43, 12.3, pale, 0x706966],
    [802, 854, 53, 39, 3.8, ochre, 0x575955],
    [564, 860, 51, 30, 6.3, pale, 0x676f6a],
    [611, 875, 39, 26, 6.3, pale, 0x7c8889],
    [655, 891, 48, 25, 6.7, ochre, 0x666d6b],
    [746, 918, 109, 24, 2.9, pale, 0xc7c5ba],
    [523, 987, 30, 127, 14.8, pale, 0x676c6b],
    [594, 976, 47, 104, 2.4, brick, 0x735c55],
    [678, 1000, 93, 34, 5.2, pale, 0xb6b5b2],
    [370, 942, 33, 102, 12.9, pale, 0x99524f],
    [199, 817, 115, 59, 10, pale, 0xd8dedc],
    [158, 839, 68, 25, 10.5, pale, 0xe3e1d8],
  ]) {
    const [x, y, w, d, h, wall, roof] = row;
    hall(x, y, w, d, h, -0.317, wall, roof);
  }
  // Garaże przy wschodniej granicy mapy.
  for (const [px, py] of [[908, 976], [943, 996], [978, 1018]]) {
    const { ground, part } = local(px, py, -0.56);
    for (let i = -4; i <= 4; i++) {
      const v = i * 3.4, y = ground(0, v);
      part(0, y + 1.05, v, 10.6, 3.35, 3.4, pale, true);
      part(0, y + 2.82, v, 10.95, 0.22, 3.45, i % 3 ? 0x676b70 : 0x998075);
      part(-5.32, y + 1.08, v, 0.16, 2.57, 2.8, i % 2 ? trim : 0x76504a);
    }
  }
  // Jeden zestaw instancji na typ bryły zamiast osobnych wywołań dla okien, bram itd.
  function batch(geometry, objects) {
    if (!objects.length) return;
    const mesh = new il(geometry, new L({ roughness: 0.84, metalness: 0.06 }), objects.length);
    const paint = new F();
    objects.forEach(([x, y, z, w, h, d, angle, color], i) => {
      matrix.compose(pos.set(x, y, z), rotation.setFromAxisAngle(axis, angle), scale.set(w, h, d));
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, paint.setHex(color));
    });
    mesh.name = "Dakar · zabudowa przemysłowa";
    mesh.castShadow = mesh.receiveShadow = true;
    raceScene.add(mesh);
  }
  batch(new uu(1, 1, 1), parts);
  batch(new fu(0.5, 0.5, 1, 10), cylinders);
}

if(isDakar) buildIndustry();
// Gospodarstwa widoczne od strony wyjazdu MX. Współrzędne w metrach, oś Z na południe.
function buildFarms(){
  const parts=[], rot=new xn(), pos=new P(), size=new P(), mat=new _r(), color=new F();
  const roofs=[0x8b4140,0x6a7479,0x514b49,0x889197,0x70473c];
  const walls=[0xd8ccb0,0xe7d5b9,0xd1c7b1,0xc0ad8e,0xbe8f72];
  const Y=new P(0,1,0), X=new P(1,0,0);
  function block(x,y,z,w,h,d,yaw,pitch,tint){
    const q=new xn().setFromAxisAngle(Y,yaw).multiply(new xn().setFromAxisAngle(X,pitch));
    parts.push([x,y,z,w,h,d,q,tint]);
  }
  mxRoute.farm.forEach(([x,z,width,depth,angle,peak],k)=>{
    const yaw=-angle*Math.PI/180, sin=Math.sin(yaw), cos=Math.cos(yaw);
    const at=(u,v)=>[x+cos*u+sin*v,z-sin*u+cos*v];
    const floor=raceTrack.heightAt(x,z), ridge=floor+peak, rise=Math.min(peak*.36,depth*.23), eave=ridge-rise;
    const base=Math.min(...[-1,1].flatMap(a=>[-1,1].map(b=>raceTrack.heightAt(...at(a*width/2,b*depth/2)))))-.45;
    const paint=walls[k%walls.length];
    const part=(u,y,v,w,h,d,tint,pitch=0)=>{
      const [px,pz]=at(u,v);
      block(px,y,pz,w,h,d,yaw,pitch,tint);
    }
    part(0,(base+eave)/2,0,width,eave-base,depth,paint);
    const roofPitch=Math.atan2(rise,depth/2), distance=Math.hypot(depth/2,rise);
    for(let i=0;i<6;i++)part(0,eave+rise*(i+.48)/6,0,width-.05,rise/6+.04,depth*(1-i/6),paint);
    for(const sign of [-1,1]){
      part(0,eave+rise/2,sign*depth/4,width+.65,.21,distance+.65,roofs[k%roofs.length],sign*roofPitch);
      const n=Math.max(2,Math.floor(width/3.5));
      for(let j=0;j<n;j++){
        const u=(j+.5-n/2)*width/n, v=sign*(depth/2+.065);
        if(j===0){
          part(u,floor+1.18,v,Math.min(width/n*.87,2.7),2.44,.14,0x514b3d);
        }else{
          part(u,floor+1.86,v,1.56,1.52,.11,0xf2eee3);
          part(u,floor+1.86,v+sign*.08,1.34,1.28,.08,0x435869);
          part(u,floor+1.86,v+sign*.14,.06,1.33,.06,0xf9eed6);
        }
      }
    }
    if(k%3===0)part(-width*.22,ridge-.12,depth*.12,.7,2.5,.76,0x7d4739);
    const col=Cx.ColliderDesc.cuboid(width/2,(ridge-base)/2,depth/2).setTranslation(x,(ridge+base)/2,z).setRotation(rot.setFromAxisAngle(Y,yaw));
    gT.set(physicsWorld.createCollider(col).handle,"building");
  });
  const lane=raceTrack.approach;
  // Niebieskie znaczniki dojazdu z pola startowego. Czerwone proporce przy połączeniu z pętlą.
  for(const side of [-1,1]) {
    const gap=Math.max(4,Math.round(4.5/raceTrack.spacing));
    for(let i=-lane.steps+1;i < -5;i+=gap){
      const p=lane.pointAt(i),t=lane.tangentAt(i),off=side*(roadHalfWidth+.85);
      const x=p.x+t.z*off,z=p.z-t.x*off,y=raceTrack.heightAt(x,z);
      if(raceTrack.distAt(x,z)<roadHalfWidth+.32)continue;
      const yaw=Math.atan2(t.x,t.z);
      block(x,y+.51,z,.09,1.2,.09,yaw,0,0xe3dbc9);
      block(x,y+.85,z,.13,.43,.13,yaw,0,0x137cb8);
      if(i<-lane.steps+2||i>-13){
        block(x,y+1.8,z,.055,3.8,.055,yaw,0,0x5d645e);
        block(x+t.z*side*.32,y+2.55,z-t.x*side*.32,.63,2.23,.055,yaw,0,i>-13?0xf15432:0x128acf);
        block(x+t.z*side*.32,y+3.45,z-t.x*side*.32,.65,.16,.07,yaw,0,0xffffff);
      }
    }
  }
  const mesh=new il(new uu(1,1,1),new L({roughness:.88}),parts.length);
  parts.forEach(([x,y,z,w,h,d,q,tint],idx)=>{
    mesh.setMatrixAt(idx,mat.compose(pos.set(x,y,z),q,size.set(w,h,d)));
    mesh.setColorAt(idx,color.setHex(tint));
  });
  mesh.castShadow=mesh.receiveShadow=true;
  raceScene.add(mesh);
}
if(isMX)buildFarms();
if (isKlapowo) {
  // Brzeg wyznaczony z ortofotomapy, poziom wody z gruntu wokół niecki.
  const {shore,level}=raceTrack.data.pond;
  const mesh=new es(), xyz=[];
  for(let i=0;i<shore.length;i++){
    const [x,z]=shore[i], [u,v]=shore[(i+1)%shore.length];
    xyz.push(15,level,92,u,level,v,x,level,z);
  }
  mesh.setAttribute("position",new lo(new Float32Array(xyz),3));
  mesh.computeVertexNormals();
  const water=new I(mesh,new L({color:0x617969,roughness:.27,metalness:.1,side:2,transparent:true,opacity:.88}));
  water.receiveShadow=true;
  raceScene.add(water);
}
if (isLask) {
  // Łask, Torfianka. Rzuty z ortofotomapy 2018, wysokości hal oszacowane ze skanu.
  // Sama scenografia. Pojazdy za ogrodzeniem i tor kolejowy nie mają brył kolizji.
  const boxes = [], drums = [];
  const X = new P(1,0,0), Y = new P(0,1,0), Z = new P(0,0,1);
  const metal = 0x64757d, zinc = 0xb5c2c6, glass = 0x334955, trim = 0x26373c;
  const chalk = 0xe9e5d7, charcoal = 0x434b54, blue = 0x2d687e;
  const fromPixel = (u,v) => [u/4-160,v/4-160];
  const ground = (x,z) => raceTrack.heightAt(x,z);
  const safe = (x,z,margin=0) => raceTrack.distAt(x,z) > roadHalfWidth + margin + 1.5;
  function add(x,y,z,w,h,d,yaw,color,pitch=0,roll=0,cylinder=false) {
    const q = new xn().setFromAxisAngle(Y,yaw);
    if (pitch) q.multiply(new xn().setFromAxisAngle(X,pitch));
    if (roll) q.multiply(new xn().setFromAxisAngle(Z,roll));
    (cylinder ? drums : boxes).push([x,y,z,w,h,d,q,color]);
  }
  function frame(px,py,angle) {
    const [x,z] = fromPixel(px,py), s = Math.sin(angle), c = Math.cos(angle);
    const at = (u,v) => [x+c*u+s*v,z-s*u+c*v];
    function part(u,y,v,w,h,d,color,pitch=0,roll=0,cylinder=false) {
      const [a,b] = at(u,v);
      add(a,y,b,w,h,d,angle,color,pitch,roll,cylinder);
    }
    return { at, part, height:(u,v)=>ground(...at(u,v)) };
  }

  // Hala z blachy, dwa prostopadłe skrzydła ze wspólnym narożnikiem.
  {
    const {part,height} = frame(722,651,-0.143);
    const base = height(7,22), eave = base + 4.65;
    function wing(u,v,w,d) {
      const low = Math.min(...[-1,1].flatMap(a=>[-1,1].map(b=>height(u+a*w/2,v+b*d/2))))-0.8;
      part(u,(low+eave)/2,v,w,eave-low,d,0xc0c9cb);
      part(u,eave-.32,v,w+.15,.46,d+.15,blue);
      part(u,base+.19,v,w+.11,.57,d+.11,metal);
    }
    wing(7,20.6,14,41.2);
    wing(20,7.3,12,14.6);
    // Połacie i kalenice. Zakończenia dachu domykamy stopniowanym pasem blachy.
    for (let k=0;k<8;k++) {
      part(7,eave+.065+k*.13,20.6,14-1.75*k,.14,41.2,0xb7c1c5);
      part(20,eave+.055+k*.11,7.3,12,.12,14.6-1.825*k,0xb7c1c5);
    }
    for (const sign of [-1,1]) {
      part(7+3.55*sign,eave+.51,20.6,7.62,.16,42,0xd3dcdf,0,-sign*.145);
      part(20.3,eave+.42,7.3+3.67*sign,12.25,.16,7.87,0xd3dcdf,sign*.122);
      part(7+7.3*sign,eave-.1,20.6,.19,.28,41.95,metal);
    }
    part(7,eave+1.1,20.6,.38,.16,42,zinc);
    part(20,eave+.95,7.3,12.9,.15,.36,zinc);
    for (let k=0;k<=10;k++) {
      const v=.75+3.97*k;
      part(-.06,base+2.2,v,.15,4.52,.17,metal);
      if (k===10) break;
      part(-.09,base+3.08,v+1.95,.15,1.08,3.52,glass);
      part(-.18,base+3.08,v+1.95,.06,1.14,.085,zinc);
      part(-.17,base+2.54,v+1.95,.1,.085,3.61,zinc);
    }
    for (let k=0;k<6;k++) {
      const u=2.2+4.27*k;
      part(u,base+3,-.08,3.54,1.12,.15,glass);
      part(u,base+3,-.17,.085,1.16,.06,zinc);
    }
    for (const u of [3.7,10.3]) {
      part(u,base+1.79,41.27,5.6,4.08,.17,trim);
      part(u,base+1.78,41.39,5.11,3.8,.12,0x899ca1);
      for (let k=0;k<6;k++) part(u,base+.6*k,41.47,5.1,.042,.08,metal);
      part(u,base+3.98,41.79,6.1,.17,1.27,blue);
    }
    for (const v of [3,20,37]) part(-.21,base+2.1,v,.15,4.8,.15,zinc);
    for (const [u,v] of [[4,11],[4,24],[4,35],[19,5]]) {
      part(u,eave+.9,v,.58,1.25,.58,metal,0,0,true);
      part(u,eave+1.57,v,.89,.16,.89,zinc,0,0,true);
    }
    part(29.4,base+1.3,6.8,5.65,3.75,13.4,0x637b7d);
    part(29.4,base+3.19,6.8,6.15,.22,14.05,0x799194);
  }

  // Biurowiec przy bramie. Dwa piętra okien, ciemny dach i świetliki.
  {
    const {part,height}=frame(775,883,.535);
    const base = Math.min(height(-12,0),height(12,0),height(0,0));
    const top=base+8.81;
    part(0,base+3.66,0,33,10.3,13.3,0xdbd1b9);
    part(0,base+.4,0,33.18,1.96,13.48,0x7d7772);
    part(0,top-.38,0,33.15,.45,13.5,metal);
    part(0,top,0,33.8,.39,14.05,charcoal);
    for (const side of [-1,1]) {
      part(0,top+.19,side*6.92,33.82,.21,.17,zinc);
      for (let k=-5;k<=5;k++) {
        const u=k*2.96, v=side*6.71;
        if (k%3===0) part(u-1.41,base+4,v,.16,8.35,.2,0xaf8066);
        for (const y of [base+2.6,base+6.17]) {
          if (side===1 && k===0 && y<base+4) continue;
          part(u,y,v,2.24,1.97,.14,chalk);
          part(u,y,v+side*.08,2.03,1.76,.11,glass);
          part(u,y,v+side*.15,.065,1.78,.07,zinc);
          part(u,y-.98,v+side*.15,2.36,.1,.24,metal);
        }
      }
      for (const y of [base+2.6,base+6.17])
        for (const v of [-4,0,4]) {
          part(side*16.57,y,v,.14,2.05,2.45,chalk);
          part(side*16.65,y,v,.11,1.84,2.22,glass);
        }
      for (const u of [-12,-4,4,12]) {
        part(u,top+.6,side*3.1,.85,1.12,.92,metal);
        part(u,top+1.21,side*3.1,1.13,.14,1.14,zinc);
      }
    }
    part(0,base+1.4,6.79,2.84,3.5,.22,trim);
    part(0,base+3.27,7.82,4.75,.24,2.68,blue);
  }

  // Przęsła ogrodzenia i szyny śledzą wysokość gruntu.
  function strip(a,b,y,w,h,tint) {
    const dx=b[0]-a[0], dz=b[1]-a[1], dxz=Math.hypot(dx,dz);
    const lo=ground(...a), hi=ground(...b);
    add((a[0]+b[0])/2,(lo+hi)/2+y,(a[1]+b[1])/2,Math.hypot(dxz,hi-lo)+.03,h,w,
      -Math.atan2(dz,dx),tint,0,Math.atan2(hi-lo,dxz));
  }
  function trace(points,step,visit) {
    for(let k=1;k<points.length;k++){
      const [x,z]=fromPixel(...points[k-1]),[u,v]=fromPixel(...points[k]);
      const len=Math.hypot(u-x,v-z), count=Math.ceil(len/step);
      const tx=(u-x)/len,tz=(v-z)/len;
      for(let j=0;j<count;j++){
        const at=(f,off=0)=>[x+tx*len*(j+f)/count-tz*off,z+tz*len*(j+f)/count+tx*off];
        if(safe(...at(.5),3.7))visit(at,-Math.atan2(tz,tx));
      }
    }
  }
  trace([[854,953],[846,1036],[680,1131],[670,1026],[676,949],[710,646],
         [928,673],[900,876]],2.72,(at,angle)=>{
    const [x,z]=at(0);
    add(x,ground(x,z)+.91,z,.145,2.14,.145,angle,0x50665c);
    strip(at(0),at(1),.16,.17,.42,0x9a9d92);
    for(const h of [.48,1.76])strip(at(0),at(1),h,.07,.07,0x46584e);
    for(let k=1;k<6;k++){
      const [px,pz]=at(k/6);
      add(px,ground(px,pz)+1.12,pz,.042,1.38,.047,angle,0x57695a);
    }
  });

  // Busiki na zamkniętym placu. Ich rozmieszczenie i kolory są przybliżone.
  let serial=0;
  function van(px,py,yaw) {
    const {part,height,at}=frame(px,py,yaw);
    if(!safe(...at(0,0),3.4))return;
    const y=height(0,0), k=serial++;
    const paint=k%17===7?0xb04338:k%19===8?0xdbb34e:k%7===1?0x98a5ac:0xe8e8df;
    const tire=0x202426;
    part(0,y+.61,0,1.98,.58,5.05,trim);
    part(0,y+1.27,-.55,2.02,1.8,3.94,paint);
    part(0,y+.94,1.81,1.99,1.01,1.41,paint);
    part(0,y+1.7,1.63,1.96,.79,1.16,glass);
    part(0,y+2.14,1.47,2,.15,1.38,paint);
    part(0,y+.8,2.54,.9,.29,.12,trim);
    for(const sign of [-1,1]){
      part(sign*.68,y+.98,2.54,.43,.22,.07,0xf6e6c6);
      part(sign*.87,y+1.02,-2.54,.17,.56,.11,0xa84032);
    }
    for(const v of [-1.57,1.57]) {
      const h=height(0,v);
      part(0,h+.34,v,.71,2.11,.71,tire,0,Math.PI/2,true);
      part(0,h+.34,v,.39,2.14,.39,metal,0,Math.PI/2,true);
    }
  }
  for(let k=0;k<9;k++){
    van(699+10.9*k,1104-5.8*k,.5);
    van(693+11.1*k,1078-5.75*k,.5);
  }
  for(let k=0;k<8;k++){
    van(696+15.35*k,1017-8.6*k,.57);
    van(696+12*k,990-6.63*k,.51);
  }
  for(let k=0;k<7;k++){
    van(904-3.3*k,699+24.8*k,.13);
    van(890-3.3*k,698+24.8*k,3.27);
  }
  for(let k=0;k<5;k++)van(788-1.45*k,743+k*11.05,1.42);

  // Łuk linii kolejowej na zachodnim skraju mapy, dwa równoległe tory.
  trace([[86,635],[143,711],[204,805],[257,902],[300,988],
         [338,1078],[373,1171],[379,1190]],.87,(at,angle)=>{
    for(const offset of [-2.14,2.14]){
      const [x,z]=at(.5,offset);
      add(x,ground(x,z)+.075,z,.25,.16,2.55,angle,0x65594e);
      for(const side of [-.718,.718]){
        const a=at(0,offset+side), b=at(1,offset+side);
        strip(a,b,.187,.116,.147,0x80594a);
        strip(a,b,.275,.094,.035,0x98a09c);
      }
    }
  });
  const matrix=new _r(), pos=new P(), scale=new P(), paint=new F();
  for(const [list,geometry] of [[boxes,new uu(1,1,1)],[drums,new fu(.5,.5,1,10)]]){
    const mesh=new il(geometry,new L({roughness:.84,metalness:.055}),list.length);
    list.forEach(([x,y,z,w,h,d,q,tint],k)=>{
      mesh.setMatrixAt(k,matrix.compose(pos.set(x,y,z),q,scale.set(w,h,d)));
      mesh.setColorAt(k,paint.setHex(tint));
    });
    mesh.name="Łask · Torfianka";
    mesh.castShadow=mesh.receiveShadow=true;
    raceScene.add(mesh);
  }
}


for (let e of (raceTrack.data && raceTrack.data.buildings) || []) {
  let [t, n, , r] = e.poly,
    i = e.poly.reduce((t, n) => [t[0] + n[0] / e.poly.length, t[1] + n[1] / e.poly.length], [0, 0]),
    a = Math.hypot(n[0] - t[0], n[1] - t[1]),
    o = Math.hypot(r[0] - t[0], r[1] - t[1]),
    s = -Math.atan2(n[1] - t[1], n[0] - t[0]),
    c = Math.min(...e.poly.map((e) => raceTrack.heightAt(e[0], e[1]))) - 0.3,
    l = e.height,
    u = new bi();
  (u.position.set(i[0], c, i[1]), (u.rotation.y = s));
  let d = new I(new uu(a, l, o), new L({ color: 0xd8d4c8, roughness: 0.85 }));
  d.position.y = l / 2;
  let f = new I(new uu(a + 0.6, 0.35, o + 0.6), new L({ color: 6054246, roughness: 0.6, metalness: 0.4 }));
  f.position.y = l + 0.17;
  let p = new I(new ld(a * 0.45, l * 0.6), new L({ color: 3817284, roughness: 0.7 }));
  p.position.set(0, l * 0.3, o / 2 + 0.01);
  for (let e of [d, f]) ((e.castShadow = !0), (e.receiveShadow = !0));
  (u.add(d, f, p), raceScene.add(u));
  let m = new xn().setFromAxisAngle(new P(0, 1, 0), s);
  gT.set(
    physicsWorld.createCollider(
      Cx.ColliderDesc.cuboid(a / 2, l / 2, o / 2)
        .setTranslation(i[0], c + l / 2, i[1])
        .setRotation({ x: m.x, y: m.y, z: m.z, w: m.w }),
    ).handle,
    `building`,
  );
}
var gridCount = onlineMode ? 1 : vehicleKeys.length,
  vehicleColors = Array(gridCount).fill(0xffffff),
  playerLabels = Array(gridCount).fill(``),
  raceCars = [],
  vehicleViews = [],
  progressByCar = [],
  driversAI = [],
  limitsByCar = [],
  TT = new Map(),
  ET = 0,
  eE = !1,
  gridOffset = e => {
    const row=Math.floor(e/2);
    if(isMX) return -Math.min(raceTrack.approach.steps-2, Math.round((20+7.25*row)/raceTrack.spacing));
    if(isRadom) return radomGridIndex(row);
    if(sideStart && raceTrack.approach) return -raceTrack.approach.steps;
    if(highDetail) return -Math.round((4.8+6.35*row)/raceTrack.spacing);
    if(isOlszyna) return -(10+9*row);
    if(isO2) return -Math.round((6.3+6.6*row)/raceTrack.spacing);
    return -(8+7*row);
  };
function radomGridIndex(row) {
  const lane=raceTrack.approach;
  return -lane.steps + Math.round((4.5 + (4-row)*6.7)/raceTrack.spacing);
}
function gridPose(e) {
  const idx=gridOffset(e),road=raceTrack.approach||raceTrack,
    n=road.pointAt(idx),r=road.tangentAt(idx),
    off=sideStart?0:(e%2?1:-1)*(isOlszyna?2.4:1.47);
  return {x:n.x-r.z*off,z:n.z+r.x*off,yaw:Math.atan2(r.x,r.z),idx};
}
// Wybór innego pojazdu zmienia kolejność. Modele przechowujemy według klucza.
// Fizyka klasyczna z plbsz: skok zawieszenia 0,9 × długość sprężyny, bez kinematyki wahaczy, własny model opon i napędu.
const CarClass = classicPhysics
  ? class extends RaceCar {
      constructor(...args) {
        super(...args);
        for (let k = 0; k < 4; k++) this.vc.setWheelMaxSuspensionTravel(k, this.spec.rest * 0.9);
      }
      step(dt) {
        classicStep(this, dt, roadHalfWidth, rotateVector);
      }
    }
  : RaceCar;
function assembleGrid() {
  const previous = new Map(raceCars.map((car, k) => [car.vehicleKey, vehicleViews[k]]));
  for (const old of previous.values()) raceScene.remove(old.group);
  let e = vehicleKeys.filter((e) => e !== raceState.vehicle);
  for (let t = 0; t < gridCount; t++) {
    (raceCars[t] && TT.delete(raceCars[t].collider.handle),
      raceCars[t] &&
        (physicsWorld.removeVehicleController(raceCars[t].vc),
        physicsWorld.removeRigidBody(raceCars[t].body)));
    let n = t === 0 ? raceState.vehicle : e[t - 1],
      r = vehicleCatalog[n],
      i = r.color,
      a = gridPose(t),
      o = tireSpecs.bighorn;
    ((raceCars[t] = new CarClass(Cx, physicsWorld, raceTrack, {
      x: a.x,
      z: a.z,
      yaw: a.yaw,
      name: playerLabels[t],
      color: i,
      spec: r.spec,
      tire: o,
    })),
      TT.set(raceCars[t].collider.handle, t),
      (raceCars[t].vehicleKey = n),
      (raceCars[t].tc = t > 0 ? `bot` : `player`));
    let s = previous.get(n) ?? r.build(r.color, r.number, o);
    s.group.visible = true;

    playerLabels[t] = t === 0 ? `Ty` : r.name;
    let c = new Sp(0xfff2cc, 0, 75, 0.55, 0.9, 1.4);
    (c.position.set(0, 0.2, 1.6),
      c.target.position.set(0, -0.6, 16),
      s.light || (s.group.add(c, c.target), (s.light = c)),
      raceScene.add(s.group),
      (vehicleViews[t] = s),
      (vehicleColors[t] = i),
      (progressByCar[t] = new RaceProgress(raceTrack, a.idx)),
      (limitsByCar[t] = new TrackLimits(raceTrack, a.idx)));
  }
  (resetWeather(`sunny`), tT && dO(!0));
}
var iE = 1400,
  aE = new es(),
  oE = new Float32Array(iE * 3),
  sE = new Float32Array(iE).fill(1),
  cE = new Float32Array(iE * 3),
  lE = new Float32Array(iE).fill(1),
  uE = new Float32Array(iE);
(aE.setAttribute(`position`, new lo(oE, 3)),
  aE.setAttribute(`age`, new lo(sE, 1)),
  aE.setAttribute(`kind`, new lo(uE, 1)));
var dE = new ru(
  aE,
  new xd({
    transparent: !0,
    depthWrite: !1,
    fog: !1,
    uniforms: { scale: { value: 700 } },
    vertexShader: `attribute float age; attribute float kind; varying float a; varying float k; uniform float scale; void main(){ a = 1.0 - age; k = kind; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = (kind > 0.5 && kind < 2.5 ? (8.0 + age*10.0) : (14.0 + age*40.0)) * scale / 700.0 * (60.0 / -mv.z); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float a; varying float k; void main(){ vec2 d = gl_PointCoord-0.5; float r = length(d)*2.0; if(r>1.0) discard; vec3 c = k < 0.5 ? vec3(0.45,0.36,0.25) : (k < 1.5 ? vec3(0.62,0.66,0.66) : (k < 2.5 ? vec3(0.20,0.14,0.09) : (k < 3.5 ? vec3(0.16,0.16,0.17) : vec3(0.03,0.03,0.03)))); float al = k > 3.5 ? (1.0-r)*a*0.45 : (k < 0.5 || k > 2.5) ? (1.0-r)*a*0.3 : (1.0-r*r)*a*0.9; gl_FragColor = vec4(c, al); }`,
  }),
);
((dE.frustumCulled = !1), raceScene.add(dE));
var fE = 0;
function emitParticle(e, t, n, r, i, a, o = 0) {
  let s = fE++ % iE;
  (oE.set([e, t, n], s * 3),
    cE.set([r, i, a], s * 3),
    (sE[s] = 0),
    (uE[s] = o),
    (lE[s] =
      o === 4
        ? 1 + Math.random() * 0.8
        : o === 3
          ? 1.4 + Math.random()
          : o
            ? 0.5 + Math.random() * 0.5
            : 0.6 + Math.random() * 0.8));
}
var mE = `sunny`,
  raceState = {
    track: yw,
    reverse: reverseMode, lapTimes: [], lapStart: null,
    laps: 3,
    view: `chase`,
    dirtMul: 1,
    mode: `menu`,
    level: `hard`,
    weather: `sunny`,
    vehicle: `barracuda`,
    tire: `bighorn`,
    t: 0,
    countdown: 0,
    raceTime: 0,
    finished: Array(gridCount).fill(null),
    token: null,
    goShown: 0,
    resultShown: !1,
  },
  hE = (function (e = 1100) {
    let t = new Float32Array(e * 6),
      n = new Float32Array(e * 3);
    for (let t = 0; t < e; t++)
      ((n[t * 3] = (Math.random() - 0.5) * 60),
        (n[t * 3 + 1] = Math.random() * 24 - 6),
        (n[t * 3 + 2] = (Math.random() - 0.5) * 60));
    let r = new es();
    r.setAttribute(`position`, new lo(t, 3));
    let i = new Cl(r, new dl({ color: 0xb8c6d2, transparent: !0, opacity: 0.4, fog: !1, depthWrite: !1 }));
    return (
      (i.frustumCulled = !1),
      (i.visible = !1),
      {
        object: i,
        update: function (i) {
          for (let r = 0; r < e; r++) {
            let e = n[r * 3 + 1] - 32 * i;
            (e < -6 &&
              ((e += 24),
              (n[r * 3] = (Math.random() - 0.5) * 60),
              (n[r * 3 + 2] = (Math.random() - 0.5) * 60)),
              (n[r * 3 + 1] = e));
            let a = n[r * 3],
              o = n[r * 3 + 2];
            t.set([a, e, o, a + 0.04, e + 0.55, o + 0.02], r * 6);
          }
          r.attributes.position.needsUpdate = !0;
        },
      }
    );
  })(),
  gE = (function (e = 800) {
    let t = new Float32Array(e * 3);
    for (let n = 0; n < e; n++) {
      let e = Math.random(),
        r = Math.random() * 0.95 + 0.05,
        i = e * Math.PI * 2,
        a = Math.sqrt(1 - r * r);
      t.set([Math.cos(i) * a * 850, r * 850, Math.sin(i) * a * 850], n * 3);
    }
    let n = new es();
    n.setAttribute(`position`, new lo(t, 3));
    let r = new ru(
      n,
      new Tl({
        color: 0xffffff,
        size: 2.2,
        sizeAttenuation: !1,
        fog: !1,
        transparent: !0,
        opacity: 0.85,
        depthWrite: !1,
      }),
    );
    return ((r.frustumCulled = !1), (r.visible = !1), r);
  })();
raceScene.add(hE.object, gE);
var _E = new Sh(renderer3D),
  vE = new n(),
  yE = new xd({
    side: 1,
    uniforms: { top: { value: new F() }, bot: { value: new F() } },
    vertexShader: `varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bot; varying vec3 p; void main(){ float h = clamp(normalize(p).y*1.4+0.1, 0.0, 1.0); gl_FragColor = vec4(mix(bot, top, pow(h,0.8)),1.0); }`,
  });
vE.add(new I(new dd(50, 16, 8), yE));
var bE = new I(new dd(7, 12, 8), new gs({ color: 0xffffff }));
vE.add(bE);
var xE = null,
  weatherTransition = {
    from: `sunny`,
    to: `sunny`,
    t: 1,
    dur: 8,
    timer: 0,
    phase: `clear`,
    envT: 0,
    puddlesSet: `sunny`,
  },
  CE = new F(),
  wE = new F(),
  TE = (e, t, n) => CE.setHex(e).lerp(wE.setHex(t), n).getHex(),
  EE = (e, t, n) => e + (t - e) * n;
function interpolateWeather() {
  let e = weatherProfiles[weatherTransition.from],
    t = weatherProfiles[weatherTransition.to],
    n = weatherTransition.t * weatherTransition.t * (3 - 2 * weatherTransition.t),
    r = {};
  for (let i of Object.keys(e)) {
    let a = e[i],
      o = t[i];
    r[i] =
      typeof a == `number`
        ? [`skyTop`, `fog`, `hemiSky`, `hemiGround`, `sunColor`].includes(i)
          ? TE(a, o, n)
          : EE(a, o, n)
        : n < 0.5
          ? a
          : o;
  }
  return ((r.sunDir = e.sunDir.map((e, r) => EE(e, t.sunDir[r], n))), r);
}
function applyWeather(e, t) {
  (raceScene.fog.color.setHex(e.fog),
    (raceScene.fog.near = e.near),
    (raceScene.fog.far = e.far),
    rT.uniforms.top.value.setHex(e.skyTop),
    rT.uniforms.bot.value.setHex(e.fog),
    iT.color.setHex(e.hemiSky),
    iT.groundColor.setHex(e.hemiGround),
    (iT.intensity = e.hemi),
    aT.color.setHex(e.sunColor),
    (aT.intensity = e.sun),
    oT.set(...e.sunDir).normalize(),
    (renderer3D.toneMappingExposure = e.exposure),
    terrainMesh.material.color.setScalar(1 - 0.3 * e.wet),
    (terrainMesh.material.roughness = 1 - 0.45 * e.wet),
    (hE.object.visible = e.rain > 0.03),
    (hE.object.material.opacity = 0.25 * e.rain),
    (gE.visible = !1),
    vehicleViews.forEach((e) => {
      (e.light && ((e.light.intensity = 0), (e.light.visible = !1)),
        e.lampMat && (e.lampMat.emissiveIntensity = 0.6));
    }),
    raceCars.forEach((t) => {
      t.gripMul = e.grip;
    }),
    wetZones.matPuddle.emissive.setHex(e.skyTop).multiplyScalar(0.07),
    (raceState.dirtMul = e.dirt));
  let n = Math.min(1, Math.max(0, (360 - e.far) / 275)) * (1 - e.rain);
  ((yC.uStrength.value = 1 + 0.7 * e.rain - 0.55 * n),
    t &&
      (function (e) {
        (yE.uniforms.top.value.setHex(e.skyTop).multiplyScalar(1.3),
          yE.uniforms.bot.value.setHex(e.fog),
          bE.position.copy(oT).multiplyScalar(40),
          bE.material.color.setHex(e.sunColor).multiplyScalar(Math.min(3, e.sun * 1.6)),
          xE && xE.dispose(),
          (xE = _E.fromScene(vE, 0.04)));
        let t = (t) => {
          t &&
            t.isMeshStandardMaterial &&
            ((t.envMap = xE.texture),
            (t.envMapIntensity = e.env),
            t.userData.envOn || ((t.userData.envOn = !0), (t.needsUpdate = !0)));
        };
        (vehicleViews.forEach((e) =>
          e.group.traverse((e) => {
            e.material && (Array.isArray(e.material) ? e.material : [e.material]).forEach(t);
          }),
        ),
          t(wetZones.matPuddle),
          t(wetZones.matMud));
      })(e));
  let r = weatherTransition.t < 0.5 ? weatherTransition.from : weatherTransition.to,
    i = mw(`hWeather`);
  ((raceState.weather = r), i && (i.textContent = weatherProfiles[r].icon + ` ` + weatherProfiles[r].label));
}
function resetWeather(e) {
  ((weatherTransition.from = weatherTransition.to = e),
    (weatherTransition.t = 1),
    (weatherTransition.phase = `clear`),
    (weatherTransition.timer = 35 + Math.random() * 45),
    wetZones.apply(weatherProfiles[e].puddles, isJelenie ? 0 : weatherProfiles[e].mud),
    (weatherTransition.puddlesSet = e),
    applyWeather(interpolateWeather(), !0));
}
var keysHeld = {},
  smoothSteering = { v: 0 };
function hudMessage(e) {
  mw(`msg`).textContent = e;
  mw("msg").classList.toggle("signal", /^(1|2|3|START!)$/.test(e));
}
function returnToTrack(index, back = 0) {
  const car = raceCars[index], progress = progressByCar[index], limits = limitsByCar[index];
  if (progress.entering) {
    const lane=raceTrack.approach;
    let at=Math.max(-lane.steps,progress.idx-back);
    const p=lane.pointAt(at),dir=lane.tangentAt(at);
    progress.cum=progress.idx=at;
    limits.reset(at);
    car.place(p.x,p.y+1.15,p.z,Math.atan2(dir.x,dir.z));
    car.stuckOff=car.stuckT=car.flipT=car.offT=0;
    if(index){
      const driver=driversAI[index-1];
      driver.reverse=driver.stuck=driver.idleSeconds=0;
      driver.lastAdvance=undefined;
    }
    return;
  }
  let at = limits.entering ? progress.idx : limits.idx;
  if (index > 0) {
    // Po utknięciu bot może wycofać się do wolnego miejsca, nigdy zyskać dystans.
    at = (progress.idx - back + routeSamples) % routeSamples;
    for (let gap = 0; gap <= 18; gap += 3) {
      const candidate = (at - gap + routeSamples) % routeSamples;
      const point = raceTrack.pointAt(candidate);
      const occupied = raceCars.some(other => {
        if (other === car) return false;
        const pos = other.body.translation();
        return Math.hypot(point.x - pos.x, point.z - pos.z) < 3.9;
      });
      if (!occupied) { at = candidate; break; }
    }
    const driver = driversAI[index - 1];
    driver.reverse = driver.stuck = driver.idleSeconds = 0;
    driver.lastAdvance = undefined;
    if (back) driver.lane *= 0.5;
  }
  const point = raceTrack.pointAt(at), dir = raceTrack.tangentAt(at);
  const delta = ((progress.idx - at + 1.5 * routeSamples) % routeSamples) - routeSamples/2;
  progress.cum -= Math.max(0, delta);
  progress.idx = at;
  limits.reset(at);
  car.place(point.x, raceTrack.heightAt(point.x, point.z) + 1.4, point.z, Math.atan2(dir.x, dir.z));
  car.stuckOff = car.stuckT = car.flipT = car.offT = 0;
}

function recoverStalledBot(index, dt) {
  if (!index || raceState.finished[index] != null) return;
  const driver = driversAI[index-1], meters = progressByCar[index].metersDone;
  if (driver.lastAdvance == null || meters >= driver.lastAdvance + 5) {
    driver.lastAdvance = meters;
    driver.idleSeconds = 0;
  } else if ((driver.idleSeconds += dt) > 10) {
    // Najpierw działa zwykły wsteczny. Dopiero po 10 s bez postępu dajemy miejsce na rozbieg.
    returnToTrack(index, Math.ceil(8 / raceTrack.spacing));
  }
}

// Pozycje piast służą również do oceny wyjazdu poza taśmy.
function wheelPositionsXZ(car) {
  const center = car.body.translation(),
    rotation = car.body.rotation();
  return car.suspension.map((axle, k) => {
    const hub = axle.wheel(k, car.vc.wheelSuspensionLength(k), k < 2 ? car.vc.wheelSteering(k) : 0);
    const delta = rotateVector(rotation, hub.x, hub.y, hub.z);
    return [center.x + delta.x, center.z + delta.z];
  });
}
function holdGrid(){
  for (let k=0;k<raceCars.length;k++){
    const pose=gridPose(k),body=raceCars[k].body;
    const pos=body.translation(),v=body.linvel();
    body.setTranslation({x:pose.x,y:pos.y,z:pose.z},true);
    body.setLinvel({x:0,y:v.y,z:0},true);
  }
}
function resetRace() {
  ((driversAI.length = 0), weatherTransition !== void 0 && wetZones && resetWeather(`sunny`));
  for (let e = 0; e < gridCount; e++) {
    let t = gridPose(e);
    if (
      (raceCars[e].place(t.x, raceTrack.heightAt(t.x, t.z) + 1, t.z, t.yaw),
      (progressByCar[e] = new RaceProgress(raceTrack, t.idx)),
      (limitsByCar[e] = new TrackLimits(raceTrack, t.idx)),
      (raceCars[e].input.handbrake = 0),
      (raceCars[e].input.throttle = raceCars[e].input.steer = 0),
      (raceCars[e].input.brake = 1),
      (raceCars[e].flipT = 0),
      (raceCars[e].offT = 0),
      (raceCars[e].stuckT = 0),
      (raceCars[e].dirt = 0),
      raceCars[e].repair(),
      vehicleViews[e])
    )
      for (let t of vehicleViews[e].mirrors || []) t.parent.visible = !0;
    ((raceState.finished[e] = null),
      e > 0 && driversAI.push(new BotDriver(raceCars[e], raceTrack, raceState.level, e)));
    let n = difficultyPresets[raceState.level];
    raceCars[e].speedFactor = e === 0 ? 1 : n.speed;
  }
  for (let e = 0; e < 90; e++)
    (raceCars.forEach((e) => {
      ((e.input.brake = 1), e.step(1 / 60));
    }),
      physicsWorld.step(), holdGrid());
  raceState.lapTimes=[];
  raceState.lapStart=raceTrack.approach?.join ? 0 : null;
  ((raceState.raceTime = 0), (raceState.resultShown = !1), (raceState.token = null));
}
async function startRace() {
  ((raceState.level = `hard`),
    preferences.setItem(`wyscig.name`, mw(`name`).value),
    preferences.setItem(`wyscig.vehicle`, raceState.vehicle));
  {
    let e = fD(`wyscig.picks`, {});
    ((e[raceState.vehicle] = (e[raceState.vehicle] || 0) + 1), pD(`wyscig.picks`, e), sortVehicles());
  }
  (resetRace(),
    motors.start(),
    (raceState.mode = `countdown`),
    (raceState.countdown = 3),
    mw(`menu`).classList.add(`hidden`),
    mw(`result`).classList.add(`hidden`),
    mw(`hud`).classList.remove(`hidden`),
    (raceState.token = null),
    dw(raceState.level, mE, raceState.vehicle, raceState.tire, raceState.laps, yw)
      .then((e) => {
        raceState.sessionToken = e.token;
      })
      .catch(() => {
        raceState.sessionToken = null;
      }),
    (raceState.sessionToken = null));
}
function showMenu() {
  motors.stop();
  ((raceState.mode = `menu`),
    mw(`hud`).classList.add(`hidden`),
    mw(`result`).classList.add(`hidden`),
    mw(`menu`).classList.remove(`hidden`),
    hudMessage(``),
    refreshRanking(),
    resetRace());
}
// Kiedy wynik trafił do rankingu (czas_iso z serwera), np. „02.01.27 13:05”.
function rankingDate(at) {
  const d = at ? new Date(at) : null;
  if (!d || isNaN(d)) return ``;
  return d.toLocaleString(`pl-PL`, { day: `2-digit`, month: `2-digit`, year: `2-digit`, hour: `2-digit`, minute: `2-digit` }).replace(`,`, ``);
}
async function refreshRanking(e) {
  let t = raceState.level,
    n = mE;
  mw(`rkLevel`).textContent = raceTrack.name + ` · ` + directionLabel.toLowerCase();
  let r = mw(`ranking`).tBodies[0];
  r.innerHTML = ``;
  try {
    let i = await pw(t, n, raceState.laps, yw);
    ((mw(`rkNote`).textContent = i.scores.length ? `` : `Brak wyników – bądź pierwszy!`),
      i.scores.forEach((t, n) => {
        let i = document.createElement(`tr`);
        e && t.ms === e.ms && t.name === e.name && (i.className = `me`);
        for (let e of [
          n + 1,
          t.name,
          (vehicleCatalog[t.vehicle] || vehicleCatalog.barracuda).name,
          rankingDate(t.at),
          formatTime(t.ms),
        ]) {
          let t = document.createElement(`td`);
          ((t.textContent = e), i.appendChild(t));
        }
        // Data dodania wyniku: mniejsza, przygaszona kolumna przed czasem.
        Object.assign(i.cells[3].style, { opacity: 0.6, fontSize: `11px`, whiteSpace: `nowrap` });
        i.cells[3].title = t.at ? new Date(t.at).toLocaleString(`pl-PL`) : ``;
        r.appendChild(i);
      }));
  } catch {
    mw(`rkNote`).textContent = `Ranking niedostępny. Możesz grać bez zapisu wyników.`;
  }
}
(addEventListener(`keydown`, (e) => {
  if (
    (e.target.closest?.("input,textarea,select,button") && raceState.mode === "menu") ||
    document.body.classList.contains("inspecting")
  )
    return;
  ((keysHeld[e.code] = !0),
    [`Space`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`].includes(e.code) && e.preventDefault(),
    e.code === `KeyR` && raceState.mode === `racing` && returnToTrack(0),
    e.code === `KeyC` && raceState.mode !== `menu` && toggleCamera(),
    e.code === `Escape` && raceState.mode !== `menu` && showMenu());
}),
  addEventListener(`keyup`, (e) => {
    keysHeld[e.code] = !1;
  }),
  addEventListener(`blur`, () => {
    for (let e in keysHeld) keysHeld[e] = !1;
  }),
  (mw(`name`).value = preferences.getItem(`wyscig.name`) || ``));
var fD = (e, t) => {
    try {
      return JSON.parse(preferences.getItem(e)) ?? t;
    } catch {
      return t;
    }
  },
  pD = (e, t) => {
    try {
      preferences.setItem(e, JSON.stringify(t));
    } catch {}
  },
  mD = fD(`wyscig.order0`, null);
if (!Array.isArray(mD) || vehicleKeys.some((e) => !mD.includes(e))) {
  let e = Array.isArray(mD) ? mD.filter((e) => vehicleCatalog[e]) : [],
    t = vehicleKeys.filter((t) => !e.includes(t)).sort(() => Math.random() - 0.5);
  ((mD = e.length ? [...e, ...t] : t), pD(`wyscig.order0`, mD));
}
function sortVehicles() {
  let e = fD(`wyscig.picks`, {}),
    t = mw(`vehicles`),
    n = [...vehicleKeys].sort((t, n) => (e[n] || 0) - (e[t] || 0) || mD.indexOf(t) - mD.indexOf(n));
  for (let e of n) {
    let n = t.querySelector(`button[data-v="${e}"]`);
    n && t.appendChild(n);
  }
  return n;
}
{
  let e = sortVehicles(),
    t = preferences.getItem(`wyscig.vehicle`);
  (preferences.getItem(`wyscig.view`) === `cockpit` && (raceState.view = `cockpit`),
    (raceState.vehicle = t && vehicleCatalog[t] ? t : e[0]));
}
function highlightSelection(e, t, n) {
  document.querySelectorAll(`#` + e + ` button`).forEach((e) => e.classList.toggle(`on`, e.dataset[t] === n));
}
function toggleCamera() {
  ((raceState.view = raceState.view === `chase` ? `cockpit` : `chase`),
    preferences.setItem(`wyscig.view`, raceState.view),
    (rO = !1),
    hudMessage(``));
  let e = mw(`viewName`);
  e && (e.textContent = raceState.view === `chase` ? `z tyłu` : `kokpit`);
}
(highlightSelection(`vehicles`, `v`, raceState.vehicle),
  document.querySelectorAll(`#vehicles button`).forEach(
    (e) =>
      (e.onclick = () => {
        ((raceState.vehicle = e.dataset.v),
          highlightSelection(`vehicles`, `v`, e.dataset.v),
          assembleGrid(),
          resetRace(),
          refreshRanking());
      }),
  ),
  mw(`tView`).addEventListener(`pointerdown`, (e) => {
    (e.preventDefault(), toggleCamera());
  }));
var touchSteering = { v: null };
{
  let e = mw(`steerZone`),
    t = mw(`steerTrack`),
    n = mw(`steerKnob`),
    r = (e) => {
      let r = t.getBoundingClientRect(),
        i = (r.width - n.offsetWidth) / 2,
        a = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / i));
      ((touchSteering.v = -(Math.abs(a) < 0.05 ? 0 : Math.sign(a) * Math.abs(a) ** 1.15)),
        (n.style.transform = `translateX(${a * i}px)`));
    };
  (e.addEventListener(`pointerdown`, (t) => {
    t.preventDefault();
    try {
      e.setPointerCapture(t.pointerId);
    } catch {}
    (n.classList.add(`on`), (n.style.transition = `none`), r(t));
  }),
    e.addEventListener(`pointermove`, (e) => {
      touchSteering.v !== null && (e.preventDefault(), r(e));
    }));
  let i = () => {
    ((touchSteering.v = null),
      n.classList.remove(`on`),
      (n.style.transition = `transform .15s`),
      (n.style.transform = `translateX(0)`));
  };
  for (let t of [`pointerup`, `pointercancel`, `lostpointercapture`]) e.addEventListener(t, i);
}
for (let e of [`gesturestart`, `gesturechange`, `gestureend`])
  document.addEventListener(e, (e) => e.preventDefault());
document.addEventListener(
  `touchmove`,
  (e) => {
    (e.touches.length > 1 || (!e.target.closest(`.panel`) && raceState.mode !== `menu`)) &&
      e.preventDefault();
  },
  { passive: !1 },
);
var yD = 0;
(document.addEventListener(
  `touchend`,
  (e) => {
    let t = Date.now();
    (t - yD < 350 && !e.target.closest(`input,button,#showroom`) && e.preventDefault(), (yD = t));
  },
  { passive: !1 },
),
  document.addEventListener(`dblclick`, (e) => e.preventDefault()),
  document.querySelectorAll(`#touch .tb`).forEach((e) => {
    let t = e.dataset.k,
      n = (n) => {
        ((keysHeld[t] = n), e.classList.toggle(`on`, n));
      };
    e.addEventListener(`pointerdown`, (t) => {
      t.preventDefault();
      try {
        e.setPointerCapture(t.pointerId);
      } catch {}
      n(!0);
    });
    for (let t of [`pointerup`, `pointercancel`, `lostpointercapture`]) e.addEventListener(t, () => n(!1));
    e.addEventListener(`contextmenu`, (e) => e.preventDefault());
  }),
  mw(`tReset`).addEventListener(`pointerdown`, (e) => {
    (e.preventDefault(), raceState.mode === `racing` && returnToTrack(0));
  }),
  mw(`tMenu`).addEventListener(`pointerdown`, (e) => {
    (e.preventDefault(), raceState.mode !== `menu` && showMenu());
  }));
function tryFullscreen() {
  if (vw) {
    try {
      let e = document.documentElement;
      (e.requestFullscreen || e.webkitRequestFullscreen)?.call(e)?.catch?.(() => {});
    } catch {}
    try {
      screen.orientation?.lock?.(`landscape`)?.catch?.(() => {});
    } catch {}
  }
}
var xD = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen),
  SD = matchMedia(`(display-mode: fullscreen), (display-mode: standalone)`).matches || navigator.standalone,
  CD = !1;
function fullscreenPrompt() {
  let e = mw(`fsTap`);
  if (!e) return;
  let t = innerWidth > innerHeight,
    n = !!(document.fullscreenElement || document.webkitFullscreenElement),
    r = vw && t && !n && !SD && !CD;
  (e.classList.toggle(`show`, r),
    (mw(`fsText`).textContent = xD
      ? `⛶ Dotknij, aby grać na pełnym ekranie`
      : `Na iPhonie: Udostępnij → „Do ekranu początkowego”, aby grać na pełnym ekranie (dotknij, aby zamknąć)`));
}
mw(`fsTap`).addEventListener(`pointerdown`, (e) => {
  (e.preventDefault(),
    xD ? tryFullscreen() : (CD = !0),
    fullscreenPrompt(),
    setTimeout(fullscreenPrompt, 400));
});
for (let e of [`resize`, `orientationchange`, `fullscreenchange`, `webkitfullscreenchange`])
  addEventListener(e, () => setTimeout(fullscreenPrompt, 150));
(document.addEventListener(`fullscreenchange`, () => setTimeout(fullscreenPrompt, 150)),
  fullscreenPrompt(),
  (mw(`go`).onclick = () => {
    (tryFullscreen(), net && net.unlockAudio(), startRace());
  }),
  (mw(`again`).onclick = startRace),
  (mw(`toMenu`).onclick = showMenu));
async function finishRace() {
  raceState.resultShown = !0;
  let e = Math.round(raceState.finished[0] * 1e3),
    t = standings().findIndex((e) => e.k === 0) + 1;
  (onlineMode && (raceState.bestOnline = Math.min(raceState.bestOnline ?? 1 / 0, e)),
    (mw(`resTitle`).textContent = onlineMode ? `🏁 Meta!` : t === 1 ? `🏆 Wygrałeś!` : `Meta – miejsce ${t}/${gridCount}`),
    (mw(`resBody`).textContent =
      `${raceTrack.name} · ${directionLabel} · ${formatTime(e)} (${raceState.laps} okr.) · ${difficultyPresets[raceState.level].label} · ${vehicleCatalog[raceState.vehicle].name}`),
    (mw("splits").textContent=raceState.lapTimes.map((v,k)=>(k+1)+".  "+formatTime(Math.round(v*1000))).join("    ·    ")),
    (mw(`resSave`).textContent = `Zapisywanie wyniku…`),
    mw(`result`).classList.remove(`hidden`));
  let n = (mw(`name`).value || `Gracz`).trim() || `Gracz`;
  try {
    if (!raceState.sessionToken) throw Error(`brak sesji z serwerem`);
    let r = await fw({
      token: raceState.sessionToken,
      name: n,
      timeMs: e,
      difficulty: raceState.level,
      weather: mE,
      vehicle: raceState.vehicle,
      tire: raceState.tire,
      laps: raceState.laps,
      position: t,
      track: yw,
    });
    ((mw(`resSave`).textContent = `Zapisano w rankingu (miejsce ${r.rank}).`),
      refreshRanking({ ms: e, name: n }));
  } catch (e) {
    mw(`resSave`).textContent = `Nie zapisano wyniku: ` + e.message;
  }
}
function standings() {
  let e = raceCars.map((e, t) => ({ k: t, cum: progressByCar[t].cum, fin: raceState.finished[t] }));
  return (
    e.sort((e, t) =>
      e.fin != null && t.fin != null
        ? e.fin - t.fin
        : e.fin == null
          ? t.fin == null
            ? t.cum - e.cum
            : 1
          : -1,
    ),
    e
  );
}
// Stały krok Rapiera. Rysowanie i sterowanie kamerą odbywają się osobno.
function physicsStep(e) {
  if (raceState.mode === `countdown`) {
    raceState.countdown -= e;
    let t = Math.ceil(raceState.countdown);
    (hudMessage(t > 0 ? String(t) : `START!`),
      raceCars.forEach((e) => {
        ((e.input.throttle = 0), (e.input.steer = 0), (e.input.brake = 1));
      }),
      raceState.countdown <= 0 &&
        ((raceState.mode = `racing`),
        (raceState.goShown = 1.2),
        raceCars.forEach((e) => (e.input.brake = 0))));
  } else if (raceState.mode === `racing`) {
    ((raceState.raceTime += e),
      raceState.goShown > 0 && ((raceState.goShown -= e), raceState.goShown <= 0 && hudMessage(``)),
      standings());
    let t = progressByCar[0].cum;
    (raceState.finished[0] == null
      ? (function (e) {
          let t = keysHeld.KeyW || keysHeld.ArrowUp,
            n = keysHeld.KeyS || keysHeld.ArrowDown,
            r = keysHeld.KeyA || keysHeld.ArrowLeft,
            i = keysHeld.KeyD || keysHeld.ArrowRight,
            a = !!r - +!!i,
            o = touchSteering.v !== null;
          o && (a = touchSteering.v);
          let s = Math.abs(raceCars[0].speed),
            c = 6 - 3.5 * Math.min(1, Math.max(0, (s - 8) / 17));
          smoothSteering.v += (a - smoothSteering.v) * Math.min(1, e * (o ? 16 : a === 0 ? 10 : c));
          let l = raceCars[0].input;
          ((l.throttle = !!t - +!!n),
            (l.steer = smoothSteering.v),
            (l.brake = 0),
            (l.handbrake = +!!keysHeld.Space));
        })(e)
      : ((raceCars[0].input.throttle = 0), (raceCars[0].input.steer = 0), (raceCars[0].input.brake = 0.6)),
      driversAI.forEach((n, r) => {
        let i = r + 1,
          a = (progressByCar[i].cum - t) * raceTrack.spacing,
          o = -Math.max(-1, Math.min(1, a / 120));
        raceState.finished[i] == null
          ? n.update(e, progressByCar[i], o)
          : ((raceCars[i].input.throttle = 0),
            (raceCars[i].input.brake = 0.5),
            (raceCars[i].input.steer = 0));
      }));
  } else
    raceCars.forEach((e) => {
      ((e.input.throttle = 0), (e.input.steer = 0), (e.input.brake = 1));
    });
  for (let t = 0; t < gridCount; t++) {
    let n = raceCars[t],
      r = n.body.translation(),
      i = wetZones.zoneAt(r.x, r.z);
    ((n.zone = i),
      (n.zoneGrip = i ? (i.type === `puddle` ? 0.84 - 0.1 * i.depth : 0.74 - 0.14 * i.depth) : 1),
      (n.zoneDrag = i ? (i.type === `puddle` ? 0.03 + 0.09 * i.depth : 0.08 + 0.2 * i.depth) : 0));
    let a = Math.min(1, Math.abs(n.speed || 0) / 12),
      o = onConcrete(r.x,r.z) ? 0 : i ? (i.type === `puddle` ? 0.09 : 0.13) : n.onRoad > 0.5 ? 0.0035 : 0.0065;
    n.dirt = Math.min(0.96, (n.dirt || 0) + o * raceState.dirtMul * a * e);
  }
  (raceCars.forEach((t) => t.step(e)),
    physicsWorld.step(_T),
    raceState.mode !== "racing" && raceState.mode !== "finished" && !raceState.resultShown && holdGrid(),
    _T.drainContactForceEvents((t) => {
      if (raceState.mode !== `racing`) return;
      let n = t.collider1(),
        r = t.collider2(),
        i = t.totalForceMagnitude() * e,
        a = TT.get(n),
        o = TT.get(r);
      for (let [e, t] of [
        [a, r],
        [o, n],
      ]) {
        if (e === void 0) continue;
        let n = TT.has(t) ? `car` : gT.get(t) || `ground`,
          r = raceCars[e].hit(i, n);
        e === 0 && r > 0.08 && (hudMessage(r > 0.25 ? `💥 Mocne uderzenie!` : `💥 Uszkodzenie`), (ET = 1.2));
      }
    }));
  for (let t = 0; t < gridCount; t++) {
    let n = raceCars[t].body.translation();
    const progress=progressByCar[t];
    progress.update(n.x,n.z);
    if (!t && raceState.mode==="racing" && progress.cum>=0 && raceState.finished[0]==null) {
      if (raceState.lapStart===null) raceState.lapStart=raceState.raceTime;
      if (progress.lap>raceState.lapTimes.length) {
        raceState.lapTimes.push(raceState.raceTime-raceState.lapStart);
        raceState.lapStart=raceState.raceTime;
      }
    }
    let r = raceCars[t];
    if (raceState.mode === "racing") recoverStalledBot(t, e);
    raceState.mode === `racing` &&
      (limitsByCar[t].update(n.x, n.z, wheelPositionsXZ(r), e) &&
        raceState.finished[t] == null &&
        (returnToTrack(t), t === 0 && (hudMessage(`↩ Powrót na trasę (poza taśmą)`), (ET = 1.5))),
      (r.flipT = r.up().y < 0.25 ? (r.flipT || 0) + e : 0),
      (r.offT = progressByCar[t].offDist > 30 ? (r.offT || 0) + e : 0),
      (r.stuckT =
        t > 0 && r.spec.noReverse && raceState.finished[t] == null && Math.abs(r.speed) < 0.8
          ? (r.stuckT || 0) + e
          : 0),
      (r.flipT > 2.2 || r.offT > 3 || r.stuckT > 3 || n.y < -30) &&
        (returnToTrack(t), (r.flipT = r.offT = r.stuckT = 0)),
      raceState.finished[t] == null &&
        progressByCar[t].cum >= raceState.laps * routeSamples &&
        ((raceState.finished[t] = raceState.raceTime), t === 0 && !raceState.resultShown && finishRace()));
  }
}
var tO = new P(),
  nO = new P(),
  rO = !1,
  iO = 0,
  aO = new xn(),
  oO = new xn(),
  sO = new xn().setFromAxisAngle(new P(0, 1, 0), Math.PI),
  cO = mw(`mini`).getContext(`2d`),
  lO = Math.max(...raceTrack.P.map((e) => Math.max(Math.abs(e.x), Math.abs(e.z)))) * 1.12,
  uO = document.createElement(`canvas`);
uO.width = uO.height = 180;
{
  let e = uO.getContext(`2d`);
  if (
    ((e.lineWidth = isMX||isRadom?2.75:highDetail?3.4:isO2?3.05:5), (e.lineJoin = `round`), (e.strokeStyle = `rgba(255,255,255,.83)`), e.beginPath(), bw)
  ) {
    let t = raceTrack.data.size,
      n = bw.width / t;
    ((e.globalAlpha = 0.75),
      e.drawImage(bw, (t / 2 - lO) * n, (t / 2 - lO) * n, 2 * lO * n, 2 * lO * n, 0, 0, 180, 180),
      (e.globalAlpha = 1));
  }
  for (let t = 0; t <= routeSamples; t += 5) {
    let n = raceTrack.pointAt(t),
      r = (n.x / lO + 1) * 90,
      i = (n.z / lO + 1) * 90;
    t ? e.lineTo(r, i) : e.moveTo(r, i);
  }
  (e.closePath(), e.stroke());
  for(const ridge of raceTrack.ridges){
    e.beginPath();
    ridge.chain.forEach((p,k)=>{
      const x=(p.x/lO+1)*90,y=(p.z/lO+1)*90;
      k?e.lineTo(x,y):e.moveTo(x,y);
    });
    e.stroke();
  }
  if(raceTrack.approach){
    e.beginPath();e.strokeStyle="#42baff";e.lineWidth=3;
    raceTrack.approach.chain.forEach((p,k)=>{
      const x=(p.x/lO+1)*90,y=(p.z/lO+1)*90;
      k?e.lineTo(x,y):e.moveTo(x,y);
    });
    e.stroke();
  }
  const p=raceTrack.P[0], bearing=raceTrack.T[0];
  e.save();e.translate((p.x/lO+1)*90,(p.z/lO+1)*90);
  e.rotate(Math.atan2(bearing.z,bearing.x));
  e.fillStyle="#ffdf44";e.fillRect(-1.3,-5,2.6,10);e.restore();
}
function dO(e) {
  tT = e;
  let t = vehicleViews[0];
  if (t && t.mirrors)
    for (let n of t.mirrors)
      ((n.material.map = e ? Ew.texture : null),
        n.material.color.setHex(e ? 0xffffff : 9279391),
        (n.material.needsUpdate = !0));
}
function resizeScreen() {
  let e = innerWidth,
    t = innerHeight;
  (renderer3D.setSize(e, t, !1), (raceCamera.aspect = e / t), raceCamera.updateProjectionMatrix());
}
(addEventListener(`resize`, resizeScreen), resizeScreen());
var pO = performance.now(),
  mO = 0,
  hO = 0,
  gO = 0,
  _O = 0;
function renderFrame(e) {
  if (showroom.active) {
    pO = e;
    mO = 0;
    motors.studio(e);
    showroom.draw(e);
    requestAnimationFrame(renderFrame);
    return;
  }
  let t = Math.min(0.1, (e - pO) / 1e3);
  ((pO = e), (mO += t));
  let n = 0;
  for (; mO >= 1 / 60 && n++ < 5;) (physicsStep(1 / 60), (mO -= 1 / 60));
  motors.frame();
  (n >= 5 && (mO = 0),
    (function (e) {
      for (let t = 0; t < iE; t++)
        sE[t] >= 1 ||
          ((sE[t] += e / lE[t]),
          (oE[t * 3] += cE[t * 3] * e),
          (oE[t * 3 + 1] += cE[t * 3 + 1] * e),
          (oE[t * 3 + 2] += cE[t * 3 + 2] * e),
          uE[t] > 0 && uE[t] < 2.5
            ? (cE[t * 3 + 1] -= 9 * e)
            : ((cE[t * 3 + 1] += 0.6 * e), (cE[t * 3] *= 0.97), (cE[t * 3 + 2] *= 0.97)));
      ((aE.attributes.position.needsUpdate = !0),
        (aE.attributes.age.needsUpdate = !0),
        (aE.attributes.kind.needsUpdate = !0));
    })(t),
    (function (e) {
      if (raceState.mode === `racing`) {
        if (weatherTransition.t < 1) {
          weatherTransition.t = Math.min(1, weatherTransition.t + e / weatherTransition.dur);
          let t = interpolateWeather();
          ((weatherTransition.envT += e),
            applyWeather(t, weatherTransition.t >= 1 || weatherTransition.envT > 2),
            weatherTransition.envT > 2 && (weatherTransition.envT = 0));
          let n = weatherTransition.t > 0.5 ? weatherTransition.to : weatherTransition.from;
          n !== weatherTransition.puddlesSet &&
            (wetZones.apply(weatherProfiles[n].puddles, isJelenie ? 0 : weatherProfiles[n].mud),
            (weatherTransition.puddlesSet = n));
        } else
          ((weatherTransition.timer -= e),
            weatherTransition.timer > 0 ||
              (weatherTransition.to === `sunny`
                ? ((weatherTransition.from = `sunny`),
                  (weatherTransition.to = `fog`),
                  (weatherTransition.timer = 20 + Math.random() * 20))
                : ((weatherTransition.from = weatherTransition.to),
                  (weatherTransition.to = `sunny`),
                  (weatherTransition.timer = 35 + Math.random() * 45)),
              (weatherTransition.t = 0),
              (weatherTransition.envT = 0)));
      }
    })(t),
    hE.object.position.copy(raceCamera.position),
    gE.position.copy(raceCamera.position),
    hE.object.visible && hE.update(t),
    (function (e) {
      vehicleViews[0] &&
        vehicleViews[0].driver &&
        (vehicleViews[0].driver.visible = raceState.view !== `cockpit` || raceState.mode === `menu`);
      for (let t = 0; t < gridCount; t++) {
        let n = raceCars[t].body,
          r = n.translation(),
          i = n.rotation(),
          a = vehicleViews[t];
        (a.group.position.set(r.x, r.y, r.z),
          a.group.quaternion.set(i.x, i.y, i.z, i.w),
          a.dirt &&
            ((a.dirt.uDirt.value = raceCars[t].dirt || 0),
            (a.dirt.uBase.value = r.y - 0.85),
            (a.dirt.uDamage.value = raceCars[t].damage)));
        let o = raceCars[t].damage,
          s = vehicleCatalog[raceCars[t].vehicleKey]?.diesel;
        if (s) {
          let e =
              Math.max(0, raceCars[t].input.throttle || 0) *
              (1 - Math.min(1, Math.abs(raceCars[t].speed) / 25) * 0.6),
            n = (raceState.mode === `menu` ? 0.04 : 0.06) + e * 0.6;
          for (let a = 0; a < Math.floor(n) + +(Math.random() < n % 1); a++) {
            let n = rotateVector(i, s[0], s[1], s[2]),
              a = rotateVector(i, 0, 0.15, -1),
              o = raceCars[t].body.linvel();
            emitParticle(
              r.x + n.x,
              r.y + n.y,
              r.z + n.z,
              o.x * 0.3 + a.x * (1.5 + e * 3) + (Math.random() - 0.5) * 0.5,
              0.8 + Math.random() * 0.8 + e,
              o.z * 0.3 + a.z * (1.5 + e * 3) + (Math.random() - 0.5) * 0.5,
              4,
            );
          }
        }
        if (o > 0.35 && a.mirrors) for (let e of a.mirrors) e.parent.visible && (e.parent.visible = !1);
        if (o > 0.45 && Math.random() < (o - 0.35) * 1.2) {
          let e = rotateVector(i, (Math.random() - 0.5) * 0.4, 0.35, -1.1);
          emitParticle(
            r.x + e.x,
            r.y + e.y,
            r.z + e.z,
            (Math.random() - 0.5) * 0.6,
            1.2 + Math.random(),
            (Math.random() - 0.5) * 0.6,
            3,
          );
        }
        if (
          (a.steerWheel &&
            ((a._sw =
              (a._sw || 0) + (-(raceCars[t].input.steer || 0) * 2.4 - (a._sw || 0)) * Math.min(1, e * 12)),
            (a.steerWheel.rotation.z = a._sw)),
          a.tailMat)
        ) {
          let e = raceCars[t].input,
            n = e.brake > 0.1 || (e.throttle < -0.1 && raceCars[t].speed > 1);
          a.tailMat.emissiveIntensity = n ? 3.6 : 0.7;
        }
        for (let e = 0; e < 4; e++) {
          let n = raceCars[t].vc;
          if (
            (a.updateWheel(
              e,
              n.wheelSuspensionLength(e),
              e < 2 ? n.wheelSteering(e) : 0,
              raceCars[t].wheelAngle(e),
            ),
            n.wheelIsInContact(e) && Math.abs(raceCars[t].speed) > 1)
          ) {
            let r = n.wheelContactPoint(e);
            const skid=raceCars[t].slip[e];
            if(r && onConcrete(r.x,r.z)){
              if(skid>.085)tireMarks.mark(t*4+e,r.x,r.z,Math.min(1,skid*1.9));
              else tireMarks.lift(t*4+e);
            }else if(r)tireMarks.mark(t*4+e,r.x,r.z,.25+skid*1.5);
          } else tireMarks.lift(t * 4 + e);
          let r = raceCars[t].slip[e];
          if (r > 0.12 && n.wheelIsInContact(e) && Math.random() < 0.55) {
            let i = n.wheelContactPoint(e);
            if (i && !onConcrete(i.x,i.z)) {
              let e = raceCars[t].forward(),
                n = raceCars[t].input.throttle < 0 ? 1 : -1;
              for (let t = 0; t < 1; t++) {
                let t = 4 + Math.random() * 6 * r;
                emitParticle(
                  i.x - e.x * n * -0.3,
                  i.y + 0.12,
                  i.z - e.z * n * -0.3,
                  e.x * n * t + (Math.random() - 0.5) * 2,
                  1.5 + Math.random() * 3.5 * r,
                  e.z * n * t + (Math.random() - 0.5) * 2,
                  Math.random() < 0.6 ? 2 : 0,
                );
              }
            }
          }
          if (
            n.wheelIsInContact(e) &&
            Math.abs(raceCars[t].speed) > 4 &&
            (!isJelenie || !raceCars[t].zone) && (e >= 2 || raceCars[t].onRoad < 1) &&
            Math.random() < 0.28
          ) {
            let r = n.wheelContactPoint(e);
            if (!r || onConcrete(r.x,r.z)) continue;
            let i = raceCars[t].forward(),
              a = Math.abs(raceCars[t].speed);
            emitParticle(
              r.x,
              r.y + 0.15,
              r.z,
              -i.x * a * 0.15 + (Math.random() - 0.5) * 1.5,
              0.8 + Math.random() * 1.2,
              -i.z * a * 0.15 + (Math.random() - 0.5) * 1.5,
            );
          }
          let i = raceCars[t].zone;
          if (i && n.wheelIsInContact(e) && Math.abs(raceCars[t].speed) > 2.5) {
            let r = n.wheelContactPoint(e);
            if (!r) continue;
            let a = raceCars[t].forward(),
              o = Math.abs(raceCars[t].speed),
              s = i.type === `puddle` ? 3 : 2;
            for (let e = 0; e < s; e++)
              emitParticle(
                r.x,
                r.y + 0.1,
                r.z,
                -a.x * o * 0.25 + (Math.random() - 0.5) * 3.5,
                2 + Math.random() * (i.type === `puddle` ? 4.5 : 3),
                -a.z * o * 0.25 + (Math.random() - 0.5) * 3.5,
                i.type === `puddle` ? 1 : 2,
              );
          }
        }
      }
    })(t),
    (yC.uTime.value += t),
    tireMarks.update(t),
    (gO += t),
    (_O = (_O + 1) % 2) == 0 && crowd.update(gO),
    (function (e) {
      let t = raceCars[0],
        n = t.body.translation();
      if (raceState.mode === `menu`) {
        iO += e * 0.15;
        let t = new P(n.x, n.y + 1, n.z),
          r = new P(n.x + Math.cos(iO) * 9.5, n.y + 4.1, n.z + Math.sin(iO) * 9.5);
        (raceCamera.position.lerp(r, 1 - Math.exp(-3 * e)),
          raceCamera.lookAt(t),
          (rO = !1),
          raceCamera.near !== 0.3 && ((raceCamera.near = 0.3), raceCamera.updateProjectionMatrix()));
        return;
      }
      if (raceState.view === `cockpit`) {
        let r = t.body.rotation(),
          i = t.spec.eye,
          a = rotateVector(r, i.x, i.y, i.z);
        (raceCamera.position.set(n.x + a.x, n.y + a.y, n.z + a.z),
          oO.set(r.x, r.y, r.z, r.w).multiply(sO),
          (rO ||= (aO.copy(oO), !0)),
          aO.slerp(oO, 1 - Math.exp(-18 * e)),
          raceCamera.quaternion.copy(aO),
          (raceCamera.near = 0.08),
          (raceCamera.fov += (80 - raceCamera.fov) * Math.min(1, e * 4)),
          raceCamera.updateProjectionMatrix(),
          aT.target.position.set(n.x, n.y, n.z),
          aT.position.set(n.x + oT.x * 90, n.y + oT.y * 90, n.z + oT.z * 90));
        return;
      }
      raceCamera.near = 0.3;
      let r = t.forward(),
        i = Math.hypot(r.x, r.z) || 1,
        a = t.body.linvel(),
        o = Math.hypot(a.x, a.z),
        s = r.x / i,
        c = r.z / i;
      if (o > 6) {
        ((s = s * 0.6 + (a.x / o) * 0.4), (c = c * 0.6 + (a.z / o) * 0.4));
        let e = Math.hypot(s, c);
        ((s /= e), (c /= e));
      }
      let l = 7.5 + Math.min(3, o * 0.05),
        u = new P(n.x - s * l, n.y + 3, n.z - c * l),
        d = raceTrack.heightAt(u.x, u.z) + 1.3;
      u.y < d && (u.y = d);
      let f = new P(n.x + s * 5, n.y + 1.2, n.z + c * 5);
      ((rO ||= (tO.copy(u), nO.copy(f), !0)),
        tO.lerp(u, 1 - Math.exp(-5.5 * e)),
        nO.lerp(f, 1 - Math.exp(-8 * e)),
        raceCamera.position.copy(tO),
        raceCamera.lookAt(nO));
      let p = 62 + Math.min(16, o * 0.55);
      ((raceCamera.fov += (p - raceCamera.fov) * Math.min(1, e * 3)),
        raceCamera.updateProjectionMatrix(),
        aT.target.position.set(n.x, n.y, n.z),
        aT.position.set(n.x + oT.x * 90, n.y + oT.y * 90, n.z + oT.z * 90));
    })(t),
    (hO += t) > 0.1 &&
      ((hO = 0),
      (function () {
        if (raceState.mode === `menu`) return;
        let e = raceCars[0].damage,
          t = mw(`hDmg`);
        t &&
          ((t.textContent = Math.round(e * 100) + `%`),
          (t.style.color = e < 0.3 ? `#9be36b` : e < 0.65 ? `#ffc23a` : `#ff5a4a`));
        let n =
          limitsByCar[0] && raceState.mode === `racing` && raceState.finished[0] == null
            ? limitsByCar[0].outT
            : 0;
        n > 0.3
          ? (hudMessage(`⚠ Poza taśmą – powrót na trasę za ${Math.max(0, 3 - n).toFixed(1)} s`), (eE = !0))
          : eE && ET <= 0
            ? (hudMessage(``), (eE = !1))
            : ET > 0 && (ET -= 0.1) <= 0 && hudMessage(``);
        let r = standings(),
          i = Math.min(raceState.laps, Math.max(1, progressByCar[0].lap + 1));
        ((mw(`hLap`).textContent = progressByCar[0].entering ? "Wjazd" : `${i}/${raceState.laps}`),
          (mw(`hPos`).textContent = net ? String(net.count()) : `${r.findIndex((e) => e.k === 0) + 1}/${gridCount}`),
          (mw(`hTime`).textContent = formatTime(
            Math.round((raceState.finished[0] ?? raceState.raceTime) * 1e3),
          )),
          (mw(`hSpeed`).textContent = Math.round(Math.abs(raceCars[0].speed) * 3.6)));
        const completed=raceState.lapTimes;
        mw("lapSplit").textContent=completed.length ? "Okr. "+completed.length+"   "+formatTime(Math.round(1000*completed[completed.length-1])) : "";
        let a = mw(`standings`);
        ((net ? net.fill(a, { compact: true }) : (a.innerHTML = ``)),
          (net ? [] : r).forEach((e) => {
            let t = document.createElement(`li`);
            e.k === 0 && (t.className = `me`);
            let n = document.createElement(`i`);
            ((n.style.background = `#` + vehicleColors[e.k].toString(16).padStart(6, `0`)),
              t.append(
                n,
                playerLabels[e.k] +
                  (e.fin == null
                    ? `  ${Math.min(raceState.laps, Math.max(1, progressByCar[e.k].lap + 1))}/${raceState.laps}`
                    : ` ✓`),
              ),
              a.appendChild(t));
          }),
          (function () {
            (cO.clearRect(0, 0, 180, 180), cO.drawImage(uO, 0, 0));
            for (let e = gridCount - 1; e >= 0; e--) {
              let t = raceCars[e].body.translation();
              ((cO.fillStyle = `#` + vehicleColors[e].toString(16).padStart(6, `0`)),
                (cO.strokeStyle = `#fff`),
                cO.beginPath(),
                cO.arc((t.x / lO + 1) * 90, (t.z / lO + 1) * 90, e === 0 ? 5 : 4, 0, 7),
                cO.fill(),
                e === 0 && cO.stroke());
            }
            if (net) for (const p of net.peers.values()) if (p.pos) {
              const c = vehicleCatalog[p.viewKey];
              cO.fillStyle = `#` + (c ? c.color : 0xffffff).toString(16).padStart(6, `0`);
              cO.beginPath(); cO.arc((p.pos.x / lO + 1) * 90, (p.pos.z / lO + 1) * 90, 4, 0, 7); cO.fill();
            }
          })());
      })()));
  net && net.tick(t);
  let r = raceState.view === `cockpit` && raceState.mode !== `menu`;
  (r !== tT && dO(r),
    r &&
      nT++ % (vw ? 3 : 1) == 0 &&
      (function () {
        let e = raceCars[0],
          t = e.body.translation(),
          n = e.body.rotation(),
          r = e.spec.eye,
          i = rotateVector(n, 0, r.y + 0.4, r.z - 0.3);
        (eT.position.set(t.x + i.x, t.y + i.y, t.z + i.z), eT.quaternion.set(n.x, n.y, n.z, n.w));
        let a = vehicleViews[0].group.visible;
        ((vehicleViews[0].group.visible = !1),
          (renderer3D.shadowMap.autoUpdate = !1),
          renderer3D.setRenderTarget(Ew),
          renderer3D.render(raceScene, eT),
          renderer3D.setRenderTarget(null),
          (renderer3D.shadowMap.autoUpdate = !0),
          (vehicleViews[0].group.visible = a));
      })(),
    renderer3D.render(raceScene, raceCamera),
    requestAnimationFrame(renderFrame));
}
(assembleGrid(), resetRace());
function trackPicker(){
  preferences.setItem("wyscig.tracks5",activeKey);
  document.title=trackInfo.name+" · "+directionLabel+" · Szambowozy w necie";
  document.getElementById("trackInfo").textContent=trackInfo.name+"  /  "+trackInfo.region;
  document.getElementById("trackCredit").textContent=trackInfo.credit;
  const full=document.querySelector('a[href="ranking.html"]');
  if(full) full.href += "?tor="+activeKey;
  function loadCourse(key,reverse){
    const target=key+(reverse?"_rev":"");
    if (activeKey===target) return;
    preferences.setItem("wyscig.name",mw("name").value);
    preferences.setItem("wyscig.vehicle",raceState.vehicle);
    preferences.setItem("wyscig.tracks5",target);
    const url=new URL(location.href);
    url.searchParams.set("tor",target);
    mw("loading").textContent="Wczytywanie · "+tracks[key].name+" · "+(reverse?"Odwrotny":"Normalny");
    mw("loading").classList.remove("hidden");
    location.replace(url.href);
  }
  for(const button of document.querySelectorAll("#direction button")){
    const reverse=button.dataset.reverse==="1";
    button.setAttribute("aria-pressed",reverseMode===reverse);
    button.onclick=()=>loadCourse(baseKey,reverse);
  }
  for(const button of document.querySelectorAll("#tracks button")){
    const key=button.dataset.track, data=tracks[key].data;
    const curve=new Cu(data.loop.map(([x,z])=>new P(x,0,z)),true,"centripetal");
    curve.arcLengthDivisions=4000;
    const points=curve.getSpacedPoints(360);
    const svg=button.querySelector("svg"), x=points.map(p=>p.x), z=points.map(p=>p.z);
    const left=Math.min(...x), top=Math.min(...z);
    svg.setAttribute("viewBox",[left-10,top-10,Math.max(...x)-left+20,Math.max(...z)-top+20].join(" "));
    const shape=document.createElementNS(svg.namespaceURI,"path");
    shape.setAttribute("d","M"+points.map(p=>p.x.toFixed(1)+","+p.z.toFixed(1)).join("L")+"Z");
    svg.append(shape);
    const start=document.createElementNS(svg.namespaceURI,"circle");
    for (const [a,b] of Object.entries({cx:data.start[0],cy:data.start[1],r:9})) start.setAttribute(a,b);
    svg.append(start);
    button.querySelector("b").textContent=Math.round(curve.getLength()).toLocaleString("pl-PL")+" m";
    button.setAttribute("aria-pressed",key===baseKey);
    button.onclick=()=>loadCourse(key,key===baseKey && reverseMode);
  }
}
trackPicker();
function addRoutePreview(){
  const view=mw("routePreview"),c=view.getContext("2d");
  view.setAttribute("aria-label",trackInfo.name+" · "+directionLabel+(isJelenie?(reverseMode?". Start przy żółtej linii, następnie nawroty na betonowym placu.":". Start na dojeździe z północy, pomiar od żółtej linii."):isKlapowo?(reverseMode?". Start i meta na żółtej linii, wyjazd na północny wschód.":". Start na niebieskim dojeździe w stronę stawu. Pomiar przy żółtej linii."):isLask?". Start i meta na żółtej linii, odcinek przy hali i południowy nawrót.":isRadom?". Start z placu na wschodzie. Wjazd na niebiesko, pętla na czerwono, pomiar na żółtej linii.":isMX?". Wyjazd spod zabudowań, pomiar na żółtej linii.":isO2?". Brama na żółtej linii. Start "+(raceTrack.reverse?"na północ.":"na południe."):""));
  const path=raceTrack.P, origin=path[0], bearing=raceTrack.T[0];
  const draw=()=>{
    if(!view.clientHeight||!view.clientWidth)return;
    const w=view.width=view.clientWidth*3,h=view.height=view.clientHeight*3;
    const scale=Math.min(w/(isJelenie?225:isKlapowo?161:isLask?165:isMX?175:isDakar?368:isRadom?312:isO2?485:246),h/(isJelenie?197:isKlapowo?262:isLask?296:isMX?419:isDakar?179:isRadom?323:isO2?292:235));
    const offX=w/2-(isJelenie ? 2 : isLask ? 14 : isMX ? 17 : 0)*scale,offY=h/2-(isJelenie?2:isKlapowo?-6:isDakar?17:isRadom?9:isMX?28:0)*scale;
    c.translate(offX,offY);c.scale(scale,scale);
    c.fillStyle="#1d302d";c.fillRect(-offX/scale,-offY/scale,w/scale,h/scale);
    if(bw) c.drawImage(bw,-mapHalf,-mapHalf,2*mapHalf,2*mapHalf);
    const shade=c.createLinearGradient(-offX/scale,0,(w-offX)/scale,0);
    shade.addColorStop(0,"#081618e0");shade.addColorStop(.5,"#0b171b58");shade.addColorStop(1,"#081618e0");
    c.fillStyle=shade;c.fillRect(-offX/scale,-offY/scale,w/scale,h/scale);
    function line(points,color,close){
      c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z));if(close)c.closePath();
      c.lineJoin="round";c.lineCap="round";
      c.lineWidth=(isMX?4.1:5)*3/scale;c.strokeStyle="#141614cb";c.stroke();
      c.lineWidth=(isMX?2.1:2.45)*3/scale;c.strokeStyle=color;c.stroke();
    }
    if(raceTrack.approach)line(raceTrack.approach.chain,"#62c6ff",false);
    for(const ridge of raceTrack.ridges)line(ridge.chain,"#ff5642",false);
    line(path,isMX||highDetail||isRadom?"#ff5642":isO2?"#ff7444":"#fff4e8",true);
    if(isMX||highDetail||isRadom||isO2){
      c.save();c.translate(origin.x,origin.z);c.rotate(Math.atan2(bearing.z,bearing.x));
      c.fillStyle="#ffda40";c.fillRect(-5/scale,-27/scale,10/scale,54/scale);c.restore();
    }
    const idx=highDetail?27:isMX?53:isRadom?34:isO2?19:0, lane=sideStart && raceTrack.approach,
          pt=lane?lane.chain[10]:path[idx], dir=lane?lane.tangentAt(10-lane.steps):raceTrack.T[idx];
    c.translate(pt.x,pt.z);c.rotate(Math.atan2(dir.z,dir.x));c.scale(3/scale,3/scale);
    c.beginPath();c.moveTo(9,0);c.lineTo(-7,-6);c.lineTo(-4,0);c.lineTo(-7,6);c.closePath();
    c.fillStyle=sideStart?"#62c6ff":(isMX||highDetail||isRadom||isO2)?"#fff":"#ff813e";c.lineWidth=1.5;c.strokeStyle="#231607";c.stroke();c.fill();
  };
  if(isMX||highDetail||isRadom||isO2)mw("mapKey").hidden=false;
  if(sideStart && raceTrack.approach)mw("mapKey").children[1].textContent="Start";
  if(isO2||(highDetail && !raceTrack.approach)){
    mw("mapKey").classList.add("two");
    mw("mapKey").lastElementChild.textContent="Start / meta";
  }
  new ResizeObserver(draw).observe(view);
  draw();
}
addRoutePreview();


const motors = installMotors(raceState,raceCars,preferences);
const showroom = setupShowroom({
  renderer: renderer3D,
  scene: raceScene,
  garage: vehicleCatalog,
  order: vehicleKeys,
  state: raceState,
  cars: raceCars,
  visuals: vehicleViews,
  select: (key) => {
    if (key !== raceState.vehicle) document.querySelector('#vehicles [data-v="' + key + '"]').click();
  },
  build: (key) => vehicleCatalog[key].build(vehicleCatalog[key].color, vehicleCatalog[key].number, tireSpecs.bighorn),
});
var yO = raceCars[0].body.translation();
(raceCamera.position.set(yO.x + 9.5, yO.y + 4.1, yO.z),
  raceCamera.lookAt(yO.x, yO.y, yO.z),
  refreshRanking(),
  mw(`loading`).classList.add(`hidden`),
  requestAnimationFrame(renderFrame),
  (window.__game = {
    state: raceState,
    cars: raceCars,
    progs: progressByCar,
    track: raceTrack,
    bots: driversAI,
  }));

// ---------- tryb online ----------
if (onlineMode) {
  document.body.classList.add("online");
  document.querySelector("#menu .sub").innerHTML = "3 okrążenia <i></i> gracze online, bez botów <i></i> czat głosowy";
  mw("hPos").previousElementSibling.textContent = "ONLINE";
  const trackNames = (key) => {
    const k = courseKey(String(key));
    const t = tracks[String(k).replace(/_rev$/, "")];
    return t ? t.name + (String(k).endsWith("_rev") ? " ↺" : "") : null;
  };
  net = createNet({
    Vector3: P, Quaternion: xn, scene: raceScene, camera: raceCamera,
    catalog: vehicleCatalog, tire: tireSpecs.bighorn, trackKey: yw, formatTime, trackNames,
    getName: () => (mw("name").value || "Gracz").trim() || "Gracz",
    getStatus: () => {
      const fin = raceState.finished[0];
      return {
        name: (mw("name").value || "Gracz").trim() || "Gracz",
        veh: raceState.vehicle, track: yw,
        mode: raceState.mode === "racing" && fin != null ? "finished" : raceState.mode,
        lap: Math.max(0, progressByCar[0]?.lap ?? 0), laps: raceState.laps,
        time: Math.round((raceState.raceTime || 0) * 1000),
        fin: fin != null ? Math.round(fin * 1000) : null,
        best: raceState.bestOnline ?? null,
      };
    },
    getLocal: () => {
      const car = raceCars[0], b = car.body, p = b.translation(), q = b.rotation(), v = b.linvel(), vc = car.vc, inp = car.input;
      const w = [0, 1, 2, 3].map((k) => vc.wheelSuspensionLength(k));
      w.push(vc.wheelSteering(0), vc.wheelSteering(1), ...[0, 1, 2, 3].map((k) => car.wheelAngle(k)));
      return { p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w], v: [v.x, v.y, v.z], w, steer: inp.steer || 0,
        brake: inp.brake > 0.1 || (inp.throttle < -0.1 && car.speed > 1), dirt: car.dirt || 0, damage: car.damage || 0 };
    },
  });
  window.__game.net = net;
  // Mikrofon jest zawsze otwarty. Przeglądarka pyta o zgodę przy pierwszym kliknięciu.
  const micBtn = mw("micBtn"), list = mw("netList"), status = mw("netStatus"), micLine = mw("netMic"), inAppHint = mw("netInApp");
  const paintMic = () => {
    micBtn.classList.toggle("live", net.micLive());
    micBtn.classList.toggle("speaking", net.micLevel() > 0.02);
    micBtn.textContent = net.micLive() ? "🎙" : "🎙✕";
    micBtn.title = net.micLive() ? "Mikrofon włączony" : net.micError || "Mikrofon czeka na zgodę";
  };
  const unlock = () => { net.unlockAudio(); setTimeout(paintMic, 1500); };
  addEventListener("pointerdown", unlock, { capture: true });
  addEventListener("keydown", unlock, { capture: true });
  list.addEventListener("click", (e) => { const li = e.target.closest("[data-mute]"); if (li) net.toggleMute(li.dataset.mute); });
  setInterval(() => {
    const n = net.count();
    status.textContent = net.status === "Online" ? (n > 1 ? `Online · ${n} graczy` : "Online · czekasz na innych graczy") : net.status;
    const ms = net.micState();
    micLine.className = ms;
    micLine.textContent = ms === "on" ? "🎙 Mikrofon włączony – inni cię słyszą"
      : ms === "asking" ? "🎙 Zezwól na mikrofon w okienku przeglądarki"
      : ms === "error" ? "🎙✕ " + net.micError + (net.inApp ? ". Otwórz grę w Chrome: ⋮ → Otwórz w przeglądarce" : "")
      : "🎙 Dotknij ekranu, aby włączyć mikrofon";
    inAppHint.hidden = !net.inApp;
    if (raceState.mode === "menu") net.fill(list);
    paintMic();
  }, 300);
  paintMic();
  net.start();
}
