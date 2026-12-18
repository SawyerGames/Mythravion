/* MYTHRAVION V0.10.0: synchronized, shorter fate intro. Existing combat audio retained. */
(function(){'use strict';
const defaults={effects:true,effectsVolume:.65,music:false,musicVolume:.25};
let settings={...defaults};try{const v=JSON.parse(localStorage.getItem('mythravion.audio.v07')||'{}');for(const key of ['effects','music'])if(typeof v[key]==='boolean')settings[key]=v[key];for(const key of ['effectsVolume','musicVolume'])if(typeof v[key]==='number'&&Number.isFinite(v[key]))settings[key]=Math.max(0,Math.min(1,v[key]));}catch{}
let ctx,master,sfx,music,noise,clock=null,next=0,beat=0,unlocked=false;const pauses=new Set();const musicNodes=new Set();let soundtrack=null,trackFailed=false,cinematic=false;

const customFiles={attack_entry:'attack_entry',summon:'ifh_summon',trap:'trap',stone:'petrify',petrify:'petrify',dust:'stone_destroy',structure_damage:'structure_damage',structure_destroy:'structure_destroy',death:'ifh_death',clash:'sword_clash',wall:'wall_build',gear:'item_play',relic:'item_play',coin_flip:'coin_flip',coin_land:'coin_land',coin_dramatic:'coin_dramatic'};
const customGain={attack_entry:1.25,ifh_summon:.8,trap:1,petrify:1,stone_destroy:.75,structure_damage:1,structure_destroy:.8,ifh_death:1,sword_clash:1.4,wall_build:1,item_play:.75};
const downloads=new Map(),decoded=new Map(),decoding=new Map(),failed=new Set();
function preloadCustom(){
 for(const name of new Set(Object.values(customFiles))){
  if(downloads.has(name))continue;
  const p=fetch('audio/'+name+'.mp3',{cache:'default'}).then(r=>{if(!r.ok)throw Error('missing');return r.arrayBuffer()}).then(b=>{if(!b.byteLength)throw Error('empty');return b}).catch(()=>{failed.add(name);return null});
  downloads.set(name,p);
 }
}
function decodeCustom(){
 if(!ctx)return;preloadCustom();
 for(const [name,p] of downloads){
  if(decoding.has(name))continue;
  decoding.set(name,p.then(b=>b?ctx.decodeAudioData(b.slice(0)):null).then(b=>{if(b)decoded.set(name,b)}).catch(()=>failed.add(name)));
 }
}
function customPlay(kind){
 const name=customFiles[kind],buffer=decoded.get(name);
 if(!buffer)return false;
 try{
  const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffer;g.gain.value=customGain[name]??1;
  src.connect(g);g.connect(sfx);src.onended=()=>{src.disconnect();g.disconnect()};src.start();return true;
 }catch{return false}
}

function save(){try{localStorage.setItem('mythravion.audio.v07',JSON.stringify(settings))}catch{}}
function gainTo(node,value){if(!node||!ctx)return;node.gain.cancelScheduledValues(ctx.currentTime);node.gain.setTargetAtTime(value,ctx.currentTime,.025)}
function levels(){gainTo(sfx,settings.effects?settings.effectsVolume*.7:0);gainTo(music,settings.music&&!cinematic?settings.musicVolume*.32:0);}
function create(){if(ctx)return true;const C=window.AudioContext||window.webkitAudioContext;if(!C)return false;try{ctx=new C();master=ctx.createDynamicsCompressor();master.threshold.value=-19;master.ratio.value=5;master.connect(ctx.destination);sfx=ctx.createGain();music=ctx.createGain();sfx.connect(master);music.connect(master);levels();noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*1.6),ctx.sampleRate);const a=noise.getChannelData(0);let seed=9137;for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;a[i]=(seed/4294967296)*2-1;}return true}catch{ctx=null;return false}}
function syncTrack(){if(!unlocked)return;if(settings.music&&settings.musicVolume>0&&!trackFailed&&!soundtrack){soundtrack=new Audio('audio/background.mp3');soundtrack.loop=true;soundtrack.preload='none';soundtrack.addEventListener('error',()=>{trackFailed=true;soundtrack.pause();schedule();});}if(!soundtrack)return;soundtrack.volume=settings.musicVolume*.8;if(!settings.music||!settings.musicVolume||pauses.size||trackFailed||cinematic){soundtrack.pause();return;}if(soundtrack.paused)soundtrack.play().catch(()=>{if(pauses.size||!settings.music)return;/* retry on next user gesture */});}
function sync(){syncTrack();if(!ctx||!unlocked)return;if(pauses.size){if(ctx.state==='running')ctx.suspend().catch(()=>{});return}if(ctx.state!=='running')ctx.resume().then(()=>schedule()).catch(()=>{});else schedule()}
function unlock(){if(!create())return false;unlocked=true;decodeCustom();sync();return true}
function pause(reason,on=true){if(on)pauses.add(reason);else pauses.delete(reason);sync()}
function tone({freq=440,end=freq,type='sine',time=0,dur=.3,vol=.1,attack=.012,bus=sfx}){if(!ctx||!bus)return;const t=ctx.currentTime+Math.max(0,time);const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(15,end),t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+Math.min(attack,dur*.45));g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(bus);o.start(t);o.stop(t+dur+.015);if(bus===music)musicNodes.add(o);o.onended=()=>{musicNodes.delete(o);o.disconnect();g.disconnect()}}
function hiss({time=0,dur=.25,vol=.1,freq=1800,q=.8,type='bandpass',end=freq}){if(!ctx)return;const t=ctx.currentTime+time;const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=noise;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(Math.max(30,end),t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+Math.min(.018,dur*.4));g.gain.exponentialRampToValueAtTime(.0001,t+dur);n.connect(f);f.connect(g);g.connect(sfx);n.start(t);n.stop(t+dur+.01);n.onended=()=>{n.disconnect();f.disconnect();g.disconnect()}}
function bell(freq,time=0,vol=.09,dur=.65){tone({freq,time,dur,vol});tone({freq:freq*2.76,time,dur:dur*.62,vol:vol*.34});tone({freq:freq*5.4,time,dur:dur*.27,vol:vol*.12})}
function play(kind){if(!ctx||!unlocked||!settings.effects||settings.effectsVolume===0||pauses.size||ctx.state!=='running')return false;
 if(customPlay(kind))return true;
 switch(kind){
 case 'coin_flip':hiss({dur:1.25,vol:.10,freq:500,end:4400,q:.9});tone({freq:74,end:146,dur:1.15,vol:.16,type:'triangle',attack:.24});[820,1370,2140].forEach((f,i)=>bell(f,i*.08,.05,.7));break;
 case 'coin_land':bell(1380,0,.15,.5);hiss({dur:.13,vol:.16,freq:3000,end:900});[.25,.52,.76,.96,1.13,1.27,1.38,1.47,1.54,1.60,1.65,1.70,1.75].forEach((t,i)=>bell(950+i*29,t,.065/(1+i*.09),.19));break;
 case 'coin_reveal':[196,294,392,587,784].forEach((f,i)=>bell(f,i*.095,.07,.85));break;
 case 'summon':hiss({dur:.65,vol:.15,freq:330,end:3100,q:.7});tone({freq:98,end:147,dur:.65,vol:.14,type:'triangle'});[294,440,587,880].forEach((f,i)=>bell(f,i*.105,.075,.8));break;
 case 'card':hiss({dur:.24,vol:.14,freq:1200,end:420,q:.6});tone({freq:220,end:130,dur:.19,vol:.085,type:'triangle'});break;
 case 'place':tone({freq:115,end:54,dur:.21,vol:.2,type:'triangle'});hiss({dur:.12,vol:.09,freq:850,end:350});break;
 case 'wall': [0,.15,.31,.47].forEach((t,i)=>{tone({freq:100-i*9,end:40,dur:.16,time:t,vol:.18,type:'triangle'});hiss({time:t,dur:.15,vol:.17,freq:850-i*90,end:180,q:.7})});break;
 case 'ability':hiss({dur:.72,vol:.12,freq:500,end:2800,q:1});[196,293.66,392,587.33].forEach((f,i)=>bell(f,i*.11,.095,.78));break;
 case 'trap':hiss({dur:.10,vol:.23,freq:3600,end:1500,q:2});[760,1450,2380].forEach((f,i)=>tone({freq:f,end:f*.82,dur:.25,time:.09,vol:.12/(i+1),type:'triangle'}));tone({freq:130,end:45,dur:.23,time:.09,vol:.19});break;
 case 'relic':hiss({dur:.85,vol:.1,freq:230,end:2100,q:1.3});[147,220,311,440].forEach((f,i)=>bell(f,i*.13,.075,1.1));break;
 case 'gear':tone({freq:176,end:92,dur:.49,vol:.18,type:'sawtooth',attack:.05});hiss({dur:.46,vol:.17,freq:900,end:350,q:1.8});bell(1100,.05,.075,.42);break;
 case 'clash':hiss({dur:.45,vol:.30,freq:2900,end:900,q:1.5});[715,1139,1781,2687].forEach((f,i)=>tone({freq:f,end:f*.92,dur:.47-i*.06,vol:.11/(1+i*.35)}));tone({freq:95,end:44,dur:.28,vol:.22,type:'triangle'});break;
 case 'hit':tone({freq:130,end:49,dur:.24,vol:.20,type:'triangle'});hiss({dur:.18,vol:.14,freq:680,end:190});break;
 case 'block':bell(330,0,.09,.36);tone({freq:110,end:70,dur:.2,vol:.12,type:'triangle'});break;
 case 'shatter':for(let i=0;i<5;i++){hiss({time:i*.045,dur:.20,vol:.14,freq:1800+i*630,end:550+i*90,q:1.1});bell(730+i*123,i*.042,.045,.21)}tone({freq:100,end:36,dur:.43,vol:.18,type:'triangle'});break;
 case 'heal': [392,493.88,587.33,783.99].forEach((f,i)=>bell(f,i*.12,.07,.55));break;
 case 'stone':case 'petrify':for(let i=0;i<6;i++)hiss({time:i*.095,dur:.18,vol:.13,freq:2100-i*240,end:350,q:2.1});tone({freq:89,end:31,dur:.85,vol:.17,type:'triangle'});break;
 case 'structure_damage':case 'collapse':case 'structure_destroy':tone({freq:94,end:28,dur:.85,vol:.29,type:'triangle'});for(let i=0;i<8;i++)hiss({time:i*.055,dur:.3,vol:.14,freq:950-i*70,end:120,q:.65});break;
 case 'dust':tone({freq:110,end:40,dur:.22,vol:.23,type:'triangle'});for(let i=0;i<9;i++)hiss({time:i*.065,dur:.32,vol:.12,freq:1800-i*145,end:250,q:.8});break;
 case 'release':hiss({dur:.9,vol:.11,freq:550,end:4200,q:1});[220,330,440,659,880].forEach((f,i)=>bell(f,i*.095,.08,.9));break;
 case 'death':tone({freq:155,end:55,dur:.72,vol:.13,type:'sawtooth',attack:.04});tone({freq:102,end:38,dur:.66,vol:.1,type:'triangle'});hiss({dur:.62,vol:.17,freq:680,end:120,q:2.5});break;
 case 'turn':bell(293.66,0,.07,.4);bell(440,.17,.08,.5);break;
 case 'victory':[261.63,329.63,392,523.25].forEach((f,i)=>bell(f,i*.17,.095,.9));break;
 case 'defeat':[293.66,220,146.83].forEach((f,i)=>tone({freq:f,time:i*.18,dur:.65,vol:.12,type:'triangle'}));break;
 default:return false;
 }return true;
}
// Original sparse modal ambience: four changing dyads, plucked accents, no sampled music.
const roots=[146.83,130.81,116.54,130.81];const accents=[293.66,349.23,440,392,261.63,329.63,392,349.23,233.08,293.66,349.23,329.63,261.63,293.66,392,293.66];
function schedule(){if(cinematic||soundtrack&&!trackFailed)return;if(!ctx||ctx.state!=='running'||pauses.size||!settings.music||!settings.musicVolume)return;if(next<ctx.currentTime+.03)next=ctx.currentTime+.08;while(next<ctx.currentTime+.7){const t=next-ctx.currentTime;const root=roots[Math.floor(beat/4)%4];if(beat%4===0){tone({freq:root/2,time:t,dur:3.2,vol:.12,attack:.55,bus:music});tone({freq:root*1.5,time:t,dur:3.2,vol:.055,attack:.65,bus:music});}tone({freq:accents[beat%16],time:t,dur:1.45,vol:.075,attack:.025,bus:music});tone({freq:accents[beat%16]*2,time:t,dur:.65,vol:.018,bus:music});beat++;next+=.85}}
function musicTimer(){if(clock!==null){clearInterval(clock);clock=null}if(settings.music&&settings.musicVolume>0){clock=setInterval(schedule,250);schedule()}else{for(const o of musicNodes){try{o.stop()}catch{}}musicNodes.clear();next=0;}}
function set(values){const oldMusic=settings.music,oldVolume=settings.musicVolume;for(const key of ['effects','music'])if(typeof values[key]==='boolean')settings[key]=values[key];for(const key of ['effectsVolume','musicVolume'])if(typeof values[key]==='number'&&Number.isFinite(values[key]))settings[key]=Math.max(0,Math.min(1,values[key]));save();levels();syncTrack();if(oldMusic!==settings.music||(oldVolume===0)!==(settings.musicVolume===0))musicTimer();return {...settings}}
function init(){preloadCustom();document.addEventListener('click',unlock,{capture:true});document.addEventListener('visibilitychange',()=>pause('hidden',document.hidden));pause('hidden',document.hidden);musicTimer();window.addEventListener('pagehide',()=>pause('page',true));window.addEventListener('pageshow',()=>pause('page',false));}

