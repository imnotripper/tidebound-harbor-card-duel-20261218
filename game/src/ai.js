// Captain AI: readable, counterable choices. It develops its board, removes
// your biggest threat, trades up, and takes lethal when it sees it. Difficulty
// changes how carefully it values trades, not the rules it plays by.
import { attack, attackOf, attackTargets, canPlay, effectiveCost, playCard } from "./engine.js";
import { cardById } from "./cards.js";

function creatureValue(state, side, c) {
  let v = attackOf(state, side, c) * 2 + c.hp;
  if (c.kw.includes("guard")) v += 3;
  if (c.kw.includes("splash")) v += 2;
  if (c.kw.includes("swift")) v += 1;
  return v;
}

function bestSpellTarget(state, def) {
  const yours = state.you.board;
  if (def.spell === "damage") {
    const killable = yours.filter((c) => c.hp <= def.amount)
      .sort((a, b) => creatureValue(state, "you", b) - creatureValue(state, "you", a))[0];
    if (killable) return { side: "you", uid: killable.uid };
    if (state.you.hp <= def.amount) return { side: "you", uid: null };
    const big = [...yours].sort((a, b) => creatureValue(state, "you", b) - creatureValue(state, "you", a))[0];
    return big ? { side: "you", uid: big.uid } : { side: "you", uid: null };
  }
  if (def.spell === "bounce") {
    const big = [...yours].filter((c) => cardById(c.id).cost >= 4)
      .sort((a, b) => creatureValue(state, "you", b) - creatureValue(state, "you", a))[0];
    return big ? { side: "you", uid: big.uid } : null;
  }
  return null;
}

function spellWorthPlaying(state, def) {
  if (def.spell === "sweep") return state.you.board.length >= 2;
  if (def.spell === "heal") return state.foe.hp <= state.foe.maxHp - 5;
  if (def.spell === "bounce") return bestSpellTarget(state, def) !== null;
  return true;
}

// Returns a list of steps the renderer animates one at a time. Each step is a
// closure that mutates the engine, so the board the player watches is the
// board the rules produced.
export function planCaptainTurn(state) {
  const steps = [];
  const careful = state.difficulty !== "calm";
  steps.push(() => {
    let guard = 0;
    while (guard++ < 12 && !state.winner) {
      const playable = state.foe.hand
        .map((card, i) => ({ card, i, def: cardById(card.id) }))
        .filter(({ i, def }) => canPlay(state, "foe", i) && (def.kind === "creature" || spellWorthPlaying(state, def)))
        .sort((a, b) => effectiveCost(state, b.def) - effectiveCost(state, a.def));
      if (playable.length === 0) break;
      const choice = playable[0];
      const target = choice.def.kind === "spell" ? bestSpellTarget(state, choice.def) : null;
      if (choice.def.kind === "spell" && (choice.def.spell === "damage" || choice.def.spell === "bounce") && !target) break;
      const before = state.foe.hand.length;
      playCard(state, "foe", choice.i, target);
      if (state.foe.hand.length >= before && choice.def.spell !== "draw" && choice.def.spell !== "energy") break;
    }
  });
  steps.push(() => {
    let guard = 0;
    while (guard++ < 10 && !state.winner) {
      const ready = state.foe.board.filter((c) => c.ready);
      if (ready.length === 0) break;
      const attacker = ready.sort((a, b) => attackOf(state, "foe", b) - attackOf(state, "foe", a))[0];
      const power = attackOf(state, "foe", attacker);
      const targets = attackTargets(state, "foe");
      const face = targets.find((t) => t.uid === null);
      const totalFace = ready.reduce((sum, c) => sum + attackOf(state, "foe", c), 0);
      let target = null;
      if (face && totalFace >= state.you.hp) target = face; // lethal
      if (!target && careful) {
        const goodTrade = targets
          .filter((t) => t.uid !== null)
          .map((t) => ({ t, c: state.you.board.find((x) => x.uid === t.uid) }))
          .filter(({ c }) => c && power >= c.hp && creatureValue(state, "you", c) >= creatureValue(state, "foe", attacker) - 2)
          .sort((a, b) => creatureValue(state, "you", b.c) - creatureValue(state, "you", a.c))[0];
        if (goodTrade) target = goodTrade.t;
      }
      if (!target) {
        const mustClear = targets.filter((t) => t.uid !== null);
        if (mustClear.length > 0 && !face) {
          target = mustClear.sort((a, b) => {
            const ca = state.you.board.find((x) => x.uid === a.uid);
            const cb = state.you.board.find((x) => x.uid === b.uid);
            return (ca ? ca.hp : 99) - (cb ? cb.hp : 99);
          })[0];
        } else if (face && (!careful || state.you.board.length === 0 || power >= 4 || state.you.hp <= 14)) {
          target = face;
        } else if (mustClear.length > 0) {
          target = mustClear[0];
        } else {
          target = face;
        }
      }
      if (!target) break;
      attack(state, "foe", attacker.uid, target);
    }
  });
  return steps;
}
