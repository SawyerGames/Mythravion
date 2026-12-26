/* MYTHRAVION V0.6 – fair, bounded tactical AI. No UI or animation dependency. */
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
