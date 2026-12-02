// C维护更新协议，实际实现由A协调认领，E绑定按钮，F测试。
function refresh() {
  // TEAM-TODO UPDATE-IMPL：配置→请求→validate→写缓存成功→catalog.replace；失败保留旧数据。
  return Promise.resolve({ok:false,code:'NOT_IMPLEMENTED',message:'在线更新模块待实现；当前使用随包数据'});
}
module.exports={implemented:false,refresh};
