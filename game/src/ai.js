// Tide & Ember — the Keeper AI.
//
// The Keeper is deliberately readable: before its turn, planIntent() turns
// its actual hand and board into a visible intent line ("⚔ strike for up to
// 7 · ◆ summon a 5◆ creature · ✦ spark held"), so the player duels a plan,
// not a black box. On its turn it plays cards, casts spells and attacks in
// small animated steps through the same engine functions the player uses.
//
// Difficulty changes judgement, not just numbers: Calm Shallows trades
// carelessly and rarely goes for the hero, the Keeper trades evenly, and
// the Abyssal Court hunts lethal, protects its DRAIN creatures and only
// takes trades it wins.

import { cardById } from './cards.js';
import {
  attack, boardThreat, canAttack, findCreature, guardsOf, playBlockReason,
  playCard, pushLog, startTurn, validAttackTargets, validSpellTargets,
} from './engine.js';

/** Judgement knobs per difficulty. */
const BRAIN = {
  calm: { faceBias: 0.25, tradeMargin: -2, sparkFace: false },
  keeper: { faceBias: 0.55, tradeMargin: 0, sparkFace: true },
  abyss: { faceBias: 0.8, tradeMargin: 1, sparkFace: true },
};

function brain(state) {
  return BRAIN[state.difficulty] ?? BRAIN.keeper;
}

/**
 * The visible intent line for the Keeper's next turn, computed from its
 * real hand (at next turn's energy) and current board threat.
 */
export function planIntent(state) {
  if (state.phase !== 'battle') return '';
  const enemy = state.enemy;
  const nextEnergy = Math.min(10, enemy.maxEnergy + 1);
  const parts = [];
  const threat = boardThreat(state, 'enemy');
  if (threat > 0) parts.push(`⚔ strike for up to ${threat}`);
  const affordable = enemy.hand
    .map((h) => cardById(h.cardId))
    .filter((c) => c.cost <= nextEnergy)
    .sort((a, b) => b.cost - a.cost);
  const summon = affordable.find((c) => c.kind === 'creature');
  if (summon && enemy.board.length < 5) {
    parts.push(`◆ summon a ${summon.cost}◆ ${summon.keywords.includes('GUARD') ? 'GUARD ' : ''}creature`);
  }
  if (affordable.some((c) => c.effect?.type === 'spark')) parts.push('✦ spark held');
  if (affordable.some((c) => c.effect?.type === 'rally') && enemy.board.length >= 2) {
    parts.push('♫ rally brewing');
  }
  if (enemy.hp <= 12 && affordable.some((c) => c.effect?.type === 'mend' || c.effect?.type === 'blessing')) {
    parts.push('✿ mend ready');
  }
  if (!parts.length) parts.push('☽ gathering the deep…');
  return `Keeper intent — ${parts.join(' · ')}`;
}

/** Score a creature target for a spark: lethal kills and big threats first. */
function sparkTargetScore(state, card, target) {
  if (target.type === 'hero') {
    if (target.side !== 'player') return -99;
    if (state.player.hp <= card.effect.amount) return 100; // lethal
    return brain(state).sparkFace && state.player.hp <= 10 ? 6 : -5;
  }
  if (target.side !== 'player') return -99;
  const c = findCreature(state, 'player', target.uid);
  if (!c) return -99;
  const kills = c.hp <= card.effect.amount;
  return (kills ? 20 : 0) + c.atk * 2 + (c.keywords.includes('DRAIN') ? 4 : 0)
    + (c.keywords.includes('GUARD') ? 2 : 0) - (kills ? 0 : 8);
}

/** Choose a target for a Keeper spell, or null to hold the spell. */
function chooseSpellTarget(state, card) {
  const targets = validSpellTargets(state, 'enemy', card.effect);
  if (card.effect.type === 'spark') {
    let best = null;
    let bestScore = 4; // hold weak sparks rather than waste them
    for (const t of targets) {
      const score = sparkTargetScore(state, card, t);
      if (score > bestScore) { bestScore = score; best = t; }
    }
    return best;
  }
  if (card.effect.type === 'mend') {
    if (state.enemy.hp <= state.enemy.maxHp - 4) return { type: 'hero', side: 'enemy' };
    const hurt = state.enemy.board
      .filter((c) => c.hp <= c.maxHp - 3)
      .sort((a, b) => b.atk - a.atk)[0];
    return hurt ? { type: 'creature', side: 'enemy', uid: hurt.uid } : null;
  }
  if (card.effect.type === 'buff') {
    const candidate = [...state.enemy.board]
      .filter((c) => !c.keywords.includes('GUARD'))
      .sort((a, b) => b.hp - a.hp)[0];
    return candidate ? { type: 'creature', side: 'enemy', uid: candidate.uid } : null;
  }
  return targets[0] ?? null;
}

