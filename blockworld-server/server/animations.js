import {randomUUID} from 'node:crypto';
export function installAnimations(app,state,save,need){
 state.animations??=[];
 const readable=(a,u)=>a.visibility==='public'||a.owner===u?.id;
 app.get('/api/animations',(q,s)=>s.json(state.animations.filter(a=>readable(a,q.user)).map(a=>({...a,versions:undefined}))));
 app.get('/api/animations/:id', (q,s)=>{let a=state.animations.find(a=>a.id===q.params.id&&readable(a,q.user));if(!a)return s.sendStatus(404);s.json(a)});
 app.put('/api/animations/:id',need,(q,s)=>{
  let a=state.animations.find(a=>a.id===q.params.id);if(a&&a.owner!==q.user.id)return s.sendStatus(403);
  let p=q.body;if(!['R6','R15'].includes(p.rig)||!Number.isFinite(p.duration)||p.duration<.1||p.duration>120||![12,24,30,60].includes(p.fps)||!p.tracks||typeof p.tracks!=='object'||JSON.stringify(p.tracks).length>1500000)return s.sendStatus(400);
  if(p.audio&&(!/^data:audio\/(mpeg|wav|x-wav|ogg|mp4);base64,/.test(p.audio.src||'')||p.audio.src.length>5000000))return s.status(400).json({error:'Áudio inválido ou muito grande.'});
  if(!a){a={id:q.params.id,owner:q.user.id,versions:[]};state.animations.push(a)}
  let data={name:String(p.name||'Animação').slice(0,80),description:String(p.description||'').slice(0,500),rig:p.rig,duration:p.duration,fps:p.fps,tracks:p.tracks,audio:p.audio||null,visibility:p.visibility==='public'?'public':'private',updated:Date.now()};
  a.versions.push({...data});if(a.versions.length>20)a.versions.shift();Object.assign(a,data);save();s.json(a);
 });
 app.delete('/api/animations/:id',need,(q,s)=>{state.animations=state.animations.filter(a=>!(a.id===q.params.id&&a.owner===q.user.id));save();s.json({ok:true})});
}
