/* MYTHRAVION – core engine 0.1 (V4.1 reference). No UI dependency. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Mythravion=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const TYPES={ifh:20,weapon:6,armor:6,relic:4,wall:8,trap:8};
const fail=m=>{throw new Error(m)};
const count=(a,f)=>a.filter(x=>x&&f(x)).length;
class Game{
 constructor(data,{random=Math.random}={}){
  if(!Array.isArray(data.cards)||data.cards.length!==52||new Set(data.cards.map(c=>c.id)).size!==52)fail('Hibás kártyaadatbázis.');
  for(const [t,n] of Object.entries(TYPES))if(count(data.cards,c=>c.type===t)!==n)fail('Hibás pakliösszetétel: '+t);
  this.defs=new Map(data.cards.map(c=>[c.id,Object.freeze({...c})]));this.random=random;this.reset();
 }
 shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 reset(){
  this.sequence=0;this.phase='setup';this.active=this.random()<.5?0:1;this.result=null;this.log=[];
  this.players=[0,1].map(owner=>({owner,deck:this.shuffle([...this.defs.values()].map(d=>({uid:owner+':'+d.id,id:d.id,owner,hp:d.hp??null,maxHp:d.hp??null,weapon:null,armor:null,placedTurn:0,acted:false,abilityUsed:false,abilityDisabled:false,suppressed:false,placement:0}))),hand:[],discard:[],slots:[null,null,null],walls:[null,null,null],relic:null,ap:0,turn:0,placements:0,mulligan:false,ready:false,sanctuary:100}));
  for(const p of this.players)p.hand.push(...p.deck.splice(0,7));
  this.note('Új mérkőzés. Mindkét játékos 7 lapot kapott.');
 }
 def(c){return this.defs.get(c.id)}
 note(s){this.log.push(s)}
 player(i){if(i!==0&&i!==1)fail('Ismeretlen játékos.');return this.players[i]}
 mulligan(i){const p=this.player(i);if(this.phase!=='setup'||p.ready||p.mulligan)fail('A kezdőkézcsere már nem elérhető.');p.deck=this.shuffle(p.deck.concat(p.hand));p.hand=p.deck.splice(0,7);p.mulligan=true;this.note(`${i+1}. játékos: kezdőkézcsere.`)}
 ready(i){const p=this.player(i);if(this.phase!=='setup'||p.ready)fail('A kezdőkéz már elfogadva.');p.ready=true;if(this.players.every(x=>x.ready)){this.phase='play';this.startTurn(this.active)}}
 startTurn(i){this.active=i;const p=this.players[i];p.turn++;p.ap=3;for(const c of p.slots)if(c)c.acted=false;this.note(`${i+1}. játékos – ${p.turn}. saját kör, 3 AP.`)}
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
  else if(d.type==='weapon'||d.type==='armor')targets=p.slots.flatMap((x,j)=>this.ifh(x)?[j]:[]);
  else if(d.type==='relic')targets=p.relic?[]:[0];
  return targets.length?{ok:true,targets,reason:''}:bad('Nincs megfelelő szabad mező vagy saját IFH.');
 }
 traps(p,id){return p.slots.filter(x=>x&&x.id===id).sort((a,b)=>a.placement-b.placement)}
 consumeTrap(p,c){p.slots[p.slots.indexOf(c)]=null;p.discard.push(c);this.note(`${this.def(c).name_hu} automatikusan aktiválódott.`)}
 removeGear(p,c,t){const old=c[t];if(!old)return;c[t]=null;p.discard.push(old);if(old.id==='GR-028'){c.maxHp=this.def(c).hp;c.hp=Math.min(c.hp,c.maxHp)}}
 play(i,uid,target){
  const p=this.guard(i),e=this.players[1-i],legal=this.legalPlay(i,uid);
  if(!legal.ok)fail(legal.reason);if(!legal.targets.includes(target))fail('Érvénytelen célmező.');
  const c=p.hand.find(x=>x.uid===uid),d=this.def(c);
  p.hand.splice(p.hand.indexOf(c),1);p.ap-=d.play_ap;c.placedTurn=p.turn;c.placement=++this.sequence;
  this.note(`${i+1}. játékos: ${d.type==='trap'&&i===1?'Lefordított csapda':d.name_hu} kijátszva (−${d.play_ap} AP).`);
  if(d.type==='ifh'||d.type==='trap'){
   p.slots[target]=c;
   if(d.type==='ifh'){p.placements++;c.acted=false;
    if(count(p.slots,x=>this.ifh(x))===3){const t=this.traps(e,'GR-047')[0];if(t){this.consumeTrap(e,t);for(const x of p.slots)if(this.ifh(x))x.suppressed=true}}
   }
  }else if(d.type==='wall')p.walls[target]=c;
  else if(d.type==='relic')p.relic=c;
  else {
   const host=p.slots[target],t=this.traps(e,'GR-048')[0];
   if(t){this.consumeTrap(e,t);p.discard.push(c);this.note('Az új felszerelés megsemmisült, hatása nem lépett életbe.');return}
   this.removeGear(p,host,d.type);host[d.type]=c;
   if(c.id==='GR-028'){host.maxHp+=5;host.hp+=5}
  }
 }
 remove(i,slot){const p=this.guard(i);if(p.ap<1)fail('Nincs elegendő AP.');const c=p.slots[slot];if(!c)fail('Üres mező.');p.ap--;p.slots[slot]=null;this.removeGear(p,c,'weapon');this.removeGear(p,c,'armor');p.discard.push(c);this.note(`${this.def(c).type==='trap'&&i===1?'Lefordított csapda':this.def(c).name_hu} eltávolítva (−1 AP).`)}
 stats(c){const d=this.def(c);return {te:d.te==null?null:d.te+(c.weapon?.id==='GR-021'?5:0)+(c.id==='GR-012'&&!c.weapon&&!c.abilityDisabled&&!c.suppressed?5:0),ve:d.ve==null?null:d.ve+(c.armor?.id==='GR-027'?5:0),hp:c.hp,maxHp:c.maxHp}}
 endTurn(i){const p=this.guard(i);p.ap=0;
  // Combat and end-of-turn damage are deliberately unavailable in this version.
  for(const c of p.slots)if(c)c.suppressed=false;
  while(p.hand.length<7&&p.deck.length){p.hand.push(p.deck.shift());if(!p.deck.length){this.finishDeck();return}}
  this.startTurn(1-i)
 }
 finishDeck(){const keys=p=>[p.sanctuary,count(p.walls,()=>true),count(p.slots,x=>this.ifh(x)),Number(p.deck.length>0)];const a=keys(this.players[0]),b=keys(this.players[1]);let winner=null;for(let j=0;j<a.length;j++)if(a[j]!==b[j]){winner=a[j]>b[j]?0:1;break}this.phase='finished';this.result={winner,reason:'deck_empty'};this.note(winner===null?'Döntetlen.':`${winner+1}. játékos nyert: pakli elfogyott.`)}
}
return {Game};
});
