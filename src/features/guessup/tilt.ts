export type TiltAction = 'correct'|'pass';
export type TiltState = { neutralSince:number|null; armed:boolean; lastAction:number };
export const initialTilt = ():TiltState=>({neutralSince:null,armed:false,lastAction:-Infinity});

/** Use gravity normal to the glass. Upright is zero in portrait AND landscape. */
export function screenTilt(beta:number,gamma:number) {
  return Math.asin(Math.max(-1,Math.min(1,Math.cos(beta*Math.PI/180)*Math.cos(gamma*Math.PI/180))))*180/Math.PI;
}

/** 250 ms upright to arm, 40° to trigger, then return upright. One action per flip. */
export function stepTilt(state:TiltState,angle:number,time:number):{state:TiltState;action?:TiltAction} {
  if(!Number.isFinite(angle)||!Number.isFinite(time))return {state};
  if(Math.abs(angle)<18) {
    const since=state.neutralSince??time;
    return {state:{...state,neutralSince:since,armed:time-since>=250&&time-state.lastAction>700}};
  }
  const next={...state,neutralSince:null};
  if(!state.armed||Math.abs(angle)<40||time-state.lastAction<700)return {state:next};
  return {state:{neutralSince:null,armed:false,lastAction:time},action:angle<0?'correct':'pass'};
}
