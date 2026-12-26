'use strict';
/* Each deck owns its real card IDs, art and wording. Only the rule key is shared. */
(function(root){
'use strict';
const labels=Object.freeze({GR:'Görög',NO:'Skandináv',EG:'Egyiptomi'});
const keys=Object.freeze(Object.keys(labels));
const valid=t=>keys.includes(t);
const label=t=>labels[t];
function other(t,rng=Math.random){
 if(!valid(t))throw Error('Válassz csapatot!');
 const pool=keys.filter(k=>k!==t);return pool[Math.floor(rng()*pool.length)];
}
const rule=id=>typeof id==='string'?id.replace(/^(?:NO|EG)-/,'GR-'):id;
const ref=(team,id)=>team+'-'+id.slice(3);
const back=team=>({GR:'cards/BACK.webp?v=085',NO:'norse-v109/cards/BACK.webp',EG:'egypt-v110/cards/BACK.webp'})[team];
const types={ifh:20,weapon:6,armor:6,relic:4,wall:8,trap:8};
function combine(gr,no,eg){
 const teams={GR:gr.cards,NO:no.cards,EG:eg.cards};
 for(const [team,cards] of Object.entries(teams)){
  if(!Array.isArray(cards)||cards.length!==52||new Set(cards.map(c=>c.id)).size!==52)throw Error('Hibás pakli.');
  for(const [type,qty] of Object.entries(types))if(cards.filter(c=>c.type===type).length!==qty)throw Error('Hiányos pakli.');
  for(const card of cards)if(!card.id.startsWith(team+'-'))throw Error('Hibás kártyajel.');
 }
 const greek=new Map(gr.cards.map(c=>[c.id,c]));
 for(const card of no.cards.concat(eg.cards)){
  const pair=greek.get(rule(card.id));
  if(!pair||pair.id!==card.paired_id||['type','rank','te','ve','hp','play_ap','attack_ap','ability_ap','ability_mode','min_own_turn','min_own_ifh_placements','min_enemy_walls','min_enemy_ifh_on_field'].some(k=>pair[k]!==card[k]))throw Error('Hibás kártyapár: '+card.id);
 }
 return {...gr,teams,cards:gr.cards.concat(no.cards,eg.cards)};
}
async function load(){
 const read=async file=>{const r=await fetch(file,{cache:'no-cache'});if(!r.ok)throw Error('Nem tölthető be a pakli.');return r.json()};
 const data=await Promise.all([read('data/cards.json?v=110'),read('data/norse-v109.json'),read('data/egypt-v110.json')]);
 return combine(...data);
}
root.MythTeams={keys,valid,other,label,rule,ref,back,combine,load};
if(typeof module==='object'&&module.exports)module.exports=root.MythTeams;
})(globalThis);

