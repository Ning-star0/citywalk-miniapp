// 纯展示适配，不读取wx、不修改目录实体。
const DIFFICULTIES={easy:'轻松',medium:'适中',hard:'较难'};
function coverOf(route){
 const value=route&&route.profile&&route.profile.cover;
 if(typeof value!=='string'||value.includes('..'))return '';
 if(/^https:\/\/[^\s/]+(?:\/\S*)?$/.test(value)||/^\/assets\/[A-Za-z0-9_./-]+\.(?:png|jpe?g|webp)$/i.test(value))return value;
 return '';
}
const difficultyOf=route=>DIFFICULTIES[route&&route.profile&&route.profile.difficulty]||'难度待补';
const cards=(routes,ids=[])=>routes.map(route=>({...route,saved:ids.includes(route.id)}));
module.exports={coverOf,difficultyOf,cards};
