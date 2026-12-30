import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GUESS_CARDS, GUESS_CATEGORIES, GUESS_DURATIONS, countCards, filterDeck, shuffleDeck,
} from '../src/features/guessup/deck.ts';

const DECK_CATEGORIES = ['anime', 'perso', 'zic', 'culture'];

test('Guess Up deck has at least 60 original cards split across four categories', () => {
  assert.ok(GUESS_CARDS.length >= 60, `expected >= 60 cards, got ${GUESS_CARDS.length}`);
  for (const category of DECK_CATEGORIES) {
    assert.ok(countCards(category) >= 12, `category ${category} should have at least 12 cards`);
  }
  assert.equal(countCards('all'), GUESS_CARDS.length);
  assert.equal(DECK_CATEGORIES.reduce((total, category) => total + countCards(category), 0), GUESS_CARDS.length);
});

test('every card has a unique id, a clean answer and exactly three useful forbidden words', () => {
  const ids = new Set();
  const answers = new Set();
  for (const card of GUESS_CARDS) {
    assert.ok(card.id && !ids.has(card.id), `duplicate or empty id: ${card.id}`);
    ids.add(card.id);
    assert.ok(card.answer.trim().length >= 2, `answer too short for ${card.id}`);
    assert.ok(!answers.has(card.answer.toLowerCase()), `duplicate answer: ${card.answer}`);
    answers.add(card.answer.toLowerCase());
    assert.ok(DECK_CATEGORIES.includes(card.category), `unknown category for ${card.id}`);
    assert.ok(Array.isArray(card.forbidden) && card.forbidden.length === 3, `${card.id} needs 3 forbidden words`);
    const normalizedAnswer = card.answer.toLowerCase();
    for (const word of card.forbidden) {
      assert.ok(typeof word === 'string' && word.trim().length >= 2, `forbidden word too short in ${card.id}`);
      assert.notEqual(word.toLowerCase(), normalizedAnswer, `forbidden word equals the answer in ${card.id}`);
      // Keep cards playable: at least one forbidden word must live outside the answer itself,
      // otherwise the only way to give a clue is to say the title.
      assert.ok(
        card.forbidden.some(word => !normalizedAnswer.includes(word.toLowerCase())),
        `every forbidden word of ${card.id} is contained in the answer "${card.answer}"`,
      );
    }
    assert.equal(new Set(card.forbidden.map(word => word.toLowerCase())).size, 3, `duplicate forbidden words in ${card.id}`);
  }
});

test('category options cover every deck category and durations are 45/60/90 seconds', () => {
  assert.deepEqual(GUESS_CATEGORIES.map(option => option.id), ['all', ...DECK_CATEGORIES]);
  for (const option of GUESS_CATEGORIES) {
    assert.ok(option.label && option.shortLabel && option.icon && option.accent, `incomplete category option ${option.id}`);
  }
  assert.deepEqual([...GUESS_DURATIONS], [45, 60, 90]);
});

test('filterDeck returns only the requested category and keeps the shared objects', () => {
  for (const category of DECK_CATEGORIES) {
    const cards = filterDeck(category);
    assert.equal(cards.length, countCards(category));
    assert.ok(cards.length > 0);
    assert.ok(cards.every(card => card.category === category));
    assert.ok(cards.every(card => GUESS_CARDS.includes(card)));
  }
  const all = filterDeck('all');
  assert.equal(all.length, GUESS_CARDS.length);

  // Returned arrays are copies: shuffling them must never reorder the source deck.
  const source = filterDeck('anime');
  const snapshot = source.map(card => card.id);
  shuffleDeck(source, () => 0.42);
  assert.deepEqual(source.map(card => card.id), snapshot);
});

test('shuffleDeck is deterministic with a seeded rng and returns a full permutation', () => {
  const source = filterDeck('all');
  const seeded = (initial = 123456789) => {
    let seed = initial;
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  };
  const first = shuffleDeck(source, seeded());
  const second = shuffleDeck(source, seeded());
  assert.deepEqual(first.map(card => card.id), second.map(card => card.id));
  assert.equal(first.length, source.length);
  assert.deepEqual(new Set(first.map(card => card.id)), new Set(source.map(card => card.id)));
  assert.deepEqual(source.map(card => card.id), GUESS_CARDS.map(card => card.id), 'shuffleDeck must not mutate its input');
  // Different seeds should not yield the identical order for a 60+ card deck.
  const third = shuffleDeck(source, seeded(987654321));
  assert.notDeepEqual(third.map(card => card.id), first.map(card => card.id));
});
