/* Player-only achievement telemetry. Not part of the game state or AI simulations. */
(function(root){'use strict';
const counters=['kills','petrified','revived','wallsBuilt','traps','shrines'];
const blank=()=>Object.fromEntries(counters.map(k=>[k,0]));
const tracked=new WeakMap();
function attach(game){tracked.set(game,{counts:blank(),actor:null});}
function snapshot(game){return {...(tracked.get(game)?.counts||blank())};}
function actor(game,i,fn){const t=tracked.get(game);if(!t)return fn();const old=t.actor;t.actor=i;try{return fn()}finally{t.actor=old;}}
function add(g,k,n=1){const t=tracked.get(g);if(t)t.counts[k]+=n;}
function install(Game,trace){const p=Game.prototype;if(p.__progression093)return;Object.defineProperty(p,'__progression093',{value:true});
 const wrap=(key,fn)=>{const old=p[key];if(typeof old!=='function')throw Error('Hiányzó motorművelet: '+key);p[key]=function(...args){if(!tracked.has(this))return old.apply(this,args);return fn(this,old,args);};};
 for(const key of ['attack','endTurn'])wrap(key,(g,old,a)=>actor(g,a[0],()=>old.apply(g,a)));
 wrap('play',(g,old,a)=>actor(g,a[0],()=>{const c=g.players[a[0]].hand.find(x=>x.uid===a[1]),wall=c&&g.def(c).type==='wall';const r=old.apply(g,a);if(a[0]===0&&wall&&g.players[0].walls[a[2]]===c)add(g,'wallsBuilt');return r;}));
 wrap('activate',(g,old,a)=>actor(g,a[0],()=>{const c=g.players[a[0]].slots[a[1]],target=a[2];const victim=target&&g.players[1-a[0]].slots[target.slot],revived=target&&g.players[a[0]].discard[target.slot];const wasStone=!!victim?.stone;const r=old.apply(g,a);if(a[0]===0){if(MythTeams.rule(c?.id)==='GR-014'&&victim?.stone&&!wasStone)add(g,'petrified');if(MythTeams.rule(c?.id)==='GR-003'&&revived&&!revived.defeated&&[...g.players[0].slots,...g.players[0].hand].includes(revived))add(g,'revived');}return r;}));
 wrap('destroyIFH',(g,old,a)=>{const [p,c]=a,was=p.slots.includes(c);const r=old.apply(g,a);if(was&&p.owner===1&&tracked.get(g).actor===0&&c.defeated&&!p.slots.includes(c))add(g,'kills');return r;});
 wrap('damageShrine',(g,old,a)=>{const [p]=a,before=p.sanctuary;const r=old.apply(g,a);if(p.owner===1&&before>0&&p.sanctuary===0&&tracked.get(g).actor===0)add(g,'shrines');return r;});
 wrap('consumeTrap',(g,old,a)=>{const [p,c]=a,was=p.slots.includes(c);const r=old.apply(g,a);if(p.owner===0&&was&&!p.slots.includes(c)&&p.discard.includes(c))add(g,'traps');return r;});
 wrap('fixedHit',(g,old,a)=>a[3]?.owner!=null?actor(g,a[3].owner,()=>old.apply(g,a)):old.apply(g,a));
 // Explicit nested sources (trap, reflection, passive) override the outer actor.
 if(trace){const old=trace.scope;trace.scope=function(g,c,owner,fn,...rest){return actor(g,owner,()=>old.call(this,g,c,owner,fn,...rest));};}
}
const api={counters,blank,attach,snapshot,install};if(typeof module==='object'&&module.exports)module.exports=api;else{root.MythProgress=api;install(root.Mythravion.Game,root.EffectTrace);}
})(globalThis);
