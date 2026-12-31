import React,{useState} from 'react';
import {useLocale} from '../i18n/Locale';
import type {DuelStanding} from '../features/duel/engine';
import {Glyph} from './Primitives';

// Render only the player's own results and avatar. A room code never travels with the poster.
async function drawPoster(hero:SVGSVGElement,me:DuelStanding,total:number,fr:boolean,live:boolean){
  const canvas=document.createElement('canvas');
  canvas.width=1080;
  canvas.height=1920;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('Canvas unavailable');
  const picture=new Image();
  const sprite=hero.cloneNode(true) as SVGSVGElement;
  sprite.setAttribute('width','800');
  sprite.setAttribute('height','800');
  sprite.removeAttribute('class');
  const src=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(sprite)],{type:'image/svg+xml'}));
  try{
    picture.src=src;
    await picture.decode();
    const glow=ctx.createRadialGradient(540,830,50,540,830,1050);
    glow.addColorStop(0,'#ffaf36');
    glow.addColorStop(.48,'#b23191');
    glow.addColorStop(1,'#211245');
    ctx.fillStyle=glow;
    ctx.fillRect(0,0,1080,1920);
    ctx.save();
    ctx.translate(540,835);
    ctx.fillStyle='#fff2';
    for(let i=0;i<24;i++){
      ctx.rotate(Math.PI/12);
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.lineTo(-45,-930);
      ctx.lineTo(65,-1250);
      ctx.fill();
    }
    ctx.restore();
    ctx.textAlign='center';
    const line=(text:string,height:number,size:number,color='#fff',font='Nunito Sans')=>{
      ctx.fillStyle=color;
      ctx.font='900 '+size+'px "'+font+'", sans-serif';
      ctx.fillText(text,540,height,972);
    }
    line('JUMP STAR QUIZ',148,90,'#ffe350','Bangers');
    line(live?fr?'SALON PRIVÉ':'PRIVATE ROOM':fr?'DUEL SIMULÉ':'SIMULATED DUEL',225,42);
    line(me.isOfficial===false?(fr?'Hors classement':'Unranked'):'#'+me.rank+' / '+total,434,190,'#ffe350','Bangers');
    ctx.drawImage(picture,140,401,800,800);
    ctx.fillStyle='#15112b';
    ctx.beginPath();
    ctx.roundRect(55,1160,970,560,60);
    ctx.fill();
    line(me.name,1294,84);
    line(me.total+' PTS',1472,155,'#ffde4b','Bangers');
    line(me.correct+'/'+me.rounds.length+'   •   '+(fr?'Série':'Streak')+' ×'+me.bestStreak,1570,52);
    line(me.rounds.map(r=>r.correct?'★':'·').join(' '),1667,58,'#ffdc53');
    line(fr?'À toi de jouer !':'Your turn!',1840,86,'#ffe350','Bangers');
    return canvas.toDataURL('image/png');
  }finally{URL.revokeObjectURL(src)}
}

export function ResultPoster({me,total,live}:{me:DuelStanding;total:number;live:boolean}){
  const {language}=useLocale();
  const [phase,setPhase]=useState<'ready'|'saving'|'error'>('ready');
  const fr=language==='fr';
  const save=async()=>{
    const avatar=document.querySelector<SVGSVGElement>('.champion-entry .jsq-cer-avatar');
    if(!avatar||phase==='saving')return;
    setPhase('saving');
    try{
      const a=document.createElement('a');
      a.download='Jump-Star-'+me.total+'.png';
      a.href=await drawPoster(avatar,me,total,fr,live);
      a.click();
      setPhase('ready');
    }catch{setPhase('error')}
  };
  return <button className="jsq-cer-btn" disabled={phase==='saving'} onClick={()=>void save()}>
    <Glyph name="camera" size={19}/>{phase==='error'?(fr?'Réessayer la photo':'Retry photo'):phase==='saving'?'…':fr?'Ma carte 9:16':'My 9:16 card'}
  </button>;
}
