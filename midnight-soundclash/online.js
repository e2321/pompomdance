let socket = null,
  matchConnect = null,
  roomReported = false,
  invitedName = "";
function invitation(params) {
  if (typeof params?.roomName !== "string") return;
  toTitle();
  invitedName = params.roomName;
  chooseRole("private");
}
function portalRoom(roomId, joinable, quick) {
  if (!sdk) return;
  try {
    sdk.game.updateRoom({
      roomId,
      isJoinable: joinable,
      inviteParams: quick ? {} : { roomName: roomId },
    });
    roomReported = true;
    if (joinable && !quick) sdk.game.showInviteButton({ roomName: roomId });
    else sdk.game.hideInviteButton();
  } catch {}
}
function disconnectMatch() {
  matchConnect?.abort();
  matchConnect = null;
  if (sdk && roomReported) {
    sdk.game.hideInviteButton();
    sdk.game.leftRoom();
    roomReported = false;
  }
  const s = socket;
  socket = null;
  if (s) s.close();
  Object.assign(net, {
    on: false,
    host: false,
    client: false,
    g: null,
    conn: null,
    conns: [],
    off: null,
    jitter: 0,
    lastSnap: null,
    lastArrival: null,
    sq: 0,
  });
}
function onlineMenu() {
  if (matchMode === "private" && invitedName) {
    const name = invitedName;
    invitedName = "";
    return joinMatch(name);
  }
  const quick = matchMode === "quick",
    s = desk(
      quick
        ? tr("ランダムマッチ", "Random match")
        : tr("プライベートマッチ", "Private match"),
    );
  const field = document.createElement("input");
  if (!quick) {
    field.placeholder = tr("ルーム名", "Room name");
    field.maxLength = 24;
    s.append(field);
  }
  btn(s, tr("参加する", "Join"), () => joinMatch(field.value));
  back(s);
}
function lobbyRules(panel, room, editable, save) {
  const options = document.createElement("div");
  options.className = "room-rules";
  const fields = [
    [tr("人数","Team size"),"size",room.size || 2,[[1,"1v1"],[2,"2v2"],[3,"3v3"]]],
    [tr("マップ","Map"),"map",room.map || "facility",[
      ["facility",tr("廃施設","Facility")],["park","PARK"],["random",tr("ランダム","Random")]]],
    [tr("制限時間","Time limit"),"duration",room.duration || 0,[
      [0,tr("標準","Default")],[60,"1:00"],[120,"2:00"],[180,"3:00"]]],
  ];
  const controls = {};
  for (const [title,key,current,values] of fields) {
    const label = document.createElement("label");
    label.textContent = title;
    const control = controls[key] = document.createElement("select");
    control.name = key;
    control.disabled = !editable;
    for (const [value,text] of values) {
      const option = new Option(text,value,false,value === current);
      if (key === "size") option.disabled = ["K","D"].some(team =>
        room.players.filter(player => player.team === team).length > value);
      control.add(option);
    }
    label.append(control);
    options.append(label);
  }
  const apply = () => save({
    size:Number(controls.size.value),map:controls.map.value,duration:Number(controls.duration.value),
  });
  Object.values(controls).forEach(control => control.onchange = apply);
  panel.append(options);
}

