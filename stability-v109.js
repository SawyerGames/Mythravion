/* MYTHRAVION 0.8.8 — narrowly scoped compatibility fixes for 0.8.7. */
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
