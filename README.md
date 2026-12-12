# Lankou-工作台

**简体中文** · [English](README.en.md)

**一个桌面应用，管理你的 AI 员工、项目和任务进度。**

在对话中心给「大脑」下达任务，大脑根据员工职责拆解并派单。你可以在同一个窗口查看各员工的任务、进度和产出，也可以在像素办公室里点击人物或信封查看详情。

[下载 macOS 版](https://github.com/m9g5gx598d-boop/lankou-workbench/releases/download/v0.1.4/Lankou-Workbench-0.1.4-macOS-Universal.dmg) · [下载 Windows x64 版](https://github.com/m9g5gx598d-boop/lankou-workbench/releases/download/v0.1.4/Lankou-Workbench-0.1.4-Windows-x64-Setup.exe) · [查看发布说明](https://github.com/m9g5gx598d-boop/lankou-workbench/releases/tag/v0.1.4)

![macOS 原生端的像素办公室，左侧是 Agent 团队，右侧是角色、工位和休息区](docs/images/macos-pixel-office.jpg)

*本文图片来自 macOS 原生端。派单截图使用演示任务。*

## 全新配置 · 首次使用

1. 安装后输入自己的工作间名称。新版使用独立数据目录，旧版项目和设置不会自动迁移。
2. 如果已安装并登录 Codex CLI，可以勾选使用本机 CLI。使用 API 时，进入工作台后右键「大脑」打开设置，选择 API，填写完整接口地址、模型 ID 和自己的密钥，测试后保存。
3. 按需添加员工模板。默认只有未配置的大脑，默认关闭外部项目、会话摘要和定时任务同步。
4. 进入工作台，添加员工并配置连接。需要手机提醒时，打开「小助理」，按提示安装组件、配置微信并扫码。给小助理发一条消息，再测试通知。

### GitHub 登录可选

进入「技能中心」即可搜索和查看公开技能。需要登录时，点击「登录 GitHub」，连接本机已登录的 GitHub CLI，或使用仅限公开仓库的个人访问令牌，无需写入权限。工作台只在本次运行期间保留连接。点击「断开」可回到游客模式，电脑上的 GitHub CLI 仍保持登录。

## 核心功能

| 功能 | 你可以做什么 |
| --- | --- |
| 大脑拆解和派单 | 从一个对话入口下任务，按各 Agent 的职责分派子任务，在总控查看进度和结果。大脑可以使用已登录的 Codex CLI。 |
| 自定义 AI 员工 | 设置员工的人格、擅长任务和交付要求。通过本机 CLI 或兼容 API 接入 Codex、Google Antigravity、WorkBuddy Code、Gemini、豆包等，也可以自定义添加。 |
| 工作间和任务留痕 | 按「员工 → 工作间 → 任务」查看记录，右键管理员工或工作间。支持读取本机 Codex、Google Antigravity 和 WorkBuddy Code 的原生会话索引与摘要。 |
| 像素办公室 | 看员工走去领任务、回工位开工，点信封查看进度。空闲角色会在办公室活动，启用的生肖桌宠也可出现在办公室。 |
| 微信小助理 | 在应用内打开扫码绑定。绑定并启动桥接后，可将任务完成提醒发到个人微信。 |
| 技能和日常工作 | 搜索 GitHub 技能、查看 `SKILL.md`、配置定时任务，并在右侧面板按员工筛选产出文件。技能安装沿用本机 Codex 安装器和 SkillScan。 |

### 从一句指令到分工

示例指令是「做一份下周品牌短视频计划，并整理成项目交付物」。大脑会把选题调研和脚本整理拆成子任务，分别分派给合适的员工。

![macOS 原生端的大脑总控展示短视频计划及两条子任务](docs/images/macos-task-dispatch.png)

### 添加一个员工

点击侧栏「添加 Agent」，选择厂商或「自定义添加」，设置 API 或本机 CLI，再填入该员工的职责与交付要求。已有员工可在侧栏右键进入设置。

![macOS 原生端添加 Agent 的厂商列表和自定义配置表单](docs/images/macos-add-agent.jpg)

### 连接微信

打开侧栏「小助理」，按页面提示完成桥接配置后，用手机微信扫码绑定。绑定后先给小助理发送一条消息，再回到工作台发送测试提醒。

![Mac 原生端小助理页面，显示未绑定时的微信配置入口](docs/images/macos-wechat.jpg)

*截图展示 Mac 原生端未绑定的演示界面。扫码二维码由每位使用者在自己的工作台生成。*

## 系统与安装

| 平台 | 下载 | 说明 |
| --- | --- | --- |
| macOS 14 及以上 | [通用 DMG](https://github.com/m9g5gx598d-boop/lankou-workbench/releases/download/v0.1.4/Lankou-Workbench-0.1.4-macOS-Universal.dmg) | SwiftUI 原生版，支持 Apple 芯片和 Intel。打开 DMG 后将应用拖到「应用程序」。 |
| Windows x64 | [安装程序](https://github.com/m9g5gx598d-boop/lankou-workbench/releases/download/v0.1.4/Lankou-Workbench-0.1.4-Windows-x64-Setup.exe) | 运行 EXE 安装。已在 Windows 测试机实际安装并验证右键菜单、项目导航、扫码弹窗与办公室派单。 |

当前版本是预发布。Windows 安装包未做代码签名，macOS 安装包未做 Apple 公证。连接模型需要自己的账号、订阅或 API 密钥，费用由相应厂商决定。

在 Windows 上首次配置微信时，如找不到桥接组件，工作台会下载并校验固定版本的 cc-connect。扫码确认后，先在微信给小助理发一条消息，再从工作台发送测试提醒。项目和历史保存在本机，跨电脑迁移需要单独处理。

## 源码与数据

- Mac 原生源码与构建说明在 [macos](macos/README.md)。
- Windows 版源码在仓库根目录。使用 Node.js 24 执行 `npm ci`、`npm start`，或用 `npm run dist:win` 打包。
- [GitHub Actions](https://github.com/m9g5gx598d-boop/lankou-workbench/actions) 提供构建记录与测试结果。
- 任务、项目配置和凭据存放在本机。公开仓库和安装包不包含个人任务历史、微信登录信息或 API 密钥。

代码采用 [MIT 许可证](LICENSE)。Lankou Studio 名称和标志保留品牌权利。各第三方模型和工具遵循其各自的许可。
