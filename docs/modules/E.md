# E：业务页面与功能开发

先读START_HERE.md和docs/interfaces.md，再按本任务卡开工。
实际执行人用自己的GitHub账号认领；不虚构成员姓名或完成状态。

## E01 四个业务页面实现
### 修改范围
pages/home、routes、detail、mine

### 交付物
用catalog服务和组件实现发现、筛选、详情和我的

### 验收条件
- [ ] 组合筛选/主题跳转/空状态可用，不自行解析XML
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
C01、D01

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## E02 本地打卡模块填充
### 修改范围
features/checkins/index.js

### 交付物
替换stub，实现创建/取消/持久化/时间记录

### 验收条件
- [ ] 失败不假成功；重启恢复；接口名保持一致
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
C02

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## E03 七步主流程与功能协作
### 修改范围
业务pages、认领后的features

### 交付物
串联七步流程；与A确认地图/更新的实际实现人，可协作但不擅改公共契约

### 验收条件
- [ ] 各模块状态明确；依赖未实现时不宣称端到端完成
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
E01、E02、地图/更新实现

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## 开工示例
```sh
git switch main
git pull --ff-only
git switch -c feat/E01-module
npm run check
```
没有正式功能的stub保持NOT_IMPLEMENTED。修改完成后新增自己的验收用例，再提交PR。
