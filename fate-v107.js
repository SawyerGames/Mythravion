/* Cinematic rendering of the starter already selected by the core engine. */
(function(){'use strict';
const $=id=>document.getElementById(id);
let running=false;
function build(){const s=$('fate-screen');if(s)return s;const root=document.createElement('section');root.id='fate-screen';root.hidden=true;root.inert=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','fate-title');root.tabIndex=-1;
root.innerHTML='<div class="fate-sky"></div><div class="fate-halo"></div><div class="fate-mist" aria-hidden="true"><i></i><i></i><i></i></div><h1 class="fate-title" id="fate-title">A sors érméje</h1><p class="fate-subtitle" id="fate-subtitle">Az istenek döntenek…</p><div class="fate-table"><img src="battlefield-v08/MARBLE_TABLE.webp" alt=""></div><div class="fate-shadow"></div><div class="fate-anchor"><div class="fate-carrier"><div class="fate-coin"></div></div></div><div class="fate-vignette"></div><div class="fate-front-mist"></div><div class="fate-flare"></div><p class="fate-result" id="fate-result" role="status" aria-live="polite"></p>';
const c=root.querySelector('.fate-coin');for(let z=-4;z<=4;z+=2){const e=document.createElement('i');e.className='edge';e.style.transform=`translateZ(${z}px)`;c.append(e)}for(const [side,file] of [['green','COIN_GREEN'],['red','COIN_RED']]){const img=document.createElement('img');img.className='face '+side;img.src='battlefield-v08/'+file+'.webp';img.alt='';c.append(img)}document.body.append(root);return root;}
function preload(){return Promise.allSettled([...build().querySelectorAll('img')].map(i=>i.decode()));}
async function run(winner,seat=null){if(running)throw Error('Az érmefeldobás már folyamatban van.');if(winner!==0&&winner!==1)throw Error('Érvénytelen kezdőjátékos.');running=true;
const root=build(),q=s=>root.querySelector(s),result=$('fate-result'),sub=$('fate-subtitle');const online=seat===0||seat===1;
 root.querySelector('.player-coin')?.remove();
 if(online){
  const marker=document.createElement('img');marker.className='player-coin';
  marker.src='battlefield-v08/COIN_'+(seat?'RED':'GREEN')+'.webp';
  marker.alt=seat?'A te színed piros':'A te színed zöld';root.append(marker);
 }
 root.hidden=false;root.inert=false;root.focus({preventScroll:true});result.textContent='';result.dataset.winner=String(winner);sub.textContent='Az istenek döntenek…';const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const duration=reduced?1500:(window.MythAudio?.fateDuration||5000);const anims=[],timers=[];let scene=null;const animate=(s,frames)=>{const a=q(s).animate(frames,{duration,fill:'both',easing:'linear'});anims.push(a);a.pause();a.currentTime=0;return a;};const after=(fraction,fn)=>timers.push({at:duration*fraction,fn,done:false});const sound=k=>{try{window.MythAudio?.playFateFallback?.(k)}catch{}};
const final=winner===0?1440:1620;const announce=()=>{result.textContent=winner===(seat??0)?'Te kezdesz!':'Az ellenfél kezd!';sub.textContent=winner===0?'A zöld birodalomé az első lépés.':'A piros birodalomé az első lépés.';};
try{
 if(!reduced&&!online)await window.MythAudio?.prepareFate?.();
 const rear=q(winner===0?'.face.red':'.face.green');
 if(reduced)rear.style.visibility='hidden';else after(.51,()=>{rear.style.visibility='hidden'});
 if(reduced){q('.fate-carrier').style.transform='scale(.8)';q('.fate-coin').style.transform=`rotateX(${final}deg)`;animate('.fate-anchor',[{opacity:1},{opacity:1}]);animate('.fate-table',[{opacity:1},{opacity:1}]);animate('.fate-result',[{opacity:0},{offset:.15,opacity:1},{opacity:1}]);announce();}
 else{
 const y='min(36dvh,320px)';
 animate('.fate-anchor',[{opacity:0,offset:0},{opacity:0,offset:.08},{opacity:1,offset:.19},{opacity:1,offset:1}]);
 animate('.fate-carrier',[
 {transform:'translateY(13dvh) scale(.72) rotateZ(-12deg)',offset:0},{transform:'translateY(13dvh) scale(.72) rotateZ(-12deg)',offset:.08},
 {transform:`translateY(calc(-1 * ${y})) scale(.92) rotateZ(16deg)`,offset:.29,easing:'ease-in'},
 {transform:'translateY(-4dvh) scale(.85) rotateZ(-13deg)',offset:.46,easing:'ease-in'},
 {transform:'translateY(0) scale(.8) rotateZ(8deg)',offset:.51},
 {transform:'translateY(-1.8dvh) scale(.8) rotateZ(-6deg)',offset:.526},
 {transform:'translateY(0) scale(.8) rotateZ(5deg)',offset:.543},
 {transform:'translateY(-.65dvh) scale(.8) rotateZ(-4deg)',offset:.551},
 {transform:'translateY(0) scale(.8) rotateZ(4deg)',offset:.559},
 {transform:'translateY(0) scale(.8) rotateZ(-2deg)',offset:.589},
 {transform:'translateY(0) scale(.8) rotateZ(0deg)',offset:.648},{transform:'translateY(0) scale(.8)',offset:1}]);
 // First impact at 2.55 s; the original landing audio and keyframes run twice as fast.
 // From first contact the visible coin stays face-on; its in-plane spin slows until 3.24 s.
 animate('.fate-coin',[{transform:'rotateX(0deg) rotateZ(0deg)',offset:0},{transform:'rotateX(0deg) rotateZ(0deg)',offset:.08},{transform:'rotateX(720deg) rotateZ(110deg)',offset:.29}, {transform:`rotateX(${final}deg) rotateZ(235deg)`,offset:.51},
 {transform:`rotateX(${final}deg) rotateZ(310deg)`,offset:.543},
 {transform:`rotateX(${final}deg) rotateZ(345deg)`,offset:.575},
 {transform:`rotateX(${final}deg) rotateZ(357deg)`,offset:.622},
 {transform:`rotateX(${final}deg) rotateZ(360deg)`,offset:.648},
 {transform:`rotateX(${final}deg) rotateZ(360deg)`,offset:1}]);
 animate('.fate-table',[{opacity:0,offset:0},{opacity:0,offset:.24},{opacity:1,offset:.48},{opacity:1,offset:1}]);
 animate('.fate-shadow',[{opacity:0,offset:0},{opacity:0,offset:.37},{opacity:.65,offset:.51},{opacity:.25,offset:.526},{opacity:.68,offset:.543},{opacity:.8,offset:.648},{opacity:.8,offset:1}]);
 animate('.fate-front-mist',[{opacity:.9,transform:'translateY(12%)',offset:0},{opacity:.9,offset:.1},{opacity:.35,transform:'translateY(-13%)',offset:.33},{opacity:.7,offset:.45},{opacity:.08,transform:'translateY(12%)',offset:.78},{opacity:.1,offset:1}]);
 animate('.fate-flare',[{opacity:0,offset:0},{opacity:0,offset:.48},{opacity:1,offset:.51},{opacity:0,offset:.58},{opacity:0,offset:.63},{opacity:.65,offset:.648},{opacity:.3,offset:1}]);
 animate('.fate-result',[{opacity:0,transform:'translateY(12px)',offset:0},{opacity:0,offset:.73},{opacity:1,transform:'translateY(0)',offset:.80},{opacity:1,transform:'translateY(0)',offset:1}]);
 after(.08,()=>{if(!scene?.has('coin_flip'))sound('coin_flip')});after(.51,()=>{if(!scene?.has('coin_land'))sound('coin_land')});after(.73,announce);
 }
 // All animations and cue events share the same timeline as the scheduled audio.
 if(!reduced)scene=window.MythAudio?.beginFate?.();
 const startTime=performance.now();
 await new Promise(resolve=>{function frame(){const ms=Math.min(duration,scene?scene.elapsed():performance.now()-startTime);for(const a of anims)a.currentTime=ms;for(const t of timers){if(!t.done&&ms>=t.at){t.done=true;t.fn();}}if(ms>=duration)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);});
 if(!result.textContent)announce();
 }finally{scene?.stop();root.querySelectorAll('.face').forEach(im=>im.style.visibility='');anims.forEach(a=>a.cancel());q('.fate-carrier').style.transform='';q('.fate-coin').style.transform='';root.querySelector('.player-coin')?.remove();root.hidden=true;root.inert=true;running=false;}
 return winner;
}
window.FateCoin={run,preload};
})();
