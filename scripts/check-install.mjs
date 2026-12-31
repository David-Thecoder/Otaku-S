import {chromium} from 'playwright';
import {createOnlineGateway} from './online-gateway.mjs';
import assert from 'node:assert/strict';

const server=await createOnlineGateway({guestMode:true,staticDir:'web-local',quiet:true});
const browser=await chromium.launch({executablePath:process.env.JSQ_CHROME});
try {
 const p=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(server.url);
 await p.waitForSelector('.jsq-rush');
 const manifest=await p.evaluate(async()=>{
   await navigator.serviceWorker.ready;
   return fetch('/manifest.json').then(r=>r.json());
 });
 assert.equal(manifest.display,'standalone');
 await p.reload();
 await p.waitForSelector('.jsq-rush');
 assert.ok(await p.evaluate(()=>!!navigator.serviceWorker.controller));
 assert.equal(await p.locator('meta[name=jsq-guest-rooms]').count(),1);
 await p.context().setOffline(true);
 await p.reload();
 await p.waitForSelector('.jsq-mode');
 assert.equal(await p.locator('meta[name=jsq-guest-rooms]').count(),0);
 await p.locator('.break-invite').click();
 await p.locator('.break-screen .jsq-primary').click();
 await p.locator('[data-break=ready] .jsq-primary').click();
 await p.locator('.break-options button').first().click();
 await p.waitForSelector('[data-break=decision],[data-break=handoff]');
 assert.deepEqual(errors,[]);
 console.log('Phone offline launch, manifest, service worker, Star Break and local guest marker passed');
}finally{await browser.close();await server.close()}