// The visual keyframes and audio share a 5-second timeline (previously 10 s).
const FATE_DURATION=5000;
const FATE_SCALE=FATE_DURATION/10000;
const FATE_CUES=Object.freeze([
 {name:'coin_dramatic',at:0,offset:0,gain:.32,end:FATE_DURATION/1000,fade:.40,rate:1},
 {name:'coin_flip',at:.8*FATE_SCALE,offset:.07,gain:1,end:3.4*FATE_SCALE,fade:.06,rate:1/FATE_SCALE},
 {name:'coin_land',at:5.1*FATE_SCALE,offset:.12,gain:.75,end:6.8*FATE_SCALE,fade:.05,rate:1/FATE_SCALE}
]);
async function prepareFate(){
 if(!settings.effects||!settings.effectsVolume||!unlocked||!create())return false;
 decodeCustom();
 // Preloading normally finishes on the arena/difficulty screens. Never add a long loading delay.
 await Promise.race([Promise.allSettled(FATE_CUES.map(c=>decoding.get(c.name))),new Promise(r=>setTimeout(r,250))]);
 return true;
}
function playFateFallback(kind){
 if(!ctx||!unlocked||!settings.effects||!settings.effectsVolume||pauses.size||ctx.state!=='running')return false;
 // Procedural-only fallback: don't accidentally start an untrimmed MP3 if it finished decoding late.
 if(kind==='coin_flip'){
  hiss({dur:.70,vol:.10,freq:500,end:4400,q:.9});tone({freq:74,end:146,dur:.65,vol:.16,type:'triangle',attack:.12});
  [820,1370,2140].forEach((f,i)=>bell(f,i*.04,.05,.35));
 }else if(kind==='coin_land'){
  bell(1380,0,.15,.25);hiss({dur:.10,vol:.16,freq:3000,end:900});
  [.33,.49,.65,.88,1.08,1.18,1.28,1.38].forEach((t,i)=>bell(950+i*29,t*FATE_SCALE,.065/(1+i*.12),.10));
 }else return false;
 return true;
}
function beginFate(){
 // The intro is a cinematic effect: it obeys the effects toggle/volume, not the looping music toggle.
 cinematic=true;levels();syncTrack();
 for(const o of musicNodes){try{o.stop()}catch{}}musicNodes.clear();next=0;
 const sources=[],available=new Set();const useClock=!!ctx&&ctx.state==='running';
 const t0=useClock?ctx.currentTime+.045:0,wall0=performance.now();
 if(useClock&&settings.effects&&settings.effectsVolume>0){
  for(const c of FATE_CUES){const buffer=decoded.get(c.name);if(!buffer)continue;
   try{const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffer;src.playbackRate.value=c.rate;src.connect(gain);gain.connect(sfx);
    const start=t0+c.at,end=Math.min(t0+c.end,start+(buffer.duration-c.offset)/c.rate);if(end<=start){src.disconnect();gain.disconnect();continue;}
    gain.gain.setValueAtTime(c.gain,start);gain.gain.setValueAtTime(c.gain,Math.max(start,end-c.fade));gain.gain.linearRampToValueAtTime(0,end);
    src.onended=()=>{src.disconnect();gain.disconnect()};src.start(start,c.offset);src.stop(end);sources.push(src);available.add(c.name);
   }catch{}
  }
 }
 let ended=false;
 return {elapsed:()=>Math.max(0,useClock?(ctx.currentTime-t0)*1000:performance.now()-wall0),has:name=>available.has(name),stop(){if(ended)return;ended=true;for(const src of sources){try{src.stop()}catch{}}cinematic=false;levels();syncTrack();schedule();}};
}