async function joinMatch(name) {
  disconnectMatch();
  const endpoint =
    window.DOD_MATCH_URL ||
    (["localhost", "127.0.0.1"].includes(location.hostname)
      ? "ws://" + location.host + "/match"
      : null);
  function failure(reason) {
    disconnectMatch();
    state = "menu";
    const s = desk(tr("接続できません", "Room unavailable"), reason);
    back(s);
  }
  if (!endpoint)
    return failure(
      tr(
        "対戦サーバーの設定が必要です。",
        "The operator must configure the match server.",
      ),
    );
  const remote = endpoint.startsWith("wss://");
  const s = desk(tr("接続中", "Connecting"), remote
    ? tr("サーバーが休止中の場合、起動まで1分ほどかかります。", "A sleeping match server may take about a minute to start.")
    : "");
  back(s);
  if (remote) {
    const controller = new AbortController();
    matchConnect = controller;
    const timeout = setTimeout(() => controller.abort(), 90000);
    try {
      const health = new URL("/healthz", endpoint);
      health.protocol = "https:";
      await fetch(health, { mode: "no-cors", cache: "no-store", signal: controller.signal });
    } catch {
      if (matchConnect === controller)
        failure(tr("対戦サーバーの起動を待ってから、もう一度お試しください。", "Wait for the match server to start, then try again."));
      return;
    } finally {
      clearTimeout(timeout);
    }
    if (matchConnect !== controller) return;
    matchConnect = null;
  }
  let id, ws, version, editableRules;
  try {
    ws = new WebSocket(endpoint);
  } catch {
    return failure(tr("接続先を確認してください", "Check the server address"));
  }
  socket = ws;
  const send = (m) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(m));
    },
    packet = (to, data) => send({ op: "packet", to, data });
  ws.onclose = () => {
    if (socket === ws) {
      if (P) toTitle();
      failure(tr("接続が終了しました", "Connection closed"));
    }
  };
  ws.onmessage = (ev) => {
    if (socket !== ws) return;
    const m = JSON.parse(ev.data);
    if (m.op === "id") {
      version = m.matchVersions?.includes(5) ? 5 : m.matchVersion;
      if (![4,5].includes(version) || (version === 4 && (matchOptions.size !== 2 || matchOptions.map !== "facility")))
        return failure(tr("対戦サーバーを更新してください。", "The match server needs an update."));
      id = m.id;
      editableRules = version === 5 && m.roomRules === true;
      send({ op: "enter", mode: matchMode, name, version, ...matchOptions, ...chosenKit });
    }
    if (m.op === "error" || m.op === "closed") {
      if (P) toTitle();
      return failure(
        m.reason === "name"
          ? tr(
              "ルーム名は1〜24文字で入力してください",
              "Enter a room name of 1–24 letters or numbers",
            )
          : tr("ルームが終了したか満員です", "Room closed or role full"),
      );
    }
    if (m.op === "lobby") {
      if (!m.quick) portalRoom(name, m.players.length < (m.size || 2) * 2, false);
      const room = desk(
        m.quick ? tr("ランダムマッチ", "Random match") : name,
        m.players.length +
          " / " + (m.size || 2) * 2 + "　" +
          (m.quick ? 20 - m.remaining + "s / 20s" : ""),
      );
      if (!m.quick && editableRules) lobbyRules(room,m,m.players[0].id === id,rules => send({op:"rules",...rules}));
      if (!m.quick && m.players[0].id === id)
        btn(room, tr("試合開始", "Start match"), () => send({ op: "start" }));
      back(room);
    }
    if (m.op === "start") {
      portalRoom(
        matchMode === "quick" ? "quick-" + m.players[0].id : name,
        false,
        matchMode === "quick",
      );
      const host = id === m.players[0].id;
      net.on = true;
      net.host = host;
      net.client = !host;
      net.g = {
        emit: (_, v) => packet(null, v),
        presence: (v) => {
          if (v.S || v.i) packet(null, v.S || v.i);
        },
      };
      net.conn = { open: true, send: (v) => packet(null, v) };
      if (host) {
        const hs = m.players.map((p, i) => {
          const conn =
            p.id === id
              ? null
              : { open: true, id: p.id, send: (v) => packet(p.id, v) };
          if (conn) net.conns.push(conn);
          return { team: p.team, kit: p, name: p.team + " " + (i + 1), conn };
        });
        startGame(null, hs, true, {map:m.map || "facility",size:m.size || 2,duration:m.duration});
      }
    }
    if (m.op === "left") {
      const c = net.conns.find((x) => x.id === m.id);
      if (c) {
        c.ent.human = false;
        c.ent.conn = null;
        net.conns = net.conns.filter((x) => x !== c);
      }
    }
    if (m.op !== "packet") return;
    const v = m.data;
    if (net.client) {
      if (!validHostPacket(v)) return;
      if (v.t === "start")
        netStart(v);
      else if (P && v.t === "S" && v.e.length === ents.length) {
        applySnap(v);
        updateDanceAudio(state === "play" && intro <= 0 && !document.hidden);
      }
      else if (P && v.t === "say") say(v.s, v.d, true);
      else if (P && v.t === "impact") feedback(P, v.text);
      else if (P && v.t === "end") {
        P.win = v.w;
        P.why = v.why;
        showEnd();
      }
      return;
    }
    const e = net.conns.find((c) => c.id === m.from)?.ent;
    if (!e || !e.alive || e.insane || state !== "play" || intro > 0) return;
    if (v.t === "i") {
      for (const k of ["f", "s", "yaw", "pitch"])
        if (!Number.isFinite(v[k])) return;
      e.inp = {
        ...v,
        f: clamp(v.f, -1, 1),
        s: clamp(v.s, -1, 1),
        pitch: clamp(v.pitch, -1.3, 1.3),
        md: 0,
      };
    }
    if (v.t === "beat" && e.team === "D" && e.dance && !e.heal &&
        e.stun <= 0 && e.act <= 0 && Number.isSafeInteger(v.seq) &&
        v.seq > (e.lastSeq || 0) && [1, 2].includes(v.quality) &&
        Number.isSafeInteger(v.combo) && v.combo > 0 && e.danceT >= 0.25 &&
        e.t - (e.lastBeat ?? -10) >= rhythmInterval(e.dance) * 0.6) {
      e.combo = Math.min(v.combo, 999);
      e.lastSeq = v.seq;
      e.lastBeat = e.t;
      scoreBeat(e, v.quality);
    }
    if (v.t === "a") useAbility(e);
    if (v.t === "jump") jump(e);
    if (v.t === "super") activateSuper(e, v.dance);
    if (v.t === "dance" && e.team === "D" && e.act <= 0 && e.stun <= 0) {
      if (v.n === 0) {
        endDance(e);
      } else if (e.kit.dances.includes(v.n) && e.stam >= CFG.minStart)
        startDance(e, v.n);
    }
    if (v.t === "r" && e.team === "K" && e.rel <= 0 && e.ammo < CFG.mag)
      e.rel = reloadTime(e);
    if (
      v.t === "fire" &&
      e.team === "K" &&
      [v.dx, v.dy, v.dz].every(Number.isFinite) &&
      Math.abs(Math.hypot(v.dx, v.dy, v.dz) - 1) < 0.02
    )
      fire(e, v.dx, v.dy, v.dz);
  };
}
