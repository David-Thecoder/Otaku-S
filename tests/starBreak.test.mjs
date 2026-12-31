import {test} from 'node:test';
import assert from 'node:assert/strict';

import {buildSync} from 'esbuild';
const built=buildSync({stdin:{contents:"export * from './src/features/arcade/library';export * from './src/features/arcade/starBreak';",resolveDir:process.cwd()},platform:'node',bundle:true,format:'esm',write:false});
const {library,advanceBreak,newBreak,breakDeck,track}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'));

test('each party theme supports six unique hands of increasing difficulty',()=>{
  for(const topic of ['all','anime','pop']){
    const hands=breakDeck(library,topic,6);
    assert.equal(hands.length,6);
    assert.equal(new Set(hands.flat().map(q=>q.id)).size,36);
    for(const cards of hands)assert.deepEqual(cards.map(c=>c.difficulty),track);
  }
  assert.deepEqual(breakDeck(library,'games',2),[]);
});

test('a bank is final, a timeout wipes only the active pot and a tie is possible',()=>{
  let state=newBreak(['A','B','C']);
  const send=type=>{state=advanceBreak(state,type==='hit'?{type:'answer',correct:true}:{type})};
  for(const action of ['start','hit','hit','timeout','bank','bank','next','start','hit','risk','timeout','next','start','hit','bank','next'])send(action);
  assert.deepEqual(state.scores,[100,0,100]);
  assert.equal(state.phase,'finished');
});

test('clearing all six gates closes the double-down option',()=>{
  let turn=advanceBreak(newBreak(['A']),{type:'start'});
  for(let i=0;i<6;i++){
    turn=advanceBreak(turn,{type:'answer',correct:true});
    turn=advanceBreak(turn,{type:'risk'});
  }
  assert.equal(turn.phase,'decision');
  assert.equal(advanceBreak(turn,{type:'bank'}).scores[0],3200);
});
