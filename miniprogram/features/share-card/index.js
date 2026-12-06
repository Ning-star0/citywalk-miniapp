const repo=require('../../services/catalog'),checkins=require('../checkins/index.js'),photos=require('../photos/index.js');
const fail=(code,message)=>({ok:false,code,message});
function model(routeId){
 const route=repo.detail(routeId);
 if(!route)return fail('INVALID_ROUTE','路线不存在或已下架');
 try{
  const records=checkins.list().filter(r=>r.routeId===routeId&&route.stops.some(s=>s.pointId===r.pointId));
  if(!records.length)return fail('NO_CHECKINS','先记录一个点位，再生成打卡卡片');
  return {ok:true,data:{name:route.name,routeId,draft:route.status!=='verified',completed:records.length,total:route.stops.length,
   date:records.map(r=>r.createdAt).sort().pop().slice(0,10),
   names:route.stops.filter(s=>records.some(r=>r.pointId===s.pointId)).map(s=>s.point.name),
   photoId:records.flatMap(r=>r.photoIds||[])[0]||null}};
 }catch(e){return fail('STORAGE_ERROR',e.message);}
}
function lines(context,text,x,y,width,lineHeight,maxLines){
 let line='',row=0;
 for(const char of text){
  if(context.measureText(line+char).width>width&&line){
   context.fillText(line,x,y+row*lineHeight);row++;line='';
   if(row>=maxLines)return;
  }
  line+=char;
 }
 if(line&&row<maxLines)context.fillText(line,x,y+row*lineHeight);
}
async function generate(routeId,page){
 const result=model(routeId);if(!result.ok)return result;
 const data=result.data;let image=null,photoWarning='';
 if(data.photoId){
  const got=await photos.download(data.photoId);
  if(got.ok){
   image=await new Promise(resolve=>{
    try{wx.getImageInfo({src:got.data.filePath,success:r=>resolve({path:got.data.filePath,width:r.width,height:r.height}),fail:()=>resolve(null)});}catch(_){resolve(null);}
   });
  }
  if(!image)photoWarning='（照片暂不可读取，卡片保留文字记录）';
 }
 return new Promise(resolve=>{
  try{
   const ctx=wx.createCanvasContext('checkinPoster',page);
   ctx.setFillStyle('#f5f7ef');ctx.fillRect(0,0,300,450);
   ctx.setFillStyle('#176c5a');ctx.fillRect(0,0,300,10);
   ctx.setFontSize(12);ctx.fillText('GUIYANG · CITYWALK',22,38);
   ctx.setFillStyle('#183d32');ctx.setFontSize(23);lines(ctx,data.name,22,72,256,29,2);
   ctx.setFontSize(14);ctx.fillText('已记录 '+data.completed+' / '+data.total+' 个点位',22,132);
   if(image){
    const scale=Math.max(256/image.width,150/image.height),sw=256/scale,sh=150/scale;
    ctx.drawImage(image.path,(image.width-sw)/2,(image.height-sh)/2,sw,sh,22,151,256,150);
   }else{
    ctx.setFillStyle('#e0ebda');ctx.fillRect(22,151,256,150);
    ctx.setFillStyle('#176c5a');ctx.setFontSize(32);ctx.fillText('漫步贵阳',66,220);
    ctx.setFontSize(13);ctx.fillText('把周末留给城市的街巷',66,251);
   }
   ctx.setFillStyle('#183d32');ctx.setFontSize(13);lines(ctx,data.names.join(' · '),22,327,256,21,3);
   ctx.setFillStyle('#687d70');ctx.setFontSize(10);
   ctx.fillText(data.date+' · 本人记录到访',22,402);
   ctx.fillText(data.draft?'路线草案 · 耗时/开放情况待核验':'耗时为估算 · 开放情况以官方为准',22,422);
   ctx.draw(false,()=>{
    try{wx.canvasToTempFilePath({canvasId:'checkinPoster',x:0,y:0,width:300,height:450,destWidth:900,destHeight:1350,fileType:'png',
     success:r=>resolve(r.tempFilePath?{ok:true,code:'OK',message:'打卡卡片已生成'+photoWarning,data:{filePath:r.tempFilePath}}:fail('EXPORT_ERROR','卡片导出失败')),
     fail:()=>resolve(fail('EXPORT_ERROR','卡片导出失败，请重试'))},page);}catch(_){resolve(fail('EXPORT_ERROR','当前环境无法导出卡片'));}
   });
  }catch(_){resolve(fail('CANVAS_ERROR','当前环境无法绘制卡片'));}
 });
}
function save(filePath){
 if(typeof filePath!=='string'||!filePath)return Promise.resolve(fail('NO_CARD','请先生成卡片'));
 return new Promise(resolve=>{
  try{wx.saveImageToPhotosAlbum({filePath,success:()=>resolve({ok:true,code:'OK',message:'卡片已保存到相册'}),
   fail:e=>resolve(fail(/cancel/.test(e&&e.errMsg||'')?'CANCELLED':'ALBUM_PERMISSION',/cancel/.test(e&&e.errMsg||'')?'已取消保存':'保存失败，请在微信设置中允许保存到相册'))});}
  catch(_){resolve(fail('ALBUM_PERMISSION','当前环境无法保存到相册'));}
 });
}
module.exports={implemented:true,model,generate,save};
