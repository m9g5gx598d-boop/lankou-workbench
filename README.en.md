# Lankou Workbench

[简体中文](README.md) · **English**

**A desktop app for managing your AI team, projects, and task progress.**

Send a request to the supervisor in the chat center. It breaks down the work and assigns subtasks based on each agent's role. Follow progress and find deliverables from the same app, or click a character or envelope in the Pixel Office for details.

[Download for macOS](https://github.com/m9g5gx598d-boop/lankou-workbench/releases/download/v0.1.4/Lankou-Workbench-0.1.4-macOS-Universal.dmg) · [Download for Windows x64](https://github.com/m9g5gx598d-boop/lankou-workbench/releases/download/v0.1.4/Lankou-Workbench-0.1.4-Windows-x64-Setup.exe) · [Release notes](docs/releases/v0.1.4.en.md)

![Pixel Office in the native macOS app, with the agent team on the left and workstations and lounge areas on the right](docs/images/macos-pixel-office.jpg)

*Screenshots show the native macOS app. The task assignment screenshot uses demo data.*

## First launch

1. Name your first local workspace. The community edition has a separate profile and leaves previous profiles in place.
2. Opt into local CLI access if you already have Codex installed and signed in. For an API connection, right-click the Brain after setup. Choose API, enter your own endpoint, model ID and key, test and save.
3. Choose whether to add five agent templates. Access to local project history, session summaries and external schedules is off by default.
4. Configure your agents. For phone alerts, open Assistant, follow the installation prompts and scan your own WeChat code. Message the assistant before testing notifications.

### Optional GitHub sign-in

Open Skill Center to search and preview public skills as a guest. Choose **登录 GitHub** to use a signed-in GitHub CLI or a personal access token limited to public repositories. No write permission is needed. The workbench keeps the connection in memory for this session. Disconnecting returns to guest mode and leaves the CLI signed in.

## Core features

| Feature | What you can do |
| --- | --- |
| Task planning and assignment | Send requests from one chat, assign subtasks by role, and review status and results in the supervisor view. The supervisor can use your signed-in Codex CLI. |
| Configurable agents | Set an agent's personality, responsibilities, and expected deliverables. Connect Codex, Google Antigravity, WorkBuddy Code, Gemini, Doubao, or your own agent through a local CLI or a compatible API. |
| Workspaces and task history | Browse agents, workspaces, and tasks. Right-click agents or workspaces to manage them. The app can read local session indexes and summaries from Codex, Google Antigravity, and WorkBuddy Code. |
| Pixel Office | See agents collect tasks and return to their desks. Click an envelope for progress. Idle agents move around the office, and enabled zodiac pets can appear there too. |
| WeChat assistant | Open the QR code in the app to pair your personal WeChat account. Once paired and connected to the bridge, the app can send task completion alerts. |
| Skills and daily tools | Search GitHub for skills, preview `SKILL.md`, schedule tasks, and filter output files by agent. Skill installation uses your local Codex skill installer and SkillScan. |

### One request, multiple assignments

For example, ask for next week's branded short-video plan and a set of project deliverables. The supervisor can split topic research and script preparation into two assignments and give them to agents with the right roles.

![Supervisor view in the native macOS app showing a short-video plan and two subtasks](docs/images/macos-task-dispatch.png)

### Add an agent

Select **添加 Agent** (Add Agent) in the sidebar, pick a provider or choose the custom option, and configure an API or local CLI. Then enter the agent's responsibilities and expected deliverables. Right-click an existing agent in the sidebar to open its settings.

![Provider list and custom agent configuration in the native macOS app](docs/images/macos-add-agent.jpg)

### Connect WeChat

Open **小助理** (Assistant) in the sidebar and follow the prompts to set up the bridge. Pair using the QR code in WeChat, then message the assistant before sending a test alert from the workbench.

![WeChat setup before pairing in the native macOS app](docs/images/macos-wechat.jpg)

*The screenshot shows the native macOS app before pairing with demonstration data. Generate your own pairing code from your copy of the app.*

## Install

| Platform | Download | Instructions |
| --- | --- | --- |
| macOS 14 or later | [Universal DMG](https://github.com/m9g5gx598d-boop/lankou-workbench/releases/download/v0.1.4/Lankou-Workbench-0.1.4-macOS-Universal.dmg) | Native SwiftUI app for Apple silicon and Intel. Open the DMG and drag the app into Applications. |
| Windows x64 | [Installer](https://github.com/m9g5gx598d-boop/lankou-workbench/releases/download/v0.1.4/Lankou-Workbench-0.1.4-Windows-x64-Setup.exe) | Run the EXE. Installation, right-click menus, project navigation, the WeChat QR dialog, and Pixel Office task assignment were exercised on a Windows test machine. |

This is a pre-release. The Windows installer is unsigned and the macOS installer is not notarized. Model providers may require their own accounts, subscriptions, or API keys and set their own fees.

On Windows, if the WeChat bridge is missing, the app downloads and verifies a pinned version of cc-connect. After scanning and confirming the QR code, send the assistant a message in WeChat before sending a test alert from the workbench. Projects and task history are stored locally. Moving them to another computer requires a separate migration.

## Source and data

- See [macos](macos/README.md) for the native Mac source and build instructions.
- The Windows source is in the repository root. With Node.js 24, run `npm ci` and `npm start`, or run `npm run dist:win` to build the installer.
- Build records and test results are available in [GitHub Actions](https://github.com/m9g5gx598d-boop/lankou-workbench/actions).
- Tasks, project settings, and credentials are stored on your computer. The public repository and installers contain no personal task history, WeChat sign-in data, or API keys.

The code uses the [MIT license](LICENSE). Rights to the Lankou Studio name and logo are reserved. Third-party models and tools have their own licenses.
