// Tide & Ember — application shell.
//
// Owns the screens (title / battle / end / help), mouse and keyboard input,
// the turn flow against the Keeper AI, sound cues for engine events, the
// drifting ember-and-spray particle backdrop, and the deterministic demo
// states behind ?shot=title|battle|victory|defeat that the screenshots are
// taken from. All rules live in engine.js; this file only asks and paints.

import { cardById, DIFFICULTIES } from './cards.js';
import {
  attack, canAttack, createGame, findCreature, playBlockReason, playCard,
  pushLog,
} from './engine.js';
import { planIntent, takeEnemyTurn } from './ai.js';
import { renderBattle, renderEnd, spawnFx } from './render.js';
import {
  attackSound, clickSound, defeatSound, deniedSound, drawSound, healSound,
  hurtSound, isMuted, playCardSound, sparkSound, toggleMute, turnSound,
  victorySound,
} from './audio.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

let difficulty = 'keeper';
let state = null;
const ui = {
  busy: false,
  selectedAttacker: null,
  targeting: null, // {handUid, cardId} while choosing a spell target
  hint: 'Play a card, then attack with a glowing creature.',
};

/** Show exactly one main screen. */
function showScreen(name) {
  for (const id of ['title-screen', 'battle-screen', 'end-screen']) {
    $(id).classList.toggle('hidden', id !== `${name}-screen`);
  }
}

/** Repaint the battle and play the sounds/fx an event batch implies. */
function paint(events = []) {
  if (!state) return;
  renderBattle(state, ui);
  spawnFx(events);
  for (const ev of events) {
    if (ev.type === 'play') playCardSound(ev.suit);
    else if (ev.type === 'attack') attackSound();
    else if (ev.type === 'damage') hurtSound(ev.amount);
    else if (ev.type === 'heal' || ev.type === 'buff' || ev.type === 'rally') healSound();
    else if (ev.type === 'draw' && ev.side === 'player') drawSound(1);
    else if (ev.type === 'turnStart') turnSound(ev.side === 'player');
  }
  if (events.some((e) => e.type === 'play'
    && cardById(e.cardId).effect?.type === 'spark')) sparkSound();
}

/** Refresh the hint line from the current selection. */
function refreshHint() {
  if (!state || state.phase !== 'battle') return;
  if (ui.busy) ui.hint = "The Keeper moves — watch its intent come true…";
  else if (ui.targeting) {
    const card = cardById(ui.targeting.cardId);
    ui.hint = `${card.name}: choose a highlighted target ◎ (Esc cancels).`;
  } else if (ui.selectedAttacker) {
    const c = findCreature(state, 'player', ui.selectedAttacker);
    ui.hint = c
      ? `${cardById(c.cardId).name} ready — click a highlighted target ◎.`
      : 'Choose a target ◎.';
  } else if (state.player.board.some(canAttack)) {
    ui.hint = 'A glowing creature can attack — click it, then its target.';
  } else if (state.player.hand.some((h) => !playBlockReason(state, 'player', h.uid))) {
    ui.hint = 'Play a glowing card (keys 1–8), then End Turn.';
  } else {
    ui.hint = 'Nothing left to play — End Turn (Space) and draw.';
  }
}

/** Start a fresh duel at the chosen difficulty. */
function startDuel(seed) {
  state = createGame(difficulty, seed);
  ui.busy = false;
  ui.selectedAttacker = null;
  ui.targeting = null;
  state.intent = planIntent(state);
  refreshHint();
  showScreen('battle');
  paint();
}

/** After any action, move to the end screen if the duel finished. */
function maybeFinish() {
  if (!state || state.phase === 'battle') return false;
  ui.busy = true;
  ui.selectedAttacker = null;
  ui.targeting = null;
  paint();
  if (state.phase === 'victory') victorySound();
  else defeatSound();
  setTimeout(() => {
    renderEnd(state);
    showScreen('end');
    ui.busy = false;
  }, 1100);
  return true;
}

/** Play (or begin targeting) the hand card at an index / uid. */
function chooseHandCard(handUid) {
  if (!state || ui.busy || state.phase !== 'battle' || state.active !== 'player') return;
  const inst = state.player.hand.find((h) => h.uid === handUid);
  if (!inst) return;
  const card = cardById(inst.cardId);
  if (ui.targeting?.handUid === handUid) {
    ui.targeting = null;
    refreshHint();
    paint();
    return;
  }
  const reason = playBlockReason(state, 'player', handUid);
  if (reason) {
    deniedSound();
    ui.hint = `${card.name}: ${reason}.`;
    paint();
    return;
  }
  ui.selectedAttacker = null;
  if (card.kind === 'spell' && card.effect.target !== 'none') {
    ui.targeting = { handUid, cardId: card.id };
    clickSound();
    refreshHint();
    paint();
    return;
  }
  ui.targeting = null;
  const result = playCard(state, 'player', handUid);
  if (result.ok) state.intent = planIntent(state);
  refreshHint();
  paint(result.events);
  maybeFinish();
}

