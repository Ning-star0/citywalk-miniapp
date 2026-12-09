const {test}=require('node:test'),assert=require('node:assert/strict'),account=require('../miniprogram/services/account');
function client(){
 const storage=new Map(),requests=[];const token='cw_'+'a'.repeat(43);let status=201;
 const response=()=>status===201?{token,expiresAt:Date.now()+60000}:{};
 global.wx={getStorageSync:k=>storage.get(k),setStorageSync:(k,v)=>storage.set(k,v),removeStorageSync:k=>storage.delete(k),login:o=>o.success({code:'issued-wechat-code'}),request:o=>{requests.push(o);o.success({statusCode:status,data:{ok:status<400,code:status<400?'OK':'INVALID_CODE',message:'',data:response()}});}};
 return {requests,token,storage,status:s=>status=s};
}
test('游客不请求微信授权，首次启动允许选择，凭证仅由服务端签发',async()=>{
 const f=client();assert.equal(account.current(),null);account.rememberGuest();assert.equal(account.guest(),true);assert.equal(f.requests.length,0);
 const r=await account.login();assert.equal(r.ok,true);assert.equal(account.current().token,f.token);
 assert.deepEqual(f.requests[0].data,{code:'issued-wechat-code'});assert.ok(!f.requests[0].header.Authorization);
 f.status(200);assert.ok((await account.verify()).ok);assert.equal(f.requests[1].header.Authorization,'Bearer '+f.token);
 assert.ok((await account.logout()).ok);assert.equal(f.requests.at(-1).method,'DELETE');assert.equal(account.current(),null);
});
test('登录失败、过期和服务端撤销均不保留有效登录态',async()=>{
 const f=client();f.status(401);assert.equal((await account.login()).ok,false);assert.equal(account.current(),null);
 f.status(201);await account.login();const key=[...f.storage.keys()].find(k=>k.includes('session'));const rec=f.storage.get(key);
 f.storage.set(key,{...rec,expiresAt:Date.now()-5});assert.equal(account.current(),null);
 f.storage.set(key,rec);f.status(401);assert.equal((await account.verify()).ok,false);assert.equal(account.current(),null);
});
