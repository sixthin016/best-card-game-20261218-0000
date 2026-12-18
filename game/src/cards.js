// Tide & Ember — the card pool.
//
// Twenty-four original cards across four suits. Every suit has its own colour,
// glyph and temperament: Ember (▲) is fast and burns, Tide (≋) drains and
// draws, Grove (✿) mends and rallies, Stone (■) stands guard. Creatures fight
// on the board; spells resolve at once. Keywords are printed on the card face
// as pills and explained in the help overlay, so a screenshot alone teaches
// the vocabulary of the game.

/** Suit identity: glyph, display name and the CSS custom property family. */
export const SUITS = {
  ember: { glyph: '▲', name: 'Ember', motto: 'Burn first, ask later' },
  tide: { glyph: '≋', name: 'Tide', motto: 'The deep always collects' },
  grove: { glyph: '✿', name: 'Grove', motto: 'Roots remember every wound' },
  stone: { glyph: '■', name: 'Stone', motto: 'Nothing passes the mountain' },
};

/** One-line rules text for every keyword, shared by cards and help. */
export const KEYWORD_TEXT = {
  GUARD: 'Enemies must attack this first',
  SWIFT: 'Can attack the turn it is played',
  DRAIN: 'Damage dealt heals its hero',
  SPARK: 'Deals direct damage',
  MEND: 'Restores ♥',
  DRAW: 'Draw extra cards',
  RALLY: 'Your board gains +1 ⚔',
};

/**
 * Card definitions. `kind` is 'creature' or 'spell'. Creatures carry atk/hp;
 * spells carry an `effect` ({type, amount, target}) where target is one of
 * 'any' (any creature or hero), 'enemyCreature', 'ally' (own creature or
 * hero), 'ownCreature' or 'none' (resolves immediately, no targeting).
 * A creature may also carry a `battlecry` that fires when it is played.
 */
export const CARD_LIST = [
  // ---- ▲ Ember: cheap, fast, on fire ------------------------------------
  { id: 'cinder-imp', name: 'Cinder Imp', suit: 'ember', kind: 'creature', cost: 1, atk: 2, hp: 1,
    keywords: ['SWIFT'], rarity: 'common', glyph: '♨', text: 'SWIFT. It arrives already swinging.' },
  { id: 'ash-hound', name: 'Ash Hound', suit: 'ember', kind: 'creature', cost: 2, atk: 3, hp: 2,
    keywords: [], rarity: 'common', glyph: '♞', text: 'It fetches sparks and grudges.' },
  { id: 'pyre-knight', name: 'Pyre Knight', suit: 'ember', kind: 'creature', cost: 3, atk: 3, hp: 3,
    keywords: ['SWIFT'], rarity: 'rare', glyph: '♜', text: 'SWIFT. Her oath is written in ash.' },
  { id: 'magma-titan', name: 'Magma Titan', suit: 'ember', kind: 'creature', cost: 6, atk: 7, hp: 6,
    keywords: [], rarity: 'epic', glyph: '♛', text: 'The table shakes when it sits down.' },

  // ---- ≋ Tide: drain, draw, outlast --------------------------------------
  { id: 'pearl-sprite', name: 'Pearl Sprite', suit: 'tide', kind: 'creature', cost: 1, atk: 1, hp: 2,
    keywords: [], rarity: 'common', glyph: '○', text: 'Battlecry: DRAW 1.',
    battlecry: { type: 'draw', amount: 1 } },
  { id: 'reef-stalker', name: 'Reef Stalker', suit: 'tide', kind: 'creature', cost: 2, atk: 2, hp: 3,
    keywords: ['DRAIN'], rarity: 'common', glyph: '♟', text: 'DRAIN. Every bite feeds the deep.' },
  { id: 'drowned-oracle', name: 'Drowned Oracle', suit: 'tide', kind: 'creature', cost: 3, atk: 2, hp: 4,
    keywords: [], rarity: 'rare', glyph: '☾', text: 'Battlecry: DRAW 2. She foresaw this hand.',
    battlecry: { type: 'draw', amount: 2 } },
  { id: 'tide-leviathan', name: 'Tide Leviathan', suit: 'tide', kind: 'creature', cost: 5, atk: 5, hp: 7,
    keywords: ['DRAIN'], rarity: 'epic', glyph: '♚', text: 'DRAIN. The tide comes in through its teeth.' },

  // ---- ✿ Grove: mend, rally, grow ----------------------------------------
  { id: 'thorn-dryad', name: 'Thorn Dryad', suit: 'grove', kind: 'creature', cost: 2, atk: 2, hp: 3,
    keywords: [], rarity: 'common', glyph: '♧', text: 'Beautiful. Do not hug.' },
  { id: 'stag-of-dawn', name: 'Stag of Dawn', suit: 'grove', kind: 'creature', cost: 3, atk: 3, hp: 4,
    keywords: [], rarity: 'rare', glyph: '♝', text: 'Battlecry: RALLY. +1 ⚔ to your board.',
    battlecry: { type: 'rally', amount: 1 } },
  { id: 'grove-elder', name: 'Grove Elder', suit: 'grove', kind: 'creature', cost: 4, atk: 3, hp: 6,
    keywords: [], rarity: 'rare', glyph: '♣', text: 'Battlecry: MEND 3 to your hero.',
    battlecry: { type: 'heal', amount: 3 } },
  { id: 'worldroot-ancient', name: 'Worldroot Ancient', suit: 'grove', kind: 'creature', cost: 7, atk: 6, hp: 9,
    keywords: ['GUARD'], rarity: 'epic', glyph: '♠', text: 'GUARD. Older than the table. Older than the sea.' },

  // ---- ■ Stone: walls that hit back --------------------------------------
  { id: 'pebble-golem', name: 'Pebble Golem', suit: 'stone', kind: 'creature', cost: 1, atk: 0, hp: 3,
    keywords: ['GUARD'], rarity: 'common', glyph: '●', text: 'GUARD. Small stone, big opinion.' },
  { id: 'basalt-warden', name: 'Basalt Warden', suit: 'stone', kind: 'creature', cost: 4, atk: 2, hp: 6,
    keywords: ['GUARD'], rarity: 'rare', glyph: '⬣', text: 'GUARD. The deep door has a keeper too.' },
  { id: 'obsidian-rhino', name: 'Obsidian Rhino', suit: 'stone', kind: 'creature', cost: 5, atk: 4, hp: 6,
    keywords: [], rarity: 'rare', glyph: '◆', text: 'Glass-sharp and mountain-heavy.' },
  { id: 'mountain-heart', name: 'Mountain Heart', suit: 'stone', kind: 'creature', cost: 8, atk: 7, hp: 10,
    keywords: ['GUARD'], rarity: 'epic', glyph: '⬢', text: 'GUARD. It does not move. You move.' },
];

