import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
const db=new DatabaseSync(path.join(process.env.BLOCKWORLD_DATA||'data','blockworld.sqlite'));
let row=db.prepare('SELECT data FROM state WHERE id=1').get();if(!row)throw Error('Banco vazio.');
let s=JSON.parse(row.data),[action,id]=process.argv.slice(2);
if(action==='list'){console.log(JSON.stringify((s.items||[]).filter(i=>i.status==='pending').map(({id,name,category,owner,description,tags})=>({id,name,category,owner,description,tags})),null,2))}
else if(action==='inspect'){let i=s.items?.find(i=>i.id===id);if(!i)throw Error('Item não encontrado.');let dir=path.resolve('review-items',i.id);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'preview.png'),Buffer.from(i.preview.split(',')[1],'base64'));if(i.type==='model'||i.type==='texture')fs.writeFileSync(path.join(dir,i.type==='model'?'modelo.glb':'textura.png'),Buffer.from(i.file.split(',')[1],'base64'));else fs.writeFileSync(path.join(dir,'animacao.json'),i.file);console.log(dir)}
else if(['approve','reject'].includes(action)){let i=s.items?.find(i=>i.id===id&&i.status==='pending');if(!i)throw Error('Item pendente não encontrado.');i.status=action==='approve'?'approved':'rejected';i.reviewed=Date.now();db.prepare('UPDATE state SET data=? WHERE id=1').run(JSON.stringify(s));console.log(i.name,i.status)}
else console.log('Uso: node server/review.js list | approve ID | reject ID');
db.close();
