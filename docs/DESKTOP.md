# Windows 与 SteamPipe 准备

## 本地运行

从 GitHub 发行页下载 `Silent-Cosmos-3.2.0-win64.zip`，完整解压后运行 `SilentCosmos.exe`。目标环境为 Windows 10/11 x64、.NET Framework 4.x、Microsoft Edge 与 WebGL 2。程序未做代码签名。关闭专用窗口即可退出。若已有游戏实例占用 4187，先退出旧窗口。

启动器只在 127.0.0.1 的 4187 端口读取随包发布的 dist 文件。持久配置目录为 `%LOCALAPPDATA%\SilentCosmos\Profile`。桌面版用独立的浏览器配置，网页旧档继续从原地址打开。升级时保留配置目录。桌面版没有接入 Steam 云存档。

标准手柄使用方向键循环选择可操作项、A 确认、B 或菜单键返回，X 打开态势，Y 打开议会。拖线、滚轮缩放和数值输入仍建议使用键鼠。此版本属于部分手柄支持。

## 构建

在 Windows 运行以下命令。打包脚本用 Windows 自带框架编译器生成 x64 启动器。每次使用独立的内容目录，避免混入过期文件。打包前运行启动器自检，逐个请求本地资源并比对长度。

```sh
npm ci
npm run check
npm test
npm run build
npm run package:win
```

## 平台交付边界

使用已分配的数字 AppID 和 DepotID 作为最后两个参数，执行 `npm run package:win -- APP_ID DEPOT_ID`，将占位符替换为实际编号。脚本在输出的 content 同级目录生成 app_build.vdf。启动项为 Windows 64 位的 `SilentCosmos.exe`。模板只映射 content，不包含仓库、用户配置或签名密钥。

依据 [Valve 的 SteamPipe 构建说明](https://partner.steamgames.com/doc/sdk/uploading)，模板默认启用 `Preview`，用于检查构建日志和文件清单。模板没有设置上线分支。本仓库不包含平台凭据或 Steamworks SDK。生成模板并不等于已执行平台构建。

正式发行前还需用合作伙伴账号和实际编号验证清单，完成私测分支安装、卸载与跨版本存档验证，实测实体手柄与 Steam 覆盖层，完成商店素材、签名、权限及平台审核。当前没有 Steam 成就、云存档或商店发行记录。
