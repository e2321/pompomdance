// One world-aligned texture handles the static lighting for each generated layout.
const hallCanvas = document.createElement("canvas");
hallCanvas.width = hallCanvas.height = 768;
const hallContext = hallCanvas.getContext("2d");
const hallBake = new THREE.CanvasTexture(hallCanvas);
const hallOverlay = new THREE.Mesh(
  new THREE.PlaneGeometry(72, 72),
  new THREE.MeshBasicMaterial({
    map: hallBake,
    transparent: true,
    depthWrite: false,
  }),
);
hallOverlay.rotation.x = -Math.PI / 2;
hallOverlay.position.y = 0.006;
hallOverlay.renderOrder = -2;
scene.add(hallOverlay);

function bakeHallFloor() {
  const ctx = hallContext;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, 768, 768);
  ctx.setTransform(768 / 72, 0, 0, 768 / 72, 384, 384);
  ctx.fillStyle = "rgba(18,22,20,.55)";
  ctx.fillRect(-36, -36, 72, 72);
  for (const x of [-23, 0, 23])
    for (const z of [-24, 0, 24]) {
      ctx.save();
      ctx.translate(x, z);
      ctx.scale(1, 0.78);
      ctx.globalCompositeOperation = "destination-out";
      const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 13);
      light.addColorStop(0, "rgba(0,0,0,.99)");
      light.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = light;
      ctx.fillRect(-13, -13, 26, 26);
      ctx.globalCompositeOperation = "source-over";
      ctx.scale(1, 0.57);
      const glare = ctx.createRadialGradient(0, 0, 0, 0, 0, 7);
      glare.addColorStop(0, "rgba(231,226,208,.25)");
      glare.addColorStop(0.29, "rgba(231,226,208,.10)");
      glare.addColorStop(1, "rgba(231,226,208,0)");
      ctx.fillStyle = glare;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    }
  ctx.fillStyle = "rgba(176,171,148,.48)";
  for (const z of [-31, 31]) {
    ctx.fillRect(-34, z, 68, 0.12);
    for (let x = -28; x < 32; x += 7) ctx.fillRect(x, z - 0.46, 3.2, 0.1);
  }
  for (const { x, z, w, d, wall } of boxes) {
    if (wall) continue;
    ctx.save();
    ctx.shadowBlur = 18;
    ctx.shadowColor = "rgba(4,7,5,.86)";
    ctx.fillStyle = "#080b09";
    ctx.fillRect(x - w / 2, z - d / 2, w, d);
    ctx.restore();
  }
  hallBake.needsUpdate = true;
}
