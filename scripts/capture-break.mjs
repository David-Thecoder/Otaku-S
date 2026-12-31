// Record a real playthrough in portrait. The actions select the correct options from the packaged deck.
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {buildSync} from 'esbuild';
const mod=buildSync({stdin:{contents:"export {library} from './src/features/arcade/library';export {translate} from './src/i18n/Locale';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm'});
const {library,translate}=await import('data:text/javascript;base64,'+Buffer.from(mod.outputFiles[0].contents).toString('base64'));
const browser=await chromium.launch({executablePath:process.env.JSQ_CHROME||undefined});
try{
 const viewport={width:414,height:736};
 const page=await browser.newPage({viewport,recordVideo:{dir:'node_modules/.cache/star-preview',size:viewport}});
 const video=page.video();
 page.setDefaultTimeout(5000);
 await page.goto(pathToFileURL('Jump-Star-Quiz.html').href);
 await page.locator('.jsq-rush').waitFor();
 await page.getByLabel('Langue du jeu').selectOption('en');
 await page.waitForTimeout(1100);
 await page.getByRole('button',{name:'Play',exact:true}).click();
 await page.waitForTimeout(1050);
 await page.locator('.break-invite').click();
 await page.locator('.break-names input').fill('Aki');
 await page.waitForTimeout(730);
 await page.locator('.break-screen .jsq-primary').click();
 await page.waitForTimeout(900);
 await page.locator('[data-break=ready] .jsq-primary').click();
 for(let i=0;i<6;i++){
   const prompt=await page.locator('.break-screen h2').last().innerText();
   const card=library.find(c=>translate(c.question_text,'en')===prompt);
   await page.waitForTimeout(1150);
   await page.locator('.break-options button').nth('ABCD'.indexOf(card.correct_option)).click();
   await page.waitForTimeout(1030);
   if(i<5)await page.locator('.break-risk').click();
 }
 await page.locator('[data-break=decision] .jsq-primary').click();
 await page.waitForTimeout(750);
 await page.locator('[data-break=handoff] .jsq-primary').click();
 await page.locator('[data-break=finished]').waitFor();
 await page.waitForTimeout(1800);
 await page.close();
 await video.saveAs('docs/Star-Break.webm');
 await video.delete();
}finally{await browser.close()}
