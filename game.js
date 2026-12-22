// ===== バランス調整用パラメータ =====
const CFG = {
  lockEdge: 0.7,
  danceMove: 0.6,
  kSpeed: 5.65,
  jumpSpeed: 6.2,
  gravity: 17,
  stepHeight: 0.27,
  perfectHeal: 3,
  superBeats: 32,
  superDuration: 9,
  dSpeed: 5.8,
  kHP: 100,
  dmg: 20,
  shots: 5,
  bSpeed: 58,
  fireCD: 0.45,
  mag: 5,
  reload: 3,
  fovCos: 0.64,
  viewDist: 40,
  round: 150,
  recover: 2,
  aimBase: 0.03,
  aiAcc: 0.85,
  armorFrac: 0.2,
  stamMax: 75,
  energyGain: 10,
  energyCap: 105,
  stamDrain: 12,
  stamRegen: 10.8,
  stamRecoveryDelay: 0.9,
  minStart: 15,
  slowT: 4,
  slowMul: 0.4,
  comboMax: 20,
  comboSway: 0.025,
  glassesT: 6,
  itemRespawn: 20,
  healRespawn: 15,
  boxPairs: 20,
  mirrorPairs: 2,
  mirrorMul: 0.8,
  failMul: 0.04,
  hitGrace: 2.5,
  wakameT: 15,
  healPairs: 2,
  blindPairs: 2,
  abilCD: 60,
  abilT: 3,
  abilRange: 2.6,
  reviveSan: 50,
  reviveHP: 0.5,
  healRegen: 12,
  radarT: 10,
  itemW: { radar: 1, wakame: 1, glasses: 1.5 },
  dances: [
    null,
    { A: 3.75, w: 4.2, drain: 7, cost: 8, move: 0.85, beat: 0.8, n: "横揺れ" },
    { A: 3.15, w: 5, drain: 9, cost: 12, move: 0.58, beat: 0.6, n: "POP" },
    { A: 2.7, w: 6, drain: 10, cost: 18, move: 0.35, beat: 0.45, n: "RUSH" },
  ],
};
CFG.dHP = CFG.dmg * CFG.shots; // ダンサーHP=弾5発分
const esc = (t) =>
  String(t).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const $ = (id) => document.getElementById(id),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angD = (a, b) => {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
};
const cv = $("c"),
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: false });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x202425);
scene.fog = new THREE.Fog(0x202425, 14, 75);
const cam = new THREE.PerspectiveCamera(75, 1, 0.1, 150);
cam.rotation.order = "YXZ";
scene.add(cam);
let renderScale = Math.min(devicePixelRatio, 1.5),
  renderWindow = 0,
  renderFrames = 0;
function resize() {
  R.setPixelRatio(renderScale);
  R.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();
scene.add(new THREE.AmbientLight(0xb5bcc2, 0.54));
const sun = new THREE.DirectionalLight(0xe5e1d2, 0.72);
sun.position.set(20, 40, 10);
scene.add(sun);
const bounce = new THREE.HemisphereLight(0xd4dad5, 0x3e413d, 0.57);
scene.add(bounce);
// Procedural concrete gives the arena texture without external assets.
function concreteTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  const pixels = context.createImageData(size, size);
  let seed = 1483;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const aggregate = (seed >>> 25) * 0.32;
      const mottling =
        Math.sin((x * Math.PI) / 32) * Math.cos((y * Math.PI) / 64) * 11;
      const seam = x < 2 || y < 2 ? -28 : 0;
      const value = 139 + aggregate + mottling + seam;
      const i = (y * size + x) * 4;
      pixels.data.set([value, value, value, 255], i);
    }
  }
  context.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
  return texture;
}
const concrete = concreteTexture();
// A tiny indoor light probe gives the panels a reflection of the overhead fixtures.
const probeCanvas = document.createElement("canvas");
probeCanvas.width = 128;
probeCanvas.height = 64;
const probeContext = probeCanvas.getContext("2d");
probeContext.fillStyle = "#303639";
probeContext.fillRect(0, 0, 128, 64);
probeContext.fillStyle = "#d4cbb5";
for (const x of [8, 40, 72, 104]) probeContext.fillRect(x, 13, 13, 2);
probeContext.fillStyle = "#151918";
probeContext.fillRect(0, 42, 128, 22);
const hallProbe = new THREE.CanvasTexture(probeCanvas);
hallProbe.mapping = THREE.EquirectangularReflectionMapping;
const wallEnamel = new THREE.MeshStandardMaterial({
  color: 0x424e45,
  roughness: 0.24,
  metalness: 0.14,
  envMap: hallProbe,
  envMapIntensity: 0.95,
});
const floorTexture = concrete.clone();
floorTexture.repeat.set(12, 12);
floorTexture.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy());
floorTexture.needsUpdate = true;
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(72, 72),
  new THREE.MeshStandardMaterial({
    color: 0x606665,
    map: floorTexture,
    roughness: 0.37,
    metalness: 0.08,
    envMap: hallProbe,
    envMapIntensity: 0.38,
    bumpMap: floorTexture,
    bumpScale: 0.028,
  }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// ===== フィールド =====
const statG = new THREE.Group(),
  rndG = new THREE.Group();
scene.add(statG, rndG);
const boxes = [];
const lookoutStepRun = 0.85;
function addBox(x, z, w, d, h, wall, col) {
  const mirror = col === 0x9fefff;
  const liveMirror = mirror && !boxes.some((b) => b.m);
  boxes.push({ x, z, w, d, h, wall, m: mirror });
  const G = wall ? statG : rndG,
    m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color: col === 0x9fefff ? 0x778f91 : wall ? 0x565d5d : 0x515959,
        map: col ? null : concrete,
        bumpMap: col ? null : concrete,
        bumpScale: 0.035,
        roughness: col ? 0.25 : wall ? 0.32 : 0.65,
        metalness: col ? 0.45 : 0.12,
        envMap: col || wall ? hallProbe : null,
        envMapIntensity: wall ? 0.84 : 0.55,
        emissive: col === 0x9fefff ? 0x111b1b : 0,
      }),
    );
  m.position.set(x, h / 2, z);
  G.add(m);
  if (liveMirror) addLiveMirror(m, w, d, h);
  if (wall) {
    const horizontal = w > d;
    block(
      m,
      wallEnamel,
      0,
      -h * 0.27,
      0,
      w + (horizontal ? 0 : 0.03),
      h * 0.42,
      d + (horizontal ? 0.03 : 0),
    );
  } else if (!col && w !== lookoutStepRun) {
    block(m, 0x292b28, 0, -h / 2 + 0.09, 0, w + 0.025, 0.18, d + 0.025);
  }
}
function addLiveMirror(panel, w, d, h) {
  const horizontal = w > d;
  for (const side of [-1, 1]) {
    const mirror = new THREE.Reflector(
      new THREE.PlaneGeometry(Math.max(w, d) - 0.12, h - 0.14),
      { textureWidth: 320, textureHeight: 200, color: 0x828c91, clipBias: 0.002 },
    );
    mirror.getRenderTarget().texture.format = THREE.RGBAFormat;
    if (horizontal) {
      mirror.position.z = side * (d / 2 + 0.006);
      mirror.rotation.y = side > 0 ? 0 : Math.PI;
    } else {
      mirror.position.x = side * (w / 2 + 0.006);
      mirror.rotation.y = side * Math.PI / 2;
    }
    const reflect = mirror.onBeforeRender;
    let lastDraw = -Infinity;
    mirror.onBeforeRender = function (renderer, world, eye) {
      if (eye !== cam) return;
      const offset = horizontal ? eye.position.z - panel.position.z : eye.position.x - panel.position.x;
      if (offset * side <= 0 || Math.hypot(eye.position.x - panel.position.x, eye.position.z - panel.position.z) > 20 ||
          tm - lastDraw < (renderScale < 0.8 ? 0.15 : 0.085)) return;
      lastDraw = tm;
      const actor = viewE().mesh;
      const actorVisible = actor.visible;
      const gunVisible = gunVM.visible;
      actor.visible = true;
      gunVM.visible = false;
      wetPlane.visible = false;
      try {
        reflect.call(this, renderer, world, eye);
      } finally {
        actor.visible = actorVisible;
        gunVM.visible = gunVisible;
        wetPlane.visible = true;
      }
    };
    panel.add(mirror);
  }
}
addBox(0, -35.5, 72, 1, 4, 1);
addBox(0, 35.5, 72, 1, 4, 1);
addBox(-35.5, 0, 1, 72, 4, 1);
addBox(35.5, 0, 1, 72, 4, 1);

const boxDist = (x, z, b) =>
  Math.hypot(
    Math.max(Math.abs(x - b.x) - b.w / 2, 0),
    Math.max(Math.abs(z - b.z) - b.d / 2, 0),
  );
const free = (x, z, m) => !boxes.some((b) => boxDist(x, z, b) < m);
const cover = [];
let walkable;
function genCover() {
  walkable = null;
  cover.length = 0;
  boxes
    .filter((b) => !b.wall && !b.m && b.h >= 2.5)
    .forEach((b) => {
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          if (!i && !j) continue;
          const x = b.x + i * (b.w / 2 + 1.4),
            z = b.z + j * (b.d / 2 + 1.4);
          if (Math.abs(x) < 32 && Math.abs(z) < 32 && free(x, z, 1))
            cover.push({ x, z });
        }
    });
}
const ovl = (a, b, m) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m &&
  Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;
const lookoutTop = 4.32;
const hallCeiling = 8.8;
const hallLampHeight = 7.825;

function genMap() {
  rndG.clear();
  for (let i = boxes.length - 1; i >= 0; i--)
    if (!boxes[i].wall) boxes.splice(i, 1);
  for (const side of [-1, 1]) {
    for (let step = 0; step < 4; step++)
      addBox(13 * side, (8 + step * 0.95) * side, 3.4, 0.95, (step + 1) * 0.24);
    addBox(13 * side, 13.35 * side, 5, 5, 0.96);
    addBox(13 * side, 14.3 * side, 2.9, 2.2, 1.68);
  }
  // Two exposed stairs from opposite sides share the same landing.
  addBox(0, 0, 6, 5.6, lookoutTop);
  for (const side of [-1, 1])
    for (let i = 0; i < 18; i++)
      addBox(side * (3 + (17.5 - i) * lookoutStepRun), 0, lookoutStepRun, 3.4, (i + 1) * 0.24);
  const lookoutClearance = { x: 0, z: 0, w: 40, d: 11 };
  let n = 0,
    tr = 0;
  while (n < CFG.boxPairs && tr++ < 2000) {
    const tall = Math.random() < 0.7,
      hz = Math.random() < 0.5,
      L = 2 + Math.random() * (tall ? 6 : 5),
      T = tall ? 1.2 + Math.random() * 3 : 1.6 + Math.random() * 2.5,
      w = hz ? L : T,
      d = hz ? T : L,
      x = (Math.random() * 2 - 1) * 30,
      z = (Math.random() * 2 - 1) * 30,
      h = 2.6 + Math.random();
    const a = { x, z, w, d },
      b = { x: -x, z: -z, w, d };
    if (
      Math.abs(x) + w / 2 > 33 ||
      Math.abs(z) + d / 2 > 33 ||
      ovl(a, b, 2.5) ||
      ovl(a, lookoutClearance, 0) || ovl(b, lookoutClearance, 0) ||
      [
        [-7, 30],
        [7, 30],
        [-7, -30],
        [7, -30],
      ].some(([sx, sz]) => boxDist(sx, sz, a) < 4 || boxDist(sx, sz, b) < 4) ||
      boxes.some((o) => !o.wall && (ovl(a, o, 1.8) || ovl(b, o, 1.8)))
    )
      continue;
    addBox(x, z, w, d, h);
    addBox(-x, -z, w, d, h);
    n++;
  }
  for (let i = 0, t = 0; i < CFG.mirrorPairs && t++ < 300;) {
    const hz = Math.random() < 0.5,
      x = (Math.random() * 2 - 1) * 26,
      z = (Math.random() * 2 - 1) * 24,
      w = hz ? 5 : 0.3,
      d = hz ? 0.3 : 5,
      a = { x, z, w, d },
      b = { x: -x, z: -z, w, d };
    if (
      ovl(a, b, 3) ||
      ovl(a, lookoutClearance, 0) || ovl(b, lookoutClearance, 0) ||
      boxes.some((o) => !o.wall && (ovl(a, o, 1.8) || ovl(b, o, 1.8))) ||
      [
        [-7, 30],
        [7, 30],
        [-7, -30],
        [7, -30],
      ].some(([sx, sz]) => boxDist(sx, sz, a) < 4 || boxDist(sx, sz, b) < 4)
    )
      continue;
    addBox(x, z, w, d, 3, false, 0x9fefff);
    addBox(-x, -z, w, d, 3, false, 0x9fefff);
    i++;
  }
  dressVenue(rndG, boxes, false);
  genCover();
  bakeHallFloor();
}
// 鏡越しの視認（鏡の面で反射したダンサー像をキラーが見られるか）
function mirrorVia(k, d) {
  let best = 0;
  for (const m of boxes) {
    if (!m.m) continue;
    const hz = m.w > m.d;
    let kx = k.x,
      kz = k.z,
      dx = d.x,
      dz = d.z,
      mx = m.x,
      mz = m.z,
      len = m.w,
      T = m.d;
    if (!hz) {
      [kx, kz] = [kz, kx];
      [dx, dz] = [dz, dx];
      [mx, mz] = [mz, mx];
      len = m.d;
      T = m.w;
    }
    const sg = Math.sign(kz - mz);
    if (!sg || (dz - mz) * sg <= 0) continue;
    const pz = mz + (sg * T) / 2,
      rz = 2 * pz - dz,
      t = (pz - kz) / (rz - kz);
    if (!(t > 0 && t < 1)) continue;
    const hx = kx + t * (dx - kx);
    if (Math.abs(hx - mx) > len / 2) continue;
    const hX = hz ? hx : pz,
      hZ = hz ? pz : hx,
      a1 = Math.hypot(hX - k.x, hZ - k.z) || 1,
      a2 = Math.hypot(hX - d.x, hZ - d.z) || 1,
      path = a1 + a2;
    if (path > CFG.viewDist) continue;
    if (
      (-(hX - k.x) * Math.sin(k.yaw) - (hZ - k.z) * Math.cos(k.yaw)) / a1 <
      CFG.fovCos
    )
      continue;
    if (
      !los(
        k.x,
        k.z,
        hX + ((k.x - hX) / a1) * 0.08,
        hZ + ((k.z - hZ) / a1) * 0.08,
      ) ||
      !los(
        hX + ((d.x - hX) / a2) * 0.08,
        hZ + ((d.z - hZ) / a2) * 0.08,
        d.x,
        d.z,
      )
    )
      continue;
    best = Math.max(best, CFG.mirrorMul * danceRangeMultiplier(d.dance, path));
  }
  return best;
}
// ===== アイテム =====
const itemG = new THREE.Group();
scene.add(itemG);
let items = [];
const BLIND = [
  {
    id: "radar",
    n: "レーダー",
    f: (e) => { e.radar = CFG.radarT; },
  },
  {
    id: "wakame",
    n: "わかめくんエキス · 移動速度アップ",
    f: (e) => { e.speedBoost = CFG.wakameT; },
  },
  {
    id: "glasses",
    n: "ラブリーアイ",
    f: (e) => { e.glasses = CFG.glassesT; },
  },
];
function pickupTeam(kind) {
  return kind === "energy" ? "D" : "K";
}
function canSeePickup(it) {
  return it.on && P?.team === pickupTeam(it.kind);
}
function addItem(px, pz, kind) {
  const m = new THREE.Group();
  const material = (color) => new THREE.MeshStandardMaterial({
    color, metalness: 0.36, roughness: 0.33, envMap: hallProbe,
    emissive: color, emissiveIntensity: 0.16,
  });
  const green = material(0x52ed93);
  const steel = material(0x53686c);
  const accent = material(0x57e4ff);
  const pink = material(0xff69bc);
  const part = (geometry, finish, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, finish);
    mesh.position.set(x, y, z);
    m.add(mesh);
    return mesh;
  };
  if (kind === "energy") {
    const can = material(0xf6a832);
    part(new THREE.CylinderGeometry(.22, .22, .62, 16), can, 0, 0, 0);
    for (const y of [-.31, .31])
      part(new THREE.CylinderGeometry(.215, .215, .045, 16), steel, 0, y, 0);
    for (const side of [-1, 1]) {
      block(m, 0xfff1cf, -.05, .068, side * .204, .12, .28, .027).rotation.z = -.5;
      block(m, 0xfff1cf, .05, -.068, side * .204, .12, .28, .027).rotation.z = -.5;
    }
  } else if (kind === "heal") {
    part(new THREE.OctahedronGeometry(0.48), green, 0, 0, 0).scale.z = 0.7;
    for (const z of [-0.24, 0.24]) {
      block(m, 0xe8fff3, 0, 0, z, 0.35, 0.08, 0.09);
      block(m, 0xe8fff3, 0, 0, z, 0.08, 0.35, 0.09);
    }
  } else if (kind === "radar") {
    part(new THREE.CylinderGeometry(0.38, 0.38, 0.13, 20), steel, 0, 0, 0).rotation.x = Math.PI / 2;
    for (const radius of [0.11, 0.22, 0.32])
      part(new THREE.TorusGeometry(radius, 0.017, 6, 24), accent, 0, 0, 0.075);
    block(m, accent, 0.11, 0.11, 0.09, 0.26, 0.035, 0.02).rotation.z = Math.PI / 4;
  } else if (kind === "wakame") {
    for (const side of [-1, 0, 1]) {
      const blade = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.38, 0),
        new THREE.Vector3(side * 0.17, -0.12, 0.09),
        new THREE.Vector3(side * 0.29, 0.14, -0.08),
        new THREE.Vector3(side * 0.2, 0.4 - Math.abs(side) * 0.08, 0),
      ]);
      part(new THREE.TubeGeometry(blade, 12, 0.055, 8, false), green, 0, 0, 0);
    }
  } else {
    for (const x of [-0.23, 0.23]) {
      part(new THREE.TorusGeometry(0.17, 0.045, 8, 18), pink, x, 0, 0);
      part(new THREE.SphereGeometry(0.165, 14, 8), pink, x, 0, 0).scale.z = 0.26;
    }
    block(m, steel, 0, 0.035, 0, 0.19, 0.06, 0.08);
  }
  m.position.set(px, 0.8, pz);
  itemG.add(m);
  items.push({ x: px, z: pz, kind, m, t: 0, on: true });
}
function placeItems() {
  itemG.clear();
  items = [];
  const pair = (kind, n) => {
    for (let i = 0, t = 0; i < n && t++ < 200;) {
      const x = (Math.random() * 2 - 1) * 30,
        z = (Math.random() * 2 - 1) * 24;
      if (!free(x, z, 1.8) || (kind === "energy" && items.some(it => Math.min(Math.hypot(it.x - x, it.z - z), Math.hypot(it.x + x, it.z + z)) < 2))) continue;
      i++;
      let model = kind;
      if (kind === "blind") {
        let roll = Math.random() * BLIND.reduce((sum, item) => sum + CFG.itemW[item.id], 0);
        model = BLIND.find((item) => (roll -= CFG.itemW[item.id]) <= 0).id;
      }
      addItem(x, z, model);
      addItem(-x, -z, model);
    }
  };
  pair("heal", CFG.healPairs);
  pair("blind", CFG.blindPairs);
  pair("energy", 2);
}
function pick(e, it) {
  let n,
    id = "heal";
  if (it.kind === "energy") {
    const gain = Math.min(CFG.energyGain, CFG.energyCap - e.maxStam);
    e.maxStam += gain;
    n = tr("エナドリ · 最大スタミナ +" + gain, "Energy drink · Max stamina +" + gain);
    id = "energy";
  } else if (it.kind === "heal") {
    const gain = Math.min(8, 140 - e.maxSan);
    e.maxSan += gain;
    e.san = Math.min(e.maxSan, e.san + 8);
    n = gain ? tr("最大正気度 +" + gain, "Max sanity +" + gain) :
      tr("正気度回復", "Sanity restored");
  } else {
    const c = BLIND.find((item) => item.id === it.kind);
    c.f(e);
    n = c.n;
    id = c.id;
  }
  it.on = false;
  it.m.visible = false;
  it.t = it.kind === "heal" ? CFG.healRespawn : CFG.itemRespawn;
  sayTo(e, "[" + id + "] " + n + " を入手!", 2);
}
function updItems(dt) {
  for (const it of items) {
    it.m.rotation.y += dt * 2;
    it.m.position.y = 0.8 + Math.sin(tm * 3) * 0.15;
    if (!it.on) {
      it.t -= dt;
      if (it.t <= 0) {
        it.on = true;
        it.m.visible = true;
      }
      continue;
    }
    for (const e of ents)
      if (e.team === pickupTeam(it.kind) && e.alive && !e.insane &&
          (it.kind !== "energy" || e.maxStam < CFG.energyCap) &&
          e.y < 1.2 && Math.hypot(e.x - it.x, e.z - it.z) < 1.1) {
        pick(e, it);
        break;
      }
  }
}
function segBox(ax, az, bx, bz, b, ay, by) {
  let t0 = 0,
    t1 = 1;
  const o = [ax, az],
    d = [bx - ax, bz - az],
    mn = [b.x - b.w / 2, b.z - b.d / 2],
    mx = [b.x + b.w / 2, b.z + b.d / 2];
  if (ay !== undefined) {
    o.push(ay);
    d.push(by - ay);
    mn.push(0);
    mx.push(b.h);
  }
  for (let i = 0; i < o.length; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < mn[i] || o[i] > mx[i]) return false;
    } else {
      let a = (mn[i] - o[i]) / d[i],
        c = (mx[i] - o[i]) / d[i];
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
      if (t0 > t1) return false;
    }
  }
  return true;
}
const los = (ax, az, bx, bz, ay, by) => {
  for (const b of boxes)
    if ((ay !== undefined || b.h >= 1.8) && segBox(ax, az, bx, bz, b, ay, by)) return false;
  return true;
};
const RAD = 0.5;
function groundAt(x, z, ceiling = Infinity) {
  let ground = 0;
  for (const b of boxes)
    if (b.h <= ceiling && b.h > ground && boxDist(x, z, b) < RAD)
      ground = b.h;
  return ground;
}
function moveE(e, dx, dz) {
  const parts = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
  for (let i = 0; i < parts; i++) {
    for (const [mx, mz] of [[dx / parts, 0], [0, dz / parts]]) {
      const x = clamp(e.x + mx, -34, 34);
      const z = clamp(e.z + mz, -34, 34);
      const limit = e.y + (e.grounded ? CFG.stepHeight : 0) + 0.001;
      if (boxes.some((b) => b.h > limit && boxDist(x, z, b) < RAD)) continue;
      e.x = x;
      e.z = z;
      if (e.grounded) e.y = Math.max(e.y, groundAt(x, z, limit));
    }
  }
}
function jump(e) {
  if (!e.alive || e.insane || e.dance || e.act > 0 || e.stun > 0 || !e.grounded)
    return false;
  e.vy = CFG.jumpSpeed;
  e.grounded = false;
  return true;
}
function verticalStep(e, dt) {
  if (e.grounded && groundAt(e.x, e.z, e.y + 0.001) >= e.y - 0.001) return;
  e.grounded = false;
  const maxFeet = hallCeiling - 2.65;
  const y = Math.min(maxFeet, e.y + e.vy * dt - 0.5 * CFG.gravity * dt * dt);
  e.vy -= CFG.gravity * dt;
  if (y === maxFeet) e.vy = Math.min(e.vy, 0);
  const ground = groundAt(e.x, e.z, e.y + 0.001);
  if (e.vy <= 0 && y <= ground) {
    e.y = ground;
    e.vy = 0;
    e.grounded = true;
  } else e.y = y;
}
const killerGrowth = () => clamp((roundDuration - roundT) / (roundDuration * 0.8), 0, 1);
const killerSpeed = (e) => CFG.kSpeed * (1 + 0.12 * killerGrowth() + (e.speedBoost > 0 ? 0.2 : 0));

