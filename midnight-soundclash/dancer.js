// オリジナルのダンサー。胴・頭・衣服は楕円断面の輪郭から作る。
function makeHuman(color, killer) {
  const V = THREE.Vector3,
    root = new THREE.Group();
  const cotton = killer ? 0x25262b : color || 0x62696a,
    denim = killer ? 0x202227 : 0x282d31,
    sole = 0xc0bbb0,
    skin = 0xb57e62,
    hair = 0x251a1c,
    gold = 0xaa8d55;
  const mats = new Map();
  function mesh(parent, geo, color, x, y, z) {
    if (!mats.has(color))
      mats.set(
        color,
        new THREE.MeshStandardMaterial({
          color,
          roughness:
            color === cotton
              ? 0.43
              : color === denim
                ? 0.68
                : color === gold
                  ? 0.25
                  : 0.73,
          metalness: color === gold ? 0.62 : color === cotton ? 0.16 : 0.03,
          envMap: hallProbe,
          envMapIntensity: color === cotton ? 0.8 : 0.42,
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
      N = 20;
    const fabric = color === cotton || color === denim;
    if (fabric) {
      const controls = rows;
      rows = [controls[0]];
      for (let i = 1; i < controls.length; i++) {
        const left = controls[i - 1],
          right = controls[i];
        for (let step = 1; step <= 3; step++)
          rows.push(left.map((v, j) => v + (((right[j] ?? 0) - v) * step) / 3));
      }
    }
    rows.forEach(([y, w, d, z = 0], i) => {
      for (let j = 0; j < N; j++) {
        const a = (j * Math.PI * 2) / N;
        const compression = 0.5 + 0.5 * Math.cos(a - y * 6);
        const folds = fabric
          ? Math.min(w, d) *
            (Math.sin(y * 37 + Math.sin(a * 2) * 1.6) * 0.048 +
              compression * Math.sin(y * 78 - a * 2 + Math.cos(a * 3)) * 0.024)
          : 0;
        verts.push((w + folds) * Math.cos(a), y, z + (d + folds) * Math.sin(a));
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
    const part = mesh(parent, geo, color, 0, 0, 0);
    part.userData.reflectionShape = true;
    return part;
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
  if (killer) {
    mesh(torso,new THREE.PlaneGeometry(.21,.36),0xf0efdf,0,.423,-.149);
    mesh(torso,new THREE.PlaneGeometry(.052,.27),0x15171b,0,.407,-.152);
    for (const side of [-1,1])
      oval(head,0x0e1015,side*.064,.161,-.133,.065,.035,.019);
    oval(head,0x0e1015,0,.164,-.147,.028,.009,.009);
  }
  const up = new V(0, 1, 0),
    axis = new V();
  const hip = new V(),
    ankle = new V(),
    mid = new V();
  const kneeAxis = new V(),
    kneeDirection = new V();
  const shoulder = new V(),
    wrist = new V(),
    joint = new V();
  function span(bone, from, to) {
    const v = axis.subVectors(to, from);
    bone.position.copy(from);
    bone.scale.y = v.length();
    bone.quaternion.setFromUnitVectors(up, v.normalize());
  }
  function dance(p) {
    // p advances by half a turn over two beats, alternating the supporting foot.
    const support = Math.cos(p);
    const weight = Math.tanh(support * 1.65) / Math.tanh(1.65);
    const downbeat = (1 + Math.cos(4 * p)) * 0.5;
    const transfer = Math.sin(p) ** 2;
    const y = 0.955 - 0.105 * downbeat - 0.055 * transfer;
    const shift = 0.255 * weight;
    torso.position.set(shift, y, 0.035 * downbeat);
    torso.rotation.set(-0.065 - 0.16 * downbeat, 0.28 * Math.sin(p), -0.25 * weight);
    head.rotation.set(
      -0.16 - 0.15 * downbeat,
      -0.15 * Math.sin(p),
      0.12 * weight,
    );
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
      const freeFoot = Math.max(0, -s * support);
      const lift = freeFoot * (0.10 + 0.15 * (1 - downbeat));
      const extension = (0.22 + 0.13 * downbeat) * freeFoot;
      hip.set(s * 0.108 + shift, y - 0.046, 0.014);
      ankle.set(
        s * (0.32 + extension) + 0.09 * weight,
        0.089 + lift,
        -0.035 - 0.14 * freeFoot,
      );
      // Solve a two-bone leg with a forward knee pole, keeping footfall independent of the torso.
      kneeAxis.subVectors(ankle, hip);
      const length = Math.min(kneeAxis.length(), 0.949);
      kneeAxis.normalize();
      const upper = 0.48,
        lower = 0.47;
      const along = (upper ** 2 - lower ** 2 + length ** 2) / (2 * length);
      kneeDirection.set(s * 0.13, 0, -1);
      kneeDirection
        .addScaledVector(kneeAxis, -kneeDirection.dot(kneeAxis))
        .normalize();
      mid
        .copy(hip)
        .addScaledVector(kneeAxis, along)
        .addScaledVector(
          kneeDirection,
          Math.sqrt(Math.max(0, upper ** 2 - along ** 2)),
        );
      const bendAmount = 1 - length / (upper + lower);
      knee.scale.set(
        0.074 + 0.022 * bendAmount,
        0.082 - 0.05 * bendAmount,
        0.077 + 0.044 * bendAmount,
      );
      knee.position.copy(mid);
      span(thigh, mid, hip);
      span(shin, ankle, mid);
      shoe.position.copy(ankle);
      shoe.rotation.set(0.18 * lift, -s * 0.32, -s * 0.23 * lift);
      shoulder.set(s * 0.222, 0.48, 0);
      const high = (1 + s * weight) * 0.5;
      const rebound = transfer ** 2;
      wrist.set(
        s * (0.73 - 0.87 * rebound),
        0.42 + 0.30 * high + rebound * (0.11 + s * 0.055),
        -0.12 - rebound * (0.19 + s * 0.05),
      );
      joint.set(
        s * (0.48 - 0.20 * rebound),
        0.34 + 0.20 * high + 0.09 * rebound,
        -0.065 - 0.13 * rebound,
      );
      elbow.position.copy(joint);
      elbow.scale.set(
        0.066 + 0.012 * rebound,
        0.071 - 0.012 * rebound,
        0.067 + 0.016 * rebound,
      );
      elbow.rotation.z = s * rebound * 0.6;
      span(sleeve, joint, shoulder);
      span(cuff, wrist, joint);
      hand.position.copy(wrist);
      hand.rotation.set(-0.13, 0.28 * s, s * (-0.25 - 0.84 * high));
    }
  }
  let travel = 0, stride = 0, landing = 0, wasGrounded = true;
  function motion(e, dt) {
    const moved = Math.hypot(e.sx - (e.poseX ?? e.sx), e.sz - (e.poseZ ?? e.sz));
    e.poseX = e.sx;
    e.poseZ = e.sz;
    if (e.dance === 1) {
      dance(1.5 * Math.PI * (danceAudioTime(e) - danceClips[1].beatOrigin) / CFG.dances[1].beat);
      return;
    }
    const c = e.dance ? phase(e) : 0;
    const moving = !e.dance && moved > .001 && moved < .9;
    const blend = 1 - Math.exp(-dt * 12);
    stride += ((moving ? Math.min(.48, moved / Math.max(dt,.016) * .083) : 0) - stride) * blend;
    if (moving) travel += moved * 5.6;
    if (e.grounded && !wasGrounded) landing = 1;
    wasGrounded = e.grounded;
    landing = Math.max(0,landing - dt * 5);
    const breaking = e.dance === 4, glide = e.dance === 5, kemusan = e.dance === 2;
    const height = breaking ? .55 : .96 - .1 * landing + (moving ? .032 * Math.abs(Math.sin(travel)) : .01 * Math.sin(tm * 2));
    torso.position.lerp(hip.set(kemusan ? .09 * Math.sin(c) : 0,height,0),blend);
    const tilt = breaking ? -.7 : kemusan ? -.09 * Math.cos(c) : stride * .22;
    torso.rotation.x += (tilt - torso.rotation.x) * blend;
    torso.rotation.y = kemusan ? .25 * Math.sin(c) : .1 * stride * Math.cos(travel);
    torso.rotation.z = kemusan ? .19 * Math.cos(c) : -.08 * stride * Math.sin(travel);
    head.rotation.set(breaking ? .2 : -.06,kemusan ? -.18 * Math.sin(c) : 0,-torso.rotation.z * .6);
    for (const {s,thigh,shin,knee,shoe,sleeve,cuff,elbow,hand} of limbs) {
      const step = Math.sin(travel) * s, beat = Math.sin(c) * s;
      const lift = !e.grounded ? .17 + s * .05 : breaking ? .16 + .2 * Math.max(0,beat) :
        kemusan || glide ? .13 * Math.max(0,beat) : Math.max(0,step) * stride * .42;
      hip.set(s * .108 + torso.position.x,torso.position.y - .046,0);
      ankle.set(s * (breaking ? .4 : kemusan ? .18 : .116),.085 + lift,
        breaking ? -.34 * beat : kemusan || glide ? .28 * Math.cos(c) * s : step * stride);
      kneeAxis.subVectors(ankle,hip).normalize();
      const distance = Math.min(.949, hip.distanceTo(ankle));
      const along = (.48 ** 2 - .47 ** 2 + distance ** 2) / Math.max(.04,2 * distance);
      kneeDirection.set(0,0,-1).addScaledVector(kneeAxis,kneeAxis.z).normalize();
      mid.copy(hip).addScaledVector(kneeAxis,along)
        .addScaledVector(kneeDirection,Math.sqrt(Math.max(0,.48 ** 2 - along ** 2)));
      knee.position.copy(mid);
      span(thigh,mid,hip);
      span(shin,ankle,mid);
      shoe.position.copy(ankle);
      shoe.rotation.set(lift * .45,-s * .12,0);
      shoulder.set(s * .222,.48,0);
      const swing = breaking ? .25 * beat : kemusan ? .28 * Math.cos(c) : step * stride * .7;
      joint.set(s * (breaking || kemusan ? .39 : .25),breaking ? .22 : .21,swing);
      wrist.set(killer && !e.dance ? s * .15 : s * (kemusan ? .48 : .27),
        killer && !e.dance ? .36 : breaking ? .02 : kemusan ? .27 + .12 * beat : -.02,
        killer && !e.dance ? -.45 : swing * 1.4);
      elbow.position.copy(joint);
      elbow.scale.set(.066,.071,.067);
      span(sleeve,joint,shoulder);
      span(cuff,wrist,joint);
      hand.position.copy(wrist);
      hand.rotation.set(-swing,0,-s * .12);
    }
  }
  return {root,motion,head,shirt:mats.get(cotton)};
}
