const songs = [
  null,
  { bass: [36, 36, 39, 34], lead: [67, 70, 65, 63], swing: 0.03 },
  { bass: [41, 41, 44, 39], lead: [72, 68, 75, 70], swing: 0.12 },
  { bass: [38, 45, 41, 36], lead: [74, 77, 81, 72], swing: 0 },
  { bass: [33, 36, 40, 31], lead: [69, 72, 76, 67], swing: 0.18 },
  { bass: [40, 43, 38, 35], lead: [76, 79, 74, 71], swing: 0.07 },
];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
let mix, roomAir;
const clipBuffers = {};
let clipLoad;

function preloadDanceClips() {
  if (clipLoad) return clipLoad;
  clipLoad = Promise.all(Object.entries(danceClips).map(async ([id, clip]) => {
    try {
      const bytes = Uint8Array.from(atob(clip.data), (char) => char.charCodeAt(0));
      clipBuffers[id] = await AC.decodeAudioData(bytes.buffer);
    } catch (error) {
      clipBuffers[id] = null;
      console.warn("Dance clip could not be decoded", id, error);
    }
  }));
  return clipLoad;
}

function firstDanceNote(dance) {
  const clip = danceClips[dance];
  if (!clip) return 0.45 + CFG.dances[dance].beat;
  const beat = 60 / clip.bpm;
  return clip.beatOrigin + Math.max(0, Math.ceil((0.48 - clip.beatOrigin) / beat)) * beat;
}

function rhythmInterval(dance) {
  return CFG.dances[dance].beat * (dance === 4 ? 2 : 1);
}
function makeRhythm(e) {
  return { dance: e.dance, serial: e.danceSerial, t: e.danceT, notes: [],
    last: firstDanceNote(e.dance) - rhythmInterval(e.dance), j: "", jt: 0, jc: "#fff" };
}

function stopDanceVoice(e) {
  const voice = e.musicVoice;
  if (!voice) return;
  e.musicVoice = null;
  const now = AC.currentTime;
  voice.gain.gain.cancelScheduledValues(now);
  voice.gain.gain.setTargetAtTime(0, now, 0.028);
  voice.source.stop(now + 0.13);
}

function voiceTime(voice) {
  return voice.time + (AC.currentTime - voice.clock) * voice.rate;
}

function danceAudioTime(e) {
  const voice = e.musicVoice;
  return voice?.dance === e.dance && voice.serial === e.danceSerial ?
    voiceTime(voice) : e.danceT;
}

function startDanceVoice(e, buffer, clip) {
  const now = AC.currentTime;
  const source = AC.createBufferSource();
  const gain = AC.createGain();
  const loopEnd = Math.min(clip.loopEnd, buffer.duration);
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = clip.loopStart;
  source.loopEnd = loopEnd;
  source.connect(gain);
  gain.connect(e.musicPanner);
  gain.gain.value = 0;
  source.onended = () => { source.disconnect(); gain.disconnect(); };
  const time = Math.max(0, e.danceT);
  const offset = time < loopEnd ? time :
    clip.loopStart + (time - clip.loopStart) % (loopEnd - clip.loopStart);
  source.start(now, offset);
  e.musicVoice = { source, gain, dance: e.dance, serial: e.danceSerial,
    time, clock: now, rate: 1 };
  return e.musicVoice;
}