// Keep the entire audible entry cue (0.90–3.50 s), excluding only leading/trailing silence.
const ATTACK_CUE=Object.freeze({offset:.90,duration:2.60,fade:.025,gain:1.25});
async function prepareAttack(){
 if(!settings.effects||!settings.effectsVolume||!unlocked||!create())return false;
 decodeCustom();await Promise.race([Promise.all([decoding.get('attack_entry'),decoding.get('sword_clash'),decoding.get('structure_damage'),decoding.get('structure_destroy')]),new Promise(r=>setTimeout(r,3000))]);
 if(!pauses.size&&ctx.state!=='running')await Promise.race([ctx.resume().catch(()=>{}),new Promise(r=>setTimeout(r,250))]);
 return decoded.has('attack_entry')&&ctx.state==='running';
}
function beginAttack(){
 const buffer=decoded.get('attack_entry'),c=ATTACK_CUE;
 if(!buffer||!ctx||ctx.state!=='running'||!settings.effects||!settings.effectsVolume||pauses.size)return null;
 try{const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffer;src.connect(gain);gain.connect(sfx);
  const start=ctx.currentTime+.06,dur=Math.min(c.duration,buffer.duration-c.offset),end=start+dur;
  if(dur<=0){src.disconnect();gain.disconnect();return null;}
  gain.gain.setValueAtTime(c.gain,start);gain.gain.setValueAtTime(c.gain,Math.max(start,end-c.fade));gain.gain.linearRampToValueAtTime(0,end);
  src.onended=()=>{src.disconnect();gain.disconnect()};src.start(start,c.offset,dur);let stopped=false;
  const latency=Math.min(.25,Math.max(0,(ctx.baseLatency||0)+(ctx.outputLatency||0)));
  return {duration:(dur+latency)*1000,elapsed:()=> (ctx.currentTime-start)*1000,stop(){if(stopped)return;stopped=true;try{src.stop()}catch{}}};
 }catch{return null}
}
// Skip the ~70 ms silent lead-in so the strike begins at the contact frame.
function playClash(){
 if(!ctx||!unlocked||!settings.effects||!settings.effectsVolume||pauses.size||ctx.state!=='running')return false;
 const buffer=decoded.get('sword_clash');if(!buffer)return play('clash');
 try{const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffer;g.gain.value=customGain.sword_clash??1;src.connect(g);g.connect(sfx);src.onended=()=>{src.disconnect();g.disconnect()};const offset=Math.min(.07,Math.max(0,buffer.duration-.01));src.start(ctx.currentTime,offset,Math.min(.77,buffer.duration-offset));return true;}catch{return play('clash')}
}
// Both original stone-impact recordings have their first strong transient at ~40 ms.
function playWallImpact(destroyed){
 const kind=destroyed?'structure_destroy':'structure_damage';
 if(!ctx||!unlocked||!settings.effects||!settings.effectsVolume||pauses.size||ctx.state!=='running')return 0;
 const buffer=decoded.get(kind);if(!buffer){play(kind);return 900;}
 try{const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffer;g.gain.value=customGain[kind]??1;src.connect(g);g.connect(sfx);src.onended=()=>{src.disconnect();g.disconnect()};const offset=Math.min(.035,Math.max(0,buffer.duration-.01));src.start(ctx.currentTime,offset);return (buffer.duration-offset)*1000;}catch{play(kind);return 900;}
}
window.MythAudio={playWallImpact,prepareAttack,beginAttack,playClash,attackDuration:ATTACK_CUE.duration*1000,init,unlock,pause,play,set,prepareFate,beginFate,playFateFallback,fateDuration:FATE_DURATION,get:()=>({...settings}),supported:()=>!!(window.AudioContext||window.webkitAudioContext),state:()=>ctx?.state||'not-started'};
})();