/** Spells: resolve once, then leave for the discard pile. */
const SPELL_LIST = [
  { id: 'ember-spark', name: 'Ember Spark', suit: 'ember', kind: 'spell', cost: 1,
    keywords: ['SPARK'], rarity: 'common', glyph: '✦',
    text: 'SPARK 2. Deal 2 damage to any target.',
    effect: { type: 'spark', amount: 2, target: 'any' } },
  { id: 'pyre-blast', name: 'Pyre Blast', suit: 'ember', kind: 'spell', cost: 3,
    keywords: ['SPARK'], rarity: 'rare', glyph: '✸',
    text: 'SPARK 4. Deal 4 damage to any target.',
    effect: { type: 'spark', amount: 4, target: 'any' } },
  { id: 'undertow', name: 'Undertow', suit: 'tide', kind: 'spell', cost: 2,
    keywords: ['SPARK'], rarity: 'common', glyph: '≋',
    text: 'SPARK 3. Deal 3 damage to an enemy creature.',
    effect: { type: 'spark', amount: 3, target: 'enemyCreature' } },
  { id: 'tidal-surge', name: 'Tidal Surge', suit: 'tide', kind: 'spell', cost: 2,
    keywords: ['DRAW'], rarity: 'common', glyph: '☰',
    text: 'DRAW 2. The sea hands you two more chances.',
    effect: { type: 'draw', amount: 2, target: 'none' } },
  { id: 'grove-mend', name: 'Grove Mend', suit: 'grove', kind: 'spell', cost: 2,
    keywords: ['MEND'], rarity: 'common', glyph: '✿',
    text: 'MEND 5. Restore 5 ♥ to your hero or a creature.',
    effect: { type: 'mend', amount: 5, target: 'ally' } },
  { id: 'rallying-horn', name: 'Rallying Horn', suit: 'grove', kind: 'spell', cost: 2,
    keywords: ['RALLY'], rarity: 'rare', glyph: '♫',
    text: 'RALLY. Your creatures gain +1 ⚔ (and +1 ♥).',
    effect: { type: 'rally', amount: 1, target: 'none' } },
  { id: 'stone-skin', name: 'Stone Skin', suit: 'stone', kind: 'spell', cost: 2,
    keywords: ['GUARD'], rarity: 'common', glyph: '■',
    text: 'A creature gains +0/+4 and GUARD.',
    effect: { type: 'buff', amount: 4, target: 'ownCreature' } },
  { id: 'dawn-blessing', name: 'Dawn Blessing', suit: 'grove', kind: 'spell', cost: 4,
    keywords: ['MEND', 'DRAW'], rarity: 'epic', glyph: '☀',
    text: 'MEND 4 to your hero and DRAW 2.',
    effect: { type: 'blessing', amount: 4, target: 'none' } },
];

