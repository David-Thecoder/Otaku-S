import {useLocale} from '../i18n/Locale';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRetention } from '../features/retention/RetentionProvider';
import { dayKey } from '../features/retention/engine';
import { library, dailyDeck } from '../features/arcade/library';
import { chooseDeck, duelResult, eventGoal, festivalAt, titles, type Run } from '../features/arcade/decks';
import { journalFor, type Attempt, type Gains } from '../features/arcade/progress';
import { feedbackLevelUp, feedbackReward } from '../lib/feedback';
import { shareText } from '../lib/share';
import {QuizRound} from './QuizRound';
import { HoshiStage } from './HoshiStage';
import { Glyph } from './Primitives';


type Outcome = { hits: number; points: number; combo: number; answers: Attempt[]; gains: Gains; blocked: boolean };
type Props = { run: Run; exit: () => void; again: (run: Run) => void };

export function ArcadeFlow(props: Props) {
  const {t}=useLocale();

  const { run, exit, again } = props;
  const { state, finishRun } = useRetention();
  const [deck] = useState(() => {
    const cards = run.kind === 'daily' ? dailyDeck(dayKey(new Date())) : library;
    return chooseDeck(cards,run,journalFor(state).history,String(Date.now()));
  });
  const [first,setFirst] = useState<Outcome>();
  const [handoff,setHandoff] = useState(run.kind === 'couch');
  const [outcome,setOutcome] = useState<Outcome>();
  const local = run.kind === 'couch';
  const turn = first ? 1 : 0;
  const cards = useMemo(()=>local ? deck.slice(turn*5,turn*5+5) : deck,[local,deck,turn]);
  if (handoff && local) {
    return <section className="arc-end handoff">
      <span className="arc-icon" aria-hidden="true"><Glyph name="swap-horizontal" size={48}/></span>
      <small>{t("Face-à-face · ")}{turn+1} / 2</small>
      <h2>{t("À toi, ")}{run.names[turn]} !</h2>
      <p>{t("Passez l’écran à ")}{run.names[turn]}{t(". Cinq questions sans chrono, avec les mêmes thèmes et difficultés pour chacun. Le meilleur score gagne.")}</p>
      <button className="jsq-primary" onClick={()=>setHandoff(false)}>{t("Je suis prêt ")}<Glyph name="arrow-forward"/></button>
      <button className="arc-link" onClick={exit}>{t("Quitter le duel")}</button>
    </section>;
  }
  if (outcome) return <Recap {...props} first={first} outcome={outcome}/>;
  return <QuizRound key={turn} run={run} cards={cards} turn={turn} exit={exit} again={again} onFinish={(answers,result)=>{
    const {score} = result;
    const gains = finishRun({run,answers,result});
    const end = {hits:score.correct_answers,points:score.total_points,combo:score.best_streak,answers,gains,blocked:score.fair_play_status!=='valid'};
    if (local && turn===0) { setFirst(end); setHandoff(true); return; }
    if (gains.levelUp || gains.trophy) feedbackLevelUp();
    else if (end.hits || local) feedbackReward();
    setOutcome(end);
  }}/>;
}


