// ===== バランス調整用パラメータ =====
const CFG = {
  lockEdge: 0.7,
  danceMove: 0.6,
  kSpeed: 5.2,
  dSpeed: 5.8,
  kHP: 100,
  dmg: 20,
  shots: 5,
  bSpeed: 58,
  fireCD: 0.45,
  mag: 8,
  reload: 1.7,
  fovCos: 0.64,
  viewDist: 40,
  round: 150,
  recover: 2,
  aimBase: 0.03,
  aiAcc: 0.85,
  armorFrac: 0.2,
  healHP: 8,
  healSan: 8,
  stamMax: 100,
  stamDrain: 12,
  stamRegen: 18,
  minStart: 15,
  slowT: 4,
  slowMul: 0.4,
  comboMax: 20,
  comboSway: 0.025,
  stunT: 1.2,
  glassesT: 6,
  itemRespawn: 20,
  healRespawn: 15,
  boxPairs: 20,
  mirrorPairs: 2,
  mirrorMul: 0.8,
  failMul: 0.04,
  hitGrace: 2.5,
  wakameT: 15,
  healPairs: 3,
  blindPairs: 3,
  abilCD: 60,
  abilT: 3,
  abilRange: 2.6,
  reviveSan: 50,
  reviveHP: 0.5,
  healRegen: 12,
  radarT: 10,
  itemW: { radar: 1, stun: 1, wakame: 1, armor: 1, glasses: 1.5 },
  dances: [
    null,
    { A: 2.2, w: 4.2, drain: 7, cost: 8, move: 0.85, beat: 0.8, n: "横揺れ" },
    { A: 0.9, w: 5, drain: 9, cost: 12, move: 0.58, beat: 0.6, n: "POP" },
    { A: 0.55, w: 6, drain: 10, cost: 18, move: 0.35, beat: 0.45, n: "RUSH" },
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
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x161720);
scene.fog = new THREE.Fog(0x161720, 14, 75);
const cam = new THREE.PerspectiveCamera(75, 1, 0.1, 150);
cam.rotation.order = "YXZ";
scene.add(cam);
function resize() {
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();
scene.add(new THREE.AmbientLight(0x9399ad, 0.63));
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(20, 40, 10);
scene.add(sun);
[
  [0xf09664, -20, 0],
  [0x95c8ef, 20, 0],
  [0xffd24a, 0, 0],
].forEach(([c, x, z]) => {
  const l = new THREE.PointLight(c, 1.1, 45);
  l.position.set(x, 6, z);
  scene.add(l);
});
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
const floorTexture = concrete.clone();
floorTexture.repeat.set(18, 18);
floorTexture.needsUpdate = true;
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(72, 72),
  new THREE.MeshStandardMaterial({
    color: 0x77717b,
    map: floorTexture,
    roughness: 0.85,
  }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// ===== フィールド =====
const statG = new THREE.Group(),
  rndG = new THREE.Group();
scene.add(statG, rndG);
const boxes = [];
function addBox(x, z, w, d, h, wall, col) {
  boxes.push({ x, z, w, d, h, wall, m: col === 0x9fefff });
  const G = wall ? statG : rndG,
    m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({
        color: col || (wall ? 0x666571 : 0x777780),
        map: col ? null : concrete,
        roughness: col ? 0.25 : 0.82,
        metalness: col ? 0.45 : 0.12,
        emissive: col === 0x9fefff ? 0x183e47 : 0,
      }),
    );
  m.position.set(x, h / 2, z);
  G.add(m);
  if (!wall) {
    const neon = col
      ? 0x59f6da
      : [0xff496c, 0xffd537, 0xa08aff][Math.abs(Math.floor(x + z)) % 3];
    block(m, neon, 0, h / 2 - 0.16, 0, w + 0.035, 0.065, d + 0.035);
    block(m, 0x171521, 0, 0.14 - h / 2, 0, w + 0.04, 0.28, d + 0.04);
    for (const s of [-1, 1]) {
      block(m, neon, s * (w / 2 - 0.14), 0.05, 0, 0.11, h - 0.65, 0.085);
      block(m, neon, 0, 0.05, s * (d / 2 - 0.14), 0.085, h - 0.65, 0.11);
    }
    if (!col)
      for (const side of [-1, 1]) {
        const horizontal = w > d;
        const speaker = new THREE.Mesh(
          new THREE.CircleGeometry(Math.min(1, Math.max(w, d) * 0.36), 24),
          new THREE.MeshBasicMaterial({
            color: 0x181622,
            side: THREE.DoubleSide,
          }),
        );
        speaker.rotation.y = horizontal ? 0 : Math.PI / 2;
        speaker.position.set(
          horizontal ? 0 : side * (w / 2 + 0.02),
          0,
          horizontal ? side * (d / 2 + 0.02) : 0,
        );
        m.add(speaker);
        block(speaker, neon, 0, 0, 0.03 * side, 0.38, 0.38, 0.06).rotation.z =
          0.78;
      }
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
function genMap() {
  rndG.clear();
  for (let i = boxes.length - 1; i >= 0; i--)
    if (!boxes[i].wall) boxes.splice(i, 1);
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
  genCover();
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
    best = Math.max(best, CFG.mirrorMul * (1.2 - (0.6 * path) / CFG.viewDist));
  }
  return best;
}
// ===== アイテム =====
const itemG = new THREE.Group();
scene.add(itemG);
let items = [];
const BLIND = {
  C: [
    {
      id: "stun",
      n: "スタン・トラップ!",
      f: (e) => {
        e.stun = CFG.stunT;
      },
    },
    {
      id: "radar",
      n: "レーダー（敵の位置を" + CFG.radarT + "秒表示）",
      f: (e) => {
        e.radar = CFG.radarT;
      },
    },
  ],
  D: [
    {
      id: "wakame",
      n: "ワ◯メくんエキス",
      f: (e) => {
        e.stamFree = CFG.wakameT;
      },
    },
    {
      id: "armor",
      n: "アーマー",
      f: (e) => {
        e.armor = CFG.dHP * CFG.armorFrac;
      },
    },
  ],
  K: [
    {
      id: "glasses",
      n: "ラブリーアイ",
      f: (e) => {
        e.glasses = CFG.glassesT;
      },
    },
  ],
};
function addItem(px, pz, kind) {
  const hl = kind === "heal",
    m = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.8, 0.8),
      new THREE.MeshLambertMaterial({
        color: hl ? 0x33ff88 : 0xffd24a,
        emissive: hl ? 0x118844 : 0x886600,
      }),
    );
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
      if (!free(x, z, 1.8)) continue;
      i++;
      [
        [x, z],
        [-x, -z],
      ].forEach(([px, pz]) => addItem(px, pz, kind));
    }
  };
  pair("heal", CFG.healPairs);
  pair("blind", CFG.blindPairs);
}
function pick(e, it) {
  let n;
  if (it.kind === "heal") {
    if (e.team === "D") e.hp = Math.min(CFG.dHP, e.hp + CFG.healHP);
    else e.san = Math.min(100, e.san + CFG.healSan);
    n = e.team === "D" ? "HP回復" : "正気度回復";
  } else {
    const pl = [...BLIND.C, ...BLIND[e.team]].filter(
        (item) => item.id !== "radar" || e.team === "K",
      ),
      tot = pl.reduce((s, x) => s + CFG.itemW[x.id], 0);
    let r = Math.random() * tot,
      c = pl[0];
    for (const x of pl) {
      r -= CFG.itemW[x.id];
      if (r <= 0) {
        c = x;
        break;
      }
    }
    c.f(e);
    n = c.n;
  }
  it.on = false;
  it.m.visible = false;
  it.t = it.kind === "heal" ? CFG.healRespawn : CFG.itemRespawn;
  sayTo(e, n + " を入手!", 2);
  snd(660, 0.15, "triangle", 0.15, 300);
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
      if (e.alive && !e.insane && Math.hypot(e.x - it.x, e.z - it.z) < 1.1) {
        pick(e, it);
        break;
      }
  }
}
function segBox(ax, az, bx, bz, b) {
  let t0 = 0,
    t1 = 1;
  const o = [ax, az],
    d = [bx - ax, bz - az],
    mn = [b.x - b.w / 2, b.z - b.d / 2],
    mx = [b.x + b.w / 2, b.z + b.d / 2];
  for (let i = 0; i < 2; i++) {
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
const los = (ax, az, bx, bz) => {
  for (const b of boxes)
    if (b.h >= 1.8 && segBox(ax, az, bx, bz, b)) return false;
  return true;
};
const RAD = 0.5;
function moveE(e, dx, dz) {
  e.x += dx;
  e.z += dz;
  for (const b of boxes) {
    const cx = clamp(e.x, b.x - b.w / 2, b.x + b.w / 2),
      cz = clamp(e.z, b.z - b.d / 2, b.z + b.d / 2),
      ox = e.x - cx,
      oz = e.z - cz,
      dd = Math.hypot(ox, oz);
    if (dd < RAD) {
      if (dd > 1e-6) {
        e.x += (ox / dd) * (RAD - dd);
        e.z += (oz / dd) * (RAD - dd);
      } else e.z += b.d / 2 + RAD;
    }
  }
  e.x = clamp(e.x, -34, 34);
  e.z = clamp(e.z, -34, 34);
}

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
    accent = killer ? 0x59f6da : 0xff496c,
    white = 0xfff4dc;
  const m = new THREE.MeshLambertMaterial({ color: accent, emissive: 0 });
  block(g, m, 0, 1, 0, 0.73, 0.72, 0.46);
  block(g, ink, 0, 0.69, 0, 0.66, 0.21, 0.49);
  block(g, white, 0, 1, -0.24, 0.27, 0.48, 0.03);
  block(g, killer ? ink : white, 0, 1.69, 0, 0.94, 0.69, 0.71);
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
    knees,
    shoes,
    elbows,
  };
  return g;
}
function stage() {
  const stars = [];
  for (let i = 0; i < 680; i++) {
    const theta = i * 2.39996,
      r = 51 + 8 * Math.cos(i);
    stars.push(
      r * Math.cos(theta),
      6 + ((i * 73) % 342) / 10,
      r * Math.sin(theta),
    );
  }
  const sky = new THREE.BufferGeometry();
  sky.setAttribute("position", new THREE.Float32BufferAttribute(stars, 3));
  scene.add(
    new THREE.Points(
      sky,
      new THREE.PointsMaterial({ color: 0xffecb1, size: 0.17, fog: false }),
    ),
  );
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(5, 32, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd537, fog: false }),
  );
  orb.position.set(-22, 16, 53);
  scene.add(orb);
  const cream = 0xfff4dc;
  for (let j = 0; j < 4; j++) {
    const side = new THREE.Group();
    side.rotation.y = (j * Math.PI) / 2;
    statG.add(side);
    const color = [0xff496c, 0x59f6da, 0xffd537, 0x9884ff][j];
    for (let i = -5; i <= 5; i++) {
      const h = 6 + Math.sin(i * 423 + j) * 3;
      block(side, 0x322842, i * 7, h / 2, -39, 6.8, h, 4);
      block(side, color, i * 7, h, -37, 6.5, 0.12, 0.1);
      block(side, color, i * 7, 4, -35, 6.6, 0.18, 0.14);
    }
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 160;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#171521";
    ctx.fillRect(0, 0, 1024, 160);
    ctx.fillStyle = "#" + color.toString(16);
    ctx.font = "900 122px Arial";
    ctx.textAlign = "center";
    ctx.fillText(
      ["01 / DISCO", "02 / ECHO", "03 / RADIO", "04 / VINYL"][j],
      512,
      126,
    );
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 3.44),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) }),
    );
    sign.position.set(0, 6, -35);
    side.add(sign);
  }
}
stage();
// 拍の頭で左右に乗り切る。腰→胸→頭の順に重心を移す。
function phase(e) {
  return (Math.PI * (e.danceT - 0.45)) / CFG.dances[e.dance].beat;
}
// Q は1ノーツにつき左右2歩。着地で膝を縮め、逆脚を横に放り出す。
function sidePose(e, u, g) {
  const p = phase(e) * 2,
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
    u.mascot.forEach((part) => (part.visible = !active));
    if (e === P && state === "play") {
      snd(active ? 92 : 330, 0.13, "triangle", 0.2, active ? 420 : -220);
    }
  }
  if (active) {
    g.rotation.set(0, e.yaw, 0);
    u.guest.dance(2 * phase(e));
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
    drop = active ? 0.055 + 0.12 * low : 0;
  const style = e.dance;
  g.rotation.set(0, e.yaw + (active ? 0.21 * Math.sin(p) : 0), 0);
  u.body.position.set(shift, 0.67 - drop, 0);
  u.body.rotation.set(
    active ? -0.09 - 0.11 * low : 0,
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
    const foot = active ? s * 0.35 : s * 0.19;
    const ankle = active ? 0.115 + 0.1 * Math.max(0, -s * side) : 0.115;
    const dx = foot - (s * 0.18 + shift),
      dy = 0.67 - drop - ankle;
    const bend = Math.acos(clamp(Math.hypot(dx, dy) / 0.59, 0, 1));
    l.position.set(s * 0.18 + shift, 0.67 - drop, 0);
    l.rotation.set(
      active ? bend : walk ? s * Math.sin(p) * 0.55 : 0,
      0,
      Math.atan2(dx, dy),
      "ZXY",
    );
    u.knees[i].rotation.x = active ? -2 * bend : 0;
    u.shoes[i].position.set(
      foot,
      ankle,
      active ? -0.04 : walk ? -s * Math.sin(p) * 0.29 : 0,
    );
    u.shoes[i].rotation.y = -s * 0.16;
    const arm = u.arms[i],
      elbow = u.elbows[i];
    if (active) {
      // 横揺れは両肘を張り、胸の前で拳を返す。高速では交互に突き上げる。
      arm.rotation.set(
        0.48 + 0.32 * s * side,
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
function club(e) {
  if (!e.dance || !e.alive || muted) return;
  const div = e.dance === 1 ? 4 : 2,
    step = Math.floor((phase(e) / Math.PI) * div + 0.005);
  if (e.musicStep === step) return;
  e.musicStep = step;
  const i = (step + 160) % 16;
  if (i % 2 === 0) {
    snd(168, 0.19, "sine", 0.26, -122);
    if (i % 4 === 2) noise(0.08, 0.058);
  } else {
    noise(0.045, 0.026);
    snd([110, 110, 130.81, 98][i >> 2], 0.16, "triangle", 0.17);
  }
  if ([0, 3, 6, 9, 11, 14].includes(i))
    snd([440, 523, 659, 392][i >> 2], 0.14, "triangle", 0.09, -4);
}
let practice = false;
function tryDance() {
  audio();
  clearAll();
  practice = true;
  rndG.clear();
  boxes.splice(4);
  itemG.clear();
  items = [];
  const k = mk("K", 0, 0, -4, Math.PI);
  P = mk("D", 0, 0, 2, 0);
  ents = [k, P];
  ents.forEach((e) => scene.add(e.mesh));
  k.name = "練習相手";
  k.san = 64;
  begin();
  roundT = 60;

  cv.requestPointerLock();
}
$("practice").onclick = tryDance;
// フィニッシュ専用カメラ。両者を正面から映し、同じ振りで踊らせる。
const finale = new THREE.Scene(),
  lens = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
finale.background = new THREE.Color(0xffd537);
finale.add(new THREE.AmbientLight(0xfff5ff, 0.66));
const keyLight = new THREE.DirectionalLight(0xfff6ec, 0.88);
keyLight.position.set(-4, 6, 4);
finale.add(keyLight);
const fillLight = new THREE.HemisphereLight(0xfff6ed, 0xffbcb2, 0.42);
scene.add(fillLight);

const cast = [makeChar(null, false), makeChar(null, true)];
finale.add(...cast);
for (let j = 0; j < 10; j++) {
  const strip = block(
    finale,
    j % 2 ? 0x171521 : 0xff496c,
    0,
    -0.7 + j * 0.19,
    -2,
    30,
    0.1,
    0.1,
  );
  strip.rotation.z = 0.085;
}
function encore(dt) {
  const t = performance.now() / 1000;
  lens.aspect = innerWidth / innerHeight;
  lens.updateProjectionMatrix();
  lens.position.set(
    0.26 * Math.sin(t * 2),
    1.1,
    Math.max(7.6, 9.65 / lens.aspect),
  );
  lens.lookAt(0, 0.37, 0);
  cast.forEach((g, i) => {
    const actor = { dance: 1, danceT: t, yaw: Math.PI, x: 0, z: 0 };
    g.position.set(
      (i ? 1 : -1) * 1.31 + 0.26 * Math.cos(2 * phase(actor)),
      0,
      0,
    );
    pose(actor, g.userData, g);
  });
  R.render(finale, lens);
}

function sway(e, s) {
  let x = e.x + Math.cos(e.yaw) * s,
    z = e.z - Math.sin(e.yaw) * s;
  while (Math.abs(s) > 0.01 && (!free(x, z, 0.46) || !los(e.x, e.z, x, z))) {
    s *= 0.65;
    x = e.x + Math.cos(e.yaw) * s;
    z = e.z - Math.sin(e.yaw) * s;
  }
  e.sx = x;
  e.sz = z;
}

function danceOffset(e) {
  // Travel across the full width on alternating beats, close to the original tempo.
  return Math.cos(phase(e));
}

const gunVM = new THREE.Mesh(
  new THREE.BoxGeometry(0.1, 0.12, 0.6),
  new THREE.MeshLambertMaterial({ color: 0x333333 }),
);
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
    mesh: makeChar(killer ? 0xa01818 : i ? 0xff6adf : 0x35c8ff, killer),
  };
}
function sayTo(e, t, s = 2.2) {
  if (e === P) say(t, s, true);
  else if (e.conn && e.conn.open) e.conn.send({ t: "say", s: t, d: s });
}
function say(t, s = 2.2, loc) {
  $("msg").textContent = t;
  msgT = s;
  if (net.host && !loc) bcast({ t: "say", s: t, d: s });
}
// ===== サウンド =====
let AC, nb;
function audio() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    nb = AC.createBuffer(1, AC.sampleRate * 0.3, AC.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (AC.state === "suspended") AC.resume();
}
function snd(f, d, type = "square", v = 0.1, sl = 0) {
  if (muted || !AC) return;
  const o = AC.createOscillator(),
    g = AC.createGain(),
    t = AC.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (sl) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + sl), t + d);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g);
  g.connect(AC.destination);
  o.start();
  o.stop(t + d);
}
function noise(d, v) {
  if (muted || !AC) return;
  const s = AC.createBufferSource(),
    g = AC.createGain(),
    t = AC.currentTime;
  s.buffer = nb;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(g);
  g.connect(AC.destination);
  s.start();
  s.buffer && s.stop(t + d);
}
const viewE = () =>
  P.alive || P.insane ? P : ents.find((e) => e.team === P.team && e.alive) || P;
