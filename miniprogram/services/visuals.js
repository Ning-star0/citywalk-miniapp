const media=require('../data/media');
const byKey=Object.fromEntries(media.map(item=>[item.id,item]));
const ROUTES={gyr_001:'taiping',gyr_002:'jiaxiu',gyr_003:'qianling',gyr_004:'art-center',gyr_005:'park-lake',gyr_006:'huaxi-wetland',gyr_007:'wenchang',gyr_008:'museum'};
const AREAS={'老城核心（喷水池）':'taiping','甲秀楼—青云市集':'jiaxiu','黔灵山':'qianling','花果园':'art-center','观山湖会展城':'guanshanhu','花溪十里河滩':'huaxi'};
const THEMES={'饮食':'food','观光':'landmark','夜景':'moon','亲子':'family','文艺':'camera','滨河':'river'};
const routePhoto=route=>byKey[ROUTES[route&&route.id]]||null;
const areaPhoto=area=>byKey[AREAS[area]]||null;
// Match point IDs so a similarly named street or building cannot inherit a photo.
const POINTS = {
  gyp_001: 'penshuichi', gyp_003: 'taiping', gyp_006: 'wenchang', gyp_007: 'old-wall',
  gyp_008: 'hebin', gyp_009: 'cuiwei', gyp_010: 'jiaxiu', gyp_013: 'qingyun', gyp_015: 'zhucheng',
  gyp_019: 'hongfu', gyp_023: 'qilin',
  gyp_026: 'art-center', gyp_028: 'huaguoyuan',
  gyp_033: 'park-lake', gyp_035: 'museum',
  gyp_040: 'huaxi', gyp_048: 'old-wall',
  gyp_049: 'yangming', gyp_053: 'jiaxiu',
  gyp_058: 'park-lake', gyp_059: 'museum'
};
const pointPhoto = id => byKey[POINTS[id]] || null;
function duration(value){const n=Number(value);if(!Number.isFinite(n)||n<0)return '耗时待补';const h=Math.floor(n/60),m=n%60;return h?(h+'小时'+(m?m+'分':'')):m+'分钟';}
module.exports={media,routePhoto,areaPhoto,pointPhoto,duration,themeIcon:value=>THEMES[value]?'/assets/icons/ink-'+THEMES[value]+'.svg':'/assets/icons/compass-active.png'};
