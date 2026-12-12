const config=require('../../config'),http=require('../../services/http');
const checkins=require('../checkins/index.js'),repo=require('../../services/catalog');
const store=require('../../services/local-list'),KEY=require('../../contracts/constants').STORAGE;
let signing=null,cleaning=null;
const fail=http.fail;
function configured(){return /^https:\/\//.test(config.apiBaseUrl);}
async function token(){
 if(!configured())return fail('NOT_CONFIGURED','尚未配置照片服务');
 try{
  const cached=wx.getStorageSync(KEY.photoToken);
  if(cached){
   if(typeof cached!=='string'||!/^[A-Za-z0-9_-]{40,100}$/.test(cached))return fail('STORAGE_ERROR','照片授权记录异常，请保留本机数据并联系维护者');
   return {ok:true,data:{token:cached}};
  }
 }catch(_){return fail('STORAGE_ERROR','照片授权读取失败');}
 if(signing)return signing;
 signing=(async()=>{
  const received=await http.request({url:config.apiBaseUrl+'/session',method:'POST',data:{}});
  if(!received.ok)return received;
  const result=http.body(received.response),value=result.data&&result.data.token;
  if(received.response.statusCode!==201||!result.ok||typeof value!=='string'||!/^[A-Za-z0-9_-]{40,100}$/.test(value))return fail(result.code==='OK'?'INVALID_RESPONSE':result.code,result.message||'照片授权失败');
  try{wx.setStorageSync(KEY.photoToken,value);}catch(_){return fail('STORAGE_ERROR','照片授权未保存，尚未上传文件');}
  return {ok:true,data:{token:value}};
 })();
 try{return await signing;}finally{signing=null;}
}
function choose(){
 return new Promise(resolve=>{
  const success=result=>{
   const file=result.tempFiles&&result.tempFiles[0],path=file&&(file.tempFilePath||file.path);
   if(!path)return resolve(fail('INVALID_FILE','未能读取所选照片'));
   if(file.size>5*1024*1024)return resolve(fail('FILE_TOO_LARGE','照片不能超过5MB，请压缩后重试'));
   resolve({ok:true,data:{filePath:path}});
  };
  const failure=e=>resolve(fail(/cancel/.test(e&&e.errMsg||'')?'CANCELLED':'MEDIA_ERROR',/cancel/.test(e&&e.errMsg||'')?'已取消选择':'无法选择照片，请检查相册或相机权限'));
  try{
   if(typeof wx.chooseMedia==='function')wx.chooseMedia({count:1,mediaType:['image'],sourceType:['album','camera'],sizeType:['compressed'],success,fail:failure});
   else wx.chooseImage({count:1,sizeType:['compressed'],sourceType:['album','camera'],success,fail:failure});
  }catch(_){resolve(fail('MEDIA_ERROR','当前环境无法选择照片'));}
 });
}
async function remove(pid){
 if(!checkins.photoId(pid))return fail('NOT_FOUND','照片编号无效');
 const auth=await token();if(!auth.ok)return auth;
 const got=await http.request({url:config.apiBaseUrl+'/photos/'+pid,method:'DELETE',header:{Authorization:'Bearer '+auth.data.token}});
 if(!got.ok)return got;
 if(got.response.statusCode===404)return {ok:true,code:'OK',message:'照片已清理'};
 const result=http.body(got.response);
 return got.response.statusCode===200&&result.ok?result:fail(result.code==='OK'?'HTTP_ERROR':result.code,result.message||'照片删除失败');
}
async function drainGarbage(){
 if(cleaning)return cleaning;
 cleaning=(async()=>{
  let pending;
  try{pending=checkins.garbage();}
  catch(e){return fail('STORAGE_ERROR',e.message);}
  if(!pending.length)return {ok:true,code:'OK',message:'没有待清理照片'};
  const failed=[],referenced=[];
  for(const id of pending){
   try{
    const used=new Set(checkins.list().flatMap(r=>r.photoIds||[]));
    if(used.has(id))referenced.push(id);
    else if(!(await remove(id)).ok)failed.push(id);
   }catch(_){failed.push(id);}
  }
  try{
   // 合并清理期间新增的任务；不能覆盖另一操作刚加入的删除记录。
   const current=checkins.garbage(),next=[...new Set([...current.filter(id=>!pending.includes(id)),...failed,...referenced])];
   store.write(KEY.photoGarbage,next,'照片删除任务');
  }catch(e){return fail('STORAGE_ERROR',e.message);}
  return failed.length?fail('CLEANUP_PENDING','记录已移除，服务器照片将在联网后继续清理'):{ok:true,code:'OK',message:'照片已清理'};
 })();
 try{return await cleaning;}finally{cleaning=null;}
}
async function upload({routeId,pointId}={}){
 const route=repo.detail(routeId);
 if(!route||!route.stops.some(s=>s.pointId===pointId))return fail('INVALID_POINT','点位不存在或已下架');
 try{
  const existing=checkins.list().find(r=>r.routeId===routeId&&r.pointId===pointId);
  if(existing&&(existing.photoIds||[]).length>=3)return fail('PHOTO_LIMIT','每个点位最多保存3张照片');
 }catch(e){return fail('STORAGE_ERROR',e.message);}
 const selected=await choose();if(!selected.ok)return selected;
 const auth=await token();if(!auth.ok)return auth;
 const uploaded=await new Promise(resolve=>{
  try{wx.uploadFile({url:config.apiBaseUrl+'/photos',filePath:selected.data.filePath,name:'file',
   formData:{routeId,pointId},header:{Authorization:'Bearer '+auth.data.token},timeout:25000,
   success:r=>{
    const result=http.body(r);
    resolve(r.statusCode===201&&result.ok&&checkins.photoId(result.data&&result.data.photoId)?result:fail(result.code==='OK'?'INVALID_RESPONSE':result.code,result.message||'照片上传失败'));
   },fail:error=>resolve(http.networkFailure(error,'照片上传失败，请检查网络后重试'))});
  }catch(_){resolve(fail('NETWORK_ERROR','当前环境无法上传照片'));}
 });
 if(!uploaded.ok)return uploaded;
 const pid=uploaded.data.photoId,saved=checkins.attachPhoto({routeId,pointId,photoId:pid});
 if(saved.ok)return saved;
 const cleaned=await remove(pid);
 if(!cleaned.ok){
  try{store.write(KEY.photoGarbage,[...new Set([...checkins.garbage(),pid])],'照片删除任务');}catch(_){/* 原记录保持原样；服务端总空间有上限。 */}
  return {...saved,message:saved.message+'；已上传的照片清理待重试'};
 }
 return saved;
}
async function download(pid){
 if(!checkins.photoId(pid))return fail('NOT_FOUND','照片编号无效');
 const auth=await token();if(!auth.ok)return auth;
 return new Promise(resolve=>{
  try{wx.downloadFile({url:config.apiBaseUrl+'/photos/'+pid,header:{Authorization:'Bearer '+auth.data.token},timeout:20000,
   success:r=>resolve(r.statusCode===200&&r.tempFilePath?{ok:true,code:'OK',data:{filePath:r.tempFilePath}}:fail('HTTP_ERROR','照片暂时无法读取')),
   fail:error=>resolve(http.networkFailure(error,'照片下载失败，请检查连接'))});}
  catch(_){resolve(fail('NETWORK_ERROR','当前环境无法下载照片'));}
 });
}
module.exports={implemented:true,token,upload,download,remove,drainGarbage};