const vol = (x, z) => {
  const v = viewE();
  return 1 / (1 + Math.hypot(x - v.x, z - v.z) / 12);
};
setInterval(() => {
  if (P?.dance || ents.some((e) => e.dance && P && vol(e.x, e.z) > 0.48))
    return;
  if (!AC || !P || state === "menu" || state === "end" || paused) return;
  let nd = 1e9;
  const v = viewE();
  for (const d of ents)
    if (d.alive && d.dance) nd = Math.min(nd, Math.hypot(d.x - v.x, d.z - v.z));
  if (nd > 60) return;
  beat++;
  const q = 0.12 / (1 + nd / 12);
  if (beat % 2 === 0) snd(140, 0.18, "sine", q * 1.6, -100);
  if (beat % 4 === 2) noise(0.05, q * 0.5);
  snd(
    [220, 277, 330, 392][beat % 4] * (beat % 8 < 4 ? 1 : 1.5),
    0.12,
    "square",
    q * 0.4,
  );
}, 240);
// ===== 弾・エフェクト =====
function puff(x, y, z, col, n = 4) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      bGeo,
      new THREE.MeshBasicMaterial({ color: col, transparent: true }),
    );
    m.position.set(x, y, z);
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
  e.cd = CFG.fireCD;
  const l = Math.hypot(dx, dy, dz);
  dx /= l;
  dy /= l;
  dz /= l;
  const m = new THREE.Mesh(bGeo, bMat);
  scene.add(m);
  bullets.push({
    o: ents.indexOf(e),
    x: e.x + dx * 0.8,
    y: 1.5 + dy * 0.8,
    z: e.z + dz * 0.8,
    vx: dx * CFG.bSpeed,
    vy: dy * CFG.bSpeed,
    vz: dz * CFG.bSpeed,
    life: 2,
    mesh: m,
  });
  puff(e.x + dx * 0.9, 1.5, e.z + dz * 0.9, 0xffcc55, 2);
  snd(180, 0.12, "sawtooth", 0.12 * vol(e.x, e.z) * 2, -120);
  noise(0.08, 0.15 * vol(e.x, e.z));
  if (e.ammo <= 0) e.rel = CFG.reload;
  return true;
}
function updBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.life -= dt;
    let dead = b.life <= 0;
    const n = Math.ceil((CFG.bSpeed * dt) / 0.4);
    for (let s = 0; s < n && !dead; s++) {
      b.x += (b.vx * dt) / n;
      b.y += (b.vy * dt) / n;
      b.z += (b.vz * dt) / n;
      if (b.y < 0 || b.y > 8) {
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
        if (b.y < 2.1 && Math.hypot(b.x - d.sx, b.z - d.sz) < 0.55) {
          let dm = CFG.dmg;
          if (d.armor > 0) {
            const a = Math.min(d.armor, dm);
            d.armor -= a;
            dm -= a;
            puff(b.x, b.y, b.z, 0x66aaff, 4);
          }
          const attacker = ents[b.o];
          if (attacker) {
            attacker.hits++;
            feedback(attacker, dm ? "HIT  −" + dm : "GUARD");
          }
          d.hp -= dm;
          d.flash = 0.15;
          dead = true;
          puff(b.x, b.y, b.z, 0xff3355, 6);
          snd(90, 0.15, "sine", 0.25 * vol(d.x, d.z) * 2, -40);
          if (d === viewE() || d === P) $("hit").style.opacity = 1;
          if (d.hp <= 0) {
            d.alive = false;
            d.dance = 0;
            say(d === P ? "ダウン…" : d.name + "を撃破!");
          }
          break;
        }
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
function startDance(e, n) {
  if (e.stun > 0) return;
  if (e.dance !== n) {
    e.dance = n;
    e.danceT = 0;
    e.musicStep = null;
    e.combo = 0;
    e.curA = 0;
    e.okT = 99;
    e.pc = 0;
    if (e === P)
      e.rh = { t: 0, notes: [], last: 0.45, j: "", jt: 0, jc: "#fff" };
  }
}
let muted = false,
  feedbackT = 0;
$("sound").onclick = () => {
  muted = !muted;
  $("sound").textContent = muted ? "♪ SOUND OFF" : "♪ SOUND ON";
};
function feedback(e, text) {
  if (e === P) {
    $("feedback").textContent = text;
    feedbackT = 0.64;
    snd(670, 0.09, "sine", 0.09, 230);
  } else if (e.conn?.open) e.conn.send({ t: "impact", text });
}
function reach(k, d) {
  if (k.insane || k.inv > 0 || k.glasses > 0) return 0;
  const dx = d.sx - k.x,
    dz = d.sz - k.z,
    dist = Math.hypot(dx, dz) || 0.01;
  const direct =
    dist <= CFG.viewDist &&
    (-dx * Math.sin(k.yaw) - dz * Math.cos(k.yaw)) / dist >= CFG.fovCos &&
    los(k.x, k.z, d.sx, d.sz);
  return Math.max(
    direct ? 1.2 - (0.6 * dist) / CFG.viewDist : 0,
    mirrorVia(k, { x: d.sx, z: d.sz }),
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
  let total = 0;
  for (const k of ents) {
    if (k.team !== "K") continue;
    const factor = reach(k, d);
    if (!factor) continue;
    const amount = Math.min(
      k.san,
      quality *
        Math.round(
          CFG.dances[d.dance].drain *
            factor *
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
    }
    k.dr = 30;
    feedback(k, "正気度 −" + amount + "　視線を外せ");
  }
  feedback(d, total ? "正気度 −" + total : "届かない　視界・距離・防御を確認");
  d.damage += total;
}
const rc = $("rc"),
  rx = rc.getContext("2d"),
  TY = [
    ["SPACE", "#59f6da"],
    ["左 / J", "#ff7190"],
    ["右 / K", "#ffd537"],
  ];
function rMiss(e) {
  e.combo = 0;
  e.rh.j = "MISS";
  e.rh.jt = 0.45;
  e.rh.jc = "#ff7190";
  snd(120, 0.15, "sawtooth", 0.06);
}
function rhythmInput(type) {
  const e = P,
    r = e.rh;
  if (!r || intro > 0 || e.heal || e.stun > 0) return;
  const b = r.notes.find((n) => !n.done && Math.abs(n.t - r.t) <= 0.16);
  if (!b) return;
  b.done = true;
  if (b.type !== type) {
    rMiss(e);
    return;
  }
  const pf = Math.abs(b.t - r.t) <= 0.065;
  e.combo++;
  e.best = Math.max(e.best, e.combo);
  e[pf ? "perfect" : "good"]++;
  r.j = pf ? "PERFECT" : "GOOD";
  r.jt = 0.4;
  r.jc = pf ? "#ffd537" : "#59f6da";
  snd(pf ? 990 : 660, 0.1, "triangle", 0.13);
  if (net.client) {
    e.quality = pf ? 2 : 1;
    e.seq++;
    inT = 0;
  } else scoreBeat(e, pf ? 2 : 1);
}
function rhythmUpdate(e, dt) {
  const r = e.rh,
    D = CFG.dances[e.dance];
  r.t += dt;
  r.jt -= dt;
  const pattern = [
    null,
    [0, 1, 0, 2],
    [0, 1, 2, 1, 0, 2, 1, 2],
    [1, 2, 0, 1, 0, 2, 2, 0, 1, 2, 1, 0],
  ][e.dance];
  while (r.last < r.t + 1.55) {
    r.last += D.beat;
    r.index = (r.index ?? -1) + 1;
    r.notes.push({ t: r.last, type: pattern[r.index % pattern.length] });
  }
  for (const n of r.notes) {
    if (!n.tk && r.t >= n.t) {
      n.tk = true;
      snd([330, 440, 495][n.type], 0.09, "triangle", 0.09);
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
  c.fillText(CFG.dances[P.dance].n + "　× " + P.combo, 13, 23);
  c.textAlign = "right";
  c.fillStyle = r.jt > 0 ? r.jc : "#fff5df";
  c.fillText(r.jt > 0 ? r.j : "枠の中で入力", 546, 23);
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
  const D = P.team === "D",
    seen = D && ents.some((k) => k.team === "K" && reach(k, P) > 0);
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
              : D
                ? seen
                  ? "視線あり　拍を狙え"
                  : "視線なし"
                : P.lock >= 0
                  ? "危険　踊りが見えている"
                  : "ダンサーを探せ";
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
        Math.ceil(P.stam) +
        (P.slow > 0 ? "　鈍足" : P.stamFree > 0 ? "　消耗なし" : "") +
        bar(P.stam, "#ffd537") +
        ["Q 横揺れ", "E 標準", "Shift 高速"]
          .map((s, i) => (P.dance === i + 1 ? "<strong>" + s + "</strong>" : s))
          .join("　")
      : "正気度 " +
        Math.ceil(P.san) +
        (P.glasses > 0 ? "　防御 " + Math.ceil(P.glasses) + "s" : "") +
        bar(P.san, "#59f6da") +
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
    if (!it.on) continue;
    mc.fillStyle = it.kind === "heal" ? "#33ff88" : "#ffd24a";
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
    los(k.x, k.z, e.x, e.z) &&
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
    if (dist > 50 || !los(e.x, e.z, d.sx, d.sz)) continue;
    const ad = Math.abs(angD(Math.atan2(-dx, -dz), e.yaw));
    if ((ad < 1.0 || (d.dance && dist < 16)) && dist < bd) {
      bd = dist;
      tg = d;
    }
  }
  const ins = 1 - e.san / 100;
  const ally = ents.find((x) => x !== e && x.team === "K" && x.insane);
  if (!tg && ally && e.abilCD <= 0) {
    if (stepTo(e, ally.x, ally.z, CFG.kSpeed, dt, true) < CFG.abilRange - 0.4)
      useAbility(e);
    return;
  }
  if (tg) {
    if (!a.seen) {
      a.seen = true;
      a.react = 0.3 + Math.random() * 0.25;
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
    if (a.react <= 0 && Math.abs(df) < 0.1 + ins * 0.2) {
      const w = want + (Math.random() - 0.5) * (CFG.aimBase + ins * 0.22),
        dd = Math.hypot(dx, dz);
      fire(e, -Math.sin(w), (1.2 - 1.5) / dd, -Math.cos(w));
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
    moveE(e, mx * 2.2 * dt, mz * 2.2 * dt);
  } else if (a.mem > 0) {
    const d = stepTo(e, a.lx, a.lz, 3, dt, true);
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
    stepTo(e, a.wp.x, a.wp.z, 4, dt, false);
    e.yaw += clamp(
      angD(Math.atan2(-dx, -dz) + Math.sin(a.t * 1.3) * 0.8, e.yaw),
      -2.5 * dt,
      2.5 * dt,
    );
  }
  if (e.ammo < CFG.mag && e.rel <= 0 && !tg) {
    e.rel = CFG.reload;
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
    e.dance = 0;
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
    e.dance = 0;
    if (stepTo(e, dn.x, dn.z, CFG.dSpeed, dt, true) < CFG.abilRange - 0.4)
      useAbility(e);
    return;
  }
  if (a.st === "approach") {
    e.dance = 0;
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
    e.dance = 0;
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
    if (a.dd <= 0) {
      a.dd = 2.6 + Math.random() * 1.6;
      let lv = e.hp <= CFG.dmg * 1.5 ? 1 : bd < 13 ? 3 : bd < 22 ? 2 : 1;
      if (lv < 3 && e.hp > CFG.dmg * 1.5 && Math.random() < 0.25) lv++;
      a.lv = lv;
    }
    startDance(e, a.lv);
    a.dd -= dt;
    a.ns = expo ? 0 : a.ns + dt;
    if ((a.bt = (a.bt || 0) - dt) <= 0) {
      a.bt = CFG.dances[a.lv].beat;
      if (e.danceT > 0.3 && Math.random() < CFG.aiAcc) {
        e.combo++;
        scoreBeat(e, Math.random() < 0.36 ? 2 : 1);
      } else e.combo = 0;
    }
    if (bd > 10) stepTo(e, k.x, k.z, 1.3, dt, false);
    if (
      a.dd <= 0.001 ||
      a.ns > 1.2 ||
      (e.hp <= CFG.dmg * 1.5 && a.lv > 1) ||
      e.slow > 0
    ) {
      e.dance = 0;
      a.st = a.ns > 1.2 ? "peek" : "retreat";
      a.timer = 2.5;
      a.cp = pickCover(e, k, bd, true);
      a.dd = 0;
      a.rt = 3;
    }
  } else if (a.st === "retreat") {
    e.dance = 0;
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
    e.heal = true;
    e.dance = 2;
    e.danceT = 0;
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
    if (e.team === "D" && e.dance) {
      e.combo = clamp(I.combo | 0, 0, 999);
      const fresh =
        I.seq != null ? I.seq > (e.lastSeq || 0) : e.combo > (e.oldCombo || 0);
      if (
        fresh &&
        e.combo > 0 &&
        e.danceT > 0.25 &&
        e.t - (e.lastBeat ?? -10) >= CFG.dances[e.dance].beat * 0.65
      ) {
        scoreBeat(e, I.quality === 2 ? 2 : 1);
        e.lastBeat = e.t;
      }
      e.lastSeq = Math.max(e.lastSeq || 0, I.seq || 0);
      e.oldCombo = e.combo;
    }
  } else if (e.team === "D" && e.dance && e.rh) rhythmUpdate(e, dt);
  {
    const f = I.f,
      s = I.s;
    if (e !== P && I.px !== undefined) {
      const ddx = I.px - e.x,
        ddz = I.pz - e.z;
      if (ddx * ddx + ddz * ddz < 64) {
        const kk = Math.min(1, dt * 18);
        e.x += ddx * kk;
        e.z += ddz * kk;
      }
    } else if (f || s) {
      const l = Math.hypot(f, s),
        sp =
          (e.team === "D" ? CFG.dSpeed : CFG.kSpeed) *
          (e.slow > 0 ? CFG.slowMul : 1) *
          (e.team === "D" && e.dance ? CFG.dances[e.dance].move : 1),
        sn = Math.sin(e.yaw),
        cs = Math.cos(e.yaw);
      moveE(
        e,
        ((-sn * f + cs * s) / l) * sp * dt,
        ((-cs * f - sn * s) / l) * sp * dt,
      );
    }
  }
  if (e.team === "K" && I.md) {
    const cp = Math.cos(e.pitch),
      dx = -Math.sin(e.yaw) * cp,
      dy = Math.sin(e.pitch),
      dz = -Math.cos(e.yaw) * cp;
    fire(e, dx, dy, dz);
  }
}
// ===== 更新 =====

function update(dt) {
  if (state === "ending") {
    ents.forEach((e) => {
      if (e.dance) e.danceT += dt;
    });
    endT -= dt;
    if (endT <= 0) showEnd();
    return;
  }
  for (const e of ents) {
    if (e.inv > 0) e.inv -= dt;
    e.t += dt;
    e.cd -= dt;
    e.flash -= dt;
    if (e.rel > 0) {
      e.rel -= dt;
      if (e.rel <= 0) e.ammo = CFG.mag;
    }
    if (e.dance) e.danceT += dt;
    if (e.glasses > 0) e.glasses -= dt;
    if (e.radar > 0) e.radar -= dt;
    if (!e.dance) e.combo = 0;
    if (e.combo > e.pc) e.okT = 0;
    e.pc = e.combo;
    e.okT += dt;
    if (e.team === "D" && e.alive) {
      const sf = e.stamFree > 0;
      if (sf) e.stamFree -= dt;
      if (e.heal) {
      } else if (e.dance) {
        if (!sf && !practice) e.stam -= CFG.dances[e.dance].cost * dt;
        if (e.stam <= 0) {
          e.stam = 0;
          e.dance = 0;
          e.slow = CFG.slowT;
          sayTo(e, "スタミナ切れ!足が重い…", 2.2);
        }
      } else e.stam = Math.min(CFG.stamMax, e.stam + CFG.stamRegen * dt);
      if (e.slow > 0) e.slow -= dt;
    }
    let s = 0;
    if (e.alive && e.team === "D" && e.dance) {
      const D = CFG.dances[e.dance];
      e.curA +=
        (D.A + Math.min(e.combo, CFG.comboMax) * CFG.comboSway - e.curA) *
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
      if (e.team === "D") e.dance = 0;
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
      w = practice ? "K" : "D";
      why = practice ? "時間切れ　もう一度挑戦！" : "時間切れ — ダンサーの勝利";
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
    const q = vol(e.x, e.z) * (e === P ? 0.5 : 1);
    noise(0.05, 0.1 * q);
    snd(e.team === "K" ? 70 : 110, 0.07, "sine", 0.14 * q, -30);
  }
}
function animate(dt) {
  const v = viewE();
  tp = v.team === "D" && v.alive && v.dance > 0;
  if (state === "play" && !paused && intro <= 0) {
    const lead = v.dance
      ? v
      : ents.find((e) => e.dance && vol(e.x, e.z) > 0.48);
    if (lead) club(lead);
  }
  for (const e of ents) {
    stepSnd(e);
    const u = e.mesh.userData,
      g = e.mesh;
    g.visible = e !== v || tp || e.insane;
    g.position.set(e.sx, 0, e.sz);
    u.m.emissive.setHex(
      e.flash > 0
        ? 0xff2222
        : e.inv > 0 && ((tm * 10) | 0) % 2
          ? 0x886600
          : e.dance && e.team === "D"
            ? 0x331040
            : 0,
    );
    if (!e.alive) {
      transformGuest(e, u, g);
      g.rotation.x += (-1.45 - g.rotation.x) * Math.min(1, dt * 8);
      g.position.y = 0.25;
      continue;
    }
    pose(e, u, g);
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
      clamp(e.team === "K" ? e.san / 100 : e.hp / CFG.dHP, 0, 1) * 90,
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

function updCam(dt) {
  let closeDanceCamera = false;
  const v = viewE();
  cam.position.set(v.x + (v.sx - v.x) * 0.28, 1.6, v.z + (v.sz - v.z) * 0.28);
  let roll = 0,
    fov = 75;
  const distorted = v.team === "K" && !reducedMotion.matches;
  const sanityLoss = clamp(1 - v.san / 100, 0, 1);
  if (distorted) {
    roll =
      Math.sin(tm * 2.3) * sanityLoss * 0.14 +
      Math.sin(tm * 13) * 0.0012 * v.dr;
    fov += sanityLoss * 10 * Math.sin(tm * 1.7) + v.dr * 0.15;
  }
  cv.style.filter =
    distorted && (sanityLoss > 0.05 || v.dr > 1)
      ? `blur(${(sanityLoss * 2.4).toFixed(2)}px) hue-rotate(${(Math.sin(tm * 2) * 45 * (sanityLoss + v.dr / 30)).toFixed(0)}deg) saturate(${(1 + sanityLoss * 1.6).toFixed(2)}) brightness(${1 + Math.sin(tm * 12) * Math.min(0.14, sanityLoss * 0.12 + v.dr * 0.004)})`
      : "none";

  if (practice && tp && state === "play") {
    ents[0].mesh.visible = false;
    cam.position.set(0.15, 1.35, 2 - Math.max(3.04, 2.86 / cam.aspect));
    cam.lookAt(0, 1.14, 2);
    gunVM.visible = false;
    $("psy").style.opacity = 0;
    return;
  }
  if (v.insane) {
    const a = v.yaw + Math.PI;
    for (let i = 0; i < 8; i++) {
      const angle = a + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 4,
        x = v.x + Math.sin(angle) * 4,
        z = v.z + Math.cos(angle) * 4;
      if (free(x, z, 0.35) && los(v.x, v.z, x, z)) {
        cam.position.set(x, 1.35, z);
        cam.lookAt(v.x, 1.12, v.z);
        gunVM.visible = false;
        $("psy").style.opacity = 0.22;
        return;
      }
    }
  }
  if (tp) {
    const cp = Math.cos(v.pitch),
      sn = Math.sin(v.yaw),
      cs = Math.cos(v.yaw);
    let D = 0;
    while (
      D < 5 &&
      free(v.sx + sn * cp * (D + 0.2), v.sz + cs * cp * (D + 0.2), 0.28)
    )
      D += 0.2;
    cam.position.set(
      v.sx + sn * cp * D,
      Math.max(0.5, 2.63 - Math.sin(v.pitch) * D) + Math.max(0, 2 - D) * 0.6,
      v.sz + cs * cp * D,
    );
    closeDanceCamera = D < 2;
    if (closeDanceCamera) cam.lookAt(v.sx - sn * 1.4, 1.25, v.sz - cs * 1.4);
  }
  if (!closeDanceCamera) cam.rotation.set(v.pitch, v.yaw, roll);
  if (Math.abs(cam.fov - fov) > 0.05) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
  gunVM.visible = v.team === "K" && !v.insane && !tp;
  gunVM.position.z = -0.6 + (v.cd > 0 ? (0.1 * v.cd) / CFG.fireCD : 0);
  $("psy").style.opacity =
    v.team === "K" ? (v.insane ? 0.55 : clamp(v.dr / 35, 0, 0.5)) : 0;
  const h = $("hit");
  h.style.opacity = Math.max(0, h.style.opacity - dt * 2.5);
}
let hudT = 0;
const chip = (e) => {
  const k = e.team === "K",
    pct = k ? e.san : (e.hp / CFG.dHP) * 100,
    col = k ? "#59f6da" : "#ff4a6a";
  return `<div class="chip">${esc(e === P ? "YOU" : e.name) + " " + Math.max(0, Math.ceil(pct))}${!e.alive ? " ☠" : ""}${e.insane ? " 🌀" : ""}${e.dance && !e.insane ? " ♪" : ""}${e.inv > 0 ? " ✨" : ""}<i><b style="width:${clamp(pct, 0, 100)}%;background:${col}"></b></i></div>`;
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
  statusUI(0.1);
}

// ===== フロー =====
function show(id) {
  ["s-mode", "s-role", "s-pause", "s-end", "s-net", "s-lobby"].forEach((s) =>
    $(s).classList.toggle("hide", s !== id),
  );
  $("hud").classList.toggle("hide", id !== null && id !== "s-pause");
}
function disposeTree(g) {
  g.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
}
function clearAll() {
  release();
  ents.forEach((e) => {
    e.mesh.userData.overhead?.texture.dispose();
    disposeTree(e.mesh);
  });
  disposeTree(itemG);
  disposeTree(rndG);
  lb.forEach((b) => scene.remove(b.mesh));
  lb = [];
  ents.forEach((e) => scene.remove(e.mesh));
  bullets.forEach((b) => scene.remove(b.mesh));
  puffs.forEach((p) => scene.remove(p.m));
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
  $("hud").classList.toggle("training", practice);
  roundT = (net.host && lob.time) || CFG.round;
  release();
  tp = false;
  intro = 2;
  $("msg").textContent = $("feedback").textContent = "";
  $("tip").textContent =
    (net.on ? "オンライン対戦は進行中　" : "") +
    (P.team === "D"
      ? "Q / E / Shift で踊る　Space / J / K で拍を刻む"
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
  hs = hs || [{ team: r }];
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
  begin();
  if (net.host && net.g) net.g.presence({ lb: null });
  if (net.host)
    hs.forEach(
      (h) =>
        h.conn &&
        h.conn.send({
          t: "start",
          encore: true,
          names: ents.map((e) => e.name),
          keep: fill === false ? keep : null,
          you: ents.indexOf(h.ent),
          map: boxes
            .filter((b) => !b.wall)
            .map((b) => [b.x, b.z, b.w, b.d, b.h, b.m ? 1 : 0]),
          it: items.map((i) => [i.x, i.z, i.kind]),
        }),
    );
  say(P.team === "K" ? "ダンサーを撃て!" : "キラーの視界で踊れ!", 2.4);
  cv.requestPointerLock();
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
  genCover();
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
  state = "end";
  document.exitPointerLock();
  const win = P.win === P.team;
  $("e-t").textContent = win ? "勝利!" : "敗北…";
  $("e-t").style.color = win ? "#ffd24a" : "#ff4a6a";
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
}
function toTitle() {
  practice = false;
  leaveNet();
  state = "menu";
  clearAll();
  P = null;
  cv.style.filter = "none";
  $("psy").style.opacity = 0;
  cam.fov = 75;
  cam.updateProjectionMatrix();
  show("s-mode");
}
$("b-solo").onclick = () => {
  audio();
  show("s-role");
};
$("b-back").onclick = () => show("s-mode");
document
  .querySelectorAll("[data-r]")
  .forEach((b) => (b.onclick = () => startGame(b.dataset.r)));
$("b-again").onclick = () => {
  if (net.on) {
    if (net.host) {
      showLobby();
      lobBroadcast();
    } else {
      clearAll();
      P = null;
      state = "lobby";
      show("s-lobby");
    }
  } else if (practice) tryDance();
  else startGame(role);
};
$("b-title").onclick = toTitle;
$("resume").onclick = () => cv.requestPointerLock();
$("quit").onclick = toTitle;
function release() {
  mouseDown = false;
  for (const key of Object.keys(keys)) keys[key] = 0;
}
addEventListener("blur", release);
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === cv) {
    paused = false;
    $("s-pause").classList.add("hide");
  } else if (state === "play" || state === "ending") {
    release();
    paused = true;
    mouseDown = false;
    $("s-pause").classList.remove("hide");
  }
});
document.addEventListener("pointerlockerror", () => {
  paused = true;
  $("s-pause").classList.remove("hide");
  $("tip").textContent =
    "マウス操作の許可が必要です。もう一度クリックしてください。";
});
addEventListener("mousemove", (e) => {
  if (
    document.pointerLockElement === cv &&
    !practice &&
    P &&
    P.alive &&
    !P.insane &&
    P.stun <= 0 &&
    state !== "menu"
  ) {
    P.yaw -= e.movementX * 0.0022;
    P.pitch = clamp(P.pitch - e.movementY * 0.0022, -1.3, 1.3);
  }
});
addEventListener("mousedown", (e) => {
  if (paused || state !== "play" || !P) return;
  if (P.team === "K") {
    if (e.button === 0) mouseDown = true;
  } else if (P.alive && P.dance && P.rh && (e.button === 0 || e.button === 2))
    rhythmInput(e.button === 0 ? 1 : 2);
});
addEventListener("mouseup", () => (mouseDown = false));
addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("keydown", (e) => {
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
  if (P.team === "D") {
    if (P.act > 0) return;
    const n = { KeyQ: 1, KeyE: 2, ShiftLeft: 3 }[e.code];
    if (n) {
      if (P.dance === n) P.dance = 0;
      else if (P.stam >= CFG.minStart) startDance(P, n);
      if (net.client) {
        P.dlk = 0.4;
        net.conn.send({ t: "dance", n: P.dance });
      }
    } else if (["Space", "KeyJ", "KeyK"].includes(e.code)) {
      e.preventDefault();
      if (P.dance && P.rh)
        rhythmInput(["Space", "KeyJ", "KeyK"].indexOf(e.code));
    }
  } else if (e.code === "KeyR" && P.ammo < CFG.mag && P.rel <= 0) {
    P.rel = CFG.reload;
    if (net.client) net.conn.send({ t: "r" });
  }
});
addEventListener("keyup", (e) => (keys[e.code] = 0));

// ===== 対人（PeerJS / ホスト権威型）=====
let snT = 0,
  inT = 0;
const UID = Math.random().toString(36).slice(2);
setInterval(() => {
  const nw = performance.now();
  if (net.client && net.conn && net.conn.open && state === "lobby")
    net.conn.send({ t: "ping" });
  if (
    net.client &&
    net.joined &&
    net.lastRx &&
    (state === "lobby" || state === "play" || state === "ending") &&
    nw - net.lastRx > 10000
  )
    netErr("ホストとの接続が切れました");
  if (net.host) {
    for (const c of [...net.conns]) if (c.mq && nw - c.last > 10000) c.close();
    if (state === "lobby" && net.conns.length) bcast({ t: "ping" });
  }

  if (net.host && state === "lobby") {
    const n = performance.now();
    let ch = false;
    lob.slots.forEach((x, i) => {
      if (i > 0 && x && n - x.seen > 10000) {
        try {
          x.conn.close();
        } catch (e) {}
        net.conns = net.conns.filter((c) => c !== x.conn);
        lob.slots[i] = null;
        ch = true;
      }
    });
    if (ch) lobBroadcast();
  }
}, 3000);
function setName() {
  net.name = $("nt-name").value.trim().slice(0, 12) || "プレイヤー";
  try {
    localStorage.setItem("dod-name", net.name);
  } catch (e) {}
}
const ROLEN = { D: "ダンサー", K: "キラー" };
let lob = { slots: [], fill: true };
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
  if (m.ts != null) {
    const d = performance.now() - m.ts;
    net.off = net.off == null ? d : net.off + (d - net.off) * 0.02;
  }
  m.e.forEach((v, i) => {
    const e = ents[i],
      hp0 = e.hp;
    SK.forEach((k, j) => {
      const x = v[j];
      if (x === undefined) return;
      if (
        e === P &&
        (k === "x" || k === "z" || k === "ammo" || k === "rel" || k === "cd")
      )
        return;
      if (k === "curA") return;
      if (k === "danceT") {
        if (!(e === P && P.dlk > 0)) {
          if (e.dance && Math.abs(x - e.danceT) < 0.5)
            e.danceT += (x - e.danceT) * 0.1;
          else e.danceT = x;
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
      if (!ctl || Math.hypot(v[0] - e.x, v[1] - e.z) > 8) {
        e.x = v[0];
        e.z = v[1];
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
  const cp = Math.cos(e.pitch),
    dx = -Math.sin(e.yaw) * cp,
    dy = Math.sin(e.pitch),
    dz = -Math.cos(e.yaw) * cp,
    l = Math.hypot(dx, dy, dz),
    ux = dx / l,
    uy = dy / l,
    uz = dz / l;
  e.ammo--;
  e.cd = CFG.fireCD;
  if (e.ammo <= 0) e.rel = CFG.reload;
  const m = new THREE.Mesh(bGeo, bMat);
  scene.add(m);
  lb.push({
    x: e.x + ux * 0.8,
    y: 1.5 + uy * 0.8,
    z: e.z + uz * 0.8,
    vx: ux * CFG.bSpeed,
    vy: uy * CFG.bSpeed,
    vz: uz * CFG.bSpeed,
    life: 2,
    mesh: m,
  });
  puff(e.x + ux * 0.9, 1.5, e.z + uz * 0.9, 0xffcc55, 2);
  snd(180, 0.12, "sawtooth", 0.12 * vol(e.x, e.z) * 2, -120);
  noise(0.08, 0.15 * vol(e.x, e.z));
  net.conn.send({ t: "fire", dx: ux, dy: uy, dz: uz });
}
function updLB(dt) {
  for (let i = lb.length - 1; i >= 0; i--) {
    const b = lb[i];
    b.life -= dt;
    let dead = b.life <= 0;
    const n = Math.ceil((CFG.bSpeed * dt) / 0.4);
    for (let q = 0; q < n && !dead; q++) {
      b.x += (b.vx * dt) / n;
      b.y += (b.vy * dt) / n;
      b.z += (b.vz * dt) / n;
      if (b.y < 0 || b.y > 8) {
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
        if (
          d.team === "D" &&
          d.alive &&
          !(d.inv > 0) &&
          b.y < 2.1 &&
          Math.hypot(b.x - d.sx, b.z - d.sz) < 0.55
        ) {
          dead = true;
          puff(b.x, b.y, b.z, 0xff3355, 6);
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
function moveLocal(dt) {
  const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0),
    s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  if (!f && !s) return;
  const l = Math.hypot(f, s),
    sp =
      (P.team === "D" ? CFG.dSpeed : CFG.kSpeed) *
      (P.slow > 0 ? CFG.slowMul : 1) *
      (P.team === "D" && P.dance ? CFG.dances[P.dance].move : 1),
    sn = Math.sin(P.yaw),
    cs = Math.cos(P.yaw);
  moveE(
    P,
    ((-sn * f + cs * s) / l) * sp * dt,
    ((-cs * f - sn * s) / l) * sp * dt,
  );
}
function clientTick(dt) {
  if (intro > 0) intro -= dt;
  if (state === "ending") {
    endT -= dt;
    if (endT <= 0) showEnd();
  }
  const ctl = P.alive && !P.insane && P.stun <= 0 && P.act <= 0;
  if (ctl && !paused && state === "play" && intro <= 0) moveLocal(dt);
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
    if (e.dance) e.danceT += dt;
    let s = 0;
    const D = CFG.dances[e.dance];
    if (e.alive && e.team === "D" && D) {
      e.curA +=
        (D.A + Math.min(e.combo, CFG.comboMax) * CFG.comboSway - e.curA) *
        Math.min(1, dt * 6);
      s = e.curA * danceOffset(e) * Math.min(1, e.danceT / 0.3);
    }
    sway(e, s);
  }
  if (P.dlk > 0) P.dlk -= dt;
  if (!P.dance || P.heal) {
    P.combo = 0;
    P.rh = null;
  } else if (P.team === "D" && !P.rh)
    P.rh = { t: 0, notes: [], last: 0.45, j: "", jt: 0, jc: "#fff" };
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
          combo: P.combo,
          quality: P.quality,
          seq: P.seq,
        },
      });
  }
}
// ===== 通信：友だちのゲームと同じ方式（MQTT 3ブローカー同時接続 / presence / emit）=====
function loadMqtt() {
  return new Promise((res) => {
    const u = ["vendor/mqtt.js"];
    let i = 0;
    const nx = () => {
      if (typeof mqtt !== "undefined") return res(true);
      if (i >= u.length) return res(false);
      const sc = document.createElement("script");
      sc.src = u[i++];
      sc.onload = nx;
      sc.onerror = nx;
      document.head.appendChild(sc);
    };
    nx();
  });
}
class Emit {
  constructor() {
    this.h = {};
  }
  on(e, f) {
    (this.h[e] = this.h[e] || []).push(f);
  }
  emit(e, a) {
    (this.h[e] || []).forEach((f) => f(a));
  }
}
function mqttRoom() {
  return {
    async join(name) {
      const me =
        "p" +
        Math.random()
          .toString(36)
          .slice(2, 7 + 2);
      const base = "dod26/" + name + "/";
      const hs = {};
      const peers = new Map();
      const seen = new Set();
      const cls = window.DOD_BROKERS.map((u) => {
        const c = mqtt.connect(u, {
          reconnectPeriod: 2000,
          connectTimeout: 8000,
          keepalive: 20,
        });
        c.on("error", () => {}); // 接続エラーで例外が飛ばないようにする（自動再接続に任せる）
        return c;
      });
      let cb = null,
        mine = {},
        n = 0,
        lastOwn = Date.now(),
        closed = false;
      await Promise.any(
        cls.map(
          (c) =>
            new Promise((ok, ng) => {
              c.once("connect", ok);
              setTimeout(() => ng(new Error("timeout")), 8000);
            }),
        ),
      ).catch((err) => {
        cls.forEach((c) => c.end(true));
        throw err;
      });
      // 1台目につながった後、他のブローカーも少し待つ（ホストと参加者で共通のブローカーを増やすため）
      await Promise.race([
        Promise.all(
          cls.map(
            (c) =>
              new Promise((ok) => {
                if (c.connected) ok();
                else c.once("connect", ok);
              }),
          ),
        ),
        new Promise((r) => setTimeout(r, 2000)),
      ]);
      cls.forEach((c) => {
        c.on("connect", () => c.subscribe(base + "#", { qos: 1 }));
        if (c.connected) c.subscribe(base + "#", { qos: 1 });
      });
      const pub = (k, o, q) => {
        const s = JSON.stringify({ ...o, n: ++n });
        cls.forEach((c) => {
          if (c.connected) c.publish(base + k, s, { qos: q || 0 });
        });
      };
      const notify = () => {
        if (!cb) return;
        const now = Date.now();
        for (const [k, v] of peers) if (now - v.t > 12000) peers.delete(k);
        cb({
          peers: [
            { peer: me, isMe: true, sameTab: true, presence: mine },
            ...[...peers.values()].map((v) => ({
              peer: v.id,
              isMe: false,
              sameTab: false,
              presence: v.p,
            })),
          ],
          joined: [],
          left: [],
          updated: [],
        });
      };
      const onMsg = (t, buf) => {
        let m;
        try {
          m = JSON.parse(buf.toString());
        } catch (e) {
          return;
        }
        const k = t.slice(base.length);
        if (!m || typeof m.id !== "string" || !/^p[a-z0-9]{1,10}$/.test(m.id))
          return;
        if (m.id === me) lastOwn = Date.now();
        if (k === "pres") {
          if (m.id !== me) {
            peers.set(m.id, { id: m.id, p: m.p, t: Date.now() });
            notify();
          }
          return;
        }
        if (m.id !== me && peers.has(m.id)) peers.get(m.id).t = Date.now();
        if (k === "hello") {
          if (m.id !== me) pub("pres", { id: me, p: mine });
          return;
        }
        if (m.n != null) {
          const key = m.id + ":" + m.n;
          if (seen.has(key)) return;
          seen.add(key);
          if (seen.size > 500) seen.delete(seen.values().next().value);
        }
        if (Object.hasOwn(hs, k) && m.d)
          hs[k]({
            topic: k,
            data: m.d,
            peer: m.id,
            isMe: m.id === me,
            sameTab: m.id === me,
          });
      };
      cls.forEach((c) => c.on("message", onMsg));
      const iv1 = setInterval(() => {
        if (closed) return;
        pub("pres", { id: me, p: mine });
        notify();
      }, 1000);
      const iv2 = setInterval(() => {
        if (closed) return;
        if (Date.now() - lastOwn > 5000) {
          lastOwn = Date.now();
          cls.forEach((c) => {
            try {
              c.reconnect();
            } catch (e) {}
          });
        }
      }, 2000);
      window.mqClose = () => {
        closed = true;
        clearInterval(iv1);
        clearInterval(iv2);
        cls.forEach((c) => {
          try {
            c.end(true);
          } catch (e) {}
        });
      };
      pub("hello", { id: me });
      return {
        emit: (k, d) => {
          pub(k, { id: me, d }, 1);
          return Promise.resolve();
        },
        on: (k, h) => {
          hs[k] = h;
          return () => delete hs[k];
        },
        presence: (p) => {
          mine = { ...mine, ...p };
          pub("pres", { id: me, p: mine });
          return Promise.resolve();
        },
        onPeers: (h) => {
          cb = h;
          notify();
          return () => {
            cb = null;
          };
        },
        stat: () => cls.filter((c) => c.connected).length,
      };
    },
  };
}
// ホスト側から見た「参加者との接続」。既存のロビー/ゲーム処理はこの接続オブジェクト越しに動く
function mqConn(u) {
  const c = new Emit();
  c.mq = true;
  c.open = true;
  c.last = performance.now();
  c.peer = u;
  c.send = (m) => {
    try {
      net.g && net.g.emit("c", { to: u, m });
    } catch (e) {}
  };
  c.close = () => {
    if (!c.open) return;
    c.open = false;
    delete net.mqc[u];
    net.gone[u] = 1;
    c.emit("close");
  };
  return c;
}
async function joinNet(code) {
  const tok = net.tok,
    g = await mqttRoom().join("g" + code);
  if (tok !== net.tok) {
    try {
      window.mqClose && window.mqClose();
    } catch (e) {}
    return;
  }
  net.g = g;
  net.off = null;
  net.sq = 0;
  net.sqS = 0;
  net.sqI = {};
  net.me = null;
  g.onPeers((c) => {
    const me = c.peers.find((p) => p.isMe);
    net.me = me && me.peer;
    if (net.host) {
      for (const p of c.peers) {
        if (p.isMe || !p.presence) continue;
        const pr = p.presence,
          cn = net.mqc[p.peer];
        if (cn && cn.ent && pr.i && pr.sq > (net.sqI[p.peer] || 0)) {
          net.sqI[p.peer] = pr.sq;
          cn.last = performance.now();
          onHost(cn, pr.i);
        }
        // 参加リクエストの第2経路：参加者のpresence(hi)からも入室を受け付ける（emit経由のhelloが届かない場合の保険）
        if (!cn && pr.hi && state === "lobby" && !net.gone[p.peer]) {
          const nc = (net.mqc[p.peer] = mqConn(p.peer));
          hostConn(nc);
          nc.last = performance.now();
          nc.emit("data", { t: "hello", name: pr.hi.name, uid: pr.hi.uid });
        }
      }
    } else {
      const h = c.peers.find((p) => !p.isMe && p.presence && p.presence.host);
      if (h && !net.helloT) {
        net.found = true;
        joinTimer(15000);
        net.conn.open = true;
        $("nt-msg").textContent = "ルームを発見。参加中…";
        net.g.presence({ hi: { name: net.name, uid: UID } });
        const hello = () => {
          if (net.joined || !net.client) {
            clearInterval(net.helloT);
            return;
          }
          net.conn.send({ t: "hello", name: net.name, uid: UID });
        };
        hello();
        net.helloT = setInterval(hello, 1000);
      }
      // ロビー情報の第2経路：ホストのpresence(lb)から入室結果を受け取る（emit経由のLが届かない場合の保険）
      if (
        h &&
        !net.joined &&
        h.presence.lb &&
        h.presence.lb.m &&
        h.presence.lb.m[net.me] != null
      ) {
        const L = h.presence.lb;
        onClient({ t: "L", s: L.s, n: L.n, f: L.f, tl: L.tl, me: L.m[net.me] });
      }
      if (h && h.presence.S && h.presence.sq > net.sqS) {
        net.sqS = h.presence.sq;
        net.lastRx = performance.now();
        if (P && (state === "play" || state === "ending"))
          onClient(h.presence.S);
      }
    }
  });
  g.on("h", (ev) => {
    if (!net.host || ev.isMe || !ev.data || !ev.data.t) return;
    const m = ev.data;
    let c = net.mqc[ev.peer];
    if (!c) {
      if (m.t === "bye") return;
      c = net.mqc[ev.peer] = mqConn(ev.peer);
      hostConn(c);
    }
    c.last = performance.now();
    c.emit("data", m);
  });
  g.on("c", (ev) => {
    if (net.host || !ev.data || ev.data.to !== net.me) return;
    onClient(ev.data.m);
  });
  g.on("b", (ev) => {
    if (net.host || ev.isMe) return;
    onClient(ev.data);
  });
}
async function makeHost() {
  audio();
  leaveNet();
  net.host = net.on = true;
  lob = {
    slots: [{ role: "D", name: net.name }, null, null, null],
    fill: true,
  };
  $("nt-msg").textContent = "部屋を作成中…";
  if (!(await loadMqtt()))
    return netErr("通信ライブラリを読み込めませんでした");
  if (!net.host) return;
  const code = String(100000 + Math.floor(Math.random() * 900000));
  try {
    await joinNet(code);
  } catch (e) {
    return netErr("接続に失敗しました");
  }
  if (!net.host || !net.g) return;
  net.code = code;
  net.g.presence({ host: 1, nm: net.name });
  showLobby();
}
async function joinRoom(code) {
  audio();
  code = code.trim();
  if (!/^\d{6}$/.test(code)) {
    $("nt-msg").textContent = "6桁の数字コードを入力してください";
    return;
  }
  leaveNet();
  net.on = net.client = true;
  net.code = code;
  net.joined = false;
  const c = (net.conn = new Emit());
  c.open = false;
  c.send = (m) => {
    try {
      net.g && net.g.emit("h", m);
    } catch (e) {}
  };
  $("nt-msg").textContent = "接続中…";
  if (!(await loadMqtt()))
    return netErr("通信ライブラリを読み込めませんでした");
  if (!net.client) return;
  net.found = false;
  joinTimer(25000);
  try {
    await joinNet(code);
  } catch (e) {
    netErr(
      "通信サーバーに接続できませんでした。回線を確認して再度お試しください",
    );
  }
}
function joinTimer(ms) {
  clearTimeout(net.to);
  net.to = setTimeout(() => {
    if (!net.client || net.joined) return;
    const n = net.g && net.g.stat ? net.g.stat() : 0;
    netErr(
      (net.found
        ? "ホストから応答がありません。もう一度お試しください"
        : "ルームが見つかりません。コードを確認し、ホストがロビーを開いたままか確認してください") +
        "（通信先 " +
        n +
        "/3）",
    );
  }, ms);
}
function leaveNet() {
  try {
    if (net.client && net.conn && net.joined) net.conn.send({ t: "bye" });
  } catch (e) {}
  const q = window.mqClose;
  window.mqClose = null;
  if (q)
    setTimeout(() => {
      try {
        q();
      } catch (e) {}
    }, 300);
  net.tok++;
  clearInterval(net.helloT);
  net.helloT = 0;
  clearTimeout(net.to);
  net.joined = false;
  net.found = false;
  net.on = net.host = net.client = false;
  net.legacy = false;
  net.conns = [];
  net.conn = null;
  net.g = null;
  net.mqc = {};
  net.gone = {};
}
function netErr(m) {
  leaveNet();
  clearAll();
  P = null;
  state = "menu";
  show("s-net");
  $("nt-msg").textContent = m;
}
function renderLobby(sl, fill, me, nm, tmv) {
  $("lb-code").textContent = net.code;
  $("lb-list").innerHTML = sl
    .map(
      (r, i) =>
        `<div class="chip" style="font-size:16px">${esc((nm && nm[i]) || "プレイヤー" + (i + 1))}${i === me ? " / YOU" : ""}${i === 0 ? " ★" : ""}：${r ? ROLEN[r] : '<span style="opacity:.5">空き</span>'}</div>`,
    )
    .join("");
  $("lb-fill").checked = fill;
  $("lb-fill").disabled = !net.host;
  $("lb-time").value = String(tmv || CFG.round);
  $("lb-time").disabled = !net.host;
  $("b-lbstart").classList.toggle("hide", !net.host);
}
function lobBroadcast() {
  const sl = lob.slots.map((x) => x && x.role),
    nm = lob.slots.map((x) => x && x.name);
  net.conns.forEach(
    (c) =>
      c.open &&
      c.send({
        t: "L",
        s: sl,
        n: nm,
        f: lob.fill,
        tl: lob.time,
        me: lob.slots.findIndex((x) => x && x.conn === c),
      }),
  );
  {
    const m = {};
    lob.slots.forEach((x, i) => {
      if (x && x.conn && x.conn.peer) m[x.conn.peer] = i;
    });
    net.g &&
      net.g.presence({ lb: { s: sl, n: nm, f: lob.fill, tl: lob.time, m } });
  }
  renderLobby(sl, lob.fill, 0, nm, lob.time);
}
function showLobby() {
  clearAll();
  P = null;
  state = "lobby";
  show("s-lobby");
  renderLobby(
    lob.slots.map((x) => x && x.role),
    lob.fill,
    0,
    lob.slots.map((x) => x && x.name),
    lob.time,
  );
}
function setRole(r) {
  if (r === "R") r = Math.random() < 0.5 ? "D" : "K";
  if (net.host) {
    lob.slots[0].role = r;
    lobBroadcast();
  } else net.conn && net.conn.send({ t: "role", r });
}
function hostConn(c) {
  const tm = setTimeout(() => {
    if (!c.joinedSlot)
      try {
        c.close();
      } catch (e) {}
  }, 8000);
  c.on("data", (m) => onHost(c, m));
  c.on("error", () => {});
  c.on("close", () => {
    clearTimeout(tm);
    net.conns = net.conns.filter((x) => x !== c);
    const j = lob.slots.findIndex((x) => x && x.conn === c);
    if (j > 0) lob.slots[j] = null;
    if (c.ent) {
      c.ent.human = false;
      c.ent.conn = null;
    }
    if (state === "lobby") lobBroadcast();
  });
}
// 名乗り(hello)を受けてから枠を確保。同じ端末の再接続は旧枠を置き換える
function admit(c, m) {
  let x = lob.slots.find((x) => x && x.conn === c);
  if (x) {
    x.name = String(m.name || "").slice(0, 12);
    lobBroadcast();
    return;
  }
  const o = lob.slots.findIndex((x, i) => i > 0 && x && x.uid === m.uid);
  if (o > 0) {
    const oc = lob.slots[o].conn;
    lob.slots[o] = null;
    net.conns = net.conns.filter((q) => q !== oc);
    try {
      oc.close();
    } catch (e) {}
  }
  const i = lob.slots.findIndex((x) => !x);
  if (i < 0 || state !== "lobby") {
    c.send({
      t: "full",
      w: state !== "lobby" ? "試合中のため参加できません" : null,
    });
    setTimeout(() => {
      try {
        c.close();
      } catch (e) {}
    }, 300);
    return;
  }
  const n = (r) => lob.slots.filter((x) => x && x.role === r).length;
  lob.slots[i] = {
    role: n("D") <= n("K") ? "D" : "K",
    conn: c,
    name: String(m.name || "").slice(0, 12),
    uid: m.uid,
    seen: performance.now(),
  };
  c.joinedSlot = true;
  net.conns.push(c);
  lobBroadcast();
}
function onHost(c, m) {
  const e = c.ent;
  const sx = lob.slots.find((x) => x && x.conn === c);
  if (sx) sx.seen = performance.now();
  if (m.t === "hello") admit(c, m);
  else if (m.t === "bye") c.close();
  else if (
    m.t === "role" &&
    state === "lobby" &&
    (m.r === "D" || m.r === "K")
  ) {
    const x = lob.slots.find((x) => x && x.conn === c);
    if (x) {
      x.role = m.r;
      lobBroadcast();
    }
  } else if (m.t === "i" && e && e.inp)
    e.inp = {
      f: +m.f || 0,
      s: +m.s || 0,
      md: 0,
      yaw: Number.isFinite(m.yaw) ? m.yaw % (Math.PI * 2) : 0,
      pitch: clamp(+m.pitch || 0, -1.3, 1.3),
      seq: m.seq,
      quality: m.quality,
      combo: m.combo | 0,
      px: typeof m.x === "number" ? m.x : undefined,
      pz: typeof m.z === "number" ? m.z : undefined,
    };
  else if (
    m.t === "dance" &&
    e &&
    e.alive &&
    !e.insane &&
    e.team === "D" &&
    [0, 1, 2, 3].includes(m.n)
  ) {
    if (!m.n) e.dance = 0;
    else if (e.stam >= CFG.minStart) startDance(e, m.n);
  } else if (m.t === "a" && e) {
    if (!useAbility(e))
      c.send({ t: "say", s: "近くに蘇生できる味方がいません", d: 1.4 });
  } else if (m.t === "r" && e && e.ammo < CFG.mag && e.rel <= 0)
    e.rel = CFG.reload;
  else if (
    m.t === "fire" &&
    e &&
    e.team === "K" &&
    e.alive &&
    !e.insane &&
    e.stun <= 0 &&
    e.act <= 0 &&
    [m.dx, m.dy, m.dz].every(Number.isFinite)
  ) {
    if (e.cd < 0.09 && Math.hypot(m.dx, m.dy, m.dz) > 0.5) {
      e.cd = 0;
      fire(e, m.dx, m.dy, m.dz);
    }
  }
}
function onClient(m) {
  net.lastRx = performance.now();
  if (m.t === "L") {
    if (state === "play" || state === "ending") return;
    if (state !== "lobby") {
      clearAll();
      P = null;
      state = "lobby";
      show("s-lobby");
    }
    net.joined = true;
    renderLobby(m.s, m.f, m.me, m.n, m.tl);
  } else if (m.t === "full") netErr(m.w || "ルームが満員です");
  else if (m.t === "start") netStart(m);
  else if (m.t === "S" && P && (state === "play" || state === "ending"))
    applySnap(m);
  else if (m.t === "impact" && P) feedback(P, String(m.text).slice(0, 45));
  else if (m.t === "say") say(m.s, m.d);
  else if (m.t === "end" && state === "play") {
    state = "ending";
    endT = 1.8;
    P.win = m.w;
    P.why = m.why;
  }
}
function hostStart() {
  const sl = lob.slots.filter(Boolean),
    n = (r) => sl.filter((x) => x.role === r).length;
  if (n("D") > 2 || n("K") > 2)
    return ($("lb-msg").textContent =
      "各チーム2人までです。ロールを調整してください");
  if (!lob.fill) {
    if (sl.length < 2)
      return ($("lb-msg").textContent =
        "CPU補填なしの場合は、ホスト含め2人以上必要です");
    if (n("D") < 1 || n("K") < 1)
      return ($("lb-msg").textContent =
        "各チームに最低1人必要です（ロール調整かCPU補填をオン）");
  }
  $("lb-msg").textContent = "";
  startGame(
    null,
    sl.map((x) => ({ team: x.role, conn: x.conn, name: x.name })),
    lob.fill,
  );
}
$("b-net").onclick = () => {
  audio();
  $("nt-msg").textContent = "";
  show("s-net");
};
$("b-nback").onclick = () => {
  leaveNet();
  show("s-mode");
};
$("b-host").onclick = () => {
  setName();
  makeHost();
};
$("b-join").onclick = () => {
  setName();
  joinRoom($("nt-code").value);
};
try {
  $("nt-name").value = localStorage.getItem("dod-name") || "";
} catch (e) {}
document
  .querySelectorAll("[data-lr]")
  .forEach((b) => (b.onclick = () => setRole(b.dataset.lr)));
$("lb-time").onchange = () => {
  if (net.host) {
    lob.time = +$("lb-time").value;
    lobBroadcast();
  }
};
$("lb-fill").onchange = () => {
  if (net.host) {
    lob.fill = $("lb-fill").checked;
    lobBroadcast();
  }
};
$("b-lbstart").onclick = hostStart;
$("b-lbleave").onclick = toTitle;
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.08, (now - last) / 1000);
  last = now;
  tm += dt;
  if (state === "end" && $("s-end").classList.contains("ko")) {
    encore(dt);
    return;
  }
  if (!P || state === "end") return;
  if (state === "menu" || state === "lobby") {
    cam.position.set(Math.cos(tm * 0.12) * 46, 24, Math.sin(tm * 0.12) * 46);
    cam.lookAt(0, 0, 0);
  } else {
    if ((state === "play" || state === "ending") && (!paused || net.on)) {
      if (net.client) clientTick(dt);
      else if (intro > 0) {
        intro -= dt;
        if (intro <= 0 && practice) startDance(P, 1);
        if (intro <= 0)
          say(
            practice
              ? "白枠で Space → J → Space → K"
              : role === "K"
                ? "ダンサーを撃て!"
                : "キラーの視界で踊れ!",
            2,
          );
      } else update(dt);
    }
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
  if (P && state !== "end") R.render(scene, cam);
}
requestAnimationFrame(loop);