/** Resolve a click on a creature or hero as target / attacker selection. */
function chooseTarget(ref) {
  if (!state || ui.busy || state.phase !== 'battle' || state.active !== 'player') return;

  if (ui.targeting) {
    const result = playCard(state, 'player', ui.targeting.handUid, ref);
    if (!result.ok) {
      deniedSound();
      ui.hint = 'That is not a legal target ◎ — pick a highlighted one.';
      paint();
      return;
    }
    ui.targeting = null;
    state.intent = planIntent(state);
    refreshHint();
    paint(result.events);
    maybeFinish();
    return;
  }

  if (ref.type === 'creature' && ref.side === 'player') {
    const creature = findCreature(state, 'player', ref.uid);
    if (creature && canAttack(creature)) {
      ui.selectedAttacker = ui.selectedAttacker === ref.uid ? null : ref.uid;
      clickSound();
      refreshHint();
      paint();
      return;
    }
    if (!ui.selectedAttacker) {
      deniedSound();
      ui.hint = creature?.sick
        ? `${cardById(creature.cardId).name} just arrived — it attacks next turn (SWIFT excepted).`
        : 'That creature cannot attack right now.';
      paint();
      return;
    }
  }

  if (ui.selectedAttacker) {
    const result = attack(state, 'player', ui.selectedAttacker, ref);
    if (!result.ok) {
      deniedSound();
      ui.hint = `${result.reason}.`;
      paint();
      return;
    }
    ui.selectedAttacker = null;
    state.intent = planIntent(state);
    refreshHint();
    paint(result.events);
    maybeFinish();
  }
}

/** End the player's turn and let the Keeper move in animated steps. */
async function endTurn() {
  if (!state || ui.busy || state.phase !== 'battle' || state.active !== 'player') return;
  ui.busy = true;
  ui.selectedAttacker = null;
  ui.targeting = null;
  refreshHint();
  paint();
  await takeEnemyTurn(state, {
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    render: (events) => { refreshHint(); paint(events); },
  });
  ui.busy = false;
  refreshHint();
  paint();
  maybeFinish();
}

/** Wire every button, the delegated table clicks and the keyboard. */
function wireInput() {
  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      difficulty = btn.dataset.diff;
      document.querySelectorAll('.diff-btn').forEach((b) => {
        b.classList.toggle('selected', b === btn);
        b.setAttribute('aria-checked', String(b === btn));
      });
      clickSound();
    });
  });
  $('start-btn').addEventListener('click', () => startDuel());
  $('again-btn').addEventListener('click', () => startDuel());
  $('title-btn').addEventListener('click', () => showScreen('title'));
  $('end-turn-btn').addEventListener('click', endTurn);
  $('restart-btn').addEventListener('click', () => startDuel());
  $('help-btn').addEventListener('click', () => $('help-overlay').classList.remove('hidden'));
  $('help-close').addEventListener('click', () => $('help-overlay').classList.add('hidden'));
  $('help-overlay').addEventListener('click', (e) => {
    if (e.target === $('help-overlay')) $('help-overlay').classList.add('hidden');
  });
  $('mute-btn').addEventListener('click', () => {
    const muted = toggleMute();
    $('mute-btn').innerHTML = muted ? '✕ Muted <kbd>M</kbd>' : '♪ Sound <kbd>M</kbd>';
  });

  $('battle-screen').addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const uid = Number(el.dataset.uid);
    if (el.dataset.action === 'hand') chooseHandCard(uid);
    else if (el.dataset.action === 'creature') {
      chooseTarget({ type: 'creature', side: el.dataset.side, uid });
    } else if (el.dataset.action === 'hero') {
      chooseTarget({ type: 'hero', side: el.dataset.side });
    }
  });

  document.addEventListener('keydown', (e) => {
    const helpOpen = !$('help-overlay').classList.contains('hidden');
    if (e.key === 'Escape') {
      if (helpOpen) $('help-overlay').classList.add('hidden');
      else if (ui.targeting || ui.selectedAttacker) {
        ui.targeting = null;
        ui.selectedAttacker = null;
        refreshHint();
        paint();
      }
      return;
    }
    if (helpOpen) return;
    const key = e.key.toLowerCase();
    if (key === 'h') $('help-overlay').classList.remove('hidden');
    else if (key === 'm') $('mute-btn').click();
    else if (key === 'r' && state) startDuel();
    else if (e.key === ' ' && state && !$('battle-screen').classList.contains('hidden')) {
      e.preventDefault();
      endTurn();
    } else if (/^[1-8]$/.test(e.key) && state) {
      const inst = state.player.hand[Number(e.key) - 1];
      if (inst) chooseHandCard(inst.uid);
    } else if (e.key === 'Enter' && !$('title-screen').classList.contains('hidden')) {
      startDuel();
    }
  });
}

/**
 * Drifting backdrop: ember sparks rise on the warm side, sea spray motes
 * sink on the cool side. Pure decoration on a fixed canvas.
 */
