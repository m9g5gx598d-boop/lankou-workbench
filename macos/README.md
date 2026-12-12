# Lankou-工作台 · 原生 Mac 版

这是现有 SwiftUI 版 Lankou-工作台的打包源码。原版开场、页面和操作流程随应用保留。发行版使用独立的本机数据目录，每位使用者自行配置 Agent 和服务。

## 系统

macOS 14 或更新版本。应用和内置 Node.js 运行时以 Universal 形式构建，包含 Apple 芯片和 Intel 版本。Windows 需要为该系统单独移植 SwiftUI 界面及 macOS 专用功能。

## 构建

安装 Apple Command Line Tools。准备经官方校验的 Node.js macOS arm64、x64 运行时和 Node.js 的 LICENSE，然后运行：

```sh
./build-mac.sh /path/to/node-arm64 /path/to/node-x64 /path/to/node-LICENSE
```

构建结果位于 `dist`。本地构建使用临时签名，对外分发时可以用开发者证书签名和公证。API 与 CLI 账号由每位使用者自行配置。桌面宠物、微信桥接及原生会话的可用性取决于本机授权和接入情况。

源码采用 MIT 许可。Lankou Studio 名称和标志保留品牌权利。Node.js 和第三方工具适用各自的许可。
