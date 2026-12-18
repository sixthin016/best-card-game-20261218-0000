# Tide & Ember — a duel of four suits

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/sixthin016/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/sixthin016/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

An original card duel against the **Keeper of the Deep Table**. Four suits —
▲ Ember, ≋ Tide, ✿ Grove, ■ Stone — each with its own colour, glyph and
temperament. Your ◆ energy grows every turn, the Keeper's next move is shown
as a visible **intent line**, and every keyword on the card face
(GUARD / SWIFT / DRAIN / SPARK / MEND / DRAW / RALLY) does exactly what it says.

## How it plays

- 24 unique cards (16 creatures, 8 spells) in 30-card decks; opening hand 4,
  draw 1 a turn, board up to 5 creatures a side, hand up to 8.
- Energy ◆ grows +1 per turn (cap 10) and refills. Creatures arrive with
  summoning sickness unless SWIFT; GUARD creatures must be attacked first;
  combat is simultaneous and DRAIN heals its hero.
- The Keeper AI plays, casts and attacks in animated steps, and telegraphs
  its plan first: *"Keeper intent — ⚔ strike for up to 7 · ◆ summon a 5◆
  creature · ✦ spark held"*. Three difficulties change its life total
  (24 / 30 / 36 ♥), its deck and how ruthlessly it trades.
- Synthesized WebAudio sound (suit motifs, combat thuds, win/lose jingles),
  drifting ember-and-spray particles, floating damage numbers, battle log,
  help overlay and end-of-duel statistics. No network, no assets, no build
  step — plain HTML/CSS/ES modules.

**Controls:** mouse for everything, or keys `1`–`8` play a hand card,
`Space` end turn, `H` help, `M` mute, `R` restart, `Esc` cancels targeting.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server 8080 --directory game
# then visit http://localhost:8080
```

Demo positions used for the screenshots (real game states, deterministic):
`?shot=battle`, `?shot=title`, `?shot=victory`, `?shot=defeat`.

## Hand it in (make.fun)

`main.ts` copies `game/` and `screenshots/` to the output folder and writes
`dossier.json` with the vendored `buildDossier` from `vendor/makefun-game.ts`:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/bcg-out node main.ts
```

## Layout

- `game/index.html` — title, battle table, end screen, help overlay
- `game/css/style.css` — deep-sea/ember table, cards, animations
- `game/src/cards.js` — the 24-card pool, suits, deck recipes, difficulties
- `game/src/engine.js` — rules: energy, combat, keywords, fatigue
- `game/src/ai.js` — Keeper intent line and turn logic
- `game/src/render.js` — table rendering, floating damage, spark bursts
- `game/src/audio.js` — synthesized WebAudio sound, no audio files
- `game/src/main.js` — screens, input, turn flow, particles, demo states
- `screenshots/` — real renders of the game (first by name is the cover)

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>

