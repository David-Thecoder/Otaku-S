import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { createInitialState, hydrateState } from '../src/features/retention/engine.ts';
import { chooseDeck, duelResult, festivalAt, topicOf, topics } from '../src/features/arcade/decks.ts';

// Exercise the same extensionless TypeScript module graph Metro/esbuild use in the game.
const source = buildSync({
  stdin: {contents: [
    "export * from './src/features/arcade/progress';",
    "export * from './src/features/arcade/library';",
    "export {deckBackend} from './src/features/demo/demoQuizBackend';",
  ].join('\n'),resolveDir:process.cwd()}, bundle:true, write:false,format:'esm',platform:'node'
});
const { recordRun, equipFrame, journalFor, library, dailyDeck, deckBackend } =
  await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'));

const now = new Date(2026,11,30,12);
const initial = () => createInitialState(now,'Kira');
const make = (run,session,hits=5,n=7) => ({
  run,answers:library.slice(0,n).map((c,i)=>({id:c.id,correct:i<hits})),
  result:{score:{quiz_session_id:session,correct_answers:hits,wrong_answers:n-hits,
    total_points:hits*100,accuracy_rate:100*hits/n,best_streak:hits,is_official:true,fair_play_status:'valid'}}
});

test('seven daily runs do not repeat prompts and all devices receive identical decks',()=>{
  const week = Array.from({length:7},(_,i)=>dailyDeck('2026-12-'+(20+i)));
  assert.equal(new Set(week.flat().map(q=>q.question_text)).size,70);
  assert.deepEqual(week[0],dailyDeck('2026-12-20'));
  assert.deepEqual(week[1].map(q=>q.difficulty),['easy','easy',...Array(5).fill('medium'),'hard','hard','hard']);
});

test('party deals match difficulty and universe without sharing answers or mutating the bank',()=>{
  const ids=library.map(q=>q.id);
  for(let n=0;n<100;n++){
    const deck=chooseDeck(library,{kind:'couch',names:['A','B']},{},'round'+n);
    assert.equal(new Set(deck.map(c=>c.id)).size,10);
    for(let i=0;i<5;i++){
      assert.equal(deck[i].difficulty,deck[i+5].difficulty);
      assert.equal(topicOf(deck[i]),topicOf(deck[i+5]));
    }
  }
  assert.deepEqual(library.map(c=>c.id),ids);
  assert.equal(duelResult([100,100],['A','B']),'Égalité !');
  assert.equal(duelResult([100,200],['A','B']),'B gagne !');
  const state=initial();
  assert.equal(recordRun(state,make({kind:'couch'},'c'),now).state,state);
});

test('starter, explicit filters, cold start and practice level respond to real attempts',()=>{
  const starter=chooseDeck(library,{kind:'intro'},{},'first');
  assert.equal(starter.length,3);
  assert.ok(starter.every(c=>c.difficulty==='easy'));
  for(const topic of Object.keys(topics)){
    const deck=chooseDeck(library,{kind:'chill',topic},{},'day');
    assert.equal(deck.length,5);
    if(topic!=='all')assert.ok(deck.every(c=>topicOf(c)===topic));
  }
  const run={kind:'chill',topic:'anime'};
  const easy=library.filter(c=>c.difficulty==='easy'&&topicOf(c)==='anime').slice(0,8);
  const strong=Object.fromEntries(easy.map(c=>[c.id,{last:1,hits:1,missed:false}]));
  assert.ok(chooseDeck(library,run,strong,'x').every(c=>c.difficulty==='hard'));
  assert.ok(chooseDeck(library,run,{},'x').every(c=>c.difficulty==='easy'));
});

test('review queue persists misses, removes mastered cards and caps repeat rewards',()=>{
  const intro=recordRun(initial(),make({kind:'intro'},'1',2,3),now);
  assert.equal(intro.gains.xp,20);
  const state=hydrateState(JSON.parse(JSON.stringify(intro.state)),now);
  const missed=chooseDeck(library,{kind:'review'},journalFor(state).history,'x');
  assert.deepEqual(missed.map(c=>c.id),[library[2].id]);
  const retry=recordRun(state,make({kind:'review'},'2',3,3),now);
  assert.equal(retry.gains.xp,10);
  assert.equal(chooseDeck(library,{kind:'review'},retry.state.journal.history,'x').length,0);
  assert.equal(retry.state.stats.quizzes,0);
  assert.equal(retry.state.streak.current,1);
  assert.equal(recordRun(retry.state,make({kind:'review'},'3',3,3),now).gains.xp,0);
  assert.equal(recordRun(retry.state,make({kind:'review'},'4',3,3),new Date(2026,11,31)).gains.xp,30);
});

test('four weekly festivals rotate across calendar boundaries and pay once at 5/7',()=>{
  const events=Array.from({length:4},(_,i)=>festivalAt(new Date(2026,11,30+i*7)));
  assert.equal(new Set(events.map(e=>e.topic)).size,4);
  assert.deepEqual(events[0],festivalAt(new Date(2027,0,3,23,59)));
  for(const event of events){
    const run={kind:'event',event};
    const deck=chooseDeck(library,run,{},'one');
    assert.equal(deck.length,7);assert.ok(deck.every(c=>topicOf(c)===event.topic));
    assert.deepEqual(deck,chooseDeck(library,run,{},'two'));
  }
  const run={kind:'event',event:events[0]};
  const failed=recordRun(initial(),make(run,'a',4),now);
  assert.equal(failed.gains.gems,0);
  const success=recordRun(failed.state,make(run,'b'),now);
  assert.equal(success.gains.gems,30);
  assert.equal(recordRun(success.state,make(run,'b'),now).state,success.state);
  assert.equal(recordRun(success.state,make(run,'c',7),now).gains.gems,0);
  assert.equal(recordRun(initial(),make(run,'late'),new Date(2027,0,4)).gains.gems,0);
});

test('a replay improves the personal daily best without farming rewards',()=>{
  const first=recordRun(initial(),make({kind:'daily'},'one',6,10),now);
  const better=recordRun(first.state,make({kind:'daily'},'two',9,10),now);
  assert.equal(better.state.journal.daily.best,9);
  assert.equal(better.state.stats.quizzes,1);
  assert.equal(better.gains.xp,0);
  assert.equal(better.gains.gems,0);
  assert.equal(first.state.journal.daily.best,6);
});

test('frames are cosmetic, affordable, permanently owned and never double charged',()=>{
  const state=initial();assert.equal(equipFrame(state,'ice'),state);
  assert.equal(equipFrame(state,'bogus'),state);
  const paid=equipFrame({...state,gems:15},'ice');
  assert.equal(paid.gems,0);
  assert.deepEqual(equipFrame(equipFrame(paid,'sun'),'ice'),paid);
  assert.deepEqual(journalFor(state).frames,['sun']);
});

test('untimed backend survives an hour without a speed bonus or a duplicate answer',async t=>{
  t.mock.timers.enable({apis:['Date'],now:now.getTime()});
  const deck=library.slice(0,1);
  const api=deckBackend(deck,true);
  const {quiz_session_id:id,question_count}=await api.start('easy');
  assert.equal(question_count,1);t.mock.timers.tick(3600000);
  await assert.rejects(()=>api.submitTimeout(id,deck[0].id));
  const submit=()=>api.submitAnswer(id,deck[0].id,deck[0].correct_option,999);
  const answer=await submit();
  assert.equal(answer.is_correct,true);assert.equal(answer.speed_bonus,0);
  await assert.rejects(submit);
  const result=await api.finish(id);assert.equal(result.score.correct_answers,1);
  assert.deepEqual(await api.finish(id),result);
});
