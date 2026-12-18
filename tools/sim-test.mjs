// Headless balance check: a greedy bot plays the player side against every
// captain on every difficulty. Run: node tools/sim-test.mjs
import { attack, attackOf, attackTargets, canPlay, endTurn, newDuel, playCard } from "../game/src/engine.js";
import { planCaptainTurn } from "../game/src/ai.js";
import { cardById } from "../game/src/cards.js";

function greedyPlayerTurn(state) {
  let guard = 0;
  while (guard++ < 14 && !state.winner) {
    const playable = state.you.hand
      .map((card, i) => ({ i, def: cardById(card.id) }))
      .filter(({ i }) => canPlay(state, "you", i))
      .sort((a, b) => b.def.cost - a.def.cost);
    if (!playable.length) break;
    const { i, def } = playable[0];
    let target = null;
    if (def.spell === "damage") {
      const kill = state.foe.board.find((c) => c.hp <= def.amount);
      target = kill ? { side: "foe", uid: kill.uid } : { side: "foe", uid: null };
    }
    if (def.spell === "bounce") {
      const big = [...state.foe.board].sort((a, b) => b.atk - a.atk)[0];
      if (!big) break;
      target = { side: "foe", uid: big.uid };
    }
    if (def.spell === "heal" && state.you.hp > 22) break;
    if (def.spell === "sweep" && state.foe.board.length === 0) break;
    playCard(state, "you", i, target);
  }
  guard = 0;
  while (guard++ < 10 && !state.winner) {
    const ready = state.you.board.filter((c) => c.ready);
    if (!ready.length) break;
    const attacker = ready[0];
    const targets = attackTargets(state, "you");
    const face = targets.find((t) => t.uid === null);
    const killable = targets
      .filter((t) => t.uid !== null)
      .map((t) => state.foe.board.find((c) => c.uid === t.uid))
      .filter((c) => c && attackOf(state, "you", attacker) >= c.hp)
      .sort((a, b) => b.atk - a.atk)[0];
    const target = killable ? { side: "foe", uid: killable.uid } : face || targets[0];
    if (!target) break;
    attack(state, "you", attacker.uid, target);
  }
}

let failures = 0;
for (const captainId of ["vex", "mara", "bram"]) {
  for (const difficulty of ["calm", "storm", "maelstrom"]) {
    let wins = 0, losses = 0, draws = 0, rounds = 0;
    for (let seed = 0; seed < 40; seed++) {
      const state = newDuel({ captainId, difficulty, seed: "sim-" + seed });
      let turns = 0;
      while (!state.winner && turns++ < 80) {
        greedyPlayerTurn(state);
        if (state.winner) break;
        endTurn(state);
        for (const step of planCaptainTurn(state)) step();
        if (!state.winner) endTurn(state);
      }
      if (!state.winner) { failures++; console.log("NO WINNER", captainId, difficulty, seed); }
      if (state.winner === "you") wins++;
      else if (state.winner === "foe") losses++;
      else draws++;
      rounds += state.round;
    }
    console.log(`${captainId}/${difficulty}: greedy bot ${wins}W ${losses}L ${draws}D, avg ${(rounds / 40).toFixed(1)} rounds`);
  }
}
console.log(failures === 0 ? "sim ok: every duel terminates" : `sim FAILURES: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
