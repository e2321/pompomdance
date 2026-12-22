const skins = ["Original", "Citrus", "Orchid", "Mint"],
  prices = [0, 10, 20, 30],
  colors = [0, 0xffad35, 0xaf78ff, 0x54ffd1];
const styles = [
  null,
  ["横揺れ", "Side sway", "大きく回避 · 拍は遅め", "Wide dodge · slow beat"],
  [
    "科目三",
    "Kemusan",
    "前後ステップ · 横回避は小さい",
    "Quick forward/back steps · narrow side dodge",
  ],
  [
    "ラッシュ",
    "Rush",
    "斜めに切り返す · 激しく消耗",
    "Sharp diagonal steps · high stamina cost",
  ],
  [
    "ブレイクダンス",
    "Breaking",
    "低い姿勢で回転 · SpaceとShiftも使用 · 2拍に1回攻撃",
    "Low spins · Space and Shift · attacks every two beats",
  ],
  [
    "ムーンウォーク",
    "Moonwalk",
    "後方へ滑る · 遠距離で正気度を削る",
    "Slides backward · stronger at long range",
  ],
];
const gearNames = [
  null,
  [
    "イヤーマフ",
    "Ear defenders",
    "遠距離の被害減 · 近距離に弱い",
    "Resists distant beats · weak up close",
  ],
  [
    "サングラス",
    "Shades",
    "PERFECTに強い · GOODに弱い",
    "Resists PERFECT · vulnerable to GOOD",
  ],
  [
    "お守り",
    "Charm",
    "正気度35未満で防御 · 平常時は被害増",
    "Protection below 35 sanity · fragile above",
  ],
  [
    "コーヒー",
    "Coffee",
    "連射が速い",
    "Faster shots",
  ],
];
CFG.dances.push(
  {
    A: 2.85,
    w: 5.4,
    drain: 8,
    cost: 14,
    move: 0.66,
    beat: 0.53,
    n: "Breaking",
  },
  { A: 1.9, w: 3, drain: 5, cost: 9, move: 1.12, beat: 0.72, n: "Moonwalk" },
);
for (const [dance, clip] of Object.entries(danceClips))
  CFG.dances[dance].beat = 60 * clip.stride / clip.bpm;
const drawPool = (a, n) => {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b.slice(0, n);
};
let chosenKit,
  matchMode = "cpu";
