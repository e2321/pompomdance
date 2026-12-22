const cpuStages = [
  {
    ja: "開幕",
    en: "Opening",
    foes: 1,
    seconds: 100,
    reaction: 0.9,
    spread: 0.16,
    beatRate: 0.53,
    perfect: 0.12,
    health: 58,
  },
  {
    ja: "追い込み",
    en: "Crossfire",
    foes: 2,
    seconds: 95,
    reaction: 0.68,
    spread: 0.12,
    beatRate: 0.63,
    perfect: 0.2,
    health: 65,
  },
  {
    ja: "包囲",
    en: "Surrounded",
    foes: 2,
    seconds: 90,
    reaction: 0.47,
    spread: 0.09,
    beatRate: 0.72,
    perfect: 0.27,
    health: 78,
  },
  {
    ja: "試練",
    en: "Pressure",
    foes: 3,
    seconds: 85,
    reaction: 0.39,
    spread: 0.065,
    beatRate: 0.78,
    perfect: 0.34,
    health: 83,
  },
  {
    ja: "最終公演",
    en: "Final act",
    foes: 3,
    seconds: 80,
    reaction: 0.27,
    spread: 0.048,
    beatRate: 0.86,
    perfect: 0.42,
    health: 96,
  },
];
let cpuRun = null,
  cpuStageChoice = 0;
function cpuLadderMenu(team) {
  const sheet = desk(
    tr("CPU連戦", "CPU Ladder"),
    team === "D"
      ? tr(
          "時間内にキラー全員を踊らせる。クリアで次戦解放。",
          "Make every killer dance before time runs out.",
        )
      : tr(
          "時間内にダンサー全員をダウンさせる。クリアで次戦解放。",
          "Down every dancer before time runs out.",
        ),
  );
  cpuStages.forEach((stage, i) => {
    const title = tr(stage.ja, stage.en);
    const won =
      profile.ladder[team] > i + 1 ||
      (profile.ladderComplete[team] && i === cpuStages.length - 1);
    const button = btn(
      sheet,
      i + 1 + " / " + title + "　1 vs " + stage.foes + (won ? "　✓" : ""),
      () => {
        cpuStageChoice = i;
        draft(team);
      },
    );
    button.disabled = i >= profile.ladder[team];
  });
  btn(sheet, tr("ロール選択", "Roles"), () => chooseRole("ladder"));
  back(sheet);
}
function startCpuStage(team, index) {
  cpuRun = { team, index, stage: cpuStages[index] };
  startGame(team);
}
function setCpuRoster() {
  if (!cpuRun) return;
  const { stage, team } = cpuRun;
  const opponents = ents.filter((e) => e.team !== team).slice(0, stage.foes);
  if (stage.foes === 3) {
    const enemy = team === "D" ? "K" : "D";
    const extra = mk(
      enemy,
      1,
      0,
      enemy === "K" ? 24 : -24,
      enemy === "K" ? 0 : Math.PI,
    );
    extra.name = enemy === "K" ? "Killer C" : "Dancer C";
    scene.add(extra.mesh);
    opponents.push(extra);
  }
  const keep = [P, ...opponents];
  for (const e of ents)
    if (!keep.includes(e)) {
      scene.remove(e.mesh);
      disposeTree(e.mesh);
    }
  ents = keep;
  const placement = ([x, z], e) => {
    for (let r = 0; r < 8; r++) {
      const candidates =
        r === 0
          ? [[x, z]]
          : [
              [x + r, z],
              [x - r, z],
              [x, z + r],
              [x, z - r],
            ];
      const freeSpot = candidates.find(
        ([px, pz]) =>
          free(px, pz, 1.25) &&
          !keep.some((o) => o !== e && Math.hypot(o.x - px, o.z - pz) < 3),
      );
      if (freeSpot) {
        e.x = e.sx = freeSpot[0];
        e.z = e.sz = freeSpot[1];
        break;
      }
    }
  };
  placement([0, team === "D" ? -11 : 11], P);
  opponents.forEach((e, n) => {
    equip(e, autoKit(e.team));
    placement(
      [
        n === 0 ? -5 : n === 1 ? 5 : 0,
        (team === "D" ? 1 : -1) * (n === 2 ? 18 : 10),
      ],
      e,
    );
    if (e.team === "K") e.san = stage.health;
    else e.hp = stage.health;
    e.ai.wp = { x: P.x, z: P.z };
    e.ai.wpT = e.ai.t + 4;
  });
}
function recordCpuStage(win) {
  if (!cpuRun || !win) return;
  const { team, index } = cpuRun;
  profile.ladder[team] = Math.max(
    profile.ladder[team],
    Math.min(cpuStages.length, index + 2),
  );
  if (index === cpuStages.length - 1) profile.ladderComplete[team] = true;
}
function cpuStageResult(win) {
  if (!cpuRun) return;
  const finished = win && cpuRun.index === cpuStages.length - 1;
  if (win)
    $("e-t").textContent = finished
      ? tr("全ステージ制覇", "LADDER COMPLETE")
      : tr("ステージクリア", "STAGE CLEAR");
  $("b-again").textContent = finished
    ? tr("ステージ選択", "Stage select")
    : win
      ? tr("次のステージ", "Next stage")
      : tr("再挑戦", "Retry");
  $("e-s").textContent =
    cpuRun.index + 1 + " / " + cpuStages.length + "　" + $("e-s").textContent;
}
function advanceCpuStage() {
  const { team, index } = cpuRun;
  if (P.win === P.team && index === cpuStages.length - 1) {
    toTitle();
    matchMode = "ladder";
    cpuLadderMenu(team);
    return;
  }
  const next = P.win === P.team ? index + 1 : index;
  if (team === "K") return startCpuStage(team, next);
  toTitle();
  matchMode = "ladder";
  cpuStageChoice = next;
  draft(team);
}