/** Should the Keeper cast this untargeted spell right now? */
function wantsUntargeted(state, card) {
  if (card.effect.type === 'rally') return state.enemy.board.length >= 2;
  if (card.effect.type === 'blessing') return state.enemy.hp <= state.enemy.maxHp - 3
    || state.enemy.hand.length <= 3;
  return true; // draw is always good
}

/**
 * Pick the Keeper's next play: the most expensive affordable creature,
 * else a worthwhile spell. Returns {handUid, target} or null when done.
 */
export function choosePlay(state) {
  const enemy = state.enemy;
  const playable = enemy.hand
    .filter((h) => !playBlockReason(state, 'enemy', h.uid))
    .map((h) => ({ handUid: h.uid, card: cardById(h.cardId) }));

  const creatures = playable
    .filter((p) => p.card.kind === 'creature')
    .sort((a, b) => b.card.cost - a.card.cost || b.card.atk - a.card.atk);
  if (creatures.length) return { handUid: creatures[0].handUid, target: null };

  for (const p of playable.filter((x) => x.card.kind === 'spell')
    .sort((a, b) => b.card.cost - a.card.cost)) {
    if (p.card.effect.target === 'none') {
      if (wantsUntargeted(state, p.card)) return { handUid: p.handUid, target: null };
    } else {
      const target = chooseSpellTarget(state, p.card);
      if (target) return { handUid: p.handUid, target };
    }
  }
  return null;
}

/**
 * Pick an attack target for one Keeper creature. Lethal always wins; GUARD
 * walls are traded into when the trade is not losing; otherwise the hero
 * is the default, with difficulty deciding how eagerly.
 */
export function chooseAttack(state, creature) {
  const targets = validAttackTargets(state, 'enemy');
  const heroTarget = targets.find((t) => t.type === 'hero');
  const creatureTargets = targets.filter((t) => t.type === 'creature')
    .map((t) => ({ ref: t, creature: findCreature(state, 'player', t.uid) }))
    .filter((x) => x.creature);

  // Lethal: everything that can reach the hero does.
  const readyThreat = state.enemy.board.filter(canAttack)
    .reduce((sum, c) => sum + c.atk, 0);
  if (heroTarget && readyThreat >= state.player.hp) return heroTarget;

  const guards = guardsOf(state, 'player');
  const pool = guards.length ? creatureTargets : creatureTargets;
  let bestTrade = null;
  let bestScore = -Infinity;
  for (const { ref, creature: defender } of pool) {
    const kills = creature.atk >= defender.hp;
    const survives = defender.atk < creature.hp;
    const value = defender.atk + defender.hp;
    let score = (kills ? value : 0) - (survives ? 0 : creature.atk + creature.hp)
      + (defender.keywords.includes('DRAIN') && kills ? 4 : 0);
    if (!kills && !survives) score -= 6; // dying for nothing
    if (score > bestScore) { bestScore = score; bestTrade = ref; }
  }

  if (guards.length) return bestTrade; // forced through the wall
  const b = brain(state);
  const tradeWorthIt = bestTrade && bestScore >= b.tradeMargin
    && !(creature.keywords.includes('DRAIN') && bestScore < 4);
  if (tradeWorthIt && state.rng() > b.faceBias) return bestTrade;
  if (heroTarget) return heroTarget;
  return bestTrade;
}

/**
 * Run the Keeper's whole turn in animated steps. `hooks.render(events)`
 * repaints after each step and `hooks.wait(ms)` paces it; both are supplied
 * by main.js so this module stays DOM-free. Ends by starting the player's
 * next turn (unless the duel ended) and refreshing the intent line.
 */
export async function takeEnemyTurn(state, hooks) {
  const wait = hooks.wait ?? (async () => {});
  const render = hooks.render ?? (() => {});
  let events = [];
  startTurn(state, 'enemy', events);
  pushLog(state, `— Keeper's turn (${state.enemy.energy} ◆) —`, 'sys');
  render(events);
  await wait(550);

  // Play cards until nothing worthwhile is affordable.
  for (let guard = 0; guard < 10 && state.phase === 'battle'; guard++) {
    const choice = choosePlay(state);
    if (!choice) break;
    const result = playCard(state, 'enemy', choice.handUid, choice.target);
    if (!result.ok) break;
    render(result.events);
    await wait(600);
  }

  // Attack with every ready creature, biggest first.
  const attackers = [...state.enemy.board].filter(canAttack)
    .sort((a, b) => b.atk - a.atk);
  for (const attacker of attackers) {
    if (state.phase !== 'battle') break;
    const live = findCreature(state, 'enemy', attacker.uid);
    if (!live || !canAttack(live)) continue;
    const target = chooseAttack(state, live);
    if (!target) continue;
    const result = attack(state, 'enemy', live.uid, target);
    if (result.ok) {
      render(result.events);
      await wait(650);
    }
  }

  if (state.phase === 'battle') {
    events = [];
    state.turn += 1;
    startTurn(state, 'player', events);
    pushLog(state, `— Your turn ${state.turn} (${state.player.energy} ◆) —`, 'sys');
    state.intent = planIntent(state);
    render(events);
  }
}

