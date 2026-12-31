import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {buildSync} from 'esbuild';
import {createOnlineGateway} from './online-gateway.mjs';

const mod=buildSync({stdin:{contents:"export {library} from './src/features/arcade/library';export {translate} from './src/i18n/Locale';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {library,translate}=await import('data:text/javascript;base64,'+Buffer.from(mod.outputFiles[0].contents).toString('base64'));
const browser=await chromium.launch({executablePath:process.env.JSQ_CHROME||undefined});
const gateway=await createOnlineGateway({guestMode:true,staticDir:'web-local',quiet:true});
const errors=[];
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const shots=async(p,name)=>{
 await p.screenshot({path:'docs/screenshots/vnext-'+name+'.png'});
 assert.equal(await p.evaluate(()=>[...document.querySelectorAll('.jsq main,.jsq-screen,.jsq-play,.arc-end,dialog')].every(e=>e.scrollWidth<=e.clientWidth+1)),true,name+' overflow');
};
async function answer(p,miss=false){
 await p.locator('.jsq-options button:enabled').first().waitFor();
 const heading=await p.locator('.jsq-question h2').innerText();
 const card=library.find(q=>heading===q.question_text||heading===translate(q.question_text,'en'));
 assert.ok(card,'translated card is identifiable');
 const index=('ABCD'.indexOf(card.correct_option)+Number(miss))%4;
 await p.locator('.jsq-options button').nth(index).click();
 await p.waitForSelector(miss?'.jsq-note.miss':'.jsq-note.win');
 return card;
}
try {
 for(const width of [1366,390,320]){
  const p=await browser.newPage({viewport:{width,height:width===320?650:860},reducedMotion:width===320?'reduce':'no-preference'});
  p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL('Jump-Star-Quiz.html').href);
  await p.locator('.companion .jsq-hoshi[data-mood=chill]').waitFor();
  await shots(p,'home-fr-'+width);
  await p.getByLabel('Langue du jeu').selectOption('en');
  await button(p,'Home').waitFor();
  assert.equal(await p.locator('html').getAttribute('lang'),'en');
  await button(p,'Say hi to Hoshi').click();
  await p.locator('.companion .jsq-hoshi[data-mood=hype]').waitFor();
  await shots(p,'home-en-'+width);
  await p.locator('.subject-anime').click();
  await button(p,'Timed').click();
  await p.locator('dialog .jsq-option').filter({hasText:'Ultra'}).click();
  await button(p,'Start quiz').click();
  await p.locator('.jsq-options').waitFor();
  assert.match(await p.locator('.jsq-play>.jsq-line b').innerText(),/1 \/ 6/);
  await answer(p);
  await p.locator('.jsq-note .jsq-hoshi[data-mood=hype]').waitFor();
  await shots(p,'correct-'+width);
  await button(p,'Next question').click();await answer(p,true);
  await p.locator('.jsq-note .jsq-hoshi[data-mood=sad]').waitFor();
  await shots(p,'miss-'+width);
  await button(p,'Next question').click();
  for(let i=2;i<6;i++){await answer(p);await p.locator('.jsq-note button').click()}
  await p.waitForSelector('[data-result=solo]');await shots(p,'expert-result-'+width);
  await p.reload();await button(p,'Home').waitFor();
  const state=await p.evaluate(()=>JSON.parse(localStorage.getItem('jsq:retention:v3:demo-local')));
  assert.equal(state.settings.language,'en');assert.equal(state.stats.quizzes,1);
  await button(p,'Guess Up').click();
  await button(p,'Enable tilt').click();
  await p.getByText('Sensors unavailable.',{exact:false}).waitFor();
  await shots(p,'guess-setup-'+width);
  await p.close();
 }
 // A real orientation listener, with injected browser permission and sensor events.
 const p=await browser.newPage({viewport:{width:844,height:390},reducedMotion:'reduce'});
 await p.addInitScript(()=>{
  Object.defineProperty(window,'DeviceOrientationEvent',{configurable:true,value:class extends Event {
   constructor(type,values){super(type);Object.assign(this,values)}
   static async requestPermission(){return 'granted'}
  }});
 });
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(gateway.url);await p.getByLabel('Langue du jeu').selectOption('en');
 await button(p,'Guess Up').click();await button(p,'Enable tilt').click();
 const sensor=async(beta,gamma=0)=>p.evaluate(({beta,gamma})=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta,gamma})),{beta,gamma});
 await sensor(90);await button(p,'Tilt enabled').waitFor();
 await button(p,'Start round').click();
 await p.waitForTimeout(350);
 const card=p.locator('[data-testid=guess-answer]');
 const first=await card.innerText();
 await sensor(180);await p.waitForFunction(text=>document.querySelector('[data-testid=guess-answer]')?.textContent!==text,first);
 const second=await card.innerText();
 await p.waitForTimeout(850);assert.equal(await card.innerText(),second,'one flip cannot consume several cards');
 await sensor(90);await p.waitForTimeout(350);await sensor(0);
 await p.waitForFunction(text=>document.querySelector('[data-testid=guess-answer]')?.textContent!==text,second);
 assert.ok(await p.getByRole('button',{name:'Got it!',exact:true}).isVisible());
 await shots(p,'tilt-landscape');await p.close();
 const trail=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 trail.setDefaultTimeout(12000);
 await trail.goto(pathToFileURL('Jump-Star-Quiz.html').href);
 await trail.getByLabel('Langue du jeu').selectOption('en');
 await trail.locator('.trail-invite').click();
 await button(trail,'Begin the trail').click();
 for(let stage=0;stage<3;stage++){
   for(let question=0;question<3;question++){await answer(trail);await trail.locator('.jsq-note button').click()}
   await trail.waitForSelector('[data-trail='+ (stage===2?'won':'checkpoint') +']');
   await shots(trail,'trail-'+stage);
   if(stage!==2)await button(trail,'Next stage').click();
 }
 const xp=await trail.evaluate(()=>JSON.parse(localStorage.getItem('jsq:retention:v3:demo-local')).xp);
 assert.equal(xp,90);await trail.close();
 const guests=[];
 for(const name of ['Aki','Mina']){
   const page=await browser.newPage({viewport:{width:name==='Aki'?1080:390,height:844},reducedMotion:'reduce'});
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(15000);
   await page.goto(gateway.url);
   await page.getByLabel('Langue du jeu').selectOption('en');
   await button(page,'Play with friends').click();
   await button(page,'Online').click();
   await page.getByLabel('Your nickname').fill(name);
   await button(page,'Create or join').click();
   await page.waitForSelector('.jsq-online--entry');
   guests.push(page);
 }
 const [host,friend]=guests;
 await host.getByLabel('Quiz subject',{exact:true}).selectOption('anime');
 await host.locator('.jsq-duelvs-diff button').filter({hasText:'Chaotic'}).click();
 await button(host,'Create room').click();
 const code=await host.locator('.jsq-online--lobby').getAttribute('data-code');
 await button(host,'Invite by link').click();
 await host.waitForSelector('.jsq-online-codebox input');
 assert.equal(await host.locator('.jsq-online-codebox input').inputValue(),new URL('?room='+code,gateway.url).href);
 await friend.goto(gateway.url+'?room='+code);
 await friend.getByLabel('Your nickname').fill('Mina');
 await button(friend,'Create or join').click();
 await friend.waitForSelector('.jsq-online--entry');
 assert.equal(await friend.locator('#jsq-online-code').inputValue(),code);
 await button(friend,'Change look').click();
 await button(friend,'Join room').click();
 for(const page of guests)await page.locator('.jsq-online-ready').click();
 await host.waitForFunction(()=>document.querySelectorAll('.jsq-online-seat[data-ready=true]').length===2);
 await host.locator('.jsq-online-start .jsq-duelbtn').click();
 await Promise.all(guests.map(async (page,index)=>{
   for(let i=0;i<6;i++){await answer(page,index===1&&i===0);await page.locator('.jsq-note button').click()}
   await page.waitForSelector('.jsq-cer[data-mode=online]');
 }));
 assert.equal(await host.locator('.jsq-cer-title').getAttribute('aria-label'),'VICTORY!');
 await shots(friend,'english-private-room-result');
 await shots(host,'english-host-victory');
 for(const p of guests){
   const totals=await p.locator('.score-car>strong').allTextContents();
   assert.equal(totals.length,2);
   assert.equal(new Set(await p.locator('.score-car svg').evaluateAll(ns=>ns.map(n=>n.dataset.avatar))).size,2);
   await p.locator('.match-replay input').focus();
   await p.keyboard.press('Home');
   assert.deepEqual(await p.locator('.score-car>strong').allTextContents(),['0','0']);
   await p.locator('.match-replay button').click();
   await p.waitForFunction(()=>document.querySelector('.match-replay input').value==='1');
   await p.locator('.match-replay button').click();
   await p.locator('.match-replay input').focus();
   await p.keyboard.press('End');
   assert.deepEqual(await p.locator('.score-car>strong').allTextContents(),totals);
   const downloading=p.waitForEvent('download',{timeout:5500});
   await button(p,'My 9:16 card').click();
   const card=await downloading;
   await card.saveAs('docs/screenshots/arc-poster-'+(p===host?'win':'rematch')+'.png');
 }
 for(const page of guests)await page.close();
 assert.deepEqual(errors,[]);
 console.log('FR/EN, persistence, all widths, expert quiz, mascot reactions, sensor fallback and flip controls passed.');
}finally {await browser.close();await gateway.close()}
