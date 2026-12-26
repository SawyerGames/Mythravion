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