;/* MYTHRAVION v0.10.3 — single authoritative attack calculation and actual outcome trace. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Mythravion=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const TYPES={ifh:20,weapon:6,armor:6,relic:4,wall:8,trap:8};
const fail=m=>{throw new Error(m)};
const count=(a,f)=>a.filter(x=>x&&f(x)).length;
const vis=(g,c,owner,fn)=>globalThis.EffectTrace?globalThis.EffectTrace.scope(g,c,owner,fn):fn();
const mark=(g,c,owner,t,to,msg)=>globalThis.EffectTrace?.mark(g,c,owner,t,to,msg);
const checkpoint=g=>globalThis.EffectTrace?.checkpoint(g);

class Game{
 constructor(data,{random=Math.random,team='GR',opponent=MythTeams.other(team,random)}={}){
  if(!MythTeams.valid(team)||!MythTeams.valid(opponent)||opponent===team||!data?.teams||data.cards.length!==156)fail('Két különböző csapat szükséges.');
  this.firstTeam=team;this.otherTeam=opponent;
  this.defs=new Map(data.cards.map(c=>[c.id,Object.freeze({...c})]));
  this.packs={};
  for(const key of MythTeams.keys){
   const pack=data.teams[key];
   if(pack?.length!==52||new Set(pack.map(d=>d.id)).size!==52)fail('Hibás pakliméret.');
   for(const [type,n] of Object.entries(TYPES))if(count(pack,c=>c.type===type)!==n)fail('Hibás pakliösszetétel.');
   this.packs[key]=pack.map(c=>this.defs.get(c.id));
  }
  this.random=random;this.reset();
 }
 shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 reset(){
  this.events=[];this.lastAttack=null;this.lastAttackAbilities=[];this.sequence=0;this.phase='setup';this.active=this.random()<.5?0:1;this.result=null;this.log=[];
  const sides=[this.firstTeam,this.otherTeam];
  this.players=[0,1].map(owner=>({owner,team:sides[owner],deck:this.shuffle(this.packs[sides[owner]].map(d=>({uid:owner+':'+d.id,id:d.id,owner,hp:d.hp??null,maxHp:d.hp??null,weapon:null,armor:null,placedTurn:0,attackReadyTurn:1,acted:false,abilityUsed:false,abilityDisabled:false,suppressed:false,placement:0}))),hand:[],discard:[],slots:[null,null,null],walls:[null,null,null],relic:null,ap:0,turn:0,placements:0,mulligan:false,ready:false,sanctuary:50}));
  for(const p of this.players){
   // Reserve three of the original eight walls before drawing the opening hand.
   for(let j=0;j<3;j++){const k=p.deck.findIndex(c=>this.def(c).type==='wall');const w=p.deck.splice(k,1)[0];w.placement=++this.sequence;p.walls[j]=w;}
   p.hand.push(...p.deck.splice(0,7));
  }
  this.note('Új mérkőzés. Mindkét játékos 3 ép fallal és 7 kézlappal kezd.');
 }
 def(c){return this.defs.get(c.id)}
 note(s){this.log.push(s)}
 player(i){if(i!==0&&i!==1)fail('Ismeretlen játékos.');return this.players[i]}
 mulligan(i){const p=this.player(i);if(this.phase!=='setup'||p.ready||p.mulligan)fail('A kezdőkézcsere már nem elérhető.');p.deck=this.shuffle(p.deck.concat(p.hand));p.hand=p.deck.splice(0,7);p.mulligan=true;this.note(`${i+1}. játékos: kezdőkézcsere.`)}
 ready(i){const p=this.player(i);if(this.phase!=='setup'||p.ready)fail('A kezdőkéz már elfogadva.');p.ready=true;if(this.players.every(x=>x.ready)){this.phase='play';this.startTurn(this.active)}}
 startTurn(i){this.active=i;const p=this.players[i];p.turn++;p.ap=3+(p.nextApBonus||0);p.turnApMax=p.ap;p.nextApBonus=0;for(const c of p.slots)if(c)c.acted=false;this.note(`${i+1}. játékos – ${p.turn}. saját kör, ${p.ap} AP.`)}
 guard(i){const p=this.player(i);if(this.phase!=='play')fail('Nincs aktív kör.');if(i!==this.active)fail('Most a másik játékos következik.');return p}
 ifh(c){return !!c&&this.def(c).type==='ifh'}
 legalPlay(i,uid){
  const p=this.player(i),e=this.players[1-i],c=p.hand.find(x=>x.uid===uid);
  const bad=reason=>({ok:false,reason,targets:[]});
  if(this.phase!=='play'||this.active!==i)return bad('Nem a saját aktív köröd.');
  if(!c)return bad('A lap nincs a kézben.');
  const d=this.def(c);if(p.ap<d.play_ap)return bad('Nincs elegendő AP.');
  let targets=[];
  if(d.type==='ifh'){
   if(p.turn<(d.min_own_turn??0))return bad(`Legalább ${d.min_own_turn}. saját kör szükséges.`);
   if(p.placements<(d.min_own_ifh_placements??0))return bad(`Legalább ${d.min_own_ifh_placements} korábbi IFH-lehelyezés szükséges.`);
   if(count(e.walls,()=>true)<(d.min_enemy_walls??0))return bad('Nincs elegendő ellenséges fal.');
   if(count(e.slots,x=>this.ifh(x))<(d.min_enemy_ifh_on_field??0))return bad('Nincs elegendő ellenséges IFH.');
  }
  if(d.type==='ifh'||d.type==='trap')targets=p.slots.flatMap((x,j)=>x?[]:[j]);
  else if(d.type==='wall')targets=p.walls.flatMap((x,j)=>x?[]:[j]);
  else if(d.type==='weapon'||d.type==='armor')targets=p.slots.flatMap((x,j)=>this.ifh(x)&&!x.stone?[j]:[]);
  else if(d.type==='relic')targets=this.relicTargets(i,c);
  return targets.length?{ok:true,targets,reason:''}:bad('Nincs megfelelő szabad mező vagy saját IFH.');
 }
 legalExchange(i){const p=this.player(i),bad=reason=>({ok:false,reason,max:0});
  if(this.phase!=='play'||this.active!==i)return bad('Nem a saját aktív köröd.');
  if(p.ap<2)return bad('A kártyacsere 2 AP-ba kerül.');
  if(p.hand.some(c=>this.legalPlay(i,c.uid).ok))return bad('Van szabályosan kijátszható lapod.');
  const max=Math.min(3,p.hand.length,p.deck.length);return max?{ok:true,max,reason:''}:bad('Nincs eldobható vagy húzható lap.');
 }
 exchange(i,uids){const p=this.guard(i),l=this.legalExchange(i);if(!l.ok)fail(l.reason);
  if(!Array.isArray(uids)||uids.length<1||uids.length>l.max||new Set(uids).size!==uids.length||uids.some(u=>!p.hand.some(c=>c.uid===u)))fail('Válassz 1–3 különböző kézben lévő lapot.');
  const chosen=new Set(uids);p.discard.push(...p.hand.filter(c=>chosen.has(c.uid)));p.hand=p.hand.filter(c=>!chosen.has(c.uid));p.ap-=2;
  p.hand.push(...p.deck.splice(0,uids.length));this.note(`${i+1}. játékos: ${uids.length} lap cseréje (−2 AP).`);if(!p.deck.length)this.finishDeck();
 }
 traps(p,id){return p.slots.filter(x=>x&&MythTeams.rule(x.id)===MythTeams.rule(id)).sort((a,b)=>a.placement-b.placement)}
 consumeTrap(p,c){globalThis.EffectTrace?.trap?.(this,c,p.owner);this.events?.push({kind:'trap',owner:p.owner,id:c.id});p.slots[p.slots.indexOf(c)]=null;p.discard.push(c);this.note(`${this.def(c).name_hu} automatikusan aktiválódott.`)}
 removeGear(p,c,t){const old=c[t];if(!old)return;c[t]=null;p.discard.push(old);if(MythTeams.rule(old.id)==='GR-028'){c.maxHp=this.def(c).hp;c.hp=Math.min(c.hp,c.maxHp)}}
 play(i,uid,target){
  const p=this.guard(i),e=this.players[1-i],legal=this.legalPlay(i,uid);
  if(!legal.ok)fail(legal.reason);if(!legal.targets.includes(target))fail('Érvénytelen célmező.');
  const c=p.hand.find(x=>x.uid===uid),d=this.def(c);
  p.hand.splice(p.hand.indexOf(c),1);p.ap-=d.play_ap;c.placedTurn=p.turn;c.attackReadyTurn=p.turn+1;c.placement=++this.sequence;
  this.note(`${i+1}. játékos: ${d.type==='trap'&&i===1?'Lefordított csapda':d.name_hu} kijátszva (−${d.play_ap} AP).`);
  if(d.type==='ifh'||d.type==='trap'){
   p.slots[target]=c;
   if(d.type==='ifh'){p.placements++;c.acted=false;c.stone=null;c.blessed=c.nectar=c.charmed=c.command=c.suppressed=false;
    if(count(p.slots,x=>this.ifh(x))===3){const t=this.traps(e,'GR-047')[0];if(t){vis(this,t,e.owner,()=>{this.consumeTrap(e,t);for(const x of p.slots)if(this.ifh(x))x.suppressed=true;})}}
   }
  }else if(d.type==='wall')p.walls[target]=c;
  else if(d.type==='relic'){p.discard.push(c);this.resolveRelic(i,c,target);}
  else {
   const host=p.slots[target],t=this.traps(e,'GR-048')[0];
   if(t){vis(this,t,e.owner,()=>{this.consumeTrap(e,t);p.discard.push(c);this.note('Az új felszerelés megsemmisült, hatása nem lépett életbe.');mark(this,t,e.owner,host,i,'Az új felszerelés megsemmisült – nem lépett életbe.');});return}
   this.removeGear(p,host,d.type);host[d.type]=c;
   if(MythTeams.rule(c.id)==='GR-028'){host.maxHp+=5;host.hp+=5}
   const st=this.stats(host);this.note(`${this.def(host).name_hu}: ${st.te} TE, ${st.ve} VE, ${st.hp}/${st.maxHp} ÉE. ${d.name_hu}: ${d.effect_hu}`);
  }
 }
 remove(i,slot){const p=this.guard(i);if(p.ap<1)fail('Nincs elegendő AP.');const c=p.slots[slot];if(!c)fail('Üres mező.');if(c.stone)fail('A kővé dermedt IFH nem távolítható el így.');p.ap--;p.slots[slot]=null;this.removeGear(p,c,'weapon');this.removeGear(p,c,'armor');p.discard.push(c);this.note(`${this.def(c).type==='trap'&&i===1?'Lefordított csapda':this.def(c).name_hu} eltávolítva (−1 AP).`)}
 stats(c){const d=this.def(c);if(c.stone)return {te:0,ve:0,hp:c.hp,maxHp:c.maxHp};
  const weapon=MythTeams.rule(c.weapon?.id),armor=MythTeams.rule(c.armor?.id);
  return {te:d.te==null?null:d.te+(c.nectar?5:0)+(MythTeams.rule(c.id)==='GR-012'&&!c.weapon&&!c.abilityDisabled&&!c.suppressed?5:0),ve:d.ve==null?null:d.ve+(c.nectar?5:0)+(armor==='GR-027'?5:0),hp:c.hp,maxHp:c.maxHp,
   conditionalTE:['GR-021','GR-022','GR-023','GR-024','GR-025'].includes(weapon)||!!c.command,conditionalVE:['GR-030','GR-031'].includes(armor),
   gear:[c.weapon,c.armor].filter(Boolean).map(x=>({name:this.def(x).name_hu,effect:this.def(x).effect_hu,used:!!x.abilityUsed}))};
 }

 passive(c){return !!c&&!c.abilityDisabled&&!c.suppressed&&!c.stone}
 legalAttack(i,slot){
  const p=this.player(i),e=this.players[1-i],c=p.slots[slot],bad=reason=>({ok:false,reason,targets:[],cost:0});
  if(this.phase!=='play'||this.active!==i)return bad('Nem a saját aktív köröd.');
  if(!this.ifh(c))return bad('Nincs támadó IFH ezen a mezőn.');
  if(c.stone)return bad('A karakter kővé dermedt.');if(c.charmed)return bad('A karakter nem támadhat ebben a körben.');
  if(c.acted)return bad('Ez az IFH már cselekedett ebben a körben.');
  const fresh=p.turn<Math.max(c.attackReadyTurn??0,(c.placedTurn??0)+1),hermes=c.releasedTurn!==p.turn&&MythTeams.rule(c.id)==='GR-009'&&c.placedTurn===p.turn&&this.passive(c)&&!c.abilityUsed;
  if(fresh&&!hermes)return bad('A frissen kijátszott IFH csak a következő saját körben támadhat.');
  const cost=this.def(c).attack_ap;
  if(!Number.isInteger(cost)||p.ap<cost)return bad('Nincs elegendő AP a támadáshoz.');
  // Only live objects on this turn can guard structures. Never keep a target list through a wave.
  const alive=x=>this.ifh(x)&&x.hp>0&&!x.defeated;
  const guard=e.slots.findIndex(x=>alive(x)&&MythTeams.rule(x.id)==='GR-004'&&this.passive(x));
  const stoneOK=x=>!x.stone||x.stone.by!==i||p.turn>x.stone.turn;
  const targets=[];
  e.slots.forEach((x,j)=>{if(alive(x)&&(guard<0||j===guard)&&stoneOK(x))targets.push({kind:'ifh',slot:j})});
  if(!fresh){
   const standing=e.walls.flatMap((wall,slot)=>wall?.hp>0?[{kind:'wall',slot}]:[]);
   if(!standing.length)targets.push({kind:'sanctuary',slot:0});
   else if(guard<0)targets.push(...standing);
   p.slots.forEach((x,j)=>{if(x?.stone&&stoneOK(x))targets.push({kind:'ownStone',slot:j})});
  }
  return targets.length?{ok:true,reason:'',targets,cost}:bad(this.def(c).name_hu+' a kijátszás körében csak ellenséges IFH-t támadhat.');
 }
 diomedesBonus(a,t,kind){return kind==='ifh'&&!!t&&!t.stone&&MythTeams.rule(a.id)==='GR-018'&&this.passive(a)&&['chief_god','major_god','god'].includes(this.def(t).rank);}
 attackProfile(a,t,kind,command=a.command){
  // Only equipped live card objects contribute. This profile is authoritative for the
  // rule engine, AI and presentation; no derived display statistic is read back.
  const baseTE=this.stats(a).te,baseVE=kind==='ifh'?this.stats(t).ve:0;
  let te=baseTE,ve=baseVE;const modifiers=[],weapon=MythTeams.rule(a.weapon?.id),armor=MythTeams.rule(t?.armor?.id);
  const add=(stat,n,id)=>{const previous=stat==='TE'?te:ve;const next=Math.max(0,previous+n);if(stat==='TE')te=next;else ve=next;
   id=MythTeams.ref((id===armor?t:a).id.slice(0,2),id);
   modifiers.push({id,name:this.def({id})?.name_hu||'Fővezéri parancs',stat,delta:next-previous});};
  if(command)add('TE',5,'GR-020');
  if(kind==='wall'&&weapon==='GR-022')add('TE',10,weapon);
  if(kind==='ifh'&&!t.stone){
   if(weapon==='GR-021')add('TE',10,weapon);
   if(weapon==='GR-023'&&t.hp<t.maxHp)add('TE',5,weapon);
   if(weapon==='GR-024'&&t.hp===t.maxHp&&t.weapon)add('TE',10,weapon);
   if(armor==='GR-030')add('TE',-5,armor);
   if(armor==='GR-031'&&a.weapon)add('VE',10,armor);
   if(weapon==='GR-025')add('VE',-5,weapon);
  }
  const bonus=this.diomedesBonus(a,t,kind)?5:0;
  if(bonus)modifiers.push({id:a.id,name:this.def(a).name_hu,stat:'sebzés',delta:bonus});
  return {baseTE,baseVE,te,ve,bonus,damage:Math.max(0,te-ve)+bonus,modifiers};
 }
 damageFor(a,t,kind,command=a.command){return this.attackProfile(a,t,kind,command).damage}

 destroyIFH(p,c){
  const j=p.slots.indexOf(c);if(j<0)return;
  p.slots[j]=null;c.hp=0;c.defeated=true;c.stone=null;this.removeGear(p,c,'weapon');this.removeGear(p,c,'armor');p.discard.push(c);this.note(this.def(c).name_hu+' megsemmisült.');
 }
 damageShrine(p,n){p.sanctuary=Math.max(0,p.sanctuary-n);this.note(`${p.owner+1}. játékos szentélye: −${n} ÉE.`)}
 checkShrines(){
  const dead=this.players.map(p=>p.sanctuary<=0);
  if(!dead.some(Boolean))return false;
  const winner=dead.every(Boolean)?null:dead[0]?1:0;
  this.phase='finished';this.result={winner,reason:'sanctuary'};this.players.forEach(p=>p.ap=0);
  this.note(winner===null?'Döntetlen.':`${winner+1}. játékos győzött: a szentély megsemmisült.`);return true
 }
 attack(i,slot,target,choose){
  const p=this.guard(i),e=this.players[1-i],a=p.slots[slot],legal=this.legalAttack(i,slot);
  if(!legal.ok)fail(legal.reason);
  if(!target||!legal.targets.some(t=>t.kind===target.kind&&t.slot===target.slot))fail('Érvénytelen támadási célpont.');
  this.lastAttackAbilities=[]; // presentation events from this exact, valid attack only
  p.ap-=legal.cost;a.acted=true;if(MythTeams.rule(a.id)==='GR-009'&&a.placedTurn===p.turn)a.abilityUsed=true;
  const kind=target.kind;
  this.lastAttack={kind,owner:kind==='ownStone'?i:1-i,slot:target.slot,mitigation:[]};
  let t=kind==='ifh'?e.slots[target.slot]:kind==='wall'?e.walls[target.slot]:kind==='ownStone'?p.slots[target.slot]:null;
  const command=a.command,trace=this.lastAttack;
  const setProfile=()=>{trace.profile=this.attackProfile(a,t,kind,command);trace.diomedesBonus=!!trace.profile.bonus;trace.hpBefore=t?t.hp:e.sanctuary;trace.targetUid=t?.uid??null;
   return trace.profile.damage;};
  let damage=setProfile();a.command=false;a.sandals=false;
  const protect=(name,amount)=>trace.mitigation.push({name,amount});
  const complete=(hp,extra={})=>{trace.hpAfter=hp;trace.appliedDamage=Math.max(0,trace.hpBefore-hp);Object.assign(trace,extra);
   this.note('Tényleges találat: '+trace.appliedDamage+' ÉE'+(trace.mitigation.length?' · '+trace.mitigation.map(x=>x.name).join(', '):'')+'.');};
  const describeProfile=()=>{const q=trace.profile;this.note(`${this.def(a).name_hu} támad (−${legal.cost} AP): ${q.te} TE − ${q.ve} VE${q.bonus?' + '+q.bonus+' sebzés':''}, számított sebzés ${q.damage}.`);for(const m of q.modifiers)this.note(`${m.name}: ${m.delta>=0?'+':''}${m.delta} ${m.stat}.`);};
  describeProfile();
  if(t?.stone){const owner=kind==='ownStone'?p:e;t.hp=Math.max(0,t.hp-damage);this.note(`Kő: ${damage} sebzés, ${t.hp} ÉE.`);if(!t.hp){if(kind==='ownStone'){const old=t.stone;t.stone=null;t.hp=old.hp;t.maxHp=old.maxHp;t.attackReadyTurn=p.turn+1;t.releasedTurn=p.turn;t.acted=true;this.note(this.def(t).name_hu+' kiszabadult.')}else{this.destroyIFH(owner,t);this.revenge?.(owner,p,a)}}complete(Math.max(0,trace.hpBefore-damage));this.checkShrines();return}
  if(kind==='sanctuary'){this.damageShrine(e,damage);complete(e.sanctuary);this.checkShrines();return}
  if(kind==='wall'){
   t.hp=Math.max(0,t.hp-damage);complete(t.hp);this.note(`Fal: ${damage} sebzés, ${t.hp} ÉE.`);
   if(t.hp===0){
    e.walls[target.slot]=null;e.discard.push(t);
    // Both wall traps resolve oldest-first, rechecking whether the last wall is still absent.
    const events=[...this.traps(p,'GR-045').map(c=>[p,c]),...this.traps(e,'GR-050').map(c=>[e,c])].sort((a,b)=>a[1].placement-b[1].placement);
    for(const [owner,c] of events){
     if(MythTeams.rule(c.id)==='GR-045'){vis(this,c,owner.owner,()=>{this.consumeTrap(owner,c);this.damageShrine(e,10)})}
     else if(!e.walls.some(Boolean)){vis(this,c,owner.owner,()=>{this.consumeTrap(owner,c);e.discard.splice(e.discard.indexOf(t),1);t.hp=15;e.walls[target.slot]=t;this.note('A fal visszaépült: 15 ÉE.')})}
    }
   }
   this.checkShrines();return
  }
  // Prototype precedence: attack cancellation (helmet), then eligible traps in placement order,
  // then Achilles before Hector. Cross-effect priority awaits final confirmation.
  const helmetName=this.def({id:MythTeams.ref(e.team,'GR-029')}).name_hu;
  const helmet=()=>{if(!t.stone&&MythTeams.rule(t.armor?.id)==='GR-029'&&!t.armor.abilityUsed){const helmetCard=t.armor;vis(this,helmetCard,e.owner,()=>{t.armor.abilityUsed=true;this.removeGear(e,t,'armor');this.note(helmetName+' meghiúsította a támadást.');mark(this,helmetCard,e.owner,t,e.owner,'A támadás meghiúsult.');});return true}return false};
  if(helmet()){protect(helmetName,damage);complete(t.hp);return;}
  const bless=()=>{if(t.blessed){const hera={id:MythTeams.ref(e.team,'GR-006'),owner:e.owner},blessing=e.team==='EG'?'Ízisz oltalmazó szárnya':e.team==='NO'?'Frigg oltalma':'Héra áldása';vis(this,hera,e.owner,()=>{const prior=damage;damage=Math.max(0,damage-5);protect(blessing,prior-damage);t.blessed=false;this.note(blessing+' csökkentette a sebzést.');mark(this,hera,e.owner,t,e.owner,blessing+': −'+(prior-damage)+' sebzés.');});}};bless();
  const alternatives=()=>e.slots.flatMap((c,j)=>this.ifh(c)&&!c.stone&&c!==t&&(!e.slots.some(x=>MythTeams.rule(x?.id)==='GR-004'&&this.passive(x))||MythTeams.rule(c.id)==='GR-004')?[j]:[]);
  const traps=e.slots.filter(c=>c&&['GR-046','GR-052'].includes(MythTeams.rule(c.id))).sort((a,b)=>a.placement-b.placement);
  for(const trap of traps){
   if(damage<t.hp)continue;
   if(MythTeams.rule(trap.id)==='GR-046'&&['demigod','hero'].includes(this.def(t).rank)) {vis(this,trap,e.owner,()=>{this.consumeTrap(e,trap);const prior=damage;damage=Math.max(0,damage-10);protect(this.def(trap).name_hu,prior-damage);mark(this,trap,e.owner,t,e.owner,'A támadás sebzése '+(prior-damage)+'-val csökkent (legfeljebb 10).');})}
   else if(MythTeams.rule(trap.id)==='GR-052'){
    const opts=alternatives();if(!opts.length)continue;
    const chosen=choose?.(e.owner,opts.map(j=>({slot:j,fieldSlot:j,name:this.def(e.slots[j]).name_hu})),'GR-052');
    const j=opts.includes(chosen)?chosen:opts[0];
    vis(this,trap,e.owner,()=>{this.consumeTrap(e,trap);t=e.slots[j];this.lastAttack.slot=j;trace.mitigation=[];damage=setProfile();protect(this.def(trap).name_hu+' – átirányítás',0);describeProfile();this.note('A támadás új célpontja: '+this.def(t).name_hu+'.');mark(this,trap,e.owner,t,e.owner,'A támadás erre a harcosra irányult át.');});if(helmet()){protect(helmetName,damage);complete(t.hp);return;}bless();
   }
  }
  const deaths=[];
  const harpe=()=>{if(MythTeams.rule(a.weapon?.id)==='GR-026'&&!a.weapon.abilityUsed&&t.weapon){const gear=a.weapon;vis(this,gear,p.owner,()=>{a.weapon.abilityUsed=true;this.removeGear(e,t,'weapon');this.note(this.def(gear).name_hu+' megsemmisítette a célpont fegyverét.');})}};
  if(damage>=t.hp&&MythTeams.rule(t.id)==='GR-013'&&this.passive(t)&&!t.abilityUsed){vis(this,t,e.owner,()=>{
   const event={id:t.id,owner:e.owner,uid:t.uid,slot:e.slots.indexOf(t),before:{...this.stats(t)}};
   t.abilityUsed=true;protect(this.def(t).effect_name_hu,Math.max(0,damage-(t.hp-1)));if(t.hp>1)harpe();t.hp=1;this.note(this.def(t).name_hu+' – '+this.def(t).effect_name_hu+' aktiválódott.');
   event.after={...this.stats(t)};this.lastAttackAbilities.push(event);
   mark(this,t,e.owner,t,e.owner,this.def(t).effect_name_hu+' – 1 ÉE-vel túlélte.');})}
  else{
   const hector=e.slots.find(x=>MythTeams.rule(x?.id)==='GR-017'&&x!==t&&this.passive(x)&&!x.abilityUsed);
   if(damage>=t.hp&&hector){vis(this,hector,e.owner,()=>{
    const event={id:hector.id,owner:e.owner,uid:hector.uid,slot:e.slots.indexOf(hector),before:{...this.stats(hector)},savedUid:t.uid};
    protect(this.def(hector).effect_name_hu,damage);hector.abilityUsed=true;this.destroyIFH(e,hector);deaths.push(hector);this.lastAttackAbilities.push(event);
    this.note(this.def(hector).name_hu+' megmentette a célpontot.');mark(this,hector,e.owner,t,e.owner,this.def(hector).name_hu+' megmentette a harcost.');})}
   else{
    t.hp=Math.max(0,t.hp-damage);this.note(`${this.def(t).name_hu}: ${damage} sebzés, ${t.hp} ÉE.`);
    if(damage>0)harpe();
    if(!t.hp){this.destroyIFH(e,t);deaths.push(t)}
   }
  }
  complete(t.hp);
  if(deaths.length)this.revenge?.(e,p,a);
  this.checkShrines();
 }
 endTurn(i){const p=this.guard(i);p.ap=0;
  this.endEffects?.(i);if(this.phase==='finished')return;
  for(const c of p.slots)if(c){c.suppressed=false;c.charmed=false;c.command=false;c.sandals=false;}for(const c of this.players[1-i].slots)if(c){c.blessed=false;c.nectar=false;}
  let drawn=0;while(p.hand.length<7&&p.deck.length){p.hand.push(p.deck.shift());drawn++;if(!p.deck.length){this.note(`${i+1}. játékos: ${drawn} lap húzása.`);this.finishDeck();return}}
  if(drawn)this.note(`${i+1}. játékos: ${drawn} lap húzása.`);this.startTurn(1-i)
 }
 finishDeck(){const keys=p=>[p.sanctuary,count(p.walls,()=>true),count(p.slots,x=>this.ifh(x)),Number(p.deck.length>0)];const a=keys(this.players[0]),b=keys(this.players[1]);let winner=null;for(let j=0;j<a.length;j++)if(a[j]!==b[j]){winner=a[j]>b[j]?0:1;break}this.phase='finished';this.result={winner,reason:'deck_empty'};this.players.forEach(p=>p.ap=0);this.note(winner===null?'Döntetlen.':`${winner+1}. játékos nyert: pakli elfogyott.`)}
}
return {Game};
});

;/* MYTHRAVION V0.4: active effects, separate from UI. */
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

