/* One source of truth for battlefield and impact artwork. */
(function(root){'use strict';
 const team=owner=>globalThis.MythSide?.(owner)??(owner===0?'GREEN':'RED');
 const state=hp=>hp<=0?'DESTROYED':hp<=25?'HEAVY':hp<50?'DAMAGED':'FULL';
 const faction=owner=>globalThis.MythFaction?.(owner);
 const temples={NO:'north-temples-v110/',EG:'egypt-v110/temples/'};
 const path=(owner,hp)=>(temples[faction(owner)]||'temples-v102/TEMPLE_')+state(hp)+'_'+team(owner)+'.webp';
 const wall=(owner,hp)=>(faction(owner)==='EG'?'egypt-v110/walls/':faction(owner)==='NO'?'norse-v109/walls/':'battlefield-v08/WALL_')+(hp>10?'FULL':hp>5?'DAMAGED':'DESTROYED')+'_'+team(owner)+'.webp';
 const cache=new Map();
 function image(src){
  if(cache.has(src))return cache.get(src);
  const im=new Image();im.alt='';im.draggable=false;
  const promise=new Promise((resolve,reject)=>{im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Hiányzó grafika: '+src));im.src=src;if(im.complete&&im.naturalWidth)resolve(im);}).then(async im=>{if(im.decode)await im.decode().catch(()=>{});return im;}).catch(e=>{cache.delete(src);throw e});
  cache.set(src,promise);return promise;
 }
 const paths=(owner,kind)=>kind==='sanctuary'?[50,49,25,0].map(hp=>path(owner,hp)):[15,10,5].map(hp=>wall(owner,hp));
 function prepare(owner,kind){return Promise.all(paths(owner,kind).map(image));}
 function preload(){for(const owner of [0,1])for(const kind of ['wall','sanctuary'])prepare(owner,kind).catch(console.warn);}
 root.SanctuaryArt={state,path,wall,image,prepare,preload};
})(globalThis);
