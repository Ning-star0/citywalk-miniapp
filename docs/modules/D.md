# D：设计与组件

先读START_HERE.md和docs/interfaces.md，再按本任务卡开工。
实际执行人用自己的GitHub账号认领；不虚构成员姓名或完成状态。

## D01 五类页面原型与状态
### 修改范围
docs/design.md

### 交付物
首页、列表、详情、地图、我的含空/错/草案状态

### 验收条件
- [ ] 交互说明完整，可供E实现
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
A01、C01

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## D02 样式变量、路线组件与地图标记
### 修改范围
styles/、components/、assets/

### 交付物
完善tokens和route-card，不改变组件open事件；补齐图标视觉

### 验收条件
- [ ] 输入route输出open；组件不混入业务；窄屏可读
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
D01

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## D03 两轮视觉检查
### 修改范围
docs/evidence/

### 交付物
各业务模块完成后按真实截图检查排版、状态与触控

### 验收条件
- [ ] 实际问题清单和修复记录，不造截图
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
D02、E01

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## 开工示例
```sh
git switch main
git pull --ff-only
git switch -c feat/D01-module
npm run check
```
没有正式功能的stub保持NOT_IMPLEMENTED。修改完成后新增自己的验收用例，再提交PR。
