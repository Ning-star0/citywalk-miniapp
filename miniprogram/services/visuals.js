const media=require('../data/media');
const byKey=Object.fromEntries(media.map(item=>[item.id,item]));
const ROUTES={gyr_001:'wenchang',gyr_002:'jiaxiu',gyr_003:'qianling',gyr_004:'huaguoyuan',gyr_005:'guanshanhu',gyr_006:'huaxi',gyr_007:'wenchang',gyr_008:'guanshanhu'};
const AREAS={'老城核心（喷水池）':'wenchang','甲秀楼—青云市集':'jiaxiu','黔灵山':'qianling','花果园':'huaguoyuan','观山湖会展城':'guanshanhu','花溪十里河滩':'huaxi'};
const THEMES={'饮食':'food','观光':'landmark','夜景':'moon','亲子':'family','文艺':'camera','滨河':'river'};
const routePhoto=route=>byKey[ROUTES[route&&route.id]]||null;
const areaPhoto=area=>byKey[AREAS[area]]||null;
function pointPhoto(name){const value=String(name||'');const key=/甲秀楼/.test(value)?'jiaxiu':/文昌阁/.test(value)?'wenchang':/双子塔/.test(value)?'huaguoyuan':/十里河滩/.test(value)?'huaxi':null;return byKey[key]||null;}
function duration(value){const n=Number(value);if(!Number.isFinite(n)||n<0)return '耗时待补';const h=Math.floor(n/60),m=n%60;return h?(h+'小时'+(m?m+'分':'')):m+'分钟';}
module.exports={media,routePhoto,areaPhoto,pointPhoto,duration,themeIcon:value=>'/assets/icons/'+(THEMES[value]||'compass')+'-active.png'};
