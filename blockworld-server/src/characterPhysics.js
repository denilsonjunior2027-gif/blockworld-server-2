// Shared by the room simulation and local Studio tests.
const HALF_HEIGHT=.6, RADIUS=.32, STEP=.18;
const samples=[[0,0],[RADIUS,0],[-RADIUS,0],[0,RADIUS],[0,-RADIUS]];
const finite=(v,f)=>Number.isFinite(v)?v:f;

export function makeColliders(objects=[]){
 return objects.filter(o=>o.collidable!==false&&o.kind!=='water').map(o=>{
  let p=o.position||[0,0,0],s=o.scale||[1,1,1],r=o.rotation||[0,0,0];
  let [x,y,z]=[0,1,2].map(i=>finite(r[i],0));
  let half=[0,1,2].map(i=>Math.max(.001,Math.abs(finite(s[i],1))/2));
  return {name:o.name||'',position:[0,1,2].map(i=>finite(p[i],0)),half,reach:Math.hypot(...half)+RADIUS,
   trig:[Math.cos(x),Math.sin(x),Math.cos(y),Math.sin(y),Math.cos(z),Math.sin(z)]};
 });
}

// Transform a world vector into the box's local frame (Three.js XYZ Euler).
function local(v,[cx,sx,cy,sy,cz,sz]){
 let [x,y,z]=v;[y,z]=[cx*y+sx*z,-sx*y+cx*z];
 [x,z]=[cy*x-sy*z,sy*x+cy*z];return [cz*x+sz*y,-sz*x+cz*y,z];
}

function surfaceAt(box,x,z){
 let p=local([x-box.position[0],-box.position[1],z-box.position[2]],box.trig);
 let d=local([0,1,0],box.trig),lo=-Infinity,hi=Infinity;
 for(let i=0;i<3;i++){
  let h=box.half[i];if(Math.abs(d[i])<1e-9){if(Math.abs(p[i])>h+1e-6)return -Infinity;continue}
  let a=(-h-p[i])/d[i],b=(h-p[i])/d[i];if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi+1e-6)return -Infinity;
 }
 return hi;
}

export function supportHeight(boxes,x,z,maxFeet){
 let best=-Infinity;
 for(let box of boxes){if(Math.abs(x-box.position[0])>box.reach||Math.abs(z-box.position[2])>box.reach)continue;
  for(let [dx,dz] of samples){let h=surfaceAt(box,x+dx,z+dz);if(h<=maxFeet+1e-6&&h>best)best=h}
 }
 return best;
}

// Sweep the avatar's footprint along each horizontal axis. Expanding each
// oriented box by the avatar radius and half-height keeps the player outside
// wall faces while still allowing horizontal movement across a box top.
export function moveHorizontal({x,z,y,dx=0,dz=0,boxes=[]}){
 let px=x,pz=z;
 const blocked=(tx,tz)=>boxes.some(box=>{
  if(Math.abs(tx-box.position[0])>box.reach+Math.abs(dx)+RADIUS||Math.abs(tz-box.position[2])>box.reach+Math.abs(dz)+RADIUS)return false;
  let q=local([tx-box.position[0],y-box.position[1],tz-box.position[2]],box.trig);
  return Math.abs(q[0])<box.half[0]+RADIUS-1e-5&&Math.abs(q[1])<box.half[1]+HALF_HEIGHT-1e-5&&Math.abs(q[2])<box.half[2]+RADIUS-1e-5;
 });
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/(RADIUS*.5))),sx=dx/steps,sz=dz/steps;
 for(let i=0;i<steps;i++){
  let nx=px+sx;if(!blocked(nx,pz))px=nx;
  let nz=pz+sz;if(!blocked(px,nz))pz=nz;
 }
 return {x:px,z:pz};
}

export function physicsFloor(boxes){
 return boxes.length?boxes:makeColliders([{position:[0,-.5,0],scale:[200,1,200]}]);
}

export function spawnPosition(spawn,boxes){
 let [x,y,z]=spawn,top=supportHeight(boxes,x,z,y+1.5);
 return [x,Number.isFinite(top)?Math.max(y,top+HALF_HEIGHT+.02):y,z];
}

export function stepVertical({y,velocity=0,x,z,dt,gravity,jump,boxes}){
 let feet=y-HALF_HEIGHT;
 // Sweep from the old feet to the next position so fast falls cannot skip a floor.
 let nearby=supportHeight(boxes,x,z,feet+STEP);
 let grounded=Number.isFinite(nearby)&&Math.abs(feet-nearby)<=STEP;
 if(jump&&grounded&&velocity<=0)velocity=6;
 else if(grounded&&velocity<=0)return {y:nearby+HALF_HEIGHT,velocity:0,grounded:true};
 velocity-=gravity*dt;let next=feet+velocity*dt;
 if(velocity<=0&&Number.isFinite(nearby)&&next<=nearby){return {y:nearby+HALF_HEIGHT,velocity:0,grounded:true}}
 return {y:next+HALF_HEIGHT,velocity,grounded:false};
}
