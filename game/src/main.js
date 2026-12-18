// Tidebound controller: screens, input (mouse + keyboard), turn flow and the
// screenshot showcase states (?shot=title|table|win|loss).
import { CAPTAINS, KEYWORDS, cardById } from "./cards.js";
import {
  attack, attackTargets, canPlay, endTurn, newDuel, playCard, showcaseState,
} from "./engine.js";
import { planCaptainTurn } from "./ai.js";
import { captainBarEl, creatureEl, faceDownEl, handCardEl, logEl, tideBannerEl } from "./render.js";
import { isMuted, setMuted, sfx } from "./audio.js";

const app = document.getElementById("app");
const params = new URLSearchParams(location.search);
let state = null;
let screen = "title";
let chosenCaptain = "vex";
let chosenDifficulty = "storm";
let selectedHand = null; // hand index awaiting a target (targeted spell)
let selectedAttacker = null; // creature uid ready to attack
let busy = false;
let showHelp = false;

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};

function button(label, cls, onClick) {
  const b = el("button", cls, label);
  b.type = "button";
  b.addEventListener("click", () => { sfx.click(); onClick(); });
  return b;
}

function startDuel(seed) {
  state = newDuel({
    captainId: chosenCaptain,
    difficulty: chosenDifficulty,
    seed: seed || params.get("seed") || ("harbor-" + Math.floor(Math.random() * 1e9)),
  });
  screen = "duel";
  selectedHand = null;
  selectedAttacker = null;
  busy = false;
  sfx.tide();
  render();
}

function render() {
  app.replaceChildren();
  if (screen === "title") return renderTitle();
  renderDuel();
  if (state && state.winner) renderEndOverlay();
  if (showHelp) renderHelp();
}

function renderTitle() {
  const wrap = el("div", "screen title-screen");
  wrap.append(el("div", "title-anchor", "⚓"));
  wrap.append(el("h1", "game-title", "TIDEBOUND"));
  wrap.append(el("div", "game-subtitle", "Harbor Card Duel — outplay the captains, ride the tide"));
  wrap.append(el("p", "title-blurb",
    "Play creatures and spells with energy, guard your captain, and strike when the tide turns. " +
    "The tide changes every round: Rising grants energy, High empowers SURGE, Ebb discounts creatures, Low draws cards."));
  wrap.append(el("h2", "pick-label", "Choose your rival captain"));
  const captains = el("div", "captain-pick");
  for (const c of CAPTAINS) {
    const card = button("", "captain-card" + (chosenCaptain === c.id ? " chosen" : ""), () => {
      chosenCaptain = c.id; render();
    });
    card.append(el("div", "captain-card-face", c.face));
    card.append(el("div", "captain-card-name", c.name));
    card.append(el("div", "captain-card-title", c.title));
    card.append(el("div", "captain-card-passive", c.passive));
    card.append(el("div", "captain-card-hp", `♥ ${c.hp} life · 24-card deck`));
    captains.append(card);
  }
  wrap.append(captains);
  const diffs = el("div", "difficulty-row");
  for (const [id, label] of [["calm", "🌤️ Calm"], ["storm", "⛈️ Storm"], ["maelstrom", "🌀 Maelstrom"]]) {
    diffs.append(button(label, "diff-btn" + (chosenDifficulty === id ? " chosen" : ""), () => {
      chosenDifficulty = id; render();
    }));
  }
  wrap.append(diffs);
  wrap.append(button("⚔  Start the duel", "start-btn", () => startDuel()));
  wrap.append(el("div", "title-keys", "Mouse or keys 1–8 to play · Enter ends turn · H help · M mute"));
  app.append(wrap);
}

function legalTargetUids() {
  if (selectedAttacker != null) return attackTargets(state, "you");
  if (selectedHand != null) {
    const def = cardById(state.you.hand[selectedHand].id);
    if (def.spell === "damage") {
      return [
        ...state.foe.board.map((c) => ({ side: "foe", uid: c.uid })),
        ...state.you.board.map((c) => ({ side: "you", uid: c.uid })),
        { side: "foe", uid: null }, { side: "you", uid: null },
      ];
    }
    if (def.spell === "bounce") return state.foe.board.map((c) => ({ side: "foe", uid: c.uid }));
  }
  return [];
}

