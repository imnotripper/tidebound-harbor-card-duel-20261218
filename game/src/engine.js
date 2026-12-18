// Tidebound rules engine: pure state transitions, no DOM. The renderer and
// the AI both drive the game through these functions, so what you see is
// exactly what the rules allow.
import { CAPTAINS, PLAYER_DECK, TIDES, cardById } from "./cards.js";
import { makeRng, shuffled } from "./rng.js";

export const BOARD_SLOTS = 5;
export const HAND_LIMIT = 8;
export const ENERGY_CAP = 8;

let uidCounter = 1;
const nextUid = () => uidCounter++;

export function newDuel({ captainId = "vex", difficulty = "storm", seed = "tidebound" } = {}) {
  const captain = CAPTAINS.find((c) => c.id === captainId) || CAPTAINS[0];
  const rng = makeRng(seed + ":" + captain.id + ":" + difficulty);
  const hpBonus = difficulty === "maelstrom" ? 4 : difficulty === "calm" ? -3 : 0;
  const state = {
    phase: "title",
    captain,
    difficulty,
    seed,
    rng,
    round: 1,
    tideIndex: 0,
    turn: "you",
    winner: null,
    log: [],
    stats: { played: 0, damageDealt: 0, creaturesLost: 0, turns: 0 },
    you: makeSide("You", 30, shuffled(PLAYER_DECK, rng)),
    foe: makeSide(captain.name, captain.hp + hpBonus, shuffled(captain.deck, rng)),
  };
  drawCards(state, "you", 4);
  drawCards(state, "foe", 4);
  beginTurn(state, "you");
  state.phase = "duel";
  logLine(state, `The duel begins. ${captain.name} ${captain.title} takes the far pier.`);
  return state;
}

function makeSide(name, hp, deckIds) {
  return {
    name, hp, maxHp: hp, energy: 0, maxEnergy: 0, fatigue: 0,
    deck: deckIds.map((id) => ({ uid: nextUid(), id })),
    hand: [], board: [], discard: [],
  };
}

export const tideOf = (state) => TIDES[state.tideIndex % TIDES.length];
export const other = (side) => (side === "you" ? "foe" : "you");

export function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export function drawCards(state, side, count) {
  const s = state[side];
  for (let i = 0; i < count; i++) {
    if (s.deck.length === 0) {
      s.fatigue += 1;
      s.hp -= s.fatigue;
      logLine(state, `${s.name} has no cards left and takes ${s.fatigue} fatigue.`);
      continue;
    }
    const card = s.deck.pop();
    if (s.hand.length >= HAND_LIMIT) {
      s.discard.push(card);
      logLine(state, `${s.name}'s hand is full; ${cardById(card.id).name} drifts away.`);
    } else {
      s.hand.push(card);
    }
  }
  checkWinner(state);
}

export function effectiveCost(state, cardDef) {
  let cost = cardDef.cost;
  if (tideOf(state).id === "ebb" && cardDef.kind === "creature") cost -= 1;
  return Math.max(0, cost);
}

export function attackOf(state, side, creature) {
  let atk = creature.atk;
  if (tideOf(state).id === "high") {
    if (creature.kw.includes("surge")) atk += 2;
    if (side === "foe" && state.captain.id === "vex") atk += 1;
  }
  return atk;
}

export function beginTurn(state, side) {
  const s = state[side];
  state.turn = side;
  state.stats.turns += side === "you" ? 1 : 0;
  s.maxEnergy = Math.min(ENERGY_CAP, s.maxEnergy + 1);
  s.energy = s.maxEnergy + (tideOf(state).id === "rising" ? 1 : 0);
  for (const c of s.board) c.ready = true;
  if (side === "foe" && state.captain.id === "mara" && s.hp > 0) {
    s.hp = Math.min(s.maxHp, s.hp + 1);
  }
  drawCards(state, side, tideOf(state).id === "low" ? 2 : 1);
  if (side === "foe" && state.captain.id === "bram" && tideOf(state).id === "low") {
    drawCards(state, side, 1);
  }
}

export function endTurn(state) {
  if (state.winner) return;
  const next = other(state.turn);
  if (next === "you") {
    state.round += 1;
    state.tideIndex += 1;
    logLine(state, `Round ${state.round}: ${tideOf(state).label}. ${tideOf(state).hint}.`);
  }
  beginTurn(state, next);
}

