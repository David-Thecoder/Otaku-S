import {useLocale} from '../i18n/Locale';
import React,{useEffect,useRef,useState} from 'react';
import {motion} from 'framer-motion';
import {Glyph,Modal} from './Primitives';
import {HoshiStage} from './HoshiStage';
import {DuelAvatar} from './DuelAvatar';
import type {MascotMood} from '../components/Mascot';
import {feedbackCorrect,feedbackWrong} from '../lib/feedback';
import {MusicToggle} from './Soundtrack';
import {difficultyLabel} from '../features/quiz/presentation';
import {explanations} from '../features/arcade/library';
import type {useQuizFlowController} from '../features/quiz/useQuizFlowController';
import {useRetention} from '../features/retention/RetentionProvider';
import type {AnswerFeedback,Option} from '../features/quiz/types';
import type {DuelHudRow} from '../features/duel/engine';

type Flow=ReturnType<typeof useQuizFlowController>;
const letters:Option[]=['A','B','C','D'];

export interface PlayDuelHud {
  rows: DuelHudRow[];
  /** Number of questions already answered by everyone (drives the revealed scores). */
  throughOrder: number;
  questionCount: number;
  difficultyLabel: string;
  /**
   * 'demo' (default): simulated rivals with a live scoreboard, labelled "Simulation".
   * 'online': real room — opponents play in parallel on their own devices, so no rival score is invented;
   * only the player's own score and the room badge are shown until the server publishes the official standings.
   */
  mode?: 'demo' | 'online';
  /** Room badge shown in online mode (e.g. "Salon K7M2QX"). */
  badge?: string;
}

