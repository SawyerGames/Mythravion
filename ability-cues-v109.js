/* Ability cutscene eligibility. Pure helpers; no rule mutations or AI decisions. */
(function(root){'use strict';
const activeIds=new Set(['GR-001','GR-002','GR-003','GR-006','GR-007','GR-010','GR-011','GR-014','GR-015','GR-016','GR-019','GR-020']);
function cue(c,owner){return {id:c.id,owner}}
function summon(g,c,owner){
 return c&&['GR-004','GR-012'].includes(MythTeams.rule(c.id))&&g.players[owner].slots.includes(c)&&g.passive(c)&&(MythTeams.rule(c.id)!=='GR-012'||!c.weapon)?cue(c,owner):null;
}
function active(g,i,j,t){
 const c=g.players[i].slots[j],l=g.legalAbility(i,j);
 if(!l.ok||!l.targets.some(x=>x.kind===t?.kind&&x.slot===t.slot))return null;
 if(activeIds.has(MythTeams.rule(c.id))||MythTeams.rule(c.id)==='GR-008'&&t.kind==='sanctuary'&&g.players[1-i].walls.some(Boolean))return cue(c,i);
 return null;
}
function attack(g,i,j,t){
 const p=g.players[i],c=p.slots[j],l=g.legalAttack(i,j);
 if(!l.ok||!l.targets.some(x=>x.kind===t?.kind&&x.slot===t.slot))return null;
 if(MythTeams.rule(c.id)==='GR-009'&&c.placedTurn===p.turn&&c.releasedTurn!==p.turn&&g.passive(c)&&!c.abilityUsed&&t.kind==='ifh'&&p.turn<Math.max(c.attackReadyTurn??0,(c.placedTurn??0)+1))return cue(c,i);
 const target=t.kind==='ifh'?g.players[1-i].slots[t.slot]:null;
 if(g.diomedesBonus(c,target,t.kind))return cue(c,i);
 return null;
}
function end(g,i){
 if(g.phase!=='play'||g.active!==i)return null;
 const c=g.players[i].slots.find(x=>MythTeams.rule(x?.id)==='GR-005'&&g.passive(x));
 return c?cue(c,i):null;
}
const api={summon,active,attack,end};if(typeof module==='object'&&module.exports)module.exports=api;else root.AbilityCues=api;
})(globalThis);
