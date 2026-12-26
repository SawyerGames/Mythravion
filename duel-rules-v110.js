/* A duel has two perspectives. The engine's player zero is always this device.
   Network seats (green 0 / red 1) and card UIDs stay constant on both devices. */
(function(root){
'use strict';
function assert(ok,reason='Érvénytelen lépés.'){if(!ok)throw new Error(reason)}
function generator(seed){
 let state=seed>>>0;
 return function(){
  state=(state+0x6D2B79F5)>>>0;
  let t=state;t=Math.imul(t^(t>>>15),t|1);
  t^=t+Math.imul(t^(t>>>7),t|61);
  return ((t^(t>>>14))>>>0)/4294967296;
 };
}
function create(Game,data,seed,seat,hostTeam,guestTeam){
 assert(MythTeams.valid(hostTeam)&&MythTeams.valid(guestTeam)&&guestTeam!==hostTeam,'Érvénytelen csapat.');
 assert(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff&&(seat===0||seat===1));
 const g=new Game(data,{random:generator(seed),team:hostTeam,opponent:guestTeam});
 if(seat===1){
  g.players.reverse();g.active^=1;
  for(const p of g.players){
   p.owner^=1;
   for(const c of [...p.deck,...p.hand,...p.walls])c.owner=p.owner;
  }
 }
 return g;
}
function redraw(g,seat,seed,i){
 // Two independent shuffles also work when both players request a redraw at once.
 const random=g.random;
 g.random=generator(seed^((seat^i)===0?0x54f33da1:0xcab2a49f));
 try{g.mulligan(i)}finally{g.random=random}
}
function canonical(g,seat){
 const result=g.result?{reason:g.result.reason,winner:g.result.winner==null?null:g.result.winner^seat}:null;
 return JSON.stringify([g.phase,g.active^seat,g.sequence,result,g.players[seat],g.players[1-seat]],
   (key,x)=>(key==='owner'||key==='by')&&Number.isInteger(x)?x^seat:x);
}
async function fingerprint(g,seat){
 const bytes=new TextEncoder().encode(canonical(g,seat));
 const hash=await root.crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function clone(g){
 const x=Object.create(Object.getPrototypeOf(g));
 Object.assign(x,{defs:g.defs,random:g.random,phase:g.phase,sequence:g.sequence,active:g.active,
  players:JSON.parse(JSON.stringify(g.players)),log:[],events:[],result:null,lastAttack:null,lastAttackAbilities:[]});
 return x;
}
function command(g,i,a){
 assert(g.phase==='play'&&g.active===i&&a&&typeof a.kind==='string','A másik játékos következik.');
 const p=g.players[i],kind=a.kind,j=a.j,slot=Number.isInteger(j)&&j>=0&&j<3;
 const card=uid=>p.hand.some(c=>c.uid===uid);
 if(kind==='play'){
  assert(card(a.uid)&&g.legalPlay(i,a.uid).targets.includes(a.target));
  return {kind,uid:a.uid,target:a.target};
 }
 if(kind==='end')return {kind};
 if(kind==='remove'){
  assert(slot&&p.ap>=1&&p.slots[j]&&!p.slots[j].stone);return {kind,j};
 }
 if(kind==='exchange'){
  const l=g.legalExchange(i);
  assert(l.ok&&Array.isArray(a.uids)&&a.uids.length>0&&a.uids.length<=l.max&&new Set(a.uids).size===a.uids.length&&a.uids.every(card));
  return {kind,uids:[...a.uids]};
 }
 assert((kind==='attack'||kind==='ability')&&slot);
 const legal=kind==='attack'?g.legalAttack(i,j):g.legalAbility(i,j);
 const target=legal.targets.find(t=>t.kind===a.target?.kind&&t.slot===a.target?.slot);
 assert(legal.ok&&target);
 const out={kind,j,target};
 if(kind==='ability'&&MythTeams.rule(p.slots[j].id)==='GR-016'){
  assert(Array.isArray(a.order)&&a.order.length===3&&new Set(a.order).size===3&&a.order.every(k=>[0,1,2].includes(k)));
  out.order=a.order.slice();
 }
 return out;
}
function apply(g,i,a,choose){
 switch(a.kind){
  case 'play':return g.play(i,a.uid,a.target);
  case 'attack':return g.attack(i,a.j,a.target,choose);
  case 'ability':return g.activate(i,a.j,a.target,{order:a.order,choose});
  case 'end':return g.endTurn(i);
  case 'exchange':return g.exchange(i,a.uids);
  case 'remove':return g.remove(i,a.j);
  default:throw Error('Ismeretlen művelet.');
 }
}
// A simulation can request a defending player's choice without touching the live game.
function preview(g,i,input,choices=[]){
 const a=command(g,i,input),next=clone(g);
 let n=0,needed=null;
 apply(next,i,a,(owner,options,trapId)=>{
  assert(owner===1-i&&options.length>0);
  const decision=choices[n++];
  if(decision===undefined){
   if(!needed)needed={trapId,options};
   return options[0].slot;
  }
  assert(options.some(t=>t.slot===decision),'Érvénytelen csapdacélpont.');
  return decision;
 });
 assert(n>=choices.length);
 return {a,next,needed};
}
const api={generator,create,redraw,canonical,fingerprint,command,apply,preview};
if(typeof module==='object'&&module.exports)module.exports=api;else root.DuelRules=api;
})(globalThis);
