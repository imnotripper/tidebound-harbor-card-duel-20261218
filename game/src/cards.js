// Tidebound card pool: every creature and spell either captain can draw.
// Keywords: guard (must be attacked first), swift (attacks the turn it lands),
// splash (1 damage to neighbours of its target), mend (heals your captain when
// played), surge (+2 attack while the tide is High), draw (draw a card when played).
export const KEYWORDS = {
  guard: { label: "GUARD", hint: "Enemies must attack this first" },
  swift: { label: "SWIFT", hint: "Can attack the turn it is played" },
  splash: { label: "SPLASH", hint: "Also deals 1 to neighbours of its target" },
  mend: { label: "MEND", hint: "Heals your captain when played" },
  surge: { label: "SURGE", hint: "+2 attack while the tide is High" },
  draw: { label: "CHART", hint: "Draw a card when played" },
};

export const CREATURES = [
  { id: "gull-scout", name: "Gull Scout", cost: 1, atk: 1, hp: 3, kw: ["draw"], suit: "gull", art: "🕊️", text: "Knows every roof in the harbor." },
  { id: "storm-kite", name: "Storm Kite", cost: 1, atk: 2, hp: 2, kw: ["swift"], suit: "storm", art: "🪁", text: "Arrives before the thunder does." },
  { id: "dock-rat", name: "Dock Rat", cost: 1, atk: 2, hp: 1, kw: [], suit: "dock", art: "🐀", text: "Small teeth, big opinions." },
  { id: "lantern-eel", name: "Lantern Eel", cost: 2, atk: 3, hp: 3, kw: ["splash"], suit: "deep", art: "🐍", text: "Its light bites back." },
  { id: "rope-sprite", name: "Rope Sprite", cost: 2, atk: 2, hp: 4, kw: ["mend"], suit: "dock", art: "🧶", text: "Mends sails and captains alike.", mend: 3 },
  { id: "brass-crab", name: "Brass Crab", cost: 3, atk: 3, hp: 6, kw: ["guard"], suit: "dock", art: "🦀", text: "The pier gate, with claws." },
  { id: "tide-witch", name: "Tide Witch", cost: 3, atk: 4, hp: 4, kw: ["surge"], suit: "deep", art: "🧙‍♀️", text: "She does not ride the tide. She signs it." },
  { id: "harbor-seal", name: "Harbor Seal", cost: 3, atk: 3, hp: 5, kw: ["mend"], suit: "gull", art: "🦭", text: "Applauds every good decision.", mend: 4 },
  { id: "fog-duelist", name: "Fog Duelist", cost: 4, atk: 5, hp: 4, kw: ["swift"], suit: "storm", art: "🤺", text: "You hear the lunge, never see it." },
  { id: "anchor-golem", name: "Anchor Golem", cost: 4, atk: 4, hp: 8, kw: ["guard"], suit: "dock", art: "⚓", text: "It holds the harbor down." },
  { id: "reef-singer", name: "Reef Singer", cost: 4, atk: 4, hp: 6, kw: ["splash", "draw"], suit: "deep", art: "🧜‍♀️", text: "Every verse charts a new channel." },
  { id: "gale-rider", name: "Gale Rider", cost: 5, atk: 6, hp: 5, kw: ["swift", "surge"], suit: "storm", art: "🏇", text: "The wind files a complaint. She ignores it." },
  { id: "kraken-pup", name: "Kraken Pup", cost: 5, atk: 7, hp: 6, kw: [], suit: "deep", art: "🦑", text: "Only a pup. Only seven arms so far." },
  { id: "lighthouse-keeper", name: "Lighthouse Keeper", cost: 5, atk: 4, hp: 9, kw: ["guard", "mend"], suit: "gull", art: "🗼", text: "Keeps the light. Keeps you alive.", mend: 5 },
  { id: "old-turtle", name: "Old Mother Turtle", cost: 6, atk: 6, hp: 10, kw: ["guard", "splash"], suit: "deep", art: "🐢", text: "The harbor was built around her nap." },
  { id: "storm-whale", name: "Storm Whale", cost: 7, atk: 9, hp: 9, kw: ["splash", "surge"], suit: "storm", art: "🐋", text: "When she breaches, weather happens." },
];

