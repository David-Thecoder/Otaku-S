import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { rushCards, rushForDay } from '../src/features/demo/rush.ts';
import { DEMO_QUESTIONS } from '../src/features/demo/questions.ts';
import { catalog } from '../src/features/arcade/decks.ts';
import { dayKey } from '../src/features/retention/engine.ts';
const url=process.argv.includes('--file') ? new URL('../Jump-Star-Quiz.html',import.meta.url).href : 'http://127.0.0.1:8080/';
const browser=await chromium.launch({executablePath:process.env.JSQ_CHROME||undefined});
const errors=[];
const questions=rushForDay(dayKey(new Date()),catalog([...DEMO_QUESTIONS,...rushCards]));
// Offline Découverte bank (demo + rush cards) so the scripted duel can play right or wrong on purpose.
const answers=new Map(catalog([...DEMO_QUESTIONS,...rushCards]).map(q=>[q.question_text,q.correct_option]));
try{
  for(const [width,height] of [[1366,860],[390,844],[320,650]]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:width===320?'reduce':'no-preference'});
    page.setDefaultTimeout(12000);
    await page.route(/^https?:/,route=>{if(route.request().url().startsWith('http://127.0.0.1:8080/'))return route.continue();errors.push('Unexpected network request');return route.abort()});
    page.on('pageerror',error=>{console.error(error.message);errors.push(error.message)});
    page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,300))});
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const btn=(label)=>page.getByRole('button',{name:label,exact:true});
    const capture=async tag=>{
      if(process.env.JSQ_SHOTS)await page.screenshot({path:process.env.JSQ_SHOTS+'/'+tag+width+'.png'});
    };
    try{
      await page.waitForSelector('.jsq-rush');
      // Hoshi (V3/Codex 3D mascot) greets the player on the home hero.
      await page.locator('.jsq-welcome .jsq-hoshi3d[data-mood][data-renderer="dom"] .jsq-hoshi').waitFor();
      await page.evaluate(()=>document.fonts.ready);
      await page.waitForTimeout(700);
      await capture('lobby');
      const sizes=await page.locator('.jsq main').evaluate(el=>[el.scrollWidth,el.clientWidth]);
      assert.equal(sizes[0],sizes[1]);
      await page.locator('.mode0').click();
      await btn('Chrono').click();
      await page.locator('.jsq-option').last().click();
      await btn('Lancer le quiz').click();
      await page.waitForSelector('.jsq-options');
      await btn('Quitter').click();
      await page.locator('dialog .jsq-hoshi3d[data-mood="thinking"][data-renderer="dom"] .jsq-hoshi').waitFor();
      await btn('Quitter la partie').click();
      await btn('Jouer le défi').click();
      await page.waitForSelector('.jsq-options');
      const count=width===1366?10:2;
      for(let i=0;i<count;i++){
        const q=questions[i];
        await page.getByText(q.question_text,{exact:true}).waitFor();
        // While the question is open, Hoshi waits in "thinking" mood.
        await page.locator('.jsq-note.waiting .jsq-hoshi3d[data-mood="thinking"][data-renderer="dom"] .jsq-hoshi').waitFor();
        const correct='ABCD'.indexOf(q.correct_option);
        await page.locator('.jsq-options button').nth(i===1?(correct+1)%4:correct).click();
        await page.getByText(q.explanation,{exact:true}).waitFor();
        // Hoshi reacts to the answer: hype on a correct pick, sad on a wrong one.
        await page.locator('.jsq-note .jsq-hoshi3d[data-mood="'+(i===1?'sad':'hype')+'"][data-renderer="dom"] .jsq-hoshi').waitFor();
        if(i===0){await page.waitForTimeout(1000);await capture('feedback');}
        if(i===count-1&&i<9)break;
        await page.locator('.jsq-note button').click();
      }
      if(count===10){
        await page.waitForTimeout(900);
        await capture('result');
        const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('jsq:retention:v3:demo-local')||'{}'));
        console.log('XP',progress.xp,'streak',progress.streak?.current);
        assert.ok(progress.xp>0);
        assert.equal(progress.streak.current,1);
      }
      await page.reload();
      await btn('Quêtes').click();
      await page.waitForTimeout(800);
      await capture('quests');
      for(const target of ['Village','Classement','Accueil']){
        await btn(target).click();
        await page.waitForTimeout(350);
        console.log(target, (await page.locator('body').innerText()).slice(0,110));
      }
      await page.locator('.mode1').click();
      await page.waitForSelector('.jsq-screen');
      await page.waitForTimeout(450);
      await capture('party');
      await btn('Accueil').click();
      await page.locator('.mode2').click();
      await page.waitForSelector('.jsq-screen');
      await btn('Accueil').click();
      await btn('Bonus quotidien').click();
      await page.locator('dialog .jsq-primary').click();
      await page.waitForTimeout(500);
      await capture('reward');
      await page.locator('dialog').waitFor({state:'detached'}).catch(()=>{});
      // Claiming the daily bonus opens the reward celebration overlay; dismiss it before the duel.
      const rewardOverlay=page.locator('[aria-label="Fermer la récompense"]');
      if(await rewardOverlay.count())await rewardOverlay.click({position:{x:6,y:6}});
      await rewardOverlay.waitFor({state:'detached'}).catch(()=>{});
      await page.waitForTimeout(250);

      // ---------- Duel en ligne: avatar → matchmaking → VS → quiz → VictoryCeremony ----------
      const readProfile=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('jsq:retention:v3:demo-local')||'{}'));
      const profileBefore=await readProfile();
      // Customise the avatar from the Studio header, then save it to the retention profile.
      await page.locator('.jsq-avatar').click();
      await page.waitForSelector('dialog.jsq-box--wide .jsq-avstudio');
      await page.locator('.jsq-av-group').nth(1).locator('.jsq-av-opt').nth(3).click();
      await capture('avatar-studio');
      await page.locator('.jsq-avstudio-save').click();
      await page.waitForSelector('dialog.jsq-box--wide',{state:'detached'});
      assert.equal((await readProfile()).avatar?.hairColor,3,'avatar choice not persisted');
      // Enter the duel from the home arena banner.
      await btn('Trouver un duel').click();
      await page.waitForSelector('.jsq-duel');
      const noSideScroll=async(where)=>{
        const [scroll,client]=await page.locator(where).evaluate(el=>[el.scrollWidth,el.clientWidth]);
        assert.ok(scroll<=client,where+' overflows horizontally: '+scroll+'>'+client);
      };
      await noSideScroll('.jsq-duel');
      assert.match(await page.locator('.jsq-duel').innerText(),/Simulation locale/);
      await capture('duel-matchmaking');
      await page.waitForSelector('.jsq-duelvs',{timeout:8000});
      assert.equal(await page.locator('.jsq-duelcard').count(),4,'VS splash must show you + 3 rivals');
      const rivalsBefore=await page.locator('.jsq-duelcard:not(.jsq-duelcard--me) strong').allInnerTexts();
      assert.equal(rivalsBefore.length,3);
      assert.match(await page.locator('.jsq-duel').innerText(),/rivaux simulés/);
      await noSideScroll('.jsq-duel');
      await capture('duel-vs');
      await btn('Lancer le duel').click();
      await page.waitForSelector('.jsq-options');
      // Live HUD: the player + the three rivals from the first question on.
      await page.waitForSelector('.jsq-duelhud li');
      assert.equal(await page.locator('.jsq-duelhud li').count(),4);
      assert.match(await page.locator('.jsq-duelhud').innerText(),/Duel en direct/);
      assert.match(await page.locator('.jsq-duelhud').innerText(),/simulation/i);
      const loseOnPurpose=width===320; // the reduced-motion run also covers the defeat ceremony
      for(let i=0;i<10;i+=1){
        const heading=page.locator('.jsq-question h2');
        await heading.waitFor();
        const text=(await heading.innerText()).trim();
        const correct=answers.get(text);
        assert.ok(correct,'unknown duel question: '+text.slice(0,60));
        const right='ABCD'.indexOf(correct);
        await page.locator('.jsq-options button').nth(loseOnPurpose?(right+1)%4:(i===8?(right+1)%4:right)).click();
        await page.waitForSelector('.jsq-note.win, .jsq-note.miss');
        if(i===1){await page.waitForTimeout(250);await capture('duel-feedback');}
        await page.locator('.jsq-note .jsq-primary').click();
      }
      await page.waitForSelector('.jsq-cer',{timeout:15000});
      await page.waitForTimeout(loseOnPurpose?300:1900);
      await capture('duel-ceremony');
      const ceremony=await page.evaluate(()=>{
        const cer=document.querySelector('.jsq-cer');
        const ret=JSON.parse(localStorage.getItem('jsq:retention:v3:demo-local')||'{}');
        return {
          outcome:cer?.getAttribute('data-outcome'), demo:cer?.getAttribute('data-demo'),
          reduced:cer?.getAttribute('data-reduce-motion'), still:cer?.classList.contains('still'),
          particles:document.querySelectorAll('.jsq-cer-particles i').length,
          splash:document.querySelector('.jsq-cer-title')?.getAttribute('aria-label'),
          standings:document.querySelectorAll('.jsq-cer-standings li').length,
          heroPose:document.querySelector('.jsq-cer-avatar')?.getAttribute('data-pose'),
          focus:document.activeElement?.id||'',
          overflow:[cer?.scrollWidth,cer?.clientWidth],
          text:cer?.innerText||'',
          xp:ret.xp, streak:ret.streak?.current, avatar:ret.avatar,
          ladder:JSON.parse(localStorage.getItem('jsq:duel:ladder:v1:demo-local')||'null'),
        };
      });
      console.log('DUEL',width,ceremony.outcome,ceremony.splash,'rows',ceremony.standings,'focus',ceremony.focus,'xp',profileBefore.xp,'->',ceremony.xp,'ladder',JSON.stringify(ceremony.ladder));
      assert.equal(ceremony.demo,'true','ceremony must stay labelled as demo');
      assert.equal(ceremony.standings,4);
      assert.equal(ceremony.focus,'jsq-cer-title','focus must land on the result splash');
      assert.ok(ceremony.overflow[0]<=ceremony.overflow[1],'ceremony overflows horizontally: '+ceremony.overflow);
      // Honest demo labelling stays readable in the ceremony at every width (top chip on desktop, footer always).
      assert.match(ceremony.text,/Simulation locale/);
      assert.match(ceremony.text,/rivaux, scores et Ligue des étoiles simulés|rivaux simulés/);
      assert.match(ceremony.text,/Aucun score officiel n’est modifié/);
      assert.match(ceremony.text,/Ligue des étoiles/);
      assert.equal(ceremony.avatar.hairColor,3,'customised avatar must appear in the ceremony data');
      assert.ok(ceremony.ladder&&ceremony.ladder.matches===1,'local duel ladder was not persisted');
      if(loseOnPurpose){
        assert.equal(ceremony.reduced,'true');
        assert.equal(ceremony.still,true);
        assert.equal(ceremony.particles,0,'reduced motion must drop confetti');
        assert.equal(ceremony.outcome,'defeat');
        assert.equal(ceremony.splash,'REVANCHE !');
        assert.equal(ceremony.heroPose,'defeat');
        assert.equal(ceremony.xp,profileBefore.xp,'a blank run must not inflate XP');
        assert.ok(ceremony.text.includes('Revanche')||ceremony.text.includes('REVANCHE'));
      }else{
        assert.equal(ceremony.outcome,'victory');
        assert.equal(ceremony.splash,'VICTOIRE !');
        assert.equal(ceremony.heroPose,'victory');
        assert.equal(ceremony.particles,26);
        assert.ok(ceremony.xp>profileBefore.xp,'duel must award XP through retention');
      }
      await page.locator('.jsq-cer').evaluate(el=>el.scrollTo(0,el.scrollHeight));
      await page.waitForTimeout(350);
      await capture('duel-ceremony-bottom');
      // Rematch keeps the same three rivals and returns to the VS splash for a fresh match.
      await btn('Revanche, relancer un duel contre les mêmes rivaux').click();
      await page.waitForSelector('.jsq-duelvs');
      assert.deepEqual(await page.locator('.jsq-duelcard:not(.jsq-duelcard--me) strong').allInnerTexts(),rivalsBefore);
      await capture('duel-rematch-vs');
      await btn('Quitter le duel et revenir à l’accueil').click();
      await page.waitForSelector('#lobby footer');
      // The home banner now reflects the persisted local ladder.
      assert.match(await page.locator('#lobby footer').innerText(),/Ligue des étoiles · \S/);
      console.log(width,'passed');
    }catch(e){
      await capture('failed');
      console.log((await page.locator('body').innerText()).slice(0,500));
      throw e;
    }finally{await page.close()}
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

