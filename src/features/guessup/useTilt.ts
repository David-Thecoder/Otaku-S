import {useEffect,useRef,useState} from 'react';
import {Platform} from 'react-native';
import {initialTilt,screenTilt,stepTilt} from './tilt';

type SensorPhase = 'off'|'waiting'|'ready'|'denied'|'unavailable';
export function useTilt(active:boolean,onCorrect:()=>void,onPass:()=>void) {
  const [phase,setPhase]=useState<SensorPhase>('off');
  const [angle,setAngle]=useState(0);
  const handlers=useRef({onCorrect,onPass});handlers.current={onCorrect,onPass};
  const state=useRef(initialTilt());
  const activeRef=useRef(active);activeRef.current=active;
  const latest=useRef<{beta:number;gamma:number}|null>(null);
  const enable=async()=>{
    if(Platform.OS!=='web'||typeof window==='undefined'||!window.isSecureContext||!window.DeviceOrientationEvent){
      setPhase('unavailable');return;
    }
    try {
      const Sensor=window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>};
      if(Sensor.requestPermission&&(await Sensor.requestPermission())!=='granted'){setPhase('denied');return}
      state.current=initialTilt();setPhase('waiting');
    }catch {setPhase('denied')}
  };
  useEffect(()=>{
    state.current=initialTilt();
  },[active]);
  useEffect(()=>{
    if(phase!=='waiting'&&phase!=='ready')return;
    let seen=false;
    const listen=(e:DeviceOrientationEvent)=>{
      if(e.beta===null||e.gamma===null)return;
      seen=true;latest.current={beta:e.beta,gamma:e.gamma};
    };
    window.addEventListener('deviceorientation',listen);
    const timer=setTimeout(()=>{if(!seen)setPhase('unavailable')},4000);
    // Throttle visual updates and decision sampling, keeping event handling constant-time.
    const sample=setInterval(()=>{
      const v=latest.current;
      if(!v)return;
      const tilt=screenTilt(v.beta,v.gamma);
      setAngle(Math.round(tilt));
      setPhase('ready');
      if(!activeRef.current||document.hidden)return;
      const next=stepTilt(state.current,tilt,performance.now());state.current=next.state;
      if(next.action==='correct')handlers.current.onCorrect();
      if(next.action==='pass')handlers.current.onPass();
    },50);
    return()=>{clearTimeout(timer);clearInterval(sample);window.removeEventListener('deviceorientation',listen);latest.current=null};
  },[phase==='waiting'||phase==='ready']);
  return {phase,angle,enable,disable:()=>setPhase('off')};
}
