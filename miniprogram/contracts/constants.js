// E维护：跨模块常量。契约变更先修改docs/interfaces.md。
module.exports = {
  SCHEMA_VERSION: 1,
  STORAGE: { favorites:'citywalk:favorites:v1', checkins:'citywalk:checkins:v1', catalog:'citywalk:catalog:v1', history:'citywalk:history:v1', photoToken:'citywalk:photo-token:v1', photoGarbage:'citywalk:photo-garbage:v1' },
  THEMES: ['饮食','观光','夜景','亲子','文艺','滨河'],
  DIFFICULTIES: ['easy','medium','hard']
};