function soundMix() {
  if (mix) return mix;
  const master = AC.createDynamicsCompressor(),
    music = AC.createGain(),
    effects = AC.createGain();
  master.threshold.value = -10;
  master.knee.value = 8;
  master.ratio.value = 10;
  master.attack.value = 0.004;
  master.release.value = 0.16;
  master.connect(AC.destination);
  music.connect(master);
  effects.connect(master);
  const echo = AC.createDelay();
  echo.delayTime.value = 0.083;
  const returnGain = AC.createGain();
  returnGain.gain.value = 0.18;
  effects.connect(echo);
  echo.connect(returnGain);
  returnGain.connect(master);
  mix = { music, effects };
  return mix;
}
function soundBus(music) {
  const bus = soundMix()[music ? "music" : "effects"];
  bus.gain.value = music ? profile.music : profile.effects;
  return bus;
}
function roomTone(active) {
  if (!AC || AC.state !== "running") return;
  if (!roomAir) {
    const hum = AC.createOscillator(),
      filter = AC.createBiquadFilter(),
      gain = AC.createGain(),
      fan = AC.createBufferSource();
    hum.frequency.value = 56;
    hum.type = "triangle";
    filter.type = "lowpass";
    filter.frequency.value = 290;
    fan.buffer = nb;
    fan.loop = true;
    fan.connect(filter);
    filter.connect(gain);
    hum.connect(gain);
    gain.connect(soundBus(false));
    fan.start();
    hum.start();
    roomAir = gain;
  }
  soundBus(false);
  roomAir.gain.setTargetAtTime(
    active && !muted && !platformMuted ? (P?.dance ? 0.009 : 0.032) : 0,
    AC.currentTime,
    0.14,
  );
}
function cue(kind) {
  const notes = {
    perfect: [
      [880, 0.11],
      [1320, 0.2],
    ],
    good: [[659, 0.15]],
    miss: [
      [172, 0.17],
      [106, 0.12],
    ],
    coin: [
      [1030, 0.1],
      [1550, 0.18],
    ],
    latch: [
      [132, 0.18],
      [271, 0.18],
      [523, 0.18],
    ],
    pickup: [
      [228, 0.11],
      [458, 0.16],
    ],
    victory: [
      [392, 0.2],
      [523, 0.28],
      [784, 0.31],
    ],
    defeat: [
      [277, 0.22],
      [185, 0.28],
    ],
    sanity: [
      [138, 0.13],
      [91, 0.18],
    ],
  }[kind];
  if (!notes) return;
  notes.forEach(([f, d], i) =>
    snd(f, d, i ? "sine" : "triangle", 0.105, 0, false, i * 0.055),
  );
}
function updateDanceAudio(active = true) {
  if (!AC || !P) return;
  const audible = active && !muted && !platformMuted && AC.state === "running";
  const musicBus = soundBus(true);
  const listener = AC.listener;
  const eye = viewE();
  listener.positionX.value = eye.x;
  listener.positionY.value = eye.y + 1.6;
  listener.positionZ.value = eye.z;
  listener.forwardX.value = -Math.sin(eye.yaw);
  listener.forwardZ.value = -Math.cos(eye.yaw);
  const playing = ents.filter((e) => audible && e.team === "D" && e.alive &&
    e.dance && !e.heal);
  const level = 0.66 / Math.sqrt(Math.max(1, playing.length));
  for (const e of ents) {
    if (!playing.includes(e)) {
      stopDanceVoice(e);
      e.superSound = false;
      continue;
    }
    if (!e.musicPanner) {
      e.musicPanner = AC.createPanner();
      e.musicPanner.panningModel = "HRTF";
      e.musicPanner.distanceModel = "inverse";
      e.musicPanner.refDistance = 10;
      e.musicPanner.maxDistance = 100;
      e.musicPanner.rolloffFactor = 0.45;
      e.musicPanner.connect(musicBus);
    }
    const panner = e.musicPanner;
    panner.positionX.value = e === eye ? eye.x : e.sx;
    panner.positionY.value = e.y + 1.6;
    panner.positionZ.value = e === eye ? eye.z : e.sz;
    if (e.superT > 0 && !e.superSound) {
      snd(392, 0.28, "triangle", 0.19, 390, true, 0, panner);
      snd(659, 0.30, "triangle", 0.13, 520, true, 0.06, panner);
    }
    e.superSound = e.superT > 0;

    const clip = danceClips[e.dance];
    const buffer = clipBuffers[e.dance];
    if (!buffer) {
      stopDanceVoice(e);
      if (!clip || buffer === null) danceTrack(e, panner, level);
      continue;
    }
    let voice = e.musicVoice;
    const error = voice ? e.danceT - voiceTime(voice) : 0;
    if (!voice || voice.dance !== e.dance || voice.serial !== e.danceSerial ||
        Math.abs(error) > 0.28) {
      stopDanceVoice(e);
      voice = startDanceVoice(e, buffer, clip);
    } else {
      voice.time = voiceTime(voice);
      voice.clock = AC.currentTime;
      voice.rate = clamp(1 + error * 0.45, 0.95, 1.05);
      voice.source.playbackRate.value = voice.rate;
    }
    voice.gain.gain.setTargetAtTime(level, AC.currentTime, 0.045);
  }
}
function danceTrack(e, output, level) {
  if (!e.dance || !e.alive) return;
  const step = Math.floor(
    ((e.danceT - 0.45) / CFG.dances[e.dance].beat) * 4 + 0.001,
  );
  if (step < 0 || step === e.musicStep) return;
  e.musicStep = step;
  const song = songs[e.dance],
    bar = Math.floor(step / 4) % song.bass.length,
    hit = step % 4;
  const play = (f, d, type, v, sl = 0, delay = 0) =>
    snd(f, d, type, v * level, sl, true, delay, output);
  if (e.dance === 1) {
    if (hit === 0) {
      play(98, 0.23, "sine", 0.29, -58);
      play(hz(song.bass[bar] - 12), 0.36, "sine", 0.22);
    } else if (hit === 2) {
      play(hz(song.bass[bar]), 0.18, "triangle", 0.13, -8);
      noise(0.11, 0.063 * level, true, 1250, output);
    } else noise(0.042, 0.04 * level, true, 5900, output);
    return;
  }
  if (e.dance === 2) {
    if (hit === 0) play(143, 0.11, "sine", 0.19, -65);
    if (hit === 2) noise(0.07, 0.052 * level, true, 1700, output);
    play(
      hz(song.lead[(step + bar) % 4] + (hit === 3 ? 12 : 0)),
      0.084,
      "square",
      0.043,
      hit === 3 ? -110 : 18,
    );
    if (hit % 2 === 0) play(hz(song.bass[bar]), 0.13, "triangle", 0.12);
    return;
  }
  if (e.dance === 5) {
    if (hit % 2 === 0) play(117, 0.14, "sine", 0.16, -62);
    const bass = song.bass[bar] + [0, 12, 7, 10][hit];
    play(hz(bass), 0.18, "triangle", 0.14);
    if (hit === 1 || hit === 3) {
      noise(0.044, 0.037 * level, true, 4700, output);
      for (const interval of [0, 3, 7, 10])
        play(hz(bass + 17 + interval), 0.12, "triangle", 0.029);
    }
    return;
  }
  if (hit === 0) {
    play(116, 0.21, "sine", 0.27, -76);
    play(hz(song.bass[bar]), 0.29, "triangle", 0.16);
  }
  if (hit === 2) {
    play(194, 0.105, "triangle", 0.09, -94);
    noise(0.095, 0.04 * level, true, 1500, output);
  }
  if (hit === 1 || hit === 3) {
    noise(0.044, 0.032 * level, true, 4900, output);
    play(
      hz(song.lead[(bar + (hit === 3 ? 1 : 0)) % 4]),
      0.13,
      "triangle",
      0.067,
      0,
      song.swing * 0.05,
    );
  }
}

