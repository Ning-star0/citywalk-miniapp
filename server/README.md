# Citywalk轻量HTTP服务

公开前缀：`https://me.aurorastar.cn/citywalk/api/v1`。Python 3.10+、Pillow、SQLite；不依赖海量数据平台。只代理该路径，现有首页与`/shiguang/poems.json`保留。地图规划/POI接口由C补齐，当前未提供。

|方法与路径|行为|
|---|---|
|GET /health|Result，检查进程响应|
|GET /catalog|原始Catalog JSON，SHA-256 ETag，支持If-None-Match/304|
|POST /session|动态匿名设备凭证，201 Result.data.token；不代表微信登录身份|
|POST /photos|Bearer授权；multipart三个字段file/routeId/pointId；201 Result.data含photoId/mimeType/width/height/createdAt|
|GET /photos/:photoId|仅原设备凭证可读，JPEG二进制，不返回公开照片URL|
|DELETE /photos/:photoId|仅原设备凭证可删；成功200 Result；不存在404|

照片仅接受实际可解码JPEG/PNG，原文件≤5MB、像素≤1600万，转正方向、长边压至2400、重新编码并清除EXIF。每设备32MB，全局256MB，满额507；单进程同时处理一张图片；每IP每分钟最多6次签发、每设备每分钟12次上传。鉴权失败401，跨设备/不存在404，无效文件415，超限413，存储异常503。凭证仅保存在设备本机，数据库保存摘要；清除设备缓存后无法找回旧照片，不支持跨设备同步。

上传成功但本机记录保存失败时客户端尝试回收文件；删除任务先持久化，断网后回到打卡页继续清理。若设备凭证和任务都丢失，文件可能保留至维护者清理；磁盘有总量上限。照片与私有凭证不得放入Git/XML/公共静态目录，不记录授权头和请求正文。

## 本地运行与测试

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r server/requirements.txt
python server/app.py --data-dir /tmp/citywalk-private --catalog data/generated/catalog.json
npm run check
```

API默认只监听127.0.0.1:8793。`tests/test_server.py`在临时端口/临时SQLite上执行真实HTTP，验证ETag、multipart、图像重编码、访问隔离、删除、超限与限流。客户端测试使用wx替身，不能代替微信开发者工具或真机验收。

## 已选服务器的部署

把包含server/和data/generated/catalog.json的发布目录传到服务器暂存目录，以root执行`bash server/deploy.sh 暂存目录`。脚本创建独立citywalk系统用户、/opt/citywalk虚拟环境与版本目录、/var/lib/citywalk私有数据；systemd只允许写该数据目录，内存上限256MB。只添加专用Nginx location，先备份再nginx -t，再平滑reload；失败恢复站点配置和已有目录版本。保留控制台中输出的备份路径。精简Ubuntu缺ensurepip时从PyPI元数据校验pip 25.3轮子的SHA-256后引导venv，不升级系统Python；首次部署需能访问PyPI下载pip/Pillow。

目录更新：先由XML生成并通过`npm run check`，再以原子替换方式发布`/var/lib/citywalk/catalog.json`；不编辑派生JSON绕过XML。客户端校验完整数据后先缓存、再替换索引，失败沿用旧数据；冷启动恢复合法缓存。datasetVersion为不透明标识，同日修订由ETag区分，旧updatedAt不接受。

微信后台须将me.aurorastar.cn分别加入request、uploadFile、downloadFile合法域名，完善定位/选图/相册保存等隐私与权限声明。服务器上线不等于小程序已发布；真实AppID、开发者工具编译、权限拒绝、图片预览/Canvas导出/微信分享及真机流程由F留证验收。
