// Tide & Ember — renderer.
//
// Turns engine state into the table you see: hero portraits with animated
// life bars, both boards, the player's fanned hand, the Keeper's intent
// banner, energy gems and the battle log. Rendering is string-built DOM
// with data attributes; main.js owns every click through one delegated
// listener, so this module never attaches handlers and can repaint freely
// after each animated step. Floating damage numbers and spark bursts are
// spawned from engine events into the fx layer.

import { cardById, SUITS, DIFFICULTIES } from './cards.js';
import { canAttack, playBlockReason, validAttackTargets, validSpellTargets } from './engine.js';

const $ = (id) => document.getElementById(id);

/** Small helper: join truthy class names. */
function cls(...names) {
  return names.filter(Boolean).join(' ');
}

/** Life bar colour shifts green → amber → red as a hero weakens. */
function hpClass(hp, maxHp) {
  const ratio = hp / maxHp;
  if (ratio <= 0.25) return 'hp-critical';
  if (ratio <= 0.5) return 'hp-hurt';
  return 'hp-healthy';
}

/** Energy gems: filled ◆ for available, hollow ◇ for spent capacity. */
export function energyGems(energy, maxEnergy) {
  let out = '';
  for (let i = 0; i < maxEnergy; i++) {
    out += `<span class="gem ${i < energy ? 'gem-full' : 'gem-empty'}">◆</span>`;
  }
  return out || '<span class="gem gem-empty">◇</span>';
}

/** Is this target ref in the current legal-target list? */
function isTargetable(targets, ref) {
  return targets.some((t) => t.type === ref.type && t.side === ref.side
    && (t.type === 'hero' || t.uid === ref.uid));
}

/** Current legal targets given the player's selection (attacker or spell). */
export function currentTargets(state, ui) {
  if (ui.targeting) {
    const card = cardById(ui.targeting.cardId);
    return validSpellTargets(state, 'player', card.effect);
  }
  if (ui.selectedAttacker) return validAttackTargets(state, 'player');
  return [];
}

/** Hero portrait block for one side of the table. */
function heroHtml(state, side, targets) {
  const s = state[side];
  const isEnemy = side === 'enemy';
  const targetable = isTargetable(targets, { type: 'hero', side });
  const pct = Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100));
  return `
  <div class="${cls('hero', isEnemy ? 'hero-enemy' : 'hero-player', targetable && 'targetable')}"
       data-action="hero" data-side="${side}" role="button"
       aria-label="${isEnemy ? 'Keeper' : 'You'}, ${s.hp} of ${s.maxHp} life">
    <div class="hero-avatar">${isEnemy ? '≋' : '▲'}</div>
    <div class="hero-info">
      <div class="hero-name">${isEnemy ? 'Keeper of the Deep Table' : 'You — Challenger of Four Suits'}</div>
      <div class="hp-bar"><div class="hp-fill ${hpClass(s.hp, s.maxHp)}" style="width:${pct}%"></div>
        <span class="hp-text">♥ ${s.hp} / ${s.maxHp}</span></div>
      <div class="hero-meta">
        <span title="Energy">◆ ${s.energy}/${s.maxEnergy}</span>
        <span title="Cards in hand">✋ ${s.hand.length}</span>
        <span title="Cards left in deck">🂠 ${s.deck.length}</span>
        ${s.fatigue ? `<span class="fatigue" title="Fatigue">☠ ${s.fatigue}</span>` : ''}
      </div>
    </div>
    ${targetable ? '<div class="target-ring">◎</div>' : ''}
  </div>`;
}

/** Keyword pills printed on a card face. */
function keywordPills(keywords) {
  if (!keywords.length) return '';
  return `<div class="kw-row">${keywords.map((k) =>
    `<span class="kw kw-${k.toLowerCase()}">${k}</span>`).join('')}</div>`;
}

