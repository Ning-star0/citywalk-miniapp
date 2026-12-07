const repo=require('../../services/catalog');
const {validate}=require('../../contracts/validate-catalog');
const KEY=require('../../contracts/constants').STORAGE.catalog;
const config=require('../../config'),http=require('../../services/http');
let busy=false;
const envelope=raw=>raw&&raw.catalog?raw:{catalog:raw,etag:''};
function restore() {
  try {
    const raw=wx.getStorageSync(KEY);
    if(!raw)return {ok:true,code:'SEED',message:'使用随包数据'};
    const cached=envelope(raw),check=validate(cached.catalog);
    if(!check.ok)return {...check,message:'缓存数据异常，使用随包数据'};
    if(cached.catalog.updatedAt<repo.snapshot().updatedAt)return {ok:true,code:'SEED',message:'随包数据较新'};
    return repo.replace(cached.catalog);
  } catch (_) { return http.fail('STORAGE_ERROR','缓存读取失败，使用随包数据'); }
}
async function refresh() {
  if(busy)return http.fail('BUSY','正在检查更新');
  if(!/^https:\/\//.test(config.catalogUrl))return http.fail('NOT_CONFIGURED','尚未配置HTTPS数据地址');
  busy=true;
  try {
    let previous;
    try { previous=wx.getStorageSync(KEY); }
    catch (_) { return http.fail('STORAGE_ERROR','无法读取缓存，已保留当前数据'); }
    const cached=envelope(previous),headers={};
    if(cached.etag&&validate(cached.catalog).ok&&JSON.stringify(cached.catalog)===JSON.stringify(repo.snapshot()))headers['If-None-Match']=cached.etag;
    const received=await http.request({url:config.catalogUrl,method:'GET',header:headers});
    if(!received.ok)return received;
    const response=received.response;
    if(response.statusCode===304&&headers['If-None-Match'])return {ok:true,code:'NOT_MODIFIED',message:'当前路线数据已是最新',data:repo.metadata()};
    if(response.statusCode!==200)return http.fail('HTTP_ERROR','数据服务暂不可用，已保留当前数据');
    let next;
    try { next=typeof response.data==='string'?JSON.parse(response.data):response.data; }
    catch (_) { return http.fail('INVALID_DATA','数据不是有效JSON，已保留当前数据'); }
    const checked=validate(next);
    if(!checked.ok)return checked;
    if(next.updatedAt<repo.snapshot().updatedAt)return http.fail('STALE_DATA','在线数据日期较旧，已保留当前数据');
    const etag=(response.header||{}).ETag||(response.header||{}).etag||'';
    try { wx.setStorageSync(KEY,{catalog:next,etag:typeof etag==='string'?etag:'',fetchedAt:new Date().toISOString()}); }
    catch (_) { return http.fail('STORAGE_ERROR','更新未保存，已保留当前数据'); }
    const applied=repo.replace(next);
    if(!applied.ok){
      try { wx.setStorageSync(KEY,previous||''); } catch (_) { /* 下次启动仍会再次校验缓存。 */ }
      return applied;
    }
    return {ok:true,code:'OK',message:'路线数据已更新',data:repo.metadata()};
  } finally { busy=false; }
}
module.exports={implemented:true,refresh,restore};
