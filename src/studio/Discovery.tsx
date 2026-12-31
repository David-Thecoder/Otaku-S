import {useLocale} from '../i18n/Locale';
import React, {useState} from 'react';
import {motion} from 'framer-motion';
import {MenuIcon} from './MenuIcon';
import {Glyph,Modal} from './Primitives';
import {HoshiStage} from './HoshiStage';
import {DuelAvatar} from './DuelAvatar';
import {useRetention} from '../features/retention/RetentionProvider';
import {dayKey} from '../features/retention/engine';
import {festivalAt,eventGoal,eventReward,missedCards,topicOf,topics,type Run,type Topic} from '../features/arcade/decks';
import {frames,journalFor} from '../features/arcade/progress';
import {library} from '../features/arcade/library';
import {feedbackTap,playSfx} from '../lib/feedback';
import {difficulties,difficultyIds} from '../features/quiz/difficulty';
import type {Difficulty} from '../features/quiz/types';

type Play = (run:Run)=>void;
type Props = {
  play:Play; gift:()=>void; duel:()=>void; friends:()=>void; party:()=>void;
  official:(level:Difficulty,subject?:Topic)=>void; league:string;
};

const levels = difficultyIds.map(id=>[id,difficulties[id].fr,String(difficulties[id].points),difficulties[id].icon] as const);

function Countdown() {
  const {t}=useLocale();

  const [now,setNow]=useState(()=>new Date());
  React.useEffect(()=>{
    const id=setInterval(()=>setNow(new Date()),1000);
    return ()=>clearInterval(id);
  },[]);
  const midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);
  const n=Math.ceil((midnight.getTime()-now.getTime())/1000);
  return <time title={t("Nouveau défi à minuit")}><Glyph name="time-outline" size={17}/>
    {[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,'0')).join(':')}</time>;
}

function SoloPicker({close,play,official,initialTopic='all'}:{close:()=>void;play:Play;official:Props['official'];initialTopic?:Topic}) {
  const {t}=useLocale();

  const {player,state}=useRetention();
  const [topic,setTopic]=useState<Topic>(initialTopic);
  const [level,setLevel]=useState<Difficulty>('medium');
  const [chill,setChill]=useState(true);
  const missed=missedCards(library,journalFor(state).history);
  return <Modal title={t("Quiz solo")} close={close}>
    <div className="arc-toggle">
      <button aria-pressed={chill} onClick={()=>setChill(true)}><MenuIcon name="heart" size={25}/>{t("Chill")}</button>
      <button aria-pressed={!chill} onClick={()=>setChill(false)}><MenuIcon name="clock" size={25}/>{t("Chrono")}</button>
    </div>
    <div className="arc-topics">{(Object.keys(topics) as Topic[]).map(id=>
        <button key={id} aria-pressed={topic===id} onClick={()=>setTopic(id)}>{t(topics[id])}</button>)}</div>
    {chill ? <>
      <p>{t("5 questions sans chrono. Le niveau s’adapte à tes dernières réponses dans cet univers.")}</p>
    </> : <>
      <p>{Math.min(10,library.filter(c=>c.difficulty===level&&(topic==='all'||topicOf(c)===topic)).length)} {t("questions · 30 s chacune · ")}{t(player.isDemo?'Score local':'Score officiel')}</p>
      {levels.map(([id,label,points,icon])=><button key={id} aria-label={t(label)+' · '+points+' '+t('pts par réponse')} aria-pressed={id===level} className="jsq-option" onClick={()=>setLevel(id)}>
        <Glyph name={icon}/><b>{t(label)}</b><span>{points} {t("pts / réponse")}</span></button>)}
    </>}
    {!chill&&library.filter(c=>c.difficulty===level&&(topic==='all'||topicOf(c)===topic)).length<5&&<p role="status">{t("Ce palier sera disponible quand cet univers aura cinq questions validées.")}</p>}
    <button disabled={!chill&&library.filter(c=>c.difficulty===level&&(topic==='all'||topicOf(c)===topic)).length<5} className="jsq-primary" aria-label={t("Lancer le quiz")} onClick={()=>{
      close();
      if(chill)play({kind:'chill',topic});
      else if(player.isDemo)play({kind:'solo',level,topic});
      else official(level,topic);
    }}><Glyph name="play"/>{t("Lancer le quiz")}</button>
    {!!missed.length&&<button className="arc-link" onClick={()=>play({kind:'review'})}>{t("Revoir mes erreurs (")}{missed.length})</button>}
  </Modal>;
}

