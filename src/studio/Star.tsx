import React,{useId} from 'react';

/** Small original emblem. CSS motion keeps the offline export free of a 3D runtime. */
export function Star({still}:{still:boolean}){
 const id='emblem-'+useId().replace(/:/g,'');
 return <span className={'jsq-star jsq-star-emblem'+(still?' still':'')} aria-hidden="true">
  <svg viewBox="0 0 100 100" width="100%" height="100%">
   <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff4a3"/><stop offset=".4" stopColor="#ffdf38"/><stop offset="1" stopColor="#ff9425"/></linearGradient></defs>
   <path d="m50 8 12 25 28 4-20 20 5 28-25-14-25 14 5-28-20-20 28-4z" fill={'url(#'+id+')'} stroke="#ffd66e" strokeWidth="2" strokeLinejoin="round"/>
   <path d="m50 17-8 25-24-2 20 15-7 20 19-15z" fill="#fff8b2" opacity=".6"/>
  </svg>
 </span>;
}
