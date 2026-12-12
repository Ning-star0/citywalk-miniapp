const fail=(code,message)=>({ok:false,code,message});
function networkFailure(error,fallback='网络请求失败，请检查连接后重试'){
 const native=typeof (error&&error.errMsg)==='string'?error.errMsg:'';
 if(/url not in domain list|domain.*not.*(?:allow|list)|not.*(?:allow|list).*domain/i.test(native))return fail('DOMAIN_NOT_ALLOWED','服务域名尚未开通，请联系小程序维护者');
 if(/timeout/i.test(native))return fail('TIMEOUT','网络请求超时，请稍后重试');
 return fail('NETWORK_ERROR',fallback);
}
function request(options){
 return new Promise(resolve=>{
  try{wx.request({timeout:20000,...options,success:response=>resolve({ok:true,response}),fail:error=>resolve(networkFailure(error))});}
  catch(_){resolve(fail('NETWORK_ERROR','当前环境无法发起网络请求'));}
 });
}
function body(response){
 try{
  const value=typeof response.data==='string'?JSON.parse(response.data):response.data;
  if(!value||typeof value.ok!=='boolean'||typeof value.code!=='string')throw Error();
  return value;
 }catch(_){return fail('INVALID_RESPONSE','服务器响应格式不正确');}
}
module.exports={request,body,fail,networkFailure};
