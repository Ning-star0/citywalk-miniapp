// 纯展示适配，不读取wx、不修改目录实体。
const {routePhoto}=require('./visuals');
const DIFFICULTIES={easy:'轻松',medium:'适中',hard:'较难'};
function coverOf(route){
 const value=route&&route.profile&&route.profile.cover;
 if(value==null){const photo=routePhoto(route);return photo?photo.path:'';}
 if(typeof value!=='string'||value.includes('..'))return '';
 if(/^https:\/\/[^\s/]+(?:\/\S*)?$/.test(value)||/^\/assets\/[A-Za-z0-9_./-]+\.(?:png|jpe?g|webp)$/i.test(value))return value;
 return '';
}
const difficultyOf=route=>DIFFICULTIES[route&&route.profile&&route.profile.difficulty]||'难度待补';
const cards=(routes,ids=[])=>routes.map(route=>({...route,saved:ids.includes(route.id)}));
// 兼容B旧文案，仅调整展示中的任务措辞；源数据和“以现场公告为准”等事实提示不变。
function noticeOf(value){
 return String(value||'').replace(/待现场走查回填/g,'待线上资料复核').replace(/待现场走查/g,'待线上资料复核')
  .replace(/待现场复核/g,'待线上资料复核').replace(/待现场确认/g,'待线上资料确认').replace(/待实地校准/g,'待线上资料核对（未实测）');
}
module.exports={coverOf,difficultyOf,cards,noticeOf};
