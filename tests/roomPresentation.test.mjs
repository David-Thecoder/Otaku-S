import test from 'node:test';
import assert from 'node:assert/strict';

const normalizeRoomCode = value => value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

test('room code normalization is bounded and share-safe', () => {
  assert.equal(normalizeRoomCode(' js-q7k2 '), 'JSQ7K2');
  assert.equal(normalizeRoomCode('abcdefgh'), 'ABCDEF');
  assert.equal(normalizeRoomCode('🔥'), '');
});
