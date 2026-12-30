import {context,fail,json,publicQuestion} from '../_shared/quiz.ts';
import {validDifficulty,validSubject,subjectThemes,minimumQuestions,randomSample} from '../_shared/catalog.ts';
Deno.serve(async req=>{
 try{
  const {user,admin}=await context(req);
  const body=await req.json();
  const difficulty=String(body.difficulty??'medium');
  const subject=String(body.subject??'all');
  if(!validDifficulty(difficulty)||!validSubject(subject))return fail('Configuration invalide.');
  let query=admin.from('questions').select('*').eq('status','active').eq('difficulty',difficulty);
  if(subject!=='all')query=query.in('theme',subjectThemes[subject]);
  if(body.mode==='universe'&&body.universe_id)query=query.eq('universe_id',body.universe_id);
  const {data:pool,error}=await query.limit(300);
  if(error||!pool||pool.length<minimumQuestions(difficulty))return fail('Pas assez de questions disponibles.',409);
  const selected=randomSample(pool as any[],10);
  const now=new Date().toISOString();
  const {data:session,error:sessionError}=await admin.from('quiz_sessions').insert({
    user_id:user.id,mode:body.mode==='universe'?'universe':'multi_universe',universe_id:body.universe_id??null,
    difficulty,question_count:selected.length,time_per_question:30,status:'active',fair_play_enabled:true,started_at:now
  }).select('id').single();
  if(sessionError)throw sessionError;
  const rows=selected.map((q:any,i:number)=>({quiz_session_id:session.id,question_id:q.id,question_order:i+1,question_started_at:i===0?now:null}));
  const {error:insertError}=await admin.from('quiz_session_questions').insert(rows);
  if(insertError){await admin.from('quiz_sessions').delete().eq('id',session.id).eq('user_id',user.id);throw insertError}
  return json({quiz_session_id:session.id,question_count:selected.length,current_question:publicQuestion(selected[0],1,30)},201);
 }catch(error){return fail(error instanceof Error&&error.message==='UNAUTHORIZED'?'Authentification requise.':'Impossible de démarrer le quiz.',error instanceof Error&&error.message==='UNAUTHORIZED'?401:500)}
});