/** A creature standing on a board. */
function boardCreatureHtml(state, side, creature, ui, targets) {
  const card = cardById(creature.cardId);
  const suit = SUITS[card.suit];
  const ready = side === 'player' && canAttack(creature) && state.active === 'player'
    && state.phase === 'battle' && !ui.busy;
  const targetable = isTargetable(targets, { type: 'creature', side, uid: creature.uid });
  const selected = ui.selectedAttacker === creature.uid;
  const hurt = creature.hp < creature.maxHp;
  return `
  <div class="${cls('board-card', `suit-${card.suit}`, `rarity-${card.rarity}`,
      ready && 'ready', creature.sick && 'sick', targetable && 'targetable', selected && 'selected')}"
       data-action="creature" data-side="${side}" data-uid="${creature.uid}"
       title="${card.name} — ${card.text}">
    <div class="board-art"><span class="board-glyph">${card.glyph}</span>
      <span class="board-suit">${suit.glyph}</span>
      ${creature.sick ? '<span class="sick-badge" title="Summoning sickness">💤</span>' : ''}
      ${targetable ? '<span class="target-ring">◎</span>' : ''}
    </div>
    <div class="board-name">${card.name}</div>
    ${keywordPills(creature.keywords)}
    <div class="board-stats">
      <span class="stat atk" title="Attack">⚔ ${creature.atk}</span>
      <span class="stat hp ${hurt ? 'hurt' : ''}" title="Health">♥ ${creature.hp}</span>
    </div>
  </div>`;
}

/** Empty board slots keep the table geometry stable and readable. */
function boardHtml(state, side, ui, targets) {
  const board = state[side].board;
  let html = board.map((c) => boardCreatureHtml(state, side, c, ui, targets)).join('');
  for (let i = board.length; i < 5; i++) {
    html += `<div class="board-slot" aria-hidden="true">${side === 'enemy' ? '≋' : '▲'}</div>`;
  }
  return html;
}

/** A full card in the player's hand, with cost, text and key hint. */
function handCardHtml(state, inst, index, ui) {
  const card = cardById(inst.cardId);
  const suit = SUITS[card.suit];
  const reason = playBlockReason(state, 'player', inst.uid);
  const playable = !reason && state.active === 'player' && !ui.busy && state.phase === 'battle';
  const targeting = ui.targeting?.handUid === inst.uid;
  const stats = card.kind === 'creature'
    ? `<span class="stat atk">⚔ ${card.atk}</span><span class="stat hp">♥ ${card.hp}</span>`
    : `<span class="stat spell-kind">✦ SPELL</span>`;
  return `
  <div class="${cls('hand-card', `suit-${card.suit}`, `rarity-${card.rarity}`,
      playable && 'playable', !playable && 'unplayable', targeting && 'targeting')}"
       data-action="hand" data-uid="${inst.uid}" role="button" tabindex="0"
       aria-label="${card.name}, costs ${card.cost} energy. ${card.text}"
       title="${reason || card.text}" style="--fan:${index}">
    <div class="card-top">
      <span class="card-cost" title="Energy cost">◆${card.cost}</span>
      <span class="card-name">${card.name}</span>
      <span class="card-key">${index + 1}</span>
    </div>
    <div class="card-art"><span class="card-glyph">${card.glyph}</span>
      <span class="card-suit">${suit.glyph} ${suit.name}</span></div>
    ${keywordPills(card.keywords)}
    <div class="card-text">${card.text}</div>
    <div class="card-stats">${stats}</div>
  </div>`;
}

/** The Keeper's hand is shown as face-down backs with a count. */
function enemyHandHtml(state) {
  const backs = state.enemy.hand.map((_, i) =>
    `<span class="card-back" style="--fan:${i}">≋</span>`).join('');
  return `<div class="enemy-hand" title="Keeper's hand">${backs}</div>`;
}

/** Side-panel energy box: big gems plus the growth reminder. */
function energyBoxHtml(state) {
  const p = state.player;
  return `<div class="energy-label">Your energy ◆ ${p.energy}/${p.maxEnergy}</div>
    <div class="energy-gems">${energyGems(p.energy, p.maxEnergy)}</div>
    <div class="energy-note">Grows +1 ◆ each turn (max 10)</div>`;
}

/** Battle log tail, newest at the bottom. */
function logHtml(state) {
  return state.log.slice(-9).map((line) =>
    `<li class="log-${line.cls || 'plain'}">${line.text}</li>`).join('');
}

/**
 * Repaint the whole battle screen from state + UI selection. Cheap enough
 * to run after every step; CSS transitions animate bars and hovers.
 */
