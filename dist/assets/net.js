// Tryb online: lobby przez mp.php, potem WebRTC peer-to-peer (dane jazdy + głos).
// Każdy gracz symuluje tylko swój pojazd. Cudze auta to "duchy" bez fizyki.
const ICE = window.MP_ICE || [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];
// ?relay=1 w adresie wymusza połączenie przez TURN (do sprawdzenia, czy przekaźnik działa).
const FORCE_RELAY = /[?&]relay=1/.test(location.search);
const STATE_HZ = 20, INFO_MS = 1000, DELAY_MS = 110;
const r3 = (x) => Math.round(x * 1000) / 1000;
const MIC = {
  on: ["🎙", "mikrofon włączony"], asking: ["🎙?", "czeka na zgodę"], idle: ["🎙…", "mikrofon jeszcze nie włączony"],
  denied: ["🎙✕", "nie zezwolił na mikrofon"], none: ["🎙✕", "przeglądarka bez mikrofonu"], http: ["🎙✕", "mikrofon wymaga HTTPS"],
};
// Nazwa przeglądarki i systemu, pokazywana innym graczom obok nicku.
function browserLabel(ua = navigator.userAgent) {
  const app = /Messenger|Orca/i.test(ua) ? "Messenger"
    : /FBAN|FBAV|FB_IAB|FBIOS/i.test(ua) ? "Facebook" : /Instagram/i.test(ua) ? "Instagram"
    : /; wv\)/.test(ua) ? "WebView" : /SamsungBrowser/i.test(ua) ? "Samsung" : /Firefox|FxiOS/i.test(ua) ? "Firefox"
    : /EdgA?\/|EdgiOS|Edg\//i.test(ua) ? "Edge" : /OPR\/|Opera/i.test(ua) ? "Opera" : /CriOS|Chrome/i.test(ua) ? "Chrome"
    : /Safari/i.test(ua) ? "Safari" : "Przeglądarka";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad|iPod/i.test(ua) ? "iOS" : "PC";
  return app + " · " + os;
}

