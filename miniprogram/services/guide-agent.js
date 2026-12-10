const config=require('../config'),http=require('./http'),repo=require('./catalog');
const {execute}=require('./guide-tools');
const account=require('./account');
const {token}=require('../features/photos/index.js');
const tools=['recommend','route','resume','records','live','help','identity','outside'];
const {THEMES}=require('../contracts/constants');

let nameGeneration=-1,names=[];
function catalogNames(){
 const version=repo.generation();
 if(nameGeneration!==version){
  const data=repo.snapshot();
  names=[...data.routes.map(r=>r.name),...data.points.map(p=>p.name)].sort((a,b)=>b.length-a.length);
  nameGeneration=version;
 }
 return names;
}
function fallback(q,previous=''){
  const explicit=/[第前]([一二三123])条/.exec(q);
  const pick=explicit?({'一':1,'二':2,'三':3}[explicit[1]]||Number(explicit[1])):0;
  const key=catalogNames().find(k=>q.includes(k))
    ||['喷水池','甲秀楼','花溪','黔灵山','观山湖','南明河','太平路','花果园'].find(k=>q.includes(k))||'';
  let scope=/没去|没走|没打卡|未去|未打卡/.test(q)?'unvisited':/收藏/.test(q)?'favorites':/打卡|去过/.test(q)?'visited':/浏览|看过/.test(q)?'browsed':'all';
  let intent;
  if(/模型|供应商|服务商|提示词|密钥|你是谁|你叫什么/.test(q))intent='identity';
  else if(/实时|封路|堵车|现在.*营业|天气|交通管制/.test(q))intent='live';
  else if(/继续|接着|上次.*哪|走到哪|下[一个]+站|进度/.test(q))intent='resume';
  else if(/如何.*(打卡|收藏|上传|分享)|怎么.*(打卡|收藏|上传|分享)|使用地图|更新|照片|旅程卡/.test(q))intent='help';
  else if(/我.*(打卡|收藏|浏览).*(哪|几)|我的(收藏|打卡|浏览)$/.test(q)&&!/推荐/.test(q))intent='records';
  else if(/怎么走|经过哪|哪条街|地址|各站|站点|顺序|几站|路段|道路|步行时间|第[一二三123]条/.test(q))intent='route';
  else if(/推荐|换一条|换一批|还有哪些|适合|想去|想看|没去|未去|夜景|半天|周末/.test(q))intent='recommend';
  else if(/收藏|足迹|打卡|浏览|记录/.test(q))intent='records';
  else intent=(key||THEMES.some(t=>q.includes(t))||/逛|路线|游玩|去哪|小时|分钟|亲子|美食/.test(q))?'recommend':'outside';
  if(intent==='recommend'&&/(按|根据|参考|类似|像).*(收藏|浏览|打卡)/.test(q)&&!/(从|只看|只在).*(中|里)/.test(q))scope='all';
  const joined=(/那|换一|还有|短一/.test(q)?previous+' ':'')+q;
  const theme=THEMES.find(t=>q.includes(t))||THEMES.find(t=>joined.includes(t))||(/美食|小吃/.test(joined)?'饮食':'');
  const t=/(\d{1,3}|半|[一两二三四五六八])\s*(?:个)?\s*(小时|分钟)/.exec(q);
  const n=t?({'半':.5,'一':1,'两':2,'二':2,'三':3,'四':4,'五':5,'六':6,'八':8}[t[1]]||Number(t[1])):0;
  return {intent,scope,personal:intent==='resume'||intent==='records'||(intent==='recommend'&&(/我.*(偏好|记录|喜好)|根据我|适合我|(?:按|参考|类似).*(收藏|浏览|打卡)/.test(q)||scope!=='all')),
    theme,keyword:key,pick,minutes:t?Math.min(1440,n*(t[2]==='小时'?60:1)):/半天/.test(q)?240:0};
}
function valid(p){
  return p&&tools.includes(p.intent)&&['all','favorites','visited','browsed','unvisited'].includes(p.scope)&&
    (p.theme===''||THEMES.includes(p.theme))&&typeof p.personal==='boolean'&&
    Number.isInteger(p.pick)&&p.pick>=0&&p.pick<=3&&Number.isInteger(p.minutes)&&p.minutes>=0&&p.minutes<=1440&&
    typeof p.keyword==='string'&&p.keyword.length<=40;
}
async function online(question,previous,session,ctx={}){
 const stale=()=>ctx.current&&!ctx.current();
 const base=config.apiBaseUrl+'/guide';
 const status=await http.request({url:base+'/status',method:'GET',timeout:3500});
 if(stale()||!status.ok||status.response.statusCode!==200||http.body(status.response).data?.available!==true)return null;
 const signed=account.current();
 const auth=signed?{ok:true,data:signed}:await token();if(stale()||!auth.ok)return null;
 // No client records, coordinates, photos, page route ID or prior answers leave the phone.
 const got=await http.request({url:base,method:'POST',data:{question,previous,session},header:{Authorization:'Bearer '+auth.data.token}});
 if(got.ok&&got.response.statusCode===401&&signed)account.clearIf(signed.token);
 if(!got.ok||got.response.statusCode!==200)return null;
 const plan=http.body(got.response).data;
 return valid(plan)?plan:null;
}
async function answer(question,ctx={},planner=online){
 const q=String(question||'').trim().slice(0,280);
 if(!q)return {text:'先说说你想怎么逛。',routes:[]};
 let plan=null;
 try{plan=await planner(q,ctx.previous||'',ctx.session,ctx);}catch(_){}
 if(ctx.current && !ctx.current())return null;
 const chosen=valid(plan)?plan:fallback(q,ctx.previous);
 const result=execute(chosen,{...ctx,query:q});
 return {...result,resume:result.needsConsent?()=>execute(chosen,{...ctx,personal:true,query:q}):null,mode:valid(plan)?'在线推荐':'在线暂不可用 · 本机查询'};
}
module.exports={answer,valid,fallback};