// 1mグリッドで障害物を迂回。次の曲がり角まで直進する。
function waypoint(e, x, z) {
  const a = e.ai;
  if (
    a.routeUntil > e.t &&
    Math.hypot(a.tx - x, a.tz - z) < 1.8 &&
    Math.hypot(a.wx - e.x, a.wz - e.z) > 0.35
  )
    return [a.wx, a.wz];
  const index = (x, z) => (Math.round(z) + 35) * 71 + Math.round(x) + 35;
  const X = (i) => (i % 71) - 35,
    Z = (i) => Math.floor(i / 71) - 35;
  if (!walkable)
    walkable = Uint8Array.from({ length: 5041 }, (_, i) =>
      free(X(i), Z(i), 0.54),
    );
  const start = index(e.x, e.z),
    q = [start],
    prev = new Int16Array(5041).fill(-1);
  prev[start] = start;
  let best = start,
    d = Infinity;
  for (let j = 0; j < q.length; j++) {
    const i = q[j],
      dist = (X(i) - x) ** 2 + (Z(i) - z) ** 2;
    if (dist < d) {
      d = dist;
      best = i;
      if (d < 0.53) break;
    }
    for (const n of [i + 1, i - 1, i + 71, i - 71])
      if (walkable[n] && prev[n] === -1) {
        prev[n] = i;
        q.push(n);
      }
  }
  if (best === start) return [x, z];
  let next = best;
  while (prev[next] !== start) {
    const dx = X(next) - e.x,
      dz = Z(next) - e.z,
      length = Math.hypot(dx, dz);
    let clear = length <= 7;
    for (let k = 0.24; clear && k < length; k += 0.24)
      clear = free(e.x + (dx * k) / length, e.z + (dz * k) / length, 0.49);
    if (clear) break;
    next = prev[next];
  }
  Object.assign(a, {
    routeUntil: e.t + 0.55,
    tx: x,
    tz: z,
    wx: X(next),
    wz: Z(next),
  });
  return [a.wx, a.wz];
}
function stepTo(e, tx, tz, sp, dt, face) {
  sp *= e.slow > 0 ? CFG.slowMul : 1;
  const dist = Math.hypot(tx - e.x, tz - e.z);
  const [x, z] = dist > 1.1 ? waypoint(e, tx, tz) : [tx, tz];
  const dx = x - e.x,
    dz = z - e.z,
    d = Math.hypot(dx, dz) || 1;
  moveE(e, (dx / d) * sp * dt, (dz / d) * sp * dt);
  if (face) e.yaw += clamp(angD(Math.atan2(-dx, -dz), e.yaw), -6 * dt, 6 * dt);
  return dist;
}
// ===== キャラクター =====
function block(parent, material, x, y, z, w, h, d) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    typeof material === "number"
      ? new THREE.MeshBasicMaterial({ color: material })
      : material,
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function makeChar(col, killer) {
  const g = new THREE.Group(),
    ink = 0x151323,
    accent = killer ? 0x638887 : col || 0x946f78,
    white = 0xfff4dc;
  const m = new THREE.MeshLambertMaterial({ color: accent, emissive: 0 });
  block(g, m, 0, 1, 0, 0.73, 0.72, 0.46);
  block(g, ink, 0, 0.69, 0, 0.66, 0.21, 0.49);
  block(g, white, 0, 1, -0.24, 0.27, 0.48, 0.03);
  const headMesh = block(g, killer ? ink : white, 0, 1.69, 0, 0.94, 0.69, 0.71);
  block(g, ink, 0, 1.71, -0.37, 0.98, 0.27, 0.07);
  const legs = [],
    arms = [],
    knees = [],
    shoes = [],
    elbows = [];
  for (const s of [-1, 1]) {
    const ear = block(
      g,
      killer ? ink : white,
      s * 0.32,
      2.1,
      0,
      0.21,
      killer ? 0.35 : 0.65,
      0.25,
    );
    ear.rotation.z = -s * 0.24;
    block(ear, accent, 0, 0.05, -0.13, 0.09, killer ? 0.14 : 0.38, 0.02);
    block(g, 0x59f6da, s * 0.21, 1.71, -0.42, 0.22, 0.08, 0.03).rotation.z =
      s * 0.4;
    block(g, killer ? accent : ink, s * 0.49, 1.68, 0, 0.15, 0.36, 0.38);
    const a = new THREE.Group();
    a.position.set(s * 0.45, 1.29, 0);
    g.add(a);
    arms.push(a);
    block(a, m, 0, -0.16, 0, 0.25, 0.34, 0.3);
    const elbow = new THREE.Group();
    elbow.position.y = -0.32;
    a.add(elbow);
    elbows.push(elbow);
    block(elbow, m, 0, -0.13, 0, 0.23, 0.29, 0.26);
    block(elbow, white, 0, -0.32, 0, 0.26, 0.24, 0.28);
    const l = new THREE.Group();
    l.position.set(s * 0.18, 0.65, 0);
    g.add(l);
    legs.push(l);
    block(l, ink, 0, -0.145, 0, 0.26, 0.31, 0.29);
    const knee = new THREE.Group();
    knee.position.y = -0.295;
    l.add(knee);
    knees.push(knee);
    block(knee, ink, 0, -0.145, 0, 0.24, 0.31, 0.26);
    const shoe = new THREE.Group();
    g.add(shoe);
    shoes.push(shoe);
    block(shoe, accent, 0, 0, -0.06, 0.32, 0.19, 0.48);
    block(shoe, white, 0, -0.085, -0.06, 0.33, 0.06, 0.49);
  }
  block(g, accent, 0, 1.48, -0.37, 0.14, 0.06, 0.04);
  block(g, ink, 0, 1.7, 0.36, 0.94, 0.1, 0.04);
  block(g, ink, 0, 1, 0.25, 0.38, 0.38, 0.03).rotation.z = 0.78;
  block(g, white, 0, 1, 0.28, 0.14, 0.14, 0.02);
  const body = new THREE.Group(),
    head = new THREE.Group();
  body.position.y = 0.67;
  head.position.y = 1.41;
  g.add(body, head);
  for (const part of [...g.children]) {
    if (
      part === body ||
      part === head ||
      legs.includes(part) ||
      shoes.includes(part)
    )
      continue;
    if (part.position.y >= 1.45) head.attach(part);
    else body.attach(part);
  }
  body.attach(head);
  g.userData = {
    killer,
    mascot: g.children.slice(),
    arms,
    legs,
    m,
    body,
    head,
    headMesh,
    knees,
    shoes,
    elbows,
  };
  return g;
}
function stage() {
  // Repeated building parts are instanced by finish.
  const parts = { steel: [], plaster: [], lamps: [] };
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(76, 76),
    new THREE.MeshLambertMaterial({ color: 0x34393c }),
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = hallCeiling;
  statG.add(ceiling);
  for (let n = -30; n <= 30; n += 10) {
    parts.steel.push(
      [n, hallCeiling - 0.58, 0, 0.28, 0.54, 72],
      [0, hallCeiling - 0.32, n, 72, 0.29, 0.32],
    );
    for (const sign of [-1, 1]) {
      parts.plaster.push(
        [n, 6.7, sign * 35.5, 9.97, 8.4, 0.65],
        [sign * 35.5, 6.7, n, 0.65, 8.4, 9.97],
      );
      parts.steel.push(
        [n, 4.4, sign * 34.9, 0.32, 8.8, 0.6],
        [sign * 34.9, 4.4, n, 0.6, 8.8, 0.32],
      );
    }
  }
  for (const x of [-23, 0, 23])
    for (const z of [-24, 0, 24]) {
      parts.steel.push([x, hallLampHeight + 0.135, z, 5, 0.21, 0.59]);
      parts.lamps.push([x, hallLampHeight, z, 4.8, 0.07, 0.35]);
    }
  for (const [finish, specs] of Object.entries(parts)) {
    const material =
      finish === "lamps"
        ? new THREE.MeshBasicMaterial({ color: 0xe2ddcb })
        : new THREE.MeshLambertMaterial({
            color: finish === "steel" ? 0x3a4145 : 0x626565,
            map: concrete,
          });
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      material,
      specs.length,
    );
    const dummy = new THREE.Object3D();
    specs.forEach(([x, y, z, w, h, d], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.frustumCulled = false;
    statG.add(mesh);
  }
}
stage();
dressVenue(statG, boxes, true);
// 拍の頭で左右に乗り切る。腰→胸→頭の順に重心を移す。
function phase(e) {
  const origin = danceClips[e.dance]?.beatOrigin ?? 0.45;
  return (Math.PI * (e.danceT - origin)) / CFG.dances[e.dance].beat;
}
// Q は1ノーツにつき左右2歩。着地で膝を縮め、逆脚を横に放り出す。
function sidePose(e, u, g) {
  const p = phase(e) * 3,
    wave = Math.cos(p),
    weight = Math.tanh(wave * 1.65) / 0.93;
  const landing = Math.max(0, Math.cos(p * 2 - 0.55));
  const spring = 0.14 * Math.sin(p) ** 2;
  const y = 0.68 + spring - 0.115 * landing;
  const lean = Math.cos(p - 0.28);
  const cross = (1 - Math.cos(p * 0.5)) * 0.5;
  g.rotation.set(0, e.yaw + 0.09 * Math.sin(p), 0);
  u.body.position.set(0.075 * weight, y, 0);
  u.body.rotation.set(
    -0.055 - 0.11 * landing,
    0.15 * Math.sin(p),
    -0.43 * lean,
  );
  u.head.rotation.set(
    -0.22 - 0.12 * landing,
    -0.18 * Math.sin(p),
    0.26 * lean - 0.1 * Math.cos(p - 0.8),
  );
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
      l = u.legs[i],
      shoe = u.shoes[i],
      knee = u.knees[i];
    const lift = Math.max(0, -s * weight);
    const ankle = 0.115 + spring + 0.31 * lift;
    const foot = s * (0.63 + 0.14 * lift) - 0.13 * weight;
    const hip = s * 0.18 + 0.075 * weight;
    const dx = foot - hip,
      dy = y - ankle;
    const length = Math.hypot(dx, dy),
      segment = Math.max(0.36, length / 2);
    const bend = Math.acos(clamp(length / (2 * segment), 0, 1));
    l.position.set(hip, y, 0);
    l.rotation.set(bend, 0, Math.atan2(dx, dy), "ZXY");
    l.children[0].scale.y = segment / 0.295;
    l.children[0].position.y = -segment / 2;
    knee.position.y = -segment;
    knee.rotation.x = -2 * bend;
    knee.children[0].scale.y = segment / 0.295;
    knee.children[0].position.y = -segment / 2;
    shoe.position.set(foot, ankle, -0.025);
    shoe.rotation.set(0.2 * lift, -s * 0.24, -s * 0.25 * lift);
    const a = u.arms[i],
      elbow = u.elbows[i];
    // 腕を大きく開いてから胸の前で交差させる
    const open = 1 - Math.pow(cross, 2);
    const hand = new THREE.Vector3(
      s * (1.12 * open - 0.14),
      0.84 + 0.17 * open + 0.12 * s * Math.sin(p),
      -0.28 - 0.28 * (1 - open) + s * 0.085,
    );
    const joint = new THREE.Vector3(
      s * (0.32 + 0.47 * open),
      0.46 + 0.21 * open,
      -0.22 - 0.15 * (1 - open),
    );
    const upper = joint.clone().sub(a.position),
      lower = hand.sub(joint);
    a.quaternion.setFromUnitVectors(downAxis, upper.clone().normalize());
    a.children[0].scale.y = upper.length() / 0.32;
    a.children[0].position.y = -upper.length() / 2;
    elbow.position.y = -upper.length();
    elbow.quaternion
      .setFromUnitVectors(downAxis, lower.clone().normalize())
      .premultiply(a.quaternion.clone().invert());
    elbow.children[0].scale.y = lower.length() / 0.29;
    elbow.children[0].position.y = -lower.length() / 2;
    const palm = elbow.children[1];
    palm.position.y = -lower.length();
    palm.scale.set(1.05, 1.32, 0.55);
    palm.quaternion.copy(a.quaternion).multiply(elbow.quaternion).invert();
    palm.rotateZ(-s * 0.42 * open);
  }
  u.side = true;
}
const downAxis = new THREE.Vector3(0, -1, 0);
function resetPose(u) {
  for (let i = 0; i < 2; i++) {
    const l = u.legs[i],
      k = u.knees[i],
      a = u.arms[i],
      b = u.elbows[i];
    for (const bone of [l, k, a, b]) {
      bone.children[0].scale.y = 1;
      bone.children[0].position.y =
        bone === a ? -0.16 : bone === b ? -0.13 : -0.145;
    }
    k.position.y = -0.295;
    b.position.y = -0.32;
    b.children[1].position.y = -0.32;
    b.children[1].scale.setScalar(1);
    b.children[1].rotation.set(0, 0, 0);
  }
  u.side = false;
}