;/* MYTHRAVION 0.8.8 — narrowly scoped compatibility fixes for 0.8.7. */
(function(root){
'use strict';
function install(Game){
 const proto=Game.prototype, original=proto.finishDeck;
 if(typeof original!=='function')throw new Error('A játékmotor finishDeck művelete hiányzik.');
 if(original.v088)return;
 function finishDeck(...args){
  const result=original.apply(this,args);
  if(this.phase==='finished')this.players.forEach(p=>{p.ap=0;});
  return result;
 }
 finishDeck.v088=true;proto.finishDeck=finishDeck;
}
function chooseTrap(g,difficulty,owner,options,trapId,promptFn){
 if(!Array.isArray(options)||!options.length)return undefined;
 const first=options[0].slot;
 if(owner!==0){
  if(difficulty==='mortal')return first;
  const field=g.players[owner].slots;
  const score=x=>{
   // Moirai's slot is an index into the hit list, not necessarily the field.
   let c=Number.isInteger(x.fieldSlot)?field[x.fieldSlot]:null;
   if(!c&&trapId==='GR-051')c=field.find(y=>y&&g.ifh(y)&&g.def(y).name_hu===x.name);
   if(!c&&trapId!=='GR-051')c=field[x.slot];
   return c&&g.ifh(c)?(g.stats(c).ve||0)+(c.hp||0):0;
  };
  return [...options].sort((a,b)=>score(b)-score(a))[0].slot;
 }
 const title=g.def({id:MythTeams.ref(g.players[owner].team,trapId)}).name_hu+(trapId==='GR-051'?' – válaszd ki a megvédendő lapot':' – válassz új célpontot');
 const raw=promptFn(title+'\n'+options.map(x=>(x.slot+1)+'. '+x.name).join('\n'),String(first+1));
 if(raw===null||String(raw).trim()==='')return first;
 const chosen=Number(raw)-1;
 return options.some(x=>x.slot===chosen)?chosen:first;
}
const api={install,chooseTrap};
if(typeof module==='object'&&module.exports)module.exports=api;
else{root.Stability088=api;install(root.Mythravion.Game);}
})(typeof globalThis==='object'?globalThis:this);

