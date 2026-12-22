/* Shared 1K decal atlas. All artwork is original and generated once at startup. */
function makeVenueAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d");
  const ink = "#202321";
  function line(points, color, width) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  function label(value, x, y, size, color, font = "Arial Black, Arial") {
    ctx.font = "900 " + size + "px " + font;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, 476 - x);
  }
  function disk(x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  function paper(color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    [[16,18],[479,14],[489,205],[452,247],[23,239],[10,113]]
      .forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.fill();
    ctx.fillStyle = "#c7bca1";
    ctx.beginPath();
    ctx.moveTo(452,247); ctx.lineTo(457,209); ctx.lineTo(489,205); ctx.fill();
  }
  const art = [
    () => {
      line([[28,191],[145,61],[375,42],[471,134],[401,213],[90,229]], "#46778a", 36);
      ctx.save();
      ctx.translate(2, 15); ctx.rotate(-.09);
      label("DANCE", 46, 119, 104, "#e3cb72");
      label("OR DIE", 79, 213, 106, "#cc8296");
      ctx.restore();
      line([[70,219],[356,192],[434,175]], "#a7cbb7", 8);
      line([[401,38],[420,69],[457,62]], "#a7cbb7", 6);
    },
    () => {
      paper("#c4aa80");
      ctx.fillStyle = "#a84938"; ctx.fillRect(26,39,446,123);
      label("NO DANCING", 45,125,65,"#efe1bf");
      label("FACILITY RULE 04", 47,203,32,ink,"Courier New");
      line([[299,197],[341,178],[355,205],[405,173]], "#425d67", 9);
    },
    () => {
      paper("#414355");
      disk(377,113,69,"#c97f74"); disk(377,113,42,"#343742");
      disk(377,113,12,"#e5c999");
      label("DJ SWITCHBACK", 36,66,42,"#f2d494");
      label("AFTER HOURS", 36,132,46,"#f1e2c2");
      label("02:00 / LOADING BAY", 37,202,29,"#a9cbc1","Courier New");
    },
    () => {
      paper("#bfa154");
      ctx.save();
      ctx.beginPath(); ctx.rect(22,29,454,49); ctx.clip();
      for (let x = -40; x < 490; x += 65)
        line([[x,83],[x+46,25]],ink,27);
      ctx.restore();
      label("WATCH YOUR STEP", 28,144,47,ink);
      label("CATWALK  /  KEEP CLEAR", 36,200,27,ink,"Courier New");
    },
    () => {
      disk(133,145,92,"#d4c6a3");
      line([[106,116],[82,44],[91,23],[110,35],[132,107]],"#d4c6a3",24);
      line([[148,110],[161,33],[180,28],[192,49],[176,120]],"#d4c6a3",24);
      line([[64,118],[204,118]],ink,15);
      line([[80,115],[94,153],[118,149],[128,116]],ink,15);
      line([[138,117],[151,150],[178,148],[190,117]],ink,15);
      label("PERFECT!!", 219,150,54,"#e3c775");
      line([[224,170],[449,161]],"#ad695d",9);
    },
    () => {
      disk(140,117,71,"#b6c4bf");
      ctx.save(); ctx.beginPath(); ctx.arc(140,117,69,0,Math.PI*2); ctx.clip();
      for (let x=77; x<215; x+=20) line([[x,43],[x-14,191]],"#5c7073",4);
      for (let y=51; y<191; y+=20) line([[69,y],[211,y+7]],"#5c7073",4);
      ctx.restore();
      line([[140,46],[140,23]],"#c3d1c7",5);
      disk(337,58,20,"#dc9d82");
      line([[332,84],[313,146],[361,154],[394,216]],"#dc9d82",11);
      line([[313,146],[276,181],[244,201]],"#dc9d82",11);
      line([[325,108],[279,116],[252,85]],"#dc9d82",11);
      line([[325,108],[369,98],[409,123]],"#dc9d82",11);
      line([[60,62],[41,46]],"#e4cb80",7);
      line([[211,156],[231,170]],"#e4cb80",7);
    },
    () => {
      ctx.fillStyle="#384442";
      ctx.fillRect(15,27,470,200);
      label("SERVICE ACCESS", 29,103,49,"#bfc5ab");
      label("SOUND SYSTEM / BAY 02", 32,177,30,"#d1b777","Courier New");
      line([[31,128],[458,128]],"#76817b",4);
    },
    () => {
      ctx.fillStyle="#353633"; ctx.fillRect(12,12,476,231);
      [132,369].forEach(x => {
        disk(x,128,92,"#77796d"); disk(x,128,82,"#202524");
        disk(x,128,63,"#454b48"); disk(x,128,27,"#262c2b");
      });
      label("MONITOR  /  02", 181,226,18,"#b8ac8d","Courier New");
    },
  ];
  art.forEach((paint, index) => {
    ctx.save();
    const x = (index % 2) * 512;
    const y = Math.floor(index / 2) * 256;
    ctx.translate(x,y);
    paint();
    // Chips cut through the paint, with dry dirt retained around the edges.
    for (let i = 0; i < 450; i++) {
      const px = (i * 173 + i * i * 7) % 500;
      const py = (i * 53 + i * i * 11) % 250;
      ctx.globalCompositeOperation = i % 3 ? "destination-out" : "source-atop";
      ctx.fillStyle = i % 3 ? "rgba(0,0,0,.38)" : "rgba(40,32,20,.24)";
      ctx.fillRect(px,py,1 + i % (py > 211 ? 17 : 7),1 + i % 3);
    }
    ctx.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.encoding = THREE.sRGBEncoding;
  return texture;
}

let venueDecalMaterial;
function dressVenue(group, boxes, perimeter, park = false) {
  venueDecalMaterial ||= new THREE.MeshBasicMaterial({
    map: makeVenueAtlas(), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, opacity: .92,
  });
  const positions = [], uv = [];
  function decal(tile, x, y, z, angle, width, height, flat = false) {
    const left = (tile % 2 * 512 + 2) / 1024;
    const top = 1 - (Math.floor(tile / 2) * 256 + 2) / 1024;
    for (const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
      positions.push(x + (a - .5) * width * Math.cos(angle) - (flat ? (b - .5) * height * Math.sin(angle) : 0), y + (flat ? 0 : (b - .5) * height),
        z - (a - .5) * width * Math.sin(angle) - (flat ? (b - .5) * height * Math.cos(angle) : 0));
      uv.push(left + a * 508 / 1024, top - (1-b) * 252 / 1024);
    }
  }
  if (park) {
    decal(0, 0, .022, -.05, 0, 6.2, 2.8, true);
    decal(2, .85, .54, -7.488, 0, 1.7, .83);
    decal(4, -1.3, .55, -7.488, 0, 2.0, .74);
    decal(5, 11.594, .95, 4.4, -Math.PI/2, 3.2, 1.25);
  } else if (perimeter) {
    decal(0, 0, .022, -8, 0, 5.8, 2.9, true);
    decal(5, 0, .022, 8, Math.PI, 5.1, 2.55, true);
    decal(0, -14, 2.7, -34.985, 0, 8.4, 3);
    decal(5, 13, 2.6, -34.985, 0, 5.4, 2.7);
    decal(2, -16, 2.05, 34.985, Math.PI, 2.9, 1.85);
    decal(2, -12.9, 1.85, 34.985, Math.PI, 1.9, 1.17);
    decal(1, 34.985, 2.25, 14, -Math.PI/2, 3.25, 1.7);
    decal(6, -34.985, 2.2, 13.5, Math.PI/2, 4, 1.6);
  } else {
    for (const {x,z,w,d,h,wall,m} of boxes) {
      if (wall || m) continue;
      if (x === 0 && z === 0) {
        decal(7, 0, 1.32, d / 2 + .012, 0, 3.5, 1.55);
        decal(3, 0, 2.9, d / 2 + .012, 0, 2.5, 1.14);
        decal(3, 0, 2.9, -d / 2 - .012, Math.PI, 2.5, 1.14);
        continue;
      }
      if (h < 2.6 || w < .9) continue;
      const index = Math.abs(Math.round(x * 43) + Math.round(z * 19));
      if (index % 5 === 0) continue;
      const wide = w > d;
      const side = index % 2 ? 1 : -1;
      const width = Math.min(wide ? w : d, 3.6);
      const tile = x < -5 ? (index % 3 === 0 ? 0 : 4) :
        z > 7 ? 2 : index % 3 === 0 ? 1 : 6;
      decal(tile, x + (wide ? 0 : side * (w / 2 + .012)), h * .57,
        z + (wide ? side * (d / 2 + .012) : 0),
        wide ? (side > 0 ? 0 : Math.PI) : side * Math.PI / 2,
        width * .87, Math.min(h * .54, width * .48));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  // Each batch owns its geometry. Share the atlas texture across rounds.
  const mesh = new THREE.Mesh(geometry, venueDecalMaterial.clone());
  mesh.name = "venue-decals";
  mesh.renderOrder = 2;
  group.add(mesh);
}
