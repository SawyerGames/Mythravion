/* MYTHRAVION: original, procedural sound design. No external media. */
(function(){'use strict';
const defaults={effects:true,effectsVolume:.65,music:false,musicVolume:.25};
let settings={...defaults};try{const v=JSON.parse(localStorage.getItem('mythravion.audio.v07')||'{}');for(const key of ['effects','music'])if(typeof v[key]==='boolean')settings[key]=v[key];for(const key of ['effectsVolume','musicVolume'])if(typeof v[key]==='number'&&Number.isFinite(v[key]))settings[key]=Math.max(0,Math.min(1,v[key]));}catch{}
let ctx,master,sfx,music,noise,clock=null,next=0,beat=0,unlocked=false;const pauses=new Set();const musicNodes=new Set();
function save(){try{localStorage.setItem('mythravion.audio.v07',JSON.stringify(settings))}catch{}}
function gainTo(node,value){if(!node||!ctx)return;node.gain.cancelScheduledValues(ctx.currentTime);node.gain.setTargetAtTime(value,ctx.currentTime,.025)}
function levels(){gainTo(sfx,settings.effects?settings.effectsVolume*.7:0);gainTo(music,settings.music?settings.musicVolume*.32:0);}
function create(){if(ctx)return true;const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;try{ctx=new C();master=ctx.createDynamicsCompressor();master.threshold.value=-19;master.ratio.value=5;master.connect(ctx.destination);sfx=ctx.createGain();music=ctx.createGain();sfx.connect(master);music.connect(master);levels();noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*1.6),ctx.sampleRate);const a=noise.getChannelData(0);let seed=9137;for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a[i]=(seed/4294967296)*2-1;}return true}catch{ctx=null;return false}}
function sync(){if(!ctx||!unlocked)return;if(pauses.size){if(ctx.state==='running')ctx.suspend().catch(()=>{});return}if(ctx.state!=='running')ctx.resume().then(()=>schedule()).catch(()=>{});else schedule()}
function unlock(){if(!create())return false;unlocked=true;sync();return true}
function pause(reason,on=true){if(on)pauses.add(reason);else pauses.delete(reason);sync()}
function tone({freq=440,end=freq,type='sine',time=0,dur=.3,vol=.1,attack=.012,bus=sfx}){if(!ctx||!bus)return;const t=ctx.currentTime+Math.max(0,time);const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(15,end),t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+Math.min(attack,dur*.45));g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(bus);o.start(t);o.stop(t+dur+.015);if(bus===music)musicNodes.add(o);o.onended=()=>{musicNodes.delete(o);o.disconnect();g.disconnect()}}
function hiss({time=0,dur=.25,vol=.1,freq=1800,q=.8,type='bandpass',end=freq}){if(!ctx)return;const t=ctx.currentTime+time;const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=noise;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,end),t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+Math.min(.018,dur*.4));g.gain.exponentialRampToValueAtTime(.0001,t+dur);n.connect(f);f.connect(g);g.connect(sfx);n.start(t);n.stop(t+dur+.01);n.onended=()=>{n.disconnect();f.disconnect();g.disconnect()}}
function bell(freq,time=0,vol=.09,dur=.65){tone({freq,time,dur,vol});tone({freq:freq*2.76,time,dur:dur*.62,vol:vol*.34});tone({freq:freq*5.4,time,dur:dur*.27,vol:vol*.12})}
function play(kind){if(!ctx||!unlocked||!settings.effects||settings.effectsVolume===0||pauses.size||ctx.state!=='running')return false;
 switch(kind){
 case 'summon':hiss({dur:.65,vol:.15,freq:330,end:3100,q:.7});tone({freq:98,end:147,dur:.65,vol:.14,type:'triangle'});[294,440,587,880].forEach((f,i)=>bell(f,i*.105,.075,.8));break;
 case 'card':hiss({dur:.24,vol:.14,freq:1200,end:420,q:.6});tone({freq:220,end:130,dur:.19,vol:.085,type:'triangle'});break;
 case 'place':tone({freq:115,end:54,dur:.21,vol:.2,type:'triangle'});hiss({dur:.12,vol:.09,freq:850,end:350});break;
 case 'wall':tone({freq:81,end:35,dur:.45,vol:.22,type:'triangle'});[0,.08,.17].forEach(t=>hiss({time:t,dur:.17,vol:.12,freq:620,end:220}));break;
 case 'ability':hiss({dur:.72,vol:.12,freq:500,end:2800,q:1});[196,293.66,392,587.33].forEach((f,i)=>bell(f,i*.11,.095,.78));break;
 case 'trap':hiss({dur:.42,vol:.17,freq:2800,end:440,q:1.8});tone({freq:147,end:55,dur:.55,vol:.16,type:'triangle'});break;
 case 'clash':hiss({dur:.45,vol:.30,freq:2900,end:900,q:1.5});[715,1139,1781,2687].forEach((f,i)=>tone({freq:f,end:f*.92,dur:.47-i*.06,vol:.11/(1+i*.35)}));tone({freq:95,end:44,dur:.28,vol:.22,type:'triangle'});break;
 case 'hit':tone({freq:130,end:49,dur:.24,vol:.20,type:'triangle'});hiss({dur:.18,vol:.14,freq:680,end:190});break;
 case 'block':bell(330,0,.09,.36);tone({freq:110,end:70,dur:.2,vol:.12,type:'triangle'});break;
 case 'shatter':for(let i=0;i<5;i++){hiss({time:i*.045,dur:.20,vol:.14,freq:1800+i*630,end:550+i*90,q:1.1});bell(730+i*123,i*.042,.045,.21)}tone({freq:100,end:36,dur:.43,vol:.18,type:'triangle'});break;
 case 'heal': [392,493.88,587.33,783.99].forEach((f,i)=>bell(f,i*.12,.07,.55));break;
 case 'stone':hiss({dur:.53,vol:.19,freq:900,end:140,q:.6});tone({freq:72,end:35,dur:.55,vol:.13,type:'triangle'});break;
 case 'turn':bell(293.66,0,.07,.4);bell(440,.17,.08,.5);break;
 case 'victory':[261.63,329.63,392,523.25].forEach((f,i)=>bell(f,i*.17,.095,.9));break;
 case 'defeat':[293.66,220,146.83].forEach((f,i)=>tone({freq:f,time:i*.18,dur:.65,vol:.12,type:'triangle'}));break;
 default:return false;
 }return true;
}
// Original sparse modal ambience: four changing dyads, plucked accents, no sampled music.
const roots=[146.83,130.81,116.54,130.81];const accents=[293.66,349.23,440,392,261.63,329.63,392,349.23,233.08,293.66,349.23,329.63,261.63,293.66,392,293.66];
function schedule(){if(!ctx||ctx.state!=='running'||pauses.size||!settings.music||!settings.musicVolume)return;if(next<ctx.currentTime+.03)next=ctx.currentTime+.08;while(next<ctx.currentTime+.7){const t=next-ctx.currentTime;const root=roots[Math.floor(beat/4)%4];if(beat%4===0){tone({freq:root/2,time:t,dur:3.2,vol:.12,attack:.55,bus:music});tone({freq:root*1.5,time:t,dur:3.2,vol:.055,attack:.65,bus:music});}tone({freq:accents[beat%16],time:t,dur:1.45,vol:.075,attack:.025,bus:music});tone({freq:accents[beat%16]*2,time:t,dur:.65,vol:.018,bus:music});beat++;next+=.85}}
function musicTimer(){if(clock!==null){clearInterval(clock);clock=null}if(settings.music&&settings.musicVolume>0){clock=setInterval(schedule,250);schedule()}else{for(const o of musicNodes){try{o.stop()}catch{}}musicNodes.clear();next=0;}}
function set(values){const oldMusic=settings.music,oldVolume=settings.musicVolume;for(const key of ['effects','music'])if(typeof values[key]==='boolean')settings[key]=values[key];for(const key of ['effectsVolume','musicVolume'])if(typeof values[key]==='number'&&Number.isFinite(values[key]))settings[key]=Math.max(0,Math.min(1,values[key]));save();levels();if(oldMusic!==settings.music||(oldVolume===0)!==(settings.musicVolume===0))musicTimer();return {...settings}}
function init(){document.addEventListener('click',unlock,{capture:true});document.addEventListener('visibilitychange',()=>pause('hidden',document.hidden));pause('hidden',document.hidden);musicTimer();window.addEventListener('pagehide',()=>pause('page',true));window.addEventListener('pageshow',()=>pause('page',false));}
window.MythAudio={init,unlock,pause,play,set,get:()=>({...settings}),supported:()=>!!(window.AudioContext||window.webkitAudioContext),state:()=>ctx?.state||'not-started'};
})();
