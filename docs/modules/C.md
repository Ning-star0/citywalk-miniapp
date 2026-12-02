# C：整体架构负责人（Ning-star0）

先读START_HERE.md和docs/interfaces.md，再按本任务卡开工。
实际执行人用自己的GitHub账号认领；不虚构成员姓名或完成状态。

## C01 整体架构与模块边界
### 修改范围
docs/architecture.md、docs/interfaces.md、START_HERE.md

### 交付物
评审本框架与A～F边界，冻结v1公共接口

### 验收条件
- [ ] 其他人能按入口独立填充，C不被当成组长
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
无

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## C02 XML/JSON契约与公共服务
### 修改范围
contracts/、services/catalog.js、scripts/

### 交付物
审查运行时校验、ID索引、数据副本、替换原子性及地图/更新接口

### 验收条件
- [ ] 坏数据不破坏原索引；接口测试通过
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
C01

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## C03 技术审查与集成规范
### 修改范围
CI、公共服务、docs/interfaces.md

### 交付物
审阅实现PR、确认依赖与版本；制定导航/更新接入与回退规范

### 验收条件
- [ ] 技术检查通过；不把接口stub写成真实能力
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
C02、各实现PR

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## 开工示例
```sh
git switch main
git pull --ff-only
git switch -c feat/C01-module
npm run check
```
没有正式功能的stub保持NOT_IMPLEMENTED。修改完成后新增自己的验收用例，再提交PR。