export const SPELLS = [
  { id: "harpoon", name: "Harpoon", cost: 2, spell: "damage", amount: 3, suit: "dock", art: "🔱", text: "Deal 3 damage to any creature or captain." },
  { id: "lantern-oil", name: "Lantern Oil", cost: 2, spell: "draw", amount: 2, suit: "gull", art: "🏮", text: "Draw 2 cards." },
  { id: "patch-sails", name: "Patch the Sails", cost: 2, spell: "heal", amount: 6, suit: "gull", art: "⛵", text: "Restore 6 life to your captain." },
  { id: "riptide", name: "Riptide", cost: 3, spell: "bounce", amount: 0, suit: "deep", art: "🌊", text: "Return an enemy creature to its owner's hand." },
  { id: "broadside", name: "Broadside", cost: 4, spell: "sweep", amount: 2, suit: "storm", art: "💣", text: "Deal 2 damage to every enemy creature." },
  { id: "fair-wind", name: "Fair Wind", cost: 1, spell: "energy", amount: 2, suit: "storm", art: "💨", text: "Gain 2 energy this turn. Draw a card." },
];

export const ALL_CARDS = [...CREATURES.map((c) => ({ ...c, kind: "creature" })), ...SPELLS.map((c) => ({ ...c, kind: "spell" }))];
export const cardById = (id) => ALL_CARDS.find((c) => c.id === id);

export const SUITS = {
  gull: { label: "Gull", color: "#ffd166" },
  dock: { label: "Dock", color: "#f4a261" },
  deep: { label: "Deep", color: "#4cc9f0" },
  storm: { label: "Storm", color: "#c77dff" },
};

// Three rival captains: same rules, different decks and a passive you can read
// and play around. The player picks who to duel on the title screen.
export const CAPTAINS = [
  {
    id: "vex", name: "Captain Vex", title: "the Storm Smuggler", face: "🦜", hp: 34,
    passive: "Vex's creatures have +1 attack while the tide is High.",
    deck: ["storm-kite", "storm-kite", "dock-rat", "lantern-eel", "lantern-eel", "tide-witch", "tide-witch", "fog-duelist", "fog-duelist", "gale-rider", "gale-rider", "storm-whale", "harpoon", "harpoon", "broadside", "fair-wind", "fair-wind", "gull-scout", "brass-crab", "kraken-pup", "reef-singer", "lantern-oil", "riptide", "anchor-golem"],
  },
  {
    id: "mara", name: "Mara the Deep", title: "Keeper of the Sunken Bell", face: "🐙", hp: 32,
    passive: "Mara heals 1 life at the start of her turn.",
    deck: ["gull-scout", "rope-sprite", "rope-sprite", "lantern-eel", "harbor-seal", "harbor-seal", "brass-crab", "brass-crab", "tide-witch", "reef-singer", "reef-singer", "kraken-pup", "kraken-pup", "old-turtle", "lighthouse-keeper", "anchor-golem", "riptide", "riptide", "patch-sails", "lantern-oil", "harpoon", "broadside", "gale-rider", "storm-whale"],
  },
  {
    id: "bram", name: "Old Bram", title: "Harbor Master, Retired Twice", face: "🦉", hp: 34,
    passive: "Bram draws an extra card whenever the tide turns Low.",
    deck: ["gull-scout", "gull-scout", "dock-rat", "dock-rat", "rope-sprite", "brass-crab", "harbor-seal", "anchor-golem", "anchor-golem", "lighthouse-keeper", "lighthouse-keeper", "fog-duelist", "tide-witch", "reef-singer", "old-turtle", "kraken-pup", "lantern-oil", "lantern-oil", "patch-sails", "patch-sails", "harpoon", "broadside", "fair-wind", "gale-rider"],
  },
];

export const PLAYER_DECK = [
  "gull-scout", "gull-scout", "storm-kite", "dock-rat", "lantern-eel", "lantern-eel",
  "rope-sprite", "brass-crab", "brass-crab", "tide-witch", "tide-witch", "harbor-seal",
  "fog-duelist", "anchor-golem", "reef-singer", "gale-rider", "kraken-pup", "lighthouse-keeper",
  "old-turtle", "storm-whale", "harpoon", "harpoon", "lantern-oil", "broadside",
  "patch-sails", "riptide", "fair-wind", "fair-wind",
];

// The tide turns every round and both captains feel it: plan around it.
export const TIDES = [
  { id: "rising", label: "Rising Tide", icon: "🌅", hint: "Both captains gain +1 energy this round" },
  { id: "high", label: "High Tide", icon: "🌊", hint: "SURGE creatures hit for +2" },
  { id: "ebb", label: "Ebb Tide", icon: "🌇", hint: "Creatures played this round cost 1 less" },
  { id: "low", label: "Low Tide", icon: "🌙", hint: "Both captains draw an extra card" },
];
