import React, {useEffect,useState} from 'react';
import type {MascotMood} from '../components/Mascot';
import {Hoshi} from './Hoshi';

type Props = {
  mood?:MascotMood; size?:number; mobileSize?:number; reduced?:boolean;
  reactKey?:string|number; className?:string;
};

/** The glossy 2D star sprite used by the native game and the supplied reference screens. */
export function HoshiStage({mood='chill',size=176,mobileSize,reduced=false,reactKey,className}:Props) {
  const [narrow,setNarrow]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(max-width:540px)').matches);
  useEffect(()=>{
    const media=window.matchMedia('(max-width:540px)');
    const update=()=>setNarrow(media.matches);
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  const px=narrow?(mobileSize??Math.round(size*.72)):size;
  return <span className={'jsq-hoshi3d '+(className??'')} style={{width:px,height:px}}
    data-renderer="dom" data-mood={mood} aria-hidden="true">
    <Hoshi mood={mood} size={Math.round(px*.9)} still={reduced} reactKey={reactKey}/>
  </span>;
}
