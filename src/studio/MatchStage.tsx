import React,{useEffect,useState,type CSSProperties} from 'react';
import {useLocale} from '../i18n/Locale';
import type {DuelStanding} from '../features/duel/engine';
import {DuelAvatar} from './DuelAvatar';
import {Glyph} from './Primitives';
import {MenuIcon} from './MenuIcon';
import './matchStage.css';

export function ChampionStage({standings,me,still,children}:{
  standings:DuelStanding[];me:DuelStanding;still:boolean;children:React.ReactNode
}){
  const {language}=useLocale();
  const leaders=standings.filter(p=>p.rank===1&&p.isOfficial!==false);
  const champion=leaders[0];
  const rival=me.rank===1?standings.find(p=>!p.isMe&&p.isOfficial!==false):champion;
  return <div className="champion-world" data-place={me.rank}>
    <div className="champion-floor" aria-hidden="true">
      <div className="champion-turntable">
        {Array.from({length:16},(_,i)=><i key={i} style={{transform:'rotateY('+i*22.5+'deg) translateZ(4.9em)'}}/>)}
        <span/>
      </div>
    </div>
    {rival&&<div className="champion-guest" style={{'--rival':rival.accent} as CSSProperties}>
      <DuelAvatar spec={rival.avatar} size={95} pose={rival.rank===1?'victory':'cheer'} decorative/>
      <b>#{rival.rank} · {rival.name}</b>
    </div>}
    <div className="champion-entry">
      {champion&&me.rank===1&&<span className="champion-gold" aria-label={language==='fr'?'Champion du salon':'Room champion'}><MenuIcon name="trophy" size={70}/></span>}
      {children}
    </div>
    {!still&&champion&&<div className="champion-shower" aria-hidden="true">{Array.from({length:32},(_,i)=>
      <i key={i} style={{'--angle':(i*137.5)+'deg','--reach':(90+i%7*19)+'px','--lag':(.38+i%9*.04)+'s'} as CSSProperties}/>)}</div>}
  </div>;
}

export function MatchReplay({standings,still}:{standings:DuelStanding[];still:boolean}){
  const {language}=useLocale();
  const fr=language==='fr';
  const count=Math.max(0,...standings.map(p=>p.rounds.length));
  const [round,setRound]=useState(count);
  const [playing,setPlaying]=useState(false);
  useEffect(()=>{
    if(!playing)return;
    if(round>=count){setPlaying(false);return}
    const timeout=setTimeout(()=>setRound(n=>n+1),1000);
    return ()=>clearTimeout(timeout);
  },[playing,round,count]);
  if(!count)return null;
  const positions=standings.map((p,index)=>{
    const attempts=p.rounds.slice(0,round);
    const subtotal=attempts.reduce((sum,r)=>sum+r.totalPoints,0);
    const points=p.isOfficial===false?0:round===count?p.total:subtotal;
    return {p,index,points,delta:p.isOfficial===false?0:attempts[attempts.length-1]?.totalPoints??0};
  }).sort((a,b)=>b.points-a.points||a.index-b.index);
  const cap=Math.max(1,...standings.map(p=>p.total));
  return <section className="match-replay jsq-cer-card" aria-label={fr?'Replay du salon':'Room replay'}>
    <div><MenuIcon name="television" size={34}/><strong>{fr?'Course aux points':'Score race'}</strong><b>{round} / {count}</b></div>
    <div className="score-track" style={{height:positions.length*43}}>
      {positions.map(({p,points,delta},i)=><div className="score-car" key={p.id} style={{transform:'translateY('+i*43+'px)'}} data-me={p.isMe}>
        <DuelAvatar spec={p.avatar} size={34} pose={delta?'happy':'idle'} decorative/>
        <div><span><b>{p.name}</b><small>{delta?'+'+delta:''}</small></span>
          <div className="score-rail"><i style={{transform:'scaleX('+Math.min(1,points/cap)+')',background:p.accent}}/></div>
        </div>
        <strong>{p.isOfficial===false?'—':points}</strong>
      </div>)}
    </div>
    <div>
      <button onClick={()=>{if(round===count)setRound(0);setPlaying(!playing)}} aria-pressed={playing}>
        <Glyph name={playing?'pause':'play'} size={16}/>{playing?'Pause':fr?'Revoir':'Replay'}
      </button>
      <input aria-label={fr?'Numéro de question':'Question number'} type="range" min={0} max={count} step={1} value={round}
        onChange={e=>{setPlaying(false);setRound(Number(e.currentTarget.value))}}/>
    </div>
    <small>{fr?'Scores cumulés après chaque question.':'Running totals after each question.'}</small>
  </section>;
}