let previewOwner, previewVideo;
function stopPreview() {
  if (previewVideo) {
    previewVideo.pause();
    previewVideo.remove();
    previewVideo = null;
  }
  stopPreviewAudio();
}
function stopPreviewAudio() {
  if (!previewOwner) return;
  clearInterval(previewOwner.timer);
  previewOwner.gain.disconnect();
  previewOwner.source?.stop();
  previewOwner = null;
}
async function previewDance(id) {
  if (previewOwner?.id === id) return;
  stopPreviewAudio();
  if (!AC || muted || platformMuted) return;
  const gain = AC.createGain();
  const owner = previewOwner = {id, gain};
  gain.gain.value = .4;
  gain.connect(soundBus(true));
  await preloadDanceClips();
  if (owner !== previewOwner) return;
  const buffer = clipBuffers[id];
  if (buffer) {
    const source = owner.source = AC.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    const length = Math.min(4, buffer.duration);
    gain.gain.setTargetAtTime(0, AC.currentTime + length - .2, .055);
    source.start(0, 0, length);
  } else {
    const actor = {dance:id, alive:true};
    const start = AC.currentTime;
    owner.timer = setInterval(() => {
      actor.danceT = .45 + AC.currentTime - start;
      if (actor.danceT > 4.45) return stopPreviewAudio();
      danceTrack(actor, gain, .7);
    }, 30);
  }
}
window.addEventListener("blur", stopPreview);
