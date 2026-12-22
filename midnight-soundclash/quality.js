// Small reusable contact shadows avoid a second render of the arena.
const shadeCanvas = document.createElement("canvas");
shadeCanvas.width = shadeCanvas.height = 64;
const shadeContext = shadeCanvas.getContext("2d");
const falloff = shadeContext.createRadialGradient(32, 32, 4, 32, 32, 31);
falloff.addColorStop(0, "rgba(6,4,10,.73)");
falloff.addColorStop(1, "rgba(6,4,10,0)");
shadeContext.fillStyle = falloff;
shadeContext.fillRect(0, 0, 64, 64);
const shadeMap = new THREE.CanvasTexture(shadeCanvas);
const shadePlane = new THREE.PlaneGeometry(2.7, 1.8);
const shadeMaterial = new THREE.MeshBasicMaterial({
  map: shadeMap,
  transparent: true,
  depthWrite: false,
});
const facilityLightSpills = new THREE.Group();
scene.add(facilityLightSpills);
// Light spill is baked into a few floor decals. Characters still use world lighting.
for (const [x, z, color] of [
  [-23, -24, 0xe1dac4],
  [23, -24, 0xc4d3cf],
  [-23, 24, 0xc4d3cf],
  [23, 24, 0xe1dac4],
  [0, 0, 0xe6dcc2],
]) {
  const spill = new THREE.Mesh(
    new THREE.PlaneGeometry(23, 23),
    new THREE.MeshBasicMaterial({
      map: shadeMap,
      color,
      alphaMap: null,
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  // Use the radial alpha with a white RGB channel for the emissive decal.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.filter = "brightness(0) invert(1)";
  ctx.drawImage(shadeCanvas, 0, 0);
  spill.material.map = new THREE.CanvasTexture(canvas);
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(x, 0.009, z);
  facilityLightSpills.add(spill);
}
function contactShadow(e, venue = scene) {
  if (!e.shadow) {
    e.shadow = new THREE.Mesh(shadePlane, shadeMaterial);
    e.shadow.rotation.x = -Math.PI / 2;
    venue.add(e.shadow);
  }
  e.shadow.visible = e.mesh.visible && e.alive;
  e.shadow.position.set(e.mesh.position.x, groundAt(e.sx, e.sz, (e.y || 0) + 0.001) + 0.016, e.mesh.position.z);
}

const catalogTiles = {
  dance: { 1: 11, 2: 12, 3: 13, 4: 14, 5: 15 },
  gear: { 1: 0, 2: 1, 3: 2, 4: 3 },
  pickup: {
    heal: 4,
    stun: 5,
    radar: 6,
    wakame: 7,
    armor: 8,
    glasses: 9,
    blind: 10,
  },
};
function moveIcon(kind, id) {
  const tile = catalogTiles[kind]?.[id];
  const element = document.createElement("span");
  if (tile === undefined) return element;
  element.className = "move-mark " + kind;
  element.setAttribute("aria-hidden", "true");
  element.style.backgroundPosition =
    ((tile % 4) * 100) / 3 + "% " + (Math.floor(tile / 4) * 100) / 3 + "%";
  return element;
}
