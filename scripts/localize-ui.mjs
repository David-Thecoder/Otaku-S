// One-time codemod. Adds explicit translation calls at text presentation boundaries.
import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
const roots=['src/studio','src/screens','src/components'];
for(const root of roots) for(const name of fs.readdirSync(root)) {
  if(!name.endsWith('.tsx')||['HoshiStage.tsx','Hoshi.tsx','Star.tsx','DuelAvatar.tsx'].includes(name))continue;
  const file=path.join(root,name);
  const text=fs.readFileSync(file,'utf8');
  if(text.includes("import {useLocale} from '../i18n/Locale'"))continue;
  const source=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const changes=[];
  let translated=false,components=0;
  const add=(a,b,s)=>changes.push({a,b,s});
  const walk=node=>{
    if(ts.isFunctionDeclaration(node)&&node.name&&/^[A-Z]/.test(node.name.text)&&node.body){
      add(node.body.getStart(source)+1,node.body.getStart(source)+1,'\n  const {t}=useLocale();\n');
      components++;
    }
    if(ts.isJsxText(node)){
      const raw=node.getText(source);const clean=raw.replace(/\s+/g,' ').trim();
      if(clean&&/[A-Za-zÀ-ÿ]/.test(clean)){
        const lead=/^\s/.test(raw)&&!/^\s*\n/.test(raw)?' ':'';
        const tail=/\s$/.test(raw)&&! /\n\s*$/.test(raw)?' ':'';
        add(node.getStart(source),node.end,'{t('+JSON.stringify(lead+clean+tail)+')}');translated=true;
      }
    }
    if(ts.isJsxAttribute(node)&&['label','title','subtitle','placeholder','accessibilityLabel','aria-label','hint'].includes(node.name.getText(source))&&node.initializer&&ts.isStringLiteral(node.initializer)){
      add(node.initializer.getStart(source),node.initializer.end,'{t('+JSON.stringify(node.initializer.text)+')}');translated=true;
    }
    if(ts.isJsxExpression(node)&&node.expression){
      const e=node.expression;
      if(ts.isStringLiteral(e)||ts.isTemplateExpression(e)||ts.isNoSubstitutionTemplateLiteral(e)||ts.isConditionalExpression(e)||
        (ts.isIdentifier(e)&&/label|title|hint|coach|text|explanation|message|sub|status|nextLabel|correct|winner/i.test(e.text))||
        (ts.isPropertyAccessExpression(e)&&/label|title|hint|description|question_text|answer|explanation|shortLabel/.test(e.name.text))){
        add(e.getStart(source),e.end,'t('+e.getText(source)+')');translated=true;
      }
    }
    ts.forEachChild(node,walk);
  };
  walk(source);
  if(!translated||!components)continue;
  // JSX expressions do not overlap their literal descendants. Attributes are distinct.
  const unique=changes.sort((a,b)=>b.a-a.a);
  let result=text;
  let boundary=Infinity;
  for(const edit of unique){
    if(edit.b>boundary)continue;
    result=result.slice(0,edit.a)+edit.s+result.slice(edit.b);
    boundary=edit.a;
  }
  result="import {useLocale} from '../i18n/Locale';\n"+result;
  fs.writeFileSync(file,result);
}
