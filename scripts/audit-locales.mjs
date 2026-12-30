import fs from 'node:fs';
import ts from 'typescript';
import {buildSync} from 'esbuild';
const built=buildSync({stdin:{contents:"export {translate} from './src/i18n/Locale';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'node'});
const {translate}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'));
const all=new Set();
for(const dir of ['src/screens','src/studio','src/components']){
 for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.tsx'))){
 const src=ts.createSourceFile(file,fs.readFileSync(dir+'/'+file,'utf8'),99,true,ts.ScriptKind.TSX);
 const visit=n=>{
  if(ts.isCallExpression(n)&&n.expression.getText(src)==='t') {
    const strings=s=>{if(ts.isStringLiteral(s)&&/[À-ÿ]|\b(le|les|des|une|ton|tes|pour|sur|avec|du|de|la|en|un)\b/i.test(s.text))all.add(s.text);ts.forEachChild(s,strings)};
    n.arguments.forEach(strings);
  }
  ts.forEachChild(n,visit);
 };
 visit(src);
 }
}
console.log([...all].filter(s=>translate(s,'en')===s).sort().join('\n'));