function renderDuel() {
  const foeTurn = state.turn === "foe" || busy;
  const targets = legalTargetUids();
  const targetable = (side, uid) => targets.some((t) => t.side === side && t.uid === uid);
  const wrap = el("div", "screen duel-screen");

  const foeHand = el("div", "foe-hand");
  for (let i = 0; i < state.foe.hand.length; i++) foeHand.append(faceDownEl());
  const foeBar = captainBarEl(state, "foe", { targetable: targetable("foe", null) });
  foeBar.addEventListener("click", () => onCaptainClicked("foe"));
  wrap.append(foeBar, foeHand);

  const foeBoard = el("div", "board foe-board");
  if (state.foe.board.length === 0) foeBoard.append(el("div", "board-empty", "The far pier is empty — strike the captain!"));
  for (const c of state.foe.board) {
    const node = creatureEl(state, "foe", c, { targetable: targetable("foe", c.uid), foeTurn });
    node.addEventListener("click", () => onCreatureClicked("foe", c.uid));
    foeBoard.append(node);
  }
  wrap.append(foeBoard);
  wrap.append(tideBannerEl(state));

  const yourBoard = el("div", "board your-board");
  if (state.you.board.length === 0) yourBoard.append(el("div", "board-empty", "Your pier is empty — play a creature from your hand."));
  for (const c of state.you.board) {
    const node = creatureEl(state, "you", c, {
      selected: selectedAttacker === c.uid, targetable: targetable("you", c.uid), foeTurn,
    });
    node.addEventListener("click", () => onCreatureClicked("you", c.uid));
    yourBoard.append(node);
  }
  wrap.append(yourBoard);

  const yourBar = captainBarEl(state, "you", { targetable: targetable("you", null) });
  yourBar.addEventListener("click", () => onCaptainClicked("you"));
  wrap.append(yourBar);

  const hand = el("div", "hand");
  state.you.hand.forEach((card, i) => {
    const node = handCardEl(state, card, {
      playable: !foeTurn && canPlay(state, "you", i),
      selected: selectedHand === i,
      hotkey: String(i + 1),
    });
    node.addEventListener("click", () => onHandClicked(i));
    hand.append(node);
  });
  wrap.append(hand);

  const controls = el("div", "controls");
  const hint = foeTurn ? `${state.captain.name} is thinking…`
    : selectedAttacker != null ? "Choose a target to attack (Esc to cancel)"
    : selectedHand != null ? "Choose a target for your spell (Esc to cancel)"
    : "Play cards, then click a READY creature to attack.";
  controls.append(el("div", "hint", hint));
  const endBtn = button(foeTurn ? "…" : "End turn ⏎", "end-turn-btn", onEndTurn);
  endBtn.disabled = foeTurn || !!state.winner;
  controls.append(endBtn);
  controls.append(button("? Help (H)", "small-btn", () => { showHelp = true; render(); }));
  controls.append(button(isMuted() ? "🔇 Sound (M)" : "🔊 Sound (M)", "small-btn", toggleMute));
  controls.append(button("↺ New duel", "small-btn", () => { screen = "title"; render(); }));
  wrap.append(controls);
  wrap.append(logEl(state));
  app.append(wrap);
}

function onHandClicked(index) {
  if (busy || state.turn !== "you" || state.winner) return;
  if (!canPlay(state, "you", index)) { sfx.hurt(); return; }
  const def = cardById(state.you.hand[index].id);
  selectedAttacker = null;
  if (def.kind === "spell" && (def.spell === "damage" || def.spell === "bounce")) {
    selectedHand = selectedHand === index ? null : index;
    sfx.click();
    render();
    return;
  }
  selectedHand = null;
  playCard(state, "you", index);
  sfx.play();
  afterAction();
}

function onCreatureClicked(side, uid) {
  if (busy || state.winner) return;
  if (selectedHand != null && legalTargetUids().some((t) => t.side === side && t.uid === uid)) {
    const index = selectedHand;
    selectedHand = null;
    playCard(state, "you", index, { side, uid });
    sfx.spell();
    afterAction();
    return;
  }
  if (side === "you" && state.turn === "you") {
    const c = state.you.board.find((x) => x.uid === uid);
    if (c && c.ready) {
      selectedAttacker = selectedAttacker === uid ? null : uid;
      selectedHand = null;
      sfx.click();
      render();
    }
    return;
  }
  if (side === "foe" && selectedAttacker != null) {
    const attacker = selectedAttacker;
    selectedAttacker = null;
    const res = attack(state, "you", attacker, { side: "foe", uid });
    if (res.ok) sfx.attack();
    afterAction();
  }
}

function onCaptainClicked(side) {
  if (busy || state.winner) return;
  if (selectedHand != null && legalTargetUids().some((t) => t.side === side && t.uid === null)) {
    const index = selectedHand;
    selectedHand = null;
    playCard(state, "you", index, { side, uid: null });
    sfx.spell();
    afterAction();
    return;
  }
  if (side === "foe" && selectedAttacker != null) {
    const attacker = selectedAttacker;
    selectedAttacker = null;
    const res = attack(state, "you", attacker, { side: "foe", uid: null });
    if (res.ok) sfx.attack(); else sfx.hurt();
    afterAction();
  }
}