export function FrameShop({close}:{close:()=>void}) {
  const {t}=useLocale();

  const {state,selectFrame}=useRetention();
  const book=journalFor(state);
  const [id,setId]=useState(book.frame);
  const frame=frames.find(f=>f.id===id)!;
  const price=book.frames.includes(id)?0:frame.price;
  return <Modal title={t("Cadres d’avatar")} close={close}>
    <div className="frame-sample" style={{borderColor:frame.color,color:frame.color}}><DuelAvatar spec={state.avatar} size={98} decorative/></div>
    <p>{t("Solde · ")}{state.gems} {t("gemmes. Le cadre habille ton avatar dans l’accueil de cet appareil.")}</p>
    {frames.map(f=><button key={f.id} className="jsq-option" aria-pressed={f.id===id} onClick={()=>setId(f.id)}>
      <i style={{background:f.color}}/>{f.name}<span>{t(book.frame===f.id?'Équipé':book.frames.includes(f.id)?'Acquis':f.price+' ◆')}</span></button>)}
    <button className="jsq-primary" disabled={price>state.gems||book.frame===id} onClick={()=>{
      selectFrame(id);playSfx('chest');close();
    }}>{t(price>state.gems?'Il manque '+(price-state.gems)+' ◆':price?'Acheter et équiper · '+price+' ◆':book.frame===id?'Déjà équipé':'Équiper')}</button>
  </Modal>;
}

