# 部署边界
当前数据分支是团队框架基线，未替换现有诗词数据。
本数据分支 catalogUrl 为空；E 联调版已接入 `https://me.aurorastar.cn/citywalk/api/v1`，在线更新入口为 features/update/index.js，含离线恢复与失败回退。
微信后台已配置 AppID `wx768aee6d63f8f3f8`，request / uploadFile / downloadFile 三类合法域名均为 `https://me.aurorastar.cn`（2026-12-07 管理员扫码核对）。联调入口为 PR #18 的 `preview/e-pr7-pr9`。
平台门禁仍待 F 确认微信成员权限/功能隐私声明，并在同 AppID、开启域名校验时完成真机复测；配置完成不等于平台验收通过。
正式JSON必须通过发布检查，部署前还需完成完整路线核验；main 尚未合并，小程序尚未正式发布。
