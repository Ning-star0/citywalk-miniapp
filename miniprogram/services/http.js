const fail=(code,message)=>({ok:false,code,message});
function request(options) {
  return new Promise(resolve=>{
    try {
      wx.request({...options,timeout:20000,
        success:response=>resolve({ok:true,response}),
        fail:()=>resolve(fail('NETWORK_ERROR','网络请求失败，请检查连接后重试'))});
    } catch (_) { resolve(fail('NETWORK_ERROR','当前环境无法发起网络请求')); }
  });
}
function body(response) {
  try {
    const value=typeof response.data==='string'?JSON.parse(response.data):response.data;
    if(!value||typeof value.ok!=='boolean'||typeof value.code!=='string')throw Error();
    return value;
  } catch (_) { return fail('INVALID_RESPONSE','服务器响应格式不正确'); }
}
module.exports={request,body,fail};
