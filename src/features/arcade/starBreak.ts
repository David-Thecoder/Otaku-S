import type {DemoQuestion} from '../demo/questions';
import {topicOf,type Topic} from './decks';

export const track = ['easy','medium','hard','hyper','ultra','chaotic'] as const;
export const stakes = [100,200,400,800,1600,3200];

export type BreakState = {
  names:string[];
  scores:number[];
  turn:number;
  chain:number;
  phase:'ready'|'playing'|'decision'|'handoff'|'finished';
  last:'hit'|'miss'|'timeout'|'bank'|null;
  earned:number;
};

export function newBreak(names:string[]):BreakState {
  return {names,scores:names.map(()=>0),turn:0,chain:0,phase:'ready',last:null,earned:0};
}

export type Move = {type:'start'|'bank'|'risk'|'next'|'timeout'} | {type:'answer';correct:boolean};
export function advanceBreak(game:BreakState,move:Move):BreakState {
  switch(game.phase) {
    case 'ready':
      return move.type==='start'?{...game,phase:'playing',last:null}:game;
    case 'playing':
      if(move.type==='timeout')return {...game,phase:'handoff',last:'timeout',earned:0};
      if(move.type!=='answer')return game;
      if(!move.correct)return {...game,phase:'handoff',last:'miss',earned:0};
      return {...game,phase:'decision',last:'hit',chain:game.chain+1,earned:stakes[game.chain]};
    case 'decision':
      if(move.type==='risk' && game.chain<track.length)return {...game,phase:'playing',last:null};
      if(move.type!=='bank')return game;
      return {...game,phase:'handoff',last:'bank',
        scores:game.scores.map((score,i)=>i===game.turn?score+game.earned:score)};
    case 'handoff':
      if(move.type!=='next')return game;
      if(game.turn===game.names.length-1)return {...game,phase:'finished'};
      return {...game,turn:game.turn+1,phase:'ready',chain:0,earned:0,last:null};
    case 'finished':return game;
  }
}

// Every player gets one fresh card of each difficulty in the same order.
export function breakDeck(cards:DemoQuestion[],topic:Topic,count:number,random=Math.random){
  const available=cards.filter(card=>topic==='all'||topicOf(card)===topic);
  const hands:DemoQuestion[][]=Array.from({length:count},()=>[]);
  for(const level of track){
    const choices=available.filter(card=>card.difficulty===level);
    if(choices.length<count)return [];
    for(const hand of hands){
      const [chosen]=choices.splice(Math.floor(random()*choices.length),1);
      hand.push(chosen);
    }
  }
  return hands;
}
