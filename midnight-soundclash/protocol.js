function validHostPacket(v) {
  const list = (a, limit, test) =>
    Array.isArray(a) && a.length <= limit && a.every(test);
  const finite = (n) => Number.isFinite(n) && Math.abs(n) < 1e12;
  const tuple = (a, size) =>
    Array.isArray(a) && a.length === size && a.every(finite);
  const kit = (k) =>
    k &&
    ["K", "D"].includes(k.team) &&
    [0, 1, 2, 3].includes(k.skin) &&
    [0, 1, 2, 3, 4].includes(k.gear) &&
    tuple(k.dances, k.team === "D" ? 1 : 0) &&
    k.dances.every((n) => [1, 2, 4, 5].includes(n));
  if (v.t === "start") {
    const size = v.size ?? 2;
    if (![1,2,3].includes(size) || (v.arena != null && !MAP_IDS.includes(v.arena))) return false;
    return (
      !P &&
      (v.duration == null || (Number.isFinite(v.duration) && v.duration >= 30 && v.duration <= 300)) &&
      Number.isInteger(v.you) &&
      v.you >= 0 &&
      v.you < size * 2 &&
      v.keep === null &&
      list(v.names, size * 2, (s) => typeof s === "string" && s.length < 60) &&
      list(v.kits, size * 2, kit) &&
      v.kits.length === size * 2 &&
      list(
        v.map,
        128,
        (b) => tuple(b, 6) && b.every((n) => Math.abs(n) <= 128),
      ) &&
      list(
        v.it,
        64,
        (b) =>
          Array.isArray(b) &&
          b.length === 3 &&
          finite(b[0]) &&
          finite(b[1]) &&
          ["heal", "radar", "wakame", "glasses", "energy"].includes(b[2]),
      )
    );
  }
  if (v.t === "S")
    return (
      finite(v.rt) &&
      (v.intro == null || (finite(v.intro) && v.intro >= 0 && v.intro <= 2)) &&
      finite(v.ts) &&
      list(
        v.e,
        6,
        (a) =>
          Array.isArray(a) &&
          a.length === SK.length &&
          a.every((n) => finite(n) || typeof n === "boolean" || n === null) &&
          [0, 1, 2, 3, 4, 5].includes(a[7]),
      ) &&
      list(v.b, 256, (b) => tuple(b, 4)) &&
      list(v.i, 64, (n) => n === 0 || n === 1)
    );
  if (v.t === "say")
    return typeof v.s === "string" && v.s.length <= 160 && finite(v.d);
  if (v.t === "end")
    return (
      ["K", "D"].includes(v.w) &&
      typeof v.why === "string" &&
      v.why.length <= 160
    );
  return v.t === "impact" && typeof v.text === "string" && v.text.length <= 160;
}
