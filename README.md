# Lankou-工作台

一个本地 AI 团队工作台。给总控下达任务，按工作间保存记录，由大脑把任务拆给配置好的员工。代码开放，工作台可免费使用。模型 API 和厂商订阅由各服务方计费。

## 安装包

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| macOS 14 及以上 | `Lankou-Workbench-macOS-Universal.dmg` | 原生 SwiftUI 版，支持 Apple 芯片和 Intel。内置运行时，界面和已有功能沿用原版。 |
| Windows x64 | `Lankou-Workbench-0.1.0-Windows-x64-Setup.exe` | 初版 Windows 移植预览。后续版本见 Releases。 |

Windows 工作台使用与原版相同的开场素材、像素办公室与角色画面。选择员工后，侧栏显示该员工的本地项目及任务。已支持读取本机 Codex、Google Antigravity 和 WorkBuddy Code 的会话索引，原生会话以标题和摘要预览。原生数据留在本机，跨电脑传输需要单独迁移。

小助理中点击「配置微信」可直接弹出二维码。若本机无桥接组件，应用会从 cc-connect 的公开发行页下载并校验固定版本。接收微信消息或发送测试提醒需要先完成扫码，并给小助理发送第一条消息。工作台内置技能列表和 GitHub 说明预览。实际技能安装沿用本机 Codex 技能安装器和 SkillScan。

安装包使用临时签名或无发布者签名。第三方分发可另行配置 Apple 开发者公证和 Windows 代码签名。

## 从源码运行与构建

- 原生 Mac 源码在 [macos](macos/README.md)。
- Windows 源码位于仓库根目录。安装 Node.js 22 及以上版本，运行 `npm ci`、`npm start`。在 Windows 上运行 `npm test` 和 `npm run dist:win` 可测试并生成安装器。
- GitHub Actions 配置会在 macOS 和 Windows 运行器分别打包，产物显示在对应运行记录的 Artifacts 中。

初次运行在 Agent 设置里填写模型信息并测试连接。API 使用自己的地址和密钥；本机 CLI 需先安装并授权。Windows 中填真实可执行文件 `.exe` 的绝对路径，通用 CLI 用标准输入接收任务、用标准输出返回结果。Codex 内置连接使用只读沙盒。

## 本地数据

所有任务、配置和密钥保存在用户自己的本地应用数据目录。源码仓库和安装包不包含原开发机器的密钥、任务、微信二维码或登录数据。API 密钥当前由本机服务从应用配置文件读取，请妥善处理配置备份。

## 许可

项目代码采用 [MIT 许可证](LICENSE)。Lankou Studio 名称及标志保留品牌权利。各模型和第三方工具遵循各自的许可。
