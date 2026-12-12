const copy=value=>JSON.parse(JSON.stringify(value));
function error(message){const e=new Error(message);e.code='STORAGE_ERROR';return e;}
function read(key,valid,label){
 try{
  const raw=wx.getStorageSync(key);
  if(raw===''||raw===null||raw===undefined)return [];
  if(!Array.isArray(raw)||!raw.every(valid))throw error(label+'格式异常，已保留原记录');
  return copy(raw);
 }catch(e){if(e.code==='STORAGE_ERROR')throw e;throw error(label+'读取失败');}
}
function write(key,rows,label){
 try{wx.setStorageSync(key,copy(rows));require('./main-tabs').invalidatePanels('journal');}catch(_){throw error(label+'未保存，请检查存储空间');}
}
module.exports={read,write,error};