function afterAction() {
  if (state.winner) {
    if (state.winner === "you") sfx.win(); else sfx.loss();
  }
  render();
}

function onEndTurn() {
  if (busy || state.turn !== "you" || state.winner) return;
  selectedHand = null;
  selectedAttacker = null;
  busy = true;
  endTurn(state);
  sfx.tide();
  render();
  const steps = planCaptainTurn(state);
  let i = 0;
  const runStep = () => {
    if (i < steps.length && !state.winner) {
      steps[i++]();
      sfx.play();
      render();
      setTimeout(runStep, 750);
      return;
    }
    if (!state.winner) endTurn(state);
    busy = false;
    if (state.winner) { if (state.winner === "you") sfx.win(); else sfx.loss(); }
    else sfx.draw();
    render();
  };
  setTimeout(runStep, 650);
}

function renderEndOverlay() {
  const won = state.winner === "you";
  const overlay = el("div", "overlay");
  const panel = el("div", "end-panel " + (won ? "win" : "loss"));
  panel.append(el("div", "end-icon", won ? "🏆" : "🌊"));
  panel.append(el("h1", "end-title", won ? "VICTORY!" : "DEFEAT"));
  panel.append(el("p", "end-text", won
    ? `${state.captain.name}'s flag comes down. The harbor is yours — the tide salutes you.`
    : `${state.captain.name} keeps the pier this time. The tide always turns; sail again.`));
  const stats = el("div", "end-stats");
  const rows = [
    ["Rounds", state.round],
    ["Cards played", state.stats.played],
    ["Damage dealt", state.stats.damageDealt],
    ["Your life left", Math.max(0, state.you.hp)],
    ["Rival life left", Math.max(0, state.foe.hp)],
  ];
  for (const [k, v] of rows) {
    const row = el("div", "stat-row");
    row.append(el("span", "", k), el("strong", "", String(v)));
    stats.append(row);
  }
  panel.append(stats);
  const actions = el("div", "end-actions");
  actions.append(button("↺ Rematch", "start-btn", () => startDuel()));
  actions.append(button("Choose another captain", "small-btn light", () => { screen = "title"; state = null; render(); }));
  panel.append(actions);
  overlay.append(panel);
  app.append(overlay);
}

function renderHelp() {
  const overlay = el("div", "overlay");
  const panel = el("div", "help-panel");
  panel.append(el("h2", "", "How to play Tidebound"));
  const lines = [
    "Each round the tide turns: 🌅 Rising (+1 energy), 🌊 High (SURGE +2 attack), 🌇 Ebb (creatures cost 1 less), 🌙 Low (draw an extra card).",
    "Energy refills and grows by 1 every round. Play creatures to your pier (max 5) and cast spells from your hand.",
    "A creature can attack from the next round (SWIFT attacks at once). Click a READY creature, then click its target.",
    "GUARD creatures must be attacked before anything behind them. Attacking a creature means it hits back.",
    "Reduce the rival captain to 0 life before they do the same to you. An empty deck causes growing fatigue.",
  ];
  for (const line of lines) panel.append(el("p", "help-line", line));
  const kw = el("div", "help-kw");
  for (const info of Object.values(KEYWORDS)) {
    kw.append(el("div", "help-kw-row", `${info.label} — ${info.hint}`));
  }
  panel.append(kw);
  panel.append(button("Back to the duel", "start-btn", () => { showHelp = false; render(); }));
  overlay.append(panel);
  app.append(overlay);
}

function toggleMute() {
  setMuted(!isMuted());
  render();
}

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "m") return toggleMute();
  if (key === "h") { showHelp = !showHelp; return render(); }
  if (screen === "title") {
    if (key === "enter") startDuel();
    return;
  }
  if (!state || busy) return;
  if (key === "escape") { selectedHand = null; selectedAttacker = null; showHelp = false; return render(); }
  if (key === "enter") return onEndTurn();
  const n = Number.parseInt(key, 10);
  if (n >= 1 && n <= state.you.hand.length) onHandClicked(n - 1);
});

// Screenshot showcase: deterministic real states, no animation timers.
const shot = params.get("shot");
if (shot === "title") {
  screen = "title";
  render();
} else if (shot === "table" || shot === "win" || shot === "loss") {
  state = showcaseState(shot);
  screen = "duel";
  render();
} else {
  render();
}