function transformGuest(e, u, g) {
  const active = !u.killer && e.alive !== false && e.dance === 1;
  if (active !== !!u.guest?.root.visible) {
    if (!u.guest) {
      u.guest = makeGuest();
      g.add(u.guest.root);
    }
    u.guest.root.visible = active;
    if (active && state === "play") {
      puff(e.sx, 0.7, e.sz, 0xffd7a8, 9);
      puff(e.sx, 1.3, e.sz, 0x79e7d5, 7, downStarGeometry);
    }
    u.mascot.forEach((part) => (part.visible = !active));
    if (e === P && state === "play") {
      snd(active ? 92 : 330, 0.13, "triangle", 0.2, active ? 420 : -220);
    }
  }
  if (active) {
    g.rotation.set(0, e.yaw, 0);
    const time = danceAudioTime(e);
    const beat = danceClips[1];
    u.guest.dance(1.5 * Math.PI * (time - beat.beatOrigin) / CFG.dances[1].beat);
  }
  return active;
}
function pose(e, u, g) {
  if (transformGuest(e, u, g)) return;

  if (e.dance === 1) return sidePose(e, u, g);
  if (u.side) resetPose(u);

  const active = !!e.dance,
    p = active ? phase(e) : tm * 10;
  const side = Math.cos(p),
    shoulder = Math.cos(p - 0.48),
    nod = Math.cos(p - 0.82);
  const walk = Math.hypot(e.x - (e.lx ?? e.x), e.z - (e.lz ?? e.z)) > 0.001;
  e.lx = e.x;
  e.lz = e.z;
  const low = active ? 0.5 + 0.5 * Math.cos(2 * p - 0.4) : 0;
  const shift = active ? 0.14 * side : 0,
    drop = e.dance === 4 ? 0.24 + 0.08 * low : active ? 0.055 + 0.12 * low : 0;
  const style = e.dance;
  g.rotation.set(
    0,
    e.yaw + (style === 4 ? p : active ? 0.21 * Math.sin(p) : 0),
    style === 5 ? 0.065 * side : style === 2 ? 0.18 * side : 0,
  );
  u.body.position.set(shift, 0.67 - drop, 0);
  u.body.rotation.set(
    style === 4 ? -0.53 + 0.14 * side : active ? -0.09 - 0.11 * low : 0,
    active ? 0.32 * Math.sin(p) : 0,
    active ? -0.42 * shoulder : 0,
  );
  u.head.rotation.set(
    active ? -0.13 * Math.sin(2 * p) : 0,
    active ? -0.29 * Math.sin(p) : 0,
    active ? 0.31 * shoulder - 0.19 * nod : 0,
  );
  u.legs.forEach((l, i) => {
    const s = i ? 1 : -1;
    const foot =
      style === 5
        ? s * 0.19
        : style === 2
          ? s * (0.29 + 0.13 * s * side)
          : style === 4
            ? s * (0.46 + 0.2 * s * side)
            : active
              ? s * 0.35
              : s * 0.19;
    const ankle = active
      ? 0.115 + (style === 5 ? 0.084 : 0.1) * Math.max(0, -s * side)
      : 0.115;
    const dx = foot - (s * 0.18 + shift),
      dy = 0.67 - drop - ankle;
    const bend = Math.acos(clamp(Math.hypot(dx, dy) / 0.59, 0, 1));
    l.position.set(s * 0.18 + shift, 0.67 - drop, 0);
    l.rotation.set(
      style === 5
        ? 0.32 + s * side * 0.27
        : style === 2
          ? bend + s * side * 0.43
          : active
            ? bend
            : walk
              ? s * Math.sin(p) * 0.55
              : 0,
      0,
      Math.atan2(dx, dy),
      "ZXY",
    );
    u.knees[i].rotation.x =
      style === 5 ? -0.55 - s * side * 0.3 : active ? -2 * bend : 0;
    u.shoes[i].position.set(
      foot,
      ankle,
      style === 5
        ? s * side * 0.45
        : style === 2
          ? s * side * 0.41
          : active
            ? style === 4
              ? s * 0.42 * Math.sin(p)
              : -0.04
            : walk
              ? -s * Math.sin(p) * 0.29
              : 0,
    );
    u.shoes[i].rotation.y =
      -s * (style === 2 ? 0.24 + 0.32 * Math.max(0, -s * side) : 0.16);
    u.shoes[i].rotation.x = style === 5 ? -0.62 * Math.max(0, -s * side) : 0;
    const arm = u.arms[i],
      elbow = u.elbows[i];
    if (active) {
      // 横揺れは両肘を張り、胸の前で拳を返す。高速では交互に突き上げる。
      arm.rotation.set(
        style === 4
          ? 1.15 + 0.65 * s * side
          : style === 2
            ? 0.85 + 0.73 * s * side
            : 0.48 + 0.32 * s * side,
        0,
        s *
          (style === 3
            ? 1.72 + 0.94 * s * side
            : style === 2
              ? 1.22 + 0.46 * low
              : 0.88 + 0.34 * s * shoulder),
      );
      elbow.rotation.set(
        1.42 + 0.28 * Math.sin(p),
        s * 0.16,
        -s * (1.15 + 0.35 * s * side),
      );
      if (style === 2) {
        const reach = (1 + Math.tanh(s * Math.sin(p) * 3)) * 0.5;
        arm.rotation.set(
          0.92 * (1 - reach),
          0.24 * s * (1 - reach),
          s * (0.3 + 1.92 * reach),
        );
        elbow.rotation.set(
          0.17 + 1.3 * (1 - reach),
          0,
          -s * (0.14 + 1.05 * (1 - reach)),
        );
      }
    } else {
      arm.rotation.set(
        e.team === "K" ? 1.18 : walk ? -s * Math.sin(p) * 0.44 : 0,
        0,
        s * 0.16,
      );
      elbow.rotation.set(0.17, 0, 0);
    }
  });
}
const glowCanvas = document.createElement("canvas");
glowCanvas.width = glowCanvas.height = 64;
const glowContext = glowCanvas.getContext("2d");
const glowGradient = glowContext.createRadialGradient(32, 32, 1, 32, 32, 32);
glowGradient.addColorStop(0, "#fff");
glowGradient.addColorStop(.35, "rgba(255,255,255,.55)");
glowGradient.addColorStop(1, "rgba(255,255,255,0)");
glowContext.fillStyle = glowGradient;
glowContext.fillRect(0, 0, 64, 64);
const danceGlow = new THREE.CanvasTexture(glowCanvas);
function danceLight(color, order) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: danceGlow, color, blending: THREE.AdditiveBlending,
    depthTest: false, depthWrite: false, fog: false, opacity: .65,
  }));
  sprite.renderOrder = order;
  return sprite;
}

function danceEffects(e, mesh) {
  const u = mesh.userData;
  if (!u.danceFx && e.dance && e.team === "D") {
    u.danceFx = new THREE.Group();
    const facets = new THREE.IcosahedronGeometry(0.23, 2);
    const faceColors = new Float32Array(facets.attributes.position.count * 3);
    for (let i = 0; i < faceColors.length; i += 9) {
      const shade = 0.38 + 0.6 * ((i * 73 % 127) / 126);
      faceColors.fill(shade, i, i + 9);
    }
    facets.setAttribute("color", new THREE.BufferAttribute(faceColors, 3));
    u.orb = new THREE.Mesh(facets, new THREE.MeshStandardMaterial({
      vertexColors: true, flatShading: true, metalness: 0.9,
      roughness: 0.13, envMap: hallProbe, envMapIntensity: 2.4,
      color: 0xf4f6f8, emissive: 0xc6d1dc, emissiveIntensity: 0.32,
      transparent: true, depthTest: false, depthWrite: false, fog: false,
    }));
    u.orb.renderOrder = 200;
    const rim = new THREE.Mesh(
      facets,
      new THREE.MeshBasicMaterial({ color: 0x161321, side: THREE.BackSide,
        transparent: true, depthTest: false, depthWrite: false, fog: false }),
    );
    rim.scale.setScalar(1.16);
    rim.renderOrder = 199;
    u.orb.add(rim);
    u.gleam = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const gleam = new THREE.Mesh(new THREE.OctahedronGeometry(0.05),
        new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false,
          blending: THREE.AdditiveBlending }));
      const a = i * Math.PI * 2 / 5;
      gleam.position.set(Math.cos(a) * 0.38, Math.sin(i * 2) * 0.2, Math.sin(a) * 0.38);
      gleam.scale.y = 1.9;
      gleam.renderOrder = 201;
      u.gleam.add(gleam);
    }
    u.orb.add(u.gleam);
    u.beams = new THREE.Group();
    [0xff48a5, 0x59ffe0, 0xa666ff, 0xffed54].forEach(color => {
      const beam = danceLight(color, 198);
      beam.scale.set(1.15, 4.1, 1);
      u.beams.add(beam);
    });
    u.danceFx.add(u.beams);
    const ring = new THREE.TorusGeometry(0.76, 0.06, 6, 32);
    const points = ring.getAttribute("position");
    const rgb = new Float32Array(points.count * 3);
    const rainbow = new THREE.Color();
    for (let i = 0; i < points.count; i++) {
      const angle = Math.atan2(points.getY(i), points.getX(i));
      rainbow.setHSL((angle / (2 * Math.PI) + 1) % 1, 1, 0.65);
      rainbow.toArray(rgb, i * 3);
    }
    ring.setAttribute("color", new THREE.BufferAttribute(rgb, 3));
    u.aura = new THREE.Mesh(ring,
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false,
        vertexColors: true, blending: THREE.AdditiveBlending }));
    u.aura.rotation.x = -Math.PI / 2;
    u.danceFx.add(u.orb, u.aura);
    mesh.add(u.danceFx);
  }
  if (!u.danceFx) return;
  u.danceFx.visible = !!e.dance;
  if (!e.dance) return;
  const powered = e.superT > 0;
  const color = u.gleam.children[0].material.color;
  // Offset in world space so leaning and spins never pull the marker below cover.
  const markerHeight = Math.max(e.y + 3.6, lookoutTop + .6);
  mesh.updateMatrixWorld(true);
  u.orb.position.set(e.sx, markerHeight, e.sz);
  mesh.worldToLocal(u.orb.position);
  u.beams.children.forEach((beam, i) => {
    const angle = (i - 1.5) * .58 + .16 * Math.sin(tm * 1.6);
    beam.material.rotation = angle;
    beam.position.set(e.sx - Math.sin(angle) * .9, e.y + 2.45, e.sz);
    mesh.worldToLocal(beam.position);
  });
  u.orb.rotation.set(0.13, tm * 2.1, 0.1);
  const range = Math.hypot(e.sx - cam.position.x, e.y - cam.position.y, e.sz - cam.position.z);
  u.orb.scale.setScalar(Math.max(1.45, range * 0.095));
  u.orb.material.emissiveIntensity = powered ? 1.1 : 0.74;
  u.gleam.children.forEach((gleam, i) => {
    gleam.material.color.setHSL((tm * 0.3 + i / 5) % 1, 0.95, 0.71);
    gleam.material.opacity = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(tm * 5 + i * 2.2)), 3);
  });
  u.aura.visible = powered;
  if (powered) {
    u.aura.rotation.z = tm * 2;
    u.aura.position.y = 0.65 + 0.36 * Math.sin(tm * 5);
    u.aura.scale.setScalar(1 + 0.12 * Math.sin(tm * 7));
    u.m.emissive.copy(color).multiplyScalar(0.48);
    if (tm >= (e.nextSpark || 0) && state === "play" && !paused) {
      e.nextSpark = tm + 0.12;
      puff(e.sx, e.y + 1.1, e.sz, color, 3);
    }
  }
}
let practice = false;
let snT = 0,
  inT = 0;
const lob = { time: 150 };
const clubWash = new THREE.Group();
scene.add(clubWash);
clubWash.visible = false;
const clubLights = [0xf752a8, 0x50ffe0, 0xa078ff, 0xffe860].map((color) => {
  const light = new THREE.PointLight(color, 1.6, 95, 1);
  const glow = danceLight(color, 190);
  glow.scale.set(24, 33, 1);
  glow.material.opacity = .35;
  light.add(glow);
  clubWash.add(light);
  return light;
});
let encoreSince = 0;
function encore() {
  const t = (performance.now() - encoreSince) / 1000;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const motion = reduced ? 0 : t;
  const angle = .77 + motion * .095;
  cam.position.set(Math.cos(angle) * 56, 35, Math.sin(angle) * 56);
  cam.lookAt(0, 0, 0);
  clubLights.forEach((light, i) => {
    const sweep = motion * .44 + i * Math.PI / 2;
    light.position.set(23 * Math.cos(sweep), 8 + i, 23 * Math.sin(sweep));
  });
  clubWash.visible = true;
  R.render(scene, cam);
  clubWash.visible = false;
}

function sway(e, s) {
  const heading =
    e.yaw + (e.dance === 2 ? Math.PI / 2 : e.dance === 3 ? -Math.PI / 4 : 0);
  const orbit =
    e.dance === 4
      ? e.curA * Math.sin(phase(e)) * Math.min(1, e.danceT / 0.3)
      : 0;
  const dx = Math.cos(heading) * s + Math.sin(heading) * orbit;
  const dz = -Math.sin(heading) * s + Math.cos(heading) * orbit;
  if (Math.abs(dx) + Math.abs(dz) < 0.001) {
    e.sx = e.x;
    e.sz = e.z;
    return;
  }
  let x = clamp(e.x + dx, -34, 34),
    z = clamp(e.z + dz, -34, 34);
  if (e.superT > 0 && e.dance === 1) {
    e.sx = x;
    e.sz = z;
    return;
  }
  let scale = 1;
  const blocked = () =>
    boxes.some((b) => b.h > e.y + 0.001 &&
      (boxDist(x, z, b) < 0.46 || segBox(e.x, e.z, x, z, b)));
  while (scale > 0.018 && blocked()) {
    scale *= 0.73;
    x = e.x + dx * scale;
    z = e.z + dz * scale;
  }
  if (scale <= 0.018) {
    x = e.x;
    z = e.z;
  }
  e.sx = x;
  e.sz = z;
}

