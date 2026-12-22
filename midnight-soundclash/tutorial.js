let lesson = null;
const lessonText = [
  ["WASDで移動する","Move with WASD"],
  ["マウスで視点を動かす","Look around with the mouse"],
  ["Spaceでジャンプする","Jump with Space"],
  ["左クリックでダンスを始める","Left-click to start dancing"],
  ["左右クリック・Space・Shiftを拍に合わせる · PERFECT / GOOD / MISS · PERFECTを1回","Follow the click, Space and Shift prompts · PERFECT / GOOD / MISS · hit 1 PERFECT"],
  ["スタミナを使い切る前にQで停止 · PERFECT分のHPが戻る","Press Q before stamina runs out to recover HP from PERFECT beats"],
  ["もう一度踊り、PERFECTで残りのゲージをためる","Dance again and fill the remaining gauge with PERFECT beats"],
  ["Vでスーパーを発動 · ブレイクダンスは1対1で自身を回復","Press V for Super · In 1v1, Breaking heals you"],
  ["キラー：右クリックで照準し、左クリックで射撃する","Killer: Hold right click to aim, then left click to fire"],
  ["Rでリロードする","Reload with R"],
  ["緑の結晶を拾って最大正気度を増やす","Collect the green crystal to raise max sanity"],
];
function lessonStep(index) {
  lesson.step = index;
  lesson.x = P.x;
  lesson.z = P.z;
  lesson.yaw = P.yaw;
  lesson.perfect = P.perfect;
  const box = $("lesson");
  box.hidden = false;
  box.textContent = (index + 1) + " / " + lessonText.length + "   " +
    tr(...lessonText[index]) + "   " + tr("X スキップ","X Skip");
}
function beginLesson() {
  disconnectMatch();
  cpuRun = null;
  matchMode = "cpu";
  chosenKit = {team:"D",skin:profile.skin,dances:[4],gear:0};
  startGame("D", null, true, {map:"facility",size:1});
  const opponent = ents.find(e => e.team === "K");
  Object.assign(P,{x:0,sx:0,z:4.3,sz:4.3,yaw:0,hp:85});
  Object.assign(opponent,{x:0,sx:0,z:10,sz:10,yaw:0});
  lesson = { step:0 };
  intro = 0;
  lessonStep(0);
  resumeMatch();
}
function leaveLesson() {
  if (!lesson) return;
  lesson = null;
  $("lesson").hidden = true;
  profile.tutorialDone = true;
  saveProfile();
  toTitle();
}
function tickLesson() {
  const step = lesson.step;
  const done = [
    () => Math.hypot(P.x - lesson.x, P.z - lesson.z) > 1.2,
    () => Math.abs(P.yaw - lesson.yaw) > .18 || Math.abs(P.pitch) > .16,
    () => !P.grounded && P.vy > 0,
    () => P.dance > 0,
    () => P.perfect > lesson.perfect,
    () => P.dance === 0 && P.hp > 85,
    () => P.dance && P.superGauge >= CFG.superBeats,
    () => P.superT > 0,
    () => P.ammo < CFG.mag && aimHeld,
    () => P.rel > 0,
    () => P.maxSan > lesson.sanity,
  ][step]();
  if (!done) return;
  if (step === 5) {
    P.superGauge = CFG.superBeats - 2;
    P.stam = P.maxStam;
    say(tr("練習用にゲージを残り2回まで充填","Practice boost: two PERFECT beats to go"));
  }
  if (step === 7) {
    const dancer = P;
    endDance(dancer);
    dancer.human = false;
    P = ents.find(e => e.team === "K");
    P.human = true;
    role = "K";
    P.san = 72;
    lesson.sanity = P.maxSan;
    Object.assign(P,{x:0,sx:0,z:5,sz:5,yaw:Math.PI / 2,pitch:0});
    addItem(-2.8,5,"heal");
    release();
    hudT = 0;
  }
  if (step === lessonText.length - 1) return leaveLesson();
  lessonStep(step + 1);
  cue("good");
}
function tutorialInvite() {
  const panel = desk(tr("操作を練習する","Practice the controls"),
    tr("実際に操作して覚える短い練習です。","Learn by playing a short guided round."));
  btn(panel,tr("練習開始","Start training"),beginLesson);
  btn(panel,tr("スキップ","Skip"),() => {
    profile.tutorialDone = true;
    saveProfile();
    home();
  });
}
