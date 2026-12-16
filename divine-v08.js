/* MYTHRAVION V0.5.2 visual effects: presentation only. */
(function(){'use strict';
const ranks={chief_god:['#edbd55','beam'],major_god:['#ac83ea','wave'],god:['#569af4','ring'],demigod:['#50bc91','wave'],hero:['#d29a61','sparks']};
const types={weapon:['#dfad63','streak'],armor:['#85b5e6','shield'],relic:['#ba92ed','ring'],wall:['#c5aa80','wave'],trap:['#b582c6','veil']};
const abilities=[['#eac65e','bolt'],['#51c7ee','wave'],['#9672c9','veil'],['#f1d681','shield'],['#dc6459','wave'],['#f1c977','shield'],['#8ddd9c','beam'],['#c8e6ff','streak'],['#a0d7fa','streak'],['#e4a354','sparks'],['#ed97c5','veil'],['#deac65','wave'],['#f2d589','shield'],['#c2cbd1','veil'],['#b1d5bf','streak'],['#9cb7ed','ring'],['#dfc38f','shield'],['#e1a661','sparks'],['#b5d4aa','wave'],['#e4c66b','beam']];
const stage=()=>document.getElementById('fx-stage'),layer=()=>document.getElementById('action-layer');
const node=(cls,parent=stage())=>{const x=document.createElement('div');x.className=cls;parent.append(x);return x};
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let quality='normal';try{quality=localStorage.getItem('mythravion.fx')||'normal'}catch{};
function setQuality(v){quality=['simple','normal','cinema'].includes(v)?v:'normal';document.body.classList.remove('fx-quality-simple','fx-quality-normal','fx-quality-cinema');document.body.classList.add('fx-quality-'+quality);try{localStorage.setItem('mythravion.fx',quality)}catch{}}
const mode=()=>reduced()?'simple':quality;
function init(){const select=document.getElementById('fx-quality');setQuality(quality);select.value=quality;select.addEventListener('change',()=>setQuality(select.value))}
// Soft textured gold mist for every card play, including concealed traps.
function goldenMist(){
 const s=stage(),q=mode();
 layer().classList.add('gold-mist-mode');
 const rear=node('gold-mist-rear',s),count=q==='cinema'?5:q==='normal'?3:2;
 for(let i=0;i<count;i++){const cloud=node('gold-mist-cloud',rear);cloud.style.setProperty('--cloud-index',i);cloud.style.setProperty('--cloud-x',(-25+i*13)+'%');cloud.style.setProperty('--cloud-y',(-12+(i%3)*22)+'%');cloud.style.setProperty('--cloud-flip',i%2?-1:1);cloud.style.setProperty('--cloud-delay',(-i*.39)+'s');}
 if(!reduced()&&q!=='simple'){
  const front=node('gold-mist-front',layer());front.setAttribute('aria-hidden','true');
  for(let i=0;i<2;i++){const cloud=node('gold-mist-front-cloud',front);cloud.style.setProperty('--cloud-index',i);}
 }
}
function start(def,kind,secret){clear();
 if(kind==='play'&&def){
  layer().style.setProperty('--fx','#edbd55');goldenMist();return;
 }
 let profile=secret?types.trap:kind==='ability'&&def?.type==='ifh'?abilities[Number(def.id.slice(-3))-1]:kind==='attack'?['#e8ab67','streak']:kind==='trap'?types.trap:ranks[def?.rank]||types[def?.type]||['#d9b771','ring'];const [color,pattern]=profile||['#d9b771','ring'];layer().style.setProperty('--fx',color);if(mode()==='simple'||!def)return;node('fx-halo');node('fx-ring');if(mode()==='cinema')node('fx-ring inner');
 if(pattern==='beam')node('fx-beam');if(pattern==='veil')node('fx-veil');if(['wave','shield'].includes(pattern)){for(let i=0;i<3;i++)node('fx-wave').style.animationDelay=(i*.65)+'s'}
 if(pattern==='streak'){for(let i=0;i<5;i++){const x=node('fx-streak');x.style.setProperty('--y',(27+i*11)+'%');x.style.animationDelay=(i*.21)+'s'}}
 if(pattern==='bolt'){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 400 600');s.setAttribute('class','fx-bolt');for(const d of ['M24 0 L91 145 L51 180 L126 270 L84 320 L150 430','M374 0 L315 142 L355 199 L292 281 L337 350 L267 480']){const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',color);p.setAttribute('stroke-width','3');p.setAttribute('stroke-linejoin','round');s.append(p)}stage().append(s)}
 const count=mode()==='cinema'?36:15;for(let i=0;i<count;i++){const x=node('fx-particle'),a=i*2.39996,r=100+(i*37)%150;x.style.setProperty('--dx',Math.cos(a)*r+'px');x.style.setProperty('--dy',Math.sin(a)*r+'px');x.style.setProperty('--size',(2+i%4)+'px');x.style.setProperty('--dur',(1.4+(i%6)*.21)+'s');x.style.setProperty('--delay',(-i*.19)+'s')}
}
function clear(){stage()?.replaceChildren();layer()?.querySelectorAll('.gold-mist-front').forEach(x=>x.remove());layer()?.classList.remove('gold-mist-mode')}
function impact(target){if(!target||mode()==='simple')return;const r=target.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;const x=node('fx-impact',document.body);Object.assign(x.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px','--fx':layer().style.getPropertyValue('--fx')});return x}
function entrance(){if(layer()?.classList.contains('gold-mist-mode'))return reduced()||mode()==='simple'?[{transform:'translate(-50%,-50%) scale(1)',opacity:0},{transform:'translate(-50%,-50%) scale(1)',opacity:1}]:[{transform:'translate(-50%,-42%) scale(.91)',opacity:0,filter:'blur(8px) brightness(1.22)'},{transform:'translate(-50%,-48%) scale(.98)',opacity:.62,filter:'blur(2px) brightness(1.13)',offset:.48},{transform:'translate(-50%,-50%) scale(1)',opacity:1,filter:'blur(0) brightness(1)'}];return mode()==='simple'?[{transform:'translate(-50%,-50%) scale(.85)',opacity:0},{transform:'translate(-50%,-50%) scale(1)',opacity:1}]:[{transform:'translate(-50%,-50%) perspective(900px) rotateY(-65deg) scale(.28)',opacity:0},{transform:'translate(-50%,-50%) perspective(900px) rotateY(8deg) scale(1.035)',opacity:1,offset:.78},{transform:'translate(-50%,-50%) perspective(900px) rotateY(0deg) scale(1)',opacity:1}]}
function flight(dx,dy,scale){const end=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(${scale})`;return mode()==='simple'?[{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:end,opacity:.9}]:[{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:`translate(calc(-50% + ${dx*.35}px),calc(-50% + ${dy*.35-15}px)) rotate(${dx<0?-7:7}deg) scale(${.85+scale*.15})`,opacity:1,offset:.37},{transform:end,opacity:.94}]}
function snapshot(g){const result=new Map();for(let i=0;i<2;i++){const p=g.players[i];result.set(`${i}:sanctuary:0`,{hp:p.sanctuary,name:'Szentély',i,kind:'sanctuary'});for(const [kind,arr] of [['slot',p.slots],['wall',p.walls]])arr.forEach((c,j)=>{if(!c||kind==='slot'&&!g.ifh(c))return;const d=g.def(c);result.set(`${i}:${kind}:${j}`,{uid:c.uid,hp:c.hp,stone:!!c.stone,name:d.name_hu,path:d.image_path,i,kind})})}return result}
function changes(g,before){const after=snapshot(g),out=[];for(const [key,a] of before){const b=after.get(key);if(a.uid&&(!b||a.uid!==b.uid)){out.push({key,...a,delta:-a.hp,destroyed:true});continue}if(!b)continue;if(a.stone!==b.stone){out.push({key,...b,stoneChange:true});continue}if(a.hp!==b.hp)out.push({key,...b,delta:b.hp-a.hp,destroyed:a.kind==='sanctuary'&&b.hp<=0})}return out}
function targetFor(key){const [i,k]=key.split(':');return k==='sanctuary'?document.querySelector(`[data-cell="${i}:sanctuary:0"]`):document.querySelector(`[data-cell="${key}"]`)}
async function results(g,before,wait,skip=[]){const all=changes(g,before).filter(x=>!skip.includes(x.key));if(!all.length)return;for(const i of [1,0]){const group=all.filter(x=>x.i===i);if(!group.length)continue;const first=targetFor(group[0].key);first?.scrollIntoView({block:'nearest',behavior:'instant'});const nodes=[],marks=[];for(const a of group){const target=targetFor(a.key);if(!target)continue;const r=target.getBoundingClientRect();const f=node('fx-result '+(a.stoneChange?'stone':a.delta>0?'heal':'damage'),document.body);f.style.left=Math.max(65,Math.min(innerWidth-65,r.left+r.width/2))+'px';f.style.top=Math.max(50,Math.min(innerHeight-35,r.top+r.height/2))+'px';f.textContent=a.stoneChange?(a.stone?'Kővé vált':'Kiszabadult'):a.destroyed?'Megsemmisült':(a.delta>0?'+':'−')+Math.abs(a.delta)+' ÉE';const label=document.createElement('small');label.textContent=a.name;f.append(label);nodes.push(f);const cls=a.stoneChange?'fx-stone':a.delta>0?'fx-heal':'fx-hit';target.classList.add(cls);marks.push([target,cls]);if(a.destroyed&&mode()!=='simple'&&a.path){const ghost=node('fx-ghost',document.body);Object.assign(ghost.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});const img=document.createElement('img');img.alt='';img.src=a.kind==='wall'?'battle/WALL_DESTROYED.webp':a.path;ghost.append(img);nodes.push(ghost)}}const sounds=new Set(group.map(a=>{
 if(a.kind==='wall'||a.kind==='sanctuary')return a.destroyed?'structure_destroy':a.delta<0?'structure_damage':'heal';
 if(a.destroyed)return a.stone?'dust':'death';
 if(a.stoneChange)return a.stone?'petrify':'release';
 return a.delta<0?'hit':'heal';
 }));for(const sound of sounds)MythAudio.play(sound);try{await wait(1000)}finally{nodes.forEach(x=>x.remove());marks.forEach(([x,c])=>x.classList.remove(c))}}}
window.DivineFX={init,start,clear,impact,entrance,flight,snapshot,results,changes,mode};
})();
