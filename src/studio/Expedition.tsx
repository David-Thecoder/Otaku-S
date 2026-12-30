import React,{useState,useEffect,useRef} from 'react';
import {useLocale} from '../i18n/Locale';
import {useRetention} from '../features/retention/RetentionProvider';
import {library} from '../features/arcade/library';
import {chooseDeck,type Topic} from '../features/arcade/decks';
import {journalFor} from '../features/arcade/progress';
import {startTrail,finishStage,beginStage,restTrail} from '../features/arcade/expedition';
import {QuizRound} from './QuizRound';
import {HoshiStage} from './HoshiStage';
import {Glyph} from './Primitives';
import {feedbackReward} from '../lib/feedback';

export function Expedition({topic,exit,replay}:{topic:Topic;exit:()=>void;replay:()=>void}){
 const {t}=useLocale();
 const {state,finishRun,reduceMotion}=useRetention();
 const [deck]=useState(()=>chooseDeck(library,{kind:'expedition',topic},journalFor(state).history,String(Date.now())));
 const [trail,setTrail]=useState(startTrail);
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{if(trail.phase!=='playing')heading.current?.focus()},[trail.phase]);
 if(trail.phase==='playing')return <div className="trail-play">
   <div className="trail-hud"><span>{t('Ascension')} · {trail.stage+1}/3</span>
     <span aria-label={trail.lives+' '+t('vies')}>{'♥'.repeat(trail.lives)}{'♡'.repeat(3-trail.lives)}</span></div>
   <QuizRound key={trail.stage} run={{kind:'expedition',topic}} turn={0} cards={deck.slice(trail.stage*3,trail.stage*3+3)} exit={exit} again={()=>{}}
     onFinish={(answers,result)=>{
       const gains=finishRun({run:{kind:'expedition',topic},answers,result});
       const next=finishStage(trail,result.score.correct_answers,gains.xp);
       if(next.phase==='won'||result.score.correct_answers===3)feedbackReward();
       setTrail(next);
     }}/>
 </div>;
 const end=trail.phase==='won'||trail.phase==='lost'||trail.phase==='rested';
 const names=['Le départ','La traversée','Le sommet'];
 return <section className="arc-end trail-screen" data-trail={trail.phase}>
   <small>{t('Une aventure en trois étapes')}</small>
   <h2 ref={heading} tabIndex={-1}>{t(trail.phase==='won'?'Sommet atteint !':trail.phase==='lost'?'On repart plus fort.':trail.phase==='rested'?'Belle traversée.':'Ascension')}</h2>
   <HoshiStage size={138} mobileSize={112} reduced={reduceMotion} mood={trail.phase==='lost'?'thinking':end?'hype':'happy'} reactKey={trail.stage}/>
   <div className="trail-map" aria-label={t('Progression de l’ascension')}>
    {names.map((name,i)=><div key={name} className={i<trail.stage?'done':i===trail.stage&&!end?'current':''}>
      <b>{i<trail.stage?'✓':i+1}</b><span>{t(name)}</span><small>{t(['Facile','Moyen','Difficile'][i])}</small>
    </div>)}
   </div>
   <div className="trail-hearts" aria-label={trail.lives+' '+t('vies')}>{'♥'.repeat(trail.lives)}{'♡'.repeat(3-trail.lives)}</div>
   {trail.stage===0?<p>{t('Neuf questions, trois étapes, trois vies. Chaque erreur coûte une vie. Prends ton temps et choisis de continuer après chaque étape.')}</p>
     :<p>{trail.correct}/{trail.answered} {t('bonnes réponses')} · +{trail.xp} XP</p>}
   <p className="arc-hint">{t('Les questions corrigées rejoignent ta révision. Tes XP gagnés restent acquis, même si tu fais une pause.')}</p>
   <div className="arc-actions">
    {end?<button className="jsq-primary" onClick={replay}>{t('Une nouvelle ascension')}<Glyph name="refresh"/></button>
      :<button className="jsq-primary" onClick={()=>setTrail(beginStage(trail))}>{t(trail.stage===0?'Commencer l’ascension':'Étape suivante')}<Glyph name="arrow-forward"/></button>}
    {!end&&trail.stage>0&&<button className="jsq-loot" onClick={()=>setTrail(restTrail(trail))}>{t('Terminer ici')}</button>}
    <button className="arc-link" onClick={exit}>{t('Retour à l’accueil')}</button>
   </div>
 </section>;
}
