/* Diagonal cinematic encounter. All rules and damage remain in CombatFX / Game. */
(function(root){'use strict';
const portraitId=id=>/^GR-0(?:0[1-9]|1[0-9]|20)$/.test(id||'');
const pathFor=(card)=>portraitId(card?.id)?`attack-portraits-v102/${card.id}.webp`:null;
const el=(tag,cls,parent,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;if(parent)parent.append(n);return n;};
const cache=new Map();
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
 function face(side,card,img,role,sideOwner){const f=el('div','roar-fighter '+side,scene);f.dataset.role=role;f.dataset.owner=String(sideOwner);f.setAttribute('aria-label',card.name);img.className='roar-portrait';f.append(img);return f;}
 face('roar-left',attacker,aa,'attacker',i);
 if(!solo){face('roar-right',victim,bb,'defender',owner);const line=el('div','roar-divider',scene);line.setAttribute('aria-hidden','true');}
 let cue=null;
 try{
  cue=MythAudio.beginAttack();
  if(cue){while(cue.elapsed()<0)await wait(12);}
  scene.style.visibility='visible';
  if(cue){while(cue.elapsed()<cue.duration)await wait(12);}else{await wait(MythAudio.attackDuration);}
  if(solo&&resolve){const result=await resolve();scene.classList.add('roar-impact');const badge=el('div','roar-result',scene);el('div','roar-damage',badge,result.damage?'−'+result.damage+' ÉE':'0 ÉE');el('div','roar-detail',badge,result.destroyed?'Megsemmisült':result.hp==null?'':`Megmaradt: ${result.hp} ÉE`);await wait(simple?500:1250);}
  // Keep the portraits visible until the complete audible cue and output tail finish.
  // No empty red frames: the prepared structure scene is mounted immediately after this cut.
 }finally{cue?.stop();scene.remove();}
 return true;
}
root.WarriorPortraits={run,pathFor,portraitId,preload,prepare};
})(globalThis);
