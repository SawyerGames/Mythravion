/* Red duel sequence. Outcome comes from the rules engine, never predicted from TE. */
(function(){'use strict';
const el=(tag,cls,parent,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;if(parent)parent.append(n);return n};
function clear(layer,stage){layer.classList.remove('combat-mode','stone-mode');stage.replaceChildren()}
function sword(parent,cls){const frame=el('div','combat-sword myth-sword '+cls,parent);frame.setAttribute('aria-hidden','true');const im=el('img','myth-sword-image',frame);im.src='kardok.webp';im.alt='';im.draggable=false;return frame}
// A separate full-screen strike layer prevents the small middle grid row from sizing or clipping the swords.
async function clash(arena,wait,quality,reduced){
 const overlay=el('div','grand-clash',arena);overlay.setAttribute('aria-hidden','true');
 const left=sword(overlay,'left'),right=sword(overlay,'right');
 try{
  // Decode before motion, so neither blade appears late on a slow connection.
  await Promise.all([left,right].map(n=>{const im=n.querySelector('img');return im.decode?Promise.race([im.decode().catch(()=>{}),new Promise(r=>setTimeout(r,1200))]):Promise.resolve()}));
  overlay.classList.add('grand-swing');
  if(!reduced){
   const animations=[...left.getAnimations(),...right.getAnimations()];
   if(animations.length)await Promise.all(animations.map(a=>a.finished));else await wait(520);
  }else await wait(120);
  // Freeze at contact, trigger sound and sparks together, then recoil and settle.
  overlay.classList.add('grand-contact');MythAudio.playClash();
  const impact=el('div','grand-impact',overlay);el('div','grand-flare',impact);el('div','grand-ring',impact);
  if(!reduced){const count=quality==='cinema'?42:quality==='simple'?16:30;
   for(let k=0;k<count;k++){const p=el('i','grand-spark',impact),a=k*2.399963,rad=55+(k*31)%118;p.style.setProperty('--dx',Math.cos(a)*rad+'px');p.style.setProperty('--dy',Math.sin(a)*rad+'px');p.style.setProperty('--angle',a+'rad');p.style.setProperty('--len',(9+k%7*4)+'px');}}
  await wait(850);
 }finally{overlay.remove()}
}
function fighter(parent,side,role,card){const f=el('div','combat-fighter '+side,parent);el('div','combat-role',f,role);const slot=el('div','combat-art',f);slot.append(card.box);el('div','combat-name',f,card.name);return {f,slot}}
function shards(slot,quality){const face=slot.firstElementChild;const n=quality==='cinema'?4:3;const cut=[];for(let y=0;y<=n;y++){cut[y]=[];for(let x=0;x<=n;x++){cut[y][x]=[x===0?0:x===n?100:x*100/n+((x*17+y*13)%11-5),y===0?0:y===n?100:y*100/n+((x*11+y*7)%13-6)]}}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=cut[y][x],b=cut[y][x+1],c=cut[y+1][x+1],d=cut[y+1][x];for(const poly of [[a,b,c],[a,c,d]]){const part=el('div','combat-shard',slot);const clone=face.cloneNode(true);part.append(clone);part.style.clipPath='polygon('+poly.map(p=>p[0]+'% '+p[1]+'%').join(',')+')';const cx=poly.reduce((s,p)=>s+p[0],0)/3,cy=poly.reduce((s,p)=>s+p[1],0)/3;part.style.setProperty('--shx',((cx-50)*2.1+(x%2?24:-24))+'px');part.style.setProperty('--shy',((cy-50)*1.8+55)+'px');part.style.setProperty('--shr',((x+y)%2?1:-1)*(28+(x+y)*8)+'deg')}}face.style.visibility='hidden';slot.classList.add('combat-broken')}
// All warrior deaths use this one visual and audio path (normal attack,
// active abilities, end-turn damage, traps and relics). No rule mutation here.
async function death({slot,wait,quality='normal',reduced=false,wasStone=false,play=s=>MythAudio.play(s),sound}){
 const face=slot.firstElementChild;
 play(sound||(wasStone?'dust':'death'));
 if(!face){await wait(1400);return;}
 if(reduced){face.style.opacity='.15';await wait(1400);return;}
 if(wasStone){
  const dust=el('div','stone-dust',slot);
  for(let k=0;k<(quality==='cinema'?70:38);k++){
   const p=el('i','dust-grain',dust);p.style.left=(k*37%100)+'%';p.style.top=(k*53%100)+'%';p.style.setProperty('--dx',((k*43%180)-90)+'px');p.style.setProperty('--dy',(25+k*23%100)+'px');p.style.setProperty('--sz',(3+k%8)+'px');p.style.animationDelay=(k%9*.025)+'s';
  }
  face.classList.add('dust-fade');
 }else shards(slot,quality);
 await wait(1400);
}
// Wall-specific second cut: pre-impact art, one real rules resolution, then the resulting art.
function wallPath(owner,hp){return SanctuaryArt.wall(owner,hp)}
async function wallImpact({arena,owner,victim,wait,quality,reduced,resolve,targetKind='wall',onFinal}){
 const temple=targetKind==='sanctuary',max=temple?50:15,structureName=temple?'Szentély':'Fal',path=temple?SanctuaryArt.path:wallPath;
 const scene=el('div','wall-impact-scene',arena);scene.setAttribute('aria-label',structureName+' elleni támadás');if(temple)scene.classList.add('temple-impact');
 const unit=el('div','wall-impact-unit',scene), picture=el('div','wall-impact-picture',unit);
 const old=el('img','wall-impact-image',picture);old.src=path(owner,victim.hp);old.alt=structureName+', támadás előtti állapot';
 const hp=el('div','wall-impact-hp',unit,victim.hp+' / '+max);
 const dust=el('div','wall-impact-dust',picture);
 // All artwork was decoded before the roar. Keep the old image in view before impact.
 try{
  scene.classList.add('wall-ready');await wait(reduced?180:320);
  const result=await resolve(); // never simulate or apply damage twice
  const damaged=result.damage>0||result.destroyed;
  if(!damaged){hp.textContent=(result.hp??victim.hp)+' / '+max;el('div','wall-impact-result',scene,'0 sebzés');await wait(900);return;}
  const destroyed=result.destroyed, finalHP=destroyed?0:result.hp;
  const simple=reduced||quality==='simple';
  // One audio onset and one visual impact, in the same frame.
  const soundMs=MythAudio.playWallImpact?MythAudio.playWallImpact(destroyed):(MythAudio.play(destroyed?'structure_destroy':'structure_damage'),0);
  scene.classList.add('wall-hit',destroyed?'wall-crushed':'wall-damaged');
  hp.textContent=finalHP+' / '+max;hp.classList.add('wall-hp-loss');
  const label=el('div','wall-impact-result',scene,'−'+result.damage+' ÉE');
  if(!reduced){
   const clouds=destroyed?(quality==='cinema'?18:13):8;
   for(let k=0;k<clouds;k++){
    const cloud=el('i','wall-dust-cloud',dust);const a=k*2.399963;
    cloud.style.setProperty('--x',(Math.cos(a)*(55+k%5*16))+'%');cloud.style.setProperty('--y',(Math.sin(a)*35-10)+'%');
    cloud.style.setProperty('--dx',(Math.cos(a)*(30+k%6*16))+'px');cloud.style.setProperty('--dy',(Math.sin(a)*42-34)+'px');
    cloud.style.setProperty('--size',(32+k%5*9)+'%');cloud.style.animationDelay=(k%5*.035)+'s';
   }
   if(destroyed){
    // The wall itself fractures into irregular stone fragments using its original texture.
    const rows=3,cols=quality==='cinema'?8:6,grid=[];
    for(let y=0;y<=rows;y++){grid[y]=[];for(let x=0;x<=cols;x++)grid[y][x]=[x===0?0:x===cols?100:x*100/cols+((x*17+y*11)%7-3),y===0?0:y===rows?100:y*100/rows+((x*11+y*13)%11-5)];}
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)for(const poly of [[grid[y][x],grid[y][x+1],grid[y+1][x+1]],[grid[y][x],grid[y+1][x+1],grid[y+1][x]]]){
     const part=el('div','wall-stone-fragment',picture);const im=old.cloneNode();im.className='wall-fragment-image';part.append(im);
     part.style.clipPath='polygon('+poly.map(p=>p[0]+'% '+p[1]+'%').join(',')+')';
     const cx=poly.reduce((a,p)=>a+p[0],0)/3,cy=poly.reduce((a,p)=>a+p[1],0)/3;
     part.style.setProperty('--dx',((cx-50)*3.2+(x%2?22:-22))+'px');part.style.setProperty('--dy',((cy-50)*1.4-65+(x*y%4)*18)+'px');part.style.setProperty('--spin',((x+y)%2?1:-1)*(24+(x+y)*11)+'deg');
    }
   }
   const grains=destroyed?(quality==='cinema'?64:40):20;
   for(let k=0;k<grains;k++){const bit=el('i','wall-dust-grain',dust),a=k*2.399963;bit.style.left=(12+k*37%76)+'%';bit.style.top=(22+k*53%54)+'%';bit.style.setProperty('--dx',Math.cos(a)*(45+k%11*13)+'px');bit.style.setProperty('--dy',(Math.sin(a)*85+55)+'px');bit.style.setProperty('--sz',(2+k%6)+'px');bit.style.animationDelay=(k%7*.012)+'s';}
  }
  const revealDelay=destroyed?(simple?360:900):(simple?180:430);
  if(destroyed)old.style.visibility='hidden';
  await wait(revealDelay);
  if(temple||!destroyed){
   old.src=path(owner,finalHP);old.style.visibility='visible';old.alt=structureName+', támadás utáni állapot';scene.classList.add('wall-reveal');
  }
  if(destroyed)label.textContent=temple?'A szentély megsemmisült':'A fal megsemmisült';
  // Leave the new wall or empty space visible through the sound tail.
  await wait(Math.max(temple&&destroyed?1000:650,soundMs-revealDelay));
  if(temple&&destroyed&&onFinal)await onFinal();
 }finally{scene.remove()}
}
async function run({i,owner,attacker,victim,wait,animate,layer,stage,label,quality,resolve,defense,scene='attack',targetKind,onFinal,onAfter}){
 const isAttack=scene==='attack'||scene==='stoneAttack';
 const structureTarget=targetKind==='wall'||targetKind==='sanctuary';
 const [prepared]=isAttack?await Promise.all([window.WarriorPortraits?WarriorPortraits.prepare(attacker,victim,targetKind):null,structureTarget?SanctuaryArt.prepare(owner,targetKind):null]):[null];
 if(window.AssetReady)await Promise.all([attacker.box,victim.box].filter(Boolean).map(x=>AssetReady.group(x)));
 clear(layer,stage);layer.classList.add('combat-mode');if(scene!=='attack')layer.classList.add('stone-mode');label.textContent='';layer.hidden=false;
 const arena=el('div','combat-arena',stage);const top=el('div','combat-topline',arena,scene==='petrify'?(attacker.id==='EG-014'?'A SIVATAG KŐÁTKA':attacker.id==='NO-014'?'AZ ÓRIÁSOK KŐÁTKA':'MEDÚZA TEKINTETE'):scene==='stoneAttack'?'KŐTÖRÉS':'ÖSSZECSAPÁS');const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const attackSide=i===0?'bottom':'top',defendSide=attackSide==='top'?'bottom':'top';
 const enter=async(f,side)=>{if(reduced){f.style.opacity='1';return}await animate(f,[{opacity:0,transform:`translateY(${side==='top'?-42:42}px) scale(.9)`},{opacity:1,transform:'translateY(0) scale(1)'}],360)};
 try{
  if(scene==='attack'||scene==='stoneAttack'){
   const structure=targetKind==='wall'||targetKind==='sanctuary';
   // Start every decode before the audible roar, never between the roar and the wall/temple.
   const shown=window.WarriorPortraits&&await WarriorPortraits.run({arena,i,owner,attacker,victim,targetKind,wait,quality,reduced,prepared,stone:scene==='stoneAttack'});
   if(structure){
    if(!shown)MythAudio.play('attack_entry');
    await wallImpact({arena,owner,victim,wait,quality,reduced,resolve,targetKind,onFinal});return;
   }
  }
  const a=fighter(arena,attackSide,i===0?'Saját támadó':'Ellenséges támadó',attacker);await enter(a.f,attackSide);await wait(350);
  const b=fighter(arena,defendSide,owner===0?'Saját célpont':'Ellenséges célpont',victim);await enter(b.f,defendSide);await wait(450);
  const center=el('div','combat-center',arena);
  if(scene==='petrify'){
   const im=el('img','stone-ability-icon',center);im.src='battlefield-v08/ABILITY_USED.webp';im.alt='Felhasznált képesség';await wait(500);
   if(!reduced&&quality!=='simple'){const sparks=el('div','combat-sparks',center);for(let k=0;k<(quality==='cinema'?24:12);k++){const p=el('i','combat-spark',sparks),angle=k*2.39996,rad=25+(k*13)%68;p.style.setProperty('--cx',Math.cos(angle)*rad+'px');p.style.setProperty('--cy',Math.sin(angle)*rad+'px')}}
   MythAudio.play('petrify');
  }else if(targetKind!=='wall'&&targetKind!=='sanctuary')await clash(arena,wait,quality,reduced);
  const result=await resolve();
  if(result.nextCard?.box&&window.AssetReady)await AssetReady.group(result.nextCard.box);
  const structure=result.targetKind==='wall'||result.targetKind==='sanctuary';
  if(structure&&result.damage>0&&!result.destroyed)MythAudio.play('structure_damage');
  if(result.redirected&&result.nextCard){b.slot.replaceChildren(result.nextCard.box);b.f.querySelector('.combat-name').textContent=result.nextCard.name;top.textContent='Átirányított támadás';await wait(650)}
  // The actual rules outcome decides whether a defensive ability really happened.
  // Portraits/sword clash have already completed. The resurrection runs instead of the generic hit.
  if(defense&&result.abilityEvents?.length&&await defense(result)==='achilles')return;
  const face=b.slot.firstElementChild;
  if(result.petrified){el('div','combat-damage',center,'Kővé dermedt');face.classList.add('petrify-transition');el('div','combat-hp',b.f,'10 ÉE · 0 VE');await wait(1600);return;}
  const saver=result.abilityEvents?.find(e=>MythTeams.rule(e.id)==='GR-017');
  const text=saver?(saver.id==='EG-017'?'Inarosz megmentette':saver.id==='NO-017'?'Gunnar megmentette':'Hektór megmentette'):result.stoneChange?'Kiszabadult':result.damage?'−'+result.damage+' ÉE':'0 ÉE · kivédve';
  const report=el('div','combat-report',center);
  el('div','combat-damage',report,text);
  
  if(result.stoneChange){MythAudio.play('release');face.classList.remove('combat-stone');face.classList.add('release-transition');const light=el('div','release-light',b.slot);for(let k=0;k<(quality==='cinema'?40:18);k++){const p=el('i','release-spark',light),a=k*2.39996;p.style.setProperty('--dx',Math.cos(a)*(35+k%12*8)+'px');p.style.setProperty('--dy',Math.sin(a)*(35+k%12*8)+'px');}el('div','combat-hp',b.f,'Megmaradt: '+result.hp+' ÉE · következő saját körben támadhat');await wait(1550);}
  else if(result.destroyed){b.f.querySelector('.combat-name').textContent=result.name+' · Megsemmisült';await death({slot:b.slot,wait,quality,reduced,wasStone:result.wasStone,sound:structure?'structure_destroy':undefined});}
  else{if(targetKind!=='wall'&&targetKind!=='sanctuary')MythAudio.play(result.damage?'hit':'block');b.slot.classList.add('combat-struck');if(result.hp!=null)el('div','combat-hp',b.f,'Megmaradt: '+result.hp+' ÉE');await wait(result.mitigation?.length?1850:1450);}

 }finally{try{if(onAfter)await onAfter(arena);}finally{clear(layer,stage);layer.hidden=true}}
}
// Secondary sanctuary damage (e.g. a trap) uses the same cut, without inventing an attacker.
async function shrineChange({layer,stage,label,owner,victim,wait,quality,resolve,onFinal,arena}){
 const existing=!!arena;
 if(!existing){clear(layer,stage);layer.classList.add('combat-mode');layer.hidden=false;label.textContent='';arena=el('div','combat-arena',stage);}
 try{await SanctuaryArt.prepare(owner,'sanctuary');await wallImpact({arena,owner,victim,wait,quality,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,resolve,targetKind:'sanctuary',onFinal});}
 finally{if(!existing){clear(layer,stage);layer.hidden=true;}}
}
window.CombatFX={run,clear,shrineChange,death};
})();