function Recap({run,exit,again,outcome,first}:Props & {outcome:Outcome;first?:Outcome}) {
  const {t}=useLocale();

  const {reduceMotion,levelInfo,notify} = useRetention();
  const {hits,points,combo,gains,answers,blocked} = outcome;
  const couch = run.kind==='couch' && first;
  const scores:[number,number] = [first?.points ?? 0,points];
  const title = run.kind==='couch' ? duelResult(scores,run.names)
    : blocked ? 'Manche hors classement' : gains.trophy ? 'Festival remporté !'
    : hits===answers.length ? 'Sans faute !' : hits>=answers.length/2 ? 'Bien joué !' : 'On progresse !';
  const label = run.kind==='event'?run.event.title:titles[run.kind];
  const missed = answers.filter(a=>!a.correct);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus()},[]);
  const replay:Run = run.kind==='event' ? {kind:'event',event:festivalAt(new Date())}
    : run.kind==='intro' || (run.kind==='review' && !missed.length) ? {kind:'chill',topic:'all'} : run;
  const share = async () => {
    const message = couch ? title+' · '+scores.join(' – ') : hits+'/'+answers.length+' · '+points+' pts · '+answers.map(a=>a.correct?'🟩':'🟪').join('');
    const status = await shareText('Jump Star Quiz · '+label+'\n'+message);
    if (status==='copied') notify('Résultat copié !');
  };
  return <section className="arc-end" data-result={run.kind}>
    <small>{t(label)} {t("· Résultat local")}</small>
    <h2 tabIndex={-1} ref={heading}>{t(title)}</h2>
    <HoshiStage size={128} mobileSize={94} mood={hits || couch?'hype':'thinking'} reduced={reduceMotion} reactKey="result"/>
    {run.kind==='couch' ? <div className="arc-stats">{run.names.map((n,i)=><div key={i}>{n}<strong>{scores[i]} {t("pts")}</strong></div>)}</div> : <>
      <div className="arc-stats"><div>{t("Réussite")}<strong>{hits} / {answers.length}</strong></div><div>{t("Score")}<strong>{points}</strong></div><div>{t("Combo")}<strong>{t("×")}{combo}</strong></div></div>
      {blocked ? <p>{t("La partie a été interrompue trop souvent pour rapporter de l’XP.")}</p> : <>
        <div className="arc-rewards"><b>{t(gains.levelUp?'Niveau supérieur ! ':'')}{t("Niv. ")}{levelInfo.level}</b><span>+{gains.xp} {t("XP")}</span>
          {gains.gems>0 && <span><Glyph name="diamond" size={16} color="#63e3ff"/> +{gains.gems}</span>}</div>
        <progress max={levelInfo.xpForLevel} value={levelInfo.xpInLevel} aria-label={t("Vers le prochain niveau")}/>
        {gains.badges.length>0 && <p>{t("Badges obtenus · ")}{gains.badges.join(' · ')}</p>}
        {run.kind==='event' && <p>{t(gains.trophy?'Les gemmes du festival sont dans ta réserve.':hits<eventGoal?'Encore '+(eventGoal-hits)+' pour atteindre l’objectif de '+eventGoal+' / 7.':'Objectif atteint ! Une récompense par semaine.')}</p>}
        {run.kind!=='solo' && run.kind!=='daily' && <p className="arc-hint">{t("+10 XP par question réussie pour la première fois aujourd’hui en mode sans chrono.")}</p>}
      </>}
    </>}
    <div className="arc-actions">
      {!couch && missed.length>0 && !blocked && <button className="jsq-primary" onClick={()=>again({kind:'review'})}><Glyph name="refresh"/>{t("Revoir mes erreurs")}</button>}
      <button className={!couch && missed.length>0 && !blocked?'jsq-loot':'jsq-primary'} onClick={()=>again(replay)}>
        {t(couch?'Revanche':run.kind!==replay.kind?'Jouer en mode chill':'Rejouer')}<Glyph name="play"/></button>
      <div className="jsq-line"><button className="arc-link" onClick={exit}><Glyph name="home"/>{t("Accueil")}</button>
        <button className="arc-link" onClick={share}><Glyph name="share-social"/>{t("Partager")}</button></div>
    </div>
    {!couch && <div className="arc-review"><h3>{t("Ta manche")}</h3>{answers.map(a=>{
      const card=library.find(c=>c.id===a.id)!;
      const correct=[card.option_a,card.option_b,card.option_c,card.option_d]['ABCD'.indexOf(card.correct_option)];
      return <details key={a.id}><summary><span className={a.correct?'hit':'missed'}>{t(a.correct?'✓':'×')}</span> {t(card.question_text)}</summary>
        <p><strong>{t(correct)}</strong> · {t(card.explanation)}</p></details>;
    })}</div>}
  </section>;
}
