import {useLocale} from '../i18n/Locale';
import {LanguagePicker} from '../i18n/Locale';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {MenuIcon} from './MenuIcon';

import {Glyph,Modal} from './Primitives';
import {Discovery,FrameShop} from './Discovery';
import {MusicToggle,Soundtrack} from './Soundtrack';
import {frames,journalFor} from '../features/arcade/progress';
import type {Run} from '../features/arcade/decks';
import {MotionConfig} from 'framer-motion';
import {gsap} from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {useRetention} from '../features/retention/RetentionProvider';
import type {Difficulty} from '../features/quiz/types';
import type {TabId} from '../components/BottomTab';
import {Star} from './Star';
import {DuelAvatar} from './DuelAvatar';
import {AvatarStudio} from './AvatarStudio';
import {avatarSpecFor, rosterForSeed, tierProgress, type DuelLadder} from '../features/duel/engine';
import {loadDuelLadder} from '../features/duel/ladderStore';
import {saveMyAvatar} from '../features/rooms/roomApi';
import './studio.css';
import './duel.css';
import './arcade.css';
import './rounds.css';
import './next.css';
import './language.css';
import './juice.css';
import './trail.css';
import './guessLandscape.css';
import './lobby.css';

type Props = {
  screen: string;
  play: (run:Run)=>void;
  battle: boolean;
  active: TabId;
  select: (tab: TabId) => void;
  openSettings: () => void;
  openRanks: () => void;
  room: () => void;
  quiz: (level: Difficulty, daily?:boolean,subject?:import('../features/quiz/subjects').QuizSubject) => void;
  duel: () => void;
  online: () => void;
  children: React.ReactNode;
  immersive: boolean;
};
export function Studio(props:Props) {
  const {t}=useLocale();

  const {screen,select,openSettings,openRanks,room,quiz,duel,online,children,immersive}=props;
  const {levelInfo,state,reduceMotion,streakStatus,week,quests,claimQuestById,dailyReward,claimDaily,player,rank,updateAvatar,notify}=useRetention();
  const [modal,setModal]=useState<'shop'|'gift'|'week'|'avatar'|null>(null);
  const frame=frames.find(f=>f.id===journalFor(state).frame)!;
  const [scrollGoal,setScrollGoal]=useState('');
  const [ladder,setLadder]=useState<DuelLadder|null>(null);
  const main=useRef<HTMLElement>(null);
  const home=screen==='home';
  const isDuel=screen.startsWith('duel')||screen.startsWith('online');
  const hidden=screen.startsWith('quiz:')||isDuel||immersive;
  const bannerRivals=useMemo(()=>rosterForSeed(4242,3),[]);
  const ladderTier=ladder?tierProgress(ladder.points).tier:null;
  useEffect(()=>{document.title='Jump Star Quiz';document.documentElement.lang=state.settings.language},[state.settings.language]);
  // Refresh the local "Ligue des étoiles" summary whenever we land back on a Studio screen (e.g. after a duel).
  useEffect(()=>{
    let active=true;
    void loadDuelLadder(player.id).then(next=>{if(active)setLadder(next)});
    return ()=>{active=false};
  },[player.id,screen]);
  useEffect(()=>{
    if(!home||!scrollGoal)return;
    document.getElementById(scrollGoal)?.scrollIntoView({behavior:reduceMotion?'instant':'smooth',block:'start'});
    setScrollGoal('');
  },[home,scrollGoal,reduceMotion]);
  useEffect(()=>{
    if(!home||reduceMotion||!main.current)return;
    gsap.registerPlugin(ScrollTrigger);
    const scroller=main.current;
    const ctx=gsap.context(()=>{
      if(scroller.clientWidth>700)gsap.to('.jsq-cover',{yPercent:15,scale:1.07,ease:'none',scrollTrigger:{
        scroller,trigger:'.jsq-rush',start:'top top',end:'bottom top',scrub:.3
      }});
      gsap.utils.toArray<HTMLElement>('.jsq-reveal').forEach(el=>{
        gsap.from(el,{opacity:0,y:22,duration:.42,ease:'power3.out',scrollTrigger:{
          scroller,trigger:el,start:'top 97%',once:true
        }});
      });
    },scroller);
    return ()=>ctx.revert();
  },[home,reduceMotion]);
  const scroll=(id:string)=>{select('home');setScrollGoal(id)};
  const nav = [
    ['Accueil','home',home,()=>scroll('lobby')],
    ['Jouer','pad',false,()=>scroll('play-modes')],
    ['Classement','trophy',screen.startsWith('leaderboard'),openRanks],
    ['Village','chat',screen==='community',()=>select('community')],
    ['Quêtes','quests',false,()=>scroll('quests')]
  ] as const;
  const unlocked=quests.filter(q=>q.progress>=q.target).length;
  const days=streakStatus.expired?0:streakStatus.current;
  const bonus=dailyReward.reward;
  const rewards=[bonus.xp&&bonus.xp+' XP',bonus.gems&&bonus.gems+' gemmes',bonus.freezes&&bonus.freezes+' gel de série'].filter(Boolean).join(' + ');
  return <MotionConfig reducedMotion={t(reduceMotion?'always':'user')}>
  <div className={'jsq '+(reduceMotion?'quiet ':'')+(hidden?'immersive ':'')+(isDuel?'duel ':'')+(home?'':'sub')}>
    <Soundtrack battle={props.battle||isDuel||screen.startsWith('quiz:')}/>
    {!hidden&&<header><div className="jsq-wrap jsq-line">
      <button className="jsq-brand" aria-label={t("Jump Star Quiz, accueil")} onClick={()=>scroll('lobby')}>
        <svg width="52" height="50" viewBox="0 0 60 54" aria-hidden="true">
          <path fill="#ff952c" d="M0 15h23l-7 8H5zm2 12h12l3 5H7zm0 19 19-10 1 6z"/>
          <path fill="#ffdb37" d="m40 1 3 17 16 3-15 11-1 17-13-10-20 10 9-18-11-12 19-2z"/>
          <path fill="#17152b" d="m40 11-15 15 9-1-7 12 15-16-8 1z"/>
        </svg>
        <span>{t("JUMP")}<span> {t("STAR")}</span><small>{t("QUIZ")}</small></span>
      </button>
      <nav aria-label={t("Navigation")}>{nav.map(([label,icon,current,fn])=>
        <button key={label} className="cute" aria-current={t(current?'page':undefined)} aria-label={t(label)} onClick={fn}>
          <MenuIcon name={icon} size={28}/>{t(label)}{label==='Quêtes'&&quests.some(q=>!q.claimed&&q.progress>=q.target)&&<i/>}
        </button>)}</nav>
      <div className="jsq-account">
        <button onClick={()=>setModal('week')} aria-label={'Série de '+days+' jours'}><MenuIcon name="fire" size={26}/>{days}</button>
        <button onClick={()=>setModal('shop')} aria-label={state.gems+' gemmes, cadres d’avatar'}><Glyph name="diamond" color="#59deff"/>{state.gems}</button>
        <LanguagePicker/>
        <MusicToggle/>
        <button className="jsq-avatar" style={{borderColor:frame.color,boxShadow:frame.price?'0 0 14px '+frame.color+'88':undefined}} onClick={()=>setModal('avatar')} aria-label={'Mon avatar, profil de '+state.profile.name}>
          <span className="jsq-avatar-face"><DuelAvatar spec={state.avatar} size={40} decorative/></span>
          <b>{levelInfo.level}</b>
        </button>
        <button className="square" onClick={openSettings} aria-label={t("Réglages")}><MenuIcon name="settings" size={25}/></button>
      </div>
    </div></header>}
    {home?<main ref={main}>
      <div className="jsq-wrap" id="lobby">
        <Discovery play={props.play} official={(level,subject)=>quiz(level,false,subject)} gift={()=>setModal('gift')} friends={room}
          duel={t(player.isDemo?duel:online)} party={()=>select('guessup')} league={ladderTier?.name??'Bronze'}/>
        {!player.isDemo&&<section className="jsq-duelbanner jsq-reveal" aria-label={t("Duel en ligne, salons privés réels")} data-mode="live">
          <div className="jsq-duelbanner-copy">
            <div className="jsq-duelbanner-meta"><span><Glyph name="flash" size={13}/>{t("Salon réel · scores officiels")}</span></div>
            <h2 className="jsq-duelbanner-title">{t("DUEL ")}<em>{t("EN LIGNE")}</em></h2>
            <p>{t("2 à 8 joueurs · Partage un code et retrouve tes amis dans l’arène.")}</p>
            <div className="jsq-duelbanner-actions">
              <button className="jsq-primary jsq-duelbanner-cta" onClick={online} aria-label={t("Duel en ligne, créer ou rejoindre un salon")}><Glyph name="game-controller" size={20}/>{t("Duel en ligne")}<Glyph name="arrow-forward"/></button>
              <button className="jsq-duelbanner-sim" onClick={duel} aria-label={t("Mode Découverte, simulation locale")}><Glyph name="cloud-offline-outline" size={16}/>{t("Mode Découverte · simulation locale")}</button>
            </div>
          </div>
          <div className="jsq-duelbanner-arena" aria-hidden="true">
            <span className="jsq-duelbanner-glow"/>
            <i className="jsq-duelbanner-ray"/>
            <div className="jsq-duelbanner-ava jsq-duelbanner-ava--me"><DuelAvatar spec={state.avatar} size={132} pose="victory" decorative/></div>
            <div className="jsq-duelbanner-vs">{t("VS")}</div>
            <div className="jsq-duelbanner-foes">
              {bannerRivals.map(r=><div key={r.id} className="jsq-duelbanner-ava" style={{borderColor:r.accent}}><DuelAvatar spec={avatarSpecFor(r.avatarSeed)} size={70} pose="idle" decorative/></div>)}
            </div>
          </div>
        </section>}
        <div className="jsq-bottom" id="quests">
          <section className="jsq-card jsq-reveal">
            <div className="jsq-line"><h2><MenuIcon name="quests" size={30}/>{t("Quêtes du jour")}</h2>
              <strong>{unlocked} / {quests.length}</strong></div>
            {quests.map((q,i)=><div key={q.id} className="jsq-task">
              <span><Glyph name={(['flash','sparkles','rocket'] as const)[i%3]} color={['#73cfff','#ff85b5','#bd9bff'][i%3]} size={24}/></span>
              <div><strong>{t(q.title)}</strong><span className="goal-hint">{t(q.hint)}</span><div className="jsq-progress">
                <progress value={q.progress} max={q.target} aria-label={t(q.title)}/>{q.progress}/{q.target}</div></div>
              {q.claimed?<Glyph name="checkmark-circle" color="#61efa9" size={25}/>:q.progress>=q.target?
              <button className="jsq-mini" onClick={()=>claimQuestById(q.id)}>{t("Récupérer")}</button>:
              <small>+{q.reward.xp} {t("XP")}{q.reward.gems>0&&<span> +{q.reward.gems} ◆</span>}</small>}
            </div>)}
          </section>
          <section className="jsq-card jsq-reveal">
            <div className="jsq-line"><h2><MenuIcon name="fire" size={32}/>{t("Ma série")}</h2><strong>{days} {t("jour")}{t(days>1?'s':'')}</strong></div>
            <div className="jsq-week">{week.map(d=><div key={d.key} className={d.today?'today':''}>{t(d.label)}
              <b>{t(d.active?<Glyph name="flame" color="#ff9b28"/>:d.dateNumber)}</b></div>)}</div>
            <p>{t(streakStatus.activeToday?'Série validée pour aujourd’hui !':days?'Termine un quiz pour garder ta série.':'Termine ton premier quiz pour allumer la flamme.')}</p>
            <button className="jsq-loot" aria-label={t(dailyReward.canClaim?'Récupérer mon bonus':'Voir mes récompenses')} onClick={()=>setModal('gift')}><Glyph name="gift" color="#ffda46"/>
              {t(dailyReward.canClaim?'Récupérer mon bonus':'Voir mes récompenses')}<Glyph name="chevron-forward"/></button>
          </section>
        </div>
        <footer className="jsq-reveal"><Star still={reduceMotion}/>
          <div><strong>{state.profile.name} {t("· Niveau ")}{levelInfo.level}</strong>
          <div className="jsq-progress"><progress aria-label={t("Niveau")} value={levelInfo.xpInLevel} max={levelInfo.xpForLevel}/>{levelInfo.xpInLevel} / {levelInfo.xpForLevel} {t("XP")}</div>
          {player.isDemo&&<small>{t("Ligue des étoiles · ")}{ladderTier?.name??'Bronze'} · {ladder?.points??0} {t("pts")}<br/>{t("Village et classement simulés")}</small>}</div>
          <button className="square" aria-label={t("Mon profil")} onClick={()=>select('profile')}><Glyph name="chevron-forward"/></button>
        </footer>
      </div>
    </main>:<div className="jsq-stage" key={screen}><div className="jsq-screen">{children}</div></div>}
    {modal==='shop'?<FrameShop close={()=>setModal(null)}/>:modal&&<Modal wide={modal==='avatar'} title={t(modal==='week'?'Ma série':modal==='avatar'?'Mon avatar':'Bonus quotidien')} close={()=>setModal(null)}>
      {modal==='avatar'?<AvatarStudio initial={state.avatar} name={state.profile.name} rankTitle={t(rank.title)} onClose={()=>setModal(null)}
        onSave={spec=>{
          updateAvatar(spec);setModal(null);
          if(player.isDemo){notify('Avatar enregistré !',{message:'Ton avatar apparaîtra dans le prochain duel.',tone:'success',icon:'color-palette'});return}
          // Live account: share the new look with the server so real opponents see it in the next salon.
          void saveMyAvatar(spec)
            .then(()=>notify('Avatar enregistré et partagé !',{message:'Tes adversaires verront ce look dans le prochain salon.',tone:'success',icon:'color-palette'}))
            .catch(()=>notify('Avatar enregistré sur cet appareil',{message:'Serveur injoignable : tes adversaires verront ton avatar précédent.',tone:'warn',icon:'cloud-offline-outline'}));
        }}/>:modal==='week'?<>
        <p>{days} {t("jour")}{t(days>1?'s':'')} {t("de suite · Record de ")}{streakStatus.best} {t("j")}</p>
        <p>{t(streakStatus.activeToday?'Déjà validée aujourd’hui. Reviens demain pour la prolonger.':'Termine un quiz aujourd’hui pour faire progresser ta série.')}</p>
        <button className="jsq-primary" onClick={()=>{setModal(null);scroll('quests')}}>{t("Voir ma semaine")}</button>
      </>:<>
        <Star still={reduceMotion}/>
        <p>{state.gems} {t("gemmes en réserve")}</p>
        <h3>{t(dailyReward.canClaim?'Jour '+dailyReward.dayNumber+' · '+rewards:'Bonus du jour récupéré')}</h3>
        <button className="jsq-primary" onClick={()=>{setModal(null);if(dailyReward.canClaim)claimDaily()}}>
          {t(dailyReward.canClaim?'Récupérer':'Continuer')}</button>
      </>}
    </Modal>}
  </div>
  </MotionConfig>;
}


