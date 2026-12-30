import test from 'node:test';
import assert from 'node:assert/strict';
import {createOnlineGateway} from '../scripts/online-gateway.mjs';
import {difficulties} from '../src/features/quiz/difficulty.ts';

test('six-question expert rooms keep the subject, count and scoring consistent on the server',async()=>{
 const gateway=await createOnlineGateway({guestMode:true,quiet:true});
 const post=async(path,body,token)=>{
  const res=await fetch(gateway.url+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  return {status:res.status,data:await res.json()};
 };
 const api=(name,body,token)=>post('/functions/v1/'+name,body,token);
 try{
  const a=(await post('/api/guest',{name:'Aki'})).data;
  const b=(await post('/api/guest',{name:'Mina'})).data;
  for(const level of ['hyper','ultra','chaotic']){
   const made=await api('create-room',{difficulty:level,max_players:8,subject:'anime'},a.token);
   assert.equal(made.status,201);
   const {id,code}=made.data.room;
   await api('join-room',{code},b.token);
   for(const player of [a,b])await api('set-room-ready',{room_id:id,is_ready:true},player.token);
   const started=await api('start-room-quiz',{room_id:id},a.token);
   assert.equal(started.status,200);
   const sessions=gateway.state.quiz_sessions.filter(s=>s.room_id===id);
   assert.equal(sessions.length,2);assert.ok(sessions.every(s=>s.question_count===6));
   for(const session of sessions){
    const player=session.user_id===a.id?a:b;
    const qs=gateway.state.quiz_session_questions.filter(q=>q.quiz_session_id===session.id).sort((x,y)=>x.question_order-y.question_order);
    for(const [i,q]of qs.entries()){
     const current=await api('get-current-question',{quiz_session_id:session.id,question_order:i+1},player.token);
     assert.equal(current.data.question.question_count,6);
     assert.equal(current.data.question.theme,'Anime');
     assert.equal(current.data.question.correct_option,undefined);
     const key=gateway.state.questions.find(card=>card.id===q.question_id);
     const answer=await api('submit-answer',{quiz_session_id:session.id,question_id:q.question_id,selected_option:key.correct_option,client_time_remaining:999999},player.token);
     assert.equal(answer.data.base_points,difficulties[level].points);
     assert.ok(answer.data.speed_bonus<=30);
    }
    const finish=await api('finish-quiz-session',{quiz_session_id:session.id},player.token);
    assert.equal(finish.data.score.correct_answers,6);
    assert.equal(finish.data.score.base_points_total,difficulties[level].points*6);
   }
   const results=await api('get-room-results',{room_id:id},a.token);
   assert.equal(results.data.results.state,'completed');
   assert.equal(results.data.results.standings.length,2);
  }
  const invalid=await api('create-room',{difficulty:'hyper',subject:'madeup',max_players:8},a.token);
  assert.equal(invalid.status,400);
 }finally{await gateway.close()}
});
