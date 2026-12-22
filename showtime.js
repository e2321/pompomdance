const stageMessages = {
  dodge: ["弾、そこじゃない！", "WRONG SIDE!"],
  knockout: ["キラー、踊らされる！", "THE KILLER GOT SERVED!"],
};
let stageBannerUntil = 0,
  stageBannerPriority = 0;
const danceCalloutNames = [
  null,
  "YOKOYURE!!",
  "KEMUSAN!!",
  "RUSH!!",
  "BREAKDANCE!!",
  "MOONWALK!!",
];
let danceCalloutUntil = 0;
function clearDanceCallout() {
  danceCalloutUntil = 0;
  $("dance-callout").classList.add("hide");
}
function danceCallout(id) {
  const panel = $("dance-callout");
  panel.textContent = danceCalloutNames[id];
  panel.dataset.dance = String(id);
  panel.classList.remove("hide");
  danceCalloutUntil = performance.now() + 1100;
  panel.getAnimations().forEach((a) => a.cancel());
  if (!reducedMotion.matches)
    panel.animate(
      [
        { transform: "translateX(-50%) skew(-8deg) scale(.68)", opacity: 0 },
        { transform: "translateX(-50%) skew(-8deg) scale(1.08)", opacity: 1 },
        { transform: "translateX(-50%) skew(-8deg) scale(1)", opacity: 1 },
      ],
      { duration: 280, easing: "cubic-bezier(.17,.72,.35,1)" },
    );
}
function clearStageBanner() {
  stageBannerUntil = 0;
  stageBannerPriority = 0;
  $("showtime").classList.add("hide");
}
function stageBanner(kind) {
  const now = performance.now();
  const priority = kind === "knockout" ? 3 : 2;
  if (now < stageBannerUntil && priority < stageBannerPriority) return;
  stageBannerPriority = priority;
  stageBannerUntil = now + (kind === "knockout" ? 1700 : 780);
  const panel = $("showtime");
  panel.textContent = tr(...stageMessages[kind]);
  panel.dataset.action = kind;
  panel.classList.remove("hide");
  panel.getAnimations().forEach((a) => a.cancel());
  if (!reducedMotion.matches)
    panel.animate(
      [
        {
          transform: "translateX(-50%) rotate(-6deg) scale(.88)",
          opacity: 0.35,
        },
        { transform: "translateX(-50%) rotate(2deg) scale(1.08)", opacity: 1 },
        { transform: "translateX(-50%) rotate(0) scale(1)", opacity: 1 },
      ],
      { duration: 290, easing: "ease-out" },
    );
  if (kind === "dodge") snd(435, 0.15, "triangle", 0.095, 490);
  if (kind === "knockout") {
    snd(272, 0.24, "triangle", 0.14, 640);
    snd(640, 0.19, "sine", 0.11, 260, false, 0.11);
  }
}
function showtimeFor(e, kind) {
  if (e === P) stageBanner(kind);
  else if (e.conn?.open)
    e.conn.send({ t: "impact", text: "[showtime:" + kind + "]" });
}
function nearSwayMiss(b, d) {
  if (d.dance !== 1 || b.y - d.y < 0.45 || b.y - d.y > 1.9 || (!b.vx && !b.vz))
    return false;
  const dx = b.x - d.x,
    dz = b.z - d.z;
  return (
    dx * dx + dz * dz < 0.57 * 0.57 &&
    dx * b.vx + dz * b.vz >= 0 &&
    Math.hypot(b.x - d.sx, b.z - d.sz) > 0.94 &&
    Math.hypot(d.x - d.sx, d.z - d.sz) > 1.08
  );
}
function flagSwayMiss(b, d) {
  if (b.swayDodges?.has(d) || !nearSwayMiss(b, d)) return;
  const seen = b.swayDodges || (b.swayDodges = new Set());
  seen.add(d);
  if ((d.nextSwayCue || 0) > d.t) return;
  d.nextSwayCue = d.t + 0.8;
  puff(b.x, b.y, b.z, 0x86f7dd, 5, downStarGeometry);
  showtimeFor(d, "dodge");
}
