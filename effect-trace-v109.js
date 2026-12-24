/* V0.9.2: presentation-only journal of actual game mutations.
   Never used by the AI. Hidden hands are not included in presentation snapshots. */
(function(root){
'use strict';
const flags={blessed:'Héra áldása',nectar:'Isteni nektár',charmed:'Támadási tilalom',command:'Fővezéri parancs (+5 TE a következő támadásra)',suppressed:'Képességek blokkolva',abilityDisabled:'Különleges képesség letiltva',abilityUsed:'Egyszeri képesség elhasználva',stone:'Kővé dermedt'};
function describe(g,c,owner,role='effect'){
 if(!c)return null;
 const d=g.def(c);if(!d)return null;
 return {id:d.id,name:d.name_hu,owner:owner??c.owner,role,stats:{...g.stats(c)},type:d.type};
}
function state(g,c,i,kind,slot,location){
 const d=g.def(c),st=g.stats(c);
 return {key:c.uid,id:c.id,name:d.name_hu,owner:i,kind,slot,location,stats:{te:st.te??null,ve:st.ve??null,hp:st.hp??null,maxHp:st.maxHp??null,conditionalTE:!!st.conditionalTE,conditionalVE:!!st.conditionalVE},
 weapon:c.weapon?.id||null,armor:c.armor?.id||null,flags:Object.fromEntries(Object.keys(flags).map(k=>[k,!!c[k]])),defeated:!!c.defeated};
}
function snap(g,known=new Set()){
 const m=new Map();
 for(const p of g.players){
  const i=p.owner;
  m.set(`${i}:sanctuary`,{key:`${i}:sanctuary`,name:'Szentély',owner:i,kind:'sanctuary',slot:0,location:'board',stats:{hp:p.sanctuary,maxHp:50},flags:{}});
  for(const [kind,arr] of [['ifh',p.slots],['wall',p.walls]])arr.forEach((c,j)=>{if(c&&(kind==='wall'||g.ifh(c)))m.set(c.uid,state(g,c,i,kind,j,'board'));});
  for(const c of p.discard)if(g.ifh(c)&&c.defeated||g.def(c)?.type==='wall')m.set(c.uid,state(g,c,i,g.ifh(c)?'ifh':'wall',null,'discard'));
  // Only a previously public target may be followed into a hand (Hades).
  for(const c of p.hand)if(known.has(c.uid)&&g.ifh(c))m.set(c.uid,state(g,c,i,'ifh',null,'hand'));
 }
 return m;
}
function diff(before,after,source){
 const out=[];
 for(const [key,b] of after){
  const a=before.get(key);if(!a)continue;
  if(a.location!=='board'&&b.location!=='board'&&!(a.location==='discard'&&b.location==='hand'))continue;
  if(a.location==='hand'&&b.location==='board')continue; // ordinary summon
  const destroyed=a.location==='board'&&b.location==='discard'||b.kind==='sanctuary'&&a.stats.hp>0&&b.stats.hp===0;
  const revived=a.location==='discard'&&['board','hand'].includes(b.location);
  const numeric=['te','ve','hp','maxHp'].filter(k=>a.stats[k]!=null&&b.stats[k]!=null&&a.stats[k]!==b.stats[k]);
  const gear=['weapon','armor'].filter(k=>a[k]!==b[k]);
  const statuses=Object.keys(flags).filter(k=>a.flags[k]!==b.flags[k]&&!(k==='abilityUsed'&&source?.id===b.id&&source?.owner===b.owner));
  if(!destroyed&&!revived&&!numeric.length&&!gear.length&&!statuses.length)continue;
  // In a duel, the primary damage/stone scene is already shown by CombatFX.
  // Preserve equipment/status changes even if the same target lost HP.
  if(source?.role==='attack'&&(destroyed||!gear.length&&!statuses.filter(k=>k!=='stone').length))continue;
  if(source?.role==='petrify'&&statuses.every(k=>k==='stone')&&!gear.length)continue;
  out.push({source,before:a,after:b,numeric,gear:destroyed?[]:gear,statuses:destroyed?[]:statuses,destroyed,revived});
 }
 return out;
}
function capture(g,source,fn){
 if(g._effectJournal)return {value:fn(),steps:[]};
 const steps=[],known=new Set(),initial=snap(g,known);
 for(const k of initial.keys())known.add(k);
 let baseline=initial,current=source;
 const flush=()=>{const next=snap(g,known);for(const k of next.keys())known.add(k);steps.push(...diff(baseline,next,current));baseline=next;};
 const journal={
  scope(src,callback){flush();const prev=current;current=src;try{return callback()}finally{flush();current=prev}},
  mark(src,c,owner,message){flush();if(!c||!g.ifh(c))return;const a=state(g,c,owner,'ifh',g.players[owner].slots.indexOf(c),'board');const last=steps.at(-1);if(last?.after?.key===a.key&&last.source?.id===src?.id&&last.source?.owner===src?.owner){last.message=message;return;}steps.push({source:src,before:a,after:a,numeric:[],gear:[],statuses:[],message});},
  trap(c,owner){flush();steps.push({kind:"trap-reveal",source:describe(g,c,owner),phase:["GR-046","GR-052"].includes(MythTeams.rule(c.id))?"before-impact":"ordered",uid:c.uid});},
  checkpoint:flush
 };
 g._effectJournal=journal;
 try{const value=fn();flush();return {value,steps}}finally{delete g._effectJournal}
}
function scope(g,c,owner,fn,role='effect'){return g._effectJournal?g._effectJournal.scope(describe(g,c,owner,role),fn):fn()}
function mark(g,c,owner,target,targetOwner,message){if(g._effectJournal)g._effectJournal.mark(describe(g,c,owner),target,targetOwner,message)}
function checkpoint(g){g._effectJournal?.checkpoint()}
function trap(g,c,owner){g._effectJournal?.trap(c,owner)}
const api={describe,capture,scope,mark,checkpoint,trap,flags,snap,diff};
if(typeof module==='object'&&module.exports)module.exports=api;else root.EffectTrace=api;
})(typeof globalThis==='object'?globalThis:this);
