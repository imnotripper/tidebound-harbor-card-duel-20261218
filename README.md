[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/imnotripper/tidebound-harbor-card-duel-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/imnotripper/tidebound-harbor-card-duel-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

# Tidebound — Harbor Card Duel

A complete card duel in the browser: play creatures and spells with energy,
guard your captain behind a brass crab, and strike when the tide turns. The
tide changes the rules every round, three rival captains play three different
decks with passives you can read and counter, and every card combines with the
tide in more than one way.

![Mid-duel at High Tide: both piers, both captains' life, energy, your hand with costs, and READY creatures](screenshots/1-table.jpg)

**▶ Play it live:** https://imnotripper.github.io/tidebound-harbor-card-duel-20261218/game/

## How to play

- **The tide turns every round.** 🌅 Rising: +1 energy. 🌊 High: SURGE
  creatures hit for +2. 🌇 Ebb: creatures cost 1 less. 🌙 Low: draw an extra
  card. Plan your hand around the next tide, not just this one.
- **Energy** refills and grows by 1 each round (cap 8). Play creatures to your
  pier (max 5) and cast spells from your hand.
- **Attacking:** a creature attacks from the next round (SWIFT attacks at
  once). Click a READY creature, then its target. GUARD creatures must be
  attacked first, and a defender hits back.
- **Keywords:** GUARD, SWIFT, SPLASH (1 to neighbours), MEND (heal on play),
  SURGE (+2 at High Tide), CHART (draw on play). Six spells: Harpoon, Lantern
  Oil, Patch the Sails, Riptide, Broadside, Fair Wind.
- **Rivals:** Captain Vex (storm aggro, +1 attack at High Tide), Mara the Deep
  (heals every turn, big Deep creatures), Old Bram (draws at Low Tide, walls
  and removal). Three difficulties: Calm, Storm, Maelstrom.
- **Controls:** mouse, or keys 1–8 to play a card, Enter to end turn, Esc to
  cancel, H for help, M to mute. Win and loss screens show your duel stats,
  with rematch or a new captain one click away.
- An empty deck causes growing fatigue, so stalling forever loses.

## Run it

Static, no network, no dependencies:

```sh
node serve.ts        # http://localhost:8080
node tools/sim-test.mjs   # headless balance sim: greedy bot vs every captain
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in: game/ + screenshots/ + dossier.json
```

Add `?seed=anything` to replay the same shuffle, or `?shot=title|table|win|loss`
for the deterministic showcase states used for the screenshots.

## Structure

- `game/src/cards.js` — the card pool, suits, keywords, captains, tides
- `game/src/engine.js` — pure rules: turns, energy, combat, spells, fatigue
- `game/src/ai.js` — captain AI: develops, removes threats, trades up, takes lethal
- `game/src/render.js` — cards, creatures, captain bars, tide banner
- `game/src/main.js` — screens, mouse + keyboard input, turn flow
- `game/src/audio.js` — synthesized harbour sounds, no audio files
- `game/src/rng.js` — seeded shuffle, same seed same duel
- `main.ts` — deterministic hand-in that writes the dossier