function danceOffset(e) {
  // Travel across the full width on alternating beats, close to the original tempo.
  const p = phase(e);
  if (e.dance === 5) return 0.42 * Math.sin(p);
  return Math.cos(p);
}

// Fictional sound-pulse emitter, viewmodel only.
const gunVM = new THREE.Group();
const gunAlloy = new THREE.MeshStandardMaterial({
  color: 0x747b76,
  roughness: 0.38,
  metalness: 0.66,
  envMap: hallProbe,
});
const gunRubber = new THREE.MeshStandardMaterial({
  color: 0x232928,
  roughness: 0.86,
});
const gunCeramic = new THREE.MeshStandardMaterial({
  color: 0x4d5350,
  roughness: 0.29,
  metalness: 0.25,
  envMap: hallProbe,
});
const gunCharge = new THREE.MeshBasicMaterial({ color: 0x86a8a1 });
block(gunVM, gunAlloy, 0, 0.025, -0.12, 0.133, 0.092, 0.37);
block(gunVM, gunCeramic, 0, 0.075, -0.17, 0.115, 0.033, 0.3);
block(gunVM, gunRubber, 0, -0.067, 0.008, 0.099, 0.175, 0.105).rotation.x =
  -0.29;
block(gunVM, gunCharge, 0, 0.095, -0.091, 0.044, 0.009, 0.126);
for (const side of [-1, 1]) {
  block(gunVM, gunRubber, 0.068 * side, 0.02, -0.17, 0.02, 0.066, 0.2);
  for (let i = 0; i < 3; i++)
    block(
      gunVM,
      gunAlloy,
      0.081 * side,
      0.011,
      -0.11 - i * 0.044,
      0.013,
      0.045,
      0.017,
    );
}
const emitter = new THREE.Mesh(
  new THREE.CylinderGeometry(0.047, 0.056, 0.105, 10),
  gunAlloy,
);
emitter.rotation.x = Math.PI / 2;
emitter.position.z = -0.345;
gunVM.add(emitter);
const lensCap = new THREE.Mesh(new THREE.CircleGeometry(0.029, 12), gunCharge);
lensCap.rotation.y = Math.PI;
lensCap.position.z = -0.399;
gunVM.add(lensCap);
gunVM.position.set(0.3, -0.25, -0.6);
cam.add(gunVM);
const net = {
  on: false,
  host: false,
  client: false,
  g: null,
  conns: [],
  mqc: {},
  gone: {},
  found: false,
  conn: null,
  code: "",
  sq: 0,
  sqS: 0,
  sqI: {},
  tok: 0,
};
const bcast = (m) => {
  if (net.g && net.host) net.g.emit("b", m);
};
let ents = [],
  bullets = [],
  puffs = [],
  P = null,
  state = "menu",
  paused = false,
  roundT = 0,
  roundDuration = CFG.round,
  endT = 0,
  role = "K",
  intro = 0,
  tm = 0,
  beat = 0,
  msgT = 0,
  mouseDown = false;
const keys = {};
const bGeo = new THREE.SphereGeometry(0.09, 6, 6),
  bMat = new THREE.MeshBasicMaterial({ color: 0xffee55 });
function mk(team, i, x, z, yaw) {
  const killer = team === "K";
  return {
    perfect: 0,
    good: 0,
    damage: 0,
    hits: 0,
    best: 0,
    seq: 0,
    team,
    i,
    x,
    z,
    y: 0,
    vy: 0,
    grounded: true,
    speedBoost: 0,
    maxSan: 100,
    dancePerfect: 0,
    superGauge: 0,
    superT: 0,
    superUsed: false,
    sx: x,
    sz: z,
    yaw,
    pitch: 0,
    hp: killer ? CFG.kHP : CFG.dHP,
    alive: true,
    radar: 0,
    abilCD: 0,
    act: 0,
    heal: false,
    slap: false,
    actT: null,
    stamFree: 0,
    okT: 99,
    pc: 0,
    stam: CFG.stamMax,
    maxStam: CFG.stamMax,
    stamRest: 0,
    slow: 0,
    stun: 0,
    armor: 0,
    glasses: 0,
    combo: 0,
    curA: 0,
    san: 100,
    insane: false,
    inv: 0,
    lock: -1,
    dr: 0,
    calm: 0,
    dance: 0,
    danceT: 0,
    danceSerial: 0,
    ammo: CFG.mag,
    rel: 0,
    cd: 0,
    flash: 0,
    t: Math.random() * 9,
    name: (killer ? "キラー" : "ダンサー") + "AB"[i],
    ai: {
      t: 0,
      st: "approach",
      timer: 0,
      rc: 0,
      sd: 1,
      sn: 0,
      mem: 0,
      react: 0,
      dd: 0,
      ns: 0,
    },
    mesh: makeChar(killer ? 0x662e2a : i ? 0x926976 : 0x66858d, killer),
  };
}
function sayTo(e, t, s = 2.2) {
  if (e === P) say(t, s, true);
  else if (e.conn && e.conn.open) e.conn.send({ t: "say", s: t, d: s });
}
function say(t, s = 2.2, loc) {
  const tag = /^\[([a-z]+)\] (.*)$/.exec(t);
  $("msg").replaceChildren(localize(tag ? tag[2] : t));
  if (tag && Object.hasOwn(catalogTiles.pickup, tag[1])) {
    $("msg").prepend(moveIcon("pickup", tag[1]));
    cue("pickup");
  }
  msgT = s;
  if (net.host && !loc) bcast({ t: "say", s: t, d: s });
}
// ===== サウンド =====
let AC, nb;
function audio() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    preloadDanceClips();
    nb = AC.createBuffer(1, AC.sampleRate * 0.3, AC.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (AC.state === "suspended") AC.resume();
}
function snd(f, d, type = "square", v = 0.1, sl = 0, music = false, delay = 0, output = null) {
  if (muted || platformMuted || !AC) return;
  const o = AC.createOscillator(),
    g = AC.createGain(),
    t = AC.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (sl) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + sl), t + d);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g);
  g.connect(output || soundBus(music));
  o.start(t);
  o.stop(t + d);
}
function noise(d, v, music = false, frequency = 780, output = null) {
  if (muted || platformMuted || !AC) return;
  const s = AC.createBufferSource(),
    g = AC.createGain(),
    t = AC.currentTime;
  s.buffer = nb;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  const filter = AC.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = 0.65;
  s.connect(filter);
  filter.connect(g);
  g.connect(output || soundBus(music));
  s.start();
  s.buffer && s.stop(t + d);
}
const viewE = () =>
  P.alive || P.insane ? P : ents.find((e) => e.team === P.team && e.alive) || P;
const vol = (x, z) => {
  const v = viewE();
  return 1 / (1 + Math.hypot(x - v.x, z - v.z) / 12);
};
// ===== 弾・エフェクト =====
const downStarOutline = new THREE.Shape();
for (let i = 0; i < 10; i++) {
  const angle = Math.PI / 2 + (i * Math.PI) / 5;
  const radius = i % 2 ? 0.055 : 0.13;
  if (!i)
    downStarOutline.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  else
    downStarOutline.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
}
downStarOutline.closePath();
const downStarGeometry = new THREE.ShapeGeometry(downStarOutline);
function puff(x, y, z, col, n = 4, geometry = bGeo) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        side: geometry === bGeo ? THREE.FrontSide : THREE.DoubleSide,
      }),
    );
    m.position.set(x, y, z);
    if (geometry === downStarGeometry)
      m.rotation.set(0, cam.rotation.y, Math.random() * Math.PI);
    scene.add(m);
    puffs.push({
      m,
      life: 0.4,
      vx: (Math.random() - 0.5) * 4,
      vy: Math.random() * 3,
      vz: (Math.random() - 0.5) * 4,
    });
  }
}
function fire(e, dx, dy, dz) {
  if (e.cd > 0 || e.rel > 0 || e.ammo <= 0 || e.insane || e.stun > 0)
    return false;
  e.ammo--;
  e.cd = CFG.fireCD * (e.kit?.gear === 4 ? 0.74 : 1);
  const l = Math.hypot(dx, dy, dz);
  dx /= l;
  dy /= l;
  dz /= l;
  const m = new THREE.Mesh(bGeo, bMat);
  scene.add(m);
  bullets.push({
    o: ents.indexOf(e),
    x: e.x + dx * 0.1,
    y: e.y + 1.6 + dy * 0.1,
    z: e.z + dz * 0.1,
    vx: dx * CFG.bSpeed,
    vy: dy * CFG.bSpeed,
    vz: dz * CFG.bSpeed,
    life: 2,
    mesh: m,
  });
  puff(e.x + dx * 0.9, e.y + 1.6, e.z + dz * 0.9, 0xffcc55, 2);
  snd(180, 0.12, "sawtooth", 0.12 * vol(e.x, e.z) * 2, -120);
  noise(0.08, 0.15 * vol(e.x, e.z));
  if (e.ammo <= 0) e.rel = reloadTime(e);
  return true;
}
function updBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.life -= dt;
    let dead = b.life <= 0;
    const n = Math.max(1, Math.ceil((CFG.bSpeed * dt) / 0.16));
    for (let s = 0; s < n && !dead; s++) {
      const from = shotStart.set(b.x, b.y, b.z);
      b.x += (b.vx * dt) / n;
      b.y += (b.vy * dt) / n;
      b.z += (b.vz * dt) / n;
      if (b.y < 0 || b.y > hallCeiling) {
        dead = true;
        puff(b.x, Math.max(b.y, 0.1), b.z, 0x999999, 3);
        break;
      }
      for (const bx of boxes)
        if (
          b.y < bx.h &&
          Math.abs(b.x - bx.x) < bx.w / 2 &&
          Math.abs(b.z - bx.z) < bx.d / 2
        ) {
          dead = true;
          puff(b.x, b.y, b.z, 0x999999, 3);
          break;
        }
      if (dead) break;
      for (const d of ents) {
        if (d.team !== "D" || !d.alive || d.inv > 0) continue;
        const hit = danceHit(b, d, from);
        if (hit) {
          let dm = Math.round(CFG.dmg * (1 + 0.15 * killerGrowth()) * (hit === "head" ? 1.75 : 1));
          if (d.armor > 0) {
            const a = Math.min(d.armor, dm);
            d.armor -= a;
            dm -= a;
            puff(b.x, b.y, b.z, 0x66aaff, 4);
          }
          const attacker = ents[b.o];
          if (attacker) {
            attacker.hits++;
            feedback(attacker, dm ? (hit === "head" ? "HEADSHOT  −" : "HIT  −") + dm : "GUARD");
          }
          d.hp -= dm;
          d.flash = 0.15;
          dead = true;
          puff(b.x, b.y, b.z, 0xffd68e, 6);
          snd(90, 0.15, "sine", 0.25 * vol(d.x, d.z) * 2, -40);
          if (d === viewE() || d === P) $("hit").style.opacity = 1;
          if (d.hp <= 0) {
            d.alive = false;
            endDance(d);
            comicDown(d);
            say(d === P ? "ダウン…" : d.name + "を撃破!");
          }
          break;
        }
        flagSwayMiss(b, d);
      }
    }
    if (dead) {
      scene.remove(b.mesh);
      bullets.splice(i, 1);
    } else b.mesh.position.set(b.x, b.y, b.z);
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.life -= dt;
    p.m.position.x += p.vx * dt;
    p.m.position.y += p.vy * dt;
    p.m.position.z += p.vz * dt;
    p.vy -= 9 * dt;
    p.m.material.opacity = Math.max(0, p.life * 2.5);
    if (p.life <= 0) {
      scene.remove(p.m);
      p.m.material.dispose();
      puffs.splice(i, 1);
    }
  }
}
// ===== ダンス =====
function endDance(e, settle = true) {
  if (!e.dance) return;
  if (settle && e.alive && e.team === "D" && !e.heal && e.dancePerfect) {
    const hp = Math.min(CFG.dHP - e.hp, e.dancePerfect * CFG.perfectHeal);
    e.hp += hp;
    if (hp > 0) sayTo(e, tr("HP回復 +", "HP restored +") + hp);
  }
  if (e.team === "D" && !e.heal) e.stamRest = CFG.stamRecoveryDelay;
  e.dance = 0;
  e.rh = null;
  e.combo = 0;
  e.dancePerfect = 0;
  e.superT = 0;
}
function changeDance(n) {
  if (n) startDance(P, n);
  else endDance(P, !net.client);
  if (net.client) {
    P.dlk = 0.4;
    P.danceLockUntil = performance.now() + 400;
    net.conn.send({ t: "dance", n: P.dance });
  }
}
function activateSuper(e, dance) {
  if (state !== "play" || intro > 0 || e.team !== "D" || !e.alive ||
      e.act > 0 || e.stun > 0 || e.superUsed || e.superGauge < CFG.superBeats) return;
  if (!e.dance) {
    if (e.stam < CFG.minStart || !e.kit.dances.includes(dance)) return;
    startDance(e, dance);
  }
  e.superGauge = 0;
  e.superUsed = true;
  e.superT = CFG.superDuration;
  sayTo(e, tr("スーパーダンス！", "SUPER DANCE!"));
}
function startDance(e, n) {
  if (n === 3) return;
  if (!e.alive || e.stun > 0 || e.act > 0 || e.stam < CFG.minStart ||
      (e.team === "D" && e.kit && e.kit.dances[0] !== n)) return;
  if (e.dance !== n) {
    endDance(e);
    e.dance = n;
    e.danceT = 0;
    e.danceClock = performance.now();
    e.danceSerial++;
    e.musicStep = null;
    e.ai.nextDanceNote = firstDanceNote(n);
    e.combo = 0;
    e.curA = 0;
    e.okT = 99;
    e.pc = 0;
    if (e === P) {
      e.rh = makeRhythm(e);
      if (state === "play") danceCallout(n);
    }
  }
}
let muted = false,
  feedbackT = 0;
$("sound").onclick = () => {
  muted = !muted;
  $("sound").textContent = muted ? "♪ SOUND OFF" : "♪ SOUND ON";
};
function feedback(e, text) {
  const show = /^\[showtime:(dodge|knockout)\]$/.exec(text);
  if (show) {
    if (e === P) stageBanner(show[1]);
    return;
  }

  if (e === P) {
    $("feedback").textContent = localize(text);
    if (e.team === "K" && /正気度|SAN/.test(text)) cue("sanity");
    feedbackT = 0.64;
    snd(670, 0.09, "sine", 0.09, 230);
  } else if (e.conn?.open) e.conn.send({ t: "impact", text });
}
function danceRangeMultiplier(dance, distance) {
  const range = clamp(distance / CFG.viewDist, 0, 1);
  const strength = dance === 5 ? range : 1 - range;
  return 0.4 + 1.2 * strength;
}
function reach(k, d) {
  if (k.insane || k.inv > 0 || k.glasses > 0) return 0;
  const dx = d.sx - k.x,
    dz = d.sz - k.z,
    dist = Math.hypot(dx, dz) || 0.01;
  const direct =
    dist <= CFG.viewDist &&
    (-dx * Math.sin(k.yaw) - dz * Math.cos(k.yaw)) / dist >= CFG.fovCos &&
    los(k.x, k.z, d.sx, d.sz, k.y + 1.6, d.y + 1.45);
  return Math.max(
    direct ? danceRangeMultiplier(d.dance, dist) : 0,
    mirrorVia(k, { x: d.sx, z: d.sz, dance: d.dance }),
  );
}
function scoreBeat(d, quality) {
  if (
    !d.alive ||
    d.team !== "D" ||
    !d.dance ||
    d.heal ||
    d.stun > 0 ||
    state !== "play" ||
    intro > 0
  )
    return;
  if (quality === 2) {
    d.dancePerfect++;
    if (!d.superUsed && d.superT <= 0)
      d.superGauge = Math.min(CFG.superBeats, d.superGauge + 1);
  }
  let total = 0;
  for (const k of ents) {
    if (k.team !== "K") continue;
    const factor = reach(k, d);
    if (!factor) continue;
    const distance = Math.hypot(k.x - d.x, k.z - d.z);
    const defense =
      k.kit?.gear === 1
        ? distance > 16
          ? 0.62
          : 1.18
        : k.kit?.gear === 2
          ? quality === 2
            ? 0.8
            : 1.25
          : k.kit?.gear === 3
            ? k.san < 35
              ? 0.6
              : 1.12
            : 1;
    const amount = Math.min(
      k.san,
      quality *
        Math.round(
          CFG.dances[d.dance].drain *
            factor *
            defense *
            (d.superT > 0 && d.dance === 2 ? 1.55 : 1) *
            (d.dance === 4 && distance < 10 ? 1.28 : 1) *
            (1 + 0.03 * Math.min(6, Math.max(0, d.combo - 1))),
        ),
    );
    k.san -= amount;
    k.lastPhase = 0.45 + (phase(d) * 0.8) / Math.PI;
    total += amount;
    if (k.san <= 0) {
      puff(k.x, 1.6, k.z, 0xff496c, 24);
      puff(k.x, 1.2, k.z, 0xffd537, 24);
      snd(220, 0.36, "triangle", 0.18, 660);
      if (d.dance === 1) {
        puff(k.x, 1.4, k.z, 0xffd05f, 10, downStarGeometry);
        showtimeFor(d, "knockout");
        showtimeFor(k, "knockout");
      }
    }
    k.dr = 30;
    if (defense < 1) feedback(k, tr("防御", "BLOCK"));
    feedback(
      k,
      (defense < 1 ? tr("防御 ", "BLOCK ") : "") +
        tr("正気度 −", "SAN −") +
        amount,
    );
  }
  if (total > 0) feedback(d, "正気度 −" + total);
  d.damage += total;
  if (d.superT > 0 && d.dance === 4)
    for (const ally of ents)
      if (ally !== d && ally.team === "D" && ally.alive && !ally.dance &&
          Math.hypot(ally.x - d.x, ally.y - d.y, ally.z - d.z) <= 10)
        ally.hp = Math.min(CFG.dHP, ally.hp + 3 * quality);
}
const rc = $("rc"),
  rx = rc.getContext("2d"),
  TY = [
    ["L CLICK", "#ff7190"],
    ["R CLICK", "#ffd537"],
  ];
