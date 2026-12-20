/* V0.9.3: local profile, XP and achievements; existing V0.9 statistics preserved. */
(function(root){'use strict';
const KEY='mythravion.profile.v1',levels=['mortal','hero','divine','friend'];
const awards={friend:{win:0,loss:0,draw:0},mortal:{win:100,draw:50,loss:25},hero:{win:200,draw:100,loss:50},divine:{win:350,draw:175,loss:75}};
const step=500, counters=['kills','petrified','revived','wallsBuilt','traps','shrines'];
const blank=()=>({played:0,wins:0,losses:0,draws:0});const combatBlank=()=>Object.fromEntries(counters.map(k=>[k,0]));
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const ranks=['Halandó','Harcos','Hős','Félisten','Isten','Nagyisten','Főisten'];
const initial=()=>({version:1,name:'Játékos',byLevel:Object.fromEntries(levels.map(k=>[k,blank()])),history:[]});
function totals(p){return levels.reduce((a,k)=>{for(const x of Object.keys(a))a[x]+=p.byLevel[k][x];return a;},blank());}
function xp(p){return levels.reduce((n,k)=>n+p.byLevel[k].wins*awards[k].win+p.byLevel[k].losses*awards[k].loss+p.byLevel[k].draws*awards[k].draw,0);}
function rank(total){const level=1+Math.floor(total/step),index=Math.min(6,Math.floor(level/10));return {level,name:ranks[index],xp:total,progress:total%step,next:step};}
const achievements=[
 {id:'first-kill',name:'Első vér',desc:'Semmisíts meg egy ellenséges harcost.',goal:1,metric:p=>p.progression.combat.kills},
 {id:'first-win',name:'Az első diadal',desc:'Nyerd meg az első mérkőzésedet.',goal:1,metric:p=>totals(p).wins},
 {id:'olympus',name:'Olümposz bajnoka',desc:'Nyerj 100 mérkőzést.',goal:100,metric:p=>totals(p).wins},
 {id:'divine',name:'Az istenek legyőzője',desc:'Nyerj Isteni nehézségen.',goal:1,metric:p=>p.byLevel.divine.wins},
 {id:'untouchable',name:'Érinthetetlen',desc:'Nyerj 50 megmaradt szentély-életerővel.',goal:1,metric:p=>p.progression.perfectWins},
 {id:'medusa',name:'Medúza örököse',desc:'Dermessz kővé 10 ellenséges harcost.',goal:10,metric:p=>p.progression.combat.petrified},
 {id:'underworld',name:'A túlvilág ura',desc:'Támassz fel 10 harcost.',goal:10,metric:p=>p.progression.combat.revived},
 {id:'walls',name:'Erődítmények mestere',desc:'Játssz ki 100 falat (a kezdőfalak nélkül).',goal:100,metric:p=>p.progression.combat.wallsBuilt},
 {id:'fate',name:'A végzet mestere',desc:'Aktiválj 100 saját csapdát.',goal:100,metric:p=>p.progression.combat.traps},
 {id:'shrines',name:'Birodalmak pusztítója',desc:'Rombolj le 50 ellenséges szentélyt.',goal:50,metric:p=>p.progression.combat.shrines}
];
function progress(p){return achievements.map(({metric,...a})=>({...a,value:Math.min(a.goal,metric(p)),unlocked:metric(p)>=a.goal}));}
function migrate(p){if(!p.progression){const combat=combatBlank();combat.shrines=p.history.filter(e=>e.result==='win'&&e.reason==='sanctuary'&&e.score?.[1]===0).length;p.progression={version:1,combat,perfectWins:p.history.filter(e=>e.result==='win'&&e.score?.[0]===50).length,recordedIds:[...new Set(p.history.map(e=>e.id).filter(x=>typeof x==='string'))]};}
 const q=p.progression;
 if(q.packWins===undefined)q.packWins=0;
 if(!valid(q.packWins)||q.packWins>p.byLevel.mortal.wins+p.byLevel.hero.wins+p.byLevel.divine.wins)throw Error('Hibás csomagszámláló.');
 if(q.version!==1||!q.combat||counters.some(k=>!valid(q.combat[k]))||!valid(q.perfectWins)||!Array.isArray(q.recordedIds)||q.recordedIds.some(x=>typeof x!=='string'))throw Error('A fejlődési adatok nem olvashatók.');return p;}
function read(){const raw=root.localStorage.getItem(KEY),p=raw?JSON.parse(raw):initial();if(p?.byLevel&&!p.byLevel.friend)p.byLevel.friend=blank();if(p.version!==1||typeof p.name!=='string'||!Array.isArray(p.history)||!p.byLevel||levels.some(k=>!p.byLevel[k]||Object.keys(blank()).some(s=>!valid(p.byLevel[k][s]))))throw Error('A helyi profil adatai nem olvashatók.');return migrate(p);}
function write(p){root.localStorage.setItem(KEY,JSON.stringify(p));return p;}
// The starter set uses the existing square character artwork. Future rewards
// only need a new catalogue entry, an image and a matching Secret Pack id.
const avatars=Object.freeze([
 {id:'zeus',name:'Zeusz',art:'attack-portraits-v102/GR-001.webp',tone:'sky'},
 {id:'athena',name:'Athéné',art:'attack-portraits-v102/GR-004.webp',tone:'azure'},
 {id:'hades',name:'Hádész',art:'attack-portraits-v102/GR-003.webp',tone:'violet'}
].map(Object.freeze));
function availableAvatars(){
 let found={};
 try{found=root.MythSecretPacks?.read()?.owned||{}}catch{}
 return avatars.filter(x=>!x.reward||found[x.reward]>0);
}
function avatar(profile){return availableAvatars().find(x=>x.id===profile.avatar)||avatars[0]}
function setAvatar(id){
 if(!availableAvatars().some(x=>x.id===id))throw Error('Ez a profilkép még nem választható.');
 const p=read();p.avatar=id;return write(p);
}

function rename(name){name=String(name).trim();if(!name||name.length>32)throw Error('A név 1–32 karakter lehet.');const p=read();p.name=name;return write(p);}
function id(){return root.crypto?.randomUUID?root.crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);}
function newMatch(difficulty,arena){if(!levels.includes(difficulty))throw Error('Ismeretlen nehézség.');return {id:id(),difficulty,arena:arena||'olympus',startedAt:null,saved:false};}
function start(meta,game){if(meta&&!meta.startedAt){meta.startedAt=Date.now();if(game)root.MythProgress?.attach(game);}}
function record(game,meta){if(!meta||!meta.startedAt||!levels.includes(meta.difficulty)||game?.phase!=='finished'||!game.result||![0,1,null].includes(game.result.winner))return null;
 if(meta.saved)return {saved:true,duplicate:true,reward:meta.reward||null};
 const p=read(),q=p.progression;
 if(q.recordedIds.includes(meta.id)||p.history.some(e=>e.id===meta.id)){meta.saved=true;return {saved:true,duplicate:true,reward:null};}
 const before=rank(xp(p)),unlocked=new Set(progress(p).filter(x=>x.unlocked).map(x=>x.id));
 const result=game.result.winner===0?'win':game.result.winner===1?'loss':'draw',now=Date.now(),score=game.players.map(x=>Number.isFinite(x.sanctuary)?x.sanctuary:null),gain=awards[meta.difficulty][result];
 const raw=root.MythProgress?.snapshot(game)||{},combat=combatBlank();for(const k of counters)combat[k]=valid(raw[k])?raw[k]:0;
 const entry={id:meta.id,difficulty:meta.difficulty,arena:meta.arena,result,date:new Date(now).toISOString(),seconds:Math.max(0,Math.round((now-meta.startedAt)/1000)),score,reason:game.result.reason||'',xp:gain,combat};
 const s=p.byLevel[meta.difficulty];s.played++;s[result==='win'?'wins':result==='loss'?'losses':'draws']++;
 for(const k of counters)q.combat[k]+=combat[k];if(result==='win'&&score[0]===50)q.perfectWins++;q.recordedIds.push(meta.id);p.history.unshift(entry);p.history=p.history.slice(0,200);
 const after=rank(xp(p)),reward={gain,before,after,unlocked:progress(p).filter(x=>x.unlocked&&!unlocked.has(x.id)).map(x=>x.name)};
 // New victory tickets are counted independently of the limited history. A
 // match id is recorded in the same local write as the ticket and the XP.
 reward.packs=[];
 if(result==='win'&&meta.difficulty!=='friend'){
  q.packWins++;reward.packs.push('win:'+q.packWins);
 }
 for(const award of progress(p))if(award.unlocked&&!unlocked.has(award.id))reward.packs.push('achievement:'+award.id);
 for(let n=before.level+1;n<=after.level;n++)reward.packs.push('level:'+n);
 write(p);meta.saved=true;meta.reward=reward;return {saved:true,entry,reward};}
function rate(s){return s.played?100*s.wins/s.played:0;}
const api={avatars,avatar,availableAvatars,setAvatar,KEY,levels,awards,read,rename,newMatch,start,record,totals,rate,xp,rank,progress};if(typeof module==='object'&&module.exports)module.exports=api;else root.MythProfile=api;
})(globalThis);
