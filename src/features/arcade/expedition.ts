export type Trail = {
 stage:number; lives:number; correct:number; answered:number; xp:number;
 phase:'playing'|'checkpoint'|'lost'|'won'|'rested';
};
export const startTrail=():Trail=>({stage:0,lives:3,correct:0,answered:0,xp:0,phase:'checkpoint'});
export function finishStage(state:Trail,hits:number,xp:number):Trail {
 if(state.phase!=='playing'||!Number.isInteger(hits)||hits<0||hits>3)return state;
 const lives=Math.max(0,state.lives-(3-hits));
 const stage=state.stage+1;
 return {...state,stage,lives,correct:state.correct+hits,answered:state.answered+3,xp:state.xp+xp,
  phase:lives===0?'lost':stage===3?'won':'checkpoint'};
}
export function beginStage(state:Trail):Trail{return state.phase==='checkpoint'?{...state,phase:'playing'}:state}
export function restTrail(state:Trail):Trail{return state.phase==='checkpoint'&&state.stage>0?{...state,phase:'rested'}:state}
