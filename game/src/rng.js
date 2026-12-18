// Deterministic seeded randomness: the same seed deals the same duel, which
// keeps screenshots reproducible and lets players share a seed to replay a game.
export function makeRng(seedText) {
  let h = 2166136261;
  const text = String(seedText || "tidebound");
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0 || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function shuffled(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}