export function createNet(o) {
  const { Vector3, Quaternion, scene, camera, catalog, tire, trackKey, formatTime, trackNames } = o;
  const peers = new Map();
  let ice = ICE;
  const net = { hasTurn: false, id: null, key: null, status: "Łączenie…", peers, micMode: "open", talking: false, full: false };
  let outbox = [], pollTimer = 0, joinedAt = 0, polling = false, stopped = false;
  let micPending = false, ctx = null, master = null, mic = null, micAnalyser = null, micLevel = 0;
  const labels = document.getElementById("netLabels");
  const tmpV = new Vector3(), tmpQ = new Quaternion(), tmpQ2 = new Quaternion(), fwd = new Vector3();
  net.micMode = "open";

  // ---------- lobby ----------
  async function api(a, body) {
    const r = await fetch("mp.php?a=" + a, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || "HTTP " + r.status); e.code = r.status; throw e; }
    return j;
  }
  async function join() {
    try {
      const j = await api("join", { name: o.getName(), st: lobbyState(), id: net.id, key: net.key });
      if (Array.isArray(j.ice) && j.ice.length) { ice = ICE.concat(j.ice); net.hasTurn = true; }
      net.id = j.id; net.key = j.key; net.joined = true; net.full = false; joinedAt = performance.now();
      net.status = "Online";
      syncPeers(j.peers);
      schedule(300);
    } catch (e) {
      console.warn("[net] join", String(e));
      net.full = e.code === 503;
      net.status = net.full ? "Pokój pełny – czekam na miejsce" : "Brak połączenia z serwerem (" + e.message + ")";
      setTimeout(join, net.full ? 8000 : 5000);
    }
  }
  function schedule(ms) { clearTimeout(pollTimer); if (!stopped) pollTimer = setTimeout(poll, ms); }
  async function poll() {
    if (polling || !net.joined) return;
    polling = true;
    const out = outbox; outbox = [];
    let j = null;
    try {
      j = await api("poll", { id: net.id, key: net.key, name: o.getName(), st: lobbyState(), out });
    } catch (e) {
      console.warn("[net] poll", String(e));
      if (e.code === 401) { net.joined = false; polling = false; join(); return; }
      outbox = out.concat(outbox);
    }
    if (j) {
      try { syncPeers(j.peers); } catch (e) { console.warn("[net] peers", String(e)); }
      for (const m of j.msgs || []) onSignal(m.from, m.d);
    }
    polling = false;
    const busy = [...peers.values()].some((p) => !p.open) || performance.now() - joinedAt < 8000 || outbox.length;
    schedule(busy ? 900 : 2500);
  }
  function send(to, d) { outbox.push({ to, d }); schedule(50); }

  function syncPeers(list) {
    const ids = new Set(list.map((p) => p.id));
    // Lobby służy tylko do poznania się. Działającego połączenia nie zrywamy, gdy ktoś chwilowo zniknie z listy.
    const now = performance.now();
    for (const [id, p] of peers) {
      if (p.open && now - p.lastMsg > 30000) closePc(p);
      if (!ids.has(id) && !p.open && now - p.created > 20000) dropPeer(id);
    }
    for (const { id, name, br, mic } of list) {
      let p = peers.get(id);
      if (!p) { p = newPeer(id, name); peers.set(id, p); }
      p.br = br || ""; p.mic = mic || "idle";
      p.name = p.info?.name || name;
      // Pary łączy gracz o mniejszym id, więc nie ma dwóch ofert naraz.
      if (!p.pc && net.id < id && performance.now() >= p.retryAt) offer(p);
    }
  }
  function newPeer(id, name) {
    return { id, name, pc: null, dc: null, open: false, info: null, snaps: [], off: null, view: null, viewKey: null,
      label: null, audio: null, level: 0, nego: 0, fails: 0, lastOffer: null, sig: Promise.resolve(), retryAt: 0, lastInfo: 0, lastMsg: performance.now(), created: performance.now() };
  }

  // ---------- WebRTC ----------
  function makePc(p) {
    const pc = new RTCPeerConnection({ iceServers: ice, iceTransportPolicy: FORCE_RELAY && net.hasTurn ? "relay" : "all" });
    p.pc = pc; p.open = false;
    p.dc = pc.createDataChannel("g", { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
    p.dc.onopen = () => { p.open = true; p.fails = 0; checkRoute(p); p.lastMsg = performance.now(); sendInfo(p, true); };
    p.dc.onclose = () => { p.open = false; };
    p.dc.onmessage = (e) => onData(p, e.data);
    pc.ontrack = (e) => attachAudio(p, e.streams[0] || new MediaStream([e.track]));
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        if (p.pc === pc) { closePc(p); p.fails++; p.retryAt = performance.now() + 4000; }
      }
    };
    return pc;
  }
  // Czy połączenie idzie bezpośrednio, czy przez przekaźnik TURN.
  async function checkRoute(p) {
    const pc = p.pc;
    if (!pc) return;
    try {
      const stats = await pc.getStats();
      let pair = null;
      stats.forEach((r) => { if (r.type === "transport" && r.selectedCandidatePairId) pair = stats.get(r.selectedCandidatePairId); });
      if (!pair) stats.forEach((r) => { if (r.type === "candidate-pair" && r.nominated && r.state === "succeeded") pair = r; });
      if (!pair) return;
      const l = stats.get(pair.localCandidateId), r = stats.get(pair.remoteCandidateId);
      p.relay = (l && l.candidateType === "relay") || (r && r.candidateType === "relay");
    } catch {}
  }
  function gathered(pc) {
    if (pc.iceGatheringState === "complete") return Promise.resolve();
    return new Promise((res) => {
      const t = setTimeout(res, net.hasTurn ? 4000 : 2500);
      pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); res(); } });
    });
  }
  async function offer(p) {
    const pc = makePc(p), n = Math.random().toString(36).slice(2, 10);
    p.nego = n;
    const tr = pc.addTransceiver("audio", { direction: "sendrecv" });
    if (mic) tr.sender.replaceTrack(mic).catch(() => {});
    try {
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc);
      if (p.pc === pc) send(p.id, { t: "offer", n, sdp: pc.localDescription.sdp });
      // Brak odpowiedzi w ciągu 15 s – próbujemy ponownie.
      setTimeout(() => { if (p.pc === pc && !p.open) { closePc(p); p.fails++; p.retryAt = 0; } }, 15000);
    } catch { closePc(p); p.retryAt = performance.now() + 4000; }
  }
  // Sygnały jednego gracza obsługujemy po kolei. Numer negocjacji odrzuca duplikaty i stare odpowiedzi.
  function onSignal(from, d) {
    let p = peers.get(from);
    if (!p) { p = newPeer(from, "Gracz"); peers.set(from, p); }
    p.sig = p.sig.then(() => handleSignal(p, d));
  }
  async function handleSignal(p, d) {
    const from = p.id;
    try {
      if (d.t === "offer") {
        if (d.n && d.n === p.lastOffer && p.pc) return;
        p.lastOffer = d.n;
        closePc(p);
        const pc = makePc(p);
        await pc.setRemoteDescription({ type: "offer", sdp: d.sdp });
        const tr = pc.getTransceivers()[0];
        if (tr) { tr.direction = "sendrecv"; if (mic) tr.sender.replaceTrack(mic).catch(() => {}); }
        await pc.setLocalDescription(await pc.createAnswer());
        await gathered(pc);
        if (p.pc === pc) send(from, { t: "answer", n: d.n, sdp: pc.localDescription.sdp });
        setTimeout(() => { if (p.pc === pc && !p.open) p.fails++; }, 15000);
      } else if (d.t === "answer" && d.n === p.nego && p.pc && p.pc.signalingState === "have-local-offer") {
        await p.pc.setRemoteDescription({ type: "answer", sdp: d.sdp });
      }
    } catch (e) { console.warn("[net] signal", d.t, String(e)); closePc(p); }
  }
  function closePc(p) {
    try { p.dc && p.dc.close(); } catch {}
    try { p.pc && p.pc.close(); } catch {}
    p.pc = p.dc = null; p.open = false;
    if (p.audio) { try { p.audio.src.disconnect(); } catch {} p.audio.el.srcObject = null; p.audio = null; }
  }
  function dropPeer(id) {
    const p = peers.get(id);
    if (!p) return;
    closePc(p);
    if (p.view) scene.remove(p.view.group);
    p.label?.remove();
    peers.delete(id);
  }
  function closeAll() { for (const id of [...peers.keys()]) dropPeer(id); }

  // ---------- dane jazdy ----------
  function sendInfo(p, force) {
    if (!p.open) return;
    try { p.dc.send(JSON.stringify({ k: "i", ...o.getStatus() })); } catch {}
    p.lastInfo = performance.now();
  }
  let stateAcc = 0, lastMode = "", lastLap = -1;
  function broadcastInfo(st = o.getStatus()) {
    lastMode = st.mode; lastLap = st.lap;
    const msg = JSON.stringify({ k: "i", ...st });
    for (const p of peers.values()) if (p.open) try { p.dc.send(msg); } catch {}
  }
  setInterval(() => broadcastInfo(), INFO_MS);
  function sendTick(dt) {
    const st = o.getStatus();
    if (st.mode !== lastMode || st.lap !== lastLap) broadcastInfo(st);
    stateAcc += dt;
    if (stateAcc < 1 / STATE_HZ) return;
    stateAcc = 0;
    const s = o.getLocal();
    const msg = JSON.stringify({ k: "s", t: Math.round(performance.now()), p: s.p.map(r3), q: s.q.map(r3), v: s.v.map(r3),
      w: s.w.map(r3), s: r3(s.steer), b: s.brake ? 1 : 0, d: r3(s.dirt), m: r3(s.damage) });
    for (const p of peers.values())
      if (p.open && p.info && p.info.track === trackKey && p.dc.bufferedAmount < 16000) try { p.dc.send(msg); } catch {}
  }
  function onData(p, raw) {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    p.lastMsg = performance.now();
    if (m.k === "i") {
      p.info = { name: String(m.name || "Gracz").slice(0, 16), veh: catalog[m.veh] ? m.veh : null, track: String(m.track || ""),
        mode: String(m.mode || "menu"), lap: +m.lap || 0, laps: +m.laps || 3, time: +m.time || 0, fin: m.fin == null ? null : +m.fin,
        best: m.best == null ? null : +m.best, got: performance.now() };
      p.name = p.info.name;
    } else if (m.k === "s" && Array.isArray(m.p) && Array.isArray(m.q)) {
      const now = performance.now(), d = now - m.t;
      p.off = p.off == null || d < p.off ? d : p.off + (d - p.off) * 0.002;
      m.rt = m.t;
      p.snaps.push(m);
      if (p.snaps.length > 30) p.snaps.shift();
    }
  }

  // ---------- duchy na torze ----------
  function ensureView(p) {
    const key = p.info && p.info.track === trackKey && p.info.mode !== "menu" && p.snaps.length ? p.info.veh : null;
    if (key === p.viewKey) return p.view;
    if (p.view) { scene.remove(p.view.group); p.view = null; }
    p.viewKey = key;
    if (!key) return null;
    const c = catalog[key];
    p.view = c.build(c.color, c.number, tire);
    p.view.group.traverse((m) => { if (m.isMesh) m.frustumCulled = true; });
    scene.add(p.view.group);
    return p.view;
  }
  function sample(p, now) {
    const s = p.snaps, rt = now - p.off - DELAY_MS;
    if (!s.length) return null;
    let a = s[0], b = null;
    if (rt < s[0].rt) { tmpQ.set(...a.q); return { x: a.p[0], y: a.p[1], z: a.p[2], w: a.w, s: a.s, b: a.b, d: a.d, m: a.m }; }
    for (let i = s.length - 1; i >= 0; i--) if (s[i].rt <= rt) { a = s[i]; b = s[i + 1] || null; break; }
    if (b) {
      const k = Math.min(1, Math.max(0, (rt - a.rt) / (b.rt - a.rt || 1)));
      tmpQ.set(...a.q); tmpQ2.set(...b.q); tmpQ.slerp(tmpQ2, k);
      return { x: a.p[0] + (b.p[0] - a.p[0]) * k, y: a.p[1] + (b.p[1] - a.p[1]) * k, z: a.p[2] + (b.p[2] - a.p[2]) * k,
        w: a.w.map((v, i) => (i < 6 ? v + ((b.w[i] ?? v) - v) * k : b.w[i] ?? v)), s: b.s, b: b.b, d: b.d, m: b.m };
    }
    const last = s[s.length - 1], ex = Math.min(0.25, Math.max(0, (rt - last.rt) / 1000));
    tmpQ.set(...last.q);
    return { x: last.p[0] + last.v[0] * ex, y: last.p[1] + last.v[1] * ex, z: last.p[2] + last.v[2] * ex, w: last.w, s: last.s, b: last.b, d: last.d, m: last.m };
  }
  function drawGhosts(dt) {
    const now = performance.now();
    camera.getWorldPosition(tmpV);
    const camPos = tmpV.clone();
    for (const p of peers.values()) {
      const v = ensureView(p);
      if (!p.label) { p.label = document.createElement("div"); p.label.className = "netLabel"; labels?.append(p.label); }
      if (!v) { p.label.style.display = "none"; p.pos = null; continue; }
      const s = sample(p, now);
      if (!s) continue;
      v.group.position.set(s.x, s.y, s.z);
      v.group.quaternion.copy(tmpQ);
      p.pos = v.group.position;
      if (v.dirt) { v.dirt.uDirt.value = s.d || 0; v.dirt.uBase.value = s.y - 0.85; v.dirt.uDamage.value = s.m || 0; }
      for (let i = 0; i < 4; i++) v.updateWheel(i, s.w[i] ?? 0.3, i < 2 ? s.w[4 + i] ?? 0 : 0, s.w[6 + i] ?? 0);
      if (v.steerWheel) v.steerWheel.rotation.z = -(s.s || 0) * 2.4;
      if (v.tailMat) v.tailMat.emissiveIntensity = s.b ? 3.6 : 0.7;
      // nick nad autem
      const dist = camPos.distanceTo(v.group.position);
      const sp = v.group.position.clone(); sp.y += 2.3; sp.project(camera);
      const show = sp.z < 1 && dist < 260 && Math.abs(sp.x) < 1.2 && Math.abs(sp.y) < 1.2;
      p.label.style.display = show ? "" : "none";
      if (show) {
        p.label.style.transform = `translate(-50%,-100%) translate(${((sp.x + 1) / 2) * innerWidth}px,${((1 - sp.y) / 2) * innerHeight}px) scale(${Math.max(0.6, Math.min(1.1, 30 / dist))})`;
        p.label.style.opacity = dist > 180 ? String(1 - (dist - 180) / 80) : "1";
        const txt = (p.level > 0.02 ? "🔊 " : "") + p.name;
        if (p.label.textContent !== txt) p.label.textContent = txt;
      }
    }
  }

  // ---------- głos ----------
  function audioCtx() {
    if (ctx) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.connect(ctx.destination);
    } catch { ctx = null; }
    return ctx;
  }
  function attachAudio(p, stream) {
    const el = new Audio();
    el.srcObject = stream; el.autoplay = true; el.playsInline = true;
    const c = audioCtx();
    if (!c) { el.play().catch(() => {}); p.audio = { el, src: { disconnect() {} } }; return; }
    el.muted = true; el.play().catch(() => {}); // Chrome: strumień płynie do WebAudio tylko gdy jest podpięty pod element
    const src = c.createMediaStreamSource(stream), gain = c.createGain(), an = c.createAnalyser(), pan = c.createPanner();
    an.fftSize = 256;
    Object.assign(pan, { panningModel: "HRTF", distanceModel: "linear", refDistance: 10, maxDistance: 400, rolloffFactor: 0.6 });
    src.connect(gain); gain.connect(an); gain.connect(pan); pan.connect(master);
    gain.gain.value = p.muted ? 0 : 1;
    p.audio = { el, src, gain, an, pan, buf: new Uint8Array(an.fftSize) };
  }
  function level(an, buf) {
    an.getByteTimeDomainData(buf);
    let s = 0;
    for (const v of buf) s += ((v - 128) / 128) ** 2;
    return Math.sqrt(s / buf.length);
  }
  function setPos(param3, x, y, z) {
    if (param3.positionX) { param3.positionX.value = x; param3.positionY.value = y; param3.positionZ.value = z; }
    else param3.setPosition(x, y, z);
  }
  function audioTick() {
    if (!ctx) return;
    const L = ctx.listener;
    camera.getWorldPosition(tmpV); camera.getWorldDirection(fwd);
    setPos(L, tmpV.x, tmpV.y, tmpV.z);
    if (L.forwardX) { L.forwardX.value = fwd.x; L.forwardY.value = fwd.y; L.forwardZ.value = fwd.z; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else L.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
    for (const p of peers.values()) {
      const a = p.audio;
      if (!a || !a.pan) continue;
      // Gracz na tej samej mapie brzmi z kierunku swojego auta, z innej – jak radio.
      if (p.pos) setPos(a.pan, p.pos.x, p.pos.y, p.pos.z);
      else setPos(a.pan, tmpV.x + fwd.x * 0.5, tmpV.y, tmpV.z + fwd.z * 0.5);
      p.level = level(a.an, a.buf);
    }
    if (micAnalyser) micLevel = mic && mic.enabled ? level(micAnalyser.an, micAnalyser.buf) : 0;
  }
  async function enableMic() {
    if (mic || net.micMode === "off") return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { net.micCode = window.isSecureContext ? "none" : "http"; net.micError = net.inApp ? "Ta przeglądarka nie obsługuje mikrofonu" : window.isSecureContext ? "Przeglądarka nie obsługuje mikrofonu" : "Mikrofon wymaga HTTPS"; return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      mic = s.getAudioTracks()[0];
      net.micError = null; net.micCode = null;
      const c = audioCtx();
      if (c) { const an = c.createAnalyser(); an.fftSize = 256; c.createMediaStreamSource(s).connect(an); micAnalyser = { an, buf: new Uint8Array(256) }; }
      applyTalk();
      for (const p of peers.values()) {
        const tr = p.pc?.getTransceivers()[0];
        if (tr) tr.sender.replaceTrack(mic).catch(() => {});
      }
    } catch (e) { net.micCode = net.inApp && e.name !== "NotAllowedError" ? "none" : "denied"; net.micError = net.inApp ? "Ta przeglądarka nie daje dostępu do mikrofonu" : "Brak zgody – zezwól na mikrofon w ustawieniach strony (kłódka przy adresie)"; }
  }
  function applyTalk() { if (mic) mic.enabled = net.micMode === "open" ? !net.openMuted : net.micMode === "ptt" && net.talking; }
  net.setMicMode = (mode) => {
    net.micMode = mode;
    try { localStorage.setItem("wyscig.mic", mode); } catch {}
    audioCtx()?.resume?.();
    if (mode === "off" && mic) { mic.stop(); for (const p of peers.values()) p.pc?.getTransceivers()[0]?.sender.replaceTrack(null).catch(() => {}); mic = null; micAnalyser = null; }
    else enableMic();
    applyTalk();
  };
  net.setTalking = (on) => { net.talking = on; applyTalk(); };
  net.toggleOpenMute = () => { net.openMuted = !net.openMuted; applyTalk(); };
  net.toggleMute = (id) => { const p = peers.get(id); if (!p) return; p.muted = !p.muted; if (p.audio?.gain) p.audio.gain.gain.value = p.muted ? 0 : 1; };
  net.micLive = () => !!mic && mic.enabled;
  net.micLevel = () => micLevel;
  // Przeglądarki wbudowane w Messengera, Facebooka i Instagrama zwykle nie dają stronie mikrofonu.
  net.inApp = /FBAN|FBAV|FB_IAB|FBIOS|Messenger|Orca|Instagram|Line\/|; wv\)/i.test(navigator.userAgent);
  net.browser = browserLabel();
  function micCode() { return mic && mic.enabled ? "on" : micPending ? "asking" : net.micCode || "idle"; }
  function lobbyState() { return { br: net.browser, mic: micCode() }; }
  net.micState = () => mic && mic.enabled ? "on" : micPending ? "asking" : net.micError ? "error" : "idle";
  net.unlockAudio = () => { audioCtx()?.resume?.(); if (!mic && !micPending) { micPending = true; enableMic().finally(() => { micPending = false; }); } };

  // ---------- lista graczy ----------
  net.rows = () => {
    const me = o.getStatus();
    const rows = [{ id: "me", me: true, name: me.name, ...me, live: net.micLive(), level: micLevel, br: net.browser, mic: micCode() }];
    for (const p of peers.values()) {
      if (!p.info || !p.open) { rows.push({ id: p.id, name: p.name, connecting: true, failed: p.fails >= 1, track: null, br: p.br, mic: p.mic }); continue; }
      rows.push({ id: p.id, ...p.info, name: p.name, level: p.level, muted: p.muted, connecting: !p.open, br: p.br, mic: p.mic, relay: p.relay });
    }
    return rows;
  };
  net.fill = (ol, { compact } = {}) => {
    const rows = net.rows();
    const html = rows.map((r) => {
      const veh = r.veh && catalog[r.veh];
      const dot = veh ? "#" + veh.color.toString(16).padStart(6, "0") : "#777";
      const where = r.track == null ? (r.failed ? (net.hasTurn ? "sieć blokuje, ponawiam przez TURN…" : "sieć blokuje połączenie") : "łączenie…") : (r.track === trackKey ? "" : (trackNames(r.track) || r.track) + " · ");
      const prog = r.track == null ? "" : r.mode === "racing" ? `${Math.min(r.laps, r.lap + 1)}/${r.laps} · ${formatTime(r.time)}`
        : r.mode === "finished" && r.fin != null ? "✓ " + formatTime(r.fin) : r.mode === "countdown" ? "start…" : "w menu";
      const best = r.best != null ? ` <small>⏱ ${formatTime(r.best)}</small>` : "";
      const voice = r.level > 0.02 ? "🔊" : r.muted ? "🔇" : "";
      const m = MIC[r.mic] || MIC.idle;
      const app = /Messenger|Facebook|Instagram|WebView/.test(r.br || "");
      const tags = (r.relay && !compact ? `<em class="relay" title="połączenie przez przekaźnik TURN">TURN</em>` : "") + (r.br ? `<em class="br${app ? " bad" : ""}">${esc(r.br)}</em>` : "") +
        `<em class="mic ${r.mic || "idle"}" title="${m[1]}">${compact ? m[0] : m[0] + " " + m[1]}</em>`;
      const mute = !r.me && !compact ? ` data-mute="${r.id}" title="Wycisz / włącz"` : "";
      return `<li class="${r.me ? "me" : ""}${r.track === trackKey || r.me ? "" : " away"}"${mute}><i style="background:${dot}"></i><b>${esc(r.name)}</b> ${voice}${compact ? tags.replace(/<em class="br[^<]*<\/em>/, "") : tags}<span>${where}${prog}${best}</span></li>`;
    }).join("");
    if (ol._html !== html) { ol.innerHTML = html; ol._html = html; }
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  net.count = () => 1 + [...peers.values()].filter((p) => p.open).length;

  net.tick = (dt) => { if (net.joined) sendTick(dt); drawGhosts(dt); audioTick(); };
  net.start = () => { join(); };
  addEventListener("pagehide", () => {
    stopped = true;
    if (net.id) navigator.sendBeacon?.("mp.php?a=leave", JSON.stringify({ id: net.id, key: net.key }));
    closeAll();
  });
  return net;
}