function rMiss(e) {
  e.combo = 0;
  e.rh.j = "MISS";
  e.rh.jt = 0.45;
  e.rh.jc = "#ff7190";
  cue("miss");
}
function rhythmInput(type) {
  const e = P,
    r = e.rh;
  if (!r || intro > 0 || e.heal || e.stun > 0) return;
  const time = danceAudioTime(e);
  const b = r.notes.find((n) => !n.done && Math.abs(n.t - time) <= 0.16);
  if (!b) return;
  b.done = true;
  if (b.type !== type) {
    rMiss(e);
    return;
  }
  const pf = Math.abs(b.t - time) <= 0.065;
  e.combo++;
  e.best = Math.max(e.best, e.combo);
  e[pf ? "perfect" : "good"]++;
  r.j = pf ? "PERFECT" : "GOOD";
  r.jt = 0.4;
  r.jc = pf ? "#ffd537" : "#59f6da";
  cue(pf ? "perfect" : "good");
  if (net.client) {
    net.conn.send({ t: "beat", quality: pf ? 2 : 1, combo: e.combo, seq: ++e.seq });
  } else scoreBeat(e, pf ? 2 : 1);
}
function rhythmUpdate(e, dt) {
  const r = e.rh,
    D = CFG.dances[e.dance];
  r.t = danceAudioTime(e);
  r.jt -= dt;
  const pattern = [
    null,
    [0, 1, 0, 1],
    [0, 0, 1, 0, 0, 1, 0, 1],
    [0, 1, 1, 0, 0, 1, 1, 0],
    [0, 0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0, 1],
  ][e.dance];
  if (r.last < r.t - 0.16) {
    const skipped = Math.max(0, Math.floor((r.t - 0.16 - r.last) / D.beat));
    r.last += skipped * D.beat;
    r.index = (r.index ?? -1) + skipped;
  }
  while (r.last < r.t + 1.55) {
    r.last += D.beat;
    r.index = (r.index ?? -1) + 1;
    r.notes.push({ t: r.last, type: pattern[r.index % pattern.length] });
  }
  for (const n of r.notes) {
    if (!n.tk && r.t >= n.t) {
      n.tk = true;
      if (!danceClips[e.dance]) snd([330, 440][n.type], 0.09, "triangle", 0.09);
    }
    if (!n.done && r.t > n.t + 0.16) {
      n.done = true;
      rMiss(e);
    }
  }
  r.notes = r.notes.filter((n) => r.t < n.t + 0.3);
}
function drawRhythm() {
  const on =
    P.team === "D" && P.alive && P.dance && P.rh && !P.heal && state === "play";
  rc.style.display = on ? "block" : "none";
  if (!on) return;
  const r = P.rh,
    c = rx;
  c.fillStyle = "#171521f5";
  c.fillRect(0, 0, 560, 100);
  c.font = "900 18px Arial";
  c.fillStyle = "#fff5df";
  c.textAlign = "left";
  c.fillText(danceName(P.dance) + "　× " + P.combo, 13, 23);
  c.textAlign = "right";
  c.fillStyle = r.jt > 0 ? r.jc : "#fff5df";
  c.fillText(r.jt > 0 ? r.j : tr("枠の中で入力", "HIT THE FRAME"), 546, 23);
  c.fillStyle = "#423b53";
  c.fillRect(0, 36, 560, 54);
  c.fillStyle = "#756580";
  c.fillRect(90, 36, 40, 54);
  c.textAlign = "center";
  for (const n of r.notes) {
    if (n.done) continue;
    const x = 110 + (n.t - r.t) * 315;
    c.fillStyle = TY[n.type][1];
    c.fillRect(x - 38, 42, 76, 42);
    c.fillStyle = "#171521";
    c.fillText(TY[n.type][0], x, 69);
  }
  c.lineWidth = 4;
  c.strokeStyle = "#fff5df";
  c.strokeRect(60, 33, 100, 60);
}
function statusUI(dt) {
  feedbackT -= dt;
  if (feedbackT <= 0) $("feedback").textContent = "";
  $("cross").hidden = P.team === "D";
  const reloading = P.team === "K" && P.rel > 0 && !P.insane;
  $("reload").hidden = !reloading;
  if (reloading) {
    $("reload-label").textContent = tr("リロード中…", "Reloading…");
    $("reload-progress").value = clamp(1 - P.rel / reloadTime(P), 0, 1);
  }
  const D = P.team === "D";
  const superHud = $("super-gauge");
  const active = P.superT > 0;
  const ready = D && P.alive && !P.superUsed && P.superGauge >= CFG.superBeats;
  const charge = active ? P.superT / CFG.superDuration : P.superGauge / CFG.superBeats;
  superHud.hidden = !D;
  superHud.classList.toggle("ready", ready);
  superHud.style.setProperty("--charge", clamp(charge, 0, 1) * 100 + "%");
  superHud.setAttribute("aria-valuenow", Math.round(clamp(charge, 0, 1) * 100));
  $("super-value").textContent = active ? Math.ceil(P.superT) + "s" :
    ready ? "V" : P.superUsed ? "—" : P.superGauge + "/" + CFG.superBeats;
  $("signal").classList.toggle("count-in", intro > 0);
  $("signal").textContent =
    intro > 0
      ? "READY　" + Math.ceil(intro)
      : !P.alive
        ? "ダウン　味方を観戦中"
        : P.insane
          ? "正気度 0　蘇生待ち"
          : P.stun > 0
            ? "スタン中"
            : P.act > 0
              ? "蘇生中 " + P.act.toFixed(1)
              : "";
  const bar = (v, color) =>
    '<div class="big"><b style="width:' +
    clamp(v, 0, 100) +
    "%;background:" +
    color +
    '"></b></div>';
  $("me").innerHTML =
    (D
      ? "HP " +
        Math.ceil(Math.max(0, P.hp)) +
        (P.armor ? " ＋" + P.armor : "") +
        bar(P.hp, "#ff496c") +
        "ST " +
        Math.ceil(P.stam) + " / " + P.maxStam +
        (P.slow > 0 ? "　鈍足" : P.stamFree > 0 ? "　消耗なし" : "") +
        bar(P.stam / P.maxStam * 100, "#ffd537") +
        tr("正気度ダメージ ", "Sanity damage ") + P.damage + "<br>" +
        '<span class="dance-slot"></span>'
      : "正気度 " +
        Math.ceil(P.san) + " / " + P.maxSan +
        (P.glasses > 0 ? "　防御 " + Math.ceil(P.glasses) + "s" : "") +
        bar((P.san / P.maxSan) * 100, "#59f6da") +
        (P.rel > 0
          ? "再装填 " + P.rel.toFixed(1)
          : "残弾 " + P.ammo + " / " + CFG.mag + "　R 再装填")) +
    "<br>Ctrl 蘇生 " +
    (P.abilCD > 0 ? Math.ceil(P.abilCD) + "s" : "可");
}

const mm = $("mm"),
  mc = mm.getContext("2d");
function drawMini() {
  const on = !practice && P && state !== "menu" && state !== "lobby";
  mm.style.display = on ? "block" : "none";
  if (!on) return;
  const v = viewE(),
    S = 150 / 72,
    X = (x) => (x + 36) * S,
    Z = (z) => (z + 36) * S;
  mc.clearRect(0, 0, 150, 150);
  for (const b of boxes) {
    if (b.wall) continue;
    mc.fillStyle = b.m ? "#7fe8ff" : b.h < 1.8 ? "#7a6a3a" : "#5a4a99";
    mc.fillRect(X(b.x - b.w / 2), Z(b.z - b.d / 2), b.w * S, b.d * S);
  }
  for (const it of items) {
    if (!canSeePickup(it)) continue;
    mc.fillStyle = it.kind === "energy" ? "#ff9c37" : it.kind === "heal" ? "#33ff88" : "#ffd24a";
    mc.beginPath();
    mc.arc(X(it.x), Z(it.z), 3.2, 0, 7);
    mc.fill();
  }
  for (const e of ents) {
    if (e === v) continue;
    const al = e.team === v.team;
    if (!al && !(v.team === "K" && v.radar > 0 && e.alive)) continue;
    const x = X(e.x),
      z = Z(e.z);
    if (!e.alive) {
      mc.strokeStyle = "#999";
      mc.lineWidth = 2;
      mc.beginPath();
      mc.moveTo(x - 3, z - 3);
      mc.lineTo(x + 3, z + 3);
      mc.moveTo(x + 3, z - 3);
      mc.lineTo(x - 3, z + 3);
      mc.stroke();
      continue;
    }
    mc.fillStyle = al ? "#35c8ff" : "#ff3355";
    mc.beginPath();
    mc.arc(x, z, 4, 0, 7);
    mc.fill();
    mc.strokeStyle = "#fff";
    mc.lineWidth = 1;
    mc.stroke();
  }
  const px = X(v.x),
    pz = Z(v.z),
    fx = -Math.sin(v.yaw),
    fz = -Math.cos(v.yaw);
  mc.fillStyle = "#fff";
  mc.beginPath();
  mc.moveTo(px + fx * 7, pz + fz * 7);
  mc.lineTo(px - fz * 4 - fx * 3, pz + fx * 4 - fz * 3);
  mc.lineTo(px + fz * 4 - fx * 3, pz - fx * 4 - fz * 3);
  mc.fill();
  if (v.team === "K" && v.radar > 0) {
    mc.fillStyle = "#ff3355";
    mc.font = "11px sans-serif";
    mc.fillText("RADAR " + Math.ceil(v.radar) + "s", 4, 12);
  }
}

