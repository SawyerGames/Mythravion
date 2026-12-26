/* MYTHRAVION v0.10.3 — single authoritative attack calculation and actual outcome trace. */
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
