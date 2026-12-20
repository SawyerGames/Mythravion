/* The normal GitHub Pages build uses PeerJS Cloud for discovery.
   A private WebSocket endpoint can be set here for a separately hosted relay. */
(function(root){
'use strict';
const relayURL='';
const prefix='mythravion-duel-107-';
const cdns=['https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',
            'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
async function client(){
 if(root.Peer)return root.Peer;
 if(!root.RTCPeerConnection)throw Error('A böngésző nem támogatja a közvetlen kapcsolatot. Nyisd meg a játékot Chrome-ban vagy Safariban.');
 for(const url of cdns){
  await new Promise(resolve=>{
   const script=document.createElement('script');
   function done(){clearTimeout(timer);script.onload=script.onerror=null;script.remove();resolve()}
   const timer=setTimeout(done,8000);
   script.src=url;script.async=true;script.referrerPolicy='no-referrer';script.onload=script.onerror=done;
   document.head.append(script);
  });
  if(root.Peer)return root.Peer;
 }
 throw Error('A kapcsolódáshoz szükséges program nem töltődött be. Ellenőrizd az internetkapcsolatot.');
}
function code(){return String(1000+Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]/4294967296*9000))}
const missing='Nem található szabad csata ezzel a kóddal. Ellenőrizd a számot, és próbáld újra.';
const lost='Megszakadt a kapcsolat a barátoddal. Új csatát indíthattok.';
const failed='Nem sikerült létrehozni a kapcsolatot. Ellenőrizd az internetet, vagy próbáljatok másik hálózatot.';
function connect({seat,number,onCode,onOpen,onMessage,onError}){
 let stopped=false,peer,channel,timer,retries=0,ws;
 const host=seat===0;
 const stop=()=>{stopped=true;clearTimeout(timer);try{channel?.close()}catch{}try{peer?.destroy()}catch{}try{ws?.close()}catch{}};
 const fail=reason=>{if(stopped)return;stop();onError(reason)};
 const deadline=(ms,reason=failed)=>{clearTimeout(timer);timer=setTimeout(()=>fail(reason),ms)};
 function send(data){
  if(stopped)throw Error(lost);
  if(ws?.readyState===1)ws.send(JSON.stringify({type:'data',body:data}));
  else if(channel?.open)channel.send(data);
  else throw Error(lost);
 }
 function relay(){
  deadline(16000);ws=new WebSocket(relayURL);
  ws.onopen=()=>ws.send(JSON.stringify({type:host?'create':'join',number}));
  ws.onmessage=e=>{
   if(stopped)return;
   try{
    const m=JSON.parse(e.data);
    if(m.type==='code'&&host&&/^\d{4}$/.test(m.number)){clearTimeout(timer);onCode(m.number)}
    else if(m.type==='connected'){clearTimeout(timer);onOpen()}
    else if(m.type==='data')onMessage(m.body);
    else fail(m.type==='missing'?missing:lost);
   }catch{fail(failed)}
  };
  ws.onclose=()=>fail(lost);ws.onerror=()=>fail(failed);
 }
 function adopt(c){
  if(stopped||channel){c.close();return}
  channel=c;let started=false;
  deadline(20000);
  const opened=()=>{
   if(stopped||started)return;
   started=true;clearTimeout(timer);onOpen();
  };
  c.on('data',data=>{if(!stopped){opened();onMessage(data)}});
  c.on('open',opened);c.on('error',()=>fail(started?lost:failed));
  c.on('close',()=>fail(started?lost:missing));
  if(c.open)opened();
 }
 function listen(Peer){
  if(stopped)return;
  const key=host?code():number;
  const id=host?prefix+key:prefix+'p-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).map(n=>n.toString(36)).join('-');
  const p=peer=new Peer(id,{secure:true,debug:0});
  const current=()=>!stopped&&p===peer;
  deadline(16000);
  p.on('open',()=>{
   if(!current())return;
   clearTimeout(timer);
   if(channel)return;
   if(host)onCode(key);
   else{
    try{
     const c=p.connect(prefix+key,{reliable:true,serialization:'json',metadata:{game:'MYTHRAVION',version:107}});
     if(c)adopt(c);else fail(missing);
    }catch{fail(failed)}
   }
  });
  p.on('connection',c=>{
   if(!current()||!host||channel||c.metadata?.version!==107||c.metadata?.game!=='MYTHRAVION'){
    c.on('open',()=>c.close());if(c.open)c.close();return;
   }
   adopt(c);
  });
  p.on('disconnected',()=>{
   if(!current()||channel?.open)return;
   deadline(15000);
   setTimeout(()=>{if(current()&&p.disconnected&&!p.destroyed)try{p.reconnect()}catch{fail(failed)}},850);
  });
  p.on('error',e=>{
   if(!current())return;
   if(channel?.open&&['network','server-error','socket-error','socket-closed','disconnected','peer-unavailable'].includes(e.type))return;
   if(e.type==='unavailable-id'&&!channel&&retries++<12){
    peer=null;p.destroy();setTimeout(()=>{try{listen(Peer)}catch{fail(failed)}},120);
   }else fail(e.type==='peer-unavailable'?missing:failed);
  });
  p.on('close',()=>{if(current())fail(lost)});
 }
 Promise.resolve().then(async()=>{
  if(relayURL){relay();return}
  const Peer=await client();listen(Peer);
 }).catch(e=>fail(e.message||failed));
 return {send,stop};
}
root.FriendLink={connect};
})(globalThis);