function exposed(k, e) {
  const dx = e.x - k.x,
    dz = e.z - k.z,
    d = Math.hypot(dx, dz);
  return (
    d < CFG.viewDist + 8 &&
    los(k.x, k.z, e.x, e.z, k.y + 1.6, e.y + 1.45) &&
    Math.abs(angD(Math.atan2(-dx, -dz), k.yaw)) < 1.0
  );
}
// ===== AI =====
function aiK(e, dt) {
  if (practice) return;
  const a = e.ai;
  if (e.insane) return;
  a.t += dt;
  let tg = null,
    bd = 1e9;
  for (const d of ents) {
    if (d.team !== "D" || !d.alive) continue;
    const dx = d.sx - e.x,
      dz = d.sz - e.z,
      dist = Math.hypot(dx, dz);
    if (dist > 50 || !los(e.x, e.z, d.sx, d.sz, e.y + 1.6, d.y + 1.2)) continue;
    const ad = Math.abs(angD(Math.atan2(-dx, -dz), e.yaw));
    if ((ad < 1.0 || (d.dance && dist < 16)) && dist < bd) {
      bd = dist;
      tg = d;
    }
  }
  const ins = 1 - e.san / e.maxSan;
  const speed = killerSpeed(e) / CFG.kSpeed;
  const ally = ents.find((x) => x !== e && x.team === "K" && x.insane);
  if (!tg && ally && e.abilCD <= 0) {
    if (stepTo(e, ally.x, ally.z, killerSpeed(e), dt, true) < CFG.abilRange - 0.4)
      useAbility(e);
    return;
  }
  if (tg) {
    if (!a.seen) {
      a.seen = true;
      a.react = (cpuRun?.stage.reaction ?? 0.3) + Math.random() * 0.25;
    }
    a.mem = 3;
    a.lx = tg.sx;
    a.lz = tg.sz;
  } else {
    a.seen = false;
    a.mem -= dt;
  }
  if (tg) {
    const dx = tg.sx - e.x,
      dz = tg.sz - e.z,
      want = Math.atan2(-dx, -dz),
      df = angD(want, e.yaw);
    e.yaw += clamp(df, -4 * dt, 4 * dt) + (Math.random() - 0.5) * ins * 0.1;
    a.react -= dt;
    if (
      a.react <= 0 &&
      (!cpuRun || a.t >= (a.nextLadderShot || 0)) &&
      Math.abs(df) < 0.1 + ins * 0.2
    ) {
      const w =
          want +
          (Math.random() - 0.5) *
            ((cpuRun?.stage.spread ?? CFG.aimBase) + ins * 0.22),
        dd = Math.hypot(dx, dz);
      if (
        fire(e, -Math.sin(w), (tg.y + 1.2 - e.y - 1.6) / Math.max(0.1, dd), -Math.cos(w)) &&
        cpuRun
      )
        a.nextLadderShot = a.t + 0.23 + cpuRun.stage.reaction * 1.12;
    }
    if (a.t > a.sn) {
      a.sd = -a.sd;
      a.sn = a.t + 1 + Math.random() * 1.5;
    }
    const rx = Math.cos(e.yaw),
      rz = -Math.sin(e.yaw);
    let mx = rx * a.sd,
      mz = rz * a.sd;
    if (bd < 9) {
      mx += Math.sin(e.yaw) * 0.8;
      mz += Math.cos(e.yaw) * 0.8;
    }
    moveE(e, mx * speed * 2.2 * dt, mz * speed * 2.2 * dt);
  } else if (a.mem > 0) {
    const d = stepTo(e, a.lx, a.lz, speed * 3, dt, true);
    if (d < 2) a.mem = 0;
  } else {
    if (e.radar > 0) {
      const target = ents.find((d) => d.team === "D" && d.alive);
      if (target) {
        a.wp = { x: target.x, z: target.z };
        a.wpT = a.t + 2;
      }
    }
    if (!a.wp || Math.hypot(a.wp.x - e.x, a.wp.z - e.z) < 1.5 || a.t > a.wpT) {
      let x,
        z,
        n = 0;
      do {
        x = Math.random() * 56 - 28;
        z = Math.random() * 56 - 28;
      } while (!free(x, z, 1.2) && n++ < 30);
      a.wp = { x, z };
      a.wpT = a.t + 8;
    }
    const dx = a.wp.x - e.x,
      dz = a.wp.z - e.z;
    stepTo(e, a.wp.x, a.wp.z, speed * 4, dt, false);
    e.yaw += clamp(
      angD(Math.atan2(-dx, -dz) + Math.sin(a.t * 1.3) * 0.8, e.yaw),
      -2.5 * dt,
      2.5 * dt,
    );
  }
  if (e.ammo < CFG.mag && e.rel <= 0 && !tg) {
    e.rel = reloadTime(e);
  }
}
function pickCover(e, k, bd, retreat) {
  const ks = ents.filter((c) => c.team === "K" && !c.insane);
  let best = null,
    bs = 1e9;
  for (const c of cover) {
    if (ks.some((kk) => los(c.x, c.z, kk.x, kk.z))) continue;
    const de = Math.hypot(c.x - e.x, c.z - e.z);
    let s;
    if (retreat) s = de;
    else {
      const dk = Math.hypot(c.x - k.x, c.z - k.z);
      if (dk >= bd - 2 || dk < 7 || de > 30) continue;
      s = dk + 0.4 * de + Math.random() * 4;
    }
    if (s < bs) {
      bs = s;
      best = c;
    }
  }
  return best;
}
function aiD(e, dt) {
  const a = e.ai;
  a.t += dt;
  a.timer -= dt;
  a.rc -= dt;
  const ks = ents.filter((k) => k.team === "K" && !k.insane);
  if (!ks.length) {
    endDance(e);
    return;
  }
  let k = ks[0],
    bd = 1e9;
  for (const c of ks) {
    const d = Math.hypot(c.x - e.x, c.z - e.z);
    if (d < bd) {
      bd = d;
      k = c;
    }
  }
  const expo = ks.some((c) => exposed(c, e)),
    faceK = () => {
      e.yaw += clamp(
        angD(Math.atan2(-(k.x - e.x), -(k.z - e.z)), e.yaw),
        -5 * dt,
        5 * dt,
      );
    };
  const dn = ents.find((x) => x !== e && x.team === "D" && !x.alive);
  if (dn && e.abilCD <= 0 && !expo) {
    endDance(e);
    if (stepTo(e, dn.x, dn.z, CFG.dSpeed, dt, true) < CFG.abilRange - 0.4)
      useAbility(e);
    return;
  }
  if (a.st === "approach") {
    endDance(e);
    if (!a.cp || a.rc <= 0) {
      a.cp = pickCover(e, k, bd);
      a.rc = 2.5;
    }
    if (!a.cp) {
      a.st = "peek";
      a.timer = 2.5;
    } else if (stepTo(e, a.cp.x, a.cp.z, CFG.dSpeed, dt, true) < 1) {
      a.st = "peek";
      a.timer = 2.5;
    }
    if (expo && bd < 32 && e.stam > 30)
      ((a.st = "dance"), (a.dd = 0), (a.ns = 0));
  } else if (a.st === "peek") {
    endDance(e);
    stepTo(e, k.x, k.z, 4, dt, true);
    if (expo && bd < 32 && e.stam > 30) {
      a.st = "dance";
      a.dd = 0;
      a.ns = 0;
    } else if (a.timer <= 0) {
      a.st = "approach";
      a.cp = null;
    }
  } else if (a.st === "dance") {
    faceK();
    if (a.dd <= 0) a.dd = 2.6 + Math.random() * 1.6;
    const dance = e.kit.dances[0];
    startDance(e, dance);
    if (!e.dance) {
      a.st = "retreat";
      a.cp = pickCover(e, k, bd, true);
      a.rt = 3;
      return;
    }
    a.dd -= dt;
    a.ns = expo ? 0 : a.ns + dt;
    if (e.danceT >= a.nextDanceNote) {
      a.nextDanceNote += CFG.dances[dance].beat;
      if (
        e.danceT > 0.3 &&
        Math.random() < (cpuRun?.stage.beatRate ?? CFG.aiAcc)
      ) {
        e.combo++;
        scoreBeat(e, Math.random() < (cpuRun?.stage.perfect ?? 0.36) ? 2 : 1);
      } else e.combo = 0;
    }
    glideStep(e, dt);
    if (
      a.dd <= 0.001 ||
      a.ns > 1.2 ||
      (e.hp <= CFG.dmg * 1.5 && dance > 1) ||
      e.slow > 0
    ) {
      endDance(e);
      a.st = a.ns > 1.2 ? "peek" : "retreat";
      a.timer = 2.5;
      a.cp = pickCover(e, k, bd, true);
      a.dd = 0;
      a.rt = 3;
    }
  } else if (a.st === "retreat") {
    endDance(e);
    if (
      !a.cp ||
      stepTo(e, a.cp.x, a.cp.z, CFG.dSpeed + 0.4, dt, true) < 1 ||
      (a.rt -= dt) <= 0
    ) {
      a.st = "approach";
      a.cp = null;
    }
  }
}
// ===== プレイヤー =====
// ===== 蘇生アビリティ（キラー=正気のビンタ / ダンサー=癒しのダンス）=====
function useAbility(e) {
  if (!e.alive || e.act > 0 || e.abilCD > 0 || e.stun > 0 || e.insane)
    return false;
  const K = e.team === "K";
  const t = ents.find(
    (x) =>
      x !== e &&
      x.team === e.team &&
      (K ? x.insane : !x.alive) &&
      Math.hypot(x.x - e.x, x.z - e.z) < CFG.abilRange,
  );
  if (!t) return false;
  e.actT = t;
  e.act = CFG.abilT;
  e.abilCD = CFG.abilCD;
  if (K) e.slap = true;
  else {
    endDance(e);
    e.heal = true;
    e.dance = 2;
    e.danceT = 0;
    e.danceClock = performance.now();
    e.combo = 0;
    if (e === P) e.rh = null;
  }
  return true;
}
const actOK = (e) => {
  const t = e.actT;
  return (
    e.alive &&
    !e.insane &&
    t &&
    (e.slap ? t.insane : !t.alive) &&
    Math.hypot(t.x - e.x, t.z - e.z) < CFG.abilRange + 1.5
  );
};
function cancelAct(e) {
  e.act = 0;
  e.slap = false;
  if (e.heal) {
    e.heal = false;
    e.dance = 0;
  }
  e.actT = null;
}
function finishAct(e) {
  const t = e.actT;
  t.inv = 4;
  if (e.slap) {
    t.insane = false;
    t.san = CFG.reviveSan;
    t.dance = 0;
    t.calm = 0;
    t.dr = 0;
    t.ai.mem = 0;
    say("キラーが正気に戻った!", 2.4);
  } else {
    t.alive = true;
    t.hp = CFG.dHP * CFG.reviveHP;
    t.flash = 0;
    t.stun = 0;
    t.ai.st = "retreat";
    t.ai.cp = null;
    say("ダンサーが復活!", 2.4);
  }
  cancelAct(e);
}
function doAbil() {
  if (P.abilCD > 0 || P.act > 0) {
    say(
      P.act > 0 ? "実行中…" : "クールタイム " + Math.ceil(P.abilCD) + "秒",
      1,
      true,
    );
    return;
  }
  if (net.client) {
    net.conn.send({ t: "a" });
    return;
  }
  if (!useAbility(P)) say("近くに蘇生できる味方がいません", 1.4, true);
}
function killerShot(e) {
  const spread = aimHeld ? 0 : .036;
  const yaw = e.yaw + (Math.random() - .5) * spread;
  const pitch = e.pitch + (Math.random() - .5) * spread;
  const cp = Math.cos(pitch);
  return [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
}
function playerUpdate(e, dt) {
  if (!e.alive || e.insane) return;
  const I =
    e === P
      ? {
          f: (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0),
          s: (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0),
          md: mouseDown,
        }
      : e.inp;
  if (e !== P) {
    e.yaw = I.yaw;
    e.pitch = I.pitch;
  } else if (e.team === "D" && e.dance && e.rh) rhythmUpdate(e, dt);
  movePlayer(e, I.f, I.s, dt);
  if (e.team === "K" && I.md && e.cd <= 0)
    fire(e, ...killerShot(e));
}
// ===== 更新 =====

function updateStamina(e, dt) {
  if (e.stamFree > 0) e.stamFree = Math.max(0, e.stamFree - dt);
  if (e.slow > 0) e.slow = Math.max(0, e.slow - dt);
  if (e.heal) return;
  if (e.dance) {
    e.stam = Math.max(0, e.stam - CFG.dances[e.dance].cost * dt);
    if (e.stam === 0) {
      endDance(e);
      e.slow = CFG.slowT;
      sayTo(e, "スタミナ切れ!足が重い…", 2.2);
    }
    return;
  }
  const recovery = Math.max(0, dt - e.stamRest);
  e.stamRest = Math.max(0, e.stamRest - dt);
  e.stam = Math.min(e.maxStam, e.stam + CFG.stamRegen * recovery);
}

function advanceDanceTime(e, dt) {
  if (!e.dance) return;
  if (net.on && e.danceClock != null) {
    e.danceT = (performance.now() - e.danceClock) / 1000;
  } else e.danceT += dt;
}

function update(dt) {
  if (state === "ending") {
    ents.forEach((e) => {
      advanceDanceTime(e, dt);
    });
    endT -= dt;
    if (endT <= 0) showEnd();
    return;
  }
  for (const e of ents) {
    if (e.alive) verticalStep(e, dt);
    e.superT = Math.max(0, e.superT - dt);
    e.speedBoost = Math.max(0, e.speedBoost - dt);
    if (e.inv > 0) e.inv -= dt;
    e.t += dt;
    e.cd -= dt;
    e.flash -= dt;
    if (e.rel > 0) {
      e.rel -= dt;
      if (e.rel <= 0) e.ammo = CFG.mag;
    }
    advanceDanceTime(e, dt);
    if (e.glasses > 0) e.glasses -= dt;
    if (e.radar > 0) e.radar -= dt;
    if (!e.dance) e.combo = 0;
    if (e.combo > e.pc) e.okT = 0;
    e.pc = e.combo;
    e.okT += dt;
    if (e.team === "D" && e.alive) updateStamina(e, dt);
    let s = 0;
    if (e.alive && e.team === "D" && e.dance) {
      const D = CFG.dances[e.dance];
      e.curA +=
        (D.A * (e.superT > 0 && e.dance === 1 ? 3 : 1) + Math.min(e.combo, CFG.comboMax) * CFG.comboSway - e.curA) *
        Math.min(1, dt * 6);
      s = e.curA * danceOffset(e) * Math.min(1, e.danceT / 0.3);
    }
    sway(e, s);
  }
  for (const k of ents) {
    if (k.team !== "K" || k.insane) continue;
    k.dr = Math.max(0, k.dr - dt * 65);
    k.lock = ents.findIndex(
      (d) => d.team === "D" && d.alive && d.dance && !d.heal && reach(k, d) > 0,
    );

    if (k.san <= 0) {
      k.san = 0;
      k.insane = true;
      k.dance = 1;
      k.danceT = k.lastPhase || 0;
      k.danceClock = performance.now() - k.danceT * 1000;
      k.dr = 0;
      say(k === P ? "ダンスが止まらない!!" : k.name + "が発狂!", 3);
      snd(500, 0.6, "sawtooth", 0.2, -400);
    }
  }
  for (const e of ents) {
    if (!e.alive) continue;
    if (e.abilCD > 0) e.abilCD -= dt;
    if (e.act > 0) {
      e.act -= dt;
      if (!actOK(e)) cancelAct(e);
      else if (e.act <= 0) finishAct(e);
      else {
        if (e.heal) e.dance = 2;
        continue;
      }
    }
    if (e.stun > 0) {
      e.stun -= dt;
      if (e.team === "D") endDance(e);
      continue;
    }
    if (e.human) playerUpdate(e, dt);
    else if (e.team === "K") aiK(e, dt);
    else aiD(e, dt);
    if (e.insane) e.yaw += dt * 0.2;
  }

  updBullets(dt);
  updItems(dt);
  if (state === "play") {
    let w = null,
      why = "";
    if (!ents.some((e) => e.team === "K" && !e.insane)) {
      w = "D";
      why = "キラー全員が踊り出した!";
    } else if (!ents.some((e) => e.team === "D" && e.alive)) {
      w = "K";
      why = "ダンサーは全滅した";
    } else if (roundT <= 0) {
      w = cpuRun ? (P.team === "D" ? "K" : "D") : practice ? "K" : "D";
      why = cpuRun
        ? tr("時間切れ · 再挑戦", "Time up · retry")
        : practice
          ? "時間切れ　もう一度挑戦！"
          : "時間切れ — ダンサーの勝利";
    }
    if (w) {
      state = "ending";
      endT = 1.8;
      P.win = w;
      P.why = why;
      if (net.host) bcast({ t: "end", w, why });
    }
  } else if (state === "ending") {
    endT -= dt;
    if (endT <= 0) showEnd();
  }
  if (state === "play") {
    if (!practice && roundT > 30 && roundT - dt <= 30)
      say("残り30秒　キラーのレーダー作動！", 2);
    if (!practice && roundT > 30 && roundT - dt <= 30)
      for (const k of ents) if (k.team === "K") k.radar = 5;
    roundT -= dt;
  }
}
let tp = false;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function stepSnd(e) {
  if (
    e.px === undefined ||
    !e.alive ||
    !e.grounded ||
    e.insane ||
    state !== "play" ||
    paused
  ) {
    e.px = e.x;
    e.pz = e.z;
    return;
  }
  const d = Math.hypot(e.x - e.px, e.z - e.pz);
  e.px = e.x;
  e.pz = e.z;
  if (d > 2) {
    e.sd = 0;
    return;
  }
  e.sd = (e.sd || 0) + d;
  if (e.sd > 1.5) {
    e.sd = 0;
    const q = vol(e.x, e.z) * (e === P ? 0.17 : 0.34);
    noise(0.05, 0.1 * q);
    snd(e.team === "K" ? 70 : 110, 0.07, "sine", 0.14 * q, -30);
  }
}
function comicDown(e) {
  e.downPlayed = true;
  puff(e.sx, e.y + 1.38, e.sz, 0xffdc66, 9, downStarGeometry);
  snd(265, 0.27, "triangle", 0.12, -178);
  snd(740, 0.12, "sine", 0.06, 110);
}
function animate(dt) {
  const v = viewE();
  tp = v.team === "D" && v.alive && v.dance > 0;
  for (const e of ents) {
    stepSnd(e);
    const u = e.mesh.userData,
      g = e.mesh;
    g.visible = e !== v || tp || e.insane;
    g.position.set(e.sx, e.y, e.sz);
    u.m.emissive.setHex(
      e.flash > 0
        ? 0xffb34f
        : e.inv > 0 && ((tm * 10) | 0) % 2
          ? 0x886600
          : e.dance && e.team === "D"
            ? 0x331040
            : 0,
    );
    if (!e.alive) {
      if (u.danceFx) u.danceFx.visible = false;
      if (!e.downPlayed) comicDown(e);
      transformGuest(e, u, g);
      g.rotation.x += (-1.45 - g.rotation.x) * Math.min(1, dt * 8);
      g.position.y = e.y + 0.25;
      continue;
    }
    e.downPlayed = false;
    pose(e, u, g);
    g.updateMatrixWorld(true);
    const head = u.guest?.root.visible ? u.guest.head : u.headMesh;
    const point = e.headOffset ||= new THREE.Vector3();
    point.set(0, u.guest?.root.visible ? 0.14 : 0, 0);
    head.localToWorld(point).sub(g.position);
    danceEffects(e, g);
    contactShadow(e);
  }
}

// Draw with depth testing and suppress bars if the player is behind cover.
function updateOverheadBars() {
  const eye = viewE();
  for (const e of ents) {
    const mesh = e.mesh;
    const visible =
      mesh.visible &&
      e.alive &&
      Math.hypot(e.sx - cam.position.x, e.sz - cam.position.z) <= 23 &&
      los(eye.sx, eye.sz, e.sx, e.sz) &&
      los(cam.position.x, cam.position.z, e.sx, e.sz);
    let bar = mesh.userData.overhead;
    if (!visible) {
      if (bar) bar.sprite.visible = false;
      continue;
    }
    if (!bar) {
      const canvas = document.createElement("canvas");
      canvas.width = 96;
      canvas.height = 12;
      const texture = new THREE.CanvasTexture(canvas);
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texture,
          depthTest: true,
          depthWrite: false,
        }),
      );
      sprite.scale.set(0.66, 0.083, 1);
      mesh.add(sprite);
      bar = mesh.userData.overhead = {
        sprite,
        texture,
        context: canvas.getContext("2d"),
        value: -1,
      };
    }
    bar.sprite.visible = true;
    const human = mesh.userData.guest?.root.visible;
    bar.sprite.position.set(0, e.team === "K" ? 2.48 : human ? 2.4 : 2.66, 0);
    const value = Math.round(
      clamp(e.team === "K" ? e.san / e.maxSan : e.hp / CFG.dHP, 0, 1) * 90,
    );
    if (value === bar.value) continue;
    bar.value = value;
    bar.context.fillStyle = "#101218";
    bar.context.fillRect(0, 0, 96, 12);
    bar.context.fillStyle = e.team === "K" ? "#59f6da" : "#ff496c";
    bar.context.fillRect(3, 3, value, 6);
    bar.texture.needsUpdate = true;
  }
}

let danceCameraDistance = 0;

