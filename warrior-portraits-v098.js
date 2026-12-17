/* Diagonal cinematic encounter. All rules and damage remain in CombatFX / Game. */
(function(root){'use strict';
const portraitId=id=>/^GR-0(?:0[1-9]|1[0-9]|20)$/.test(id||'');
const pathFor=(card)=>portraitId(card?.id)?`attack-portraits/${card.id}.webp`:null;
const el=(tag,cls,parent,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;if(parent)parent.append(n);return n;};
function load(path){if(!path)return Promise.resolve(null);return new Promise(resolve=>{const im=new Image();im.alt='';im.draggable=false;let done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);resolve(v)};const timer=setTimeout(()=>finish(null),1800);im.onload=()=>finish(im);im.onerror=()=>finish(null);im.src=path;if(im.complete&&im.naturalWidth)finish(im);});}
async function run({arena,i,owner,attacker,victim,targetKind,wait,quality,reduced,resolve,stone=false}){
 const solo=targetKind==='wall'||targetKind==='sanctuary';
 if(!portraitId(attacker.id))return false;
 const [a,b]=await Promise.all([load(pathFor(attacker)),solo?Promise.resolve(null):load(pathFor(victim))]);
 // Missing assets fall back to the corresponding card, never skip the cue.
 const fallback=card=>{const im=card?.box?.querySelector('img');return im?im.cloneNode(true):null};
 const aa=a||fallback(attacker),bb=b||(!solo?fallback(victim):null);
 if(!aa||(!solo&&!bb))return false;
 await MythAudio.prepareAttack();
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
  scene.replaceChildren();
  if(solo&&resolve){const result=await resolve();scene.classList.add('roar-impact');const badge=el('div','roar-result',scene);el('div','roar-damage',badge,result.damage?'−'+result.damage+' ÉE':'0 ÉE');el('div','roar-detail',badge,result.destroyed?'Megsemmisült':result.hp==null?'':`Megmaradt: ${result.hp} ÉE`);await wait(simple?500:1250);}
  // Keep the portraits visible until the complete audible cue and output tail finish.
  if(solo){scene.classList.add('roar-out');await wait(simple?80:240);}
 }finally{cue?.stop();scene.remove();}
 return true;
}
root.WarriorPortraits={run,pathFor,portraitId};
})(globalThis);
