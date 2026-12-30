import React,{useEffect,useMemo,useRef} from 'react';
import {useLocale} from '../i18n/Locale';
import type {DemoQuestion} from '../features/demo/questions';
import {deckBackend} from '../features/demo/demoQuizBackend';
import {useQuizFlowController} from '../features/quiz/useQuizFlowController';
import type {AnswerFeedback} from '../features/quiz/types';
import {titles,eventGoal,type Run} from '../features/arcade/decks';
import type {Attempt} from '../features/arcade/progress';
import {feedbackCorrect,feedbackTick,feedbackWrong} from '../lib/feedback';
import {Play} from './Play';

const tips = [
  'Choisis une réponse. Au clavier, utilise les touches 1 à 4 ou A à D.',
  'Après chaque réponse, lis mon explication. Les erreurs reviennent dans « Seconde chance ».',
  'Termine cette manche pour allumer ta flamme du jour. Chaque nouvelle bonne réponse rapporte 10 XP.',
];


export function QuizRound({run,cards,turn,exit,onFinish}:{run:Run;exit:()=>void;again:(run:Run)=>void} & {
  cards:DemoQuestion[]; turn:number; onFinish:(answers:Attempt[],result:import('../features/quiz/types').QuizResult)=>void
}) {
  const {t}=useLocale();

  const untimed = run.kind !== 'daily' && run.kind !== 'solo';
  const backend = useMemo(()=>deckBackend(cards,untimed),[cards,untimed]);
  const quiz = useQuizFlowController(run.kind==='solo'?run.level:'medium',undefined,{backend});
  const attempts = useRef<Attempt[]>([]);
  const finished = useRef(false);
  const { start, phase, secondsLeft, result } = quiz;
  useEffect(()=>{ void start(); },[start]);
  useEffect(()=>{
    if (phase==='question' && secondsLeft>0 && secondsLeft<=3 && !untimed) feedbackTick();
  },[phase,secondsLeft,untimed]);
  useEffect(()=>{
    if (!result || finished.current) return;
    finished.current = true;
    onFinish(attempts.current,result);
  },[result,onFinish]);

  const answered = (order:number,feedback:AnswerFeedback)=>{
    if (attempts.current[order-1]) return;
    attempts.current[order-1] = {id:cards[order-1].id,correct:feedback.is_correct};
    if (feedback.is_correct) feedbackCorrect();
    else feedbackWrong();
  };
  if (phase==='error') return <section className="arc-end"><h2>{t("Manche interrompue")}</h2><p role="alert">{quiz.error}</p>
    <button className="jsq-primary" onClick={exit}>{t("Retour à l’accueil")}</button></section>;
  if (!quiz.question) return <section className="arc-end" role="status">{t("Préparation du quiz…")}</section>;
  const title = run.kind==='couch' ? run.names[turn] : run.kind==='event' ? run.event.title : titles[run.kind];
  return <Play quiz={quiz} daily={run.kind==='daily'} title={t(title)} onExit={exit} onAnswered={answered}
    finalLabel={t(run.kind==='couch' && turn===0 ? 'Passer l’écran' : undefined)}
    guide={t(run.kind==='intro'?tips[quiz.question.question_order-1]:run.kind==='event'?'Objectif du festival · '+eventGoal+' bonnes réponses sur 7.':undefined)}/>;
}
