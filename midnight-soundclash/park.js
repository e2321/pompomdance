const MAP_IDS = ["facility", "park"];
let arena = "facility", teamSize = 2, arenaLimit = 34;
const matchOptions = { map: "facility", size: 2 };
const parkGroup = new THREE.Group();
let grassMap;
function parkGrass() {
  if (grassMap) return grassMap;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 128;
  const ctx = tile.getContext("2d");
  ctx.fillStyle = "#7b805e";
  ctx.fillRect(0,0,128,128);
  for (let i=0;i<5800;i++) {
    const x = (i * 71 + (i*i >>> 5)) % 128, y = (i * 83 + (i*i >>> 6)) % 128;
    ctx.fillStyle = ["#76754f","#92906a","#686e48","#b2a078"][i%4];
    ctx.globalAlpha = .23;
    ctx.fillRect(x,y,1+i%3,1+i%2);
  }
  grassMap = new THREE.CanvasTexture(tile);
  grassMap.encoding = THREE.sRGBEncoding;
  grassMap.wrapS = grassMap.wrapT = THREE.RepeatWrapping;
  grassMap.repeat.set(44,44);
  return grassMap;
}
let parkLimits = 0;
function arenaSelection(map, size) {
  arena = MAP_IDS.includes(map) ? map : "facility";
  teamSize = [1, 2, 3].includes(size) ? size : 2;
  arenaLimit = arena === "park" ? [0, 21.5, 28.5, 34][teamSize] : 34;
  statG.visible = arena === "facility";
  parkGroup.visible = arena === "park";
  floor.visible = arena === "facility";
  wetPlane.visible = floor.visible;
  hallOverlay.visible = floor.visible;
  facilityLightSpills.visible = floor.visible;
  scene.background.setHex(arena === "park" ? 0xbba190 : 0x202425);
  scene.fog.color.copy(scene.background);
  scene.fog.near = arena === "park" ? 22 : facilityFogNear;
  scene.fog.far = arena === "park" ? 115 : facilityFogFar;
  boxes.splice(0, boxes.length, ...(arena === "facility" ? facilityBounds : []));
}

