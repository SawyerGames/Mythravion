/* Portrait prelude: display only; damage and AP remain the responsibility of CombatFX and Game. */
(function(root){'use strict';
const portraitId=id=>/^GR-0(?:0[1-9]|1[0-9]|20)$/.test(id||'');
const pathFor=(card,owner,kind)=>portraitId(card.id)?`attack-portraits/${card.id}.webp`:kind==='wall'?`battlefield-v08/WALL_${card.hp>10?'FULL':card.hp>5?'DAMAGED':'DESTROYED'}_${owner===0?'GREEN':'RED'}.webp`:kind==='sanctuary'?`battlefield-v08/TEMPLE_${owner===0?'GREEN':'RED'}.webp`:null;
const el=(tag,cls,parent,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;if(parent)parent.append(n);return n;};
function load(path){if(!path)return Promise.resolve(null);return new Promise(resolve=>{const im=new Image();im.alt='';im.draggable=false;let done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);resolve(v)};const timer=setTimeout(()=>finish(null),1300);im.onload=()=>finish(im);im.onerror=()=>finish(null);im.src=path;if(im.complete&&im.naturalWidth)finish(im);});}
async function run({arena,i,owner,attacker,victim,targetKind,wait,quality,reduced}){
 if(!portraitId(attacker.id))return false;
 const [a,b]=await Promise.all([load(pathFor(attacker,i,'ifh')),load(pathFor(victim,owner,targetKind))]);
 if(!a||!b)return false; // Preserve the established card duel if a portrait cannot load.
 const scene=el('div','roar-scene',arena);scene.dataset.attacker=attacker.id;scene.dataset.owner=String(i);scene.setAttribute('aria-label','Támadás – '+attacker.name+' és '+victim.name);
 const simple=reduced||quality==='simple';if(simple)scene.classList.add('roar-simple');
 const heading=el('div','roar-heading',scene,'AZ ISTENEK HARCA');const field=el('div','roar-field',scene);
 function face(side,card,img,role,kind,sideOwner){const f=el('div','roar-fighter '+side,field);f.dataset.role=role;f.dataset.owner=String(sideOwner);f.classList.toggle('roar-structure',kind==='wall'||kind==='sanctuary');const art=el('div','roar-image',f);img.className='roar-portrait';art.append(img);const tag=el('div','roar-caption',f);el('div','roar-role',tag,role==='attacker'?'TÁMADÓ':'VÉDEKEZŐ');el('div','roar-name',tag,card.name);el('div','roar-stat',tag,role==='attacker'?`${card.te??'–'} TE`:kind==='ifh'?`${card.ve??'–'} VE · ${card.hp} ÉE`:`${card.hp} ÉE`);return f;}
 // The player's portrait always occupies the left; the opponent's right. Images originally face right.
 const ownAttack=i===0;face(ownAttack?'roar-left':'roar-right',attacker,a,'attacker','ifh',i);face(ownAttack?'roar-right':'roar-left',victim,b,'defender',targetKind,owner);
 el('div','roar-vs',field,'⚔');const sparks=el('div','roar-embers',scene);if(!simple)for(let k=0;k<(quality==='cinema'?18:10);k++){const p=el('i','roar-ember',sparks);p.style.setProperty('--x',`${(k*31)%100}%`);p.style.setProperty('--y',`${30+(k*19)%58}%`);p.style.setProperty('--delay',`${k*.045}s`);}
 try{await wait(simple?650:1850);scene.classList.add('roar-out');await wait(simple?80:240);}finally{scene.remove();}
 return true;
}
root.WarriorPortraits={run,pathFor,portraitId};
})(globalThis);
