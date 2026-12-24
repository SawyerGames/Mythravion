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
function choose(g,i,level='hero',random=Math.random){if(!LEVELS[level])throw Error('Válassz nehézségi szintet.');const s=view(g,i),base=value(s,i),c=children(s,i);const exchange=()=>{const l=g.legalExchange(i);if(!l.ok)return null;const p=g.players[i];const weight=x=>{const d=g.def(x);return d.type==='ifh'?20+(d.te||0):d.type==='wall'?18:d.type==='trap'?8:5};return {kind:'exchange',uids:[...p.hand].sort((a,b)=>weight(a)-weight(b)).slice(0,l.max).map(x=>x.uid),cost:2}};if(!c.length)return exchange();
 if(level==='mortal'){const opts=c.filter(x=>x.a.kind!=='remove'&&x.delta>=0&&(x.score>0||x.a.kind==='play'));if(!opts.length)return exchange();const weighted=opts.map(x=>({x,w:Math.max(1,Math.min(12,1+x.score*.25))}));let r=random()*weighted.reduce((n,z)=>n+z.w,0);for(const z of weighted){r-=z.w;if(r<=0)return z.x.a}return weighted.at(-1).x.a;}
 if(level==='hero'){c.sort((a,b)=>b.score/Math.max(1,b.a.cost*.7)-a.score/Math.max(1,a.a.cost*.7));return c[0].score>.05?c[0].a:exchange();}
 // Beam search across actual legal action sequences within the current AP budget.
 // Re-plan after every real action, since hidden traps may change the outcome.
 let frontier=c.map(x=>({g:x.next,first:x.a,score:x.score,bonus:x.bonus})).sort((a,b)=>b.score-a.score).slice(0,12),best=frontier[0];
 for(let depth=1;depth<5&&frontier.length;depth++){const next=[];for(const f of frontier){for(const z of children(f.g,i)){const bonus=f.bonus+z.bonus*.65,score=value(z.next,i)-base+bonus;const n={g:z.next,first:f.first,score,bonus};if(score>best.score+.001)best=n;next.push(n);}}frontier=next.sort((a,b)=>b.score-a.score).slice(0,12);}
 return best.score>.05?best.first:exchange();
}
function opening(g,i,level){const p=g.players[i];if(level==='mortal')return false;const defs=p.hand.map(c=>g.def(c));return !defs.some(d=>d.type==='ifh'&&!(d.min_own_turn>1)&&!(d.min_own_ifh_placements>0));}
function order(g,i){return g.players[i].deck.slice(0,3).map((c,j)=>({j,d:g.def(c)})).sort((a,b)=>{const weight=d=>d.type==='ifh'&&!(d.min_own_turn>g.players[i].turn+1)?20+(d.te||0):d.type==='wall'?14:d.type==='weapon'||d.type==='armor'?10:5;return weight(b.d)-weight(a.d)}).map(x=>x.j);}
return {LEVELS,choose,opening,order,view,actions};
});
