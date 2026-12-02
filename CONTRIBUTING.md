# 团队协作
先读START_HERE.md和docs/interfaces.md。A是组长，E（Ning-star0）负责整体架构和技术审阅。

## 工作流
```sh
git switch main
git pull --ff-only
git switch -c feat/C01-map-view
npm run check
git add <自己的文件>
git commit -m "feat(C01): 地图页展示"
git push -u origin feat/C01-map-view
```
从未合并框架分支开工前先与E约定基线。PR关联任务，由E技术审阅、A业务验收。

## 文件边界
B维护XML和证据；C只改地图页、地图服务及地图专用素材；D交原型和设计文档，不写组件/页面代码。
E维护架构、公共服务与非地图代码实现；F组织测试和验收材料；A维护需求与组织记录。
跨模块接口变更先提Issue请E审核。D向C/E交设计规范，由C/E实现。

## 门槛
代码/数据变更须npm run check通过；XML变更运行npm run data:build并一起提交生成物。
stub只有真实实现并验证后才能改成OK；平台能力需微信工具/真机验证。
不直接push main，保护规则以实际GitHub设置为准。
不要提交密钥、AppSecret、本机私有配置或无关实验材料。
