const fields=['name','category','scene','script','world','cover','visualBlocks','animation'];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function merge(base,local,remote){
 if(equal(base,local))return remote;
 if(plain(base)&&plain(local)&&plain(remote)){let out={...remote};for(let k of Object.keys(local))out[k]=merge(base[k],local[k],remote[k]);return out}
 return local;
}
export function mergeProject(base,local,remote){
 let out={...remote};for(let k of fields){if(k!=='scene'&&k!=='visualBlocks'){if(!equal(base?.[k],local?.[k]))out[k]=merge(base?.[k],local?.[k],remote?.[k]);continue}
  let before=new Map((base?.[k]||[]).map(o=>[o.id,o])),after=new Map((local?.[k]||[]).map(o=>[o.id,o]));
  let list=(remote?.[k]||[]).filter(o=>!before.has(o.id)||after.has(o.id)).map(o=>after.has(o.id)?merge(before.get(o.id),after.get(o.id),o):o);
  let ids=new Set(list.map(o=>o.id));for(let o of after.values())if(!ids.has(o.id)&&!before.has(o.id))list.push(o);
  let oldOrder=[...before.keys()].filter(id=>after.has(id)),newOrder=[...after.keys()].filter(id=>before.has(id));
  if(!equal(oldOrder,newOrder)){let rank=new Map([...after.keys()].map((id,i)=>[id,i]));list.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity))}
  out[k]=list;
 }return out;
}