let aimZoom = 0;
function pullKillerLook(dt, now) {
  if (paused || intro > 0 || P.team !== "K" || !P.alive || P.insane ||
      P.stun > 0 || reducedMotion.matches || now - lastManualLook < 180) return;
  let nearest = 4.5, offset = 0;
  for (const dancer of ents) {
    if (dancer.team !== "D" || !dancer.alive || !dancer.dance ||
        Math.abs(dancer.y - P.y) > 2) continue;
    const dx = dancer.sx - P.x, dz = dancer.sz - P.z;
    const distance = Math.hypot(dx, dz);
    if (distance < .15 || distance >= nearest) continue;
    const turn = Math.atan2(-dx, -dz) - P.yaw;
    const angle = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(angle) > 1.25 ||
        !los(P.x, P.z, dancer.sx, dancer.sz, P.y + 1.6, dancer.y + 1.45)) continue;
    nearest = distance;
    offset = angle;
  }
  const pull = (1 - nearest / 4.5) * (aimHeld ? .48 : 1);
  P.yaw += clamp(offset * .7, -.24, .24) * pull * dt;
}
function updCam(dt) {
  const v = viewE();
  const eyeY = v.y + 1.6;
  const swayX = v.x + (v.sx - v.x) * 0.28;
  const swayZ = v.z + (v.sz - v.z) * 0.28;
  const clearEye = los(v.x, v.z, swayX, swayZ, eyeY, eyeY);
  const x = clearEye ? swayX : v.x;
  const z = clearEye ? swayZ : v.z;
  cam.position.set(x, eyeY, z);
  let roll = 0,
    fov = 75;
  const aiming = v === P && v.team === "K" && !v.insane && aimHeld && !paused;
  aimZoom += (Number(aiming) - aimZoom) * (1 - Math.exp(-dt * 13));
  fov -= aimZoom * 21;
  $("cross").classList.toggle("aiming", aiming);
  const distorted = v.team === "K" && !reducedMotion.matches;
  const sanityLoss = clamp(1 - v.san / v.maxSan, 0, 1);
  if (distorted) {
    roll =
      Math.sin(tm * 2.3) * sanityLoss * 0.065 +
      Math.sin(tm * 13) * 0.0012 * v.dr;
    fov += sanityLoss * 10 * Math.sin(tm * 1.7) + v.dr * 0.15;
  }
  cv.style.filter =
    distorted && (sanityLoss > 0.05 || v.dr > 1)
      ? `blur(${(sanityLoss * 0.9).toFixed(2)}px) hue-rotate(${(Math.sin(tm * 2) * 45 * (sanityLoss + v.dr / 30)).toFixed(0)}deg) saturate(${(1 + sanityLoss * 1.6).toFixed(2)}) brightness(${1 + Math.sin(tm * 12) * Math.min(0.14, sanityLoss * 0.12 + v.dr * 0.004)})`
      : "none";

  if (practice && tp && state === "play") {
    ents[0].mesh.visible = false;
    cam.position.set(0.15, 1.35, 2 - Math.max(3.04, 2.86 / cam.aspect));
    cam.lookAt(0, 1.14, 2);
    gunVM.visible = false;
    $("psy").style.opacity = 0;
    return;
  }
  const target = v.insane ? 4 : tp ? (v.dance === 1 ? 5.8 : 5) : 0;
  const blend = reducedMotion.matches ? 1 : 1 - Math.exp(-dt * 12);
  danceCameraDistance += (target - danceCameraDistance) * blend;
  if (danceCameraDistance < 0.012) danceCameraDistance = 0;
  const cp = Math.cos(v.pitch);
  const backX = Math.sin(v.yaw) * cp;
  const backZ = Math.cos(v.yaw) * cp;
  const rise = 0.19 - Math.sin(v.pitch);
  let distance = 0;
  while (distance < danceCameraDistance) {
    const next = Math.min(distance + 0.2, danceCameraDistance);
    const px = x + backX * next;
    const pz = z + backZ * next;
    const py = v.y + 1.6 + rise * next;
    if (Math.abs(px) > 34.7 || Math.abs(pz) > 34.7 ||
        py < 0.25 || py > hallCeiling - 0.25 ||
        boxes.some((b) => b.h + 0.22 > py && boxDist(px, pz, b) < 0.26))
      break;
    distance = next;
  }
  cam.position.set(x + backX * distance, v.y + 1.6 + rise * distance, z + backZ * distance);
  cam.rotation.set(v.pitch, v.yaw, roll);
  if (v.alive && (v.team === "D" || v.insane)) v.mesh.visible = distance > 0.85;
  if (Math.abs(cam.fov - fov) > 0.05) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
  gunVM.visible = v.team === "K" && !v.insane && !tp;
  gunVM.position.x = 0.3 * (1 - aimZoom);
  gunVM.position.z = -0.6 + (v.cd > 0 ? (0.1 * v.cd) / CFG.fireCD : 0);
  $("psy").style.opacity =
    v.team === "K" ? (v.insane ? 0.55 : clamp(v.dr / 35, 0, 0.5)) : 0;
  const h = $("hit");
  h.style.opacity = Math.max(0, h.style.opacity - dt * 2.5);
}
let hudT = 0;
const chip = (e) => {
  const k = e.team === "K",
    pct = k ? (e.san / e.maxSan) * 100 : (e.hp / CFG.dHP) * 100,
    col = k ? "#59f6da" : "#ff4a6a";
  return `<div class="chip">${esc(e === P ? "YOU" : localize(e.name)) + " " + Math.max(0, Math.ceil(pct))}${!e.alive ? " ☠" : ""}${e.insane ? " 🌀" : ""}${e.dance && !e.insane ? " ♪" : ""}${e.inv > 0 ? " ✨" : ""}<i><b style="width:${clamp(pct, 0, 100)}%;background:${col}"></b></i></div>`;
};
function hud(dt) {
  const t = Math.max(0, roundT);
  $("tm").textContent =
    Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  if (msgT > 0) {
    msgT -= dt;
    if (msgT <= 0) $("msg").textContent = "";
  }
  hudT -= dt;
  if (hudT > 0) return;
  hudT = 0.1;
  $("ally").innerHTML = ents
    .filter((e) => e.team === P.team)
    .map(chip)
    .join("");
  $("foe").innerHTML = ents
    .filter((e) => e.team !== P.team)
    .map(chip)
    .join("");
  matchHUD();
}

