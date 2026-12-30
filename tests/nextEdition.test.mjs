import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {startTrail,beginStage,finishStage,restTrail} from '../src/features/arcade/expedition.ts';
import {initialTilt,screenTilt,stepTilt} from '../src/features/guessup/tilt.ts';
import {expertQuestions,expertSources,expertTranslations} from '../src/features/demo/expertQuestions.ts';
import {difficulties} from '../src/features/quiz/difficulty.ts';
import {computeDemoAnswerScore} from '../src/features/demo/demoRules.ts';
import {chooseDeck,topicOf} from '../src/features/arcade/decks.ts';
import {DEMO_QUESTIONS} from '../src/features/demo/questions.ts';

test('the trail offers checkpoints, preserves gains and closes after three stages or lives',()=>{
 let trail=startTrail();
 assert.equal(trail.phase,'checkpoint');
 assert.equal(finishStage(trail,3,30),trail,'a checkpoint cannot submit an answer');
 trail=finishStage(beginStage(trail),2,20);
 assert.equal(trail.lives,2);assert.equal(trail.stage,1);assert.equal(trail.xp,20);
 assert.equal(restTrail(trail).phase,'rested');assert.equal(restTrail(trail).xp,20);
 trail=finishStage(beginStage(trail),3,30);
 trail=finishStage(beginStage(trail),3,30);
 assert.equal(trail.phase,'won');assert.equal(trail.correct,8);assert.equal(trail.xp,80);
 assert.equal(finishStage(trail,3,30),trail);
 assert.equal(finishStage(beginStage(startTrail()),0,0).phase,'lost');
 const deck=chooseDeck(DEMO_QUESTIONS,{kind:'expedition',topic:'anime'},{},'trail');
 assert.equal(deck.length,9);assert.equal(new Set(deck.map(c=>c.id)).size,9);
 assert.deepEqual(deck.map(c=>c.difficulty),['easy','easy','easy','medium','medium','medium','hard','hard','hard']);
});

test('a flip requires stable upright and can fire once until the phone returns',()=>{
 let state=initialTilt(),count=0;
 for(const [time,angle] of [[0,0],[100,0],[300,0],[350,50],[500,60],[900,60],[1000,0],[1300,0],[1400,-50]]){
   const out=stepTilt(state,angle,time);state=out.state;
   if(out.action)count++;
 }
 assert.equal(count,2);
 assert.equal(stepTilt({neutralSince:0,armed:true,lastAction:-Infinity},-60,500).action,'correct');
 assert.equal(stepTilt({neutralSince:0,armed:true,lastAction:-Infinity},60,500).action,'pass');
 assert.equal(stepTilt(initialTilt(),80,5000).action,undefined);
 assert.equal(stepTilt(initialTilt(),NaN,5).action,undefined);
 assert.equal(Math.round(screenTilt(90,0)),0);
 assert.equal(Math.round(screenTilt(0,90)),0);
 assert.equal(Math.round(screenTilt(0,0)),90);
 assert.equal(Math.round(screenTilt(180,0)),-90);
});

test('all expert cards have distinct options, bilingual copy, source attribution and aligned scoring',()=>{
 const bank=[...DEMO_QUESTIONS,...expertQuestions];
 for(const level of ['hyper','ultra','chaotic']){
   const cards=expertQuestions.filter(c=>c.difficulty===level);
   assert.equal(cards.length,12);
   assert.equal(new Set(cards.map(c=>c.question_text)).size,12);
   for(const card of cards){
     assert.ok(expertSources[card.id]);
     const translated=expertTranslations[card.id];
     for(const copy of [card,translated]){
       assert.equal(new Set([copy.option_a,copy.option_b,copy.option_c,copy.option_d]).size,4);
       assert.ok(copy.question_text.length>20);
       assert.ok(copy.explanation.length>30);
     }
     const score=computeDemoAnswerScore({difficulty:level,remainingSeconds:12,correct:true,streakAfter:3});
     assert.equal(score.basePoints,difficulties[level].points);
     assert.equal(score.totalPoints,difficulties[level].points+12+50);
   }
   const deck=chooseDeck(bank,{kind:'solo',level,topic:'anime'},{},'seed');
   assert.equal(deck.length,6);assert.ok(deck.every(c=>topicOf(c)==='anime'));
 }
 const intro=chooseDeck(bank,{kind:'intro'},{},'seed');
 assert.ok(intro.every(c=>c.difficulty==='easy'));
 const chill=chooseDeck(bank,{kind:'chill',topic:'anime'},{},'seed');
 assert.ok(chill.every(c=>['easy','medium','hard'].includes(c.difficulty)));
});

test('every catalog question has an English prompt, options and explanation',async()=>{
 const build=buildSync({stdin:{contents:"export * from './src/i18n/questionEnglish';export * from './src/features/arcade/library';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm'});
 const {questionEnglish,translatedQuestionIds,library}=await import('data:text/javascript;base64,'+Buffer.from(build.outputFiles[0].contents).toString('base64'));
 for(const card of library.filter(c=>!c.id.startsWith('expert'))){
  assert.ok(translatedQuestionIds.has(card.id),card.id);
  for(const field of ['question_text','option_a','option_b','option_c','option_d','explanation'])assert.ok(questionEnglish[card[field]],card.id+' '+field);
  assert.notEqual(questionEnglish[card.question_text],card.question_text);
 }
});

test('language changes alter expert presentation without changing the answer order',async()=>{
 const build=buildSync({stdin:{contents:"export {translate} from './src/i18n/Locale';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
 const {translate}=await import('data:text/javascript;base64,'+Buffer.from(build.outputFiles[0].contents).toString('base64'));
 assert.equal(translate('Question suivante','en'),'Next question');
 assert.equal(translate('Question suivante','fr'),'Question suivante');
 for(const q of expertQuestions){
   const expected=expertTranslations[q.id];
   assert.equal(translate(q.question_text,'en'),expected.question_text);
 }
});
