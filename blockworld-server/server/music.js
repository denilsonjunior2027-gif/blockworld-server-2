import fs from 'node:fs';
import path from 'node:path';

const LIMIT=7*1024*1024;
const formats={
 'audio/mpeg':'mp3','audio/mp3':'mp3','audio/wav':'wav','audio/x-wav':'wav',
 'audio/ogg':'ogg','audio/webm':'webm','audio/mp4':'m4a','audio/aac':'aac'
};
const safeTrack=t=>({id:t.id,name:t.name,artist:t.artist,album:t.album||'',cover:t.cover||'',duration:Number(t.duration)||0,owner:t.owner,creator:t.creator,public:!!t.public,createdAt:t.createdAt,source:'/api/music/tracks/'+encodeURIComponent(t.id)+'/audio'});

export function installMusic(app,state,save,need,isPlatformOwner,makeId,dataDir){
 for(const key of ['musicTracks','musicPlaylists','musicFavorites','musicHistory'])if(!Array.isArray(state[key]))state[key]=[];
 const audioDir=path.join(dataDir,'music-audio');fs.mkdirSync(audioDir,{recursive:true});
 const canRead=(track,user)=>!!track&&(track.public||track.owner===user?.id||isPlatformOwner(user));
 const trackById=id=>state.musicTracks.find(t=>t.id===id);
 const playlistById=(id,user)=>state.musicPlaylists.find(p=>p.id===id&&p.owner===user?.id);
 app.get('/api/music/library',need,(req,res)=>{
  const visible=state.musicTracks.filter(t=>canRead(t,req.user)).map(safeTrack);
  const favorites=state.musicFavorites.filter(x=>x.owner===req.user.id).map(x=>x.track);
  const recent=state.musicHistory.filter(x=>x.owner===req.user.id).sort((a,b)=>b.date-a.date).slice(0,50).map(x=>x.track);
  const playlists=state.musicPlaylists.filter(x=>x.owner===req.user.id).map(p=>({...p,tracks:p.tracks.filter(id=>visible.some(t=>t.id===id))}));
  res.set('Cache-Control','no-store').json({tracks:visible,favorites,recent,playlists,admin:isPlatformOwner(req.user)});
 });
 app.post('/api/music/tracks',need,(req,res)=>{
  const {name,artist,album='',cover='',audioData,rightsConfirmed,makePublic}=req.body||{};
  if(rightsConfirmed!==true)return res.status(400).json({error:'Confirme que você tem autorização para usar este áudio.'});
  if(typeof name!=='string'||!name.trim()||name.length>100||typeof artist!=='string'||!artist.trim()||artist.length>100)return res.status(400).json({error:'Informe o nome da faixa e o artista.'});
  if(typeof audioData!=='string')return res.status(400).json({error:'Escolha um arquivo de áudio permitido.'});
  const match=audioData.match(/^data:(audio\/(?:mpeg|mp3|wav|x-wav|ogg|webm|mp4|aac));base64,([A-Za-z0-9+/=]+)$/i);
  if(!match)return res.status(415).json({error:'Formato aceito: MP3, WAV, OGG, WebM, M4A ou AAC.'});
  const mime=match[1].toLowerCase(),ext=formats[mime],bytes=Buffer.from(match[2],'base64');
  if(!ext||!bytes.length||bytes.length>LIMIT)return res.status(413).json({error:'O áudio precisa ter no máximo 8 MB.'});
  const id=makeId(),file=path.join(audioDir,id+'.'+ext);
  try{fs.writeFileSync(file,bytes,{flag:'wx'})}catch{return res.status(500).json({error:'Não foi possível salvar o arquivo de áudio.'})}
  const publicTrack=!!makePublic&&isPlatformOwner(req.user);
  const track={id,name:name.trim(),artist:artist.trim(),album:typeof album==='string'?album.trim().slice(0,100):'',cover:typeof cover==='string'&&/^data:image\/(?:png|jpeg|webp);base64,/.test(cover)&&cover.length<1_500_000?cover:'',owner:req.user.id,creator:req.user.displayName||req.user.name,public:publicTrack,createdAt:Date.now(),file,mime};
  state.musicTracks.push(track);save();res.status(201).json(safeTrack(track));
 });
 app.get('/api/music/tracks/:id/audio',need,(req,res)=>{
  const track=trackById(req.params.id);if(!canRead(track,req.user))return res.sendStatus(404);
  if(!track.file||!fs.existsSync(track.file))return res.status(410).json({error:'O arquivo de áudio não está disponível.'});
  res.set({'Content-Type':track.mime||'application/octet-stream','Cache-Control':track.public?'public, max-age=3600':'private, no-store','X-Content-Type-Options':'nosniff'});
  res.sendFile(track.file,{dotfiles:'deny'},err=>{if(err&&!res.headersSent)res.sendStatus(404)});
 });
 app.delete('/api/music/tracks/:id',need,(req,res)=>{
  const i=state.musicTracks.findIndex(t=>t.id===req.params.id&&(t.owner===req.user.id||isPlatformOwner(req.user)));if(i<0)return res.sendStatus(404);
  const [track]=state.musicTracks.splice(i,1);state.musicFavorites=state.musicFavorites.filter(x=>x.track!==track.id);state.musicHistory=state.musicHistory.filter(x=>x.track!==track.id);for(const p of state.musicPlaylists)p.tracks=p.tracks.filter(id=>id!==track.id);if(track.file)fs.rmSync(track.file,{force:true});save();res.json({ok:true});
 });
 app.post('/api/music/favorites/:id',need,(req,res)=>{
  const t=trackById(req.params.id);if(!canRead(t,req.user))return res.sendStatus(404);
  const exists=state.musicFavorites.some(x=>x.owner===req.user.id&&x.track===t.id);
  state.musicFavorites=state.musicFavorites.filter(x=>x.owner!==req.user.id||x.track!==t.id);if(!exists)state.musicFavorites.push({owner:req.user.id,track:t.id,date:Date.now()});save();res.json({favorite:!exists});
 });
 app.post('/api/music/history/:id',need,(req,res)=>{
  const t=trackById(req.params.id);if(!canRead(t,req.user))return res.sendStatus(404);
  state.musicHistory=state.musicHistory.filter(x=>x.owner!==req.user.id||x.track!==t.id);state.musicHistory.push({owner:req.user.id,track:t.id,date:Date.now()});state.musicHistory=state.musicHistory.filter(x=>x.date>Date.now()-90*86400000);save();res.json({ok:true});
 });
 app.post('/api/music/playlists',need,(req,res)=>{
  const name=String(req.body?.name||'').trim(),description=String(req.body?.description||'').trim();if(!name||name.length>60||description.length>240)return res.status(400).json({error:'Informe um nome de playlist (até 60 caracteres) e descrição curta.'});
  if(state.musicPlaylists.filter(x=>x.owner===req.user.id).length>=100)return res.status(400).json({error:'Limite de 100 playlists atingido.'});
  const p={id:makeId(),owner:req.user.id,name,description,tracks:[],createdAt:Date.now()};state.musicPlaylists.push(p);save();res.status(201).json(p);
 });
 app.patch('/api/music/playlists/:id',need,(req,res)=>{
  const p=playlistById(req.params.id,req.user);if(!p)return res.sendStatus(404);const name=String(req.body?.name??p.name).trim(),description=String(req.body?.description??p.description).trim();if(!name||name.length>60||description.length>240)return res.status(400).json({error:'Confira o nome e a descrição da playlist.'});p.name=name;p.description=description;save();res.json(p);
 });
 app.delete('/api/music/playlists/:id',need,(req,res)=>{const i=state.musicPlaylists.findIndex(x=>x.id===req.params.id&&x.owner===req.user.id);if(i<0)return res.sendStatus(404);state.musicPlaylists.splice(i,1);save();res.json({ok:true})});
 app.post('/api/music/playlists/:id/tracks',need,(req,res)=>{
  const p=playlistById(req.params.id,req.user),t=trackById(req.body?.trackId);if(!p)return res.sendStatus(404);if(!canRead(t,req.user))return res.status(404).json({error:'Faixa não encontrada.'});if(!p.tracks.includes(t.id)){if(p.tracks.length>=500)return res.status(400).json({error:'A playlist atingiu o limite de 500 faixas.'});p.tracks.push(t.id);save()}res.json(p);
 });
 app.delete('/api/music/playlists/:id/tracks/:trackId',need,(req,res)=>{const p=playlistById(req.params.id,req.user);if(!p)return res.sendStatus(404);p.tracks=p.tracks.filter(id=>id!==req.params.trackId);save();res.json(p)});
 app.post('/api/music/admin/:id/public',need,(req,res)=>{
  if(!isPlatformOwner(req.user))return res.sendStatus(403);const t=trackById(req.params.id);if(!t)return res.sendStatus(404);t.public=req.body?.public===true;t.reviewedAt=Date.now();save();res.json(safeTrack(t));
 });
}