export function canPlay(state, side, handIndex) {
  if (state.winner || state.turn !== side) return false;
  const card = state[side].hand[handIndex];
  if (!card) return false;
  const def = cardById(card.id);
  if (effectiveCost(state, def) > state[side].energy) return false;
  if (def.kind === "creature" && state[side].board.length >= BOARD_SLOTS) return false;
  return true;
}

// Plays a card. Targeted spells take target = {side, uid|null for captain}.
export function playCard(state, side, handIndex, target = null) {
  if (!canPlay(state, side, handIndex)) return { ok: false, reason: "cannot play" };
  const s = state[side];
  const [card] = s.hand.splice(handIndex, 1);
  const def = cardById(card.id);
  s.energy -= effectiveCost(state, def);
  if (side === "you") state.stats.played += 1;
  const events = [{ type: "play", side, cardId: def.id }];
  if (def.kind === "creature") {
    const creature = {
      uid: nextUid(), id: def.id, name: def.name, atk: def.atk, hp: def.hp,
      maxHp: def.hp, kw: [...(def.kw || [])], ready: (def.kw || []).includes("swift"),
      justPlayed: true,
    };
    s.board.push(creature);
    logLine(state, `${s.name} plays ${def.name} (${def.atk}/${def.hp}).`);
    if (def.mend) {
      s.hp = Math.min(s.maxHp, s.hp + def.mend);
      logLine(state, `${def.name} mends ${s.name} for ${def.mend}.`);
      events.push({ type: "heal", side, amount: def.mend });
    }
    if (creature.kw.includes("draw")) drawCards(state, side, 1);
  } else {
    s.discard.push(card);
    logLine(state, `${s.name} casts ${def.name}.`);
    events.push(...resolveSpell(state, side, def, target));
  }
  cleanup(state);
  return { ok: true, events };
}

function resolveSpell(state, side, def, target) {
  const foeSide = other(side);
  const events = [];
  if (def.spell === "draw") drawCards(state, side, def.amount);
  if (def.spell === "heal") {
    state[side].hp = Math.min(state[side].maxHp, state[side].hp + def.amount);
    events.push({ type: "heal", side, amount: def.amount });
  }
  if (def.spell === "energy") {
    state[side].energy += def.amount;
    drawCards(state, side, 1);
  }
  if (def.spell === "damage" && target) {
    events.push(...dealDamage(state, side, target.side, target.uid, def.amount));
  }
  if (def.spell === "sweep") {
    for (const c of [...state[foeSide].board]) {
      events.push(...dealDamage(state, side, foeSide, c.uid, def.amount));
    }
  }
  if (def.spell === "bounce" && target && target.uid) {
    const board = state[target.side].board;
    const i = board.findIndex((c) => c.uid === target.uid);
    if (i >= 0) {
      const [gone] = board.splice(i, 1);
      if (state[target.side].hand.length < HAND_LIMIT) {
        state[target.side].hand.push({ uid: nextUid(), id: gone.id });
      }
      logLine(state, `${gone.name} is swept back to ${state[target.side].name}'s hand.`);
      events.push({ type: "bounce", side: target.side, uid: gone.uid });
    }
  }
  return events;
}

export function dealDamage(state, fromSide, toSide, uid, amount) {
  const events = [];
  if (uid == null) {
    state[toSide].hp -= amount;
    if (fromSide === "you") state.stats.damageDealt += amount;
    events.push({ type: "damage", side: toSide, uid: null, amount });
  } else {
    const c = state[toSide].board.find((x) => x.uid === uid);
    if (c) {
      c.hp -= amount;
      events.push({ type: "damage", side: toSide, uid, amount });
    }
  }
  return events;
}

// Legal attack targets for a ready creature: guards first, else anything.
export function attackTargets(state, side) {
  const foeSide = other(side);
  const guards = state[foeSide].board.filter((c) => c.kw.includes("guard"));
  if (guards.length > 0) return guards.map((c) => ({ side: foeSide, uid: c.uid }));
  return [
    ...state[foeSide].board.map((c) => ({ side: foeSide, uid: c.uid })),
    { side: foeSide, uid: null },
  ];
}

