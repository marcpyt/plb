import {
  n as Scene,
  t as Fog,
  bp as Camera,
  cp as HemisphereLight,
  em as DirectionalLight,
  F as Color,
  P as Vector3,
  I as Mesh,
  L as Material,
  gs as Unlit,
  fu as Cylinder,
  uu as Box,
  ou as CanvasTexture,
  vt as sRGB,
} from "./engine.js";

const el = (id) => document.getElementById(id);
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
function studio() {
  const scene = new Scene();
  scene.background = new Color(0x19232d);
  scene.fog = new Fog(0x19232d, 8.5, 23);
  scene.add(new HemisphereLight(0xfffaff, 0x899ca8, 1.42));
  const key = new DirectionalLight(0xfff6e8, 2.7);
  key.position.set(3.2, 6, 3);
  key.castShadow = true;
  key.shadow.mapSize.set(innerWidth < 900 ? 1024 : 2048, innerWidth < 900 ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, bottom: -3, top: 3, near: 0.1, far: 16 });
  key.shadow.normalBias = 0.007;
  key.shadow.bias = -0.00015;
  key.shadow.radius = 3;
  const edge = new DirectionalLight(0xb5dcff, 3.8);
  edge.position.set(-4, 3, -2);
  const fill = new DirectionalLight(0xffe6d3, 1.2);
  fill.position.set(-1, 1, 6);
  scene.add(key, edge, fill);
  const floor = new Mesh(new Cylinder(60, 60, 0.04, 100), new Material({ color: 0x303b45, roughness: 0.94 }));
  floor.position.y = -0.095;
  floor.receiveShadow = true;
  scene.add(floor);
  const plinth = new Mesh(
    new Cylinder(2.76, 2.77, 0.066, 128),
    new Material({ color: 0x151b21, roughness: 0.47, metalness: 0.45 }),
  );
  plinth.position.y = -0.04;
  scene.add(plinth);
  const band = new Mesh(new Cylinder(2.765, 2.765, 0.009, 128, 1, true), new Unlit({ color: 0xff6932 }));
  band.position.y = -0.045;
  scene.add(band);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1536;
  const ctx = canvas.getContext("2d");
  ctx.translate(768, 768);
  const grad = ctx.createRadialGradient(0, 0, 120, 0, 0, 768);
  grad.addColorStop(0, "#202a33");
  grad.addColorStop(0.64, "#53606c");
  grad.addColorStop(1, "#303a43");
  ctx.fillStyle = grad;
  ctx.fillRect(-768, -768, 1536, 1536);
  function circle(r, color, w) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  circle(752, "#8a989f", 2);
  circle(692, "#78848b", 1.8);
  circle(675, "#424e59", 3);
  for (let i = 0; i < 180; i++) {
    ctx.rotate(Math.PI / 90);
    ctx.fillStyle = i % 15 === 0 ? "#ff7b37" : i % 5 === 0 ? "#aab4bb" : "#78848b";
    ctx.fillRect(-1, 696, i % 15 === 0 ? 9 : 2, i % 5 === 0 ? 32 : 12);
  }
  ctx.scale(0.72, 1.36);
  const ao = ctx.createRadialGradient(0, 0, 30, 0, 0, 372);
  ao.addColorStop(0, "#000000dd");
  ao.addColorStop(0.59, "#00000099");
  ao.addColorStop(1, "#00000000");
  ctx.fillStyle = ao;
  ctx.fillRect(-375, -375, 750, 750);
  const map = new CanvasTexture(canvas);
  map.colorSpace = sRGB;
  map.anisotropy = 4;
  const platform = new Mesh(
    new Cylinder(2.75, 2.75, 0.012, 160),
    new Material({ map, roughness: 0.83, metalness: 0.16 }),
  );
  platform.position.y = -0.006;
  platform.receiveShadow = true;
  scene.add(platform);
  const pads = [];
  const base = new Material({ color: 0x343b43, roughness: 0.42, metalness: 0.4 }),
    cap = new Material({ color: 0xe75e22, roughness: 0.7 });
  for (let i = 0; i < 4; i++) {
    const piston = new Mesh(new Box(0.44, 1, 0.62), base),
      plate = new Mesh(new Box(0.449, 0.018, 0.63), cap);
    plate.receiveShadow = piston.receiveShadow = true;
    scene.add(piston, plate);
    pads.push({ piston, plate });
  }
  return { scene, pads };
}
export function setupShowroom({ renderer, scene, garage, order, state, cars, visuals, select, build }) {
  // Pojazdy, których nie ma na polu startowym (tryb online = tylko auto gracza), budujemy raz na potrzeby showroomu.
  const spares = new Map();
  const spare = (key) => { if (!spares.has(key)) spares.set(key, build(key)); return spares.get(key); };
  const panel = el("showroom"),
    orbit = el("srOrbit"),
    cam = new Camera(34, 1, 0.025, 90),
    menu = el("menu");
  const travel = el("srTravel"),
    steer = el("srSteer"),
    cameraTarget = new Vector3();
  const pointers = new Map();
  let room = null,
    current = null,
    automatic = false,
    frozen = null,
    rigOnly = false,
    shot = "all",
    index = 0,
    phase = 0,
    clock = 0,
    oldExposure;
  let yaw = 0.86,
    pitch = 0.245,
    zoom = 1,
    selectedKey;
  function setView(preset) {
    shot = preset;
    yaw = shot === "all" ? 0.86 : shot === "front" ? 0.19 : Math.PI - 0.19;
    pitch = shot === "all" ? 0.245 : 0.076;
    zoom = 1;
    panel
      .querySelectorAll("[data-shot]")
      .forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.shot === shot)));
  }
  function toggleRig(on) {
    rigOnly = on;
    el("srRig").setAttribute("aria-pressed", String(on));
    if (!current) return;
    for (const [obj, visible] of current.visibility)
      obj.visible = on ? obj === current.model.updateWheel.rig : visible;
  }
  function auto(on) {
    frozen =
      automatic && !on && current
        ? [0, Math.PI, Math.PI + 0.55, 0.55].map((d) => 0.5 + 0.44 * Math.sin(phase + d))
        : null;
    automatic = on;
    const btn = el("srAuto");
    btn.setAttribute("aria-pressed", String(on));
    btn.querySelector("span").textContent = on ? "Zatrzymaj test" : "Test zawieszenia";
    btn.querySelector("path").setAttribute("d", on ? "M5 5h14v14H5Z" : "M7 4 20 12 7 20Z");
  }
  function release() {
    if (!current) return;
    const { model, visibility, position, rotation, isSpare } = current;
    for (const [node, visible] of visibility) node.visible = visible;
    model.group.position.copy(position);
    model.group.quaternion.copy(rotation);
    if (isSpare) model.group.removeFromParent();
    else scene.add(model.group);
    current = null;
  }
  function change(i) {
    release();
    index = (i + order.length) % order.length;
    selectedKey = order[index];
    const slot = cars.findIndex((c) => c.vehicleKey === selectedKey);
    const model = slot >= 0 ? visuals[slot] : spare(selectedKey);
    const { group, spec } = model;
    current = {
      model,
      isSpare: slot < 0,
      position: group.position.clone(),
      rotation: group.quaternion.clone(),
      visibility: group.children.map((n) => [n, n.visible]),
    };
    room.scene.add(group);
    group.position.set(0, 0, 0);
    group.quaternion.identity();
    if (model.dirt) {
      model.dirt.uDirt.value = 0;
      model.dirt.uDamage.value = 0;
    }
    el("srName").textContent = spec.name;
    el("srStats").dataset.vehicle = selectedKey;
    el("srIndex").textContent = String(index + 1).padStart(2, "0");
    el("srTotal").textContent = String(order.length).padStart(2, "0");
    el("srStats").textContent =
      (selectedKey === "st4" ? "Nr 313  ·  " : "") + spec.mass +
      " kg  ·  " +
      (spec.power / 735.5).toLocaleString("pl-PL", { maximumFractionDigits: 1 }) +
      " KM  ·  " +
      (spec.drive === "awd" ? "4x4" : "napęd na tył") +
      "  ·  Rozstaw osi " +
      Math.round(spec.wheelbase * 1000) +
      " mm";
    toggleRig(rigOnly);
  }
  function open() {
    if (current || state.mode !== "menu") return;
    if (!room) room = studio();
    oldExposure = renderer.toneMappingExposure;
    renderer.toneMappingExposure = 1.03;
    document.body.classList.add("inspecting");
    menu.classList.add("hidden");
    panel.classList.remove("hidden");
    auto(false);
    rigOnly = false;
    setView("all");
    phase = 0;
    clock = 0;
    steer.value = 0;
    change(order.indexOf(state.vehicle));
    travel.value = Math.round((100 * 9.81) / 152 / current.model.updateWheel.axles[0].travel);
    orbit.focus({ preventScroll: true });
  }
  function close(accept) {
    if (!current) return;
    auto(false);
    frozen = null;
    pointers.clear();
    release();
    renderer.toneMappingExposure = oldExposure;
    panel.classList.add("hidden");
    menu.classList.remove("hidden");
    document.body.classList.remove("inspecting");
    if (accept) select(selectedKey);
    el("srOpen").focus({ preventScroll: true });
  }
  function draw(now) {
    const model = current.model,
      { spec, updateWheel } = model;
    if (automatic) {
      phase += Math.min(0.1, (now - (clock || now)) * 0.001) * 2.1;
      travel.value = Math.round(50 + 44 * Math.sin(phase));
      steer.value = Math.round(28 * Math.sin(phase * 0.56));
    }
    clock = now;
    const steering = (+steer.value * Math.PI) / 180;
    el("srSteerOut").value = steer.value + "°";
    el("srTravelOut").value = travel.value + "%";
    const padLift = automatic || frozen ? 0.065 : 0;
    let base = -Infinity;
    for (let k = 0; k < 4; k++) {
      const g = updateWheel.axles[k];
      const factor = automatic
        ? 0.5 + 0.44 * Math.sin(phase + [0, Math.PI, Math.PI + 0.55, 0.55][k])
        : frozen
          ? frozen[k]
          : +travel.value * 0.01;
      const length = g.rest - factor * g.travel;
      updateWheel(k, length, k < 2 ? steering : 0, 0);
      base = Math.max(base, spec.wheelRadius - model.wheels[k].pivot.position.y);
    }
    if (model.steerWheel) model.steerWheel.rotation.z = -steering * 3.25;
    model.group.position.y = rigOnly ? 1.06 : base + padLift;
    room.pads.forEach(({ plate, piston }, k) => {
      const p = model.wheels[k].pivot.position;
      const h = base + padLift + p.y - spec.wheelRadius;
      plate.visible = piston.visible = !rigOnly && h > 0.02;
      if (plate.visible) {
        plate.position.set(p.x, h - 0.009, p.z);
        piston.position.set(p.x, (h - 0.018) / 2, p.z);
        piston.scale.y = h - 0.018;
        plate.rotation.y = piston.rotation.y = k < 2 ? steering : 0;
      }
    });
    const w = innerWidth,
      h = innerHeight,
      tall = w <= 620 && h > w,
      short = h <= 560 && w > h;
    const detail = shot !== "all";
    const wide = w / h;
    const tablet = !short && !tall && w <= 1010;
    const radius =
      ((detail ? Math.max(3.3, 4.45 / wide) : Math.max(tablet ? 6.95 : 6.16, 7.55 / wide)) *
        (short ? 1.045 : 1)) /
      zoom;
    room.scene.fog.near = radius + 3;
    room.scene.fog.far = radius + 18;
    const offX = tall ? 0 : short ? 0.085 : w > 1000 ? 0.075 : 0.03;
    const offY = tall ? -0.015 : short ? -0.032 : tablet ? -0.069 : -0.01;
    const y = rigOnly ? 0.78 : detail ? 0.48 : 0.78;
    cameraTarget.set(0, y, detail ? (shot === "front" ? 1 : -1) * spec.wheelZ : 0);
    cam.setViewOffset(w, h, -w * offX, -h * offY, w, h);
    cam.position.set(
      Math.sin(yaw) * Math.cos(pitch) * radius,
      Math.sin(pitch) * radius,
      Math.cos(yaw) * Math.cos(pitch) * radius,
    );
    cam.position.add(cameraTarget);
    cam.position.y = Math.max(0.08, cam.position.y);
    cam.lookAt(cameraTarget);
    renderer.render(room.scene, cam);
  }
  el("srOpen").onclick = open;
  el("srBack").onclick = () => close(false);
  el("srSelect").onclick = () => close(true);
  el("srPrev").onclick = () => change(index - 1);
  el("srNext").onclick = () => change(index + 1);
  panel.querySelectorAll("[data-shot]").forEach((btn) => (btn.onclick = () => setView(btn.dataset.shot)));
  el("srRig").onclick = () => toggleRig(!rigOnly);
  el("srAuto").onclick = () => auto(!automatic);
  travel.oninput = steer.oninput = () => {
    auto(false);
    frozen = null;
  };
  el("srHome").onclick = () => {
    setView("all");
    auto(false);
    frozen = null;
    steer.value = 0;
    travel.value = 20;
  };
  const scale = (ratio) => (zoom = clamp(zoom * ratio, 0.73, 3.4));
  el("srPlus").onclick = () => scale(1.16);
  el("srMinus").onclick = () => scale(1 / 1.16);
  orbit.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      scale(Math.exp(-clamp(e.deltaY, -160, 160) * 0.0015));
    },
    { passive: false },
  );
  orbit.onpointerdown = (e) => {
    orbit.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    orbit.focus();
  };
  orbit.onpointermove = (e) => {
    const v = pointers.get(e.pointerId);
    if (!v) return;
    if (pointers.size === 1) {
      yaw -= (e.clientX - v[0]) * 0.009;
      pitch = clamp(pitch + (e.clientY - v[1]) * 0.007, -0.19, 1.45);
    } else {
      const other = [...pointers.values()].find((p) => p !== v);
      scale(
        Math.hypot(e.clientX - other[0], e.clientY - other[1]) /
          Math.max(1, Math.hypot(v[0] - other[0], v[1] - other[1])),
      );
    }
    v[0] = e.clientX;
    v[1] = e.clientY;
  };
  orbit.onpointerup =
    orbit.onpointercancel =
    orbit.onlostpointercapture =
      (e) => pointers.delete(e.pointerId);
  addEventListener("keydown", (e) => {
    if (!current) return;
    if (e.code === "Escape") {
      e.preventDefault();
      close(false);
      return;
    }
    if (e.target.tagName === "INPUT") return;
    if (e.code === "ArrowRight") change(index + 1);
    else if (e.code === "ArrowLeft") change(index - 1);
    else if (e.key === "+" || e.key === "=") scale(1.13);
    else if (e.key === "-") scale(1 / 1.13);
    else return;
    e.preventDefault();
  });
  return {
    get active() {
      return !!current;
    },
    draw,
  };
}
