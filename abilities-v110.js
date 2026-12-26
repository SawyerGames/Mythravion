/* MYTHRAVION V0.4: active effects, separate from UI. */
(function(root){'use strict';
const G=(typeof module==='object'&&module.exports?require('./game-v110.js'):root.Mythravion).Game.prototype;
const unit=(g,c)=>g.ifh(c)&&!c.stone;
const options=(g,arr,pred,kind)=>arr.flatMap((c,j)=>pred(c,j)?[{kind,slot:j,label:g.def(c).name_hu}]:[]);
const err=m=>{throw Error(m)};
const vis=(g,c,owner,fn)=>globalThis.EffectTrace?globalThis.EffectTrace.scope(g,c,owner,fn):fn();
const mark=(g,c,owner,t,to,msg)=>globalThis.EffectTrace?.mark(g,c,owner,t,to,msg);
const checkpoint=g=>globalThis.EffectTrace?.checkpoint(g);

G.legalAbility=function(i,j){
 const p=this.players[i],e=this.players[1-i],c=p.slots[j],bad=reason=>({ok:false,reason,targets:[]});
 if(this.phase!=='play'||this.active!==i)return bad('Nem a saját aktív köröd.');
 if(!unit(this,c)||!this.passive(c))return bad('A képesség blokkolva van.');
 const d=this.def(c);
 if(d.ability_mode!=='active_once')return bad('Automatikus képesség.');
 if(c.abilityUsed)return bad('Már felhasznált képesség.');
 if(c.acted||p.turn<Math.max(c.attackReadyTurn??0,(c.placedTurn??0)+1))return bad('Ebben a körben nem aktiválható.');
 if(p.ap<d.ability_ap)return bad('Nincs elegendő AP.');
 const own=options(this,p.slots,x=>unit(this,x),'own'),enemy=options(this,e.slots,x=>unit(this,x),'enemy');
 let t=[];
 switch(MythTeams.rule(c.id)){
 case 'GR-001':case 'GR-002':case 'GR-011':case 'GR-014':t=enemy;break;
 case 'GR-003':t=options(this,p.discard,x=>this.ifh(x)&&x.defeated,'discard');break;
 case 'GR-006':case 'GR-020':t=own.filter(x=>x.slot!==j);break;
 case 'GR-007':t=own.filter(x=>p.slots[x.slot].hp<p.slots[x.slot].maxHp);break;
 case 'GR-008':t=[{kind:'sanctuary',slot:0,label:'Ellenséges szentély'}];break;
 case 'GR-010':t=options(this,p.discard,x=>['weapon','armor'].includes(this.def(x).type),'discard');break;
 case 'GR-015':t=e.slots.flatMap((x,k)=>x&&this.def(x).type==='trap'?[{kind:'trap',slot:k,label:'Lefordított csapda '+(k+1)}]:[]);break;
 case 'GR-016':if(p.deck.length>=3)t=[{kind:'order',slot:0,label:'A felső három lap rendezése'}];break;
 case 'GR-019':t=options(this,p.walls,x=>x&&x.hp<x.maxHp,'wall');break;
 }
 return t.length?{ok:true,targets:t,cost:d.ability_ap,reason:''}:bad('Az aktiválási feltétel nem teljesül: nincs megfelelő célpont.');
};
G.revenge=function(owner,source,a){
 const t=this.traps(owner,'GR-049')[0];if(t&&source.slots.includes(a)){vis(this,t,owner.owner,()=>{this.consumeTrap(owner,t);this.fixedHit(source,a,10,null,null,false)})}
};
G.fixedHit=function(owner,c,n,source,a,active=false){
 if(!owner.slots.includes(c)||c.stone)return;
 n=Math.max(0,n);
 const mirror=active&&n>0&&MythTeams.rule(c.armor?.id)==='GR-032'&&!c.armor.abilityUsed;
 const mirrorCard=mirror?c.armor:null;
 if(mirror){vis(this,mirrorCard,owner.owner,()=>{c.armor.abilityUsed=true;this.removeGear(owner,c,'armor')})}
 // Preserve the existing normal-attack precedence; fixed damage is not a normal attack.
 c.hp=Math.max(0,c.hp-n);this.note(this.def(c).name_hu+': '+n+' fix sebzés, '+c.hp+' ÉE.');
 if(!c.hp)this.destroyIFH(owner,c);
 checkpoint(this);if(mirror&&source&&a&&source.slots.includes(a))vis(this,mirrorCard,owner.owner,()=>this.fixedHit(source,a,10,null,null,false));
};
G.fixedWall=function(owner,c,n,source){
 if(!c||!owner.walls.includes(c))return;
 c.hp=Math.max(0,c.hp-n);this.note('Fal: '+n+' sebzés, '+c.hp+' ÉE.');
 if(c.hp){checkpoint(this);return;}
 const j=owner.walls.indexOf(c);owner.walls[j]=null;owner.discard.push(c);
 const ts=[...this.traps(owner,'GR-050').map(t=>[owner,t]),...this.traps(source,'GR-045').map(t=>[source,t])].sort((a,b)=>a[1].placement-b[1].placement);
 for(const [p,t] of ts){if(MythTeams.rule(t.id)==='GR-045'){if(this.active===source.owner){vis(this,t,p.owner,()=>{this.consumeTrap(p,t);this.damageShrine(owner,10)})}}else if(!owner.walls.some(w=>w?.hp>0)){vis(this,t,p.owner,()=>{this.consumeTrap(p,t);owner.discard.splice(owner.discard.indexOf(c),1);c.hp=15;owner.walls[j]=c;this.note('A fal visszaépült.');})}}
 checkpoint(this);
};
G.activate=function(i,j,target,extra={}){
 const p=this.guard(i),e=this.players[1-i],c=p.slots[j],l=this.legalAbility(i,j);
 if(!l.ok)err(l.reason);if(!l.targets.some(t=>t.kind===target?.kind&&t.slot===target.slot))err('Érvénytelen célpont.');
 if(MythTeams.rule(c.id)==='GR-016'&&(!Array.isArray(extra.order)||extra.order.length!==3||new Set(extra.order).size!==3||extra.order.some(k=>![0,1,2].includes(k))))err('Érvénytelen sorrend.');
 p.ap-=l.cost;c.acted=true;c.abilityUsed=true;
 this.note(this.def(c).name_hu+' – '+this.def(c).effect_name_hu+' (−'+l.cost+' AP).');
 const own=p.slots[target.slot],enemy=e.slots[target.slot];
 let excluded=null,hits=[];
 if(['GR-001','GR-002'].includes(MythTeams.rule(c.id))){
  hits=MythTeams.rule(c.id)==='GR-001'?e.slots.filter(x=>unit(this,x)):[enemy,...e.walls.filter(Boolean)];
  const trap=this.traps(e,'GR-051')[0];
  // Moirai is triggered by abilities affecting more than one IFH, not multiple walls.
  if(trap&&hits.filter(x=>unit(this,x)).length>1){
   const opts=hits.map((x,k)=>({slot:k,fieldSlot:e.slots.indexOf(x),name:this.def(x).name_hu}));
   const choice=extra.choose?.(e.owner,opts,'GR-051');excluded=hits[opts.some(t=>t.slot===choice)?choice:0];vis(this,trap,e.owner,()=>{this.consumeTrap(e,trap);mark(this,trap,e.owner,excluded,e.owner,'Mentesül a képesség hatása alól.');});
  }
 }
 switch(MythTeams.rule(c.id)){
 case 'GR-001':for(const x of [...e.slots])if(unit(this,x)&&x!==excluded)this.fixedHit(e,x,x===enemy?15:5,p,c,true);break;
 case 'GR-002':if(enemy!==excluded)this.fixedHit(e,enemy,5,p,c,true);for(const w of hits.slice(1))if(w!==excluded)this.fixedWall(e,w,5,p);break;
 case 'GR-003':{const x=p.discard.splice(target.slot,1)[0];x.hp=x.maxHp=this.def(x).hp;x.defeated=false;x.abilityDisabled=true;x.abilityUsed=true;x.acted=false;x.suppressed=false;x.stone=null;x.blessed=x.nectar=x.charmed=x.command=x.sandals=false;x.placedTurn=p.turn;x.attackReadyTurn=p.turn+1;const k=p.slots.indexOf(null);if(k<0)p.hand.push(x);else {p.slots[k]=x;p.placements++;x.placement=++this.sequence;if(p.slots.filter(z=>this.ifh(z)).length===3){const t=this.traps(e,'GR-047')[0];if(t){vis(this,t,e.owner,()=>{this.consumeTrap(e,t);p.slots.filter(z=>this.ifh(z)).forEach(z=>z.suppressed=true)})}}}break;}
 case 'GR-006':own.blessed=true;break;
 case 'GR-007':own.hp=Math.min(own.maxHp,own.hp+7);this.note(this.def(own).name_hu+': gyógyítás, '+own.hp+' ÉE.');break;
 case 'GR-008':this.damageShrine(e,10);break;
 case 'GR-010':p.hand.push(p.discard.splice(target.slot,1)[0]);break;
 case 'GR-011':enemy.charmed=true;break;
 case 'GR-014':enemy.stone={hp:enemy.hp,maxHp:enemy.maxHp,by:i,turn:p.turn};enemy.hp=enemy.maxHp=10;break;
 case 'GR-015':e.slots[target.slot]=null;e.discard.push(enemy);this.note('Egy ellenséges csapda megsemmisült.');break;
 case 'GR-016':{const top=p.deck.splice(0,3);p.deck.unshift(...extra.order.map(k=>top[k]));break;}
 case 'GR-019':{const w=p.walls[target.slot];w.hp=Math.min(w.maxHp,w.hp+5);break;}
 case 'GR-020':own.command=true;break;
 }
 this.checkShrines();
};
// Instant relics: numeric target is a slot for targeted relics; 0 for global effects.
G.relicTargets=function(i,c){
 const p=this.players[i],e=this.players[1-i];
 if(MythTeams.rule(c.id)==='GR-035')return [0];
 if(MythTeams.rule(c.id)==='GR-034')return [...p.slots,...e.slots].some(x=>unit(this,x))?[0]:[];
 return p.slots.flatMap((x,j)=>unit(this,x)&&(MythTeams.rule(c.id)!=='GR-033'||x.hp<x.maxHp)&&(MythTeams.rule(c.id)!=='GR-036'||MythTeams.rule(x.id)!=='GR-001')?[j]:[]);
};
G.resolveRelic=function(i,c,target){
 const p=this.players[i],e=this.players[1-i],x=p.slots[target];
 if(MythTeams.rule(c.id)==='GR-033')x.hp=Math.min(x.maxHp,x.hp+10);
 if(MythTeams.rule(c.id)==='GR-034')for(const owner of [p,e])for(const a of [...owner.slots])if(unit(this,a))this.fixedHit(owner,a,5,null,null,false);
 if(MythTeams.rule(c.id)==='GR-035')p.nextApBonus=(p.nextApBonus||0)+1;
 if(MythTeams.rule(c.id)==='GR-036')x.nectar=true;
 this.note(this.def(c).name_hu+' azonnal kifejtette a hatását.');
 this.checkShrines();
};
G.legalRelic=function(){return {ok:false,targets:[],reason:'Az ereklyék azonnal aktiválódnak.'}};
G.activateRelic=function(){err('Az ereklyék a kijátszáskor aktiválódnak.')};
G.endEffects=function(i){const p=this.players[i],e=this.players[1-i],a=p.slots.find(x=>MythTeams.rule(x?.id)==='GR-005'&&this.passive(x));if(a){vis(this,a,p.owner,()=>{this.note(this.def(a).name_hu+' – '+this.def(a).effect_name_hu+'.');for(const x of [...e.slots])if(unit(this,x))this.fixedHit(e,x,3,p,a,false);this.checkShrines();})}};
})(typeof globalThis==='object'?globalThis:this);
