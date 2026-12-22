let platformMuted = false,
  sdk = null,
  playing = false;
const saveKey = "midnight-soundclash-v1";
const sensitivityLevels = [0.0014, 0.0023, 0.0035];
const fresh = () => ({
  lang: navigator.language.startsWith("ja") ? "ja" : "en",
  sensitivity: sensitivityLevels[1],
  danceSensitivity: sensitivityLevels[1] / 2,
  mute: false,
  tutorialDone: false,
  music: 0.64,
  effects: 0.72,
  escapeUnlocked: 1,
  escapeBest: {},
  facilityBest: {},
  coins: 0,
  ladder: { D: 1, K: 1 },
  ladderComplete: { D: false, K: false },
  owned: [0],
  skin: 0,
  unlocked: 1,
  best: {},
  collected: {},
});
let profile = fresh();
function readProfile(raw) {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return;
    const next = fresh();
    next.tutorialDone = data.tutorialDone === true;
    if (["ja", "en"].includes(data.lang)) next.lang = data.lang;
    if (sensitivityLevels.includes(data.sensitivity))
      next.sensitivity = data.sensitivity;
    next.danceSensitivity = sensitivityLevels.some((value) => value / 2 === data.danceSensitivity)
      ? data.danceSensitivity
      : next.sensitivity / 2;
    for (const key of ["music", "effects"])
      if (Number.isFinite(data[key]))
        next[key] = Math.max(0, Math.min(1, data[key]));
    // The archived Escape build can still read these legacy records.
    const stageCount = 3;
    if (
      Number.isInteger(data.escapeUnlocked) &&
      data.escapeUnlocked >= 1 &&
      data.escapeUnlocked <= stageCount
    )
      next.escapeUnlocked = data.escapeUnlocked;
    for (let i = 0; i < stageCount; i++)
      if (Number.isFinite(data.escapeBest?.[i]) && data.escapeBest[i] > 0)
        next.escapeBest[i] = data.escapeBest[i];
    for (let i = 0; i < stageCount; i++)
      if (Number.isFinite(data.facilityBest?.[i]) && data.facilityBest[i] > 0)
        next.facilityBest[i] = data.facilityBest[i];
    for (const team of ["D", "K"]) {
      const level = data.ladder?.[team];
      if (Number.isInteger(level) && level >= 1 && level <= 5)
        next.ladder[team] = level;
      next.ladderComplete[team] =
        next.ladder[team] === 5 && data.ladderComplete?.[team] === true;
    }
    next.mute = data.mute === true;
    if (Number.isSafeInteger(data.coins) && data.coins >= 0)
      next.coins = data.coins;
    next.owned = [0, 1, 2, 3].filter(
      (i) => i === 0 || (Array.isArray(data.owned) && data.owned.includes(i)),
    );
    if (next.owned.includes(data.skin)) next.skin = data.skin;
    if ([1, 2, 3].includes(data.unlocked)) next.unlocked = data.unlocked;
    for (let i = 0; i < stageCount; i++) {
      const t = data.best?.[i],
        ids = data.collected?.[i],
        coinCount = (4 + i) * 2 + 1;
      if (Number.isFinite(t) && t > 0) next.best[i] = t;
      if (Array.isArray(ids))
        next.collected[i] = [
          ...new Set(
            ids.filter((n) => Number.isInteger(n) && n >= 0 && n < coinCount),
          ),
        ];
    }
    profile = next;
  } catch {}
}
async function initializePlatform() {
  const portal = [location.hostname, document.referrer].some((s) =>
    /crazygames[.]/i.test(s),
  );
  if (portal)
    try {
      await new Promise((ok, fail) => {
        const s = document.createElement("script");
        s.src = "https://sdk.crazygames.com/crazygames-sdk-v3.js";
        s.onload = ok;
        s.onerror = fail;
        document.head.append(s);
      });
      const api = window.CrazyGames.SDK;
      await api.init();
      sdk = api;
      platformMuted = !!api.game.settings.muteAudio;
      api.game.addSettingsChangeListener(
        (v) => (platformMuted = !!v.muteAudio),
      );
      readProfile(api.data.getItem(saveKey));
      return;
    } catch {}
  try {
    readProfile(localStorage.getItem(saveKey));
  } catch {}
}
function saveProfile() {
  const value = JSON.stringify(profile);
  try {
    (sdk ? sdk.data : localStorage).setItem(saveKey, value);
  } catch {}
}
function syncGameplay(active) {
  if (playing === !!active) return;
  playing = !!active;
  try {
    if (sdk) sdk.game[playing ? "gameplayStart" : "gameplayStop"]();
  } catch {}
}
function tr(ja, en) {
  return profile.lang === "ja" ? ja : en;
}
function betweenRounds(done) {
  if (!sdk || !window.DOD_ENABLE_MIDGAME_ADS) return done();
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    platformMuted = !!sdk.game.settings.muteAudio;
    done();
  };
  try {
    sdk.ad.requestAd("midgame", {
      adStarted: () => {
        platformMuted = true;
        syncGameplay(false);
      },
      adFinished: finish,
      adError: finish,
    });
  } catch {
    finish();
  }
}
