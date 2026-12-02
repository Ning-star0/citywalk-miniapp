# 39项功能所需的数据扩展

本版为schemaVersion=1的可选扩展，XML/XSD、构建器、客户端校验与索引已支持。原有XML可不填profile/photoTags。
profile缺省输出null；photoTags缺省输出[]。没有调查结果就省略字段，不补虚构数据。
这份文档是填表契约；路线卡片、首页六宫格等页面仍需按功能清单接入这些字段。

## 字段
|XML位置|JSON位置|规则/用途|
|---|---|---|
|route/profile/area|route.profile.area|片区，与商圈分别维护；供F1.1/F2.2使用。六个名称由B整理、A确认|
|route/profile/businessDistrict|route.profile.businessDistrict|商圈，供F2.5。原district历史上是商圈，保留兼容，不自动当作片区|
|route/profile/cover|route.profile.cover|随包图片路径或HTTPS图片地址；来源和使用权由B记录，D定图，E接缺图状态|
|route/profile/difficulty|route.profile.difficulty|easy/medium/hard；显示为轻松/适中/较难，由B说明判定依据|
|route/profile/bestTime|route.profile.bestTime|建议时段文本，不能表示实时开放承诺|
|route/profile/audiences/audience|route.profile.audiences[]|最多8个人群标签；不因标注亲子就自动承诺无障碍或安全性|
|route/profile/themes/theme|route.profile.themes[]|饮食、观光、夜景、亲子、文艺、滨河，最多6项且不重复|
|route/profile/startPointRef|route.profile.startPointId|可选真实起点，如地铁站某出口；必须引用points内已有点位。verified路线不可引用draft起点|
|point/photoTags/tag|point.photoTags[]|最多8个拍照任务描述，供F3.6/F5.1。外部表的photo_tag映射到此数组|

profile内按上表顺序书写；profile放在route的notice、可选sources之后。
photoTags放在point的notice、可选sources之后。单个字符串非空且≤2000字符。
Point的category/description分别提供类型与介绍；停留时间仍由每条route.stop维护，避免共用点位时互相覆盖。
profile中的可选文本缺省为null，audiences/themes缺省为[]。缺难度不当作easy，排序放最后。

## 结构示例
以下只演示结构，文字、难度和标签不能直接作为真实调查结果。
```xml
<!-- 插到已有route末尾；原name/district/metroStation等字段仍必填 -->
<profile>
  <area>待调查片区</area>
  <businessDistrict>待调查商圈</businessDistrict>
  <difficulty>easy</difficulty>
  <bestTime>待调查建议时段</bestTime>
  <audiences><audience>待调查适合人群</audience></audiences>
  <themes><theme>观光</theme><theme>文艺</theme></themes>
  <startPointRef>gyp_001</startPointRef>
</profile>
```
```xml
<!-- 插到已有point末尾；内容由B实际调查 -->
<photoTags><tag>拍摄一处有代表性的街巷细节</tag></photoTags>
```

## 索引调用
```js
catalog.list({area:'片区名',businessDistrict:'商圈名',theme:'夜景',
  metroStation:'站名',maxMinutes:120,sortBy:'duration',includeDrafts:false});
catalog.facets(); // 新增areas和businessDistricts；旧districts仍保留兼容
```
所有条件取交集。sortBy支持distance（路线长度）、duration（总耗时）、difficulty（easy→hard），均升序；相等按ID排序。
未给sortBy时保留原顺序。距离排序不是“离我最近”，附近推荐还需要C的定位结果和坐标。
主题优先使用非空profile.themes，旧数据回退tags；B补齐主题后不要继续依赖自由标签做六类统计。

## 照片与服务器
XML只存公共路线/任务，不存用户照片、登录凭据或打卡记录。
照片上传、步行规划和外部POI为后续服务器接口，当前仓库没有这些服务，不表示me.aurorastar.cn已部署。
照片上传完成后用不透明photoId关联记录，不能把临时本机路径当成已上传照片URL。
E定义服务端鉴权、大小/类型限制与持久化；C只调用地图适配，服务端地图密钥不写进小程序或XML。