export function Discovery({play,official,party,friends,duel,gift,league}:Props) {
  const {t,language}=useLocale();

  const {player,reduceMotion,state,dailyReward,streakStatus}=useRetention();
  const [pick,setPick]=useState(false);
  const [subject,setSubject]=useState<Topic>('all');
  const [poke,setPoke]=useState(0);
  const [greeting,setGreeting]=useState(false);
  React.useEffect(()=>{if(!greeting)return;const timer=setTimeout(()=>setGreeting(false),1100);return()=>clearTimeout(timer)},[greeting,poke]);
  const [slide,setSlide]=useState(0);
  const [help,setHelp]=useState(false);
  const book=journalFor(state);
  const missed=missedCards(library,book.history).length;
  const first=!book.rounds&&!state.stats.quizzes;
  const event=festivalAt(new Date());
  const best=book.festival?.id===event.id?book.festival.best:0;
  const today=book.daily?.day===dayKey(new Date())?book.daily.best:undefined;
  const modes=[
    ['Quiz solo','Chill ou chrono','mode0',()=>{setSubject('all');setPick(true)},'Quiz solo'],
    ['Duel',player.isDemo?'3 rivaux simulés':'En ligne','mode3',duel,player.isDemo?'Trouver un duel':'Duel en ligne'],
    ['Salon privé','Un écran ou en réseau','mode2',friends,'Entre amis'],
    ['Guess Up','Fais deviner en équipe','mode1',party,'Guess Up'],
  ] as const;
  const banners=[
    {label:'Défi du jour',title:'Otaku',highlight:'Rush',count:10,pace:'30 s par question',cta:today===undefined?'Jouer le défi':'Rejouer le défi',go:()=>play({kind:'daily'})},
    {label:'Festival',title:event.title.split(' ')[0],highlight:event.title.split(' ')[1],count:7,pace:'Objectif '+eventGoal+' / 7',cta:'Jouer le festival',go:()=>play({kind:'event',event})},
    {label:'Avec Hoshi',title:'Mode',highlight:'Chill',count:5,pace:'Sans chrono',cta:'Jouer tranquille',go:()=>play({kind:'chill',topic:'all'})}
  ];
  const hero=banners[slide];
  const go=(index:number)=>{feedbackTap();setSlide((index+banners.length)%banners.length)};
  const endDate=event.end.toLocaleDateString(language==='fr'?'fr-FR':'en-US',{day:'numeric',month:'short'});
  return <>
    <section className="companion">
      <HoshiStage mood={greeting?'hype':streakStatus.activeToday?'happy':'chill'} size={108} mobileSize={86} reduced={reduceMotion} reactKey={poke}/>
      <div className="companion-copy"><small>{t("Hoshi · ")}{state.profile.name}</small>
        <strong>{t(first?'Ton aventure commence ici.':missed?'Une revanche sur tes erreurs ?':'On joue à quoi aujourd’hui ?')}</strong>
        <p>{t(first?'Un univers, un mode, et c’est parti.':missed?missed+' questions attendent leur seconde chance.':'Un petit quiz tranquille ou un grand duel entre amis ?')}</p></div>
      <button aria-label={t("Saluer Hoshi")} onClick={()=>{setPoke(p=>p+1);setGreeting(true);playSfx('tap')}}><Glyph name="hand-left"/>{t("Salut Hoshi !")}</button>
    </section>
    <section className={'jsq-rush feature-'+slide} aria-label={t("À la une")}>
      <div className="jsq-cover"/>
      <div className="jsq-hero-text" key={slide} aria-live="polite">
        <div className="jsq-kicker"><strong><Glyph name={slide===0?'flash':slide===1?'trophy':'cafe'} size={16}/>{t(hero.label)}</strong>
          {slide===0?<Countdown/>:<time>{t(slide===1?'Jusqu’au '+endDate:'À ton rythme')}</time>}</div>
        <h1>{t(hero.title)} <em>{hero.highlight}</em></h1>
        <div className="jsq-meta"><Glyph name="layers" size={17}/>{hero.count} {t("questions ")}<i/><Glyph name={slide?'star':'timer-outline'} size={18}/>{t(hero.pace)}</div>
        <motion.button whileTap={{scale:.97}} className="jsq-primary" aria-label={t(hero.cta)} onClick={hero.go}>
          <Glyph name="play" size={21}/>{t(hero.cta)}
        </motion.button>
        {slide===0&&today!==undefined&&<small>{t("Record ")}{today}{t("/10 · Rejeu sans gain")}</small>}
      </div>
      <div className="arc-dots">{banners.map((b,i)=><button key={b.label} aria-label={t(b.label)} aria-pressed={slide===i} onClick={()=>go(i)}><i/></button>)}</div>
      <div className="arc-switch"><button aria-label={t("Précédent")} onClick={()=>go(slide-1)}><Glyph name="chevron-back"/></button>
      <button aria-label={t("Suivant")} onClick={()=>go(slide+1)}><Glyph name="chevron-forward"/></button></div>
    </section>
    <section className="subjects" id="universes" aria-label={t("Univers de quiz")}>
      <h2><MenuIcon name="globe" size={32}/>{t("Choisis ton univers ")}<small>{t("Le sujet du quiz")}</small></h2>
      <div className="subject-grid">{(['anime','games','screen','pop'] as const).map((id,i)=>
        <button className={'subject cute subject-'+id} key={id} onClick={()=>{setSubject(id);setPick(true)}}>
          <MenuIcon name={(['ramen','pad','popcorn','television'] as const)[i]} size={42}/><span><b>{t(topics[id])}</b><small>{library.filter(c=>topicOf(c)===id).length} {t("questions")}</small></span><span className="subject-go"><Glyph name="chevron-forward" size={15}/></span>
        </button>)}</div>
    </section>
    <section id="play-modes" className="jsq-modes">
      <div className="jsq-line"><h2><MenuIcon name="pad" size={34}/>{t("Modes de jeu")}</h2>
      <button className="arc-help" onClick={()=>setHelp(true)}><Glyph name="help-circle-outline" size={18}/>{t("Comment jouer ?")}</button></div>
      <div className="jsq-grid">{modes.map(([title,sub,id,action,aria])=>
        <motion.button key={id} className={'jsq-mode '+id} aria-label={t(aria)}
          whileHover={t(reduceMotion?{}:{y:-5})} whileTap={{scale:.97}} onClick={action}>
          <span className="jsq-poster" aria-hidden="true"/>
          <span className="jsq-label"><strong>{t(title)}</strong><span>{t(sub)}</span></span>
          
        </motion.button>)}</div>
    </section>
    <button className="break-invite cute" onClick={()=>play({kind:'break'})}>
      <MenuIcon name="sparkle" size={52}/>
      <span><strong>Star Break</strong><small>{t('Solo ou 2 à 6 · Un écran')}</small></span>
      <b>{t('Tout miser ?')}</b><Glyph name="arrow-forward"/>
    </button>
    <button className="trail-invite" onClick={()=>play({kind:'expedition',topic:'all'})}>
      <span className="trail-invite-badge"><MenuIcon name="potion" size={38}/></span>
      <span><small>{t('Nouveau · aventure solo')}</small><strong>{t('Ascension')}</strong><span>{t('3 étapes · 3 vies · à ton rythme')}</span></span>
      <span className="trail-mini" aria-hidden="true">1 ─ 2 ─ ★</span><Glyph name="arrow-forward"/>
    </button>
    <div className="arc-picks">
      <button className="jsq-welcome" onClick={()=>play(first?{kind:'intro'}:missed?{kind:'review'}:{kind:'chill',topic:'all'})}>
        <HoshiStage mood={streakStatus.activeToday?'happy':'chill'} size={114} mobileSize={88} reduced={reduceMotion} reactKey={String(book.rounds)}/>
        <span><small>{t("Pour toi")}</small><strong>{t(first?'Premiers pas':missed?'Seconde chance':'Session chill')}</strong>
          <span>{t(first?'3 questions guidées':missed?missed+' à revoir · sans chrono':'5 questions à ton niveau')}</span></span><Glyph name="chevron-forward"/>
      </button>
      <button className="arc-event" onClick={()=>play({kind:'event',event})}>
        <span className="arc-burst"><MenuIcon name="trophy" size={46}/></span>
        <span><small>{t("Festival · jusqu’au ")}{endDate}</small><strong>{t(event.title)}</strong>
          <span>{t(best>=eventGoal?'Récompense obtenue':eventGoal+'/7 pour '+eventReward+' ◆')}{t(best?' · Record '+best+'/7':'')}</span></span><Glyph name="chevron-forward"/>
      </button>
      <button className="arc-gift" aria-label={t("Bonus quotidien")} onClick={gift}>
        <span className="arc-burst"><MenuIcon name={dailyReward.canClaim?"vault":"calendar"} size={46}/></span>
        <span><small>{t("Jour ")}{dailyReward.activeIndex+1}</small><strong>{t("Bonus quotidien")}</strong>
          <span>{t(dailyReward.canClaim?'Cadeau disponible':'Reçu · à demain !')}</span></span><Glyph name="chevron-forward"/>
      </button>
    </div>
    {pick&&<SoloPicker initialTopic={subject} close={()=>setPick(false)} play={play} official={official}/>}
    {help&&<Modal title={t("Comment jouer ?")} close={()=>setHelp(false)}>
      <p>{t("Choisis l’une des quatre réponses. Hoshi t’explique la solution après chaque essai.")}</p>
      <p><b>{t("Chill")}</b> {t("· Prends ton temps. Chaque erreur rejoint ta liste de révision.")}</p>
      <p><b>{t("Chrono")}</b> {t("· Gagne un point par seconde restante et un bonus après 3 puis 5 bonnes réponses d’affilée.")}</p>
      <p><b>{t("Duel")}</b> · {t(player.isDemo?'Trois rivaux simulés. Ligue des étoiles · '+league:'Joue en salon privé avec un code.')}</p>
      <button className="jsq-primary" onClick={()=>play({kind:'intro'})}>{t("Essayer 3 questions")}</button>
    </Modal>}
  </>;
}
