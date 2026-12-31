import React,{useEffect,useState,useReducer} from 'react';
import {useLocale} from '../i18n/Locale';
import {useRetention} from '../features/retention/RetentionProvider';
import {library} from '../features/arcade/library';
import {advanceBreak,breakDeck,newBreak,stakes,track} from '../features/arcade/starBreak';
import {difficulties} from '../features/quiz/difficulty';
import {type Topic} from '../features/arcade/decks';
import {feedbackCorrect,feedbackWrong,feedbackReward} from '../lib/feedback';
import {DuelAvatar} from './DuelAvatar';
import {HoshiStage} from './HoshiStage';
import {MenuIcon} from './MenuIcon';
import {Glyph} from './Primitives';
import {shareText} from '../lib/share';
import './starBreak.css';

type Props={exit:()=>void;replay:()=>void};
type Match={names:string[];hands:ReturnType<typeof breakDeck>};
const answers=['A','B','C','D'];
const choices=['all','anime','pop'] as const;
const delay=15000;

export function StarBreak({exit}:Pick<Props,'exit'>){
  const {language}=useLocale();
  const {state}=useRetention();
  const label=(fr:string,en:string)=>language==='fr'?fr:en;
  const [names,setNames]=useState([state.profile.name,'','','','','']);
  const [count,setCount]=useState(1);
  const [topic,setTopic]=useState<Topic>('all');
  const [match,setMatch]=useState<Match>();
  const [untimed,setUntimed]=useState(false);
  const [error,setError]=useState(false);
  const players=names.slice(0,count).map((name,i)=>name.trim()||label('Joueur ','Player ')+(i+1));
  const duplicate=new Set(players.map(n=>n.toLowerCase())).size!==count;
  if(match)return <BreakMatch {...match} untimed={untimed} exit={exit} replay={()=>setMatch(undefined)}/>;
  return <section className="break-screen">
    <button className="square break-close" aria-label={label('Accueil','Home')} onClick={exit}><Glyph name="close"/></button>
    <MenuIcon name="sparkle" size={68}/>
    <h1>Star Break</h1>
    <p>{label('Garde tes points ou double la mise. Une erreur ou un chrono à zéro et tu perds tout. Un tour chacun, six paliers.','Bank your points or double down. A miss or a timeout wipes out your pot. One turn each, six levels.')}</p>
    <div className="break-ladder">{stakes.map(points=><b key={points}>{points}</b>)}</div>
    <h2>{label('Joueurs sur cet écran','Players on this screen')}</h2>
    <div className="break-choice">{[1,2,3,4,5,6].map(n=><button key={n} onClick={()=>setCount(n)} aria-pressed={count===n}>{n===1?'Solo':n}</button>)}</div>
    <div className="break-names">{players.map((name,i)=><input key={i} aria-label={label('Joueur ','Player ')+(i+1)} placeholder={name} value={names[i]} maxLength={18}
      onChange={e=>setNames(names.map((n,j)=>i===j?e.target.value:n))}/>)}</div>
    <div className="break-choice">{choices.map(id=><button key={id} aria-pressed={topic===id} onClick={()=>setTopic(id)}>{id==='all'?label('Mixte','Mixed'):id==='anime'?'Anime':'Pop'}</button>)}</div>
    <label><input type="checkbox" checked={untimed} onChange={e=>setUntimed(e.target.checked)}/> {label('Sans chrono','Untimed')} · {untimed?'∞':'15 s'}</label>
    {duplicate&&<p role="alert">{label('Choisis des noms différents.','Use distinct names.')}</p>}
    {error&&<p role="alert">{label('Trop peu de questions. Choisis Mixte.','Too few cards. Choose Mixed.')}</p>}
    <button className="jsq-primary" disabled={duplicate} onClick={()=>{
      const hands=breakDeck(library,topic,count);
      if(!hands.length){setError(true);return}
      setMatch({names:players,hands});
    }}>{label('Distribuer','Deal cards')}<Glyph name="play"/></button>
  </section>;
}

