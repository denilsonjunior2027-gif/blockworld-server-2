export const worldDefaults={
 terrain:{size:9,height:2,roughness:.55,color:'#65b666'},
 water:{level:0,size:12,opacity:.65,color:'#399de5'},
 vegetation:{count:12,height:2,color:'#62bb62'},
 lighting:{ambient:2.3,sun:2.5,color:'#fff2df'},
 particles:{enabled:false,count:80,rate:1,color:'#9ce9ff'},
 sound:{enabled:false,frequency:220,volume:.08},
 camera:{mode:'third',fov:48,distance:8},
 collisions:{enabled:true},physics:{gravity:15,speed:4,runSpeed:7},
 animations:{speed:1,spin:0},characters:{color:'#70a8ed',height:1.6},
 npcs:{speed:1,range:3},vehicles:{speed:2,range:5},
 ui:{enabled:false,title:'',subtitle:'',color:'#ffffff'},
 multiplayer:{spawnX:0,spawnY:2,spawnZ:0},
 cutscene:{enabled:false,duration:4,startX:12,startY:8,startZ:12,endX:6,endY:4,endZ:8},
 effects:{fog:false,distance:55,color:'#202b40'},
 materials:{roughness:.8,metalness:0},
 sky:{color:'#202b40',weather:'Limpo'},server:{capacity:9,chat:true},
 atmosphere:{enabled:false,haze:.025,tint:'#a9c9ef'},
 bloom:{enabled:false,strength:.7,radius:.4,threshold:.85},
 depthOfField:{enabled:false,focus:10,aperture:.00015,maxblur:.01},
 sunRays:{enabled:false,strength:.6,x:8,y:18,z:10},
 skybox:{preset:'Gradiente',top:'#4775b5',horizon:'#c1dafa',image:''}
};
export function normalizeWorld(value={}){
 const out={};for(const [key,defaults] of Object.entries(worldDefaults)){
  out[key]={...defaults};let input=value?.[key];if(!input||typeof input!=='object')continue;
  for(const [field,def] of Object.entries(defaults)){
   let v=input[field];if(typeof v===typeof def&&(typeof v!=='number'||Number.isFinite(v)))out[key][field]=typeof v==='string'?(key==='skybox'&&field==='image'?(/^data:image\/(png|jpeg|webp);base64,/.test(v)&&v.length<1200000?v:''):v.slice(0,100)):v;
  }
 }
 out.server.capacity=Math.round(Math.max(1,Math.min(50,out.server.capacity)));
 out.physics.gravity=Math.max(1,Math.min(50,out.physics.gravity));out.physics.speed=Math.max(.5,Math.min(15,out.physics.speed));out.physics.runSpeed=Math.max(.5,Math.min(25,out.physics.runSpeed));
 return out;
}
