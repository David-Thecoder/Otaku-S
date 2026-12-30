// QA inventory: first use -> retry -> persistence, timed/chill, event replay, private
// pass-and-play, invalid names, real guest seats, music switching, mobile overflow.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createOnlineGateway} from './online-gateway.mjs';
import {DEMO_QUESTIONS} from '../src/features/demo/questions.ts';
import {rushCards} from '../src/features/demo/rush.ts';

const gateway=await createOnlineGateway({guestMode:true,staticDir:'web-local',quiet:true});
const cards=[...DEMO_QUESTIONS,...rushCards];
const browser=await chromium.launch({executablePath:process.env.JSQ_CHROME || undefined});
const errors=[];
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
const click=(p,name)=>btn(p,name).click();
const book=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('jsq:retention:v3:demo-local')));
const snap=async(p,name)=>{
  if(process.env.JSQ_SHOTS)await p.screenshot({path:process.env.JSQ_SHOTS+'/'+name+'.png'});
  assert.equal(await p.evaluate(()=>Array.from(document.querySelectorAll('.jsq main,.jsq-screen,.jsq-play,.arc-end,dialog')).every(e=>e.scrollWidth<=e.clientWidth+1)),true,name+' overflow');
};
async function open(width,offline=false) {
  const p=await browser.newPage({viewport:{width,height:width<370?650:840},reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(offline?new URL('../Jump-Star-Quiz.html',import.meta.url).href:gateway.url);
  await p.waitForSelector('.jsq-rush');
  return p;
}
async function play(p,n,missAt=-1) {
  for (let i=0;i<n;++i) {
    await p.locator('.jsq-options button:enabled').first().waitFor();
    const question=await p.locator('.jsq-question h2').innerText();
    const card=cards.find(q=>q.question_text===question);
    assert.ok(card,question);
    const pick=('ABCD'.indexOf(card.correct_option)+Number(i===missAt))%4;
    await p.keyboard.press(String(pick+1));
    await p.waitForSelector(i===missAt?'.jsq-note.miss':'.jsq-note.win');
    assert.equal(await p.locator('.jsq-note-copy p').innerText(),card.explanation);
    await p.locator('.jsq-note button').click();
  }
}
async function joinPage(p,name) {
  await click(p,'Entre amis');await click(p,'En réseau');
  await p.getByLabel('Ton pseudo').fill(name);
  await click(p,'Créer ou rejoindre');
  await p.waitForSelector('.jsq-online--entry');
}

try {
  const p=await open(390,true);
  await click(p,'Comment jouer ?');
  await click(p,'Essayer 3 questions');
  await p.getByText('Sans chrono',{exact:false}).first().waitFor();
  await p.waitForFunction(()=>document.querySelector('#track-city').currentTime>0);
  await snap(p,'intro');
  await play(p,3,1);
  await p.waitForSelector('[data-result=intro]');
  await snap(p,'result-intro');
  assert.equal((await book(p)).xp,20);
  await click(p,'Revoir mes erreurs');
  await play(p,1);
  await p.waitForSelector('[data-result=review]');
  assert.equal((await book(p)).xp,30);
  await p.reload();
  await p.waitForSelector('.jsq-welcome');
  assert.equal((await book(p)).journal.rounds,2);
  assert.doesNotMatch(await p.locator('.jsq-welcome').innerText(),/Seconde chance/);
  await click(p,'Quiz solo');await click(p,'Jeux vidéo');await click(p,'Lancer le quiz');
  await p.locator('.jsq-question').waitFor();
  assert.match(await p.locator('.jsq-question').innerText(),/Jeux vidéo/);
  await play(p,5);await click(p,'Accueil');
  await click(p,'Suivant');await click(p,'Jouer le festival');
  await p.waitForFunction(()=>document.querySelector('#track-rush').currentTime>0&&document.querySelector('#track-city').paused);
  await play(p,7);await p.waitForSelector('[data-result=event]');
  await snap(p,'festival');
  const before=await book(p);
  assert.equal(before.journal.festival.best,7);assert.equal(before.gems,30);
  await click(p,'Rejouer');await play(p,7);await p.waitForSelector('[data-result=event]');
  assert.equal((await book(p)).gems,before.gems);assert.equal((await book(p)).xp,before.xp);
  await click(p,'Accueil');await click(p,'30 gemmes, cadres d’avatar');
  await p.locator('dialog button').filter({hasText:'Givre'}).click();
  await click(p,'Acheter et équiper · 15 ◆');
  assert.equal((await book(p)).gems,15);
  await click(p,'Couper la musique');
  await p.reload();await btn(p,'Activer la musique').waitFor();
  assert.equal((await book(p)).journal.frame,'ice');
  await p.setViewportSize({width:320,height:650});
  await click(p,'Entre amis');await click(p,'En réseau');
  await click(p,'Jouer sur cet écran');await p.getByLabel('Joueur 2').fill('SoraKun');
  assert.equal(await btn(p,'Lancer le face-à-face').isDisabled(),true);
  await p.getByLabel('Joueur 2').fill('Akira');await snap(p,'friends');
  await click(p,'Lancer le face-à-face');
  await click(p,'Je suis prêt');await play(p,5);
  await snap(p,'handoff');await click(p,'Je suis prêt');await play(p,5,0);
  await p.waitForSelector('[data-result=couch]');await snap(p,'couch');
  assert.match(await p.locator('.arc-end h2').innerText(),/SoraKun gagne/);
  assert.equal((await book(p)).xp,before.xp);
  await p.close();
  console.log('Guided quiz, retry, topics, festival, music, shop and offline duel passed.');
  for (const path of ['/__test__/state','/auth/v1/signup']) assert.equal((await fetch(gateway.url+path)).status,404);
  const a=await open(1080),b=await open(390);
  await joinPage(a,'Aki');await joinPage(b,'Mina');
  await a.getByRole('button',{name:/Créer le salon/}).click();
  const code=await a.locator('.jsq-online--lobby').getAttribute('data-code');
  await b.locator('#jsq-online-code').fill(code);
  await b.getByRole('button',{name:/Rejoindre le salon/}).click();
  for(const client of [a,b])await client.locator('.jsq-online-ready').click();
  await a.waitForFunction(()=>document.querySelectorAll('.jsq-online-seat[data-ready=true]').length===2);
  await snap(a,'guest-room');
  await a.locator('.jsq-online-start .jsq-duelbtn').click();
  await Promise.all([play(a,10),play(b,10,2)]);
  await Promise.all([a,b].map(client=>client.waitForSelector('.jsq-cer[data-mode=online]')));
  assert.equal(gateway.state.scores.length,2);
  assert.equal(gateway.state.scores.find(s=>s.correct_answers===9)?.wrong_answers,1);
  await snap(b,'guest-result');
  assert.deepEqual(errors,[]);
  console.log('Two guest devices, lobby, readiness, server scoring, ceremony passed.');
} finally {await browser.close();await gateway.close()}