CARD_LIST.push(...SPELL_LIST);

/** Lookup by id; throws on a typo so deck bugs fail loudly in testing. */
export const CARDS = Object.fromEntries(CARD_LIST.map((c) => [c.id, c]));
export function cardById(id) {
  const card = CARDS[id];
  if (!card) throw new Error(`unknown card id: ${id}`);
  return card;
}

/**
 * The three duels. Difficulty changes the Keeper's life total, the strength
 * of its deck recipe and how greedily its AI trades (see ai.js). The player's
 * deck is always the balanced four-suit recipe below.
 */
export const DIFFICULTIES = {
  calm: {
    key: 'calm', label: 'Calm Shallows', enemyHp: 24, playerHp: 30,
    blurb: 'Keeper 24 ♥ · gentle deck',
  },
  keeper: {
    key: 'keeper', label: 'The Keeper', enemyHp: 30, playerHp: 30,
    blurb: 'Keeper 30 ♥ · the true duel',
  },
  abyss: {
    key: 'abyss', label: 'Abyssal Court', enemyHp: 36, playerHp: 30,
    blurb: 'Keeper 36 ♥ · ruthless trades',
  },
};

/** Expand a {cardId: copies} recipe into a flat list of ids (30 cards). */
function expandRecipe(recipe) {
  const ids = [];
  for (const [id, copies] of Object.entries(recipe)) {
    cardById(id); // validate every id at load time
    for (let i = 0; i < copies; i++) ids.push(id);
  }
  return ids;
}

/** The player's balanced deck: a little of every suit, curve 1→8. */
const PLAYER_RECIPE = {
  'cinder-imp': 2, 'ash-hound': 2, 'pyre-knight': 1, 'magma-titan': 1,
  'pearl-sprite': 2, 'reef-stalker': 2, 'drowned-oracle': 1, 'tide-leviathan': 1,
  'thorn-dryad': 2, 'stag-of-dawn': 1, 'grove-elder': 1, 'worldroot-ancient': 1,
  'pebble-golem': 2, 'basalt-warden': 1, 'obsidian-rhino': 1, 'mountain-heart': 1,
  'ember-spark': 2, 'pyre-blast': 1, 'undertow': 1, 'tidal-surge': 1,
  'grove-mend': 1, 'rallying-horn': 1, 'stone-skin': 1, 'dawn-blessing': 1,
};

/** Keeper decks per difficulty: calm is top-heavy and slow, abyss is tuned. */
const ENEMY_RECIPES = {
  calm: {
    'pebble-golem': 3, 'pearl-sprite': 2, 'thorn-dryad': 3, 'ash-hound': 2,
    'reef-stalker': 2, 'basalt-warden': 2, 'grove-elder': 2, 'obsidian-rhino': 2,
    'tide-leviathan': 1, 'worldroot-ancient': 1, 'mountain-heart': 1,
    'ember-spark': 2, 'undertow': 2, 'grove-mend': 2, 'tidal-surge': 1,
    'stone-skin': 1, 'dawn-blessing': 1,
  },
  keeper: {
    'cinder-imp': 2, 'ash-hound': 2, 'pyre-knight': 2, 'magma-titan': 1,
    'pearl-sprite': 1, 'reef-stalker': 2, 'drowned-oracle': 1, 'tide-leviathan': 1,
    'thorn-dryad': 2, 'stag-of-dawn': 1, 'grove-elder': 1, 'worldroot-ancient': 1,
    'pebble-golem': 2, 'basalt-warden': 1, 'obsidian-rhino': 1, 'mountain-heart': 1,
    'ember-spark': 2, 'pyre-blast': 1, 'undertow': 1, 'tidal-surge': 1,
    'grove-mend': 1, 'rallying-horn': 1, 'dawn-blessing': 1,
  },
  abyss: {
    'cinder-imp': 2, 'ash-hound': 2, 'pyre-knight': 2, 'magma-titan': 2,
    'reef-stalker': 2, 'drowned-oracle': 1, 'tide-leviathan': 2,
    'thorn-dryad': 1, 'stag-of-dawn': 1, 'grove-elder': 1, 'worldroot-ancient': 1,
    'pebble-golem': 1, 'basalt-warden': 2, 'obsidian-rhino': 1, 'mountain-heart': 1,
    'ember-spark': 2, 'pyre-blast': 2, 'undertow': 1, 'tidal-surge': 1,
    'grove-mend': 1, 'rallying-horn': 1,
  },
};

/** Flat 30-card id list for one side of a duel. */
export function deckListFor(side, difficultyKey) {
  if (side === 'player') return expandRecipe(PLAYER_RECIPE);
  return expandRecipe(ENEMY_RECIPES[difficultyKey] ?? ENEMY_RECIPES.keeper);
}

