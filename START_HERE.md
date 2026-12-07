# 团队从这里开始

v0.4按39项功能清单组织，E主流程已接入本机记录。数据PR与平台验收仍待完成，不能作为正式发布版本。

## 最新职责
- A：组长、需求、进度、业务验收。
- B：数据整理和核验。
- C：只负责地图，包括地图页、标记、导航和地图异常处理。
- D：只负责设计，包括原型、视觉规范、素材与视觉走查；不承担组件或页面编码。
- E：整体架构、数据契约、公共服务与技术集成，并统筹非地图功能开发。
- F：测试、文档统稿、演示和汇报。

Ning-star0对应E架构负责人，不是A组长。所有任务以本表和各角色任务卡为准。

## 开工
1. 运行npm run check，读docs/interfaces.md。
2. 到docs/modules/A.md至F.md阅读自己的任务卡。
3. 从已确认的框架基线建立个人分支，按文件边界填充模块，交E技术审阅、A业务验收。

## 填哪里
|角色|主要位置|
|---|---|
|A|docs/requirements.md、docs/evidence/|
|B|data/source/citywalk.xml、docs/data-review.md|
|C|pages/map/、services/map.js、地图专用素材|
|D|docs/design.md、原型和视觉素材，不修改业务代码|
|E|contracts/、公共services/、五个非地图业务pages、components/、styles/、features/|
|F|tests/、docs/test-plan.md、实际验收证据|

代码目录相对miniprogram。D交设计规范，E实现通用样式和组件；C实现地图模块外观并遵守D的规范。
七步主流程：首页→筛选→详情→地图→收藏→打卡→我的记录。
本机打卡只有存储成功才返回OK；导航为选做，未实现时仍返回NOT_IMPLEMENTED；在线更新已有真实HTTPS实现。

## 运行
微信开发者工具导入仓库根目录，项目已配置AppID `wx768aee6d63f8f3f8`。三类合法域名已保存；加入成员权限、开启域名校验并按[账号接入说明](docs/wechat-account.md)复测。Node.js 20+、Python 3.10+和xmllint用于检查，无npm第三方依赖。
本AppID与新联调版尚待微信工具及真机验证。C负责地图平台接入，E审阅架构，F组织验证。

## 按表格开工
先查[39项功能映射](docs/feature-matrix.md)，再查[可直接填写的XML扩展](docs/data-profile.md)。
共六类页面：首页、列表、详情、地图、打卡、个人中心。打卡与进度现已本机持久化，照片上传/分享卡片已有实现，微信工具/真机待F验证。
每人至少3次有意义的commit、至少1个合并PR；分支保护是否生效由A/仓库管理员核实。

## 本轮范围优先级

按用户最新要求，无需实地走查或现场照片；B做线上资料/坐标复核，C先交地图路线和点位顺序标记。导航/定位/规划/POI等选做；39项为跟踪编号。详见docs/requirements.md，旧任务中“至少12已核验/全核验路线/现场走查”不再是课堂地图演示门槛。
