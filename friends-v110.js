/* One reliable, ordered channel. The defending phone chooses its own trap
   target. No new action is enabled until both animations and state checks end. */
(function(){
'use strict';
if(!friendGame)return;
const D=DuelRules;
const screen=$('friend-screen'),form=$('friend-form'),digits=$('friend-digits');
const state=$('friend-state'),begin=$('friend-begin'),code=$('friend-code'),backButton=$('friend-back');
const hint=$('friend-sync'),trap=$('friend-trap');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const mismatch='A két csatatér állapota eltér. A csata leállt, hogy ne szülessen hibás eredmény.';
const timeout='A másik telefon nem válaszol. Ellenőrizd az internetkapcsolatot.';
function check(test,why=mismatch){if(!test)throw Error(why)}
function panel(name){
 screen.hidden=false;screen.classList.toggle('waiting',name==='center');
 for(const id of ['choices','form','center'])$('friend-'+id).hidden=id!==name;
 backButton.textContent=name==='choices'?'Vissza a főmenübe':'Vissza';
}
function center(title,text){
 panel('center');code.hidden=begin.hidden=$('friend-retry').hidden=true;
 $('friend-kicker').textContent=title;state.textContent=text;
}
function status(text){hint.textContent=text||'';hint.hidden=!text}
function syncInput(){
 digits.value=digits.value.replace(/[^0-9]/g,'').slice(0,4);
 const spans=[...$('digit-mirror').children];
 spans.forEach((x,k)=>{x.textContent=digits.value[k]||'';x.classList.toggle('next',digits.value.length===k)});
 $('friend-submit').disabled=digits.value.length!==4;
}
function closeViews(){
 if(logOpen)hideLog();
 if(handViewOpen)hideHandView();
 if(!shade.hidden)close();
 if(settingsDialog.open)settingsDialog.close();
 if($('gear-confirm').open)$('gear-confirm').close('cancel');
}
function decide({trapId,options}){
 if(options.length===1)return Promise.resolve(options[0].slot);
 $('friend-trap-title').textContent=g.def({id:MythTeams.ref(g.players[0].team,trapId)}).name_hu;
 $('friend-trap-help').textContent=trapId==='GR-051'?'Melyik harcosodat véded meg?':'Melyik harcosodra irányítod át a támadást?';
 const list=$('friend-trap-options');list.replaceChildren();
 return new Promise(resolve=>{
  const finish=()=>{resolve(+trap.returnValue);trap.onclose=null};
  trap.returnValue=String(options[0].slot);trap.oncancel=e=>e.preventDefault();trap.onclose=finish;
  for(const t of options){
   const b=el('button','',t.name);b.type='button';b.onclick=()=>trap.close(String(t.slot));list.append(b);
  }
  trap.showModal();
 });
}
function choices(){
 try{return MythSecretPacks.owned().filter(v=>v.selected).map(v=>v.id)}catch{return []}
}
function validateSkins(ids){
 check(Array.isArray(ids)&&ids.length<=MythSecretPacks.catalog.length);
 return MythSecretPacks.catalog.filter(v=>ids.includes(v.id));
}
class Duel{
 constructor(seat,number){
  this.hostTeam=seat===0?selectedTeam:null;this.guestTeam=seat===0?opponentTeam:null;this.seat=seat;this.number=number;this.stage='connect';this.seq=0;this.closed=false;
  this.skins=[validateSkins(choices()),[]];this.pending=null;this.remoteDone=null;
  this.chain=Promise.resolve();this.pingMs=0;this.isPlaying=false;
 }
 skin(c,owner){if(!c.id.startsWith('GR-'))return null;return this.skins[owner]?.find(v=>v.cardId===c.id||v.type&&v.type===c.type)||null}
 connect(){
  center('Játék barátokkal',this.seat?'Csatlakozás a csatához…':'Csatakód létrehozása…');
  this.link=FriendLink.connect({seat:this.seat,number:this.number,
   onCode:value=>{
    if(this.stage!=='connect'||this.closed)return;
    center('Csatakód','Add meg ezt a kódot a barátodnak.');code.value=value;code.hidden=false;
   },
   onOpen:()=>{
    if(this.closed)return;
    this.last=performance.now();
    this.heartbeat=setInterval(()=>this.pulse(),4000);
    this.send('hello',{version:110,seat:this.seat,hostTeam:this.hostTeam,guestTeam:this.guestTeam,skins:this.skins[0].map(x=>x.id)});
    this.pulse();
   },
   onMessage:m=>this.receive(m),
   onError:reason=>this.fail(reason)
  });
 }
 pulse(){
  if(this.closed)return;
  const now=performance.now();
  if(now-this.last>75000&&document.visibilityState==='visible'){this.fail(timeout);return}
  this.send('ping',{at:now});
 }
 send(type,data={}){
  if(this.closed)return;
  try{this.link.send({type,...data})}catch{this.fail(timeout)}
 }
 receive(m){
  if(this.closed)return;
  if(!m||typeof m!=='object'||Array.isArray(m)||JSON.stringify(m).length>4096){this.fail(mismatch);return}
  this.last=performance.now();
  if(m.type==='ping'){this.send('pong',{at:m.at});return}
  if(m.type==='pong'){const ms=performance.now()-m.at;if(ms>=0&&ms<3000)this.pingMs=ms;return}
  if(m.type==='leave'){this.fail('A barátod kilépett a csatából.');return}
  this.chain=this.chain.then(()=>!this.closed&&this.handle(m)).catch(err=>this.fail(err.message));
 }
 stop(notify=true){
  if(this.closed)return;
  if(notify)try{this.link?.send({type:'leave'})}catch{}
  this.closed=true;clearInterval(this.heartbeat);clearTimeout(this.waitTimer);clearTimeout(this.watch);
  this.link?.stop();
  if(trap.open)trap.close();status('');
 }
 fail(reason){
  if(this.closed)return;
  this.stop(false);
  if(this.stage==='finished')return;
  closeViews();$('battle-main').inert=true;
  center('Játék barátokkal',reason||timeout);
  $('friend-retry').hidden=false;
  backButton.textContent='Vissza a főmenübe';
 }
 async prepare(seed){
  this.seed=seed;this.stage='preparing';this.isPlaying=true;
  arena='olympus';difficulty='friend';coinRunning=true;
  g=D.create(Mythravion.Game,gameData,seed,this.seat,this.hostTeam,this.guestTeam);warmMatch();
  matchProfile=MythProfile.newMatch('friend',arena);lock(true);syncDifficultyGate();
  for(const card of g.players[0].hand)AssetReady.warm(this.skin(g.def(card),0)?.art||g.def(card).image_path);
  await Promise.all([FateCoin.preload(),MythAudio.prepareFate().catch(()=>false)]);
  this.first=await D.fingerprint(g,this.seat);
 }
 async start(){
  if(this.seat||this.stage!=='paired'||this.closed)return;
  center('Csata indítása','A két játékos felkészül…');
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  const preparing=this.prepare(seed);
  this.send('seed',{seed});
  await preparing;
 }
 async flip(ms){
  this.stage='coin';await sleep(ms);
  if(this.closed)return;
  screen.hidden=true;
  try{await FateCoin.run(g.active^this.seat,this.seat)}catch(err){console.warn('Érmeanimáció',err)}
  if(this.closed)return;
  this.coinDone=true;
  this.send('landed');await this.openHands();
 }
 async openHands(){
  if(!this.coinDone||!this.otherLanded){
   if(this.coinDone)center('A sors érméje','Várakozás a másik játékosra…');
   return;
  }
  screen.hidden=true;coinRunning=false;await Piles.opening();if(this.closed)return;this.stage='setup';
  lock(false);window.scrollTo(0,0);$('start').focus({preventScroll:true});
 }
 redraw(){
  if(this.closed||busy||this.stage!=='setup'||g.players[0].ready)return;
  lock(true);
  this.chain=this.chain.then(async()=>{
   if(this.closed)return;
   try{D.redraw(g,this.seat,this.seed,0);await Piles.update(0,null)}
   catch(e){msg(e.message)}finally{lock(false)}
  });
 }
 async ready(){
  if(this.closed||busy||this.stage!=='setup'||g.players[0].ready)return;
  g.ready(0);this.send('ready',{redraw:g.players[0].mulligan});
  await this.readyBoth();
 }
 async readyBoth(){
  if(g.phase==='setup'){render();return}
  closeViews();
  MythProfile.start(matchProfile,g);
  this.stage='applying';lock(true);this.pending={seq:0};
  await this.complete();
 }
 move(input){
  if(this.closed||this.stage!=='play'||busy||logOpen||g.active!==0)return;
  try{
   if(input.kind==='ability'&&MythTeams.rule(g.players[0].slots[input.j]?.id)==='GR-016'){
    input.order=orderFor(0);if(!input.order)return;
   }
   const cmd=D.command(g,0,input);
   this.stage='offered';this.pending={cmd,seq:this.seq+1,i:0};
   selected=attacker=ability=sourceMode=null;exchangeOpen=false;msg('');lock(true);
   this.waitTimer=setTimeout(()=>{if(this.stage==='offered')status('Várakozás a barátodra…')},900);
   this.send('offer',{n:this.pending.seq,cmd});
  }catch(e){msg(e.message)}
 }
 async handle(m){
  switch(m.type){
   case 'hello':{
    check(this.stage==='connect'&&m.version===110&&m.seat===1-this.seat,'Eltérő játékverzió. Frissítsétek mindkét telefonon a játékot.');
    if(this.seat){
     check(MythTeams.valid(m.hostTeam));this.hostTeam=m.hostTeam;
     check(MythTeams.valid(m.guestTeam)&&m.hostTeam!==m.guestTeam);
     selectedTeam=this.guestTeam=m.guestTeam;opponentTeam=this.hostTeam;
    }else check(m.hostTeam===null&&m.guestTeam===null&&MythTeams.valid(this.hostTeam)&&MythTeams.valid(this.guestTeam)&&this.hostTeam!==this.guestTeam);
    this.skins[1]=validateSkins(m.skins);this.stage='paired';
    if(this.seat)center('Csatlakoztál',MythTeams.label(selectedTeam)+' csapattal játszol, a barátod pedig '+({GR:'görög',NO:'skandináv',EG:'egyiptomi'})[opponentTeam]+' csapattal. A barátod hamarosan elindítja a csatát.');
    else{center('A barátod csatlakozott',MythTeams.label(selectedTeam)+' csapattal játszol, a barátod pedig '+({GR:'görög',NO:'skandináv',EG:'egyiptomi'})[opponentTeam]+' csapattal.');begin.hidden=false;begin.focus({preventScroll:true})}
    break;
   }
   case 'seed':{
    check(this.seat===1&&this.stage==='paired');
    center('Csata indítása','A két játékos felkészül…');
    await this.prepare(m.seed);this.send('prepared',{hash:this.first});break;
   }
   case 'prepared':{
    check(this.seat===0&&this.stage==='preparing'&&this.first===m.hash);
    const delay=500+Math.min(950,this.pingMs/2);
    this.send('flip',{delay:500,hash:this.first});
    await this.flip(delay);break;
   }
   case 'flip':
    check(this.seat===1&&this.stage==='preparing'&&m.hash===this.first&&m.delay===500);
    await this.flip(500);break;
   case 'landed':
    check(this.stage==='coin');this.otherLanded=true;await this.openHands();break;
   case 'ready':
    check(this.stage==='setup'&&!g.players[1].ready&&typeof m.redraw==='boolean');
    if(m.redraw){
     lock(true);
     try{D.redraw(g,this.seat,this.seed,1);await Piles.update(1,null)}finally{lock(false)}
    }
    g.ready(1);await this.readyBoth();break;
   case 'offer':{
    check(this.stage==='play'&&g.active===1&&m.n===this.seq+1);
    this.stage='choosing';closeViews();lock(true);msg('');
    const selections=[];
    let simulation=D.preview(g,1,m.cmd,selections);
    while(simulation.needed){
     selections.push(await decide(simulation.needed));
     if(this.closed)return;
     simulation=D.preview(g,1,m.cmd,selections);
    }
    this.pending={cmd:simulation.a,seq:m.n,i:1};
    const hash=await D.fingerprint(simulation.next,this.seat);
    this.send('accepted',{n:m.n,selections,hash});
    await this.execute(selections,hash);
    break;
   }
   case 'accepted':{
    check(this.stage==='offered'&&this.pending.seq===m.n&&Array.isArray(m.selections)&&m.selections.length<=3);
    const simulation=D.preview(g,0,this.pending.cmd,m.selections);
    check(!simulation.needed&&m.hash===await D.fingerprint(simulation.next,this.seat));
    await this.execute(m.selections,m.hash);break;
   }
   case 'done':
    check(this.stage==='applying'&&this.pending.seq===m.n&&!this.remoteDone&&typeof m.hash==='string');
    this.remoteDone=m.hash;this.unblock();break;
   default:throw Error(mismatch);
  }
 }
 async execute(selections,hash){
  if(this.closed)return;
  this.stage='applying';status('');clearTimeout(this.waitTimer);
  const {i,cmd:a}=this.pending;
  this.selections=selections.slice();this.order=a.order;
  try{
   switch(a.kind){
    case 'play':await playAnimated(i,a.uid,a.target);break;
    case 'attack':await attackAnimated(i,a.j,a.target);break;
    case 'ability':await abilityAnimated(i,a.j,a.target);break;
    case 'exchange':await exchangeAnimated(i,a.uids);break;
    case 'remove':{
     const c=g.players[i].slots[a.j],secret=i===1&&g.def(c).type==='trap';
     await present(i,c,actor(i)+' · '+(secret?'Lefordított csapda':g.def(c).name_hu)+' eltávolítása',null,secret,1200,'remove');
     g.remove(i,a.j);await render();await wait(1500);break;
    }
    case 'end':exchangeSelection.clear();await endAnimated(i);break;
   }
  }finally{endVisuals();this.order=null}
  check(!this.selections.length);
  if(!this.closed)await this.complete(hash);
 }
 choose(options){
  const slot=this.selections.shift();
  check(options.some(t=>t.slot===slot));
  return slot;
 }
 async complete(expected){
  const value=await D.fingerprint(g,this.seat);
  if(expected)check(value===expected);
  this.localDone=value;
  this.send('done',{n:this.pending.seq,hash:value});
  this.waitTimer=setTimeout(()=>{if(this.stage==='applying'&&!this.remoteDone)status('Várakozás a másik telefonra…')},1300);
  this.unblock();
 }
 unblock(){
  if(!this.remoteDone||!this.localDone)return;
  check(this.remoteDone===this.localDone);
  clearTimeout(this.waitTimer);status('');
  this.seq=this.pending.seq;this.pending=null;this.remoteDone=this.localDone=null;
  this.stage=g.phase==='finished'?'finished':'play';
  lock(false);
 }
}
function enter(seat,number){
 if(!gameData)return;
 duel?.stop();duel=new Duel(seat,number);duel.connect();
}
function leaveLobby(){
 if(!$('friend-choices').hidden||!form.hidden||duel){
  if(duel?.isPlaying||duel?.closed){location.href='index.html';return}
  duel?.stop();duel=null;panel('choices');return;
 }
 location.href='index.html';
}
$('friend-host').onclick=()=>{
 screen.hidden=true;
 showTeamPicker(()=>enter(0),()=>{panel('choices');$('friend-host').focus()});
};
$('friend-join').onclick=()=>{panel('form');digits.value='';syncInput();digits.focus()};
digits.addEventListener('input',syncInput);
digits.addEventListener('click',()=>digits.setSelectionRange(digits.value.length,digits.value.length));
form.onsubmit=e=>{e.preventDefault();if(/^\d{4}$/.test(digits.value))enter(1,digits.value)};
backButton.onclick=leaveLobby;
$('friend-retry').onclick=()=>{
 if(duel?.isPlaying){location.replace('engine-test-v110.html?mode=friends');return}
 const join=duel?.seat===1;duel?.stop();duel=null;
 if(join){panel('form');syncInput();digits.select()}else panel('choices');
};
begin.onclick=()=>{
 if(!duel||begin.hidden)return;
 begin.hidden=true;
 const d=duel;d.chain=d.chain.then(()=>d.start()).catch(e=>d.fail(e.message));
};
$('mulligan').onclick=()=>duel?.redraw();
$('start').onclick=()=>duel?.ready().catch(e=>duel?.fail(e.message));
$('end').onclick=()=>duel?.move({kind:'end'});
$('opp').onclick=null;
$('restart').onclick=()=>{if(confirm('Kilépsz a baráti csatából?')){duel.stop();location.replace('engine-test-v110.html?mode=friends')}};
$('result-restart').onclick=()=>{duel.stop();location.replace('engine-test-v110.html?mode=friends')};
$('home-btn').onclick=()=>{if(confirm('Kilépsz a baráti csatából?')){duel.stop();location.href='index.html'}};
window.addEventListener('pagehide',()=>duel?.stop());
window.addEventListener('pageshow',event=>{if(event.persisted&&duel?.closed)location.reload()});
document.addEventListener('visibilitychange',()=>{if(duel&&!duel.closed&&duel.last&&document.visibilityState==='visible'){duel.last=performance.now();duel.pulse()}});
panel('choices');
})();
