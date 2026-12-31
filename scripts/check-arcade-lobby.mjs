import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {buildSync} from 'esbuild';
const compiled=buildSync({stdin:{contents:"export {library} from './src/features/arcade/library';export {translate} from './src/i18n/Locale';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {library,translate}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'));
const browser=await chromium.launch({executablePath:process.env.JSQ_CHROME||undefined});
const errors=[];
const shot=async(p,name)=>p.screenshot({path:'docs/screenshots/arc-'+name+'.png'});
const btn=(p,name)=>p.getByRole('button',{name,exact:true});
const checkWidth=async p=>{
 const overflow=await p.evaluate(()=>[...document.querySelectorAll('header>.jsq-line,nav,main,.jsq-mode,.subject,.break-screen,.jsq-cer,.match-replay,.jsq-box')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>[el.className,el.scrollWidth-el.clientWidth]));
 assert.deepEqual(overflow,[]);
};
async function solve(page,right=true){
 const heading=await page.locator('.break-screen h2').last().innerText();
 const card=library.find(c=>translate(c.question_text,'en')===heading);
 assert.ok(card,heading);
 await page.locator('.break-options button').nth(('ABCD'.indexOf(card.correct_option)+Number(!right))%4).click();
}
try{
 for(const width of [320,360,390,412,768,901,930,1024,1280,1366]){
  const p=await browser.newPage({viewport:{width,height:width===320?655:844},reducedMotion:width===1366?'no-preference':'reduce'});
  p.setDefaultTimeout(6500);
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL('Jump-Star-Quiz.html').href);
  await p.getByLabel('Langue du jeu').selectOption('en');
  await btn(p,'Home').waitFor();
  await p.evaluate(()=>document.fonts.ready);
  await checkWidth(p);
  if([320,390,1366].includes(width))await shot(p,'lobby'+width);
  await btn(p,'Play').click();
  await p.waitForTimeout(width===1366?750:200);
  await checkWidth(p);
  assert.equal(await p.locator('.jsq-mode .jsq-poster').count(),4);
  if([320,390,1366].includes(width))await shot(p,'modes'+width);
  if(width===390||width===1366){
    await p.locator('.break-invite').click();
    await btn(p,'2').click();
    await p.locator('.break-names input').nth(1).fill('Mina');
    await p.getByRole('checkbox').check();
    await btn(p,'Deal cards').click();
    for(let i=0;i<2;i++){
      await p.locator('[data-break=ready] .jsq-primary').click();
      await solve(p);
      await p.locator('[data-break=decision]').waitFor();
      await p.waitForTimeout(550);
      await shot(p,'bank'+width);
      await checkWidth(p);
      if(!i)await p.locator('[data-break=decision] .jsq-primary').click();
      else{
        await p.locator('.break-risk').click();
        await solve(p,false);
      }
      await p.locator('[data-break=handoff] .jsq-primary').click();
    }
    await p.locator('[data-break=finished]').waitFor();
    assert.match(await p.locator('.break-final').innerText(),/100 pts/);
    await shot(p,'party'+width);
    await btn(p,'Play again').click();
    assert.equal(await p.locator('.break-names input').nth(1).inputValue(),'Mina');
    await btn(p,'Solo').click();
    await p.getByRole('checkbox').uncheck();
    await btn(p,'Deal cards').click();
    await p.locator('[data-break=ready] .jsq-primary').click();
    assert.ok(await p.locator('.break-timer').evaluate(n=>n.clientHeight<=12&&n.clientHeight>=6));
    await p.locator('[data-break=handoff]').waitFor({timeout:18500});
    await btn(p,'Results').click();
    await btn(p,'Home').click();
    await p.locator('.jsq-avatar').click();
    await p.locator('.jsq-av-group').first().locator('button').last().click();
    await p.locator('.jsq-av-group').nth(4).locator('button').nth(3).click();
    await shot(p,'avatar'+width);
    await checkWidth(p);
  }
  await p.close();
  console.log('Lobby / modes / Star Break OK',width);
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
