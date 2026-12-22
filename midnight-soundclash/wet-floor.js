// Only reflective subjects enter this small buffer. The arena never renders twice.
const wetScene = new THREE.Scene();
wetScene.add(new THREE.HemisphereLight(0xe1ddcf, 0x424a4e, 1.3));
const wetTarget = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
const wetSilhouette = new THREE.MeshBasicMaterial({
  color: 0x999c95,
  side: THREE.DoubleSide,
});
const wetLamp = new THREE.MeshBasicMaterial({
  color: 0xf5e9d0,
  side: THREE.DoubleSide,
});
const reflectedActors = new Map();
const flip = new THREE.Matrix4().makeScale(1, -1, 1);
for (const x of [-23, 0, 23])
  for (const z of [-24, 0, 24]) {
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(4.8, 0.07, 0.35),
      wetLamp,
    );
    lamp.position.set(x, -hallLampHeight, z);
    wetScene.add(lamp);
  }
const wetMaterial = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    reflection: { value: wetTarget.texture },
    pixels: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: `
 varying vec4 projected;
 varying vec2 surface;
 void main(){
  vec4 world = modelMatrix * vec4(position,1.);
  surface=world.xz;
  projected=projectionMatrix*viewMatrix*world;
  gl_Position=projected;
 }`,
  fragmentShader: `
 uniform sampler2D reflection;
 uniform vec2 pixels;
 varying vec4 projected;
 varying vec2 surface;
 void main(){
  vec2 uv=projected.xy/projected.w*.5+.5;
  float film=smoothstep(-.48,.55,sin(surface.x*.72+cos(surface.y*.63))*sin(surface.y*.36));
  uv+=vec2(sin(surface.y*44.+surface.x*31.),cos(surface.x*48.))*vec2(.001,.002)*film;
  vec2 spread=vec2(1.4,1.9)/pixels;
  vec4 r=texture2D(reflection,uv)*.5+
   (texture2D(reflection,uv+spread)+texture2D(reflection,uv-spread))*.25;
  if(r.a<.01) discard;
  gl_FragColor=vec4(r.rgb/max(r.a,.01),r.a * mix(.15,.66,film));
 }`,
});
const wetPlane = new THREE.Mesh(new THREE.PlaneGeometry(72, 72), wetMaterial);
wetPlane.rotation.x = -Math.PI / 2;
wetPlane.position.y = 0.011;
wetPlane.renderOrder = -1;
scene.add(wetPlane);
let lastReflection = -Infinity;
const oldClear = new THREE.Color();
function renderHall(now) {
  for (const it of items) it.m.visible = canSeePickup(it);
  wetPlane.visible = arena === "facility";
  if (arena === "park") { R.render(scene,cam); return; }
  const minInterval = renderScale < 0.78 ? 118 : 48;
  if (now - lastReflection >= minInterval) {
    lastReflection = now;
    const width = Math.max(1, Math.min(448, Math.round(cv.width * 0.36)));
    const height = Math.max(1, Math.round(width * cam.aspect ** -1));
    if (wetTarget.width !== width || wetTarget.height !== height) {
      wetTarget.setSize(width, height);
      wetMaterial.uniforms.pixels.value.set(width, height);
    }
    for (const [actor, parts] of reflectedActors)
      if (!ents.includes(actor)) {
        for (const part of parts.values()) wetScene.remove(part);
        reflectedActors.delete(actor);
      }
    for (const actor of ents) {
      let parts = reflectedActors.get(actor);
      if (!parts) reflectedActors.set(actor, (parts = new Map()));
      for (const part of parts.values()) part.visible = false;
      if (
        !actor.mesh.visible ||
        Math.hypot(actor.x - cam.position.x, actor.z - cam.position.z) > 18
      )
        continue;
      actor.mesh.updateMatrixWorld(true);
      const guestVisible = !!actor.mesh.userData.human;
      actor.mesh.traverseVisible((source) => {
        if (!source.isMesh) return;
        if (guestVisible && !source.userData.reflectionShape) return;
        if (!guestVisible && source.geometry.type !== "BoxGeometry") return;
        let part = parts.get(source);
        if (!part) {
          const material = guestVisible
            ? new THREE.MeshBasicMaterial({
                color: source.material.color || 0x888888,
                side: THREE.DoubleSide,
              })
            : wetSilhouette;
          part = new THREE.Mesh(source.geometry, material);
          part.matrixAutoUpdate = false;
          part.frustumCulled = false;
          parts.set(source, part);
          wetScene.add(part);
        }
        part.visible = true;
        part.matrix.multiplyMatrices(flip, source.matrixWorld);
        part.matrixWorldNeedsUpdate = true;
      });
    }
    const alpha = R.getClearAlpha();
    R.getClearColor(oldClear);
    R.setClearColor(0, 0);
    R.setRenderTarget(wetTarget);
    R.render(wetScene, cam);
    R.setRenderTarget(null);
    R.setClearColor(oldClear, alpha);
  }
  R.render(scene, cam);
}
