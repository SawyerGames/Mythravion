/* MYTHRAVION V0.9 — local player profile. No game-rule changes. */
(function(root){
'use strict';
const KEY='mythravion.profile.v1', levels=['mortal','hero','divine'];
const blank=()=>({played:0,wins:0,losses:0,draws:0});
const initial=()=>({version:1,name:'Játékos',byLevel:Object.fromEntries(levels.map(k=>[k,blank()])),history:[]});
function storage(){return root.localStorage;}
function read(){
 const raw=storage().getItem(KEY);
 if(!raw)return initial();
 const p=JSON.parse(raw);
 if(p.version!==1||typeof p.name!=='string'||!Array.isArray(p.history)||!p.byLevel||
 levels.some(k=>!p.byLevel[k]||Object.keys(blank()).some(s=>!Number.isSafeInteger(p.byLevel[k][s])||p.byLevel[k][s]<0)))throw Error('A helyi profil adatai nem olvashatók.');
 return p;
}
function write(p){storage().setItem(KEY,JSON.stringify(p));return p;}
function rename(name){name=String(name).trim();if(!name||name.length>32)throw Error('A név 1–32 karakter lehet.');const p=read();p.name=name;return write(p);}
function id(){return root.crypto&&typeof root.crypto.randomUUID==='function'?root.crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);}
function newMatch(difficulty,arena){if(!levels.includes(difficulty))throw Error('Ismeretlen nehézség.');return {id:id(),difficulty,arena:arena||'olympus',startedAt:null,saved:false};}
function start(meta){if(meta&&!meta.startedAt)meta.startedAt=Date.now();}
function record(game,meta){
 if(!meta||!meta.startedAt||game?.phase!=='finished'||!game.result||![0,1,null].includes(game.result.winner))return null;
 if(meta.saved)return {saved:true,duplicate:true};
 const p=read();
 if(p.history.some(x=>x.id===meta.id)){meta.saved=true;return {saved:true,duplicate:true};}
 const result=game.result.winner===0?'win':game.result.winner===1?'loss':'draw', now=Date.now();
 const score=game.players.map(x=>Number.isFinite(x.sanctuary)?x.sanctuary:null);
 const entry={id:meta.id,difficulty:meta.difficulty,arena:meta.arena,result,date:new Date(now).toISOString(),seconds:Math.max(0,Math.round((now-meta.startedAt)/1000)),score,reason:game.result.reason||''};
 const s=p.byLevel[meta.difficulty];s.played++;s[result==='win'?'wins':result==='loss'?'losses':'draws']++;
 p.history.unshift(entry);p.history=p.history.slice(0,200);
 write(p);meta.saved=true;return {saved:true,entry};
}
function totals(p){return levels.reduce((a,k)=>{for(const x of Object.keys(a))a[x]+=p.byLevel[k][x];return a;},blank());}
function rate(s){return s.played?100*s.wins/s.played:0;}
const api={KEY,levels,read,rename,newMatch,start,record,totals,rate};
if(typeof module==='object'&&module.exports)module.exports=api;else root.MythProfile=api;
})(typeof globalThis==='object'?globalThis:this);
