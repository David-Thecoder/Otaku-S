import {makeInstallable} from './build-installable.mjs';
import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {readdirSync, readFileSync, cpSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

// Standalone offline preview. No Expo CLI, CDN, account, or remote configuration.
// The JSQ_* overrides let the online E2E check (scripts/check-online.mjs) build the same app in
// live mode into a throwaway folder, pointed at the local Supabase-compatible gateway. With no
// overrides the output, bundle and portable Jump-Star-Quiz.html are byte-for-byte the offline preview.
const out=process.env.JSQ_BUILD_DIR||'web-local';
const liveUrl=process.env.JSQ_SUPABASE_URL||'';
const liveKey=process.env.JSQ_SUPABASE_KEY||'';
const defineValue=value=>value?JSON.stringify(value):'undefined';
const liveOrigin=liveUrl?new URL(liveUrl).origin:'';
const connectSrc=["'self'",liveOrigin].filter((value,index,list)=>value&&list.indexOf(value)===index).join(' ');
mkdirSync(out,{recursive:true});
// Drop hashed chunks from previous builds so the folder only contains live assets.
for(const name of readdirSync(out)) if(name.endsWith('.js')) rmSync(resolve(out,name));
const icons='node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons';
cpSync(icons+'/Fonts/Ionicons.ttf',out+'/Ionicons.ttf');
cpSync('public/art',out+'/art',{recursive:true});
cpSync('public/audio',out+'/audio',{recursive:true});
const options={
  entryPoints:{app:'scripts/entry-local.jsx'},outdir:out,bundle:true,format:'esm',splitting:true, external:['/art/*'],
  platform:'browser',target:'es2022',minify:true,jsx:'automatic',loader:{'.js':'jsx'},
  resolveExtensions:['.web.tsx','.web.ts','.web.js','.tsx','.ts','.jsx','.js','.json'],
  alias:{
    'react-native':'react-native-web',
    '@expo/vector-icons/Ionicons':resolve('scripts/icons-local.jsx'),
    '@expo/vector-icons':resolve('scripts/icons-local.jsx'),
    'expo-haptics':resolve('scripts/haptics-local.js'),
    'react-native-url-polyfill/auto':resolve('scripts/browser-native.js'),
  },
  define:{global:'globalThis','process.env.NODE_ENV':'"production"',__DEV__:'false',
          'process.env.EXPO_PUBLIC_SUPABASE_URL':defineValue(liveUrl),'process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY':defineValue(liveKey)},
  logLevel:'info'
};
await build(options);
writeFileSync(out+'/index.html',`<!doctype html><html lang="fr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data:; font-src 'self' data:; connect-src ${connectSrc}; object-src 'none'; base-uri 'none'">
<meta name="theme-color" content="#10101f"><title>Jump Star Quiz</title>
<link rel="icon" href="data:,"><link rel="preload" as="font" href="/Ionicons.ttf" crossorigin>
<link rel="stylesheet" href="/app.css"><style>
@font-face{font-family:Ionicons;src:url('/Ionicons.ttf') format('truetype');font-display:block}
html,body,#root{margin:0;height:100%;overflow:hidden;background:#090a16}#root{display:flex;flex-direction:column}
</style></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`);




// A portable edition for file:// with embedded fonts and art, no sockets.
// Only the default offline build writes it: a live bundle must never overwrite the offline deliverable.
if(out!=='web-local')process.exit(0);
const portable=await build({...options,format:'iife',splitting:false,write:false});
const js=portable.outputFiles.find(f=>f.path.endsWith('app.js')).text.replace(/<\/script/gi,'<\\/script');
const inline=(path,type)=>'data:'+type+';base64,'+readFileSync(out+path).toString('base64');
const types={png:'image/png',webp:'image/webp',woff2:'font/woff2'};
const css=portable.outputFiles.find(f=>f.path.endsWith('app.css')).text
  .replace(/url\(["']?(\/art\/[\w-]+\.(png|webp|woff2))["']?\)/g,
    (_,path,ext)=>'url("'+inline(path,types[ext])+'")');
const music=['city','rush'].map(name=>'<audio id="track-'+name+'" preload="none" src="'+inline('/audio/'+name+'.mp3','audio/mpeg')+'"></audio>').join('');
const hash=createHash('sha256').update(js).digest('base64');
const portableHtml=readFileSync(out+'/index.html','utf8')
  .replace("default-src 'self';","default-src 'none'; script-src 'sha256-"+hash+"';")
  .replace("connect-src 'self'","connect-src 'none'")
  .replace(/<link rel="preload"[^>]*>/,'')
  .replace('/Ionicons.ttf',inline('/Ionicons.ttf','font/ttf'))
  .replace('<link rel="stylesheet" href="/app.css">',()=>'<style>'+css+'</style>')
  .replace('<body>',()=>'<body>'+music)
  .replace('<script type="module" src="/app.js"></script>',()=>'<script>'+js+'</script>');
writeFileSync('Jump-Star-Quiz.html',portableHtml);
makeInstallable(out);

