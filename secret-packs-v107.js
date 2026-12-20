/* Secret Packs: cosmetic-only rewards. The canonical card database is never modified. */
(function(root){
'use strict';
const KEY='mythravion.secretPacks.v1',PACK='secret-packs/pack.webp';
const catalog=Object.freeze([
 {id:'zeus-chibi',cardId:'GR-001',art:'secret-packs/GR-001.webp',kind:'card'},
 {id:'poseidon-chibi',cardId:'GR-002',art:'secret-packs/GR-002.webp',kind:'card'},
 {id:'hades-chibi',cardId:'GR-003',art:'secret-packs/GR-003.webp',kind:'card'},
 {id:'wall-alt',cardId:'GR-037',art:'secret-packs/wall.webp',kind:'card',type:'wall'}
].map(Object.freeze));
const byId=id=>catalog.find(x=>x.id===id);
const blank=()=>({version:1,earned:{},owned:{},selected:{}});
function read(){
 const raw=root.localStorage.getItem(KEY);const s=raw?JSON.parse(raw):blank();
 if(s.version!==1||!s.earned||!s.owned||!s.selected||[s.earned,s.owned,s.selected].some(x=>typeof x!=='object'||Array.isArray(x)))throw Error('A Secret Pack mentése nem olvasható.');
 return s;
}
let visualCache=null;
function save(s){root.localStorage.setItem(KEY,JSON.stringify(s));visualCache=s;return s;}
function notify(){if(root.document)root.dispatchEvent(new Event('myth-secret-packs-change'));}
function sync(profile=root.MythProfile.read()){
 const s=read();let changed=false;
 const grant=(id,name)=>{if(!Object.hasOwn(s.earned,id)){s.earned[id]={name,opened:null};changed=true;}};
 const wins=profile.progression?.packWins||0;
 for(let n=1;n<=wins;n++)grant('win:'+n,'Győzelem a gép ellen');
 for(const a of root.MythProfile.progress(profile))if(a.unlocked)grant('achievement:'+a.id,a.name);
 const level=root.MythProfile.rank(root.MythProfile.xp(profile)).level;
 for(let n=2;n<=level;n++)grant('level:'+n,n+'. szint');
 if(changed)save(s);else visualCache=s;return s;
}
function pending(s=read()){return Object.keys(s.earned).filter(id=>s.earned[id]?.opened===null).map(id=>({id,name:s.earned[id].name}));}
function roll(s,random=Math.random){const missing=catalog.filter(v=>!s.owned[v.id]);const pool=missing.length?missing:catalog;return pool[Math.min(pool.length-1,Math.max(0,Math.floor(random()*pool.length)))];}
function open(id,random=Math.random){
 const s=sync(),ticket=s.earned[id];if(!ticket||ticket.opened!==null)throw Error('Ez a Secret Pack már nem nyitható ki.');
 const variant=roll(s,random),duplicate=!!s.owned[variant.id];s.owned[variant.id]=(s.owned[variant.id]||0)+1;ticket.opened=variant.id;
 save(s);notify();return {variant,duplicate,count:s.owned[variant.id]};
}
function select(id,enabled=true){
 const s=read(),v=byId(id);if(!v||!s.owned[id])throw Error('Ezt a kinézetet még nem szerezted meg.');
 const group=v.type||v.cardId;if(enabled)s.selected[group]=id;else if(s.selected[group]===id)delete s.selected[group];save(s);notify();
}
function active(c,owner){if(owner!==0)return null;try{const s=visualCache||read();visualCache=s;const key=c.type==='wall'?'wall':c.id,v=byId(s.selected[key]);return v&&s.owned[v.id]&&(v.type===c.type||v.cardId===c.id)?v:null}catch{return null}}
function isSelected(v,s=read()){return s.selected[v.type||v.cardId]===v.id;}
function owned(s=read()){return catalog.filter(v=>s.owned[v.id]).map(v=>({...v,count:s.owned[v.id],selected:isSelected(v,s)}));}
const artFor=(c,owner)=>active(c,owner)?.art;
function el(tag,cls,t){const x=document.createElement(tag);if(cls)x.className=cls;if(t!==undefined)x.textContent=t;return x;}
function card(c,v,state={}) {
 const a=el('div','art '+c.type+' secret-card-art'),im=el('img');im.src=v.art;im.alt='';im.loading='eager';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','overlay secret-card-text');svg.setAttribute('viewBox','0 0 300 400');svg.setAttribute('aria-hidden','true');
 function label(t,x,y,size,cls){const n=document.createElementNS(svg.namespaceURI,'text');for(const [k,val]of Object.entries({x,y,'font-size':size,'class':cls,'text-anchor':'middle','dominant-baseline':'central'}))n.setAttribute(k,val);n.textContent=t;svg.append(n);}
 label(c.name_hu.toLocaleUpperCase('hu'),150,c.type==='wall'?354:308,22,'label');
 if(c.type==='ifh')for(const [k,x] of [['te',78],['ve',173],['hp',269]]){
  const value=state[k]??c[k],conditional=k==='te'?state.conditionalTE:k==='ve'?state.conditionalVE:false;
  label(String(value)+(conditional?'*':''),x,369,25,'value'+(value>c[k]?' boosted':''));
 }
 a.append(im,svg);root.AssetReady?.card(a,im);return a;
}
let dataPromise=null;
function definitions(){if(!dataPromise)dataPromise=fetch('data/cards.json?v=107',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('A kártyaadatbázis nem tölthető be.');return r.json()}).then(data=>{if(!Array.isArray(data.cards))throw Error('Hibás kártyaadatbázis.');return data.cards;}).catch(err=>{dataPromise=null;throw err});return dataPromise;}
function preload(src){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>{if(im.decode)im.decode().then(resolve,()=>im.naturalWidth?resolve():reject(Error('A kép nem olvasható.')));else resolve()};im.onerror=()=>reject(Error('A jutalomgrafika nem érhető el.'));im.src=src;});}
let opening=false;
const reduced=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const pause=ms=>new Promise(r=>setTimeout(r,reduced()?Math.min(80,ms):ms));
async function show(id,queue=[]){
 if(opening)return;opening=true;
 let dialog=null,prior=document.activeElement,advance=false;
 try{
  const s=sync(),ticket=pending(s).find(t=>t.id===id);if(!ticket)throw Error('Nincs begyűjthető csomag.');
  dialog=el('dialog','secret-dialog');dialog.setAttribute('aria-label','Secret Pack');
  const stage=el('div','secret-stage'),dust=el('div','secret-dust'),burst=el('div','secret-burst');
  for(let j=0;j<42;j++){const p=el('i');p.style.setProperty('--x',Math.random()*100+'%');p.style.setProperty('--y',Math.random()*100+'%');p.style.setProperty('--t',2+Math.random()*4+'s');p.style.setProperty('--d',-Math.random()*5+'s');p.style.setProperty('--s',1+Math.random()*3+'px');dust.append(p);}
  const close=el('button','secret-close','×');close.type='button';close.setAttribute('aria-label','Bezárás');close.onclick=()=>dialog.close();
  const heading=el('h2','secret-heading','Secret Pack'),subtitle=el('p','secret-subtitle',ticket.name),hint=el('p','secret-hint','Betöltés…');hint.setAttribute('role','status');
  const pedestal=el('div','secret-pedestal'),pack=el('button','secret-wrapper');pack.type='button';pack.disabled=true;pack.setAttribute('aria-label','Secret Pack felbontása');
  for(const cls of ['secret-wrapper-body','secret-wrapper-top']){const im=el('img',cls);im.src=PACK;im.alt='';pack.append(im);}
  const reward=el('div','secret-reward');reward.hidden=true;pedestal.append(reward,pack);
  const actions=el('div','secret-actions');stage.append(dust,burst,close,heading,subtitle,pedestal,hint,actions);dialog.append(stage);document.body.append(dialog);
  dialog.addEventListener('close',()=>{dialog.remove();opening=false;if(prior?.isConnected)prior.focus();notify();
   if(advance&&queue.length){
    try{
     const unclaimed=pending(),rest=queue.filter(key=>unclaimed.some(t=>t.id===key));
     if(rest.length)show(rest[0],rest.slice(1));
    }catch{}
   }},{once:true});
  dialog.addEventListener('cancel',e=>{if(close.disabled||stage.classList.contains('tearing'))e.preventDefault();});
  dialog.showModal();stage.classList.add('arriving');
  const [defs]=await Promise.all([definitions(),preload(PACK),...catalog.map(v=>preload(v.art)),pause(850)]);
  if(!dialog.open)return;
  if(catalog.some(v=>!defs.some(c=>c.id===v.cardId)))throw Error('Hiányos jutalomkatalógus.');
  stage.classList.remove('arriving');stage.classList.add('ready');hint.textContent='Érintsd meg a csomagot a felbontáshoz!';pack.disabled=false;pack.focus();
  pack.onclick=async()=>{
   if(pack.disabled||!dialog.open)return;pack.disabled=true;close.disabled=true;
   try{
    const result=await (root.navigator?.locks?.request?root.navigator.locks.request(KEY,()=>open(id)):Promise.resolve(open(id)));if(!dialog.open)return;const v=result.variant,c=defs.find(c=>c.id===v.cardId);reward.append(card(c,v));reward.hidden=false;
    stage.classList.add('tearing');hint.textContent='';await pause(1450);if(!dialog.open)return;
    stage.classList.remove('tearing');stage.classList.add('revealed');pack.hidden=true;
    hint.textContent=result.duplicate?'Újabb példány – '+result.count+' db':'Új kinézet a gyűjteményedben!';
    const use=el('button','secret-gold-button','Használom');use.onclick=()=>{try{select(v.id);use.textContent='Kiválasztva';use.disabled=true;}catch(e){hint.textContent=e.message;}};
    if(isSelected(v)){use.textContent='Kiválasztva';use.disabled=true;}
    const done=el('button','secret-gold-button',queue.length?'Következő csomag':'Tovább');done.onclick=()=>{advance=true;dialog.close()};actions.append(use,done);close.disabled=false;done.focus();
   }catch(e){hint.textContent='A csomag nem nyitható: '+e.message;close.disabled=false;pack.disabled=false;}
  };
 }catch(e){if(dialog&&!dialog.open)return;if(dialog?.open){dialog.querySelector('.secret-hint').textContent=e.message;dialog.querySelector('.secret-wrapper').hidden=true;dialog.querySelector('.secret-close').focus();}else{opening=false;root.alert(e.message);}}
}
function mountClaim(node,options={}){
 if(!node)return;node.replaceChildren();node.hidden=true;
 try{
  const s=sync(options.profile),list=pending(s),ticket=options.id?list.find(x=>x.id===options.id):list[0];
  if(!ticket)return;
  const label=el('span','secret-claim-label',options.id?'Secret Pack':list.length+' Secret Pack vár rád');
  const button=el('button','secret-gold-button','Begyűjtés');button.type='button';button.onclick=()=>show(ticket.id);
  node.append(label,button);node.hidden=false;
 }catch(e){node.hidden=false;node.textContent='A jutalmak nem tölthetők be. '+e.message;}
}
// Only the tickets from this match are queued here. Closing the pack keeps
// the unclaimed tickets in the profile; repainting the results never rerolls.
function resultPacks(node,meta,panel){
 if(!meta?.reward||!meta.saved){mountClaim(node);return}
 if(meta.packTimer!==undefined){
  if(meta.packTimer===null)mountClaim(node);
  return;
 }
 const fresh=meta.reward.packs||[];
 let list;
 try{list=pending(sync())}catch{mountClaim(node);return}
 const queue=fresh.filter(id=>list.some(ticket=>ticket.id===id));
 if(!queue.length){meta.packTimer=null;mountClaim(node);return}
 node.replaceChildren();node.hidden=true;
 const present=()=>{
  if(!panel.isConnected||panel.hidden||meta.packTimer===null)return;
  if(document.hidden||panel.inert||panel.closest('[inert]')){
   meta.packTimer=setTimeout(present,450);return;
  }
  meta.packTimer=null;
  mountClaim(node);
  try{
   const due=pending().map(t=>t.id);
   const ready=queue.filter(id=>due.includes(id));
   if(!opening&&ready.length)show(ready[0],ready.slice(1));
  }catch{mountClaim(node)}
 };
 // The temple finale fades in XP at 1.4 s. Allow three more seconds to read it.
 const intro=panel.classList.contains('temple-finale')&&!reduced()?1850:reduced()?0:500;
 meta.packTimer=setTimeout(present,3000+intro);
}
function cancelResult(meta){
 if(meta?.packTimer!=null){clearTimeout(meta.packTimer);meta.packTimer=null}
}

const api={resultPacks,cancelResult,KEY,PACK,catalog,read,sync,pending,open,select,owned,active,artFor,isSelected,card,show,mountClaim};
if(typeof module==='object'&&module.exports)module.exports=api;else{
 root.MythSecretPacks=api;
 root.addEventListener('storage',e=>{if(e.key===KEY||e.key===root.MythProfile?.KEY||e.key===null){visualCache=null;notify();}});
}
})(globalThis);