// ===== フロー =====
function show(id) {
  stopPreview();
  ["s-mode", "s-role", "s-pause", "s-end", "s-net", "s-lobby"].forEach((s) =>
    $(s).classList.toggle("hide", s !== id),
  );
  $("hud").classList.toggle("hide", id !== null && id !== "s-pause");
  $("desk").classList.add("hide");
}
function disposeTree(g) {
  g.traverse((o) => {
    o.getRenderTarget?.().dispose();
    o.geometry?.dispose();
    o.material?.dispose();
  });
}
function clearAll() {
  release();
  ents.forEach((e) => {
    e.mesh.userData.overhead?.texture.dispose();
    if (e.shadow) scene.remove(e.shadow);
    stopDanceVoice(e);
    e.musicPanner?.disconnect();
    disposeTree(e.mesh);
  });
  disposeTree(itemG);
  disposeTree(rndG);
  lb.forEach((b) => scene.remove(b.mesh));
  lb = [];
  ents.forEach((e) => scene.remove(e.mesh));
  bullets.forEach((b) => scene.remove(b.mesh));
  puffs.forEach((p) => {
    scene.remove(p.m);
    p.m.material.dispose();
  });
  ents = [];
  bullets = [];
  puffs = [];
}
function mkEnts() {
  ents = [
    mk("K", 0, -7, 30, 0),
    mk("K", 1, 7, 30, 0),
    mk("D", 0, -7, -30, Math.PI),
    mk("D", 1, 7, -30, Math.PI),
  ];
  ents.forEach((e) => scene.add(e.mesh));
}
function begin() {
  $("cross").style.display = "";
  freeLook = false;
  $("hud").classList.toggle("training", practice);
  roundT = roundDuration = cpuRun?.stage.seconds ?? CFG.round;
  clearStageBanner();
  clearDanceCallout();
  release();
  tp = false;
  aimZoom = 0;
  danceCameraDistance = 0;
  intro = 2;
  $("msg").textContent = $("feedback").textContent = "";
  $("tip").textContent =
    (net.on ? "オンライン対戦は進行中　" : "") +
    (P.team === "D"
      ? "左クリックで踊る　左右クリックで拍を刻む　Qで停止　Spaceでジャンプ"
      : "左クリックで攻撃　R 再装填　踊りから視線を外す");
  state = "play";
  paused = false;
  msgT = 0;
  mouseDown = false;
  cam.fov = 75;
  cam.updateProjectionMatrix();
  show(null);
  $("hud").classList.remove("hide");
  hudT = 0;
  P.human = true;
  role = P.team;
}
function startGame(r, hs, fill) {
  practice = false;
  audio();
  clearAll();
  genMap();
  placeItems();
  mkEnts();
  hs = hs || [{ team: r, kit: chosenKit }];
  ents.forEach((e) => equip(e, autoKit(e.team)));
  const used = new Set();
  for (const h of hs) {
    const e = ents.find((x) => x.team === h.team && !used.has(x));
    used.add(e);
    e.human = true;
    if (h.conn) {
      e.conn = h.conn;
      h.conn.ent = e;
      e.inp = { f: 0, s: 0, md: 0, yaw: e.yaw, pitch: 0, combo: 0 };
    } else P = e;
    equip(e, h.kit);
    h.ent = e;
    if (h.name) e.name = h.name;
  }
  const keep = ents.map((e) => !!e.human);
  if (fill === false)
    ents = ents.filter((e) => {
      if (e.human) return true;
      scene.remove(e.mesh);
      return false;
    });
  setCpuRoster();
  begin();
  if (net.host && net.g) net.g.presence({});
  if (net.host)
    hs.forEach(
      (h) =>
        h.conn &&
        h.conn.send({
          t: "start",
          encore: true,
          kits: ents.map((e) => e.kit),
          names: ents.map((e) => e.name),
          keep: fill === false ? keep : null,
          you: ents.indexOf(h.ent),
          map: boxes
            .filter((b) => !b.wall)
            .map((b) => [b.x, b.z, b.w, b.d, b.h, b.m ? 1 : 0]),
          it: items.map((i) => [i.x, i.z, i.kind]),
        }),
    );
  say(
    cpuRun
      ? tr(
          "STAGE " + (cpuRun.index + 1) + " · 時間内に全員を倒せ",
          "STAGE " + (cpuRun.index + 1) + " · Clear before time runs out",
        )
      : P.team === "K"
        ? "ダンサーを撃て!"
        : "キラーの視界で踊れ!",
    2.4,
  );
  if (net.host) {
    paused = true;
    $("s-pause").classList.remove("hide");
  } else resumeMatch();
}
function netStart(m) {
  practice = false;
  net.legacy = !m.encore;
  audio();
  clearAll();
  rndG.clear();
  for (let i = boxes.length - 1; i >= 0; i--)
    if (!boxes[i].wall) boxes.splice(i, 1);
  m.map.forEach((b) =>
    addBox(b[0], b[1], b[2], b[3], b[4], false, b[5] ? 0x9fefff : undefined),
  );
  dressVenue(rndG, boxes, false);
  genCover();
  bakeHallFloor();
  itemG.clear();
  items = [];
  m.it.forEach(([x, z, k]) => addItem(x, z, k));
  mkEnts();
  if (m.keep)
    ents = ents.filter((e, i) => {
      if (m.keep[i]) return true;
      scene.remove(e.mesh);
      return false;
    });
  ents.forEach((e, i) => {
    equip(e, m.kits[i]);
    if (m.names && m.names[i]) e.name = m.names[i];
  });
  P = ents[m.you];
  begin();
  if (net.legacy)
    $("tip").textContent = "旧版ホストのため、旧版のダメージ判定を使用します。";
  paused = true;
  $("s-pause").classList.remove("hide");
}
function showEnd() {
  if (state === "end") return;
  state = "end";
  profile.coins += 5;
  recordCpuStage(P.win === P.team);
  saveProfile();
  clearStageBanner();
  clearDanceCallout();
  encoreSince = performance.now();
  syncGameplay(false);
  document.exitPointerLock();
  const win = P.win === P.team;
  $("e-t").textContent = win ? "勝利!" : "敗北…";
  $("e-t").style.color = win ? "#ffd24a" : "#ff4a6a";
  cue(win ? "victory" : "defeat");
  $("e-s").textContent = P.why;
  cv.style.filter = "none";
  $("psy").style.opacity = 0;
  $("b-again").textContent = net.on ? "ロビーへ" : "もう一度";
  $("stats").textContent =
    P.team === "D"
      ? "PERFECT " +
        P.perfect +
        "　GOOD " +
        P.good +
        "　最大コンボ " +
        P.best +
        "　正気度 −" +
        P.damage
      : "命中 " + P.hits + "　残り正気度 " + Math.ceil(P.san);
  $("s-end").classList.toggle(
    "ko",
    P.win === "D" && ents.every((e) => e.team !== "K" || e.insane),
  );
  if ($("s-end").classList.contains("ko"))
    $("e-t").textContent = win ? "横揺れ K.O." : "敗北　踊らされた！";
  show("s-end");
  resultLabels(win);
  $("s-end").dataset.outcome = win ? "win" : "loss";
  const coins = document.createElement("strong");
  coins.className = "result-coins";
  $("stats").append(coins);
  let earned = 0;
  coins.textContent = "+0 ◉";
  const counter = setInterval(() => {
    if (!coins.isConnected || state !== "end") return clearInterval(counter);
    coins.textContent = "+" + ++earned + " ◉";
    if (earned === 5) { cue("coin"); clearInterval(counter); }
  }, 65);
  cpuStageResult(win);
  $("s-end").classList.toggle("club-finale", P.win === "D");
}
function toTitle() {
  practice = false;
  disconnectMatch();
  cpuRun = null;
  clearStageBanner();
  clearDanceCallout();
  state = "menu";
  clearAll();
  P = null;
  cv.style.filter = "none";
  $("psy").style.opacity = 0;
  cam.fov = 75;
  cam.updateProjectionMatrix();
  show("s-mode");
  home();
}
$("resume").onclick = resumeMatch;
$("quit").onclick = toTitle;
$("b-title").onclick = toTitle;
$("b-again").onclick = () => {
  if (cpuRun) {
    advanceCpuStage();
    return;
  }
  const previous = matchMode;
  $("b-again").disabled = true;
  const proceed = () => {
    $("b-again").disabled = false;
    if (state !== "end") return;
    toTitle();
    chooseRole(previous);
  };
  if (net.on) proceed();
  else betweenRounds(proceed);
};
function release() {
  aimHeld = false;
  mouseDown = false;
  for (const key of Object.keys(keys)) keys[key] = 0;
}
addEventListener("blur", release);
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === cv) {
    if (!["play", "ending"].includes(state)) {
      document.exitPointerLock();
      return;
    }
    paused = false;
    $("s-pause").classList.add("hide");
  } else if (state === "play" || state === "ending") {
    release();
    paused = true;
    mouseDown = false;
    $("s-pause").classList.remove("hide");
  }
});
document.addEventListener("pointerlockerror", enableFreeLook);
function enableFreeLook() {
  if (state !== "play") return;
  freeLook = true;
  paused = false;
  $("s-pause").classList.add("hide");
}
function resumeMatch() {
  paused = false;
  $("s-pause").classList.add("hide");
  if (document.pointerLockElement === cv) return;
  try {
    cv.requestPointerLock().catch(enableFreeLook);
  } catch {
    enableFreeLook();
  }
}
let freeLook = false, aimHeld = false, lastManualLook = -Infinity;
addEventListener("mousemove", (e) => {
  if (
    (document.pointerLockElement === cv || freeLook) &&
    !practice &&
    P &&
    P.alive &&
    !P.insane &&
    P.stun <= 0 &&
    state !== "menu"
  ) {
    if (Math.abs(e.movementX) > 0) lastManualLook = performance.now();
    const sensitivity = P.team === "D" && P.dance ? profile.danceSensitivity : profile.sensitivity;
    P.yaw -= e.movementX * sensitivity;
    P.pitch = clamp(P.pitch - e.movementY * sensitivity, -1.3, 1.3);
  }
});
addEventListener("mousedown", (e) => {
  if (
    paused ||
    state !== "play" ||
    !P ||
    e.target !== cv ||
    intro > 0 ||
    !P.alive ||
    P.insane ||
    P.stun > 0 ||
    P.act > 0
  )
    return;
  if (P.team === "K") {
    if (e.button === 0) mouseDown = true;
    if (e.button === 2) aimHeld = true;
  } else if (e.button === 0 || e.button === 2) {
    if (P.dance && P.rh) rhythmInput(e.button === 0 ? 0 : 1);
    else if (e.button === 0 && !P.dance && P.stam >= CFG.minStart)
      changeDance(P.kit.dances[0]);
  }
});
addEventListener("mouseup", (e) => {
  if (e.button === 0) mouseDown = false;
  if (e.button === 2) aimHeld = false;
});
addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("keydown", (e) => {
  if (e.code === "Escape" && state === "play" && freeLook && !paused) {
    release();
    paused = true;
    $("s-pause").classList.remove("hide");
    return;
  }
  if (e.repeat || paused) return;
  if (
    practice &&
    state === "play" &&
    ["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)
  )
    return;
  keys[e.code] = 1;
  if (state !== "play" || paused || !P || !P.alive || P.insane) return;
  if (e.code === "ControlLeft") {
    e.preventDefault();
    doAbil();
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (intro <= 0 && jump(P) && net.client) net.conn.send({ t: "jump" });
    return;
  }
  if (P.team === "D") {
    if (P.act > 0) return;
    if (e.code === "KeyV") {
      const dance = P.kit.dances[0];
      if (net.client) net.conn.send({ t: "super", dance });
      else activateSuper(P, dance);
    }
    if (e.code === "KeyQ") {
      changeDance(0);
    }
  } else if (e.code === "KeyR" && P.ammo < CFG.mag && P.rel <= 0) {
    P.rel = reloadTime(P);
    if (net.client) net.conn.send({ t: "r" });
  }
});
addEventListener("keyup", (e) => (keys[e.code] = 0));

const SK = [
  "x",
  "z",
  "yaw",
  "pitch",
  "hp",
  "san",
  "dr",
  "dance",
  "danceT",
  "combo",
  "stam",
  "stamFree",
  "radar",
  "abilCD",
  "act",
  "heal",
  "slap",
  "armor",
  "glasses",
  "stun",
  "slow",
  "ammo",
  "rel",
  "cd",
  "flash",
  "curA",
  "alive",
  "insane",
  "inv",
  "lock",
  "damage",
  "hits",
  "y",
  "vy",
  "grounded",
  "maxSan",
  "speedBoost",
  "superGauge",
  "superT",
  "superUsed",
  "danceSerial",
  "maxStam",
];
function sendSnap() {
  if (!net.conns.length || !net.g) return;
  net.g.presence({
    sq: ++net.sq,
    S: {
      t: "S",
      ts: Math.round(performance.now()),
      rt: Math.round(roundT * 10) / 10,
      e: ents.map((e) =>
        SK.map((k) => {
          const v = e[k];
          return typeof v === "number" ? Math.round(v * 100) / 100 : v;
        }),
      ),
      b: bullets.map((b) => [
        Math.round(b.x * 100) / 100,
        Math.round(b.y * 100) / 100,
        Math.round(b.z * 100) / 100,
        b.o,
      ]),
      i: items.map((i) => (i.on ? 1 : 0)),
    },
  });
}
function applySnap(m) {
  roundT = m.rt;
  let transit = 0;
  if (m.ts != null) {
    const d = performance.now() - m.ts;
    net.off = net.off == null ? d : net.off + (d - net.off) * 0.02;
    transit = clamp((d - net.off) / 1000, 0, 0.25);
  }
  m.e.forEach((v, i) => {
    const e = ents[i],
      hp0 = e.hp;
    const newDance = v[SK.indexOf("danceSerial")] !== e.danceSerial;
    SK.forEach((k, j) => {
      const x = v[j];
      if (x === undefined) return;
      if (
        e === P &&
        (k === "x" || k === "z" || k === "ammo" || k === "rel" || k === "cd")
      )
        return;
      if (k === "curA" || (k === "danceSerial" && e === P && P.dlk > 0)) return;
      if (e === P && e.alive && !e.insane && ["y", "vy", "grounded"].includes(k)) return;
      if (k === "danceT") {
        if (!(e === P && P.dlk > 0)) {
          const now = performance.now();
          const elapsed = x + (e.dance ? transit : 0);
          const predicted = e.danceClock == null ? e.danceT : (now - e.danceClock) / 1000;
          e.danceT = !newDance && e.dance && Math.abs(elapsed - predicted) < 0.25 ?
            predicted + (elapsed - predicted) * 0.35 : elapsed;
          e.danceClock = e.dance ? now - e.danceT * 1000 : null;
        }
        return;
      }
      if (k === "x") {
        e.tx = x;
        if (e.x === undefined || e.fresh !== 1) {
          e.x = x;
        }
      } else if (k === "z") {
        e.tz = x;
        if (e.fresh !== 1) e.z = x;
      } else if (
        e === P &&
        (((k === "yaw" || k === "pitch") && !P.insane) ||
          k === "combo" ||
          (k === "dance" && P.dlk > 0))
      )
        return;
      else e[k] = x;
    });
    e.fresh = 1;
    if (e !== P && m.ts != null) {
      const bb = (e.buf = e.buf || []),
        lt = bb.length ? bb[bb.length - 1].t + 1 : 0;
      bb.push({ t: Math.max(m.ts + net.off, lt), x: v[0], z: v[1] });
      if (bb.length > 14) bb.shift();
    }
    if (e === P) {
      const ctl = e.alive && !e.insane && e.stun <= 0 && e.act <= 0;
      if (!ctl || Math.hypot(v[0] - e.x, v[1] - e.z) > 1.5) {
        e.x = v[0];
        e.z = v[1];
      }
      const y = v[SK.indexOf("y")];
      if (!ctl || Math.abs(y - e.y) > 1.35) {
        e.y = y;
        e.vy = v[SK.indexOf("vy")];
        e.grounded = v[SK.indexOf("grounded")];
      }
      e.tx = e.x;
      e.tz = e.z;
    }
    if (e === P && e.hp < hp0) $("hit").style.opacity = 1;
  });
  while (bullets.length < m.b.length) {
    const mm = new THREE.Mesh(bGeo, bMat);
    scene.add(mm);
    bullets.push({ mesh: mm });
  }
  while (bullets.length > m.b.length) scene.remove(bullets.pop().mesh);
  const my = ents.indexOf(P);
  m.b.forEach((q, i) => {
    bullets[i].mesh.position.set(q[0], q[1], q[2]);
    bullets[i].mesh.visible = q[3] !== my;
  });
  m.i.forEach((o, i) => {
    if (items[i]) {
      items[i].on = !!o;
      items[i].m.visible = !!o;
    }
  });
}
let lb = [];
function cliFire() {
  const e = P;
  if (
    e.team !== "K" ||
    !e.alive ||
    e.insane ||
    e.stun > 0 ||
    e.act > 0 ||
    e.cd > 0 ||
    e.rel > 0 ||
    e.ammo <= 0
  )
    return;
  const [ux, uy, uz] = killerShot(e);
  e.ammo--;
  e.cd = CFG.fireCD * (e.kit?.gear === 4 ? 0.74 : 1);
  if (e.ammo <= 0) e.rel = reloadTime(e);
  const m = new THREE.Mesh(bGeo, bMat);
  scene.add(m);
  lb.push({
    x: e.x + ux * 0.1,
    y: e.y + 1.6 + uy * 0.1,
    z: e.z + uz * 0.1,
    vx: ux * CFG.bSpeed,
    vy: uy * CFG.bSpeed,
    vz: uz * CFG.bSpeed,
    life: 2,
    mesh: m,
  });
  puff(e.x + ux * 0.9, e.y + 1.6, e.z + uz * 0.9, 0xffcc55, 2);
  snd(180, 0.12, "sawtooth", 0.12 * vol(e.x, e.z) * 2, -120);
  noise(0.08, 0.15 * vol(e.x, e.z));
  net.conn.send({ t: "fire", dx: ux, dy: uy, dz: uz });
}
function updLB(dt) {
  for (let i = lb.length - 1; i >= 0; i--) {
    const b = lb[i];
    b.life -= dt;
    let dead = b.life <= 0;
    const n = Math.max(1, Math.ceil((CFG.bSpeed * dt) / 0.16));
    for (let q = 0; q < n && !dead; q++) {
      b.x += (b.vx * dt) / n;
      b.y += (b.vy * dt) / n;
      b.z += (b.vz * dt) / n;
      if (b.y < 0 || b.y > hallCeiling) {
        dead = true;
        break;
      }
      for (const bx of boxes)
        if (
          b.y < bx.h &&
          Math.abs(b.x - bx.x) < bx.w / 2 &&
          Math.abs(b.z - bx.z) < bx.d / 2
        ) {
          dead = true;
          puff(b.x, b.y, b.z, 0x999999, 3);
          break;
        }
      if (dead) break;
      for (const d of ents)
        if (d.team === "D" && d.alive && !(d.inv > 0) && danceHit(b, d)) {
          dead = true;
          puff(b.x, b.y, b.z, 0xffd68e, 6);
          break;
        }
    }
    if (dead) {
      scene.remove(b.mesh);
      lb.splice(i, 1);
    } else b.mesh.position.set(b.x, b.y, b.z);
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.life -= dt;
    p.m.position.x += p.vx * dt;
    p.m.position.y += p.vy * dt;
    p.m.position.z += p.vz * dt;
    p.vy -= 9 * dt;
    p.m.material.opacity = Math.max(0, p.life * 2.5);
    if (p.life <= 0) {
      scene.remove(p.m);
      p.m.material.dispose();
      puffs.splice(i, 1);
    }
  }
}
const shotStart = new THREE.Vector3();
const shotEnd = new THREE.Vector3();
const hitPoint = new THREE.Vector3();
const shotRay = new THREE.Raycaster();
function danceHit(b, d, from) {
  if (Math.hypot(b.x - d.sx, b.z - d.sz) > 1.45 ||
      b.y < d.y - .1 || b.y > d.y + 2.65) return null;
  const {mesh} = d;
  const u = mesh.userData;
  const guest = u.guest?.root.visible ? u.guest : null;
  const key = guest ? "guestHitMeshes" : "mascotHitMeshes";
  if (!u[key]) {
    const parts = u[key] = [];
    const addMesh = part => { if (part.isMesh) parts.push(part); };
    if (guest) guest.root.traverse(addMesh);
    else u.mascot.forEach(part => part.traverse(addMesh));
  }
  const parts = u[key];
  const head = guest ? guest.head : u.head;
  // Use the pose last drawn, translated to the current simulation position.
  const dx = mesh.position.x - d.sx, dy = mesh.position.y - d.y, dz = mesh.position.z - d.sz;
  shotEnd.set(b.x + dx, b.y + dy, b.z + dz);
  let struck;
  if (from) {
    const direction = shotRay.ray.direction.set(b.x - from.x, b.y - from.y, b.z - from.z);
    shotRay.far = direction.length();
    if (!shotRay.far) return null;
    direction.normalize();
    shotRay.ray.origin.set(from.x + dx, from.y + dy, from.z + dz);
    struck = shotRay.intersectObjects(parts, false)[0]?.object;
  } else {
    struck = parts.find(part => {
      if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
      return part.geometry.boundingBox.containsPoint(part.worldToLocal(hitPoint.copy(shotEnd)));
    });
  }
  if (!struck) return null;
  for (let part = struck; part !== mesh; part = part.parent)
    if (part === head) return "head";
  return "body";
}
function glideStep(e, dt) {
  if (e.team === "D" && e.dance === 5 && e.stam > 0) {
    const distance = (e.superT > 0 ? 8.1 : 4.9) * dt;
    moveE(e, Math.sin(e.yaw) * distance, Math.cos(e.yaw) * distance);
  }
}
function movePlayer(e, f, s, dt) {
  if (e.dance) {
    glideStep(e, dt);
    return;
  }
  if (!f && !s) return;
  const speed = (e.team === "D" ? CFG.dSpeed : killerSpeed(e)) *
    (e.slow > 0 ? CFG.slowMul : 1);
  const step = speed * dt / Math.hypot(f, s);
  const sn = Math.sin(e.yaw), cs = Math.cos(e.yaw);
  moveE(e, (-sn * f + cs * s) * step, (-cs * f - sn * s) * step);
}
function clientTick(dt) {
  if (intro > 0) intro -= dt;
  if (state === "ending") {
    endT -= dt;
    if (endT <= 0) showEnd();
  }
  const ctl = P.alive && !P.insane && P.stun <= 0 && P.act <= 0;
  if (ctl && !paused && state === "play" && intro <= 0) {
    verticalStep(P, dt);
    movePlayer(P, (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0),
      (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), dt);
  }
  P.cd -= dt;
  if (P.rel > 0) {
    P.rel -= dt;
    if (P.rel <= 0) P.ammo = CFG.mag;
  }
  if (state === "play" && intro <= 0 && mouseDown) cliFire();
  updLB(dt);
  for (const e of ents) {
    const k = Math.min(1, dt * 14);
    if (e.fresh && !(e === P && ctl)) {
      const b = e.buf;
      if (e !== P && b && b.length > 1 && net.off != null) {
        const rt = performance.now() - 130;
        let j = b.length - 1;
        while (j > 0 && b[j].t > rt) j--;
        const a = b[j],
          c = b[j + 1];
        let tx, tz;
        if (c && rt > a.t) {
          const u = Math.min(1, (rt - a.t) / (c.t - a.t || 1));
          tx = a.x + (c.x - a.x) * u;
          tz = a.z + (c.z - a.z) * u;
        } else if (!c && j > 0) {
          const p = b[j - 1],
            f = Math.min(rt - a.t, 150) / (a.t - p.t || 1);
          tx = a.x + (a.x - p.x) * f;
          tz = a.z + (a.z - p.z) * f;
        } else {
          tx = a.x;
          tz = a.z;
        }
        const ks = Math.min(1, dt * 30);
        e.x += (tx - e.x) * ks;
        e.z += (tz - e.z) * ks;
      } else {
        e.x += (e.tx - e.x) * k;
        e.z += (e.tz - e.z) * k;
      }
    }
    e.t += dt;
    e.flash -= dt;
    advanceDanceTime(e, dt);
    let s = 0;
    const D = CFG.dances[e.dance];
    if (e.alive && e.team === "D" && D) {
      e.curA +=
        (D.A * (e.superT > 0 && e.dance === 1 ? 3 : 1) + Math.min(e.combo, CFG.comboMax) * CFG.comboSway - e.curA) *
        Math.min(1, dt * 6);
      s = e.curA * danceOffset(e) * Math.min(1, e.danceT / 0.3);
    }
    sway(e, s);
  }
  if (P.dlk > 0) P.dlk = Math.max(0, (P.danceLockUntil - performance.now()) / 1000);
  if (!P.dance || P.heal) {
    P.combo = 0;
    P.rh = null;
  } else if (P.team === "D" && (P.rh?.dance !== P.dance || P.rh.serial !== P.danceSerial))
    P.rh = makeRhythm(P);
  if (P.team === "D" && P.dance && P.rh) rhythmUpdate(P, dt);
  for (const it of items) {
    it.m.rotation.y += dt * 2;
    it.m.position.y = 0.8 + Math.sin(tm * 3) * 0.15;
  }
  inT -= dt;
  if (inT <= 0) {
    inT = 0.066;
    net.g &&
      net.g.presence({
        sq: ++net.sq,
        i: {
          t: "i",
          x: +P.x.toFixed(2),
          z: +P.z.toFixed(2),
          f: (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0),
          s: (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0),
          yaw: P.yaw,
          pitch: P.pitch,
          md: 0,
        },
      });
  }
}
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (state === "play" && !document.hidden && !paused) {
    renderWindow += Math.min(1000, now - last);
    renderFrames++;
    if (renderWindow >= 1400) {
      const frameMs = renderWindow / renderFrames;
      const factor = frameMs > 38 ? 0.78 : frameMs < 17 ? 1.06 : 1;
      const scale = Math.max(
        0.6,
        Math.min(devicePixelRatio, 1.5, renderScale * factor),
      );
      if (Math.abs(scale - renderScale) > 0.02) {
        renderScale = scale;
        resize();
      }
      renderFrames = 0;
      renderWindow = 0;
    }
  }
  if (state === "end") syncGameplay(false);
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  tm += dt;
  if (stageBannerUntil && now >= stageBannerUntil) clearStageBanner();
  if (danceCalloutUntil && now >= danceCalloutUntil) clearDanceCallout();
  roomTone(state === "play" && !paused);
  if (state !== "play") updateDanceAudio(false);
  if (state === "end" && P.win === "D") {
    encore();
    return;
  }
  syncGameplay(
    state === "play" && !paused && intro <= 0 && P?.alive && !P?.insane,
  );
  if (!P || state === "end") return;
  if (state === "menu" || state === "lobby") {
    cam.position.set(Math.cos(tm * 0.12) * 46, 24, Math.sin(tm * 0.12) * 46);
    cam.lookAt(0, 0, 0);
  } else {
    if ((state === "play" || state === "ending") && (!paused || net.on)) {
      if (state === "play" && !paused) pullKillerLook(dt, now);
      if (net.client) clientTick(dt);
      else if (intro > 0) {
        intro -= dt;

        if (intro <= 0)
          say(
            practice
              ? "白枠で左右クリック"
              : role === "K"
                ? "ダンサーを撃て!"
                : "キラーの視界で踊れ!",
            2,
          );
      } else update(dt);
    }
    updateDanceAudio(state === "play" && intro <= 0 && (!paused || net.on) && !document.hidden);
    animate(dt);
    updCam(dt);
    updateOverheadBars();
    if (P) hud(paused && !net.on ? 0 : dt);
    drawRhythm();
    drawMini();
    if (net.host && P && (state === "play" || state === "ending")) {
      snT -= dt;
      if (snT <= 0) {
        snT = 0.066;
        sendSnap();
      }
    }
  }
  if (P && state !== "end") renderHall(now);
}
requestAnimationFrame(loop);
