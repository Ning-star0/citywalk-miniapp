/* Review adapter: executes the actual native page code. No backend upload simulation. */
(async()=>{
window.__previewErrors=[];const originalError=console.error;console.error=(...args)=>{window.__previewErrors.push(args.map(String).join(' '));originalError(...args);};
window.addEventListener('error',event=>window.__previewErrors.push(event.message));
window.addEventListener('unhandledrejection',event=>window.__previewErrors.push(String(event.reason)));
const files=await fetch('/api/bootstrap').then(r=>r.json()),cache=new Map(),pageDefs=new Map(),componentDefs=new Map(),components=new Map();
let app={globalData:{}},registering='',active=null,current='home',scheduled=false,suppress=false;
const screen=document.querySelector('#screen'),viewport=document.querySelector('#viewport');
const phone=document.querySelector('.phone');
function toast(title){const el=document.querySelector('#toast');el.textContent=title;el.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>{el.hidden=true;},2500);}
const wx={
 getStorageSync(key){const raw=localStorage.getItem('citywalk-ui-review:'+key);return raw?JSON.parse(raw):'';},
 setStorageSync(key,value){localStorage.setItem('citywalk-ui-review:'+key,JSON.stringify(value));},
 removeStorageSync(key){localStorage.removeItem('citywalk-ui-review:'+key);},
 navigateTo(o){location.hash=o.url.replace(/^\/pages\/([^/]+)\/[^?]+/,'$1');},
 switchTab(o){this.navigateTo(o);},showToast(o){toast(o.title);},
 getLocation(o){o.fail?.({errMsg:'review: location not requested'});o.complete?.();},
 openLocation(o){toast('微信端会在内置地图打开该地点；浏览器中仅展示位置。');o.success?.();},
 setClipboardData(o){navigator.clipboard?.writeText(o.data);toast('链接已复制');o.success?.();},
 chooseMedia(o){o.fail?.({errMsg:'cancel: 请在微信中测试相册与上传'});},
 previewImage(o){if(o.urls?.[0])window.open(o.urls[0],'_blank','noopener');},
 request(o){fetch(o.url,{headers:o.header||{},signal:AbortSignal.timeout(o.timeout||20000)}).then(async r=>o.success?.({statusCode:r.status,data:await r.text(),header:Object.fromEntries(r.headers)})).catch(()=>o.fail?.({errMsg:'request:fail network'}));},
 showModal(o){window.alert(o.content||o.title);o.success?.({confirm:true});}
};
function normal(path){const out=[];for(const part of path.split('/')){if(part==='..')out.pop();else if(part&&part!=='.')out.push(part);}return out.join('/');}
function load(request,parent='entry.js'){
 const path=normal((parent.includes('/')?parent.slice(0,parent.lastIndexOf('/')+1):'')+request)+(request.endsWith('.js')?'':'.js');
 if(cache.has(path))return cache.get(path).exports;
 if(!(path in files))throw Error('Missing mini-program module '+path);
 const module={exports:{}};cache.set(path,module);const previous=registering;registering=path;
 try{new Function('require','module','exports','wx','Page','Component','App','getApp',files[path])(
  r=>load(r,path),module,module.exports,wx,d=>pageDefs.set(registering,d),d=>componentDefs.set(registering,d),d=>{app=d;},()=>app);}
 finally{registering=previous;}return module.exports;
}
function evaluate(expression,data){try{return new Function('data','with(data){return ('+expression+');}')(data);}catch(error){return undefined;}}
function binding(text,data){const exact=String(text).match(/^{{([\s\S]*?)}}$/);if(exact&&!exact[1].includes('}}'))return evaluate(exact[1],data);
 return String(text).replace(/{{([\s\S]*?)}}/g,(_,expr)=>{const val=evaluate(expr,data);return val==null?'':String(val);});}
function parse(source){source=source.replace(/<([\w-]+)([^<>]*?)\/>/g,'<$1$2></$1>');return new DOMParser().parseFromString(source,'text/html').body;}
function css(source){const ratio=(phone.clientWidth)/750;
 return source.replace(/(-?\d*\.?\d+)rpx/g,(_,n)=>(Number(n)*ratio).toFixed(2)+'px')
  .replace(/(^|[>,\s])page(?=\s*{)/g,'$1.mini-page')
  .replace(/(^|[>,\s])view(?=[\s.#:[>{,])/g,'$1div')
  .replace(/(^|[>,\s])text(?=[\s.#:[>{,])/g,'$1span')
  .replace(/(^|[>,\s])image(?=[\s.#:[>{,])/g,'$1img')
  .replace(/(^|[>,\s])picker(?=[\s.#:[>{,])/g,'$1.native-picker');}
function style(){const names=['styles/tokens.wxss','app.wxss','pages/'+current+'/'+current+'.wxss','components/route-card/route-card.wxss','components/city-guide/city-guide.wxss'];
 document.querySelector('#mini-styles').textContent=names.map(n=>css((files[n]||'').replace(/@import[^;]+;/g,''))).join('\n');}
function instance(def,data={}){const value={properties:{},data:structuredClone(def.data||{}),setData(next,done){Object.assign(this.data,next);done?.();if(!suppress)requestRender();},triggerEvent(){}};
 Object.assign(value.data,data);for(const[k,v]of Object.entries(def.methods||def))if(typeof v==='function')value[k]=v.bind(value);return value;}
function eventData(node,data){return Object.fromEntries([...node.attributes].filter(a=>a.name.startsWith('data-')).map(a=>[a.name.slice(5).replace(/-([a-z])/g,(_,v)=>v.toUpperCase()),binding(a.value,data)]));}
function invoke(owner,name,node,data,event,detail){const fn=owner[name];if(typeof fn!=='function'){console.error('Missing handler',name);return;}
 try{const result=fn({detail:detail||{value:event?.target?.value},currentTarget:{dataset:eventData(node,data)},target:event?.target});result?.catch?.(error=>{console.error(error);toast('请在微信中验证此能力');});}catch(error){console.error(error);toast('请在微信中验证此能力');}}
function installEvents(el,node,data,owner){
 for(const attr of node.attributes){const match=attr.name.match(/^(bind|catch):?([a-z]+)$/);if(!match)continue;const type=match[2];if(type==='visibility'||type==='open'||type==='favorite')continue;
 const eventName=type==='tap'?'click':type==='confirm'?'keydown':type==='change'?'change':type==='input'?'input':type==='error'?'error':type;
 el.addEventListener(eventName,event=>{if(type==='confirm'&&event.key!=='Enter')return;if(match[1]==='catch')event.stopPropagation();invoke(owner,attr.value,node,data,event);});}
}
function coordinate(lat,lon){ // GCJ-02 to WGS-84 for the browser-only OpenStreetMap surface.
 const pi=Math.PI,a=6378245,ee=.006693421622965943;
 function delta(x,y){let la=-100+2*x+3*y+.2*y*y+.1*x*y+.2*Math.sqrt(Math.abs(x)),lo=300+x+2*y+.1*x*x+.1*x*y+.1*Math.sqrt(Math.abs(x));
 la+=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3;
 la+=(20*Math.sin(y*pi)+40*Math.sin(y/3*pi))*2/3;
 la+=(160*Math.sin(y/12*pi)+320*Math.sin(y*pi/30))*2/3;
 lo+=(20*Math.sin(6*x*pi)+20*Math.sin(2*x*pi))*2/3;
 lo+=(20*Math.sin(x*pi)+40*Math.sin(x/3*pi))*2/3;
 lo+=(150*Math.sin(x/12*pi)+300*Math.sin(x/30*pi))*2/3;
 const rad=lat/180*pi,magic=1-ee*Math.sin(rad)**2,root=Math.sqrt(magic);
 return [la*180/((a*(1-ee)/(magic*root))*pi),lo*180/(a/root*Math.cos(rad)*pi)];}
 const[dlat,dlon]=delta(lon-105,lat-35);return [lat-dlat,lon-dlon];
}
function renderComponent(node,data,owner,key){
 const name=node.tagName.toLowerCase(),file='components/'+name+'/'+name+'.js';load('./'+file);
 const def=componentDefs.get(file),props={};
 for(const[k,v]of Object.entries(def.properties||{})){const attr=k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase());props[k]=node.hasAttribute(attr)?binding(node.getAttribute(attr),data):v.value;}
 let item=components.get(key);if(!item){item=instance(def);components.set(key,item);}
 item.properties=props;Object.assign(item.data,props);
 suppress=true;for(const[k,observer]of Object.entries(def.observers||{}))observer.call(item,props[k]);suppress=false;
 item.triggerEvent=(kind,detail)=>{const handler=node.getAttribute('bind:'+kind)||node.getAttribute('bind'+kind);if(handler)invoke(owner,handler,node,data,null,detail);};
 const wrapper=document.createElement('div');wrapper.className=String(binding(node.getAttribute('class')||'',data));wrapper.dataset.component=name;
 const content=parse(files['components/'+name+'/'+name+'.wxml']);children(content,wrapper,item.data,item,key);return wrapper;
}
function renderNode(node,data,owner,key,skipFor=false){
 if(node.nodeType===3)return document.createTextNode(binding(node.textContent,data));
 if(node.nodeType!==1)return document.createDocumentFragment();
 if(node.hasAttribute('wx:for')&&!skipFor){const result=document.createDocumentFragment(),rows=binding(node.getAttribute('wx:for'),data)||[],name=node.getAttribute('wx:for-item')||'item',index=node.getAttribute('wx:for-index')||'index';
 if(Array.isArray(rows))rows.forEach((row,i)=>result.append(renderNode(node,{...data,[name]:row,[index]:i},owner,key+':'+(row?.id||row?.pointId||i),true)));return result;}
 const tag=node.tagName.toLowerCase();if(tag==='block'){const f=document.createDocumentFragment();children(node,f,data,owner,key);return f;}
 if(tag==='route-card'||tag==='city-guide')return renderComponent(node,data,owner,key+tag);
 if(tag==='map'){const iframe=document.createElement('iframe');iframe.className='real-map';iframe.title='OpenStreetMap真实道路底图（浏览器预览）';iframe.loading='lazy';
 const lat=Number(binding(node.getAttribute('latitude'),data)),lon=Number(binding(node.getAttribute('longitude'),data)),[la,lo]=coordinate(lat,lon);
 const small=Number(binding(node.getAttribute('scale'),data))>=16,dx=small?.003:.018,dy=small?.002:.013;
 iframe.src='https://www.openstreetmap.org/export/embed.html?bbox='+[lo-dx,la-dy,lo+dx,la+dy].join(',')+'&layer=mapnik&marker='+la+','+lo;return iframe;}
 if(tag==='picker'){
 const label=document.createElement('label');label.className='native-picker';children(node,label,data,owner,key);
 const select=document.createElement('select'),range=binding(node.getAttribute('range'),data)||[],rangeKey=node.getAttribute('range-key');
 range.forEach((item,i)=>{const op=document.createElement('option');op.value=i;op.textContent=typeof item==='object'?item[rangeKey]:item;select.append(op);});select.value=binding(node.getAttribute('value')||'0',data)||0;
 select.addEventListener('change',event=>invoke(owner,node.getAttribute('bindchange'),node,data,event));label.append(select);return label;
 }
 const actual={view:'div',text:'span',image:'img','scroll-view':'div',icon:'i',canvas:'canvas'}[tag]||tag,el=document.createElement(actual);
 el.dataset.reviewKey=key;
 for(const attr of node.attributes){if(/^(wx:|bind|catch|data-)/.test(attr.name))continue;
 const value=binding(attr.value,data);if(['class','style','aria-label','aria-pressed','role','placeholder','src','id'].includes(attr.name))el.setAttribute(attr.name,value==null?'':String(value));
 if(attr.name==='disabled')el.disabled=!!value;
 if(tag==='input'&&attr.name==='value')el.value=value||'';
 if(tag==='input'&&attr.name==='maxlength')el.maxLength=Number(value);
 }
 if(tag==='icon')el.className='native-icon';
 if(tag==='image'){el.loading=node.hasAttribute('lazy-load')?'lazy':'eager';el.alt=binding(node.getAttribute('aria-label')||'',data);if(node.getAttribute('mode')==='widthFix')el.style.height='auto';}
 if(tag==='scroll-view'){el.classList.add('native-scroll');if(node.hasAttribute('scroll-x')){el.style.overflowX='auto';el.style.overflowY='hidden';}if(node.hasAttribute('scroll-y'))el.style.overflowY='auto';}
 installEvents(el,node,data,owner);if(tag!=='image'&&tag!=='input')children(node,el,data,owner,key);
 if(tag==='button'&&node.getAttribute('open-type')==='share')el.addEventListener('click',()=>toast('请在微信中验证实际转发'));
 return el;
}
function children(parent,out,data,owner,key){
 let chain=null;[...parent.childNodes].forEach((node,i)=>{
 if(node.nodeType===1){if(node.hasAttribute('wx:if')){chain=!!binding(node.getAttribute('wx:if'),data);if(!chain)return;}
 else if(node.hasAttribute('wx:elif')){if(chain)return;chain=!!binding(node.getAttribute('wx:elif'),data);if(!chain)return;}
 else if(node.hasAttribute('wx:else')){if(chain)return;chain=true;}else chain=null;}
 out.append(renderNode(node,data,owner,key+'.'+i));});
}
function requestRender(){if(scheduled||!active)return;scheduled=true;queueMicrotask(()=>{scheduled=false;render();});}
function render(){
 if(!active)return;const focused=document.activeElement,focusKey=focused?.dataset?.reviewKey,cursor=focused?.selectionStart;
 const position=viewport.scrollTop,fragment=document.createDocumentFragment();children(parse(files['pages/'+current+'/'+current+'.wxml']),fragment,active.data,active,current);
 screen.replaceChildren(fragment);viewport.scrollTop=position;
 if(focusKey){const el=[...screen.querySelectorAll('[data-review-key]')].find(n=>n.dataset.reviewKey===focusKey);el?.focus({preventScroll:true});try{el?.setSelectionRange(cursor,cursor);}catch(_){}}
 window.__citywalkReview={page:current,data:active.data,errors:window.__previewErrors};
}
function navigate(){
 const hash=location.hash.slice(1)||'home',name=hash.split('?')[0],params=Object.fromEntries(new URLSearchParams(hash.split('?')[1]||''));
 const valid=['home','routes','detail','map','checkins','mine'];current=valid.includes(name)?name:'home';
 active?.onUnload?.();components.clear();const file='pages/'+current+'/'+current+'.js';load('./'+file);active=instance(pageDefs.get(file));suppress=true;active.onLoad?.(params);active.onShow?.();suppress=false;
 style();const json=JSON.parse(files['pages/'+current+'/'+current+'.json']||'{}');document.querySelector('#nav-title').textContent=json.navigationBarTitleText||'贵阳城市微旅';
 const tab=['home','routes','mine'].includes(current);document.querySelector('#tabs').style.display=tab?'flex':'none';viewport.classList.toggle('with-tabs',tab);
 document.querySelector('#back').style.visibility=tab?'hidden':'visible';
 document.querySelector('#tabs').innerHTML=[['home','compass','发现'],['routes','route','路线'],['mine','user','我的']].map(([id,icon,label])=>'<button class="'+(current===id?'on':'')+'" data-page="'+id+'"><img src="/assets/icons/'+icon+(current===id?'-active':'')+'.png">'+label+'</button>').join('');
 document.querySelectorAll('#tabs button').forEach(el=>el.onclick=()=>location.hash=el.dataset.page);
 viewport.scrollTop=0;render();
}
load('./app.js');app.onLaunch?.();
window.addEventListener('hashchange',navigate);window.addEventListener('resize',()=>{style();render();});
document.querySelector('#back').onclick=()=>history.back();navigate();
})().catch(error=>{console.error(error);document.querySelector('#screen').textContent='预览加载失败：'+error.message;});