export function renderBattle(state, ui) {
  const targets = currentTargets(state, ui);
  $('enemy-zone').innerHTML = heroHtml(state, 'enemy', targets) + enemyHandHtml(state);
  $('player-zone').innerHTML = heroHtml(state, 'player', targets);
  $('enemy-board').innerHTML = boardHtml(state, 'enemy', ui, targets);
  $('player-board').innerHTML = boardHtml(state, 'player', ui, targets);
  $('hand').innerHTML = state.player.hand
    .map((inst, i) => handCardHtml(state, inst, i, ui)).join('')
    || '<div class="hand-empty">Your hand is empty — end the turn to draw.</div>';
  $('intent-banner').textContent = state.intent || 'Keeper intent — ☽ gathering the deep…';
  $('turn-badge').textContent = `Turn ${state.turn}`;
  $('phase-badge').textContent = state.phase !== 'battle'
    ? (state.phase === 'victory' ? 'Victory!' : 'Defeat')
    : ui.busy ? "Keeper's move…" : ui.targeting ? 'Choose a target ◎' : 'Your move';
  $('phase-badge').className = ui.busy ? 'enemy-phase' : 'player-phase';
  $('energy-box').innerHTML = energyBoxHtml(state);
  $('battle-log').innerHTML = logHtml(state);
  $('deck-counts').innerHTML =
    `🂠 Your deck <b>${state.player.deck.length}</b> · Keeper deck <b>${state.enemy.deck.length}</b>` +
    `<br>Discard — you ${state.player.discard} · Keeper ${state.enemy.discard}`;
  const diff = DIFFICULTIES[state.difficulty];
  $('panel-diff').textContent = `${diff.label} · Keeper ${diff.enemyHp} ♥`;
  const endBtn = $('end-turn-btn');
  endBtn.disabled = ui.busy || state.phase !== 'battle' || state.active !== 'player';
  $('hint-line').textContent = ui.hint;
}

/** Fill the victory/defeat screen with result and duel statistics. */
export function renderEnd(state) {
  const won = state.phase === 'victory';
  $('end-glyph').textContent = won ? '▲' : '≋';
  $('end-glyph').className = won ? 'end-win' : 'end-lose';
  $('end-title').textContent = won ? 'VICTORY' : 'DEFEAT';
  $('end-title').className = won ? 'end-win' : 'end-lose';
  $('end-text').textContent = won
    ? 'The Keeper of the Deep Table bows and sinks beneath the waves. The four suits are yours.'
    : 'The deep closes over the table. Shuffle up — the Keeper remembers every hand.';
  const s = state.stats;
  const rows = [
    ['Turns', state.turn],
    ['Cards played', s.cardsPlayed],
    ['Creatures summoned', s.creaturesSummoned],
    ['Spells cast', s.spellsCast],
    ['Damage dealt', s.damageDealt],
    ['Damage taken', s.damageTaken],
    ['Your life left', Math.max(0, state.player.hp)],
  ];
  $('end-stats').innerHTML = rows.map(([k, v]) =>
    `<div class="end-stat"><span>${k}</span><b>${v}</b></div>`).join('');
}

/** Locate the DOM element for an engine target ref (for fx anchoring). */
function elementForTarget(target) {
  if (target.type === 'hero') {
    return document.querySelector(`.hero[data-side="${target.side}"]`);
  }
  return document.querySelector(
    `.board-card[data-side="${target.side}"][data-uid="${target.uid}"]`);
}

/**
 * Spawn floating numbers and spark bursts for damage/heal/buff events.
 * Positions are read from the freshly rendered table, then the fx layer
 * animates and removes them — pure decoration, never game state.
 */
export function spawnFx(events) {
  const layer = $('fx-layer');
  for (const ev of events) {
    if (!['damage', 'heal', 'buff'].includes(ev.type) || !ev.target) continue;
    const el = elementForTarget(ev.target);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    const floater = document.createElement('div');
    floater.className = `floater floater-${ev.type}`;
    floater.textContent = ev.type === 'damage' ? `−${ev.amount}`
      : ev.type === 'heal' ? `+${ev.amount} ♥` : `+${ev.amount} ♥ GUARD`;
    floater.style.left = `${rect.left + rect.width / 2}px`;
    floater.style.top = `${rect.top + rect.height / 3}px`;
    layer.appendChild(floater);
    setTimeout(() => floater.remove(), 1150);
    for (let i = 0; i < 7; i++) {
      const spark = document.createElement('span');
      spark.className = `spark spark-${ev.type}`;
      spark.style.left = `${rect.left + rect.width / 2}px`;
      spark.style.top = `${rect.top + rect.height / 2}px`;
      spark.style.setProperty('--dx', `${(Math.random() - 0.5) * 130}px`);
      spark.style.setProperty('--dy', `${(Math.random() - 0.7) * 110}px`);
      layer.appendChild(spark);
      setTimeout(() => spark.remove(), 750);
    }
    el.classList.add(ev.type === 'damage' ? 'shake' : 'glow-pulse');
    setTimeout(() => el.classList.remove('shake', 'glow-pulse'), 450);
  }
}

