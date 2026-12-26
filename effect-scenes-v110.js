/* V0.9.2 – sequential target presentation, independent of rules. */
(function(root){
'use strict';
const e=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!=null)n.textContent=text;return n};
const role=i=>i===0?'Saját':'Ellenséges';
const statName={te:'TE',ve:'VE',hp:'ÉE',maxHp:'Max. ÉE'};
const badgeFile={weapon:'EQUIPPED_WEAPON',armor:'EQUIPPED_ARMOR'};
const duration=q=>q==='simple'?[150,180,180,550]:q==='cinema'?[350,550,650,1250]:[260,430,480,1000];
function info(g,id){return g.def({id})}
function icon(key){const im=e('img','effect-icon');im.src='battlefield-v08/'+key+'.webp';im.alt='';return im}
function face(g,state,art){
 const box=e('div','effect-face');
 if(state.kind==='sanctuary'){const im=e('img','effect-structure');im.src=SanctuaryArt.path(state.owner,state.stats.hp);im.alt='';box.classList.add('structure');box.append(im);}
 else if(state.kind==='wall'){const im=e('img','effect-structure');im.src=SanctuaryArt.wall(state.owner,state.stats.hp);im.alt='';box.classList.add('structure');box.append(im);}
 else{box.append(art(info(g,state.id),false,{...state.stats,owner:state.owner}));if(state.flags.stone)box.classList.add('stone');}
 return box;
}
function gears(g,state){
 const row=e('div','effect-gears');
 for(const type of ['weapon','armor'])if(state[type]){
  const item=e('span','effect-gear');item.append(icon(badgeFile[type]),e('span','',info(g,state[type]).name_hu));row.append(item);
 }
 return row;
}
function numbers(a,b,changes,after=false){
 const row=e('div','effect-numbers');
 for(const k of ['te','ve','hp']){
  if(a.stats[k]==null&&b.stats[k]==null)continue;
  const col=e('div','effect-stat');col.append(e('small','',statName[k]));
  const fmt=(x)=>k==='hp'&&x.stats.maxHp!=null?`${x.stats[k]} / ${x.stats.maxHp}`:String(x.stats[k]??'–')+(k==='te'&&x.stats.conditionalTE||k==='ve'&&x.stats.conditionalVE?'*':'');
  const val=e('strong','',fmt(after?b:a));col.append(val);
  if(after&&(changes.includes(k)||k==='hp'&&changes.includes('maxHp'))){const delta=(b.stats[k]??0)-(a.stats[k]??0);col.classList.add(delta>0?'gain':delta<0?'loss':'changed');col.append(e('span','effect-delta',`${fmt(a)} → ${fmt(b)}`));}
  row.append(col);
 }
 return row;
}
function details(g,step){
 const {source,before:a,after:b,gear,statuses,destroyed,revived}=step;
 const lines=[];
 if(step.message)lines.push(step.message);
 if(destroyed)lines.push('Megsemmisült.');
 if(revived)lines.push(b.location==='hand'?'Feltámadt – visszatért a kézbe.':b.kind==='wall'?'A fal visszaépült.':'Feltámadt – visszatért a csatatérre.');
 for(const k of gear){if(a[k])lines.push(info(g,a[k]).name_hu+' – eltávolítva.');if(b[k])lines.push(info(g,b[k]).name_hu+' – felszerelve.');}
 const names=g.players[b.owner]?.team==='EG'?{blessed:'Ízisz oltalmazó szárnya',nectar:'Hórusz gyógyvize',command:'A fáraó parancsa (+5 TE a következő támadásra)'}:g.players[b.owner]?.team==='NO'?{blessed:'Frigg oltalma',nectar:'Idunn aranyalmái',command:'A király hadiparancsa (+5 TE a következő támadásra)'}:{};
 for(const k of statuses)lines.push((names[k]||EffectTrace.flags[k])+(b.flags[k]?' – érvénybe lépett.':' – megszűnt.'));
 if(source&&['weapon','armor','relic','trap','ifh'].includes(source.type)){
  const d=info(g,source.id);if(d?.effect_hu&&(gear.some(k=>b[k]===source.id)||statuses.some(k=>b.flags[k])||!lines.length))lines.push(d.effect_hu.replace(/\bHP\b/g,'ÉE'));
 }
 if(!lines.length)lines.push('A hatás érvényesült.');
 return lines.join(' ');
}
function sound(step,play){
 if(step.destroyed)play(step.before.kind==='ifh'?'death':'structure_destroy');
 else if(step.numeric.includes('hp')&&step.after.stats.hp>step.before.stats.hp)play('heal');
 else if(step.numeric.includes('hp')&&step.after.stats.hp<step.before.stats.hp)play(step.before.kind==='ifh'?'hit':'structure_damage');
 else if(step.revived)play('release');
}
async function run({g,steps,art,wait,animate,layer,stage,label,quality,play=()=>{},soundSource=false}){
 if(!steps.length)return;
 const [enter,hold,travel,read]=duration(quality),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 for(let n=0;n<steps.length;n++){
  const step=steps[n],{source,before:a,after:b}=step;
  stage.replaceChildren();layer.classList.add('transfer-mode');layer.hidden=false;label.textContent='';
  const arena=e('div','effect-arena'),header=e('header','effect-header'),title=e('strong','',source?source.name:'Hatás megszűnése'),count=e('small','',`${n+1} / ${steps.length}`);
  header.append(title,count);arena.append(header);
  const target=e('div','effect-target'),targetName=e('div','effect-name',`${role(a.owner)} · ${a.name}`),targetFace=face(g,a,art);
  let gearRow=gears(g,a),values=numbers(a,b,step.numeric);
  target.append(targetName,targetFace,gearRow,values);arena.append(target);
  const caption=e('div','effect-caption',source?'Hatás átvitele…':'Állapot frissítése…');arena.append(caption);
  const sourceZone=e('div','effect-source-zone'),sourceName=e('div','effect-source-name',source?`${role(source.owner)} · ${source.name}`:'A hatás időtartama véget ért');
  let sourceFace=null;
  if(source){sourceFace=e('div','effect-source-face');sourceFace.append(art(info(g,source.id),false,{...source.stats,owner:source.owner}));sourceZone.append(sourceFace,sourceName);}
  else{sourceZone.append(sourceName);}
    // Both faces start invisible before the very first paint. Only a confirmed
  // replacement creates fragments. A cancelled play or a trap leaves the old item intact.
  const equipping=source&&['weapon','armor'].includes(source.type)&&a.kind==='ifh'&&
    source.owner===b.owner&&b[source.type]===source.id&&step.gear.includes(source.type);
  const prior=equipping&&a[source.type];
  const retiring=prior?e('div','effect-source-face effect-death-shell retiring-gear'):null;
  if(!sourceFace)sourceZone.classList.add('no-source');
  else sourceZone.style.opacity='0';
  arena.append(sourceZone);
  if(retiring){
   retiring.style.opacity='0';retiring.append(art(info(g,prior),false,{owner:a.owner}));
   arena.append(retiring);
  }
  async function retire(){
   const origin=targetFace.getBoundingClientRect(),dest=sourceFace.getBoundingClientRect(),board=arena.getBoundingClientRect();
   const tx=origin.left+origin.width/2,ty=origin.top+origin.height/2;
   const cx=dest.left+dest.width/2,cy=dest.top+dest.height/2;
   Object.assign(retiring.style,{left:(cx-board.left-dest.width/2)+'px',top:(cy-board.top-dest.height/2)+'px'});
   caption.textContent=info(g,prior).name_hu+' eltávolítása';
   title.textContent='Felszerelés cseréje';
   await animate(retiring,reduce?[{opacity:0},{opacity:1}]:[
    {opacity:0,transform:'translate('+ (tx-cx)+'px,'+(ty-cy)+'px) scale(.16)'},
    {opacity:1,offset:.34},{opacity:1,transform:'translate(0,0) scale(1)'}],reduce?150:travel);
   await wait(reduce?130:320);
   await CombatFX.death({slot:retiring,wait,quality,reduced:reduce,play});
   retiring.remove();
   const remaining=gears(g,{...a,[source.type]:null});gearRow.replaceWith(remaining);gearRow=remaining;
   caption.textContent=source.name+' felszerelése';
  }
if(window.AssetReady)await AssetReady.group(arena);stage.append(arena);
  try{
   await animate(target,[{opacity:0,transform:'translateY(-10px)'},{opacity:1,transform:'translateY(0)'}],enter);
   if(sourceFace){
    if(retiring)await retire();
    await animate(sourceZone,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],enter);
    if(source.type!=='trap'&&(soundSource||source.role!=='attack'&&source.role!=='petrify')){
     // One play sound for each new effect source; multi-target repeats are silent.
     const prev=steps[n-1]?.source;
     if(n===0||prev?.id!==source.id||prev?.owner!==source.owner)play(source.type==='trap'?'trap':source.type==='weapon'||source.type==='armor'?'gear':source.type==='relic'?'relic':'ability');
    }
    await wait(hold);
    if(!reduce){
     const r=sourceFace.getBoundingClientRect(),t=targetFace.getBoundingClientRect(),dx=t.x+t.width/2-r.x-r.width/2,dy=t.y+t.height/2-r.y-r.height/2;
     await animate(sourceFace,[{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${dx*.58}px,${dy*.58}px) scale(.72)`,opacity:1,offset:.58},{transform:`translate(${dx}px,${dy}px) scale(.22)`,opacity:0}],travel);
    }else await animate(sourceFace,[{opacity:1},{opacity:0}],150);
   }
   target.classList.add('effect-reveal');caption.textContent=details(g,step);
   const warriorDeath=step.destroyed&&a.kind==='ifh';
   const afterFace=face(g,b,art);if(step.destroyed&&!warriorDeath)afterFace.classList.add('defeated');
   if(window.AssetReady)await AssetReady.group(afterFace);targetFace.replaceWith(afterFace);gearRow.replaceWith(gears(g,b));values.replaceWith(numbers(a,b,step.numeric,true));
   if(sourceFace)sourceFace.style.visibility='hidden';
   if(warriorDeath){
    // Let zero HP register before the card fractures. The sound starts on the
    // same frame as the fragments, just as in the attack animation.
    afterFace.classList.add('effect-death-shell');
    await animate(afterFace,[{filter:'brightness(1.45)',opacity:1},{filter:'brightness(1)',opacity:1}],reduce?120:240);
    await wait(250);
    await CombatFX.death({slot:afterFace,wait,quality,reduced:reduce,wasStone:a.flags.stone,play});
    await wait(300);
   }else{
    sound(step,play);
    await animate(afterFace,[{filter:equipping?'brightness(1)':'brightness(1.6)',opacity:1},{filter:'brightness(1)',opacity:step.destroyed?.35:1}],reduce?120:300);
    await wait(read+Math.min(900,caption.textContent.length*4));
   }
  }finally{stage.replaceChildren();layer.classList.remove('transfer-mode');layer.hidden=true}
 }
}
root.EffectScenes={run};
})(globalThis);