function buildPark() {
  if (!parkGroup.parent) scene.add(parkGroup);
  if (parkLimits === arenaLimit) {
    boxes.push(...parkGroup.userData.colliders);
    return;
  }
  for (const child of parkGroup.children) {
    child.geometry?.dispose();
    child.material?.dispose();
  }
  parkGroup.clear();
  parkLimits = arenaLimit;
  const colliders = [];
  const batches = new Map();
  const half = arenaLimit + 1;
  function feature(shape, color, x, y, z, w, h, d) {
    const key = shape + "/" + color;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push([x,y,z,w,h,d]);
  }
  const cuboid = (...args) => feature("box",...args);
  function solid(color,x,z,w,d,h) {
    cuboid(color,x,h/2,z,w,h,d);
    colliders.push({x,z,w,d,h,wall:false,m:false});
  }

  cuboid(0x74855e,0,-.16,0,102,.30,102);
  cuboid(0xa4917d,0,-.025,0,7,.05,half*2);
  cuboid(0x918e7e,0,-.027,0,half*2,.05,5.4);
  cuboid(0xb0a182,0,-.023,0,16,.055,13);
  for (const side of [-1,1]) {
    cuboid(0x9ca071,side*half,-.008,0,.13,.03,half*2);
    cuboid(0x9ca071,0,-.008,side*half,half*2,.03,.13);
    for (let i=0;i<5;i++) {
      const x=side*(7.6+i*3.6), z=side*(13+i%3*3.6);
      if (Math.max(Math.abs(x),Math.abs(z))>half-1) continue;
      feature("post",0x4b372d,x,1.9,z,.38,3.8,.38);
      colliders.push({x,z,w:.5,d:.5,h:3.8,wall:false,m:false});
      feature("tree",i%2 ? 0x596f42 : 0x727d4e,x,3.8,z,3.9,3.2,3.5);
      feature("tree",0x7b8050,x+.8,4.5,z-.7,2.8,2.85,3.0);
      feature("tree",0x657650,x-1.4,.32,z+1.2,1.6,.8,1.2);
    }
    for (const z of [-half+2, -half*.57, half*.57, half-2]) {
      const x=side*4.25;
      feature("post",0x393a3c,x,1.65,z,.13,3.3,.13);
      cuboid(0xe7cd94,x,3.3,z,.38,.20,.38);
      cuboid(0x474344,x,3.43,z,.58,.11,.58);
    }
    for (const z of [-8,8]) {
      const x=side*10;
      solid(0x694a34,x,z,2.7,.84,.49);
      cuboid(0x9d7350,x,.72,z+.31,2.7,.47,.15);
    }
    solid(0x34383d,side*3.5,-9.5,1,1.06,1.65);
    for (const y of [.75,1.24]) cuboid(0x52595a,side*3.5,y,-8.961,.57,.37,.018);
    solid(0x89937c,side*13,4.4,2.8,5.6,1.65);
  }
  // Fountain basin, stage with a stepped approach, and a timber pavilion.
  solid(0xaaa095,0,10,5.2,4.4,.49);
  cuboid(0x58969a,0,.50,10,4.7,.041,3.9);
  feature("post",0x737b75,0,.86,10,.66,1.1,.66);
  feature("post",0x8bbfc0,0,1.5,10,.10,1.25,.10);
  solid(0x776354,0,-9.5,6,4,1.0);
  solid(0x997e60,0,-7.05,3,.9,.44);
  solid(0xb19a81,0,-6.18,3,.84,.22);
  for (const x of [-17,-12]) for (const z of [-10,-5]) {
    solid(0x65534c,x,z,.42,.42,3.6);
  }
  feature("roof",0x865f49,-14.5,4.0,-7.5,6.5,1.5,6.5);
  for (const side of [-1,1])
    for (const offset of [-12,0,12]) {
      const x=side*(half-1.5);
      solid(0x6e7258,x,offset,.74,5,.67);
    }

  const paint = new THREE.Object3D();
  for (const [kind, entries] of batches) {
    const [shape, color] = kind.split("/");
    const geometry = shape === "box" ? new THREE.BoxGeometry(1,1,1) :
      shape === "tree" ? new THREE.IcosahedronGeometry(.5,1) :
      shape === "roof" ? new THREE.ConeGeometry(.71,1,4) : new THREE.CylinderGeometry(.5,.5,1,8);
    const material = new THREE.MeshLambertMaterial({color:Number(color), flatShading:true, map:Number(color)===0x74855e ? parkGrass() : null});
    const mesh = new THREE.InstancedMesh(geometry,material,entries.length);
    entries.forEach(([x,y,z,w,h,d],i)=>{
      paint.position.set(x,y,z);
      paint.scale.set(w,h,d);
      paint.rotation.y = shape === "roof" ? Math.PI / 4 : 0;
      paint.updateMatrix();
      mesh.setMatrixAt(i,paint.matrix);
    });
    mesh.frustumCulled = false;
    parkGroup.add(mesh);
  }
  const shadowGeometry = new THREE.PlaneGeometry(1,1);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: shadeMap, transparent: true, opacity: .42, depthWrite: false,
  });
  const shadows = new THREE.InstancedMesh(shadowGeometry,shadowMaterial,colliders.length);
  for (const [i,part] of colliders.entries()) {
    paint.position.set(part.x + part.h * .32,.016,part.z + part.h * .24);
    paint.rotation.set(-Math.PI / 2,0,0);
    paint.scale.set(part.w + part.h * 1.05,part.d + part.h * .8,1);
    paint.updateMatrix();
    shadows.setMatrixAt(i,paint.matrix);
  }
  shadows.renderOrder = -1;
  shadows.frustumCulled = false;
  parkGroup.add(shadows);
  const sunlight = new THREE.DirectionalLight(0xffc299,.65);
  sunlight.position.set(-30,32,-15);
  parkGroup.add(sunlight);
  dressVenue(parkGroup,[{x:0,z:-9.5,w:6,d:4,h:1,wall:false,m:false}],false,true);
  parkGroup.userData.colliders = colliders;
  boxes.push(...colliders);
}
