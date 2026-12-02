# 团队协作

先读START_HERE.md和docs/interfaces.md。
A是组织组长；C（Ning-star0）是技术负责人。各成员用自己的GitHub账号认领任务，不冒名提交。

## 工作流
```sh
git switch main
git pull --ff-only
git switch -c feat/E01-route-pages
npm run check
git add <自己的文件>
git commit -m "feat(E01): 完善路线列表"
git push -u origin feat/E01-route-pages
```
随后创建PR，关联对应Issue，由C做技术审阅，A确认业务范围。
从框架分支抢先开工时，必须先与C约定基线，避免框架未合并导致重复实现。

## 文件边界
B改XML及核验记录；C改contracts/services/map/update；D改styles/components；
E改四个业务pages/checkins；F改tests和验收材料；A改需求和会议/验收记录。
跨目录变化先在Issue说明。D改页面视觉时，应先交原型/组件，再与E约定小PR，避免同时重写同个WXML。

## 合并门槛
npm run check通过。XML变化先npm run data:build，生成物与源文件一起提交。
页面变化附微信工具验证；平台权限/API需要真机验证。
每个stub实现补上测试，不能把NOT_IMPLEMENTED换成假成功。
默认不直接push main，分支保护是否生效以实际GitHub设置为准。

## 配置
不提交密钥、地图Key、AppSecret、.env或project.private.config.json。
本机AppID由各成员在工具中配置。仓库保持touristappid。
协作分支与PR不得包含无关课程资料或API实验原始记录。
