/* Diagonal cinematic encounter. All rules and damage remain in CombatFX / Game. */
(function(root){'use strict';
const portraitId=id=>/^GR-0(?:0[1-9]|1[0-9]|20)$/.test(id||'');
const pathFor=(card)=>portraitId(card?.id)?`attack-portraits-v102/${card.id}.webp`:null;
const el=(tag,cls,parent,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;if(parent)parent.append(n);return n;};
const cache=new Map();
// All 20 original 1024×1024 image files measured using their alpha channels.
// Fit the visible artwork, not the transparent square around it.
const alphaBounds={"GR-001":[0,22,824,1024],"GR-002":[0,3,802,1024],"GR-003":[0,6,832,1024],"GR-004":[0,9,877,1024],"GR-005":[0,7,922,1024],"GR-006":[0,22,880,1024],"GR-007":[0,54,878,1024],"GR-008":[0,0,758,1024],"GR-009":[0,1,797,1024],"GR-010":[0,42,930,1024],"GR-011":[0,24,869,1024],"GR-012":[0,0,764,1024],"GR-013":[0,16,765,1024],"GR-014":[0,13,673,1024],"GR-015":[0,8,829,1024],"GR-016":[0,38,858,1024],"GR-017":[0,83,874,1024],"GR-018":[0,78,893,1024],"GR-019":[0,19,988,1024],"GR-020":[0,30,1009,1024]};
function layoutPortrait(id,iw,ih,w,h,side,legacy=false){
 const raw=legacy?null:alphaBounds[id],b=raw?[raw[0]*iw/1024,raw[1]*ih/1024,raw[2]*iw/1024,raw[3]*ih/1024]:[0,0,iw,ih];
 const bw=b[2]-b[0],bh=b[3]-b[1],mirror=side==='right';
 let x,y,rw,rh,scale;
 if(side==='solo'){x=w*.035;y=h*.035;rw=w*.93;rh=h*.93;scale=Math.min(rw/bw,rh/bh);}
 else{
  // The diagonal goes from y=.72H to y=.30H. Find the largest
  // possible fully contained rectangle above it, then mirror for the defender.
  const left=w*.025,top=h*.025;let best=null;
  for(let end=.40;end<=.971;end+=.01){
   const width=end*w-left,height=(.72-.42*end-.025)*h-top;
   const fit=Math.min(width/bw,height/bh);
   if(!best||fit>best.scale)best={x:left,y:top,rw:width,rh:height,scale:fit};
  }
  ({x,y,rw,rh,scale}=best);
 }
 let vx=x+(rw-bw*scale)/2,vy=y+(rh-bh*scale)/2;
 if(mirror){vx=w-vx-bw*scale;vy=h-vy-bh*scale;}
 return {left:vx-(mirror?iw-b[2]:b[0])*scale,top:vy-b[1]*scale,width:iw*scale,height:ih*scale,
  visible:[vx,vy,vx+bw*scale,vy+bh*scale]};
}

function load(path){if(!path)return Promise.resolve(null);if(cache.has(path))return cache.get(path);const promise=new Promise(resolve=>{const im=new Image();im.alt='';im.draggable=false;let timer;const finish=value=>{clearTimeout(timer);resolve(value);};timer=setTimeout(()=>finish(null),8000);im.onload=()=>finish(im);im.onerror=()=>finish(null);im.src=path;if(im.complete&&im.naturalWidth)finish(im);}).then(async im=>{if(!im){cache.delete(path);return null;}if(im.decode)await im.decode().catch(()=>{});return im;});cache.set(path,promise);return promise;}
let preloading=false;
function preload(){if(preloading)return;preloading=true;const queue=Array.from({length:20},(_,i)=>pathFor({id:'GR-'+String(i+1).padStart(3,'0')}));async function worker(){while(queue.length)await load(queue.shift());}for(let i=0;i<3;i++)worker();}
async function portrait(card){const src=pathFor(card);if(!src)return null;return await load(src)||await load(src.replace('attack-portraits-v102/','attack-portraits/'));}
async function prepare(attacker,victim,targetKind){
 const solo=targetKind==='wall'||targetKind==='sanctuary';
 const [a,b]=await Promise.all([portrait(attacker),solo?null:portrait(victim),MythAudio.prepareAttack()]);
 return {a,b};
}
async function run({arena,i,owner,attacker,victim,targetKind,wait,quality,reduced,resolve,prepared,stone=false}){
 const solo=targetKind==='wall'||targetKind==='sanctuary';
 if(!portraitId(attacker.id))return false;
 const {a,b}=prepared||await prepare(attacker,victim,targetKind);
 if(!a||(!solo&&!b))return false;
 const aa=a.cloneNode(),bb=b?.cloneNode();
 const scene=el('div','roar-scene'+(solo?' roar-solo':' roar-duel'),arena);scene.style.visibility='hidden';scene.classList.add('roar-synced');if(stone)scene.classList.add('roar-stone');scene.dataset.attacker=attacker.id;scene.dataset.owner=String(i);scene.setAttribute('aria-label',solo?attacker.name+' támadása':attacker.name+' támadja '+victim.name);
 const simple=reduced||quality==='simple';if(simple)scene.classList.add('roar-simple');
 const fits=[];
 function face(side,card,img,role,sideOwner){const f=el('div','roar-fighter '+side,scene);f.dataset.role=role;f.dataset.owner=String(sideOwner);f.setAttribute('aria-label',card.name);img.className='roar-portrait';f.append(img);
 const source=role==='attacker'?a:b;
 const fit=()=>{const w=scene.clientWidth,h=scene.clientHeight;if(!w||!h)return;
  const q=layoutPortrait(card.id,source.naturalWidth,source.naturalHeight,w,h,solo?'solo':side==='roar-right'?'right':'left',!source.src.includes('attack-portraits-v102/'));
  Object.assign(img.style,{left:q.left+'px',top:q.top+'px',width:q.width+'px',height:q.height+'px',right:'auto',bottom:'auto'});
 };
 fits.push(fit);fit();return f;}
 face('roar-left',attacker,aa,'attacker',i);
 if(!solo){face('roar-right',victim,bb,'defender',owner);const line=el('div','roar-divider',scene);line.setAttribute('aria-hidden','true');}
 const resize=()=>fits.forEach(fn=>fn());window.addEventListener('resize',resize);const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;observer?.observe(scene);resize();
 let cue=null;
 try{
  cue=MythAudio.beginAttack();
  if(cue){while(cue.elapsed()<0)await wait(12);}
  scene.style.visibility='visible';
  if(cue){while(cue.elapsed()<cue.duration)await wait(12);}else{await wait(MythAudio.attackDuration);}
  if(solo&&resolve){const result=await resolve();scene.classList.add('roar-impact');const badge=el('div','roar-result',scene);el('div','roar-damage',badge,result.damage?'−'+result.damage+' ÉE':'0 ÉE');el('div','roar-detail',badge,result.destroyed?'Megsemmisült':result.hp==null?'':`Megmaradt: ${result.hp} ÉE`);await wait(simple?500:1250);}
  // Keep the portraits visible until the complete audible cue and output tail finish.
  // No empty red frames: the prepared structure scene is mounted immediately after this cut.
 }finally{cue?.stop();observer?.disconnect();window.removeEventListener('resize',resize);scene.remove();}
 return true;
}
root.WarriorPortraits={run,pathFor,portraitId,preload,prepare,layoutPortrait};
})(globalThis);
