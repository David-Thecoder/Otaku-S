import {chromium} from 'playwright';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.JSQ_CHROME,args:['--autoplay-policy=no-user-gesture-required']});
try{
 const deadline=setTimeout(()=>void browser.close(),55000);
 const page=await browser.newPage({viewport:{width:414,height:736}});
 deadline.unref();
 const source=readFileSync('docs/Star-Break.webm').toString('base64');
 const audio=readFileSync('public/audio/rush.mp3').toString('base64');
 const output=await page.evaluate(async({source,audio})=>{
   const v=document.createElement('video');
   v.src='data:video/webm;base64,'+source;
   v.muted=true;
   const canvas=document.createElement('canvas');
   canvas.width=828;canvas.height=1472;
   const ctx=canvas.getContext('2d');
   const sound=new AudioContext();
   await sound.resume();
   const song=sound.createBufferSource();
   const bytes=Uint8Array.from(atob(audio),char=>char.charCodeAt(0));
   song.buffer=await sound.decodeAudioData(bytes.buffer);
   const bus=sound.createMediaStreamDestination();
   const gain=sound.createGain();
   song.connect(gain).connect(bus);
   canvas.style.width='414px';
   document.body.style.margin='0';
   document.body.append(canvas);
   document.body.append(v);
   v.style.display='none';
   if(v.readyState<2)await new Promise(resolve=>v.onloadeddata=resolve);
   // Start on the first fully rendered home screen. Discard browser startup and setup.
   for(let second=.25;second<7;second+=.2){
     await new Promise(resolve=>{v.onseeked=resolve;v.currentTime=second});
     ctx.drawImage(v,0,0,828,1472);
     const pixel=ctx.getImageData(6,400,1,1).data;
     if(pixel[0]<62&&pixel[2]>15&&ctx.getImageData(275,550,1,1).data[2]>25)break;
   }
   const start=v.currentTime;
   const clip=canvas.captureStream(30);
   clip.addTrack(bus.stream.getAudioTracks()[0]);
   const recorder=new MediaRecorder(clip,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:3700000});
   const chunks=[];
   recorder.ondataavailable=e=>chunks.push(e.data);
   const ended=new Promise(resolve=>recorder.onstop=resolve);
   const length=v.duration-start;
   gain.gain.setValueAtTime(.35,sound.currentTime);
   gain.gain.setValueAtTime(.35,sound.currentTime+length-1);
   gain.gain.linearRampToValueAtTime(0,sound.currentTime+length);
   recorder.start();
   song.start();
   await v.play();
   await new Promise(resolve=>{
     function frame(){
       ctx.drawImage(v,0,0,828,1472);
       if(v.ended){resolve();return}
       requestAnimationFrame(frame);
     }
     frame();
   });
   recorder.stop();
   await ended;
   await sound.close();
   const result=new Blob(chunks,{type:'video/webm'});
   const data=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(result)});
   return {data:data.split(',')[1],length,start};
 },{source,audio});
 assert.ok(output.length>15&&output.length<=30);
 console.log('First scene',output.start,'length',output.length);
 writeFileSync('docs/Star-Break-Preview.webm',Buffer.from(output.data,'base64'));
}finally{await browser.close()}
