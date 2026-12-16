/* Cinematic rendering of the starter already selected by the core engine. */
(function(){'use strict';
const $=id=>document.getElementById(id);
let running=false;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
function build(){const s=$('fate-screen');if(s)return s;const root=document.createElement('section');root.id='fate-screen';root.hidden=true;root.inert=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','fate-title');root.tabIndex=-1;
root.innerHTML='<div class="fate-sky"></div><div class="fate-halo"></div><div class="fate-mist" aria-hidden="true"><i></i><i></i><i></i></div><h1 class="fate-title" id="fate-title">A sors érméje</h1><p class="fate-subtitle" id="fate-subtitle">Az istenek döntenek…</p><div class="fate-table"><img src="battlefield-v08/MARBLE_TABLE.webp" alt=""></div><div class="fate-shadow"></div><div class="fate-anchor"><div class="fate-carrier"><div class="fate-coin"></div></div></div><div class="fate-vignette"></div><div class="fate-front-mist"></div><div class="fate-flare"></div><p class="fate-result" id="fate-result" role="status" aria-live="polite"></p>';
const c=root.querySelector('.fate-coin');for(let z=-4;z<=4;z+=2){const e=document.createElement('i');e.className='edge';e.style.transform=`translateZ(${z}px)`;c.append(e)}for(const [side,file] of [['green','COIN_GREEN'],['red','COIN_RED']]){const img=document.createElement('img');img.className='face '+side;img.src='battlefield-v08/'+file+'.webp';img.alt='';c.append(img)}document.body.append(root);return root;}
function preload(){return Promise.allSettled([...build().querySelectorAll('img')].map(i=>i.decode()));}
async function run(winner){if(running)throw Error('Az érmefeldobás már folyamatban van.');if(winner!==0&&winner!==1)throw Error('Érvénytelen kezdőjátékos.');running=true;
const root=build(),q=s=>root.querySelector(s),result=$('fate-result'),sub=$('fate-subtitle');root.hidden=false;root.inert=false;root.focus({preventScroll:true});result.textContent='';result.dataset.winner=String(winner);sub.textContent='Az istenek döntenek…';const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const duration=reduced?2200:10000;const anims=[],timers=[];const animate=(s,frames)=>{const a=q(s).animate(frames,{duration,fill:'both',easing:'linear'});anims.push(a);return a;};const after=(fraction,fn)=>timers.push(setTimeout(fn,duration*fraction));const sound=k=>{try{window.MythAudio?.play(k)}catch{}};
const final=winner===0?1440:1620;const announce=()=>{result.textContent=winner===0?'Te kezdesz!':'Az ellenfél kezd!';sub.textContent=winner===0?'A zöld birodalomé az első lépés.':'A piros birodalomé az első lépés.';};
try{
 if(reduced){q('.fate-coin').style.transform=`rotateX(${final}deg)`;animate('.fate-anchor',[{opacity:1},{opacity:1}]);animate('.fate-table',[{opacity:1},{opacity:1}]);animate('.fate-result',[{opacity:0},{offset:.15,opacity:1},{opacity:1}]);announce();}
 else{
 const y='min(36dvh,320px)';
 animate('.fate-anchor',[{opacity:0,offset:0},{opacity:0,offset:.08},{opacity:1,offset:.19},{opacity:1,offset:1}]);
 animate('.fate-carrier',[
 {transform:'translateY(13dvh) scale(.72) rotateZ(-12deg)',offset:0},{transform:'translateY(13dvh) scale(.72) rotateZ(-12deg)',offset:.08},
 {transform:`translateY(calc(-1 * ${y})) scale(.92) rotateZ(16deg)`,offset:.29,easing:'ease-in'},
 {transform:'translateY(-4dvh) scale(.85) rotateZ(-13deg)',offset:.46,easing:'ease-in'},
 {transform:'translateY(0) scale(.8) rotateZ(8deg)',offset:.51},
 {transform:'translateY(-3dvh) scale(.82) rotateZ(-7deg)',offset:.56},
 {transform:'translateY(0) scale(.86) rotateZ(10deg)',offset:.61},
 {transform:'translateY(0) scale(.91) rotateZ(-9deg)',offset:.68},
 {transform:'translateY(0) scale(.94) rotateZ(5deg)',offset:.74},
 {transform:'translateY(0) scale(.96) rotateZ(-2deg)',offset:.80},
 {transform:'translateY(0) scale(1) rotateZ(0deg)',offset:.84},{transform:'translateY(0) scale(1)',offset:1}]);
 // Full revolutions while airborne, then wobble around the edge before settling onto the selected face.
 animate('.fate-coin',[{transform:'rotateX(0deg) rotateZ(0deg)',offset:0},{transform:'rotateX(0deg) rotateZ(0deg)',offset:.08},{transform:'rotateX(720deg) rotateZ(110deg)',offset:.29},{transform:'rotateX(1170deg) rotateZ(235deg)',offset:.51},{transform:'rotateX(1230deg) rotateZ(290deg)',offset:.56},{transform:'rotateX(1355deg) rotateZ(355deg)',offset:.61},{transform:`rotateX(${final-70}deg) rotateZ(390deg)`,offset:.69},{transform:`rotateX(${final+55}deg) rotateZ(367deg)`,offset:.75},{transform:`rotateX(${final-33}deg) rotateZ(350deg)`,offset:.79},{transform:`rotateX(${final+20}deg) rotateZ(360deg)`,offset:.82},{transform:`rotateX(${final+28}deg) rotateZ(360deg)`,offset:.85},{transform:`rotateX(${final+28}deg) rotateZ(360deg)`,offset:1}]);
 animate('.fate-table',[{opacity:0,offset:0},{opacity:0,offset:.24},{opacity:1,offset:.48},{opacity:1,offset:1}]);
 animate('.fate-shadow',[{opacity:0,offset:0},{opacity:0,offset:.37},{opacity:.65,offset:.51},{opacity:.25,offset:.56},{opacity:.68,offset:.61},{opacity:.8,offset:.85},{opacity:.8,offset:1}]);
 animate('.fate-front-mist',[{opacity:.9,transform:'translateY(12%)',offset:0},{opacity:.9,offset:.1},{opacity:.35,transform:'translateY(-13%)',offset:.33},{opacity:.7,offset:.45},{opacity:.08,transform:'translateY(12%)',offset:.78},{opacity:.1,offset:1}]);
 animate('.fate-flare',[{opacity:0,offset:0},{opacity:0,offset:.48},{opacity:1,offset:.51},{opacity:0,offset:.58},{opacity:0,offset:.81},{opacity:.8,offset:.85},{opacity:.3,offset:1}]);
 animate('.fate-result',[{opacity:0,transform:'translateY(12px)',offset:0},{opacity:0,offset:.84},{opacity:1,transform:'translateY(0)',offset:.89},{opacity:1,transform:'translateY(0)',offset:1}]);
 after(.06,()=>sound('coin_flip'));after(.51,()=>sound('coin_land'));after(.84,()=>{announce();sound('coin_reveal')});
 }
 await pause(duration);if(!result.textContent)announce();
 }finally{timers.forEach(clearTimeout);anims.forEach(a=>a.cancel());q('.fate-coin').style.transform='';root.hidden=true;root.inert=true;running=false;}
 return winner;
}
window.FateCoin={run,preload};
})();
