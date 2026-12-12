// Execute only known read-only tools on this device. No generated text or URL is displayed.
const repo = require('./catalog'), fav = require('./favorites'), hist = require('./history');
const visits = require('../features/checkins/index.js'), walk = require('./walk-position'), map = require('./map');
const {THEMES} = require('../contracts/constants'), {includeDrafts} = require('../config');
const {duration} = require('./visuals');
const all = () => repo.list({includeDrafts});
const themes = r => r.profile?.themes || r.tags || [];
const simple = text => ({text,routes:[]});
const card = (r,reason) => ({id:r.id,name:r.name,time:duration(r.totalMinutes),draft:r.status==='draft',reason});
const mapAction=(r,point)=>({kind:'map',id:r.id,point:point||'',label:point?'查看这一站':'打开步行地图'});

function profile(rows) {
  const allowed=new Set(rows.map(r=>r.id));
  const saved=fav.list({strict:true}).filter(id=>allowed.has(id));
  const seen=hist.list().map(r=>r.routeId).filter(id=>allowed.has(id));
  const checked=visits.list().filter(r=>allowed.has(r.routeId)).map(({routeId,pointId})=>({routeId,pointId}));
  const position=new Map();
  for (const r of rows) {const n=walk.read(r.id,r.stops);if(n!==null)position.set(r.id,n);}
  return {saved,seen,checked,position};
}
function prefer(r,p,rows) {
  if(!p)return [0,''];
  const scores=[...new Set([...p.saved,...p.seen,...p.checked.map(x=>x.routeId)])].map(id=>{
    const other=rows.find(x=>x.id===id); if(!other)return [0,''];
    const common=themes(r).find(t=>themes(other).includes(t));
    if(!common)return [0,''];
    const label=p.saved.includes(id)?'收藏':p.checked.some(x=>x.routeId===id)?'打卡':'浏览';
    if(id===r.id)return [1,'你之前'+label+'过这条路线'];
    return [label==='收藏'?3:label==='打卡'?2:1,'和你'+label+'的「'+other.name+'」都适合'+common];
  });
  return scores.sort((a,b)=>b[0]-a[0])[0]||[0,''];
}
function picked(plan,ctx,rows){
  if(plan.pick){return rows.find(r=>r.id===(ctx.lastIds||[])[plan.pick-1]);}
  if(plan.keyword){
    const exact=rows.find(r=>r.name===plan.keyword); if(exact)return exact;
    const hits=repo.list({includeDrafts,keyword:plan.keyword});
    return hits.find(r=>r.id===ctx.routeId) || (hits.length===1?hits[0]:null);
  }
  return rows.find(r=>r.id===ctx.routeId) || ((ctx.lastIds||[]).length===1 && rows.find(r=>r.id===ctx.lastIds[0]));
}
function execute(plan,ctx={}) {
  const rows=all(),intent=plan.intent;
  if(intent==='identity')return simple('我是微旅精灵，可以帮你挑贵阳的步行路线，也可以在你允许后接着上次的行程走。');
  if(intent==='outside')return simple('我能帮你查贵阳路线、沿途站点和本机旅行记录。你想从哪个片区出发？');
  if(intent==='help')return require('./guide').answer(ctx.query||'地图',{routeId:ctx.routeId});
  const needs=plan.personal || ['records','resume'].includes(intent) || (plan.scope && plan.scope!=='all');
  if(needs&&!ctx.personal)return {...simple('打开下方「参考我的记录」，即可查看本次结果。'),needsConsent:true};
  let p=null;
  if(ctx.personal && ['recommend','records','resume'].includes(intent)){
    try{p=profile(rows);}catch(_){return simple('本机记录暂时无法读取。可以关闭「参考我的记录」，继续按主题找路线。');}
  }
  let selected=picked(plan,ctx,rows);
  if(plan.pick&&!selected)return simple('上一轮没有这条路线。可以说路线名，或先让我推荐几条。');
  if(intent==='live')return {...simple('我能查路线顺序和估算步行时间，没有实时路况、封路或营业数据。出发前请在微信地图核对。'),action:selected?mapAction(selected):{kind:'map',label:'打开城市地图'}};
  if(intent==='records'){
    const ids=plan.scope==='favorites'?p.saved:plan.scope==='browsed'?p.seen:plan.scope==='visited'?p.checked.map(x=>x.routeId):[...p.saved,...p.checked.map(x=>x.routeId),...p.seen];
    const recent=p.checked.filter(x=>x.pointId).slice(0,5).map(x=>{const r=repo.detail(x.routeId),s=r.stops.find(v=>v.pointId===x.pointId);return s?r.name+' · 第 '+s.order+' 站 '+s.point.name:'';}).filter(Boolean);
    const summary='本机收藏 '+p.saved.length+' 条路线，打卡 '+p.checked.filter(x=>x.pointId).length+' 个站次，浏览 '+p.seen.length+' 条路线。';
    return {text:summary+(recent.length&&['visited','all'].includes(plan.scope)?'\n最近打卡\n'+recent.join('\n'):''),routes:[...new Set(ids)].slice(0,3).map(id=>card(rows.find(r=>r.id===id),'')),
      action:{kind:'mine',tab:plan.scope==='visited'?'checkins':plan.scope==='browsed'?'history':'saved',label:'查看我的记录'}};
  }
  if(intent==='resume'){
    if(!selected&&!plan.keyword){
      const ids=[...new Set([...p.seen,...p.position.keys(),...p.checked.map(x=>x.routeId)])].filter(id=>p.position.has(id)||p.checked.some(x=>x.routeId===id));
      if(ids.length>1)return {text:'你有几条路线留下了进度。想继续哪条？',routes:ids.slice(0,3).map(id=>card(rows.find(r=>r.id===id),''))};
      selected=rows.find(r=>r.id===ids[0]);
    }
    if(!selected)return simple('没有找到对应的行走进度。打开一条路线的步行地图后，可以从第 1 站开始。');
    const r=repo.detail(selected.id),done=p.checked.filter(x=>x.routeId===r.id);
    const stored=p.position.get(r.id), index=stored===undefined?r.stops.findIndex(s=>!done.some(x=>x.pointId===s.pointId)):stored;
    if(index<0||index>=r.stops.length)return {text:'「'+r.name+'」的'+(stored===undefined?'站点都已打卡。':'步行进度已标记为结束。'),routes:[card(r,'')]};
    const s=r.stops[index];let txt=stored===undefined?(done.length?'根据打卡记录，首个未打卡点是':'没有这条路线的已保存进度，起点是'):'上次保存的目标是';
    txt+='第 '+s.order+' 站「'+s.point.name+'」。';
    if(index)txt+='从上一站步行估算 '+s.walkMinutesFromPrevious+' 分钟。';
    if(plan.minutes)txt+='从目标站游览到终点含停留约 '+r.stops.slice(index).reduce((a,x,i)=>a+x.stayMinutes+(i>0?x.walkMinutesFromPrevious:0),0)+' 分钟，你有 '+plan.minutes+' 分钟。';
    if(!map.walkingLeg(r.stops,index).available)txt+='该站暂无已核对的导航坐标。';
    return {text:txt,routes:[card(r,'')],action:mapAction(r,s.pointId)};
  }
  if(intent==='route'){
    if(!selected){const hits=plan.keyword?repo.list({includeDrafts,keyword:plan.keyword}):rows;return {text:hits.length?'想看哪条路线？可以接着问“第一条怎么走”。':'目录里没找到这个地点。',routes:hits.slice(0,3).map(r=>card(r,''))};}
    const r=repo.detail(selected.id),mapped=map.routeView(r.id).data.mappedCount;
    const address=/地址|哪条街|道路|经过哪/.test(ctx.query||'');
    const steps=r.stops.map((s,i)=>s.order+'. '+s.point.name+(i?'（步行约'+s.walkMinutesFromPrevious+'分）':'（起点）')+(address&&s.point.address?' · '+s.point.address:''));
    return {text:r.name+' · '+r.distanceKm+' 公里，纯步行约 '+r.walkingMinutes+' 分钟，含停留约 '+r.totalMinutes+' 分钟。\n'+steps.join('\n')+'\n已核对 '+mapped+'/'+r.stops.length+' 个地图点。',routes:[card(r,'')],action:mapAction(r)};
  }
  let candidates=repo.list({includeDrafts,keyword:plan.keyword||'',theme:plan.theme||'全部',maxMinutes:plan.minutes||0});
  if(p&&plan.scope==='unvisited')candidates=candidates.filter(r=>!p.checked.some(x=>x.routeId===r.id));
  if(p&&plan.scope==='favorites')candidates=candidates.filter(r=>p.saved.includes(r.id));
  if(p&&plan.scope==='browsed')candidates=candidates.filter(r=>p.seen.includes(r.id));
  if(p&&plan.scope==='visited')candidates=candidates.filter(r=>p.checked.some(x=>x.routeId===r.id));
  if(/换一条|换一批|还有哪些/.test(ctx.query||''))candidates=candidates.filter(r=>!(ctx.lastIds||[]).includes(r.id));
  const ranked=candidates.map(r=>({r,pref:prefer(r,p,rows)})).sort((a,b)=>b.pref[0]-a.pref[0]||a.r.totalMinutes-b.r.totalMinutes||a.r.id.localeCompare(b.r.id)).slice(0,3);
  return {text:ranked.length?(p&&(p.saved.length||p.seen.length||p.checked.length)?'结合本机可用记录，建议看看这几条。':'按你的条件，这几条值得看看。'):(plan.minutes?'没有符合 '+plan.minutes+' 分钟预算的完整路线。可以放宽时间，或点开一条路线只走前几站。':'当前目录中没有匹配路线。可以换个地点或主题。'),
    routes:ranked.map(({r,pref})=>card(r,pref[1]||[r.profile?.area,themes(r).slice(0,2).join('、')].filter(Boolean).join(' · ')))};
}
module.exports={execute};
