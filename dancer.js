// オリジナルのダンサー。胴・頭・衣服は楕円断面の輪郭から作る。
function makeGuest() {
  const V = THREE.Vector3,
    root = new THREE.Group();
  const cotton = 0xfaf9ff,
    denim = 0x14141b,
    sole = 0xffffff,
    skin = 0xd3855e,
    hair = 0x251a1c,
    gold = 0xf2b945;
  const mats = new Map();
  function mesh(parent, geo, color, x, y, z) {
    if (!mats.has(color))
      mats.set(
        color,
        new THREE.MeshPhongMaterial({
          color,
          shininess: color === gold ? 60 : 8,
          specular: color === gold ? 0xffdf88 : 0x15131a,
          side: THREE.DoubleSide,
        }),
      );
    const o = new THREE.Mesh(geo, mats.get(color));
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  function oval(parent, color, x, y, z, w, h, d) {
    const part = mesh(parent, sphere, color, x, y, z);
    part.scale.set(w, h, d);
    return part;
  }
  function profile(parent, color, rows) {
    const verts = [],
      faces = [],
      N = 24;
    rows.forEach(([y, w, d, z = 0], i) => {
      for (let j = 0; j < N; j++) {
        const a = (j * Math.PI * 2) / N;
        verts.push(w * Math.cos(a), y, z + d * Math.sin(a));
        if (i) {
          const k = i * N + j,
            b = i * N + ((j + 1) % N);
          faces.push(k - N, k, b, b, b - N, k - N);
        }
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    return mesh(parent, geo, color, 0, 0, 0);
  }
  function thread(parent, color, r, points) {
    return mesh(
      parent,
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points.map((x) => new V(...x))),
        16,
        r,
        6,
        false,
      ),
      color,
      0,
      0,
      0,
    );
  }
  const torso = group(root);
  profile(torso, cotton, [
    [-0.015, 0.175, 0.129],
    [0.016, 0.198, 0.135],
    [0.041, 0.18, 0.128],
    [0.057, 0.192, 0.13],
    [0.085, 0.176, 0.123],
    [0.155, 0.165, 0.113],
    [0.25, 0.185, 0.123],
    [0.37, 0.224, 0.14, -0.009],
    [0.462, 0.242, 0.136, -0.012],
    [0.52, 0.232, 0.118],
    [0.566, 0.18, 0.105],
    [0.605, 0.086, 0.08],
    [0.603, 0.001, 0.001],
  ]);
  oval(torso, denim, 0, -0.04, 0.022, 0.203, 0.146, 0.143);
  profile(torso, 0x252127, [
    [-0.033, 0.208, 0.141],
    [0.014, 0.207, 0.142],
  ]);
  const buckle = mesh(
    torso,
    new THREE.BoxGeometry(0.076, 0.044, 0.014),
    gold,
    0,
    -0.008,
    -0.143,
  );
  oval(torso, skin, 0, 0.625, 0, 0.082, 0.13, 0.081);
  thread(torso, gold, 0.006, [
    [-0.1, 0.598, 0],
    [-0.11, 0.554, -0.102],
    [0, 0.443, -0.16],
    [0.11, 0.554, -0.102],
    [0.1, 0.598, 0],
  ]);
  oval(torso, gold, 0, 0.43, -0.16, 0.016, 0.022, 0.006);
  const head = group(torso, 0, 0.697, -0.018);
  profile(head, skin, [
    [-0.025, 0.035, 0.043, -0.081],
    [0.006, 0.081, 0.082, -0.046],
    [0.063, 0.112, 0.116, -0.016],
    [0.14, 0.124, 0.134],
    [0.222, 0.12, 0.13],
    [0.282, 0.092, 0.104],
    [0.31, 0.001, 0.001],
  ]);
  oval(head, skin, 0, 0.11, -0.132, 0.021, 0.041, 0.023);
  oval(head, 0x8d4936, 0, 0.06, -0.132, 0.038, 0.006, 0.005);
  oval(head, hair, 0, 0.227, 0.036, 0.136, 0.112, 0.135);
  for (let i = -5; i <= 5; i++) {
    const s = i < 0 ? -1 : 1;
    const strand = oval(
      head,
      [0x3c2924, 0x755036, 0xb78a55, 0x4c3225][(i + 8) % 4],
      i * 0.023,
      0.286 - Math.abs(i) * 0.009,
      -0.079 + Math.abs(i) * 0.008,
      0.035,
      0.085,
      0.07,
    );
    strand.rotation.z = s * (0.55 + 0.025 * i);
    strand.rotation.x = -0.31;
  }
  const limbs = [];
  for (const s of [-1, 1]) {
    oval(head, skin, s * 0.124, 0.12, 0.002, 0.024, 0.04, 0.024);
    oval(head, gold, s * 0.132, 0.084, -0.008, 0.009, 0.012, 0.009);
    oval(head, hair, s * 0.112, 0.208, 0.005, 0.024, 0.065, 0.067);
    oval(head, hair, s * 0.052, 0.178, -0.125, 0.044, 0.009, 0.009).rotation.z =
      s * 0.14;
    oval(head, 0x251c22, s * 0.052, 0.15, -0.126, 0.029, 0.007, 0.007);
    oval(head, 0xffe1bb, s * 0.052, 0.151, -0.133, 0.004, 0.003, 0.002);
    const thigh = profile(root, denim, [
      [0, 0.072, 0.076],
      [0.14, 0.081, 0.092],
      [0.59, 0.111, 0.118],
      [0.87, 0.117, 0.125],
      [1, 0.107, 0.106],
    ]);
    const shin = profile(root, denim, [
      [0, 0.054, 0.065],
      [0.07, 0.06, 0.069],
      [0.14, 0.054, 0.064],
      [0.52, 0.076, 0.088],
      [0.7, 0.078, 0.088],
      [1, 0.072, 0.076],
    ]);
    const knee = oval(root, denim, 0, 0, 0, 0.074, 0.08, 0.077);
    const shoe = group(root);
    oval(shoe, cotton, 0, -0.008, -0.047, 0.084, 0.076, 0.169);
    oval(shoe, sole, 0, -0.061, -0.051, 0.09, 0.038, 0.18);
    oval(shoe, 0xd1d0d7, 0, 0.027, -0.021, 0.078, 0.045, 0.101);
    for (let i = 0; i < 3; i++)
      oval(
        shoe,
        sole,
        0,
        0.068 - i * 0.01,
        -0.045 - i * 0.028,
        0.057,
        0.009,
        0.009,
      );
    const sleeve = profile(torso, cotton, [
      [0, 0.064, 0.064],
      [0.3, 0.077, 0.078],
      [0.65, 0.087, 0.09],
      [1, 0.087, 0.09],
    ]);
    const cuff = profile(torso, cotton, [
      [0, 0.047, 0.045],
      [0.07, 0.05, 0.05],
      [0.1, 0.045, 0.045],
      [0.57, 0.067, 0.064],
      [0.78, 0.072, 0.069],
      [1, 0.064, 0.064],
    ]);
    const elbow = oval(torso, cotton, 0, 0, 0, 0.067, 0.071, 0.067);
    oval(torso, cotton, s * 0.222, 0.476, 0, 0.095, 0.098, 0.098);
    const hand = group(torso);
    oval(hand, skin, 0, 0.046, 0, 0.055, 0.079, 0.03);
    for (let i = 0; i < 4; i++) {
      const h = [0.052, 0.064, 0.06, 0.046][i];
      oval(
        hand,
        skin,
        (i - 1.5) * 0.031,
        0.09 + h * 0.72,
        0,
        0.013,
        h,
        0.014,
      ).rotation.z = (1.5 - i) * 0.19;
    }
    oval(hand, skin, -s * 0.059, 0.053, 0, 0.019, 0.052, 0.017).rotation.z =
      s * 0.66;
    limbs.push({ s, thigh, shin, knee, shoe, sleeve, cuff, elbow, hand });
  }
  const up = new V(0, 1, 0);
  function span(bone, from, to) {
    const v = to.clone().sub(from);
    bone.position.copy(from);
    bone.scale.y = v.length();
    bone.quaternion.setFromUnitVectors(up, v.normalize());
  }
  function dance(p) {
    const side = Math.cos(p),
      lean = Math.cos(p - 0.23),
      w = Math.tanh(side * 1.55) / 0.914;
    const hop = 0.13 * Math.sin(p) ** 2,
      land = Math.max(0, Math.cos(2 * p - 0.5));
    const y = 0.923 + hop - 0.093 * land,
      shift = 0.094 * w;
    torso.position.set(shift, y, 0);
    torso.rotation.set(-0.07 - 0.08 * land, 0.16 * Math.sin(p), -0.44 * lean);
    head.rotation.set(
      -0.27 - 0.11 * land,
      -0.14 * Math.sin(p),
      0.23 * lean - 0.1 * Math.cos(p - 0.7),
    );
    const close = Math.pow(0.5 - 0.5 * Math.cos(p * 0.5), 2);
    for (const {
      s,
      thigh,
      shin,
      knee,
      shoe,
      sleeve,
      cuff,
      elbow,
      hand,
    } of limbs) {
      const lift = Math.max(0, -s * w);
      const hip = new V(s * 0.108 + shift, y - 0.046, 0.014);
      const ankle = new V(
        s * (0.692 + 0.128 * lift) - 0.091 * w,
        0.102 + hop + 0.287 * lift,
        -0.035,
      );
      const length = hip.distanceTo(ankle);
      const bend = Math.sqrt(Math.max(0.002, 0.51 ** 2 - length ** 2 / 4));
      const mid = hip
        .clone()
        .lerp(ankle, 0.5)
        .add(new V(s * bend * 0.42, 0, -bend * 0.89));
      knee.position.copy(mid);
      span(thigh, mid, hip);
      span(shin, ankle, mid);
      shoe.position.copy(ankle);
      shoe.rotation.set(0.18 * lift, -s * 0.32, -s * 0.23 * lift);
      const shoulder = new V(s * 0.222, 0.48, 0);
      const wrist = new V(
        s * (0.864 - 1.02 * close),
        0.57 + 0.07 * s * Math.sin(p) + 0.018 * s,
        -0.22 - 0.245 * close + 0.04 * s,
      );
      const joint = new V(
        s * (0.56 - 0.33 * close),
        0.45 - 0.16 * close,
        -0.142 - 0.186 * close,
      );
      elbow.position.copy(joint);
      span(sleeve, joint, shoulder);
      span(cuff, wrist, joint);
      hand.position.copy(wrist);
      hand.rotation.set(-0.13, 0.21 * s, s * (-0.42 + 1.42 * close));
    }
  }
  return { root, dance };
}
