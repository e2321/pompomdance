// Node 18+; TLS may terminate at the hosting provider reverse proxy.
const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const { WebSocketServer } = require("./ws");
const root = path.resolve(__dirname, "../game");
const port = Number(process.env.PORT) || 8787;
const origins = (process.env.ALLOWED_ORIGINS || "").split(",").filter(Boolean);
const rooms = new Map();
let nextId = 1;
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname === "/healthz") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("ok");
    return;
  }
  const file = path.resolve(
    root,
    "." + (pathname === "/" ? "/index.html" : pathname),
  );
  if (
    !file.startsWith(root + path.sep) ||
    !fs.existsSync(file) ||
    !fs.statSync(file).isFile()
  ) {
    res.writeHead(404);
    return res.end();
  }
  const types = {
    ".js": "application/javascript",
    ".html": "text/html",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".jpg": "image/jpeg",
    ".webm": "video/webm",
  };
  res.writeHead(200, {
    "Content-Type":
      (types[path.extname(file)] || "application/octet-stream") +
      ([".jpg", ".webm"].includes(path.extname(file)) ? "" : "; charset=utf-8"),
  });
  fs.createReadStream(file).pipe(res);
});
const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 32768,
  perMessageDeflate: false,
});
server.on("upgrade", (req, socket, head) => {
  const origin = req.headers.origin;
  if (
    req.url != "/match" ||
    !(
      origins.includes(origin) ||
      ["http://localhost:" + port, "http://127.0.0.1:" + port].includes(origin)
    ) ||
    wss.clients.size >= 256
  ) {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws));
});
function send(ws, data) {
  if (ws.readyState === 1 && ws.bufferedAmount < 131072)
    ws.send(JSON.stringify(data));
}
function broadcast(room, msg) {
  for (const client of room.players) send(client, msg);
}
function roster(room) {
  return room.players.map((p) => ({ id: p.id, ...p.loadout }));
}
function lobby(room) {
  broadcast(room, {
    op: "lobby",
    players: roster(room),
    remaining: Math.max(0, Math.ceil((room.end - Date.now()) / 1000)),
    quick: room.quick,
    size: room.size,
    map: room.map,
    duration: room.duration,
  });
}
function start(room) {
  if (!room || room.playing || !room.players.length) return;
  room.playing = true;
  broadcast(room, { op: "start", players: roster(room), size: room.size, map: room.map, duration: room.duration });
}
function remove(ws) {
  const room = ws.room;
  if (!room) return;
  const host = room.players[0] === ws;
  room.players = room.players.filter((p) => p !== ws);
  ws.room = null;
  if (!room.players.length) {
    rooms.delete(room.key);
    return;
  }
  if (room.playing && host) {
    for (const p of room.players) {
      p.room = null;
      send(p, { op: "closed" });
    }
    rooms.delete(room.key);
  } else if (room.playing) broadcast(room, { op: "left", id: ws.id });
  else lobby(room);
}
function allowedLoadout(m, version) {
  const danceCount = version >= 4 ? (m.team === "D" ? 1 : 0) : 2;
  return (
    ["D", "K"].includes(m.team) &&
    Number.isInteger(m.skin) &&
    m.skin >= 0 &&
    m.skin <= 3 &&
    Array.isArray(m.dances) &&
    m.dances.length === danceCount &&
    new Set(m.dances).size === danceCount &&
    m.dances.every((i) => (version === 5 ? [1,2,4,5] : [1,2,3,4,5]).includes(i)) &&
    [0, 1, 2, 3, 4].includes(m.gear)
  );
}
function enter(ws, m) {
  const version = m.version ?? 1;
  if (![1, 2, 3, 4, 5].includes(version)) return send(ws, { op: "error", reason: "version" });
  if (ws.room || !allowedLoadout(m, version) || !["quick", "private"].includes(m.mode))
    return;
  const quick = m.mode === "quick",
    name = String(m.name || "")
      .normalize("NFKC")
      .trim()
      .toLowerCase();
  if (!quick && !/^[\p{L}\p{N} _-]{1,24}$/u.test(name))
    return send(ws, { op: "error", reason: "name" });
  const size = version === 5 && [1,2,3].includes(m.size) ? m.size : 2;
  const map = version === 5 && ["facility","park","random"].includes(m.map) ? m.map : "facility";
  const space = (r) =>
    !r.playing &&
    r.players.length < r.size * 2 &&
    r.players.filter((p) => p.loadout.team === m.team).length < r.size;
  const candidates = [...rooms.values()].filter((r) => r.quick && r.version === version && r.size === size && r.map === map && space(r));
  let room = quick
    ? candidates[Math.floor(Math.random() * candidates.length)]
    : rooms.get("p/" + version + "/" + name);
  if (room && !space(room)) return send(ws, { op: "error", reason: "full" });
  if (!room) {
    room = {
      key: quick ? "q/" + ws.id : "p/" + version + "/" + name,
      version,
      size,
      map,
      duration:0,
      quick,
      end: Date.now() + 20000,
      players: [],
      playing: false,
    };
    rooms.set(room.key, room);
  }
  ws.loadout = { team: m.team, skin: m.skin, dances: m.dances, gear: m.gear };
  ws.room = room;
  room.players.push(ws);
  lobby(room);
  if (quick && room.players.length === room.size * 2) start(room);
}
wss.on("connection", (ws) => {
  ws.id = nextId++;
  ws.alive = true;
  ws.on("pong", () => (ws.alive = true));
  send(ws, { op: "id", id: ws.id, version: 2, musicVersion: 3, matchVersion: 4, matchVersions: [4,5], roomRules: true });
  let count = 0,
    epoch = Date.now();
  ws.on("message", (raw) => {
    if (Date.now() - epoch >= 1000) {
      count = 0;
      epoch = Date.now();
    }
    if (++count > 100) return ws.close(1008);
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return ws.close(1007);
    }
    if (!m || typeof m !== "object") return;
    if (m.op === "enter") return enter(ws, m);
    const r = ws.room;
    if (!r) return;
    const host = r.players[0];
    if (m.op === "rules" && ws === host && !r.quick && !r.playing && r.version === 5) {
      if (![1,2,3].includes(m.size) || !["facility","park","random"].includes(m.map) ||
          ![0,60,120,180].includes(m.duration) ||
          ["D","K"].some(team => r.players.filter(p => p.loadout.team === team).length > m.size))
        return lobby(r);
      Object.assign(r,{size:m.size,map:m.map,duration:m.duration});
      return lobby(r);
    }
    if (m.op === "start" && ws === host && !r.quick) return start(r);
    if (
      m.op !== "packet" ||
      !r.playing ||
      !m.data ||
      typeof m.data !== "object"
    )
      return;
    if (ws === host) {
      if (!["start", "S", "say", "impact", "end"].includes(m.data.t)) return;
      for (const p of r.players)
        if (p !== ws && (!m.to || m.to === p.id))
          send(p, { op: "packet", from: ws.id, data: m.data });
    } else if (["i", "a", "fire", "dance", "r", "jump", "beat", "super"].includes(m.data.t))
      send(host, { op: "packet", from: ws.id, data: m.data });
  });
  ws.on("close", () => remove(ws));
  ws.on("error", () => ws.terminate());
});
setInterval(() => {
  for (const r of rooms.values())
    if (r.quick && !r.playing) {
      if (Date.now() >= r.end) start(r);
      else lobby(r);
    }
}, 250);
setInterval(() => {
  for (const p of wss.clients) {
    if (!p.alive) {
      p.terminate();
      continue;
    }
    p.alive = false;
    p.ping();
  }
}, 30000);
server.listen(port, process.env.HOST || "127.0.0.1", () =>
  console.log("Dance or Die http://127.0.0.1:" + port),
);