const danceName = (n) => tr(...styles[n].slice(0, 2));
const reloadTime = () => CFG.reload;
function autoKit(team) {
  return {
    team,
    skin: 0,
    dances: team === "D" ? drawPool([1, 2, 4, 5], 1) : [],
    gear: team === "K" ? drawPool([1, 2, 3, 4], 1)[0] : 0,
  };
}
function equip(e, k) {
  e.kit = k || autoKit(e.team);
  if (colors[e.kit.skin]) {
    if (e.team === "K") e.mesh.userData.m.color.setHex(0x222327).lerp(new THREE.Color(colors[e.kit.skin]), .14);
    else e.mesh.userData.m.color.setHex(colors[e.kit.skin]);
  }
}
const words = {
  "キラー全員が踊り出した!": "Every killer lost their mind!",
  ダンサーは全滅した: "All dancers went down",
  "時間切れ — ダンサーの勝利": "Time up — dancers survive",
  "キラーの視界で踊れ!": "Dance where the killer can see you!",
  "ダンサーを撃て!": "Find the dancers!",
  正気度: "Sanity",
  キラー: "Killer",
  ダンサー: "Dancer",
  "危険　踊りが見えている": "Exposed to dance",
  を探せ: " hunt",
  再装填: "Reload",
  残弾: "Ammo",
  蘇生: "Revive",
  可: "Ready",
  防御: "Guard",
  最大コンボ: "Best combo",
  残り: "Remaining",
  命中: "Hits",
};
Object.assign(words, {
  "ダウン　味方を観戦中": "Down · spectating",
  "正気度 0　蘇生待ち": "Sanity 0 · awaiting revive",
  スタン中: "Stunned",
  蘇生中: "Reviving",
  "ダンスが止まらない!!": "Cannot stop dancing!",
  "が発狂!": " lost their mind!",
  "ダンサーが復活!": "Dancer revived!",
  "キラーが正気に戻った!": "Killer regained sanity!",
  近くに蘇生できる味方がいません: "No teammate in revive range",
  "残り30秒　キラーのレーダー作動！": "30 seconds · killer radar online",
  "スタミナ切れ!足が重い…": "Exhausted · movement slowed",
  "を撃破!": " down!",
  "ダウン…": "Down",
  " を入手!": " acquired",
  回復: " healed",
  消耗なし: "Free steps",
  鈍足: "Slowed",
  "実行中…": "In progress",
  クールタイム: "Cooldown",
  秒: "s",
  スタン: "Stun",
  レーダー: "Radar",
  サングラス: "Shades",
  アーマー: "Armor",
  ワカメ: "Seaweed",
});
function localize(s) {
  s = String(s ?? "");
  if (profile.lang === "en")
    for (const [a, b] of Object.entries(words).sort(
      (a, b) => b[0].length - a[0].length,
    ))
      s = s.replaceAll(a, b);
  return s;
}
function btn(root, label, act) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.onpointerenter = () => snd(530,.045,"sine",.035);
  b.onclick = event => {
    audio();
    snd(680,.07,"triangle",.055);
    act(event);
  };
  root.append(b);
  return b;
}
function desk(title, lead = "") {
  show("desk");
  snd(280,.09,"sine",.04,130);
  $("desk").classList.remove("hide");
  const s = $("sheet");
  s.replaceChildren();
  const h = document.createElement("h2");
  h.textContent = title;
  s.append(h);
  if (lead) {
    const p = document.createElement("p");
    p.textContent = lead;
    s.append(p);
  }
  return s;
}
function buildChoiceCard(card, art, title, desc, tag) {
  card.classList.add("select-card");
  const tagNode = document.createElement("span");
  tagNode.className = "card-tag";
  tagNode.textContent = tag;
  const caption = document.createElement("span");
  caption.className = "card-caption";
  const name = document.createElement("strong");
  name.textContent = title;
  const summary = document.createElement("span");
  summary.className = "card-desc";
  summary.textContent = desc;
  caption.append(name, summary);
  art.setAttribute("aria-hidden", "true");
  card.replaceChildren(tagNode, art, caption);
}
function menuCard(root, title, description, select) {
  const card = btn(root, "", select);
  const art = document.createElement("span");
  art.className = "menu-placeholder";
  art.textContent = tr("準備中", "Coming soon");
  buildChoiceCard(card, art, title, description, "");
}
function menuChoices(panel) {
  const grid = document.createElement("div");
  grid.className = "menu-choices";
  panel.append(grid);
  return grid;
}
const back = (s) => btn(s, tr("戻る", "Back"), toTitle);
function home() {
  show("s-mode");
  document.documentElement.lang = profile.lang;
  const m = $("modes"),
    x = $("extras");
  m.replaceChildren();
  x.replaceChildren();
  const modes = [
    ["cpu", "CPU 対戦", "CPU match", "練習対戦", "Solo match"],
    ["match", "マッチ", "Match", "ランダム・プライベート", "Random or private"],
    ["ladder", "CPU連戦", "CPU Ladder", "ステージ攻略", "Stage challenge"],
  ];
  modes.forEach(([mode, j, en, desc, sub]) =>
    menuCard(m, tr(j, en), tr(desc, sub),
      mode === "match" ? matchMenu : () => chooseRole(mode)),
  );
  btn(x, tr("スキン", "Skins") + " · " + profile.coins, shop);
  btn(x, profile.lang === "ja" ? "English" : "日本語", () => {
    profile.lang = profile.lang === "ja" ? "en" : "ja";
    saveProfile();
    home();
  });
  btn(x, tr("設定", "Settings"), settings);
  btn(x, tr("チュートリアル", "Tutorial"), tutorialInvite);
  const pauseAudio = $("pause-audio");
  pauseAudio.replaceChildren();
  const audioTitle = document.createElement("summary");
  audioTitle.textContent = tr("音量", "Volume");
  pauseAudio.append(audioTitle);
  volumeSettings(pauseAudio);
  $("resume").textContent = tr("再開", "Resume");
  $("quit").textContent = $("b-title").textContent = tr("タイトル", "Title");
}
function matchMenu() {
  const panel = desk(tr("マッチ", "Match"));
  const grid = menuChoices(panel);
  menuCard(grid, tr("ランダムマッチ", "Random match"), tr("対戦相手を探す", "Find opponents"), () => chooseRole("quick"));
  menuCard(grid, tr("プライベートマッチ", "Private match"), tr("ルームで対戦", "Play in a room"), () => chooseRole("private"));
  back(panel);
}
function itemGuide(returnTo) {
  const panel = desk(
    tr("現地アイテム", "Facility items"),
    tr(
      "キラーは専用アイテムを拾える。ダンサーはエナドリで最大スタミナを増やせる。",
      "Killers collect their own pickups. Dancers collect energy drinks to raise max stamina.",
    ),
  );
  const labels = {
    heal: tr(
      "強化クリスタル · 最大正気度アップ",
      "Upgrade crystal · raises max sanity",
    ),
    radar: tr(
      "レーダー · キラーにダンサーの位置を表示",
      "Radar · reveals dancers to the killer",
    ),
    wakame: tr(
      "わかめくんエキス · 一時的に移動速度アップ",
      "Seaweed extract · temporarily boosts movement speed",
    ),
    glasses: tr(
      "ラブリーアイ · 一時的にダンスを防ぐ",
      "Lovely Eyes · temporarily blocks dance damage",
    ),
  };
  for (const [id, text] of Object.entries(labels)) {
    const row = document.createElement("div");
    row.append(moveIcon("pickup", id), text);
    panel.append(row);
  }
  btn(panel, tr("戻る", "Back"), returnTo);
}
function volumeSettings(s) {
  for (const [key, title] of [
    ["music", tr("音楽", "Music")],
    ["effects", tr("効果音・環境音", "Effects and ambience")],
  ]) {
    const label = document.createElement("label");
    label.textContent = title + " ";
    const input = document.createElement("input");
    input.type = "range";
    input.min = 0;
    input.max = 1;
    input.step = 0.05;
    input.value = profile[key];
    input.oninput = () => {
      profile[key] = Number(input.value);
      saveProfile();
      if (AC) soundBus(key === "music");
    };
    label.append(input);
    s.append(label);
  }
}
function settings() {
  const s = desk(tr("設定", "Settings"));
  volumeSettings(s);
  for (const [key, title, factor] of [
    ["sensitivity", tr("通常時の視点感度", "Normal look sensitivity"), 1],
    ["danceSensitivity", tr("ダンス中の視点感度", "Dance look sensitivity"), 0.5],
  ]) {
    const label = document.createElement("label");
    const select = document.createElement("select");
    label.append(title, select);
    const labels = [tr("低", "Low"), tr("中", "Medium"), tr("高", "High")];
    sensitivityLevels.forEach((value, i) => {
      const option = new Option(labels[i], String(value * factor));
      select.add(option);
    });
    select.value = String(profile[key]);
    select.onchange = () => {
      profile[key] = Number(select.value);
      saveProfile();
    };
    s.append(label);
  }
  back(s);
}
function shop() {
  const s = desk(
    tr("衣装室", "Wardrobe"),
    profile.coins +
      " COINS · " +
      tr("試合終了で +5", "Earn +5 per completed match"),
  );
  skins.forEach((n, i) => {
    const owned = profile.owned.includes(i);
    btn(
      s,
      (i === profile.skin ? "◆ " : "") +
        n +
        "   " +
        (owned ? tr("装備", "Equip") : prices[i] + " ◉"),
      () => {
        if (!owned) {
          if (profile.coins < prices[i]) return;
          profile.coins -= prices[i];
          profile.owned.push(i);
        }
        profile.skin = i;
        saveProfile();
        shop();
      },
    ).disabled = !owned && profile.coins < prices[i];
  });
  back(s);
}
function chooseRole(mode) {
  matchMode = mode;
  Object.assign(matchOptions, {map:"facility",size:2});
  const s = desk(tr("ロール選択", "Choose a role"));
  const grid = menuChoices(s);
  menuCard(grid, tr("ダンサー", "Dancer"), tr("視界内で拍を刻む", "Strike a beat in sight"),
    () => mode === "ladder" ? cpuLadderMenu("D") : draft("D"));
  menuCard(grid, tr("キラー", "Killer"), tr("視線を切り狙い撃つ", "Break sight and aim"),
    () => mode === "ladder" ? cpuLadderMenu("K") : draft("K"));
  if (mode !== "ladder") {
    const roster = document.createElement("label");
    const selector = document.createElement("select");
    roster.textContent = tr("対戦人数", "Team size");
    [1,2,3].forEach(size => selector.add(new Option(size + "v" + size, size, false, size === 2)));
    selector.onchange = () => matchOptions.size = Number(selector.value);
    roster.append(selector);
    s.append(roster);
    const mapChoices = menuChoices(s);
    mapChoices.classList.add("arena-choices");
    for (const [id, title, caption] of [
      ["facility",tr("廃施設","Facility"),tr("屋内","Indoor")],
      ["park","PARK",tr("夕暮れの屋外会場","Outdoor evening venue")],
      ["random",tr("ランダム","Random"),""],
    ]) {
      const card = btn(mapChoices,"",() => {
        matchOptions.map = id;
        for (const button of mapChoices.children)
          button.setAttribute("aria-pressed", String(button === card));
      });
      const photo = document.createElement("span");
      photo.className = id === "random" ? "menu-placeholder" : "mode-photo arena-photo";
      if (id !== "random") photo.style.backgroundImage = "url(arena-" + id + ".jpg)";
      buildChoiceCard(card,photo,title,caption,"");
      card.setAttribute("aria-pressed",String(id === matchOptions.map));
    }
  }
  back(s);
}
function draft(team, previousIds, selected = []) {
  const d = team === "D",
    pool = d ? styles : gearNames,
    ids =
      previousIds ||
      (d
        ? drawPool([1, 2, 4, 5], 3)
        : drawPool([1, 2, 3, 4], 2));
  const s = desk(
    tr("開演準備", "Soundcheck"),
    d
      ? tr("この試合で使うダンスを1つ選ぶ", "Choose one dance for this match")
      : tr("装備を1つ選ぶ", "Pick one item"),
  );
  const grid = document.createElement("div");
  grid.className = "draft-cards";
  grid.style.setProperty("--choices", String(ids.length));
  s.append(grid);
  const options = ids.map((i) =>
    btn(grid, "", () => {
      if (selected.includes(i)) selected.splice(selected.indexOf(i), 1);
      else selected.splice(0, 1, i);
      paint();
    }),
  );
  options.forEach((card,j) => {
    card.style.animationDelay = j * 65 + "ms";
    setTimeout(() => {
      if (card.isConnected && !s.closest(".hide")) snd(350+j*75,.055,"triangle",.04);
    }, j * 65);
    if (d) {
      card.onpointerenter = card.onfocus = () => {
        stopPreview();
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
          const video = previewVideo = document.createElement("video");
          video.className = "dance-preview";
          video.muted = true;
          video.playsInline = true;
          video.setAttribute("aria-hidden", "true");
          video.src = "dance-preview-" + ids[j] + ".webm";
          card.querySelector(".card-photo").append(video);
          video.play().catch(() => video.remove());
        }
        previewDance(ids[j]);
      };
      card.onpointerleave = card.onblur = stopPreview;
    }
  });
  const actions = document.createElement("nav");
  actions.className = "draft-actions";
  s.append(actions);
  const go = btn(actions, tr("決定", "Confirm"), () => {
    cue("latch");
    chosenKit = {
      team,
      skin: profile.skin,
      dances: d ? selected.slice() : [],
      gear: d ? 0 : selected[0],
    };
    if (matchMode === "ladder") startCpuStage(team, cpuStageChoice);
    else if (matchMode === "cpu") startGame(team);
    else onlineMenu();
  });
  function paint() {
    ids.forEach((id, j) => {
      const selectedSlot = selected.indexOf(id);
      const tag = selectedSlot >= 0 ? tr("選択中", "SELECTED") : "";
      const card = options[j];
      const art = moveIcon(d ? "dance" : "gear", id);
      art.classList.add("card-photo");
      buildChoiceCard(
        card,
        art,
        tr(...pool[id].slice(0, 2)),
        tr(...pool[id].slice(2)),
        tag,
      );
      if (d) {
        art.style.backgroundImage = "url(still-" + id + ".jpg)";
        art.style.backgroundSize = "cover";
        art.style.backgroundPosition = "center";
        const move = CFG.dances[id];
        const ability = [null,tr("壁抜け回避","Wall dodge"),tr("正気度削り強化","Sanity boost"),
          tr("スーパー状態","Super state"),tr("味方を回復","Team heal"),tr("滑走加速","Faster glide")][id];
        const stats = document.createElement("small");
        stats.className = "move-stats";
        stats.textContent = tr("威力 ", "Power ") + move.drain + tr("　消耗 ", "　Cost ") + move.cost
          + "\n" + tr("難度 ", "Difficulty ") + "●".repeat(id === 4 ? 4 : move.beat < .5 ? 3 : move.beat < .7 ? 2 : 1)
          + "\nSUPER  " + ability;
        card.lastChild.append(stats);
      }
      card.setAttribute("aria-pressed", String(selectedSlot >= 0));
    });
    go.disabled = selected.length !== 1;
  }
  paint();
  btn(actions, tr("現地アイテムを見る", "Facility items"), () =>
    itemGuide(() => draft(team, ids, selected)),
  );
  back(actions);
}
function matchHUD() {
  statusUI(0.1);
  $("signal").textContent = localize($("signal").textContent);
  $("me").innerHTML =
    localize($("me").innerHTML) +
    (P.team === "K" ? "　" + tr(...gearNames[P.kit.gear].slice(0, 2)) : "");
  const panel = $("me");
  if (P.team === "D") {
    const slot = panel.querySelector(".dance-slot");
    const id = P.kit.dances[0];
    slot.classList.toggle("active", P.dance === id);
    slot.append(moveIcon("dance", id), danceName(id), P.dance ? " · Q" : " · L");
  } else panel.prepend(moveIcon("gear", P.kit.gear));
  for (const [id, on] of [
    ["radar", P.radar > 0],
    ["glasses", P.glasses > 0],
    ["wakame", P.speedBoost > 0],
  ]) {
    if (on) panel.append(moveIcon("pickup", id));
  }
  $("tip").textContent =
    P.team === "D"
      ? tr(
          "左クリックで踊る。左右クリックとSpaceで拍を刻む。ブレイクダンスはShiftも使用。Qで停止、Vでスーパー。",
          "Left click to dance. Hit beats with either mouse button or Space. Breaking also uses Shift. Q stops and V activates Super.",
        )
      : tr("左クリックで射撃。右クリック長押しで照準。Rでリロード。Spaceでジャンプ。", "Left click fires. Hold right click to aim. R reloads. Space jumps.");
}
function resultLabels(win) {
  $("e-t").textContent = win ? tr("勝利", "Victory") : tr("敗北", "Defeat");
  if ($("s-end").classList.contains("ko"))
    $("e-t").textContent = win
      ? tr("横揺れ K.O.", "Side sway K.O.")
      : tr("踊らされた！", "Danced to defeat!");
  $("e-s").textContent = localize(P.why);
  $("stats").textContent = localize($("stats").textContent);
  $("b-again").textContent = tr("もう一度", "Rematch");
}
async function bootFestival() {
  await initializePlatform();
  muted = profile.mute;
  $("sound").textContent = muted ? "♪ OFF" : "♪ ON";
  $("sound").onclick = () => {
    stopPreview();
    muted = !muted;
    profile.mute = muted;
    saveProfile();
    $("sound").textContent = muted ? "♪ OFF" : "♪ ON";
  };
  home();
  if (!profile.tutorialDone && !sdk?.game.inviteParams?.roomName && !sdk?.game.isInstantMultiplayer) tutorialInvite();
  if (sdk) {
    sdk.game.addJoinRoomListener(invitation);
    if (sdk.game.inviteParams?.roomName) invitation(sdk.game.inviteParams);
    else if (sdk.game.isInstantMultiplayer) {
      matchMode = "quick";
      draft("D");
    }
  }
}
