const http=require('./http'),{apiBaseUrl}=require('../config');
const KEY='citywalk:wechat-session:v1',GUEST='citywalk:guest:v1';
function stored(k){try{return wx.getStorageSync(k);}catch(_){return null;}}
function valid(v){return !!v && typeof v.token==='string' && /^cw_[A-Za-z0-9_-]{43}$/.test(v.token) && Number.isSafeInteger(v.expiresAt) && v.expiresAt>Date.now();}
function current(){const v=stored(KEY);return valid(v)?v:null;}
function clearIf(token){try{if(stored(KEY)?.token===token){wx.removeStorageSync(KEY);require('./main-tabs').invalidatePanels('journal');}}catch(_){}}
function guest(){return stored(GUEST)===true;}
function rememberGuest(){try{wx.setStorageSync(GUEST,true);}catch(_){}}
async function api(path,method,data,token){
 const result=await http.request({url:apiBaseUrl+'/auth/'+path,method,data,header:{'content-type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},timeout:9500});
 if(!result.ok)return result;
 const r=http.body(result.response);return {...r,status:result.response.statusCode};
}
async function login(){
 let code;
 try{code=await new Promise((resolve,reject)=>wx.login({timeout:8000,success:r=>resolve(r.code),fail:reject}));}catch(_){}
 if(!code)return http.fail('NO_CODE','未取得微信登录凭证，请重试');
 const r=await api('wechat','POST',{code});
 if(!r.ok)return r;
 if(r.status!==201 || !valid(r.data))return http.fail('INVALID_RESPONSE','无法确认登录结果，请重试');
 try{wx.setStorageSync(KEY,{token:r.data.token,expiresAt:r.data.expiresAt});}catch(_){await api('session','DELETE',undefined,r.data.token);return http.fail('STORAGE_ERROR','当前设备无法保存登录状态');}
 require('./main-tabs').invalidatePanels('journal');return {ok:true};
}
async function verify(){
 const session=current();if(!session)return {ok:false};
 const r=await api('session','GET',undefined,session.token);
 if(r.status===401)clearIf(session.token);
 return r;
}
async function logout(){
 const s=current();if(s){
  const r=await api('session','DELETE',undefined,s.token);
  if(!r.ok&&r.status!==401)return r;
  try{wx.removeStorageSync(KEY);}catch(_){return http.fail('STORAGE_ERROR','已退出服务器会话，请清理本机登录状态');}
 }
 rememberGuest();require('./main-tabs').invalidatePanels('journal');return {ok:true};
}
module.exports={current,guest,rememberGuest,login,verify,logout,clearIf};
