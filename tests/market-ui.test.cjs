const {test,beforeEach,afterEach}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const repo=require('../miniprogram/services/catalog'),maps=require('../miniprogram/services/map'),guide=require('../miniprogram/services/guide'),media=require('../miniprogram/data/media');
const initial=repo.snapshot(),fixture=require('./fixtures/catalog.json'),copy=v=>JSON.parse(JSON.stringify(v));
beforeEach(()=>{repo.replace(fixture);});afterEach(()=>{repo.replace(initial);delete global.wx;});
test('所有随包实景图片保留可用许可、来源、作者和与文件一致的哈希',()=>{
 const permitted=new Set(['CC BY 2.0','CC BY 3.0','CC BY-SA 4.0','CC BY-SA 3.0','CC BY-SA 2.5','Public domain']);
 assert.ok(media.length>6);
 for(const item of media){assert.ok(permitted.has(item.license));assert.ok(item.author);assert.match(item.source,/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);assert.match(item.licenseUrl,/^https:\/\/creativecommons\.org\//);
 const raw=fs.readFileSync(path.join(__dirname,'../miniprogram',item.path));assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),item.sha256);}
});
test('精灵只推荐目录中真实存在的路线，保留草案标识，无匹配不编造结果',()=>{
 const result=guide.answer('周末路线推荐');assert.equal(result.ok,true);assert.ok(result.routes.length);
 for(const row of result.routes){assert.ok(repo.detail(row.id));assert.equal(row.draft,true);}
 assert.deepEqual(guide.answer('完全不存在的火星路线abc').routes,[]);assert.equal(guide.answer(' ').ok,false);
});
test('精灵使用有效上下文引导打卡，未知ID不会生成失效打卡链接',()=>{
 assert.equal(guide.answer('上传照片',{routeId:'gyr_001'}).action.kind,'checkin');
 assert.equal(guide.answer('上传照片',{routeId:'missing'}).action.kind,'routes');
 assert.equal(guide.answer('地图怎么用',{routeId:'missing'}).action.id,'');
 assert.match(guide.answer('照片怎么用').text,/3张/);
 assert.equal(guide.answer('生成旅程卡',{routeId:'gyr_001'}).action.section,'share');
 assert.equal(guide.answer('分享卡').action.kind,'routes');
});
test('微信地点打开必须等待真实成功回调，不读取用户定位，也不冒充步行规划已完成',async()=>{
 const next=copy(fixture);next.points[0].status='verified';next.points[0].coordinates={system:'gcj02',latitude:26.5,longitude:106.7};next.points[0].sources=[{title:'测试虚构来源',url:'https://example.com/test',checkedAt:'2026-12-02'}];assert.equal(repo.replace(next).ok,true);
 let options,settled=false;global.wx={openLocation(o){options=o;},getLocation(){throw Error('不能隐式请求定位');}};
 const pending=maps.openPoint(next.points[0].id).then(value=>{settled=true;return value;});await Promise.resolve();assert.equal(settled,false);
 assert.equal(options.latitude,26.5);assert.equal(options.longitude,106.7);assert.equal(options.name,next.points[0].name);
 options.success();const result=await pending;assert.equal(result.ok,true);assert.equal(result.data.opened,true);assert.match(result.message,/可选择路线/);
});
test('微信地图取消、接口失败或抛异常均不返回成功；草案不会打开地图',async()=>{
 const next=copy(fixture);next.points[0].status='verified';next.points[0].coordinates={system:'gcj02',latitude:26.5,longitude:106.7};next.points[0].sources=[{title:'测试虚构来源',url:'https://example.com/test',checkedAt:'2026-12-02'}];repo.replace(next);
 global.wx={openLocation(o){o.fail({errMsg:'cancel'});}};assert.equal((await maps.openPoint(next.points[0].id)).code,'MAP_OPEN_FAILED');
 wx.openLocation=()=>{throw Error('native failure');};assert.equal((await maps.openPoint(next.points[0].id)).ok,false);
 wx.openLocation=()=>{throw Error('draft should never open');};assert.equal((await maps.openPoint(next.points[1].id)).code,'INVALID_POINT');
});