export function attack(state, side, attackerUid, target) {
  if (state.winner || state.turn !== side) return { ok: false };
  const s = state[side];
  const foeSide = other(side);
  const attacker = s.board.find((c) => c.uid === attackerUid);
  if (!attacker || !attacker.ready) return { ok: false, reason: "not ready" };
  const legal = attackTargets(state, side);
  if (!legal.some((t) => t.side === target.side && t.uid === target.uid)) {
    return { ok: false, reason: "guard blocks" };
  }
  attacker.ready = false;
  const power = attackOf(state, side, attacker);
  const events = [{ type: "attack", side, uid: attackerUid, target }];
  const defender = target.uid == null ? null : state[foeSide].board.find((c) => c.uid === target.uid);
  events.push(...dealDamage(state, side, foeSide, target.uid, power));
  if (attacker.kw.includes("splash") && defender) {
    const idx = state[foeSide].board.indexOf(defender);
    for (const n of [state[foeSide].board[idx - 1], state[foeSide].board[idx + 1]]) {
      if (n) events.push(...dealDamage(state, side, foeSide, n.uid, 1));
    }
    logLine(state, `${attacker.name}'s splash soaks the neighbours.`);
  }
  if (defender) {
    const back = attackOf(state, foeSide, defender);
    attacker.hp -= back;
    events.push({ type: "damage", side, uid: attackerUid, amount: back });
    logLine(state, `${attacker.name} trades blows with ${defender.name} (${power} for ${back}).`);
  } else {
    logLine(state, `${attacker.name} hits ${state[foeSide].name} for ${power}.`);
  }
  cleanup(state);
  return { ok: true, events };
}

export function cleanup(state) {
  for (const side of ["you", "foe"]) {
    const s = state[side];
    const dead = s.board.filter((c) => c.hp <= 0);
    for (const c of dead) {
      logLine(state, `${c.name} sinks beneath the pier.`);
      if (side === "you") state.stats.creaturesLost += 1;
      s.discard.push({ uid: c.uid, id: c.id });
    }
    s.board = s.board.filter((c) => c.hp > 0);
    for (const c of s.board) c.justPlayed = false;
  }
  checkWinner(state);
}

export function checkWinner(state) {
  if (state.winner) return;
  if (state.foe.hp <= 0 && state.you.hp <= 0) state.winner = "draw";
  else if (state.foe.hp <= 0) state.winner = "you";
  else if (state.you.hp <= 0) state.winner = "foe";
  if (state.winner) state.phase = state.winner === "you" ? "win" : "loss";
}

// A fixed, dramatic mid-game position for screenshots: real engine state,
// dealt through the same functions a player uses.
export function showcaseState(kind) {
  const state = newDuel({ captainId: "vex", difficulty: "storm", seed: "showcase-harbor" });
  const give = (side, ids) => { state[side].hand = ids.map((id) => ({ uid: nextUid(), id })); };
  const summon = (side, id, hpLoss = 0, ready = true) => {
    const def = cardById(id);
    state[side].board.push({
      uid: nextUid(), id, name: def.name, atk: def.atk, hp: def.hp - hpLoss,
      maxHp: def.hp, kw: [...(def.kw || [])], ready, justPlayed: false,
    });
  };
  if (kind === "table") {
    state.round = 5; state.tideIndex = 1; // High Tide
    state.you.hp = 24; state.foe.hp = 19;
    state.you.energy = 4; state.you.maxEnergy = 5;
    summon("you", "brass-crab", 2); summon("you", "tide-witch"); summon("you", "lantern-eel", 1);
    summon("foe", "anchor-golem", 3); summon("foe", "fog-duelist"); summon("foe", "storm-kite");
    give("you", ["gull-scout", "harpoon", "kraken-pup", "fair-wind", "harbor-seal"]);
    give("foe", ["storm-kite", "tide-witch", "broadside", "gale-rider"]);
    state.log = [
      "Round 5: High Tide. SURGE creatures hit for +2.",
      "Captain Vex plays Fog Duelist (5/4).",
      "Your Tide Witch is surging: 6 attack this round.",
    ];
  }
  if (kind === "win") {
    state.round = 8; state.tideIndex = 1;
    state.you.hp = 14; state.foe.hp = 0; state.winner = "you"; state.phase = "win";
    summon("you", "storm-whale"); summon("you", "tide-witch", 1); summon("you", "brass-crab", 4);
    state.stats = { played: 17, damageDealt: 34, creaturesLost: 5, turns: 8 };
  }
  if (kind === "loss") {
    state.round = 7; state.tideIndex = 3;
    state.you.hp = 0; state.foe.hp = 11; state.winner = "foe"; state.phase = "loss";
    summon("foe", "gale-rider", 2); summon("foe", "kraken-pup"); summon("foe", "anchor-golem", 5);
    state.stats = { played: 14, damageDealt: 21, creaturesLost: 9, turns: 7 };
  }
  return state;
}