function BreakMatch({names,hands,untimed,exit,replay}:Props & Match & {untimed:boolean}){
  const {language,t}=useLocale();
  const {state,reduceMotion,player}=useRetention();
  const label=(fr:string,en:string)=>language==='fr'?fr:en;
  const [game,send]=useReducer(advanceBreak,names,newBreak);
  const [remaining,setRemaining]=useState(delay);
  const [deadline,setDeadline]=useState(0);
  const recordKey='jsq:break:best:v1:'+player.id+(untimed?':open':':15');
  const [previous]=useState(()=>{
    try{
      const value=Number(localStorage.getItem(recordKey));
      return stakes.some(n=>n===value)?value:0;
    }catch{return 0}
  });
  const [shared,setShared]=useState(false);
  const {turn,chain,phase,earned,scores,last}=game;
  const question=hands[turn][last==='hit'||last==='bank'?chain-1:chain];
  const options=[question.option_a,question.option_b,question.option_c,question.option_d];
  const solution=options[answers.indexOf(question.correct_option)];
  const finished=phase==='finished';
  const best=Math.max(...scores);
  useEffect(()=>{
    if(!finished||names.length!==1||best<=previous)return;
    try{
      const stored=Number(localStorage.getItem(recordKey));
      if(!stakes.includes(stored)||stored<best)localStorage.setItem(recordKey,String(best));
    }catch{/* Progress can still be shared in a private window. */}
  },[finished,best,previous,names,recordKey]);
  const winners=names.filter((_,i)=>scores[i]===best);
  const start=(type:'start'|'risk')=>{
    setDeadline(performance.now()+delay);
    setRemaining(delay);
    send({type});
  };
  useEffect(()=>{
    if(phase!=='playing'||untimed)return;
    const interval=setInterval(()=>{
      const left=Math.max(0,deadline-performance.now());
      setRemaining(left);
      if(!left){clearInterval(interval);send({type:'timeout'});}
    },100);
    return ()=>clearInterval(interval);
  },[phase,deadline,untimed]);
  useEffect(()=>{
    if(last==='miss'||last==='timeout')feedbackWrong();
    if(last==='hit')feedbackCorrect();
    if(last==='bank')feedbackReward();
  },[last]);

  return <section className="break-screen" data-break={phase} key={turn+'-'+phase+'-'+chain} tabIndex={-1} ref={node=>{
    if(node&&!node.hasAttribute('data-entered')){
      node.setAttribute('data-entered','true');
      node.focus({preventScroll:true});
    }
  }}>
    <button className="square break-close" aria-label={label('Quitter','Exit')} onClick={exit}><Glyph name="close"/></button>
    <small>STAR BREAK · {turn+1}/{names.length}</small>
    {finished?<div className="break-final">
      {names.length===1?<div className="break-champ">
        <DuelAvatar spec={state.avatar} size={172} pose={best?'victory':'cheer'} decorative/>
        {best>0&&<MenuIcon name="trophy" size={56}/>}
      </div>:<MenuIcon name="trophy" size={94}/>}
      <h1>{best===0?label('Prochaine fois !','Next time!'):winners.length>1?label('Égalité !','Draw!'):winners[0]}</h1>
      {names.length===1&&best>previous&&<small>{label('Nouveau record personnel !','New personal best!')}</small>}
      {scores.map((score,i)=>({score,name:names[i]})).sort((a,b)=>b.score-a.score).map(row=>
        <div key={row.name} data-winner={row.score===best}><b>{row.name}</b><strong>{row.score} pts</strong></div>)}
      <button className="jsq-primary" onClick={replay}>{label('Rejouer','Play again')}</button>
      <button className="arc-link" onClick={async()=>setShared(await shareText(['★ Star Break',...names.map((n,i)=>n+' · '+scores[i]+' pts')].join('\n'))==='copied')}>{shared?label('Copié !','Copied!'):label('Partager','Share')}</button>
      <button className="arc-link" onClick={exit}>{label('Accueil','Home')}</button>
    </div>:<>
      <h2>{names[turn]}</h2>
      {names.length===1&&previous>0&&<small className="break-lead">{label('Record personnel','Personal best')} · {previous} pts</small>}
      {turn>0&&<span className="break-lead">{label('Score à battre','Score to beat')} · {best} pts</span>}
      <div className="break-ladder">{stakes.map((points,index)=><b key={points} data-won={index<chain} aria-current={index===chain?'step':undefined}>{points}</b>)}</div>
      {phase==='ready'&&<>
        <HoshiStage mood="happy" size={154} reduced={reduceMotion}/>
        <h1>{turn?label('À toi !','Your turn!'):label('Prêt ?','Ready?')}</h1>
        <p>{turn?label('Passez le téléphone à ','Pass the phone to ')+names[turn]:label('Atteins 3 200 points ou encaisse à tout moment après une bonne réponse.','Reach 3,200 points or bank after any correct answer.')}</p>
        <button className="jsq-primary" onClick={()=>start('start')}>{label('Je suis prêt','I’m ready')}</button>
      </>}
      {phase==='playing'&&<>
        <div className="break-stakes" data-danger={!untimed&&remaining<=5000}>
          <MenuIcon name={chain>=3?'fire':'sparkle'} size={36}/>
          <strong>{t(difficulties[question.difficulty].fr)} · {stakes[chain]} pts {untimed?'':' · '+Math.ceil(remaining/1000)+' s'}</strong>
        </div>
        {!untimed&&<div className="break-timer" role="progressbar" aria-valuenow={Math.ceil(remaining/1000)} aria-valuemin={0} aria-valuemax={delay/1000} aria-label={label('Temps restant','Time left')}>
          <i style={{transform:'scaleX('+remaining/delay+')',background:remaining<=5000?'#ff5f78':'#71f8d2'}}/>
        </div>}
        <h2>{t(question.question_text)}</h2>
        <div className="break-options">{options.map((option,index)=><button key={index} onClick={()=>{
          if(!untimed&&performance.now()>=deadline)send({type:'timeout'});
          else send({type:'answer',correct:answers[index]===question.correct_option});
        }}><b>{answers[index]}</b>{t(option)}</button>)}</div>
      </>}
      {phase==='decision'&&<>
        <HoshiStage mood="hype" size={136} reduced={reduceMotion} reactKey={chain}/>
        <h1>{earned} pts</h1>
        <p>{t(question.explanation)}</p>
        <button className="jsq-primary" onClick={()=>send({type:'bank'})}>{label('Encaisser','Bank')} · {earned}</button>
        {chain<track.length&&<button className="break-risk" onClick={()=>start('risk')}>{label('Tout risquer pour ','Risk it for ')}{stakes[chain]} · {t(difficulties[track[chain]].fr)}</button>}
      </>}
      {phase==='handoff'&&<>
        <HoshiStage mood={last==='bank'?'hype':'thinking'} size={140} reduced={reduceMotion}/>
        <h1>{last==='bank'?'+'+earned+' pts':last==='timeout'?label('Trop tard !','Time’s up!'):label('Raté !','Miss!')}</h1>
        {last!=='bank'&&<p>{label('Bonne réponse · ','Answer · ')}<b>{t(solution)}</b><br/>{t(question.explanation)}</p>}
        <button className="jsq-primary" onClick={()=>send({type:'next'})}>{turn+1===names.length?label('Résultats','Results'):label('Passer le téléphone','Pass the phone')}</button>
      </>}
    </>}
  </section>;
}
