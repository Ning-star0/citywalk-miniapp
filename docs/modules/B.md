# B：数据调查与维护

先读START_HERE.md和docs/interfaces.md，再按本任务卡开工。
实际执行人用自己的GitHub账号认领；不虚构成员姓名或完成状态。

## B01 点位与来源数据填充
### 修改范围
data/source/citywalk.xml、docs/data-review.md

### 交付物
填写真实点位、来源、核验日期、GCJ-02坐标与开放提示

### 验收条件
- [ ] draft/verified真实；坐标和来源可追溯
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
C01

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## B02 路线、路段与耗时填充
### 修改范围
data/source/citywalk.xml

### 交付物
按片区或地铁组织路线，用stop填写前段步行和停留时间

### 验收条件
- [ ] 序号连续；首段0；至少先形成完整已核验路线
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
B01

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## B03 质量审校与生成物提交
### 修改范围
data/generated/、miniprogram/data/、核验表

### 交付物
组织交叉复核后构建JSON/JS，同XML一起提交

### 验收条件
- [ ] npm run data:check通过；不靠模型自评放行
- [ ] npm run check通过（适用代码/数据变更）
- [ ] PR注明实际验证和未完成项

### 前置依赖
B01、B02

### 协作
A组织分工，C审公共接口；不直接推main。不把技术负责人C写成组长。

## 开工示例
```sh
git switch main
git pull --ff-only
git switch -c feat/B01-module
npm run check
```
没有正式功能的stub保持NOT_IMPLEMENTED。修改完成后新增自己的验收用例，再提交PR。
