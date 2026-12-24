/* Each deck owns its real card IDs, art and wording. Only the rule key is shared. */
(function(root){
'use strict';
const valid=t=>t==='GR'||t==='NO';
function other(t){if(!valid(t))throw Error('Válassz csapatot!');return t==='GR'?'NO':'GR'}
const label=t=>t==='NO'?'Skandináv':'Görög';
const rule=id=>typeof id==='string'&&id.startsWith('NO-')?'GR-'+id.slice(3):id;
const ref=(team,id)=>team==='NO'?'NO-'+id.slice(3):id;
const back=team=>team==='NO'?'norse-v109/cards/BACK.webp':'cards/BACK.webp?v=085';
const types={ifh:20,weapon:6,armor:6,relic:4,wall:8,trap:8};
function combine(gr,no){
 const teams={GR:gr.cards,NO:no.cards};
 for(const [team,cards] of Object.entries(teams)){
  if(!Array.isArray(cards)||cards.length!==52||new Set(cards.map(c=>c.id)).size!==52)throw Error('Hibás pakli.');
  for(const [type,qty] of Object.entries(types))if(cards.filter(c=>c.type===type).length!==qty)throw Error('Hiányos pakli.');
  for(const card of cards)if(!card.id.startsWith(team+'-'))throw Error('Hibás kártyajel.');
 }
 const greek=new Map(gr.cards.map(c=>[c.id,c]));
 for(const card of no.cards){
  const pair=greek.get(rule(card.id));
  if(!pair||pair.id!==card.paired_id||pair.type!==card.type)throw Error('Hibás kártyapár: '+card.id);
 }
 return {...gr,teams,cards:gr.cards.concat(no.cards)};
}
async function load(){
 const read=async file=>{const r=await fetch(file,{cache:'no-cache'});if(!r.ok)throw Error('Nem tölthető be a pakli.');return r.json()};
 const data=await Promise.all([read('data/cards.json?v=109'),read('data/norse-v109.json')]);
 return combine(...data);
}
root.MythTeams={valid,other,label,rule,ref,back,combine,load};
if(typeof module==='object'&&module.exports)module.exports=root.MythTeams;
})(globalThis);
