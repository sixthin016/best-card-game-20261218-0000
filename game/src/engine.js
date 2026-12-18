// Tide & Ember — rules engine.
//
// Pure game logic with no DOM: state in, mutations + effect events out. The
// renderer (render.js) and the Keeper AI (ai.js) both speak to this module,
// and the screenshot demo states in main.js build positions through the same
// functions a real game uses, so what the screenshots show is what plays.
//
// Core loop: energy ◆ grows by 1 each of your turns (cap 10) and refills;
// you draw a card, play creatures and spells from hand, then attack with
// ready creatures. GUARD creatures must be attacked first, SWIFT creatures
// attack the turn they arrive, DRAIN heals its hero for damage dealt.
// Reduce the opposing hero to 0 ♥ to win; an empty deck deals fatigue.

import { cardById, deckListFor, DIFFICULTIES } from './cards.js';

export const BOARD_LIMIT = 5;
export const HAND_LIMIT = 8;
export const ENERGY_CAP = 10;

/** Deterministic PRNG (mulberry32) so demo states and tests are stable. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates shuffle driven by the supplied rng; returns a new array. */
export function shuffled(ids, rng) {
  const out = [...ids];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The opposing side key. */
export function otherSide(side) {
  return side === 'player' ? 'enemy' : 'player';
}

/** Fresh per-side state: hero, piles, energy. */
function makeSide(hp) {
  return {
    hp, maxHp: hp,
    energy: 0, maxEnergy: 0,
    deck: [], hand: [], board: [], discard: 0, fatigue: 0,
  };
}

/**
 * Create a new duel. The player sits first with 1 ◆; the Keeper's first
 * turn will grow it to 1 ◆ as well. Opening hands are 4 cards each.
 */
export function createGame(difficultyKey = 'keeper', seed = (Math.random() * 1e9) | 0) {
  const diff = DIFFICULTIES[difficultyKey] ?? DIFFICULTIES.keeper;
  const rng = mulberry32(seed);
  const state = {
    difficulty: diff.key,
    phase: 'battle', // 'battle' | 'victory' | 'defeat'
    turn: 1,
    active: 'player',
    started: false,
    nextUid: 1,
    rng,
    player: makeSide(diff.playerHp),
    enemy: makeSide(diff.enemyHp),
    log: [],
    intent: '',
    stats: { cardsPlayed: 0, damageDealt: 0, damageTaken: 0, creaturesSummoned: 0, spellsCast: 0 },
  };
  state.player.deck = shuffled(deckListFor('player', diff.key), rng);
  state.enemy.deck = shuffled(deckListFor('enemy', diff.key), rng);
  drawCards(state, 'player', 4, []);
  drawCards(state, 'enemy', 4, []);
  state.player.maxEnergy = 1;
  state.player.energy = 1;
  state.started = true;
  pushLog(state, `The duel begins — ${diff.label}. You hold 4 cards and 1 ◆.`, 'sys');
  return state;
}

/** Append a battle-log line (newest last; renderer shows the tail). */
export function pushLog(state, text, cls = '') {
  state.log.push({ text, cls });
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
}

/** Wrap a card id as a hand instance with a unique id. */
function handInstance(state, cardId) {
  return { uid: state.nextUid++, cardId };
}

/**
 * Draw n cards for a side. A full hand burns the card; an empty deck deals
 * escalating fatigue damage to the hero instead. Events describe what
 * happened so the renderer can animate and log it.
 */
export function drawCards(state, side, n, events) {
  const s = state[side];
  for (let i = 0; i < n; i++) {
    if (state.phase !== 'battle') return;
    if (s.deck.length === 0) {
      s.fatigue += 1;
      damageHero(state, side, s.fatigue, events, 'fatigue');
      pushLog(state, `${side === 'player' ? 'Your' : "The Keeper's"} deck is empty — fatigue ${s.fatigue}.`, 'bad');
      continue;
    }
    const cardId = s.deck.pop();
    if (s.hand.length >= HAND_LIMIT) {
      s.discard += 1;
      pushLog(state, `${cardById(cardId).name} burned — hand full.`, 'bad');
      events.push({ type: 'burn', side, cardId });
    } else {
      s.hand.push(handInstance(state, cardId));
      events.push({ type: 'draw', side, cardId });
    }
  }
}

/**
 * Begin a side's turn: energy grows (cap 10) and refills, creatures wake,
 * and the side draws — except the very first turn of the duel, whose
 * opening hand and energy createGame already dealt.
 */
export function startTurn(state, side, events) {
  const s = state[side];
  state.active = side;
  s.maxEnergy = Math.min(ENERGY_CAP, s.maxEnergy + 1);
  s.energy = s.maxEnergy;
  for (const c of s.board) {
    c.ready = true;
    c.sick = false;
  }
  drawCards(state, side, 1, events);
  events.push({ type: 'turnStart', side, energy: s.energy });
}

/** Check for a finished duel after any hero damage or healing swing. */
export function checkEnd(state, events) {
  if (state.phase !== 'battle') return;
  if (state.enemy.hp <= 0) {
    state.phase = 'victory';
    pushLog(state, 'The Keeper sinks beneath the table. Victory!', 'good');
    events.push({ type: 'victory' });
  } else if (state.player.hp <= 0) {
    state.phase = 'defeat';
    pushLog(state, 'The deep closes over you. Defeat.', 'bad');
    events.push({ type: 'defeat' });
  }
}

/** Deal damage to a hero, tracking player-facing statistics. */
export function damageHero(state, side, amount, events, source = '') {
  if (amount <= 0 || state.phase !== 'battle') return;
  const s = state[side];
  s.hp -= amount;
  if (side === 'enemy') state.stats.damageDealt += amount;
  else state.stats.damageTaken += amount;
  events.push({ type: 'damage', target: { type: 'hero', side }, amount, source });
  checkEnd(state, events);
}

/** Heal a hero, never above its maximum. Returns the amount restored. */
export function healHero(state, side, amount, events) {
  const s = state[side];
  const healed = Math.min(amount, s.maxHp - s.hp);
  if (healed <= 0) return 0;
  s.hp += healed;
  events.push({ type: 'heal', target: { type: 'hero', side }, amount: healed });
  return healed;
}

/** Find a board creature by uid on one side (or null). */
export function findCreature(state, side, uid) {
  return state[side].board.find((c) => c.uid === uid) ?? null;
}

/** Remove dead creatures from both boards, logging each fall. */
export function sweepDeaths(state, events) {
  for (const side of ['player', 'enemy']) {
    const s = state[side];
    const dead = s.board.filter((c) => c.hp <= 0);
    if (!dead.length) continue;
    s.board = s.board.filter((c) => c.hp > 0);
    for (const c of dead) {
      s.discard += 1;
      pushLog(state, `${cardById(c.cardId).name} falls.`, side === 'enemy' ? 'good' : 'bad');
      events.push({ type: 'death', side, uid: c.uid, cardId: c.cardId });
    }
  }
}

/** Deal damage to a creature; deaths are swept by the caller. */
export function damageCreature(state, side, creature, amount, events, source = '') {
  if (amount <= 0) return;
  creature.hp -= amount;
  events.push({
    type: 'damage',
    target: { type: 'creature', side, uid: creature.uid },
    amount, source,
  });
}

/** Heal a creature up to its (possibly buffed) maximum. */
export function healCreature(state, side, creature, amount, events) {
  const healed = Math.min(amount, creature.maxHp - creature.hp);
  if (healed <= 0) return 0;
  creature.hp += healed;
  events.push({
    type: 'heal',
    target: { type: 'creature', side, uid: creature.uid },
    amount: healed,
  });
  return healed;
}

/** Does this creature currently have a keyword? */
export function hasKeyword(creature, keyword) {
  return creature.keywords.includes(keyword);
}

/** Creatures on a side that enemies are forced to attack first. */
export function guardsOf(state, side) {
  return state[side].board.filter((c) => hasKeyword(c, 'GUARD'));
}

/**
 * Legal attack targets for a ready creature of `side`: enemy GUARDs if any
 * stand, otherwise every enemy creature plus the enemy hero.
 */
export function validAttackTargets(state, side) {
  const foe = otherSide(side);
  const guards = guardsOf(state, foe);
  if (guards.length) {
    return guards.map((c) => ({ type: 'creature', side: foe, uid: c.uid }));
  }
  return [
    ...state[foe].board.map((c) => ({ type: 'creature', side: foe, uid: c.uid })),
    { type: 'hero', side: foe },
  ];
}

/** Can this creature attack right now? (ready, awake, has attack) */
export function canAttack(creature) {
  return creature.ready && !creature.sick && creature.atk > 0;
}

/**
 * Legal targets for a spell effect, from the caster's point of view.
 * Returns [] for untargeted effects ('none').
 */
export function validSpellTargets(state, side, effect) {
  const foe = otherSide(side);
  const creatures = (s) => state[s].board.map((c) => ({ type: 'creature', side: s, uid: c.uid }));
  switch (effect.target) {
    case 'any':
      return [...creatures(foe), { type: 'hero', side: foe }, ...creatures(side), { type: 'hero', side }];
    case 'enemyCreature':
      return creatures(foe);
    case 'ally':
      return [{ type: 'hero', side }, ...creatures(side)];
    case 'ownCreature':
      return creatures(side);
    default:
      return [];
  }
}

/** Why a hand card cannot be played right now, or '' when it can. */
export function playBlockReason(state, side, handUid) {
  const s = state[side];
  const inst = s.hand.find((h) => h.uid === handUid);
  if (!inst) return 'Card not in hand';
  const card = cardById(inst.cardId);
  if (state.phase !== 'battle') return 'The duel is over';
  if (card.cost > s.energy) return `Needs ${card.cost} ◆`;
  if (card.kind === 'creature' && s.board.length >= BOARD_LIMIT) return 'Board is full';
  if (card.kind === 'spell' && card.effect.target !== 'none'
      && validSpellTargets(state, side, card.effect).length === 0) return 'No legal target';
  return '';
}

/** Resolve a targeted effect (spark / mend / buff) against a target ref. */
function resolveTargeted(state, side, effect, target, events) {
  if (effect.type === 'spark') {
    if (target.type === 'hero') damageHero(state, target.side, effect.amount, events, 'spark');
    else {
      const c = findCreature(state, target.side, target.uid);
      if (c) damageCreature(state, target.side, c, effect.amount, events, 'spark');
    }
  } else if (effect.type === 'mend') {
    if (target.type === 'hero') healHero(state, target.side, effect.amount, events);
    else {
      const c = findCreature(state, target.side, target.uid);
      if (c) healCreature(state, target.side, c, effect.amount, events);
    }
  } else if (effect.type === 'buff') {
    const c = findCreature(state, target.side, target.uid);
    if (c) {
      c.maxHp += effect.amount;
      c.hp += effect.amount;
      if (!hasKeyword(c, 'GUARD')) c.keywords.push('GUARD');
      events.push({ type: 'buff', target, amount: effect.amount });
      pushLog(state, `${cardById(c.cardId).name} gains Stone Skin (+0/+${effect.amount}, GUARD).`);
    }
  }
  sweepDeaths(state, events);
}

/** Resolve an untargeted effect or battlecry for the acting side. */
function resolveUntargeted(state, side, effect, events) {
  if (effect.type === 'draw') {
    drawCards(state, side, effect.amount, events);
    pushLog(state, `${side === 'player' ? 'You draw' : 'The Keeper draws'} ${effect.amount}.`);
  } else if (effect.type === 'rally') {
    for (const c of state[side].board) {
      c.atk += effect.amount;
      c.maxHp += effect.amount;
      c.hp += effect.amount;
    }
    events.push({ type: 'rally', side, amount: effect.amount });
    pushLog(state, `RALLY — ${side === 'player' ? 'your' : "the Keeper's"} board gains +${effect.amount} ⚔/+${effect.amount} ♥.`, side === 'player' ? 'good' : 'bad');
  } else if (effect.type === 'heal') {
    const healed = healHero(state, side, effect.amount, events);
    if (healed) pushLog(state, `${side === 'player' ? 'You mend' : 'The Keeper mends'} ${healed} ♥.`, 'good');
  } else if (effect.type === 'blessing') {
    healHero(state, side, effect.amount, events);
    drawCards(state, side, 2, events);
    pushLog(state, `Dawn Blessing — mend ${effect.amount} ♥ and draw 2.`, 'good');
  }
}

/**
 * Play a card from hand. `target` is required for targeted spells and
 * ignored otherwise. Returns {ok, events, reason}. Energy is spent, the
 * card leaves the hand, creatures enter sick unless SWIFT, battlecries and
 * spell effects resolve, and the play is logged.
 */
export function playCard(state, side, handUid, target = null) {
  const events = [];
  const reason = playBlockReason(state, side, handUid);
  if (reason) return { ok: false, events, reason };
  const s = state[side];
  const idx = s.hand.findIndex((h) => h.uid === handUid);
  const [inst] = s.hand.splice(idx, 1);
  const card = cardById(inst.cardId);
  s.energy -= card.cost;
  if (side === 'player') state.stats.cardsPlayed += 1;
  events.push({ type: 'play', side, cardId: card.id, suit: card.suit });

  if (card.kind === 'creature') {
    const creature = {
      uid: state.nextUid++,
      cardId: card.id,
      atk: card.atk,
      hp: card.hp,
      maxHp: card.hp,
      keywords: [...card.keywords],
      sick: !card.keywords.includes('SWIFT'),
      ready: card.keywords.includes('SWIFT'),
    };
    s.board.push(creature);
    if (side === 'player') state.stats.creaturesSummoned += 1;
    pushLog(state, `${side === 'player' ? 'You play' : 'Keeper plays'} ${card.name} (${card.atk} ⚔/${card.hp} ♥).`);
    events.push({ type: 'summon', side, uid: creature.uid, cardId: card.id });
    if (card.battlecry) resolveUntargeted(state, side, card.battlecry, events);
  } else {
    if (side === 'player') state.stats.spellsCast += 1;
    s.discard += 1;
    pushLog(state, `${side === 'player' ? 'You cast' : 'Keeper casts'} ${card.name}.`);
    if (card.effect.target === 'none') resolveUntargeted(state, side, card.effect, events);
    else if (target) resolveTargeted(state, side, card.effect, target, events);
  }
  sweepDeaths(state, events);
  checkEnd(state, events);
  return { ok: true, events, reason: '' };
}

/**
 * Attack with a board creature. Combat is simultaneous: the defender deals
 * its ⚔ back. DRAIN heals the attacker's hero for damage dealt. GUARD is
 * enforced through validAttackTargets. Returns {ok, events, reason}.
 */
export function attack(state, side, attackerUid, target) {
  const events = [];
  const attacker = findCreature(state, side, attackerUid);
  if (!attacker) return { ok: false, events, reason: 'Attacker not found' };
  if (!canAttack(attacker)) return { ok: false, events, reason: 'That creature cannot attack yet' };
  const legal = validAttackTargets(state, side);
  const isLegal = legal.some((t) => t.type === target.type && t.side === target.side
    && (t.type === 'hero' || t.uid === target.uid));
  if (!isLegal) return { ok: false, events, reason: 'A GUARD creature must be attacked first' };

  attacker.ready = false;
  const foe = otherSide(side);
  const atkName = cardById(attacker.cardId).name;
  events.push({ type: 'attack', side, uid: attackerUid, target });

  if (target.type === 'hero') {
    pushLog(state, `${atkName} strikes ${foe === 'enemy' ? 'the Keeper' : 'you'} for ${attacker.atk}.`, side === 'player' ? 'good' : 'bad');
    damageHero(state, foe, attacker.atk, events, 'combat');
    if (hasKeyword(attacker, 'DRAIN')) healHero(state, side, attacker.atk, events);
  } else {
    const defender = findCreature(state, foe, target.uid);
    if (!defender) return { ok: false, events, reason: 'Target vanished' };
    const defName = cardById(defender.cardId).name;
    pushLog(state, `${atkName} (${attacker.atk} ⚔) attacks ${defName} (${defender.atk} ⚔).`);
    damageCreature(state, foe, defender, attacker.atk, events, 'combat');
    damageCreature(state, side, attacker, defender.atk, events, 'combat');
    if (hasKeyword(attacker, 'DRAIN')) healHero(state, side, attacker.atk, events);
    if (hasKeyword(defender, 'DRAIN')) healHero(state, foe, defender.atk, events);
  }
  sweepDeaths(state, events);
  checkEnd(state, events);
  return { ok: true, events, reason: '' };
}

/** Total ⚔ a side could deal to the opposing hero next turn (for intent). */
export function boardThreat(state, side) {
  return state[side].board.reduce((sum, c) => sum + c.atk, 0);
}


