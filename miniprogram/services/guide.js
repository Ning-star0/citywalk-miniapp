const repo=require('./catalog'),config=require('../config'),{duration}=require('./visuals');
const ok=(text,extra={})=>({ok:true,text,...extra});
function answer(input,{routeId=''}={}){
 const query=String(input||'').trim().slice(0,120);
 if(!query)return {ok:false,text:'说说你的想法，比如“想看夜景”或“怎么上传照片”。'};
 const route=repo.detail(routeId),context=route?route.id:'';
 if(/旅程卡|分享卡|生成卡片|分享|保存卡片/.test(query))return ok('打卡一站后，就能在这条路线的「记录旅程」里生成旅程卡并保存到相册。也可以直接分享路线。', context?{action:{kind:'checkin',id:context,section:'share',label:'打开旅程卡'}}:{action:{kind:'routes',label:'选一条路线'}});
 if(/照片|上传|打卡|相册|卡片/.test(query))return ok('在“记录旅程”中选择点位，上传照片即可打卡。每点3张、每张5MB，仅当前设备可读。取消打卡会删除照片。',context?{action:{kind:'checkin',id:context,label:'去记录这段旅程'}}:{action:{kind:'routes',label:'先选一条路线'}});
 if(/地图|导航|道路|怎么走/.test(query))return ok('选中已标记点位，在微信地图打开后选择“路线”和步行。缺坐标的地点暂不提供导航。', {action:{kind:'map',id:context,label:context?'打开这条路线地图':'打开城市地图'}});
 if(/收藏/.test(query))return ok('点击路线卡片右上角的书签即可收藏，在“我的”中查看。收藏保存在当前设备，再次点击书签可取消。',{action:{kind:'mine',tab:'saved',label:'查看我的收藏'}});
 if(/离线|更新|重启/.test(query))return ok('在“我的”中检查路线更新。网络异常时继续保留原路线和本机记录；收藏与打卡可以重启恢复。地图底图和照片上传需要联网。',{action:{kind:'mine',label:'查看更新与记录'}});
 let theme=/夜景|夜晚|晚上|灯光/.test(query)?'夜景':/孩子|亲子|带娃/.test(query)?'亲子':/吃|美食|饮食|小吃/.test(query)?'饮食':/河|滨水|溪/.test(query)?'滨河':/文艺|古建|历史/.test(query)?'文艺':'全部';
 let maxMinutes=/两小时|2小时/.test(query)?120:/四小时|4小时|半天/.test(query)?240:0;
 const withoutTime=query.replace(/(?:两|2|四|4)小时(?:内)?|半天/g,'');
 const generic=/^(?:请|帮我|给我|推荐|一些|几条|一条|贵阳|周末|路线|去哪|去哪里|怎么|逛|看看|随便|城市|[，。？！?\\s])*$/;
 const keyword=theme!=='全部'||generic.test(withoutTime)?'':withoutTime.replace(/^(?:请|帮我|给我|推荐|想看|想去|有没有|贵阳)+/g,'').replace(/(?:的路线|路线|攻略|推荐)[？?！!。]*$/,'');
 const rows=repo.list({includeDrafts:config.includeDrafts,theme,maxMinutes,sortBy:'duration',keyword}).slice(0,3);
 return ok(rows.length?'可以试试这几条路线。':'没有匹配路线。换个关键词，或放宽耗时条件试试。',{routes:rows.map(r=>({id:r.id,name:r.name,time:duration(r.totalMinutes),draft:r.status==='draft'})),action:{kind:'routes',filter:rows.length?{reset:true,keyword,theme,maxMinutes}:{reset:true},label:rows.length?'在路线库查看':'浏览全部路线'}});
}
module.exports={answer};