export function Play({quiz,onExit,daily,duel,onAnswered,title,guide,finalLabel}:{
  quiz:Flow;
  onExit:()=>void;
  daily:boolean;
  title?:string;
  guide?:string;
  finalLabel?:string;
  /** When present, Play renders the live 4-player duel scoreboard and duel-specific copy. */
  duel?:PlayDuelHud;
  /** Called exactly once per answered/timed-out question, right when feedback appears. */
  onAnswered?:(order:number,feedback:AnswerFeedback)=>void;
}){
  const {t}=useLocale();

  const {phase,question:q,secondsLeft,feedback,selectedOption,score,questionCount}=quiz;
  const {reduceMotion}=useRetention();
  const [leaving,setLeaving]=useState(false);
  const [combo,setCombo]=useState(0);
  const main=useRef<HTMLDivElement>(null);
  const next=useRef<HTMLButtonElement>(null);
  const answeredRef=useRef(onAnswered);
  answeredRef.current=onAnswered;
  const done=!!feedback&&(phase==='feedback'||phase==='timeout');
  const order=q?.question_order;
  useEffect(()=>{
    if(!done)return;
    if(duel) feedback?.is_correct?feedbackCorrect():feedbackWrong();
    setCombo(c=>feedback?.is_correct?c+1:0);
    if(feedback&&order)answeredRef.current?.(order,feedback);
    const id=requestAnimationFrame(()=>{
      next.current?.focus({preventScroll:true});
      next.current?.scrollIntoView({block:'nearest',behavior:reduceMotion?'instant':'smooth'});
    });
    return ()=>cancelAnimationFrame(id);
  },[done]);
  useEffect(()=>{main.current?.scrollTo(0,0)},[order]);
  useEffect(()=>{
    if(leaving||phase!=='question')return;
    const handle=(ev:KeyboardEvent)=>{
      if(ev.repeat||ev.ctrlKey||ev.altKey||ev.metaKey)return;
      const key=ev.key.toUpperCase();
      const option=letters[Number(key)-1]||letters.find(x=>x===key);
      if(option)void quiz.choose(option);
      if(key==='ESCAPE')setLeaving(true);
    };
    window.addEventListener('keydown',handle);
    return ()=>window.removeEventListener('keydown',handle);
  },[quiz,leaving,phase]);
  if(!q)return null;
  const answers=[q.option_a,q.option_b,q.option_c,q.option_d];
  const explanation=explanations.get(q.question_id) ?? feedback?.message;
  // Hoshi stays beside the question and reacts to the answer: hype on a correct pick, sad on a miss/timeout.
  const result=done?feedback:null;
  const coachMood:MascotMood=result?(result.is_correct?'hype':'sad'):'thinking';
  const coachState=result?(result.is_correct?'win':'miss'):'waiting';
  const coachTitle=result?(result.is_correct?'Bien joué !  +'+result.total_points+' pts'+(combo>1?' · Combo ×'+combo:''):
      (phase==='timeout'?'Temps écoulé':'Bonne réponse')+' · '+answers[letters.indexOf(result.correct_option)])
    :phase==='submitting'?'Je vérifie ta réponse…':phase==='timeout'?'Temps écoulé…':'À toi de jouer !';
  const coachText=result?explanation:phase==='submitting'?'Validation serveur en cours…':phase==='timeout'?'Vérification du chrono serveur…':(guide ?? (quiz.untimed?'Prends ton temps. Tu peux essayer sans chrono.':'Choisis la bonne réponse avant la fin du chrono.'));
  const onlineHud=duel?.mode==='online';
  const lastLabel=finalLabel ?? (duel?(onlineHud?'Voir le classement du salon':'Voir le résultat du duel'):'Voir mon résultat');
  const nextLabel=order===questionCount?lastLabel:'Question suivante';
  const meRow=duel?.rows.find(row=>row.isMe);
  const duelAnnounce=onlineHud?`Duel en ligne : ${score} points.`:(meRow?`Duel en direct : tu es ${meRow.rank===1?'1er':meRow.rank+'e'} avec ${meRow.score} points.`:'');
  return <div className="jsq-play" ref={main}>
    <div className="jsq-line">
      <button className="square" aria-label={t("Quitter")} onClick={()=>setLeaving(true)}><Glyph name="close" size={25}/></button>
      <b>{title ?? (daily?'OTAKU RUSH':duel?(onlineHud?'DUEL EN LIGNE':'DUEL'):'QUIZ')} · {order} / {questionCount}</b>
      <div className="play-score"><strong>{score} {t("pts")}</strong><MusicToggle/></div>
    </div>
    <progress value={(order||1)-(done?0:1)} max={questionCount} aria-label={t("Questions terminées")}/>
    {duel&&(onlineHud?<section className="jsq-duelhud jsq-duelhud--online" aria-label={t("Duel en ligne en cours")}>
      <div className="jsq-duelhud-head">
        <span><i aria-hidden="true"/>{t("Duel en ligne")}<em>· {duel.difficultyLabel}</em><b className="jsq-duelhud-demo jsq-duelhud-live">{duel.badge??'Salon'}</b></span>
        <small>{duel.questionCount} {t("questions · 30 s chacune")}</small>
      </div>
      <div className="jsq-duelhud-solo">
        {meRow&&<span className="jsq-duelhud-ava" style={{borderColor:meRow.accent}}><DuelAvatar spec={meRow.avatar} size={30} pose="happy" decorative/></span>}
        <span className="jsq-duelhud-who"><strong>{t("Toi")}</strong><small>{score.toLocaleString('fr-FR')} {t("pts")}</small></span>
        <p><Glyph name="people" size={15}/>{t("Adversaires en course · classement dévoilé à la fin du salon")}</p>
      </div>
      <span className="jsq-sr" role="status" aria-live="polite">{duelAnnounce}</span>
    </section>:<section className="jsq-duelhud" aria-label={t("Classement du duel en direct, rivaux simulés")}>
      <div className="jsq-duelhud-head">
        <span><i aria-hidden="true"/>{t("Duel en direct")}<em>· {duel.difficultyLabel}</em><b className="jsq-duelhud-demo">{t("Simulation")}</b></span>
        <small>{t(duel.throughOrder>0?`Après la question ${Math.min(duel.throughOrder,duel.questionCount)} / ${duel.questionCount}`:`${duel.questionCount} questions · 30 s chacune`)}</small>
      </div>
      <ol>
        {duel.rows.map(row=><li key={row.id} className={(row.isMe?'is-me ':'')+'rank-'+row.rank} aria-current={t(row.isMe?'true':undefined)}>
          <span className="jsq-duelhud-ava" style={{borderColor:row.accent}}>
            <DuelAvatar spec={row.avatar} size={30} pose={row.isMe?'happy':'idle'} decorative/>
            <b>{row.rank}</b>
          </span>
          <span className="jsq-duelhud-who">
            <strong>{t(row.isMe?'Toi':row.name)}</strong>
            <small>{row.score.toLocaleString('fr-FR')} {t("pts")}</small>
          </span>
        </li>)}
      </ol>
      <span className="jsq-sr" role="status" aria-live="polite">{duelAnnounce}</span>
    </section>)}
    <div className="jsq-question">
      <div className="jsq-line">
        <span>{t(q.theme)} · {t(difficultyLabel(q.difficulty))}</span>
        {quiz.untimed?<strong><Glyph name="infinite"/>{t("Sans chrono")}</strong>:<strong className={secondsLeft<=5&&!done?'danger':''}><Glyph name="timer-outline"/>{secondsLeft} {t("s")}</strong>}
      </div>
      <h2 key={q.question_id} aria-live="polite">{t(q.question_text)}</h2>
      <div className="jsq-options">
      {letters.map((l,i)=>{
        const correct=done&&feedback?.correct_option===l;
        const selected=selectedOption===l;
        return <motion.button key={l} whileTap={{scale:.97}} disabled={phase!=='question'||secondsLeft===0} aria-label={t(`${l}. ${t(answers[i])}`)}
          className={correct?'win':selected?(done?'miss':'pending'):''} onClick={()=>void quiz.choose(l)}>
          <b>{l}</b>{t(answers[i])}
          {done&&(correct||selected)&&<Glyph name={correct?'checkmark-circle':'close-circle'} size={23}/>}
        </motion.button>;
      })}
      </div>
      <div className={'jsq-note '+coachState} data-reaction={q.question_id+'-'+phase}>
        {result?.is_correct&&!reduceMotion&&<div aria-hidden="true" className="jsq-sparks">{Array.from({length:12},(_,i)=>
          <motion.i key={i} initial={{opacity:1,scale:0}} animate={{opacity:0,scale:1.2,x:Math.cos(i*.52)*86,y:Math.sin(i*.52)*71,rotate:120}} transition={{duration:.62}}>✦</motion.i>)}</div>}
        <div className="jsq-note-head">
          <HoshiStage mood={coachMood} size={116} mobileSize={92} reduced={reduceMotion}
            reactKey={t(`${q.question_id}-${phase}-${result?(result.is_correct?'win':'miss'):'wait'}`)}/>
          <div className="jsq-note-copy">
            <strong>{t(coachTitle)}</strong>
            {coachText&&<p>{t(coachText)}</p>}
          </div>
        </div>
        {result&&<div className="answer-loot" aria-label={t('Détail du score')}>
          <span className={result.is_correct?'loot-base':'loot-miss'}><Glyph name={result.is_correct?'checkmark-circle':'heart-outline'} size={16}/>
            {result.is_correct?'+'+result.base_points+' '+t('BASE'):t('Une erreur, une découverte')}</span>
          {result.speed_bonus>0&&<span className="loot-speed"><Glyph name="timer" size={16}/>+{result.speed_bonus} {t('RAPIDITÉ')}</span>}
          {result.streak_bonus>0&&<span className="loot-combo"><Glyph name="flame" size={16}/>+{result.streak_bonus} {t('SÉRIE')}</span>}
          <strong className="loot-total">+{result.total_points} pts</strong>
        </div>}
        {result?.is_correct&&combo>=3&&<div className="streak-banner" role="status"><Glyph name="flame" size={19}/>{combo>=5?t('INCROYABLE !'):t('BIEN LANCÉ !')} ×{combo}</div>}
        {result&&<button ref={next} className="jsq-primary" aria-label={t(nextLabel)} onClick={()=>void quiz.next()}>
          {t(nextLabel)}<Glyph name="arrow-forward"/></button>}
        <span className="jsq-sr" role="status" aria-live="polite">{t(result?coachTitle+(explanation?'. '+explanation:''):'')}</span>
      </div>
    </div>
    {leaving&&<Modal title={t(onlineHud?'Quitter le duel en ligne ?':duel?'Quitter le duel ?':'Quitter la partie ?')} close={()=>setLeaving(false)}>
      <div className="jsq-modal-mascot"><HoshiStage mood="thinking" size={140} mobileSize={120} reduced={reduceMotion} reactKey="quit"/></div>
      <p>{t(quiz.untimed?'La manche en cours ne sera pas enregistrée.':onlineHud?'Si tu quittes maintenant, tu déclares forfait : ton score ne sera pas compté et le salon continuera sans toi.':duel?'Le chrono continue. Si tu quittes, ce duel ne rapportera ni XP ni points de Ligue des étoiles.':'Le chrono continue. Si tu quittes, cette partie ne rapportera pas d’XP.')}</p>
      <button className="jsq-option" onClick={onExit}>{t(onlineHud?'Déclarer forfait et quitter':'Quitter la partie')}</button>
      <button className="jsq-primary" onClick={()=>setLeaving(false)}>{t("Continuer")}</button>
    </Modal>}
  </div>;
}
