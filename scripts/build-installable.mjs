import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

export function makeInstallable(out){
  const html=readFileSync(join(out,'index.html'),'utf8');
  const name='Jump Star Quiz';
  const manifest={
    name,short_name:'Jump Star',lang:'fr',display:'standalone',
    start_url:'./',scope:'./',theme_color:'#10101f',background_color:'#10101f',
    icons:[192,512].map(size=>({src:'./art/star-'+size+'.png',sizes:size+'x'+size,type:'image/png',purpose:'any maskable'}))
  };
  writeFileSync(join(out,'manifest.json'),JSON.stringify(manifest,null,2));
  const page=html.replace('<link rel="icon" href="data:,">','<link rel="manifest" href="./manifest.json"><link rel="apple-touch-icon" href="./art/star-192.png"><link rel="icon" href="./art/star-192.png">')
    .replace('</body>','<script defer src="./install.js"></script></body>');
  writeFileSync(join(out,'index.html'),page);
  writeFileSync(join(out,'install.js'),`if(window.isSecureContext && 'serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }`);
  // Cache the static demo only. All network room data stays on the server.
  const files=readdirSync(out,{recursive:true,withFileTypes:true})
    .filter(item=>item.isFile() && item.name!=='sw.js')
    .map(item=>join(item.parentPath,item.name).slice(out.length+1).replaceAll('\\\\','/'))
    .sort();
  const hash=createHash('sha256');
  for(const path of files)hash.update(path).update(readFileSync(join(out,path)));
  const key='jump-star-offline-'+hash.digest('hex').slice(0,16);
  const worker=readFileSync('scripts/offline-worker.js','utf8');
  writeFileSync(join(out,'sw.js'),'const cacheName='+JSON.stringify(key)+';\nconst assets='+JSON.stringify(files)+';\n'+worker);
}
