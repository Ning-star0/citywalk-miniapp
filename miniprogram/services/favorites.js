const { invalidatePanels } = require('./main-tabs');
const KEY=require('../contracts/constants').STORAGE.favorites;
const valid=id=>typeof id==='string'&&/^gyr_[0-9]{3,6}$/.test(id);
function storageError(message){const e=new Error(message);e.code='STORAGE_ERROR';return e;}
function list({strict=false}={}){
 try{
  const ids=wx.getStorageSync(KEY);
  if(ids===''||ids===null||ids===undefined)return [];
  if(!Array.isArray(ids)||!ids.every(valid)){
   if(strict)throw storageError('收藏数据异常，原记录已保留');
   return Array.isArray(ids)?[...new Set(ids.filter(valid))]:[];
  }
  return [...new Set(ids)];
 }catch(e){
  if(strict)throw e.code==='STORAGE_ERROR'?e:storageError('收藏读取失败，原记录已保留');
  return [];
 }
}
function toggle(id){
 if(!valid(id))throw Error('无效路线ID');
 let ids=list({strict:true});
 ids=ids.includes(id)?ids.filter(x=>x!==id):ids.concat(id);
 try{wx.setStorageSync(KEY,ids);}catch(_){throw storageError('收藏保存失败，请检查存储空间后重试');}
  invalidatePanels();
 return ids.includes(id);
}
module.exports={list,toggle};
