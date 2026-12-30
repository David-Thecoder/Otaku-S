import fs from 'node:fs';import ts from 'typescript';
for(const dir of ['src/studio','src/components','src/screens'])for(const file of fs.readdirSync(dir).filter(s=>s.endsWith('.tsx'))){
 const path=dir+'/'+file;let text=fs.readFileSync(path,'utf8');const edits=[];
 const source=ts.createSourceFile(file,text,99,true,ts.ScriptKind.TSX);
 const visit=node=>{
  if(ts.isJsxAttribute(node)&&['className','style','color','bg','border','icon','name','mood','pose','key','accent','tone','size'].includes(node.name.getText(source))&&node.initializer&&ts.isJsxExpression(node.initializer)){
   const expr=node.initializer.expression;
   if(expr&&ts.isCallExpression(expr)&&expr.expression.getText(source)==='t'&&expr.arguments.length===1)edits.push({a:expr.getStart(source),b:expr.end,value:expr.arguments[0].getText(source)});
  }
  ts.forEachChild(node,visit);
 };
 visit(source);for(const e of edits.sort((a,b)=>b.a-a.a))text=text.slice(0,e.a)+e.value+text.slice(e.b);
 if(edits.length)fs.writeFileSync(path,text);
}
