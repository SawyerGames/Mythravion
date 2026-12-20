/* Decode first, then reveal the complete visual group in one frame. */
(function(root){
'use strict';
const assets=new Map(),pending=new WeakMap(),epochs=new WeakMap();
const url=s=>new URL(s,document.baseURI).href;
function decode(im){
 return new Promise(resolve=>{
  let done=false,timer;
  const finish=ok=>{if(done)return;done=true;clearTimeout(timer);im.removeEventListener('load',loaded);im.removeEventListener('error',failed);resolve(ok);};
  const failed=()=>finish(false),loaded=()=>{if(im.decode)im.decode().then(()=>finish(true),()=>finish(im.complete&&im.naturalWidth>0));else finish(true)};
  im.addEventListener('load',loaded,{once:true});im.addEventListener('error',failed,{once:true});timer=setTimeout(failed,10000);
  if(im.complete){if(im.naturalWidth)loaded();else if(im.getAttribute('src'))failed();}
 });
}
function warm(s){
 if(!s)return Promise.resolve(false);const key=url(s);if(assets.has(key))return assets.get(key).promise;
 const im=new Image(),entry={ready:false};im.src=key;
 entry.promise=decode(im).then(ok=>{entry.ready=true;entry.ok=ok;return ok});assets.set(key,entry);return entry.promise;
}
function image(im){
 if(pending.has(im))return pending.get(im);
 const src=im.currentSrc||im.getAttribute('src');if(!src)return Promise.resolve(true);
 const entry=assets.get(url(src));
 if(entry?.ready&&entry.ok&&im.complete&&im.naturalWidth)return Promise.resolve(true);
 const p=Promise.all([warm(src),decode(im)]).then(([a,b])=>a&&b);pending.set(im,p);return p;
}
function card(node,im){
 if(assets.get(url(im.src))?.ok&&im.complete&&im.naturalWidth)return;
 node.classList.add('asset-pending');
 image(im).then(ok=>{if(!ok)node.classList.add('asset-unavailable');node.classList.remove('asset-pending')});
}
function group(node,extra=[]){return Promise.all([...Array.from(node.querySelectorAll('img'),image),...extra.map(warm)]);}
function cold(node,extra=[]){return [...node.querySelectorAll('img')].some(im=>{const src=im.currentSrc||im.getAttribute('src');const record=src&&assets.get(url(src));return src&&!(record?.ready&&!record.ok)&&!(record?.ok&&im.complete&&im.naturalWidth)})||extra.some(s=>!assets.get(url(s))?.ready);}
function gate(node,extra=[],beforeReveal=()=>{},force=false){
 const token=(epochs.get(node)||0)+1;epochs.set(node,token);
 if(!force&&!cold(node,extra)&&!node.classList.contains('assets-loading')){node.classList.remove('assets-revealing');group(node,extra);beforeReveal();return Promise.resolve();}
 node.classList.remove('assets-revealing');node.classList.add('assets-loading');node.setAttribute('aria-busy','true');
 return group(node,extra).then(()=>{if(epochs.get(node)!==token)return;beforeReveal();node.classList.remove('assets-loading');node.classList.add('assets-revealing');node.removeAttribute('aria-busy');setTimeout(()=>{if(epochs.get(node)===token)node.classList.remove('assets-revealing')},260);});
}
function cancel(node){epochs.set(node,(epochs.get(node)||0)+1);node.classList.remove('assets-loading','assets-revealing');node.removeAttribute('aria-busy');}
root.AssetReady={warm,image,card,group,gate,cancel,cold};
})(globalThis);
