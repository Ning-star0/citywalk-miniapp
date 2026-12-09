# 测试计划（F填写）
## 基线
现有Python测试检查XML/XSD与发布门禁，Node测试检查服务和页面事件。
单元测试使用tests/fixtures/的固定XML/JSON，与B维护的业务数据隔离；真实数据仍通过data:check和dataset.test.cjs接入校验，不放宽来源/坐标/发布规则。
新增测试要使用隔离数据与微信API替身，不真实请求付费接口。
## 待补用例
- [ ] 首页片区跳转与组合筛选、重置、空结果
- [ ] 详情非法ID、耗时拆分、共享数据不可被页面写坏
- [ ] draft点位不导航；verified失败回调明确提示
- [ ] 打卡创建、取消、重启恢复、存储配额异常
- [ ] 更新坏数据/错误版本/超时/缓存写入失败保留旧数据
- [ ] 微信开发者工具编译与真机预览，注明工具版本/基础库/设备
## 本地执行记录（2026-12-06）
- Node：`node --test tests/*.test.cjs` → 21 pass / 0 fail；覆盖共享索引不可写坏、坏版本/坏引用拒绝、片区商圈筛选、打卡本机创建/取消、更新未配置不联网、导航未实现不假报等。
- Python：`python3 -m unittest discover -s tests -p "test_*.py"` → 20 pass / 0 fail；`build_catalog.py` 优先调用系统 xmllint，缺失时回退 lxml 按同一份 `data/schema/citywalk.xsd` 校验，本机 Windows 无 xmllint 也可跑通（lxml 亦缺失时才报错并给出安装提示）。
- 仍待补：打卡重启恢复与存储配额异常、更新超时与缓存写入失败回退、微信开发者工具编译与真机预览。

## 证据
将真实截图/录屏路径写入docs/evidence/README.md。没有验证的项保持待验证。

## 按表格扩充
以feature-matrix.md的39个F编号关联测试结果：至少记录操作、预期、实际、证据、执行人。
新增重点：area/businessDistrict独立筛选；难度缺省与排序；profile/photoTags坏数据；打卡入口与非法路线；选图取消/上传失败/重启恢复；地图拒绝定位/规划失败/标记联动。
尚无微信工具或真机证据的项不得填通过。
