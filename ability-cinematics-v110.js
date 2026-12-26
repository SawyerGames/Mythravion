/* Fullscreen proportional cover; each warrior has an individually inspected face focal point. */
(function(root){'use strict';
const asset=id=>/^EG-0(?:0[1-9]|1[0-9]|20)$/.test(id)?'egypt-v110/cards/'+id+'.webp':/^NO-0(0[1-9]|1[0-9]|20)$/.test(id)?'norse-v109/cards/'+id+'.webp':/^GR-0(0[1-9]|1[0-9]|20)$/.test(id)?'abilities-v101/'+id+'.webp':null;
const el=(tag,cls,parent)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(parent)parent.append(n);return n};
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const queued=new Set(),warmQueue=[];let warming=0;
function drain(){
 while(warming<3&&warmQueue.length){
  const path=warmQueue.shift(),im=new Image();warming++;
  let done=false;const finish=()=>{if(done)return;done=true;warming--;drain()};
  im.onload=finish;im.onerror=finish;im.fetchPriority='low';im.src=path;if(im.complete)finish();
 }
}
function preload(ids=Array.from({length:20},(_,i)=>'GR-'+String(i+1).padStart(3,'0'))){
 // Warm both states ahead of the first frame, even on an enemy turn.
 for(const icon of ['BTN_ABILITY','ABILITY_USED'])root.AssetReady?.warm('battlefield-v08/'+icon+'.webp');
 for(const id of ids){const path=asset(id);if(path&&!queued.has(path)){queued.add(path);warmQueue.push(path)}}drain();
}
async function load(id){
 const path=asset(id);if(!path)return null;
 const img=new Image();img.className='ability-art';img.alt='';img.fetchPriority='high';img.draggable=false;img.src=path;
 let timer;
 try{
  const ok=await Promise.race([img.decode().then(()=>true,()=>false),new Promise(r=>{timer=setTimeout(()=>r(false),2200)})]);
  return ok||img.complete&&img.naturalWidth>0?img:null;
 }catch{return img.complete&&img.naturalWidth>0?img:null}
 finally{clearTimeout(timer)}
}
function clear(){document.getElementById('ability-cinematic')?.remove();document.body.classList.remove('ability-cinematic-open')}
function mount(owner){
 clear();const n=el('section','ability-cinematic '+(owner===0?'own-ability':'enemy-ability'),document.body);
 n.id='ability-cinematic';n.setAttribute('aria-label','Különleges képesség');document.body.classList.add('ability-cinematic-open');return n;
}
function fog(parent){
 const n=el('div','ability-fog',parent);n.setAttribute('aria-hidden','true');el('i','ability-fog-left',n);el('i','ability-fog-right',n);return n;
}
// Normalized source-image face center (GR-001…020).
const focus=[[.56,.205],[.45,.27],[.54,.125],[.5,.25],[.52,.25],[.44,.13],[.52,.16],[.38,.23],[.7,.19],[.67,.18],[.42,.17],[.49,.16],[.57,.26],[.24,.25],[.49,.24],[.51,.13],[.45,.30],[.25,.46],[.43,.25],[.43,.18]];
function coverPosition(iw,ih,w,h,point){
 const scale=Math.max(w/iw,h/ih),sw=iw*scale,sh=ih*scale;
 const pos=(length,screen,center)=>length-screen<.01?50:Math.max(0,Math.min(100,(center*length-screen/2)/(length-screen)*100));
 return [pos(sw,w,point[0]),pos(sh,h,point[1])];
}
function positionArt(scene,img){
 if(scene.classList.contains('north-scene'))return;
 const id=img.src.match(/GR-(\d+)\.webp/i),point=focus[Number(id?.[1])-1]||[.5,.25];
 if(!img.naturalWidth||!img.naturalHeight)return;
 const [x,y]=coverPosition(img.naturalWidth,img.naturalHeight,scene.clientWidth||innerWidth,scene.clientHeight||innerHeight,point);
 img.style.objectPosition=x+'% '+y+'%';
}
function addSignal(scene,mode){
 const recurring=mode==='continuous';
 if(!recurring&&mode!=='active_once'&&mode!=='automatic_once')return;
 const mark=el('span','ability-signal',scene);
 mark.dataset.from=recurring?'passive':'ready';
 mark.dataset.to=recurring?'ready':'used';
 mark.setAttribute('aria-hidden','true');
 mark.setAttribute('inert','');
 el('span','ability-signal-lit',mark);
}
async function artwork(parent,img,wait,alt,mode){
 const duration=reduced()?2000:2600;
 const scene=el('div','ability-art-scene',parent);scene.style.setProperty('--ability-time',duration+'ms');
 const bg=el('div','ability-art-backdrop',scene);bg.style.backgroundImage='url("'+img.src+'")';
 if(img.src.includes('norse-v109/')||img.src.includes('egypt-v110/')){
  scene.classList.add('north-scene');
  const caption=el('div','north-caption',scene),[name,...rest]=(alt||'').split(' – ');
  el('strong','',caption).textContent=name;
  el('span','',caption).textContent=rest.join(' – ');
 }
 img.alt=alt||'Különleges képesség';scene.append(img);const resize=()=>positionArt(scene,img);resize();window.addEventListener('resize',resize);fog(scene);el('div','ability-vignette',scene);
 addSignal(scene,mode);
 // The exact same sound path as playing an instant relic, respecting sound settings.
 root.MythAudio.play('relic');
 try{await wait(duration)}finally{window.removeEventListener('resize',resize);scene.remove()}
}
async function show(cue,{wait,alt,mode}){
 if(!cue)return false;
 const img=await load(cue.id);if(!img)return false;
 const n=mount(cue.owner);
 try{await artwork(n,img,wait,alt,mode);return true}finally{clear()}
}
function partition(){
 const grid=[],pieces=[];const rows=3,cols=3;
 for(let y=0;y<=rows;y++){grid[y]=[];for(let x=0;x<=cols;x++)grid[y][x]=[x===0?0:x===cols?100:100*x/cols+((x*17+y*13)%11-5),y===0?0:y===rows?100:100*y/rows+((x*11+y*7)%13-6)]}
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)for(const poly of [[grid[y][x],grid[y][x+1],grid[y+1][x+1]],[grid[y][x],grid[y+1][x+1],grid[y+1][x]]]){
  const cx=poly.reduce((sum,p)=>sum+p[0],0)/3,cy=poly.reduce((sum,p)=>sum+p[1],0)/3;
  const dx=(cx-50)*2.7+(x%2?12:-12),dy=(cy-50)*2.1+(y%2?20:-20);
  pieces.push({clip:'polygon('+poly.map(p=>p[0]+'% '+p[1]+'%').join(',')+')',dx,dy,rot:((x+y)%2?1:-1)*(14+(x+y)*6)});
 }
 return pieces;
}
async function decodeCard(face){if(root.AssetReady)return root.AssetReady.group(face);const img=face.querySelector('img');if(img?.decode){let t;try{await Promise.race([img.decode().catch(()=>{}),new Promise(r=>{t=setTimeout(r,600)})])}finally{clearTimeout(t)}}}
async function revive(event,{wait,renderCard,alt,mode}){
 if(!event||MythTeams.rule(event.id)!=='GR-013'||event.after?.hp!==1)return false;
 // Load both card faces and the effect image before any visible fracture.
 const before=renderCard(event.before),after=renderCard(event.after);
 const [img]=await Promise.all([load(event.id),decodeCard(before),decodeCard(after)]);
 const n=mount(event.owner),scene=el('div','ability-revive-scene',n),mist=fog(scene);
 const card=el('div','ability-revive-card',scene),whole=el('div','revive-whole',card);whole.append(before);
 const pieces=[],simple=reduced();
 try{
  if(!simple){
   for(const p of partition()){
    const shard=el('div','revive-shard',card);shard.style.clipPath=p.clip;shard.style.setProperty('--dx',p.dx+'px');shard.style.setProperty('--dy',p.dy+'px');shard.style.setProperty('--spin',p.rot+'deg');shard.append(before.cloneNode(true));pieces.push(shard);
   }
   whole.style.visibility='hidden';card.classList.add('revive-scatter');root.MythAudio.play('shatter');await wait(480);
  }else await wait(200);
  scene.hidden=true;
  if(img)await artwork(n,img,wait,alt,mode);else{root.MythAudio.play('relic');await wait(2000)}
  // Reuse the exact same polygons and transforms. Each shard now carries the real new stats.
  whole.replaceChildren(after);for(const shard of pieces)shard.replaceChildren(after.cloneNode(true));
  scene.hidden=false;
  if(!simple){
   card.classList.remove('revive-scatter');card.classList.add('revive-rejoin');await wait(1500);
   pieces.forEach(x=>x.remove());
  }
  whole.style.visibility='visible';
  const hp=el('div','revive-hp',scene);hp.textContent='1 ÉE';root.MythAudio.play('release');await wait(1000);
  return true;
 }finally{clear()}
}
root.AbilityFX={preload,show,revive,clear,coverPosition};
})(globalThis);
