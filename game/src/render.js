// DOM rendering for Tidebound: cards, creatures, captain bars and the tide
// banner. Pure presentation — every number shown comes from the engine.
import { KEYWORDS, SUITS, cardById } from "./cards.js";
import { attackOf, effectiveCost, tideOf } from "./engine.js";

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};

export function keywordChips(kwList) {
  const row = el("div", "kw-row");
  for (const kw of kwList || []) {
    const chip = el("span", "kw kw-" + kw, KEYWORDS[kw].label);
    chip.title = KEYWORDS[kw].hint;
    row.append(chip);
  }
  return row;
}

export function handCardEl(state, card, { playable, selected, hotkey }) {
  const def = cardById(card.id);
  const cost = effectiveCost(state, def);
  const node = el("button", "card suit-" + def.suit + (playable ? " playable" : " dim") + (selected ? " selected" : ""));
  node.type = "button";
  node.dataset.uid = card.uid;
  node.title = def.text;
  const top = el("div", "card-top");
  top.append(el("span", "cost", String(cost)));
  if (cost !== def.cost) top.querySelector(".cost").classList.add("discount");
  top.append(el("span", "card-name", def.name));
  node.append(top);
  node.append(el("div", "card-art", def.art));
  node.append(el("div", "card-suit", SUITS[def.suit].label + (def.kind === "spell" ? " spell" : "")));
  if (def.kind === "creature") {
    node.append(keywordChips(def.kw));
    const stats = el("div", "card-stats");
    stats.append(el("span", "atk", "⚔ " + def.atk), el("span", "hp", "♥ " + def.hp));
    node.append(stats);
  } else {
    node.append(el("div", "card-text", def.text));
  }
  if (hotkey) node.append(el("span", "hotkey", hotkey));
  return node;
}

export function creatureEl(state, side, creature, { selected, targetable, foeTurn }) {
  const def = cardById(creature.id);
  const power = attackOf(state, side, creature);
  const node = el("button", "creature suit-" + def.suit);
  node.type = "button";
  node.dataset.uid = creature.uid;
  node.dataset.side = side;
  if (selected) node.classList.add("selected");
  if (targetable) node.classList.add("targetable");
  if (side === "you" && creature.ready && !foeTurn) node.classList.add("ready");
  if (!creature.ready && side === "you") node.classList.add("spent");
  node.title = `${def.name} — ${def.text}`;
  node.append(el("div", "creature-art", def.art));
  node.append(el("div", "creature-name", def.name));
  node.append(keywordChips(creature.kw));
  const stats = el("div", "card-stats");
  const atk = el("span", "atk" + (power !== creature.atk ? " boosted" : ""), "⚔ " + power);
  const hp = el("span", "hp" + (creature.hp < creature.maxHp ? " wounded" : ""), "♥ " + creature.hp);
  stats.append(atk, hp);
  node.append(stats);
  if (side === "you" && creature.ready && !foeTurn) node.append(el("div", "ready-tag", "READY"));
  return node;
}

export function faceDownEl() {
  const node = el("div", "card-back");
  node.append(el("div", "card-back-mark", "⚓"));
  return node;
}

export function captainBarEl(state, side, { targetable }) {
  const s = state[side];
  const isFoe = side === "foe";
  const node = el("div", "captain-bar" + (targetable ? " targetable" : ""));
  node.dataset.side = side;
  const face = el("div", "captain-face", isFoe ? state.captain.face : "🧭");
  const info = el("div", "captain-info");
  info.append(el("div", "captain-name", isFoe ? state.captain.name : "You, Harbor Challenger"));
  const sub = isFoe
    ? `${state.captain.title} · deck ${s.deck.length} · hand ${s.hand.length}`
    : `deck ${s.deck.length} · discard ${s.discard.length}`;
  info.append(el("div", "captain-sub", sub));
  const hpWrap = el("div", "hp-wrap");
  const pct = Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100));
  const bar = el("div", "hp-bar");
  const fill = el("div", "hp-fill" + (pct <= 30 ? " low" : ""));
  fill.style.width = pct + "%";
  bar.append(fill);
  hpWrap.append(bar, el("span", "hp-num", `♥ ${Math.max(0, s.hp)} / ${s.maxHp}`));
  info.append(hpWrap);
  node.append(face, info);
  if (!isFoe) {
    const energy = el("div", "energy");
    energy.append(el("span", "energy-label", "Energy"));
    const pips = el("div", "pips");
    const shown = Math.max(s.maxEnergy, s.energy);
    for (let i = 0; i < shown; i++) {
      pips.append(el("span", "pip" + (i < s.energy ? " full" : ""), "◆"));
    }
    energy.append(pips, el("span", "energy-num", `${s.energy}`));
    node.append(energy);
  } else {
    node.append(el("div", "passive", state.captain.passive));
  }
  return node;
}

export function tideBannerEl(state) {
  const tide = tideOf(state);
  const node = el("div", "tide-banner tide-" + tide.id);
  node.append(
    el("span", "tide-icon", tide.icon),
    el("span", "tide-label", `Round ${state.round} · ${tide.label}`),
    el("span", "tide-hint", tide.hint),
  );
  return node;
}

export function logEl(state) {
  const node = el("div", "battle-log");
  for (const line of state.log.slice(-4)) node.append(el("div", "log-line", line));
  return node;
}
