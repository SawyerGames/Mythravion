/* Diagonal cinematic encounter. All rules and damage remain in CombatFX / Game. */
(function(root){'use strict';
const portraitId=id=>/^(?:GR|NO|EG)-0(?:0[1-9]|1[0-9]|20)$/.test(id||'');
const pathFor=(card)=>portraitId(card?.id)?card.id.startsWith('EG-')?`egypt-v110/cards/${card.id}.webp`:card.id.startsWith('NO-')?`norse-v109/portraits/${card.id}.webp`:`attack-portraits-v102/${card.id}.webp`:null;
const el=(tag,cls,parent,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;if(parent)parent.append(n);return n;};
const cache=new Map();
// All 20 original 1024×1024 image files measured using their alpha channels.
// Fit the visible artwork, not the transparent square around it.
const alphaBounds={"GR-001":[0,22,824,1024],"GR-002":[0,3,802,1024],"GR-003":[0,6,832,1024],"GR-004":[0,9,877,1024],"GR-005":[0,7,922,1024],"GR-006":[0,22,880,1024],"GR-007":[0,54,878,1024],"GR-008":[0,0,758,1024],"GR-009":[0,1,797,1024],"GR-010":[0,42,930,1024],"GR-011":[0,24,869,1024],"GR-012":[0,0,764,1024],"GR-013":[0,16,765,1024],"GR-014":[0,13,673,1024],"GR-015":[0,8,829,1024],"GR-016":[0,38,858,1024],"GR-017":[0,83,874,1024],"GR-018":[0,78,893,1024],"GR-019":[0,19,988,1024],"GR-020":[0,30,1009,1024]};
// Focal points measured on each original portrait in a 256-unit reference square.
// The iris anchors the composition. Hair and the back of the head can extend
// beyond the outer screen edge, but the nose, mouth and chin stay in frame.
Object.assign(alphaBounds,{"NO-001": [0, 5, 715, 1024], "NO-002": [0, 0, 722, 1024], "NO-003": [0, 19, 727, 1024], "NO-004": [0, 42, 776, 1024], "NO-005": [0, 14, 771, 1024], "NO-006": [0, 30, 809, 1024], "NO-007": [0, 0, 753, 1024], "NO-008": [0, 4, 753, 1024], "NO-009": [0, 66, 786, 1024], "NO-010": [0, 27, 828, 1024], "NO-011": [0, 22, 829, 1024], "NO-012": [0, 27, 830, 1024], "NO-013": [0, 15, 841, 1024], "NO-014": [0, 46, 816, 1024], "NO-015": [0, 7, 766, 1024], "NO-016": [0, 29, 745, 1024], "NO-017": [0, 28, 818, 1024], "NO-018": [0, 10, 839, 1024], "NO-019": [0, 35, 700, 1024], "NO-020": [0, 43, 724, 1024]});
const northEyes=[[136,90],[151,92],[118,94],[130,81],[167,81],[162,97],[156,82],[157,98],[175,83],[161,85],[160,104],[161,91],[158,95],[168,102],[158,93],[142,106],[144,83],[142,83],[145,100],[146,106]];
const eyes=[
 [167,79],[176,89],[151,70],[142,107],[144,81],
 [160,90],[151,93],[142,88],[149,108],[157,96],
 [160,80],[146,88],[159,75],[139,70],[175,84],
 [182,87],[189,93],[189,91],[188,94],[179,92]
];
function seam(w,h){const slope=Math.min(.32,.30*h/w);return {left:h/2+slope*w/2,right:h/2-slope*w/2,slope};}
function layoutPortrait(id,iw,ih,w,h,side,legacy=false){
 const raw=legacy?null:alphaBounds[id],b=raw?[raw[0]*iw/1024,raw[1]*ih/1024,raw[2]*iw/1024,raw[3]*ih/1024]:[0,0,iw,ih];
 const bw=b[2]-b[0],bh=b[3]-b[1],mirror=side==='right',line=seam(w,h);
 const anchor=raw&&(id.startsWith('NO-')?northEyes:eyes)[Number(id.slice(-3))-1];
 const ex=anchor?anchor[0]*iw/256-b[0]:bw*.72;
 let vx,vy,scale;
 const ey=anchor?anchor[1]*ih/256-b[1]:bh*.32;
 if(side==='solo'){
  scale=Math.min(.90*h/bh,1.91*w/iw,.585*h/(bh-ey));
  const focus=Math.min(.66*w,Math.max(.54*w,.963*w-(bw-ex)*scale));
  vx=Math.min(0,focus-ex*scale);vy=h-bh*scale;
 }else{
  const height=mirror?h-line.right:line.left;
  scale=Math.min((height-(mirror?8:6))/bh,1.37*w/iw);
  scale=Math.max(scale,Math.min(height*.80/bh,w/iw));
  const mid=Math.min(.405*w,Math.max(.32*w,.76*w-(bw-ex)*scale));
  const outer=Math.min(0,mid-ex*scale);
  vx=mirror?w-bw*scale-outer:outer;
  vy=mirror?h-bh*scale:line.left+2-bh*scale;
 }
 return {left:vx-(mirror?iw-b[2]:b[0])*scale,top:vy-b[1]*scale,width:iw*scale,height:ih*scale,visible:[vx,vy,vx+bw*scale,vy+bh*scale],seam:line};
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
 if(card.id.startsWith('EG-')){
  f.classList.add('egypt-fighter');
  // Eye positions in the supplied card art at a reference width of 200.
  // Align each face independently, with the two warriors looking inward.
  const eyesEgypt=[
   [103,26,-1],[111,16,1],[101,32,1],[100,34,1],[107,31,1],
   [95,37,1],[98,28,1],[95,39,1],[99,20,1],[99,27,1],
   [103,42,1],[101,38,1],[98,31,1],[98,60,-1],[89,32,-1],
   [90,33,-1],[98,28,1],[99,38,-1],[90,37,-1],[99,42,-1]
  ];
  const [eyeX,eyeY,direction]=eyesEgypt[Number(card.id.slice(-3))-1];
  const below=side==='roar-right',flip=solo?1:below?-direction:direction;
  img.style.setProperty('--mirror',String(flip));
  const fit=()=>{const h=scene.clientHeight,w=scene.clientWidth;
   if(!w||!h)return;
   const line=seam(w,h);
   scene.style.setProperty('--roar-seam-left',line.left/h*100+'%');scene.style.setProperty('--roar-seam-right',line.right/h*100+'%');
   const width=Math.max(w*2.28,Math.min(w*3.4,h*1.49),h*(solo?1.54:1.04));
   const mid=solo?.50:below?.64:.36;
   const y=Math.min(h*(solo?.26:below?.704:.19)-width*eyeY/200,(below?line.left:0)-width*.004);
   const x=w*mid-width*(flip===1?eyeX:200-eyeX)/200;
   Object.assign(img.style,{width:width+'px',height:(width*4/3)+'px',top:y+'px',left:x+'px',right:'auto',bottom:'auto'});
  };
  fits.push(fit);fit();return f;
 }

 const fit=()=>{const w=scene.clientWidth,h=scene.clientHeight;if(!w||!h)return;
  const line=seam(w,h);scene.style.setProperty('--roar-seam-left',line.left/h*100+'%');scene.style.setProperty('--roar-seam-right',line.right/h*100+'%');
  const q=layoutPortrait(card.id,source.naturalWidth,source.naturalHeight,w,h,solo?'solo':side==='roar-right'?'right':'left',!source.src.includes('attack-portraits-v102/')&&!source.src.includes('norse-v109/portraits/'));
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
root.WarriorPortraits={run,pathFor,portraitId,preload,prepare,layoutPortrait,seam};
})(globalThis);
