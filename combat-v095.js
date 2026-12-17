/* Red duel sequence. Outcome comes from the rules engine, never predicted from TE. */
(function(){'use strict';
const el=(tag,cls,parent,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;if(parent)parent.append(n);return n};
function clear(layer,stage){layer.classList.remove('combat-mode','stone-mode');stage.replaceChildren()}
function sword(parent,cls){const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg');s.setAttribute('class','combat-sword '+cls);s.setAttribute('viewBox','0 0 64 170');s.setAttribute('aria-hidden','true');s.innerHTML='<defs><linearGradient id="steel-'+cls+'"><stop stop-color="#655c61"/><stop offset=".47" stop-color="#fff5ec"/><stop offset=".51" stop-color="#a39ca4"/><stop offset="1" stop-color="#e4dce0"/></linearGradient></defs><path d="M32 3 L45 24 L39 112 L25 112 L19 24 Z" fill="url(#steel-'+cls+')" stroke="#5b3536" stroke-width="1.4"/><path d="M32 15 V109" stroke="#fff" opacity=".7"/><path d="M10 111 Q32 121 54 111 L57 121 Q32 130 7 121 Z" fill="#c09155" stroke="#4e2720" stroke-width="2"/><rect x="27" y="123" width="10" height="32" rx="3" fill="#56302c" stroke="#d0a06a"/><path d="M28 126 L36 133 M28 136 L36 143 M28 146 L36 151" stroke="#cda06b" stroke-width="2"/><circle cx="32" cy="160" r="7" fill="#bd8754" stroke="#6d332b"/></svg>'.replace('</svg>','');parent.append(s);return s}
function fighter(parent,side,role,card){const f=el('div','combat-fighter '+side,parent);el('div','combat-role',f,role);const slot=el('div','combat-art',f);slot.append(card.box);el('div','combat-name',f,card.name);return {f,slot}}
function shards(slot,quality){const face=slot.firstElementChild;const n=quality==='cinema'?4:3;const cut=[];for(let y=0;y<=n;y++){cut[y]=[];for(let x=0;x<=n;x++){cut[y][x]=[x===0?0:x===n?100:x*100/n+((x*17+y*13)%11-5),y===0?0:y===n?100:y*100/n+((x*11+y*7)%13-6)]}}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=cut[y][x],b=cut[y][x+1],c=cut[y+1][x+1],d=cut[y+1][x];for(const poly of [[a,b,c],[a,c,d]]){const part=el('div','combat-shard',slot);const clone=face.cloneNode(true);part.append(clone);part.style.clipPath='polygon('+poly.map(p=>p[0]+'% '+p[1]+'%').join(',')+')';const cx=poly.reduce((s,p)=>s+p[0],0)/3,cy=poly.reduce((s,p)=>s+p[1],0)/3;part.style.setProperty('--shx',((cx-50)*2.1+(x%2?24:-24))+'px');part.style.setProperty('--shy',((cy-50)*1.8+55)+'px');part.style.setProperty('--shr',((x+y)%2?1:-1)*(28+(x+y)*8)+'deg')}}face.style.visibility='hidden';slot.classList.add('combat-broken')}
async function run({i,owner,attacker,victim,wait,animate,layer,stage,label,quality,resolve,scene='attack',targetKind}){
 clear(layer,stage);layer.classList.add('combat-mode');if(scene!=='attack')layer.classList.add('stone-mode');label.textContent='';layer.hidden=false;
 const arena=el('div','combat-arena',stage);const top=el('div','combat-topline',arena,scene==='petrify'?'MEDÚZA TEKINTETE':scene==='stoneAttack'?'KŐTÖRÉS':'ÖSSZECSAPÁS');const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const attackSide=i===0?'bottom':'top',defendSide=attackSide==='top'?'bottom':'top';
 const enter=async(f,side)=>{if(reduced){f.style.opacity='1';return}await animate(f,[{opacity:0,transform:`translateY(${side==='top'?-42:42}px) scale(.9)`},{opacity:1,transform:'translateY(0) scale(1)'}],360)};
 try{
  if(scene==='attack'&&window.WarriorPortraits){
   const structure=targetKind==='wall'||targetKind==='sanctuary';
   const shown=await WarriorPortraits.run({arena,i,owner,attacker,victim,targetKind,wait,quality,reduced,resolve:structure?async()=>{
     const result=await resolve();
     if(result.destroyed)MythAudio.play('structure_destroy');else if(result.damage>0)MythAudio.play('structure_damage');
     return result;
   }:null});
   if(structure&&shown)return; // One resolution only; no second, building-card scene.
  }
  const a=fighter(arena,attackSide,i===0?'Saját támadó':'Ellenséges támadó',attacker);await enter(a.f,attackSide);await wait(350);
  const b=fighter(arena,defendSide,owner===0?'Saját célpont':'Ellenséges célpont',victim);await enter(b.f,defendSide);await wait(450);
  const center=el('div','combat-center',arena);if(scene==='petrify'){const im=el('img','stone-ability-icon',center);im.src='battle/ABILITY_READY.webp';im.alt='Különleges képesség';}else{sword(center,'left');sword(center,'right');center.classList.add('combat-cross');}await wait(500);
  if(!reduced&&quality!=='simple'){const sparks=el('div','combat-sparks',center);for(let k=0;k<(quality==='cinema'?24:12);k++){const p=el('i','combat-spark',sparks),angle=k*2.39996,rad=25+(k*13)%68;p.style.setProperty('--cx',Math.cos(angle)*rad+'px');p.style.setProperty('--cy',Math.sin(angle)*rad+'px')}}
  if(scene==='petrify')MythAudio.play('petrify');else if(targetKind!=='wall'&&targetKind!=='sanctuary')MythAudio.play('clash');const result=await resolve();
  const structure=result.targetKind==='wall'||result.targetKind==='sanctuary';
  if(structure&&result.damage>0&&!result.destroyed)MythAudio.play('structure_damage');
  if(result.redirected&&result.nextCard){b.slot.replaceChildren(result.nextCard.box);b.f.querySelector('.combat-name').textContent=result.nextCard.name;top.textContent='Átirányított támadás';await wait(650)}
  const face=b.slot.firstElementChild;
  if(result.petrified){el('div','combat-damage',center,'Kővé dermedt');face.classList.add('petrify-transition');el('div','combat-hp',b.f,'10 ÉE · 0 VE');await wait(1600);return;}
  const text=result.stoneChange?'Kiszabadult':result.damage?'−'+result.damage+' ÉE':'0 ÉE · kivédve';
  el('div','combat-damage',center,text);
  if(result.stoneChange){MythAudio.play('release');face.classList.remove('combat-stone');face.classList.add('release-transition');const light=el('div','release-light',b.slot);for(let k=0;k<(quality==='cinema'?40:18);k++){const p=el('i','release-spark',light),a=k*2.39996;p.style.setProperty('--dx',Math.cos(a)*(35+k%12*8)+'px');p.style.setProperty('--dy',Math.sin(a)*(35+k%12*8)+'px');}el('div','combat-hp',b.f,'Megmaradt: '+result.hp+' ÉE · következő saját körben támadhat');await wait(1550);}
  else if(result.destroyed){MythAudio.play(result.wasStone?'dust':structure?'structure_destroy':'death');if(!reduced){if(result.wasStone){const dust=el('div','stone-dust',b.slot);for(let k=0;k<(quality==='cinema'?70:38);k++){const p=el('i','dust-grain',dust);p.style.left=(k*37%100)+'%';p.style.top=(k*53%100)+'%';p.style.setProperty('--dx',((k*43%180)-90)+'px');p.style.setProperty('--dy',(25+k*23%100)+'px');p.style.setProperty('--sz',(3+k%8)+'px');p.style.animationDelay=(k%9*.025)+'s';}face.classList.add('dust-fade');}else shards(b.slot,quality);}else face.style.opacity='.15';b.f.querySelector('.combat-name').textContent=result.name+' · Megsemmisült';await wait(1400);}
  else{if(targetKind!=='wall'&&targetKind!=='sanctuary')MythAudio.play(result.damage?'hit':'block');b.slot.classList.add('combat-struck');if(result.hp!=null)el('div','combat-hp',b.f,'Megmaradt: '+result.hp+' ÉE');await wait(1050);}

 }finally{clear(layer,stage);layer.hidden=true}
}
window.CombatFX={run,clear};
})();
