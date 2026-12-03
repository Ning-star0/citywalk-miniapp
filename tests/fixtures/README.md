# 固定测试样例

citywalk.xml是人工固定的3点/2条draft路线样例，专供单元测试；85/70分钟等断言只属于这个样例。
catalog.json从该XML生成，供Node单元测试使用；Python用例会检查两者一致。

修改样例后在仓库根目录运行：
```sh
python3 scripts/build_catalog.py --xml tests/fixtures/citywalk.xml --outdir tests/fixtures
npm run check
```

业务数据仍在data/source/citywalk.xml，由npm run data:check执行真实XSD、业务约束和生成物一致性校验；tests/dataset.test.cjs检查它与客户端数据服务的接入。
Python契约测试每次重新解析固定XML；Node服务/页面测试每次替换为固定目录并在结束后恢复原目录。
业务数据可以增加路线、填写profile/photoTags或改变核验状态，不应因此改动固定样例断言。
新增负向用例应明确构造错误条件，不能仅假定某条业务记录没有来源、坐标或可选字段。