function startParticles() {
  const canvas = $('sea');
  const ctx = canvas.getContext('2d');
  let w = 0;
  let h = 0;
  const resize = () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);
  const motes = Array.from({ length: 90 }, () => ({
    x: Math.random(), y: Math.random(),
    r: 0.8 + Math.random() * 2.1,
    vx: (Math.random() - 0.5) * 0.00035,
    vy: (Math.random() - 0.62) * 0.00055,
    warm: Math.random() < 0.42,
    tw: Math.random() * Math.PI * 2,
  }));
  const frame = (t) => {
    ctx.clearRect(0, 0, w, h);
    for (const m of motes) {
      m.x = (m.x + m.vx + 1) % 1;
      m.y = (m.y + m.vy + 1) % 1;
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t / 900 + m.tw));
      ctx.beginPath();
      ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      ctx.fillStyle = m.warm
        ? `rgba(255, 150, 80, ${alpha})`
        : `rgba(120, 220, 240, ${alpha})`;
      ctx.fill();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Put a creature straight onto a board (demo positions only). */
function demoCreature(state, side, cardId, { atk, hp, sick = false } = {}) {
  const card = cardById(cardId);
  const creature = {
    uid: state.nextUid++, cardId,
    atk: atk ?? card.atk, hp: hp ?? card.hp, maxHp: card.hp,
    keywords: [...card.keywords], sick, ready: !sick,
  };
  if (hp !== undefined && hp > card.hp) creature.maxHp = hp;
  state[side].board.push(creature);
  return creature;
}

/** Replace a hand with named cards (demo positions only). */
function demoHand(state, side, cardIds) {
  state[side].hand = cardIds.map((cardId) => ({ uid: state.nextUid++, cardId }));
}

/**
 * Deterministic mid-duel position for screenshots: a crowded, readable
 * table on turn 6 with both boards developed, a full hand, spent life on
 * both heroes and the Keeper's intent showing. Built from real cards and
 * the real renderer — nothing is drawn by hand.
 */
function demoBattle() {
  difficulty = 'keeper';
  state = createGame('keeper', 20261218);
  state.turn = 6;
  state.player.hp = 24;
  state.enemy.hp = 21;
  state.player.maxEnergy = 7;
  state.player.energy = 6;
  state.enemy.maxEnergy = 6;
  state.enemy.energy = 0;
  state.player.board = [];
  state.enemy.board = [];
  demoCreature(state, 'enemy', 'basalt-warden', { hp: 4 });
  demoCreature(state, 'enemy', 'tide-leviathan', { hp: 6 });
  demoCreature(state, 'enemy', 'ash-hound');
  demoCreature(state, 'enemy', 'thorn-dryad', { sick: true });
  demoCreature(state, 'player', 'pyre-knight');
  demoCreature(state, 'player', 'reef-stalker', { hp: 2 });
  demoCreature(state, 'player', 'stag-of-dawn', { atk: 4, hp: 5 });
  demoCreature(state, 'player', 'pebble-golem');
  demoHand(state, 'player', [
    'ember-spark', 'grove-mend', 'obsidian-rhino',
    'tidal-surge', 'rallying-horn', 'magma-titan',
  ]);
  demoHand(state, 'enemy', ['pyre-blast', 'drowned-oracle', 'grove-elder', 'cinder-imp']);
  state.log = [];
  pushLog(state, '— Your turn 6 (7 ◆) —', 'sys');
  pushLog(state, 'Keeper plays Tide Leviathan (5 ⚔/7 ♥).');
  pushLog(state, 'Pyre Knight (3 ⚔) attacks Basalt Warden (2 ⚔).');
  pushLog(state, 'Reef Stalker strikes the Keeper for 2.', 'good');
  pushLog(state, 'You cast Ember Spark.', 'good');
  state.stats = { cardsPlayed: 9, damageDealt: 13, damageTaken: 8, creaturesSummoned: 6, spellsCast: 3 };
  state.intent = planIntent(state);
  ui.busy = false;
  ui.selectedAttacker = null;
  ui.targeting = null;
  refreshHint();
  showScreen('battle');
  paint();
}

/** Demo end screens with believable final statistics. */
function demoEnd(won) {
  demoBattle();
  state.phase = won ? 'victory' : 'defeat';
  if (won) state.enemy.hp = 0;
  else state.player.hp = 0;
  state.turn = won ? 9 : 11;
  state.stats = {
    cardsPlayed: won ? 14 : 16, damageDealt: won ? 34 : 19,
    damageTaken: won ? 12 : 31, creaturesSummoned: 9, spellsCast: 5,
  };
  renderEnd(state);
  showScreen('end');
}

/** Boot: input, particles, then title — or a ?shot= demo position. */
function boot() {
  wireInput();
  startParticles();
  const shot = params.get('shot');
  if (shot === 'battle') demoBattle();
  else if (shot === 'victory') demoEnd(true);
  else if (shot === 'defeat') demoEnd(false);
  else showScreen('title');
  // Exposed for automated play-testing; harmless in normal play.
  window.__tideEmber = { get state() { return state; }, startDuel, endTurn };
}

boot();

