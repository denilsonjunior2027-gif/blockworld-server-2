import {mergeProject} from '../src/projectMerge.js';
import {normalizeWorld} from '../src/worldModel.js';
export const canEdit=(p,u)=>!!p&&!!u&&(p.owner===u.id||(p.collaborators||[]).includes(u.id));
export function installCollaboration(app,state,save,need){
 const find=(q,s)=>{let p=state.projects.find(p=>p.id===q.params.id);if(!canEdit(p,q.user)){s.sendStatus(403);return null}return p};
 app.get('/api/collab/:id/members',need,(q,s)=>{let p=find(q,s);if(!p)return;s.json({owner:p.owner,members:(p.collaborators||[]).map(id=>({id,name:state.users.find(u=>u.id===id)?.name||'Conta'}))})});
 app.post('/api/collab/:id/invite',need,(q,s)=>{
  let p=find(q,s);if(!p)return;if(p.owner!==q.user.id)return s.sendStatus(403);
  let u=state.users.find(u=>!u.guest&&u.name.toLowerCase()===String(q.body.name||'').trim().toLowerCase());
  if(!u||u.id===q.user.id)return s.status(400).json({error:'Informe o nome de outra conta cadastrada.'});
  p.collaborators=[...new Set([...(p.collaborators||[]),u.id])];p.collaboration=true;p.revision=(p.revision||0)+1;save();s.json(p);
 });
 app.post('/api/collab/:id/remove',need,(q,s)=>{let p=find(q,s);if(!p)return;if(p.owner!==q.user.id)return s.sendStatus(403);p.collaborators=(p.collaborators||[]).filter(id=>id!==q.body.id);p.revision=(p.revision||0)+1;save();s.json(p)});
 app.get('/api/collab/:id/revision',need,(q,s)=>{let p=find(q,s);if(!p)return;s.json({revision:p.revision||0})});
 app.post('/api/collab/:id/sync',need,(q,s)=>{
  let p=find(q,s);if(!p)return;if(!p.collaboration)return s.status(400).json({error:'Colaboração não ativada.'});
  let {base,project}=q.body;if(!base||!project||base.id!==p.id||project.id!==p.id||!Array.isArray(project.scene)||project.scene.length>500||typeof project.script!=='string'||project.script.length>50000)return s.sendStatus(400);
  let merged=mergeProject(base,project,p);if(!Array.isArray(merged.scene)||merged.scene.length>500)return s.sendStatus(400);
  let before=JSON.stringify(p),oldProject={number:(p.revisions||[]).at(-1)?.number+1||1,date:Date.now(),name:p.name,scene:p.scene,script:p.script,category:p.category,cover:p.cover,world:p.world,visualBlocks:p.visualBlocks||[],animation:p.animation||null};
  for(let k of ['name','category','scene','script','cover','visualBlocks','animation'])if(merged[k]!==undefined)p[k]=merged[k];
  p.world=normalizeWorld(merged.world);if(JSON.stringify(p)!==before){p.revisions??=[];p.revisions.push(oldProject);if(p.revisions.length>100)p.revisions.shift();p.updated=Date.now();p.revision=(p.revision||0)+1;save()}s.json(p);
 });
}
