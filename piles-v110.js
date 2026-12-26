/* Only presentation state. The rules own hand order, deck size and the discard stack. */
const Piles=(()=>{
 let pending=null;
 const slotFor=(i,type)=>document.querySelector((i?'#enemy':'#own')+' .pile-'+type);
 const sideName=i=>i?'Ellenfél':'Saját';
 function count(node,n){
  const qty=node.querySelector('b'),frame=node.querySelector('.pile-frame');
  const height=Math.max(0,Math.min(1,(n-1)/41));
  frame.style.setProperty('--depth',(height*9).toFixed(2)+'px');
  frame.style.setProperty('--spread',(height*2.7).toFixed(2)+'px');
  frame.style.setProperty('--shade',(1+height*4).toFixed(2)+'px');
  node.classList.toggle('empty',n===0);
  node.dataset.count=String(n);
  qty.textContent=n?String(n):'';
  qty.hidden=!n;
  const title=node.dataset.label+', '+n+' lap';node.setAttribute('aria-label',title);
 }
 function pile(i,isDeck){
  const p=g.players[i],item=pending?.[i],list=isDeck?p.deck:p.discard;
  const n=isDeck&&item?item.remaining:list.length;
  const node=el('div','utility pile-'+(isDeck?'deck':'discard'));
  node.dataset.label=sideName(i)+(isDeck?' húzópakli':' dobópakli');
  const frame=el('div','pile-frame');
  node.append(frame,el('b'));
  if(isDeck){
   const im=el('img','pile-back');im.src=MythTeams.back(p.team);im.alt='';im.draggable=false;frame.append(im);
  }else if(n){
   const top=list[n-1],def=g.def(top);
   const face=art(def,false,{owner:i});face.classList.add('discard-face');
   frame.append(face);node.dataset.top=top.id;
   node.dataset.label+=' – '+def.name_hu;
   node.tabIndex=0;node.setAttribute('role','button');
   node.onclick=()=>{if(!busy&&!logOpen)open(def,{owner:i})};
   node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();node.click()}};
  }
  count(node,n);return node;
 }
 const mark=i=>{const p=g.players[i];return {seen:new Set(p.hand.map(c=>c.uid)),discard:new Set(p.discard.map(c=>c.uid))}};
 const hide=c=>pending?.[0]?.hidden.has(c.uid);
 const visible=(i,n)=>n-(pending?.[i]?.hidden.size||0);
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const snooze=ms=>new Promise(r=>setTimeout(r,ms));
 const nextFrame=()=>new Promise(r=>requestAnimationFrame(r));
 async function deliver(i,entry,k,game){
  if(g!==game||!pending?.[i])return;
  const {c,from}=entry,batch=pending[i],node=slotFor(i,from),frame=node.querySelector('.pile-frame');
  const hand=$('hand'),col=i?null:hand.querySelector('[data-draw="'+c.uid+'"]');
  const dest=i?document.querySelector('#enemy .enemyhand .back-small'):col?.querySelector('.tile');
  if(!dest)return;
  const start=frame.getBoundingClientRect(),end=dest.getBoundingClientRect(),small=reduced();
  if(from==='deck')count(node,--batch.remaining);
  const marker=el('div','draw-flight');marker.dataset.owner=String(i);marker.setAttribute('aria-hidden','true');
  Object.assign(marker.style,{width:start.width+'px',height:start.height+'px',left:start.x+'px',top:start.y+'px',zIndex:String(25+k)});
  const back=el('img','flight-back');back.src=MythTeams.back(game.players[i].team);back.alt='';
  marker.append(back);
  // A rival's card never gets a face in this animation or the opponent's hidden hand.
  const face=!i&&dest.querySelector('.art')?.cloneNode(true);
  if(face){face.classList.remove('asset-pending');face.classList.add('flight-face');marker.append(face)}
  document.body.append(marker);
  const duration=small?135:(i?410:490);
  const x=start.width/2+start.x,y=start.height/2+start.y;
  let flight;
  try{
   const dx=end.x+end.width/2-x,dy=end.y+end.height/2-y;
   const scale=Math.min(3,Math.max(.18,end.width/(start.width||1)));
   const angle=i?8:-10,arc=Math.min(innerWidth*.13,48)*(from==='deck'?1:-1);
   const pose=(t,r,z,bend=0)=>'translate3d('+(dx*t+bend)+'px,'+(dy*t-Math.abs(bend)*.52)+'px,0) rotate('+r+'deg) scale('+z+')';
   const frames=small?[{transform:pose(0,0,1),opacity:.35},{transform:pose(1,0,scale),opacity:1}]:
    [{transform:pose(0,0,1)},{transform:pose(.45,angle,1.22,arc),offset:.45},{transform:pose(1,0,scale)}];
   const opts={duration,fill:'forwards',easing:'cubic-bezier(.27,.58,.34,1)'};
   if(face){
    if(from==='discard'){back.hidden=true;face.animate([{filter:'grayscale(1)'},{filter:'none'}],opts)}
    else{
     back.animate([{transform:'scaleX(1)'},{transform:'scaleX(1)',offset:.42},{transform:'scaleX(0)',offset:.65},{transform:'scaleX(0)'}],opts);
     face.animate([{transform:'scaleX(0)'},{transform:'scaleX(0)',offset:.65},{transform:'scaleX(1)',offset:.87},{transform:'scaleX(1)'}],opts);
    }
   }
   flight=marker.animate(frames,opts);
   await flight.finished.catch(()=>{});
  }finally{
   marker.remove();batch.hidden.delete(c.uid);
   if(col)col.classList.remove('incoming');
   if(i&&g===game){
    const handNode=document.querySelector('#enemy .enemyhand'),n=game.players[1].hand.length-batch.hidden.size;
    if(handNode){handNode.querySelector('b').textContent=String(n);handNode.setAttribute('aria-label',n+' lap az ellenfél kezében')}
   }
  }
 }
 async function show(changes){
  const game=g,byOwner={};
  for(const [i,old] of changes){
   const p=game.players[i],entries=p.hand.filter(c=>!old?.seen.has(c.uid)).map(c=>({c,from:old?.discard.has(c.uid)?'discard':'deck'}));
   if(entries.length)byOwner[i]={entries,hidden:new Set(entries.map(e=>e.c.uid)),remaining:p.deck.length+entries.filter(e=>e.from==='deck').length};
  }
  if(!Object.keys(byOwner).length){await render();return}
  pending=byOwner;
  document.body.classList.add('receiving-cards');
  try{
   await render();await nextFrame();
   if(g!==game)return;
   await Promise.all(Object.keys(byOwner).map(async key=>{
    const i=+key,list=byOwner[i].entries,hand=$('hand');
    // Settle the hand strip before launching a group. No card ever aims for
    // a slot that another card will scroll away while it is still airborne.
    for(let start=0;start<list.length;){
     if(g!==game)break;
     let stop=list.length;
     if(!i){
      const bounds=c=>hand.querySelector('[data-draw="'+c.uid+'"] .tile').getBoundingClientRect();
      const hr=hand.getBoundingClientRect(),first=bounds(list[start].c);
      let right=first.right;
      stop=start+1;
      while(stop<list.length){
       const r=bounds(list[stop].c);
       if(r.right-first.left>hr.width+.5)break;
       right=r.right;stop++;
      }
      if(right>hr.right+.2)hand.scrollLeft+=Math.ceil(right-hr.right);
      else if(first.left<hr.left-.2)hand.scrollLeft-=Math.ceil(hr.left-first.left);
     }
     const runners=[];
     for(let k=start;k<stop;k++){
      if(k>start)await snooze(reduced()?35:128);
      if(g!==game)break;
      runners.push(deliver(i,list[k],k,game));
     }
     await Promise.all(runners);
     start=stop;
    }
   }));
  }catch(err){console.warn('Laphúzás',err)}
  finally{
   pending=null;document.body.classList.remove('receiving-cards');
   if(game===g){if(byOwner[0]&&game.phase==='setup')$('hand').scrollLeft=0;await render()}
  }
 }
 return {pile,mark,hide,visible,active:()=>!!pending,show,opening:()=>show([[0,null],[1,null]]),update:(i,before)=>show([[i,before]])};
})();