;/* MYTHRAVION V0.6 – fair, bounded tactical AI. No UI or animation dependency. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MythAI=api})(globalThis,function(){'use strict';
const LEVELS={mortal:'Halandó szint',hero:'Hős szint',divine:'Isteni szint'};
const clone=x=>JSON.parse(JSON.stringify(x));
const hidden='__unknown_trap', unknown='__unknown_card';
function view(g,i){
 const x=Object.create(Object.getPrototypeOf(g));
 x.defs=new Map(g.defs);x.defs.set(hidden,{id:hidden,type:'trap',name_hu:'Lefordított csapda'});x.defs.set(unknown,{id:unknown,type:'unknown',name_hu:'Ismeretlen lap'});
 x.phase=g.phase;x.active=g.active;x.sequence=g.sequence;x.result=g.result?clone(g.result):null;x.log=[];x.events=[];x.random=()=>.5;
 x.players=g.players.map((p,k)=>{
  const mask=(n)=>Array.from({length:n},(_,j)=>({id:unknown,uid:`unknown:${k}:${j}`,owner:k}));
  const slots=p.slots.map((c,j)=>!c?null:k!==i&&!g.ifh(c)?{id:hidden,uid:`trap:${k}:${j}`,owner:k,placement:0}:clone(c));
  // Only public zones, own hand, and sizes of hidden zones. Never copy hidden identities or draw order.
  return {owner:k,team:p.team,ap:p.ap,nextApBonus:p.nextApBonus||0,turn:p.turn,placements:p.placements,sanctuary:p.sanctuary,ready:p.ready,mulligan:p.mulligan,slots,walls:clone(p.walls),relic:clone(p.relic),hand:k===i?clone(p.hand):mask(p.hand.length),deck:mask(p.deck.length),discard:k===i?clone(p.discard):[],};
 });return x;
}
function copy(g){const x=Object.create(Object.getPrototypeOf(g));x.defs=g.defs;x.phase=g.phase;x.active=g.active;x.sequence=g.sequence;x.result=g.result?clone(g.result):null;x.players=clone(g.players);x.log=[];x.events=[];x.random=()=>.5;return x}
function cardValue(g,c){if(!c)return 0;const d=g.def(c);if(d.type==='trap')return 5;if(d.type==='wall')return 4+c.hp*.40;if(d.type==='relic')return 3;if(d.type!=='ifh')return 0;
 const s=g.stats(c);if(c.stone)return 3+c.hp*.15;
 let v=7+s.te*.42+s.ve*.28+c.hp*.50+(c.weapon?3:0)+(c.armor?3:0);
 if(!c.abilityUsed&&!c.abilityDisabled&&d.ability_mode==='active_once')v+=2.3;
 if(g.passive(c)&&['GR-004','GR-005','GR-013','GR-017'].includes(MythTeams.rule(c.id))&&!c.abilityUsed)v+=3;
 if(c.blessed)v+=1.6;if(c.charmed)v-=3;if(c.command)v+=2.4;if(c.sandals)v+=1.8;if(c.suppressed)v-=1.4;
 return v;
}
function value(g,i){if(g.phase==='finished')return g.result.winner===i?100000:g.result.winner===null?0:-100000;
 const side=p=>{const units=p.slots.filter(c=>g.ifh(c)),walls=p.walls.filter(Boolean);let n=(p.nextApBonus||0)*4+p.sanctuary*1.15+(p.sanctuary<25?(p.sanctuary-25)*1.2:0)+p.slots.reduce((s,c)=>s+cardValue(g,c),0)+p.walls.reduce((s,c)=>s+cardValue(g,c),0)+cardValue(g,p.relic)+Math.max(0,Math.min(5,p.placements))*1.7;
 if(!walls.length)n-=12+(p.sanctuary<35?10:0);if(!units.length)n-=6; if(units.length===3)n+=2;
 // Estimate next turn's refill without seeing the next cards.
 n+=(p.hand.length+Math.min(Math.max(0,7-p.hand.length),p.deck.length))*.35;
 return n;};return side(g.players[i])-side(g.players[1-i]);}
function actions(g,i){if(g.phase!=='play'||g.active!==i)return [];const p=g.players[i],out=[];
 for(const c of p.hand){const l=g.legalPlay(i,c.uid);if(!l.ok)continue;const d=g.def(c);const targets=['ifh','wall','trap'].includes(d.type)?l.targets.slice(0,1):l.targets;
 for(const target of targets){const host=p.slots[target];if(['weapon','armor'].includes(d.type)&&host?.[d.type]){if(host[d.type].id===c.id)continue;}out.push({kind:'play',uid:c.uid,target,cost:d.play_ap});}}
 for(let j=0;j<3;j++){const a=g.legalAttack(i,j);if(a.ok)for(const t of a.targets)out.push({kind:'attack',j,target:t,cost:a.cost});const b=g.legalAbility(i,j);if(b.ok)for(const t of b.targets)out.push({kind:'ability',j,target:t,cost:b.cost});}
 const r=g.legalRelic(i);if(r.ok)for(const t of r.targets)out.push({kind:'relic',j:0,target:t,cost:r.cost});
 // Voluntary removal is useful to replace a weak unit or an obsolete trap; hard AI considers combinations.
 if(p.ap>=1&&p.slots.every(Boolean)&&p.hand.some(c=>g.def(c).type==='ifh'))for(let j=0;j<3;j++)if(!p.slots[j].stone)out.push({kind:'remove',j,cost:1});
 return out;
}
function apply(g,i,a){switch(a.kind){case 'play':return g.play(i,a.uid,a.target);case 'attack':return g.attack(i,a.j,a.target);case 'ability':return g.activate(i,a.j,a.target,{order:[0,1,2]});case 'relic':return g.activateRelic(i,a.target);case 'remove':return g.remove(i,a.j)}}
function tactical(g,i,a){const p=g.players[i],e=g.players[1-i];let bonus=0;
 if(a.kind==='play'){const c=p.hand.find(c=>c.uid===a.uid),d=g.def(c);if(d.type==='ifh')bonus+=2;if(d.type==='trap'&&p.slots.filter(x=>g.ifh(x)).length<1)bonus-=6;if(d.type==='weapon'||d.type==='armor'){const host=p.slots[a.target];if(host[d.type])bonus-=3;if(MythTeams.rule(c.id)==='GR-021'&&e.slots.some(x=>g.ifh(x)))bonus+=3;if(MythTeams.rule(c.id)==='GR-025'&&e.slots.some(x=>g.ifh(x)&&g.stats(x).ve>=5))bonus+=2;if(MythTeams.rule(c.id)==='GR-022'&&e.walls.some(Boolean))bonus+=2;if(MythTeams.rule(c.id)==='GR-024'&&e.slots.some(x=>g.ifh(x)&&x.hp===x.maxHp&&x.weapon))bonus+=2;if(MythTeams.rule(c.id)==='GR-023'&&e.slots.some(x=>g.ifh(x)&&x.hp<x.maxHp))bonus+=2;}if(d.type==='relic')bonus+=.5;}
 if(a.kind==='ability'){const c=p.slots[a.j];if(MythTeams.rule(c.id)==='GR-016')bonus+=.9;if(MythTeams.rule(c.id)==='GR-010')bonus+=3;if(MythTeams.rule(c.id)==='GR-003'&&p.slots.every(Boolean))bonus+=4;if(MythTeams.rule(c.id)==='GR-015')bonus+=2;}
 if(a.kind==='attack'&&a.target.kind==='sanctuary')bonus+=2;
 return bonus;
}
function children(g,i){const base=value(g,i),out=[];for(const a of actions(g,i)){const next=copy(g);try{apply(next,i,a)}catch{continue}const delta=value(next,i)-base;const b=tactical(g,i,a);out.push({a,next,delta,bonus:b,score:delta+b});}return out;}
function choose(g,i,level='hero',random=Math.random){if(!LEVELS[level])throw Error('Válassz nehézségi szintet.');const s=view(g,i);if(level==='divine')return divine(s,i);const base=value(s,i),c=children(s,i);const exchange=()=>{const l=g.legalExchange(i);if(!l.ok)return null;const p=g.players[i];const weight=x=>{const d=g.def(x);return d.type==='ifh'?20+(d.te||0):d.type==='wall'?18:d.type==='trap'?8:5};return {kind:'exchange',uids:[...p.hand].sort((a,b)=>weight(a)-weight(b)).slice(0,l.max).map(x=>x.uid),cost:2}};if(!c.length)return exchange();
 if(level==='mortal'){const opts=c.filter(x=>x.a.kind!=='remove'&&x.delta>=0&&(x.score>0||x.a.kind==='play'));if(!opts.length)return exchange();const weighted=opts.map(x=>({x,w:Math.max(1,Math.min(12,1+x.score*.25))}));let r=random()*weighted.reduce((n,z)=>n+z.w,0);for(const z of weighted){r-=z.w;if(r<=0)return z.x.a}return weighted.at(-1).x.a;}
 if(level==='hero'){c.sort((a,b)=>b.score/Math.max(1,b.a.cost*.7)-a.score/Math.max(1,a.a.cost*.7));return c[0].score>.05?c[0].a:exchange();}
 return exchange();
}
// The planner only receives the filtered view. No unknown card is opened in search.
const ruleNo=c=>Number(c?.id?.slice(-3))||0;
function improveHand(hand){
 const quick=hand.filter(d=>d.type==='ifh'&&!(d.min_own_turn>1));
 if(quick.length<2&&!quick.some(d=>[8,12].includes(ruleNo(d))))return true;
 return !quick.some(d=>d.te>=10&&(d.hp>=15||d.id.endsWith('-012')))&&quick.length<3;
}
function fork(g){
 const piece=c=>c&&({...c,weapon:c.weapon&&{...c.weapon},armor:c.armor&&{...c.armor},stone:c.stone&&{...c.stone}});
 const z=Object.create(Object.getPrototypeOf(g));z.defs=g.defs;z.sequence=g.sequence;z.active=g.active;z.phase=g.phase;z.result=g.result;
 z.players=g.players.map(p=>({...p,hand:p.hand.map(piece),deck:p.deck.slice(),discard:p.discard.map(piece),slots:p.slots.map(piece),walls:p.walls.map(piece)}));
 z.log=[];z.events=[];z.random=()=>.5;z.note=()=>{};
 return z;
}
function sideScore(g,p,enemy){
 const walls=p.walls.filter(Boolean),units=p.slots.filter(c=>g.ifh(c)&&!c.stone);
 const eUnits=enemy.slots.filter(c=>g.ifh(c)&&!c.stone);
 let score=p.sanctuary*3.4-Math.max(0,23-p.sanctuary)*1.45
  +Math.min(5,p.placements)*2.25+(p.nextApBonus||0)*6+Math.min(6,p.hand.length)*.40;
 score+=walls.length?10+walls.length*4+walls.reduce((n,w)=>n+w.hp*1.85,0):-11;
 if(!enemy.walls.some(Boolean)&&units.length)score+=6;
 const hasHero=eUnits.some(c=>['hero','demigod'].includes(g.def(c).rank));
 for(const c of p.slots){
  if(!c)continue;
  const n=ruleNo(c);
  if(!g.ifh(c)){
   let v=({45:12,46:4,47:5,48:8,49:7,50:9,51:3,52:4})[n]||3;
   if(n===45&&!enemy.walls.some(Boolean)||n===50&&!walls.length)v=.15;
   if(n===47&&eUnits.length===2)v+=4;
   if(n===46&&!units.some(x=>['hero','demigod'].includes(g.def(x).rank)))v=1;
   if(n===52&&units.length<2)v=1;
   if(n===50&&walls.length===1)v+=6;
   score+=v-(units.length===0?2:0);continue;
  }
  if(c.stone){score+=1;continue}
  const d=g.def(c),st=g.stats(c),ready=!c.abilityDisabled&&!c.suppressed&&!c.abilityUsed;
  let v=3.8+st.te*.51+st.ve*.47+c.hp*.59+Math.min(3,c.hp*.38);
  v+=(st.te/d.attack_ap-8)*1.75;if(c.charmed)v-=6;
  if(ready){
   v+=({1:13,2:11,3:5,4:16,5:13,6:2,7:4,8:10,9:1,10:3,11:5,13:5,14:8,15:1,16:1,17:6,18:4,19:3,20:4})[n]||0;
   if(n===5)v+=eUnits.length*3;
   if(n===18&&!hasHero)v+=2;
   if(n===4&&walls.length)v+=5;
   if(n===8&&enemy.sanctuary<=10)v+=35;
  }
  const wp=ruleNo(c.weapon),ar=ruleNo(c.armor);
  if(wp)v+=({21:9,22:enemy.walls.some(Boolean)?4:0,23:2.5,24:2.5,25:5,26:!c.weapon.abilityUsed?4:0})[wp]||0;
  if(ar)v+=({29:6,30:6,31:4,32:3})[ar]||0;
  if(c.charmed)v-=6;if(c.blessed)v+=2;if(c.command)v+=1;
  score+=v*0.68;
 }
 if(!units.length)score-=18;
 return score;
}
function total(g,i){
 if(g.phase==='finished')return g.result.winner===null?0:g.result.winner===i?1e6:-1e6;
 return sideScore(g,g.players[i],g.players[1-i])-sideScore(g,g.players[1-i],g.players[i]);
}
// Equal positions reached by commuting actions need only one search branch.
function signature(g){
 const key=c=>!c?'-':[c.id,c.hp,+!!c.acted,+!!c.abilityUsed,+!!c.abilityDisabled,!!c.stone?1:0,c.weapon?.id,c.armor?.id,+!!c.weapon?.abilityUsed,+!!c.command,+!!c.charmed,+!!c.blessed,+!!c.nectar,+!!c.suppressed,c.attackReadyTurn,c.placement].join('.');
 return g.players.map(p=>[p.ap,p.sanctuary,p.nextApBonus,p.placements,p.walls.map(c=>c?.hp||0).join('.'),p.slots.map(key).join('/'),p.hand.map(c=>c.id).join('/'),p.discard.map(c=>c.id).sort().join('/')].join('|')).join('#');
}
function bestExchange(g,i){
 const l=g.legalExchange(i);if(!l.ok)return null;
 const p=g.players[i],hasUnits=p.slots.some(c=>g.ifh(c)),hasWall=p.walls.some(Boolean);
 const keep=c=>{
  const d=g.def(c),n=ruleNo(c);
  if(d.type==='ifh')return 17+Math.min(20,d.te)+Math.min(20,d.hp)*.6-(d.min_own_ifh_placements>p.placements+1?28:0)+([5,12,8].includes(n)?6:0);
  if(d.type==='wall')return hasWall?12:30;
  if(d.type==='trap')return [45,50,48].includes(n)?15:6;
  return hasUnits&&[21,22,25,29,30,35].includes(n)?17:4;
 };
 const sorted=[...p.hand].sort((a,b)=>keep(a)-keep(b));
 return {kind:'exchange',cost:2,uids:sorted.slice(0,Math.max(1,Math.min(l.max,sorted.filter(c=>keep(c)<=14).length))).map(c=>c.uid)};
}
function successors(g,i,reply=false){
 let list=actions(g,i);
 if(reply)list=list.filter(a=>a.kind==='ability'||a.kind==='attack');
 const seen=new Set(),out=[];
 for(const a of list){
  // Identical wall cards are equivalent, but different wall HP can change a win this turn.
  let key;
  if(a.kind==='play'){
   const c=g.players[i].hand.find(x=>x.uid===a.uid);
   if(g.def(c).type==='wall')key='wall';
  }else if(a.kind==='attack'&&a.target.kind==='wall')key=a.j+'w'+g.players[1-i].walls[a.target.slot].hp;
  if(key&&seen.has(key))continue;if(key)seen.add(key);
  const z=fork(g);
  apply(z,i,a);
  out.push({g:z,a});
 }
 return out;
}
function replies(position,i){
 if(position.phase==='finished')return total(position,i);
 const mover=1-i;
 let frontier=[position],worst=Infinity;
 const seen=new Set();
 for(let depth=0;depth<=Math.min(4,position.players[mover].ap)&&frontier.length;depth++){
  const next=[];
  for(const z of frontier){
   const passed=fork(z);
   if(passed.phase==='play')passed.endTurn(mover);
   worst=Math.min(worst,total(passed,i));
   if(worst<=-1e6)return worst;
   if(z.phase==='finished'||z.players[mover].ap<=0)continue;
   for(const n of successors(z,mover,true)){
    if(n.g.phase==='finished'&&n.g.result.winner===mover)return -1e6;
    const k=signature(n.g);if(seen.has(k))continue;seen.add(k);
    next.push({g:n.g,score:total(n.g,i)});
   }
  }
  next.sort((a,b)=>a.score-b.score);frontier=next.slice(0,6).map(x=>x.g);
 }
 return worst;
}
function divine(g,i){
 const available=g.players[i].ap;
 if(!available)return null;
 let layer=[{g,first:null,score:total(g,i)}];
 const finals=[],seen=new Set(),ended=new Set();
 for(let depth=0;depth<=Math.min(available,4)&&layer.length;depth++){
  const next=[];
  for(const current of layer){
   const z=current.g;
   const stop=fork(z);
   if(stop.phase==='play')stop.endTurn(i);
   const stopKey=signature(stop);
   if(!ended.has(stopKey)){
    ended.add(stopKey);
    const score=total(stop,i)+((g.players[i].hand.length-z.players[i].hand.length)*2.1);
    if(score>=1e6&&current.first)return current.first;
    finals.push({first:current.first,g:stop,score});
   }
   if(z.phase!=='play'||!z.players[i].ap||depth===available)continue;
   for(const n of successors(z,i)){
    const first=current.first||n.a;
    if(n.g.phase==='finished'&&n.g.result.winner===i)return first;
    const key=signature(n.g);if(seen.has(key))continue;seen.add(key);
    const score=total(n.g,i);
    // Keep preparations for same-turn attacks even before the blow is dealt.
    const extra=n.a.kind==='play'&&n.g.players[i].slots[n.a.target]?.weapon?2:0;
    next.push({g:n.g,score:score+extra,first});
   }
  }
  next.sort((a,b)=>b.score-a.score);layer=next.slice(0,depth===0?28:22);
 }
 finals.sort((a,b)=>b.score-a.score);
 let best=-Infinity,move=null;
 for(const f of finals.slice(0,14)){
  const reply=replies(f.g,i);
  const score=reply<=-1e6?reply+f.score*.05:reply*0.38+f.score*0.62;
  if(score>best+.001){move=f.first;best=score}
 }
 if(move)return move;
 return bestExchange(g,i);
}

function opening(g,i,level){const p=g.players[i];if(level==='mortal')return false;const defs=p.hand.map(c=>g.def(c));if(level==='divine')return improveHand(defs);return !defs.some(d=>d.type==='ifh'&&!(d.min_own_turn>1)&&!(d.min_own_ifh_placements>0));}
function order(g,i){return g.players[i].deck.slice(0,3).map((c,j)=>({j,d:g.def(c)})).sort((a,b)=>{const weight=d=>d.type==='ifh'&&!(d.min_own_turn>g.players[i].turn+1)?20+(d.te||0):d.type==='wall'?14:d.type==='weapon'||d.type==='armor'?10:5;return weight(b.d)-weight(a.d)}).map(x=>x.j);}
return {LEVELS,choose,opening,order,view,actions};
});

onmessage=({data:{position,side}})=>{
 const g=Object.assign(Object.create(Mythravion.Game.prototype),position);
 postMessage(MythAI.choose(g,side,'divine'));
};
