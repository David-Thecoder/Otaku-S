import test from 'node:test';
import assert from 'node:assert/strict';
import { rushCards, rushForDay } from '../src/features/demo/rush.ts';

test('daily run is stable across clients and independent of earlier draws', () => {
  const day='2026-12-17';
  const first=rushForDay(day);
  assert.equal(new Set(first.map(q=>q.id)).size,10);
  assert.deepEqual(first.map(q=>q.difficulty),['easy','easy',...Array(5).fill('medium'),'hard','hard','hard']);
  assert.notDeepEqual(first,rushForDay('2026-12-18'));
  assert.deepEqual(first,rushForDay(day));
});

test('daily cards have four unique answers and a teaching note',()=>{
  assert.equal(rushCards.length,36);
  for(const q of rushCards){
    assert.equal(new Set([q.option_a,q.option_b,q.option_c,q.option_d]).size,4);
    assert.ok(q['option_'+q.correct_option.toLowerCase()]);
    assert.ok(q.explanation.length>30);
  }
});

test('rush deck covers the Marvel / cinema / gaming additions',()=>{
  const marvel=rushCards.filter(q=>q.theme==='Marvel');
  const text=q=>[q.question_text,q.option_a,q.option_b,q.option_c,q.option_d].join(' ');
  assert.ok(marvel.length>=6,`expected Marvel rush cards, got ${marvel.length}`);
  assert.ok(marvel.some(q=>/Mjolnir/.test(text(q))));
  assert.ok(marvel.some(q=>/Surtur/.test(text(q))));
  assert.ok(rushCards.some(q=>q.theme==='Cinéma'&&/Nolan/.test(text(q))));
  assert.ok(rushCards.some(q=>q.theme==='Jeux vidéo'&&/Elden Ring/.test(text(q))));
});
