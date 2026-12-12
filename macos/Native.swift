import SwiftUI
import SceneKit
import AppKit
import WebKit
import AVKit
import UniformTypeIdentifiers

struct Job: Decodable, Identifiable {
    let id: String
    let project: String
    let prompt: String
    let agent: String
    let agentId: String?
    let nativeSession: String?
    let status: String
    let progress: String
    let result: String?
    let parent: String?
}

struct Agent: Codable, Identifiable, Equatable {
    var id = ""
    var name = ""
    var kind = "api"
    var model = ""
    var endpoint = ""
    var executable = ""
    var duties = ""
    var delivery = ""
    var persona = ""
    var workflow = ""
    var routing = ""
    var logo: String? = nil
    var ready = false
    var hasKey = false
}

struct AgentTemplate: Identifiable {
    let id: String
    let name: String
    let subtitle: String
    let kind: String
    let logo: String
    let model: String
    let endpoint: String
    let executable: String
    let persona: String
    let duties: String
    let delivery: String
}

enum AgentCatalog {
    static let custom = AgentTemplate(id: "custom", name: "自定义 Agent", subtitle: "填写自己的接口或本机命令",
        kind: "api", logo: "", model: "", endpoint: "", executable: "", persona: "", duties: "", delivery: "")

    static func connection(for template: AgentTemplate, api: Bool) -> AgentTemplate? {
        if (template.kind == "api") == api { return template }
        if !api, ["claude", "gemini"].contains(template.id) {
            let command = template.id
            let home = FileManager.default.homeDirectoryForCurrentUser.path
            let candidates = ["\(home)/.local/bin/\(command)", "/opt/homebrew/bin/\(command)", "/usr/local/bin/\(command)"]
            let executable = candidates.first(where: FileManager.default.isExecutableFile(atPath:)) ?? ""
            return AgentTemplate(id: command + "-cli", name: command == "claude" ? "Claude Code" : "Gemini CLI",
                                 subtitle: "", kind: command + "-cli", logo: template.logo, model: "",
                                 endpoint: "", executable: executable, persona: template.persona,
                                 duties: template.duties, delivery: template.delivery)
        }
        let paired: [String: String] = [
            "chatgpt": "codex-cli", "codex-cli": "chatgpt", "agy-cli": "gemini",
            "yuanbao": "workbuddy-cli", "workbuddy-cli": "yuanbao"
        ]
        return templates.first { $0.id == paired[template.id] }
    }

    static let templates: [AgentTemplate] = [
        AgentTemplate(id: "deepseek", name: "DeepSeek", subtitle: "深度求索 · 高性价比推理与代码", kind: "api", logo: "deepseek", model: "deepseek-chat", endpoint: "https://api.deepseek.com/v1/chat/completions", executable: "", persona: "逻辑严密、直击要害的中文技术与分析专家。", duties: "复杂推理、代码生成、长文分析与技术方案。", delivery: "结构化方案、代码或分析结论。"),
        AgentTemplate(id: "chatgpt", name: "ChatGPT / OpenAI", subtitle: "OpenAI GPT 系列通用智能体", kind: "api", logo: "chatgpt", model: "gpt-4o", endpoint: "https://api.openai.com/v1/chat/completions", executable: "", persona: "全能、高效、结构化表达的通用助手。", duties: "方案策划、跨领域问答、代码与文档撰写。", delivery: "清晰的方案、文档或代码。"),
        AgentTemplate(id: "claude", name: "Claude", subtitle: "Anthropic · 长文本与精细写作/编程", kind: "api", logo: "claude", model: "claude-sonnet-4-20250514", endpoint: "", executable: "", persona: "细致克制、注重代码品味与文字质感的协作者。", duties: "长文档审阅、高质量代码重构、细腻文案。", delivery: "高质量代码改动或审校文本。"),
        AgentTemplate(id: "gemini", name: "Gemini", subtitle: "Google · 多模态与长上下文分析", kind: "api", logo: "gemini", model: "gemini-2.5-pro", endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", executable: "", persona: "视野开阔、擅长整合庞杂资料的研究型顾问。", duties: "资料综合分析、多角度对比与技术调研。", delivery: "调研摘要与结构化对比表。"),
        AgentTemplate(id: "doubao", name: "豆包 Doubao", subtitle: "字节火山方舟 · 中文网感与短视频", kind: "api", logo: "doubao", model: "", endpoint: "https://ark.cn-beijing.volces.com/api/v3/chat/completions", executable: "", persona: "懂中文传播与内容节奏的创意文案顾问。", duties: "中文选题、短视频口播稿、内容提炼与改写。", delivery: "可直接使用的口播稿或文案。"),
        AgentTemplate(id: "kimi", name: "Kimi", subtitle: "月之暗面 · 超长上下文文档处理", kind: "api", logo: "kimi", model: "moonshot-v1-32k", endpoint: "https://api.moonshot.cn/v1/chat/completions", executable: "", persona: "耐心细致的长文档阅读与提炼专家。", duties: "长报告总结、合同/资料梳理、信息抽取。", delivery: "要点提炼清单与结构化纪要。"),
        AgentTemplate(id: "qwen", name: "通义千问 Qwen", subtitle: "阿里云百炼 · 中文与工程均衡模型", kind: "api", logo: "qwen", model: "qwen-plus", endpoint: "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions", executable: "", persona: "稳健高效的中文业务与研发助手。", duties: "中文业务分析、表格数据处理与文案生成。", delivery: "业务分析结论或处理脚本。"),
        AgentTemplate(id: "yuanbao", name: "腾讯元宝", subtitle: "腾讯混元 · 中文办公与内容生态", kind: "api", logo: "yuanbao", model: "hunyuan-turbo", endpoint: "https://api.hunyuan.cloud.tencent.com/v1/chat/completions", executable: "", persona: "熟悉微信与企业办公场景的助理。", duties: "公众号/微信文案、会议纪要与办公文档。", delivery: "公众号成稿或办公简报。"),
        AgentTemplate(id: "grok", name: "Grok", subtitle: "xAI · 实时热点与锐利观点", kind: "api", logo: "grok", model: "grok-3", endpoint: "https://api.x.ai/v1/chat/completions", executable: "", persona: "直接犀利、紧跟前沿趋势的科技观察者。", duties: "热点点评、趋势洞察与创意头脑风暴。", delivery: "犀利观点清单与选题方向。"),
        AgentTemplate(id: "perplexity", name: "Perplexity", subtitle: "联网检索增强与事实核查", kind: "api", logo: "perplexity", model: "sonar-pro", endpoint: "https://api.perplexity.ai/chat/completions", executable: "", persona: "严谨求证、每条结论附带出处的调研员。", duties: "行业信息检索、竞品调研与事实核验。", delivery: "带来源依据的调研报告。"),
        AgentTemplate(id: "manus", name: "Manus", subtitle: "自主任务规划与交付型 Agent", kind: "api", logo: "manus", model: "", endpoint: "", executable: "", persona: "目标导向、自动拆解执行步骤的交付助手。", duties: "综合调研、多步任务编排与报告交付。", delivery: "完整执行成果与交付物。"),
        AgentTemplate(id: "cursor", name: "Cursor", subtitle: "AI 编程智能体接入", kind: "api", logo: "cursor", model: "", endpoint: "", executable: "", persona: "专注代码库理解与工程修改的编程搭档。", duties: "代码编写、Bug 修复与项目重构。", delivery: "代码补丁与测试说明。"),
        AgentTemplate(id: "copilot", name: "Copilot", subtitle: "GitHub / 微软协同开发助手", kind: "api", logo: "copilot", model: "gpt-4o", endpoint: "https://models.inference.ai.azure.com/chat/completions", executable: "", persona: "规范严谨的软件工程协作者。", duties: "代码审查、单元测试与 PR 摘要。", delivery: "审查意见与测试代码。"),
        AgentTemplate(id: "codex-cli", name: "Codex CLI", subtitle: "本机 OpenAI Codex 命令行", kind: "codex", logo: "chatgpt", model: "", endpoint: "", executable: "", persona: "务实严谨的本地工程师。", duties: "本机代码、脚本、数据处理与验证。", delivery: "脚本、改动摘要与运行结果。"),
        AgentTemplate(id: "agy-cli", name: "Google Antigravity", subtitle: "本机 Antigravity CLI 智能体", kind: "agy", logo: "gemini", model: "", endpoint: "", executable: "", persona: "架构师与质量审阅者。", duties: "软件项目分析、代码审阅与工程排错。", delivery: "工程方案与问题定位清单。"),
        AgentTemplate(id: "workbuddy-cli", name: "WorkBuddy Code", subtitle: "本机 WorkBuddy CLI 办公助理", kind: "codebuddy", logo: "workbuddy", model: "", endpoint: "", executable: "", persona: "高效可靠的办公与业务助理。", duties: "办公材料整理、业务文档与流程清单。", delivery: "办公文档或业务简报。")
    ]

    static func resolveLogoName(logo: String?, id: String, name: String) -> String? {
        if let logo, !logo.isEmpty { return logo }
        let hay = (id + " " + name).lowercased()
        if hay.contains("brain") || hay.contains("大脑") || hay.contains("lankou") { return "lankou" }
        if hay.contains("codex") || hay.contains("chatgpt") || hay.contains("openai") || hay.contains("gpt") { return "chatgpt" }
        if hay.contains("antigravity") || hay.contains("gemini") { return "gemini" }
        if hay.contains("claude") { return "claude" }
        if hay.contains("deepseek") { return "deepseek" }
        if hay.contains("doubao") || hay.contains("豆包") { return "doubao" }
        if hay.contains("workbuddy") { return "workbuddy" }
        if hay.contains("kimi") || hay.contains("moonshot") { return "kimi" }
        if hay.contains("qwen") || hay.contains("千问") || hay.contains("通义") { return "qwen" }
        if hay.contains("yuanbao") || hay.contains("元宝") { return "yuanbao" }
        if hay.contains("grok") { return "grok" }
        if hay.contains("perplexity") { return "perplexity" }
        if hay.contains("manus") { return "manus" }
        if hay.contains("cursor") { return "cursor" }
        if hay.contains("copilot") { return "copilot" }
        return nil
    }

    static func image(for name: String) -> NSImage? {
        if name == "lankou" {
            return Bundle.main.url(forResource: "LankouLogo", withExtension: "png").flatMap { NSImage(contentsOf: $0) }
        }
        return Bundle.main.url(forResource: name, withExtension: "png", subdirectory: "Logos").flatMap { NSImage(contentsOf: $0) }
    }
}

struct AgentLogoView: View {
    let logo: String?
    let id: String
    let name: String
    let fallbackIcon: String
    var size: CGFloat = 18

    var body: some View {
        if let key = AgentCatalog.resolveLogoName(logo: logo, id: id, name: name),
           let img = AgentCatalog.image(for: key) {
            Image(nsImage: img)
                .resizable()
                .scaledToFit()
                .frame(width: size, height: size)
                .clipShape(RoundedRectangle(cornerRadius: size * 0.24))
        } else {
            Image(systemName: fallbackIcon)
                .font(.system(size: size * 0.78))
                .foregroundStyle(LankouTheme.blue)
                .frame(width: size, height: size)
        }
    }
}

enum LankouTheme {
    static let bg = Color(red: 0x0b/255, green: 0x10/255, blue: 0x1b/255)
    static let side = Color(red: 0x0d/255, green: 0x16/255, blue: 0x26/255)
    static let panel = Color(red: 0x11/255, green: 0x1a/255, blue: 0x2b/255)
    static let tint = Color(red: 0x1a/255, green: 0x30/255, blue: 0x52/255)
    static let line = Color(red: 0x26/255, green: 0x38/255, blue: 0x54/255)
    static let ink = Color(red: 0xf1/255, green: 0xf6/255, blue: 0xff/255)
    static let muted = Color(red: 0xaa/255, green: 0xb9/255, blue: 0xd3/255)
    static let blue = Color(red: 0x9e/255, green: 0xc4/255, blue: 0xff/255)
    static let orbitCyan = Color(red: 0x7a/255, green: 0xe6/255, blue: 0xff/255)
    static let orbitViolet = Color(red: 0xba/255, green: 0xaa/255, blue: 0xff/255)
    static let accentBlue = Color(red: 0x49/255, green: 0x7b/255, blue: 0xff/255)
}

enum SplashMode: String, CaseIterable {
    case lankou = "lankou"
    case minimal = "minimal"
    case custom = "custom"
    case none = "none"

    var label: String {
        switch self {
        case .lankou: return "Lankou 量子门户（默认）"
        case .minimal: return "极简星环"
        case .custom: return "上传自定义（图片/GIF/视频/HTML）"
        case .none: return "关闭开场动画"
        }
    }
}

struct ThemePreset: Identifiable {
    let id: String
    let name: String
    let subtitle: String
    let bgHex: String
    let sideHex: String
    let panelHex: String
    let accentHex: String
    let isLight: Bool
}

@MainActor final class ThemeStore: ObservableObject {
    static let shared = ThemeStore()

    static let presets: [ThemePreset] = [
        ThemePreset(id: "lankou", name: "Lankou Studio", subtitle: "深空蓝量子工作台默认配色", bgHex: "#0b101b", sideHex: "#0d1626", panelHex: "#111a2b", accentHex: "#497bff", isLight: false),
        ThemePreset(id: "everforest", name: "Everforest", subtitle: "Warm, low-contrast forest greens", bgHex: "#272e33", sideHex: "#1e2326", panelHex: "#2e383c", accentHex: "#a7c080", isLight: false),
        ThemePreset(id: "nous", name: "Nous", subtitle: "GitHub chrome, Nous blue accent", bgHex: "#0d1117", sideHex: "#010409", panelHex: "#161b22", accentHex: "#388bfd", isLight: false),
        ThemePreset(id: "github-dark", name: "GitHub Dark", subtitle: "GitHub Dark Default", bgHex: "#0d1117", sideHex: "#090c10", panelHex: "#161b22", accentHex: "#2ea043", isLight: false),
        ThemePreset(id: "catppuccin", name: "Catppuccin", subtitle: "Soothing pastels — Mocha", bgHex: "#1e1e2e", sideHex: "#181825", panelHex: "#27273a", accentHex: "#cba6f7", isLight: false),
        ThemePreset(id: "solarized", name: "Solarized", subtitle: "Fixed-contrast deep cyan & slate", bgHex: "#002b36", sideHex: "#00212b", panelHex: "#073642", accentHex: "#2aa198", isLight: false),
        ThemePreset(id: "nous-alt", name: "Nous Alt", subtitle: "Glass neutrals, cream on mission-blue", bgHex: "#0a2463", sideHex: "#071a4a", panelHex: "#11307a", accentHex: "#6ea8fe", isLight: false),
        ThemePreset(id: "tokyo-night", name: "Tokyo Night", subtitle: "Deep indigo with neon cyan", bgHex: "#1a1b26", sideHex: "#16161e", panelHex: "#24283b", accentHex: "#7aa2f7", isLight: false),
        ThemePreset(id: "dracula", name: "Dracula", subtitle: "Vibrant violet on obsidian", bgHex: "#282a36", sideHex: "#21222c", panelHex: "#343746", accentHex: "#bd93f9", isLight: false),
        ThemePreset(id: "nord", name: "Nord", subtitle: "Arctic, north-bluish clean palette", bgHex: "#2e3440", sideHex: "#242933", panelHex: "#3b4252", accentHex: "#88c0d0", isLight: false),
        ThemePreset(id: "gruvbox", name: "Gruvbox", subtitle: "Retro warm amber & espresso", bgHex: "#1d2021", sideHex: "#161819", panelHex: "#282828", accentHex: "#d79921", isLight: false),
        ThemePreset(id: "github-light", name: "GitHub Light", subtitle: "Clean daylight paper & blue accent", bgHex: "#f6f8fa", sideHex: "#ffffff", panelHex: "#ffffff", accentHex: "#0969da", isLight: true)
    ]

    @Published var colorMode: String { didSet { UserDefaults.standard.set(colorMode, forKey: "theme.colorMode") } }
    @Published var bgHex: String { didSet { UserDefaults.standard.set(bgHex, forKey: "theme.bgHex") } }
    @Published var sideHex: String { didSet { UserDefaults.standard.set(sideHex, forKey: "theme.sideHex") } }
    @Published var panelHex: String { didSet { UserDefaults.standard.set(panelHex, forKey: "theme.panelHex") } }
    @Published var accentHex: String { didSet { UserDefaults.standard.set(accentHex, forKey: "theme.accentHex") } }
    @Published var isLightTheme: Bool { didSet { UserDefaults.standard.set(isLightTheme, forKey: "theme.isLight") } }
    @Published var splashMode: String { didSet { UserDefaults.standard.set(splashMode, forKey: "theme.splashMode") } }
    @Published var splashTitle: String { didSet { UserDefaults.standard.set(splashTitle, forKey: "theme.splashTitle") } }
    @Published var splashButton: String { didSet { UserDefaults.standard.set(splashButton, forKey: "theme.splashButton") } }
    @Published var customSplashPath: String { didSet { UserDefaults.standard.set(customSplashPath, forKey: "theme.customSplashPath") } }
    @Published var petEnabled: Bool { didSet { UserDefaults.standard.set(petEnabled, forKey: "pet.enabled") } }
    @Published var petTemplate: String { didSet { UserDefaults.standard.set(petTemplate, forKey: "pet.template") } }
    @Published var petName: String { didSet { UserDefaults.standard.set(petName, forKey: "pet.name") } }
    @Published var petSize: Double { didSet { UserDefaults.standard.set(petSize, forKey: "pet.size") } }
    @Published var petShowBubble: Bool { didSet { UserDefaults.standard.set(petShowBubble, forKey: "pet.showBubble") } }
    @Published var petBubbleText: String { didSet { UserDefaults.standard.set(petBubbleText, forKey: "pet.bubbleText") } }
    @Published var showRightPanel: Bool { didSet { UserDefaults.standard.set(showRightPanel, forKey: "layout.showRightPanel") } }
    @Published var compactLayout: Bool { didSet { UserDefaults.standard.set(compactLayout, forKey: "layout.compact") } }

    init() {
        let d = UserDefaults.standard
        colorMode = d.string(forKey: "theme.colorMode") ?? "dark"
        bgHex = d.string(forKey: "theme.bgHex") ?? "#0b101b"
        sideHex = d.string(forKey: "theme.sideHex") ?? "#0d1626"
        panelHex = d.string(forKey: "theme.panelHex") ?? "#111a2b"
        accentHex = d.string(forKey: "theme.accentHex") ?? "#497bff"
        isLightTheme = d.bool(forKey: "theme.isLight")
        splashMode = d.string(forKey: "theme.splashMode") ?? SplashMode.lankou.rawValue
        splashTitle = d.string(forKey: "theme.splashTitle") ?? "Lankou-工作台"
        splashButton = d.string(forKey: "theme.splashButton") ?? "进入工作台"
        customSplashPath = d.string(forKey: "theme.customSplashPath") ?? ""
        petEnabled = d.object(forKey: "pet.enabled") as? Bool ?? false
        petTemplate = (d.string(forKey: "pet.template").flatMap(PetTemplate.init(rawValue:)) ?? .dog).rawValue
        petName = d.string(forKey: "pet.name") ?? "小蓝"
        let savedSize = d.double(forKey: "pet.size")
        petSize = savedSize > 20 ? savedSize : 84
        petShowBubble = d.object(forKey: "pet.showBubble") as? Bool ?? true
        petBubbleText = d.string(forKey: "pet.bubbleText") ?? "随时待命，双击唤起工作台"
        showRightPanel = d.object(forKey: "layout.showRightPanel") as? Bool ?? true
        compactLayout = d.bool(forKey: "layout.compact")
    }

    var preferredScheme: ColorScheme? {
        if colorMode == "light" { return .light }
        if colorMode == "dark" { return .dark }
        return nil
    }

    var bg: Color { Self.color(from: bgHex) }
    var side: Color { Self.color(from: sideHex) }
    var panel: Color { Self.color(from: panelHex) }
    var accent: Color { Self.color(from: accentHex) }
    var tint: Color { accent.opacity(0.24) }
    var line: Color { isLightTheme ? Color.black.opacity(0.12) : Color.white.opacity(0.11) }

    func applyPreset(_ preset: ThemePreset) {
        bgHex = preset.bgHex
        sideHex = preset.sideHex
        panelHex = preset.panelHex
        accentHex = preset.accentHex
        isLightTheme = preset.isLight
        colorMode = preset.isLight ? "light" : "dark"
    }

    static func color(from hex: String) -> Color {
        let clean = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: clean).scanHexInt64(&int)
        let r = Double((int >> 16) & 0xFF) / 255.0
        let g = Double((int >> 8) & 0xFF) / 255.0
        let b = Double(int & 0xFF) / 255.0
        return Color(red: r, green: g, blue: b)
    }

    static func hex(from color: Color) -> String {
        guard let ns = NSColor(color).usingColorSpace(.sRGB) else { return "#0b101b" }
        let r = Int(round(ns.redComponent * 255))
        let g = Int(round(ns.greenComponent * 255))
        let b = Int(round(ns.blueComponent * 255))
        return String(format: "#%02x%02x%02x", max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b)))
    }
}

struct MobileState: Decodable {
    let installed: Bool
    let hasConfig: Bool?
    let running: Bool
    let session: Bool
    let projectName: String?
    let notifyEnabled: Bool?
}

enum WorkbenchPage: String, CaseIterable {
    case chat, office, automations, mobile, skills
}

enum PetTemplate: String, CaseIterable {
    case rat, ox, tiger, rabbit, dragon, snake, horse, goat, monkey, rooster, dog, pig

    var facesRight: Bool {
        switch self {
        case .rat, .ox, .tiger, .rabbit, .dragon, .snake: true
        default: false
        }
    }

    var label: String {
        switch self {
        case .rat: "鼠"
        case .ox: "牛"
        case .tiger: "虎"
        case .rabbit: "兔"
        case .dragon: "龙"
        case .snake: "蛇"
        case .horse: "马"
        case .goat: "羊"
        case .monkey: "猴"
        case .rooster: "鸡"
        case .dog: "狗"
        case .pig: "猪"
        }
    }
}

private struct ZodiacPetSprite: View {
    let pet: PetTemplate
    let size: CGFloat
    var isHappy = false

    private static let images = Dictionary(uniqueKeysWithValues: PetTemplate.allCases.flatMap { pet in
        ["idle", "happy"].compactMap { pose -> (String, NSImage)? in
            let key = "\(pet.rawValue)-\(pose)"
            guard let url = Bundle.main.url(forResource: "ZodiacPet-" + key, withExtension: "png"),
                  let image = NSImage(contentsOf: url) else { return nil }
            return (key, image)
        }
    })

    var body: some View {
        let key = "\(pet.rawValue)-\(isHappy ? "happy" : "idle")"
        if let image = Self.images[key] {
            Image(nsImage: image)
                .resizable()
                .interpolation(.none)
                .frame(width: size, height: size)
                .accessibilityHidden(true)
        }
    }
}

private struct InteractiveZodiacPet: View {
    let pet: PetTemplate
    let size: CGFloat
    var reaction: UUID?
    var walking = false
    var facingRight = false
    var flipSprite = false
    @State private var isHappy = false

    var body: some View {
        ZStack(alignment: .bottom) {
            Ellipse()
                .fill(.black.opacity(0.19))
                .frame(width: size * 0.64, height: size * 0.12)
                .padding(.bottom, size * 0.03)
            TimelineView(.animation(minimumInterval: 0.11, paused: !walking)) { tick in
                let step = Int(tick.date.timeIntervalSinceReferenceDate * 8) % 4
                ZodiacPetSprite(pet: pet, size: size, isHappy: isHappy)
                    .scaleEffect(x: flipSprite && (facingRight != pet.facesRight) ? -1 : 1, y: 1)
                    .offset(y: walking && (step == 1 || step == 3) ? -size * 0.035 : 0)
            }
        }
        .frame(width: size, height: size)
        .task(id: reaction) {
            isHappy = false
            guard reaction != nil else { return }
            isHappy = true
            do {
                try await Task.sleep(for: .milliseconds(360))
                isHappy = false
                try await Task.sleep(for: .milliseconds(130))
                isHappy = true
                try await Task.sleep(for: .milliseconds(360))
                isHappy = false
            } catch { return }
        }
    }
}

private struct OfficeZodiacPet: View {
    let pet: PetTemplate
    let size: CGFloat
    let walking: Bool
    let facingRight: Bool
    let employeeReaction: UUID?
    let interacting: Bool
    let onPat: () -> Void
    @State private var reaction: UUID?

    var body: some View {
        Button {
            reaction = UUID()
            onPat()
        } label: {
            InteractiveZodiacPet(pet: pet, size: size, reaction: reaction,
                                 walking: walking, facingRight: facingRight, flipSprite: true)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .overlay(alignment: .top) {
            if interacting {
                Image(systemName: "heart.fill")
                    .font(.system(size: max(8, size * 0.18), weight: .semibold))
                    .foregroundStyle(.pink)
                    .shadow(color: .white.opacity(0.9), radius: 1)
                    .offset(y: -5)
                    .allowsHitTesting(false)
            }
        }
        .onChange(of: employeeReaction) { reaction = employeeReaction }
        .accessibilityLabel("摸摸小" + pet.label)
        .help(interacting ? "正在和员工玩" : "点击摸摸小" + pet.label)
    }
}

struct AutomationItem: Decodable, Identifiable, Equatable {
    let id: String
    let rawId: String
    let name: String
    let schedule: String
    let rrule: String
    let status: String
    let prompt: String
    let agentId: String
    let agentName: String
    let source: String
}
struct CatalogItem: Decodable, Identifiable, Equatable {
    let id: String
    let title: String
    let preview: String
    let status: String
    let updated: String
    let source: String
}

struct CatalogProject: Decodable, Identifiable, Equatable {
    let id: String
    let name: String
    let path: String
    let items: [CatalogItem]
}

struct AgentFileItem: Decodable, Identifiable, Equatable {
    let id: String
    let name: String
    let path: String
    let project: String
    let agentId: String
    let agentName: String
    let updated: String
}

struct StateSnapshot: Decodable {
    let agents: [Agent]
    let projects: [String]
    let tasks: [Job]
    let catalogs: [String: [CatalogProject]]?
    let automations: [AutomationItem]?
    let files: [AgentFileItem]?
    let agentModels: [String: [String]]?
}

struct PetTaskNotice: Identifiable {
    let id = UUID()
    let text: String

    init(_ jobs: [Job]) {
        if jobs.count == 1, let job = jobs.first {
            text = "「\(job.project)」\(job.agent)\(job.status == "失败" ? "执行失败" : job.status)"
        } else {
            let completed = jobs.filter { $0.status == "已完成" }.count
            let problems = jobs.count - completed
            text = [completed > 0 ? "\(completed) 项任务完成" : "",
                    problems > 0 ? "\(problems) 项任务需查看" : ""]
                .filter { !$0.isEmpty }.joined(separator: " · ")
        }
    }
}

@MainActor final class Workbench: ObservableObject {
    @Published var jobs: [Job] = []
    @Published private(set) var petTaskNotice: PetTaskNotice?
    private var loadedJobSnapshot = false
    @Published var selected = "总控"
    @Published var model = ""
    @Published var effort = "medium"
    @Published var executor = "brain"
    @Published var agents: [Agent] = []
    @Published var agentModels: [String: [String]] = [:]
    var selectedAgent: Agent? { agents.first { $0.id == executor } }
    @Published var input = ""
    @Published var message = "正在连接本地任务服务…"
    @Published var submitting = false
    @Published var mobile: MobileState?
    @Published var mobileFeedback = ""
    @Published var mobileBusy = false
    @Published var weixinQR: NSImage? = nil

    @Published var rooms = ["总控"]
    @Published var catalogs: [String: [CatalogProject]] = [:]
    @Published var automations: [AutomationItem] = []
    @Published var files: [AgentFileItem] = []
    @Published var selectedThread: CatalogItem? = nil
    private var lastRoomByAgent: [String: String] = [:]

    var currentCatalog: [CatalogProject] {
        catalogs[executor] ?? []
    }

    var selectedProjectPath: String? {
        currentCatalog.first(where: { $0.name == selected })?.path
    }
    private var process: Process?
    private var token: String?
    private let serviceAccessKey = UUID().uuidString + UUID().uuidString
    private var launchedAt: Date?
    private let base = URL(string: "http://127.0.0.1:14381")!

    func agentIcon(_ agent: Agent) -> String {
        switch agent.id {
        case "brain": return "brain.head.profile"
        case "codex": return "terminal"
        case "antigravity": return "sparkles"
        case "doubao": return "bubble.left.and.bubble.right"
        case "workbuddy": return "briefcase"
        default: return agent.kind == "api" ? "cpu" : "terminal"
        }
    }

    func openProjectFolder(_ room: String) {
        if let custom = currentCatalog.first(where: { $0.name == room })?.path, !custom.isEmpty {
            NSWorkspace.shared.open(URL(fileURLWithPath: custom))
            return
        }
        let home = FileManager.default.homeDirectoryForCurrentUser
        let dir = room == "总控"
            ? Bundle.main.bundleURL.deletingLastPathComponent()
            : home.appending(path: "Library/Application Support/Lankou Community/Workspaces").appending(path: room)
        NSWorkspace.shared.open(dir)
    }

    var agentJobs: [Job] {
        guard executor == "brain" else { return jobs.filter { ($0.agentId ?? "codex") == executor } }
        var known = Set<String>()
        return jobs.filter { job in
            if job.agentId == "brain" || job.parent.map(known.contains) == true {
                known.insert(job.id)
                return true
            }
            return false
        }
    }
    func selectRoom(_ room: String, thread: CatalogItem? = nil) {
        selected = room
        selectedThread = thread
        if executor != "brain" {
            lastRoomByAgent[executor] = room
        }
    }

    func choose(_ agent: Agent) {
        executor = agent.id
        model = ""
        selectedThread = nil
        selected = "总控"
    }

    func openAntigravity(_ room: String) {
        let application = URL(fileURLWithPath: "/Applications/Antigravity.app")
        guard FileManager.default.fileExists(atPath: application.path) else {
            message = "没有找到 Antigravity 应用。"
            return
        }
        let configuration = NSWorkspace.OpenConfiguration()
        if room == "总控" {
            NSWorkspace.shared.openApplication(at: application, configuration: configuration)
        } else {
            let directory = FileManager.default.homeDirectoryForCurrentUser.appending(path: "Library/Application Support/Lankou Community/Workspaces").appending(path: room)
            NSWorkspace.shared.open([directory], withApplicationAt: application, configuration: configuration)
        }
    }

    func globalAgentStatus(_ agent: Agent) -> String {
        let records = jobs.filter { ($0.agentId ?? "codex") == agent.id }
        if records.contains(where: { $0.status == "运行中" }) { return "工作中" }
        if records.contains(where: { $0.status == "排队中" }) { return "排队中" }
        return "空闲"
    }

    func roomStatus(_ room: String) -> String {
        let records = agentJobs.filter { $0.project == room }
        if records.contains(where: { $0.status == "运行中" }) { return "工作中" }
        if records.contains(where: { $0.status == "排队中" }) { return "排队中" }
        return "空闲"
    }

    func poll() async {
        while !Task.isCancelled {
            await refresh()
            try? await Task.sleep(for: .seconds(2))
        }
    }

    private func startService() throws {
        if process?.isRunning == true { return }
        if let launchedAt, Date().timeIntervalSince(launchedAt) < 10 { return }
        launchedAt = Date()
        guard let script = Bundle.main.url(forResource: "server", withExtension: "mjs") else { return }
        let home = FileManager.default.homeDirectoryForCurrentUser
        let bundledNode = Bundle.main.bundleURL.appending(path: "Contents/MacOS/node").path
        let node = [bundledNode, home.appending(path: ".local/bin/node").path, "/opt/homebrew/bin/node", "/usr/local/bin/node"]
            .first(where: FileManager.default.isExecutableFile(atPath:))
        guard let node else { throw CocoaError(.fileNoSuchFile) }
        let bundledCodex = home.appending(path: "Desktop/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex")
        let data = home.appending(path: "Library/Application Support/Lankou Community")
        let child = Process()
        child.executableURL = URL(fileURLWithPath: node)
        child.arguments = [script.path]
        var env = ProcessInfo.processInfo.environment
        env["PATH"] = home.appending(path: ".local/bin").path + ":" + (env["PATH"] ?? "/usr/bin:/bin")
        if FileManager.default.isExecutableFile(atPath: bundledCodex.path) {
            env["WORKBENCH_CODEX"] = bundledCodex.path
        }
        env["WORKBENCH_PORT"] = "14381"
        env["WORKBENCH_ACCESS_TOKEN"] = serviceAccessKey
        env["WORKBENCH_PROJECTS"] = home.appending(path: "Library/Application Support/Lankou Community/Workspaces").path
        env["WORKBENCH_DATA"] = data.path
        env["WORKBENCH_PARENT"] = String(ProcessInfo.processInfo.processIdentifier)
        child.environment = env
        child.standardOutput = FileHandle.nullDevice
        child.standardError = FileHandle.nullDevice
        try child.run()
        process = child
    }

    func stopService() { if process?.isRunning == true { process?.terminate() } }

    func refresh() async {
        do {
            if token == nil {
                try startService()
                token = serviceAccessKey
            }
            var request = URLRequest(url: base.appending(path: "api/state"))
            request.setValue(token, forHTTPHeaderField: "x-workbench-token")
            let (data, response) = try await URLSession.shared.data(for: request)
            guard (response as? HTTPURLResponse)?.statusCode == 200 else { token = nil; return }
            let snapshot = try JSONDecoder().decode(StateSnapshot.self, from: data)
            if loadedJobSnapshot {
                let previousStates = Dictionary(jobs.map { ($0.id, $0.status) }, uniquingKeysWith: { _, latest in latest })
                let finished = snapshot.tasks.filter {
                    ["已完成", "失败", "已中断"].contains($0.status) && previousStates[$0.id] != $0.status
                }
                if !finished.isEmpty { petTaskNotice = PetTaskNotice(finished) }
            }
            loadedJobSnapshot = true
            jobs = snapshot.tasks
            agents = snapshot.agents
            rooms = ["总控"] + snapshot.projects
            if let snapshotCatalogs = snapshot.catalogs {
                catalogs = snapshotCatalogs
            }
            if let snapshotAutos = snapshot.automations {
                automations = snapshotAutos
            }
            if let snapshotFiles = snapshot.files {
                files = snapshotFiles
            }
            if let snapshotModels = snapshot.agentModels {
                agentModels = snapshotModels
            }
            if executor == "brain" {
                selected = "总控"
            } else {
                let validNames = Set(currentCatalog.map(\.name)).union(rooms)
                if !validNames.contains(selected) {
                    selected = currentCatalog.first?.name ?? (rooms.first(where: { $0 != "总控" }) ?? "总控")
                }
            }
            if selectedAgent == nil, let first = agents.first { choose(first) }
            message = "本地服务已连接"
        } catch {
            token = nil
            do { try startService(); message = "正在连接本地任务服务…" }
            catch { message = "本地任务服务无法启动，请检查 Node 和应用目录。" }
        }
    }

    func configure(_ agent: Agent, key: String, clearKey: Bool, testing: Bool) async throws -> String {
        guard let token else { throw SettingsError(message: "请先等待本地服务连接。") }
        var request = URLRequest(url: base.appending(path: testing ? "api/agents/test" : "api/agents"))
        request.httpMethod = "POST"
        request.setValue(token, forHTTPHeaderField: "x-workbench-token")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.timeoutInterval = 125
        request.httpBody = try JSONSerialization.data(withJSONObject: [
            "id": agent.id, "kind": agent.kind, "name": agent.name, "model": agent.model, "endpoint": agent.endpoint,
            "executable": agent.executable, "duties": agent.duties, "delivery": agent.delivery,
            "persona": agent.persona, "workflow": agent.workflow, "routing": agent.routing, "logo": agent.logo ?? "",
            "apiKey": key, "clearKey": clearKey
        ])
        let (data, response) = try await URLSession.shared.data(for: request)
        let object = (try JSONSerialization.jsonObject(with: data)) as? [String: Any]
        guard (response as? HTTPURLResponse)?.statusCode == 200 else {
            throw SettingsError(message: object?["error"] as? String ?? "连接失败")
        }
        if testing { return object?["reply"] as? String ?? "连接正常" }
        if let id = object?["id"] as? String { executor = id; model = "" }
        await refresh()
        return "设置已保存"
    }

    func remove(_ agent: Agent) async throws {
        guard let token else { throw SettingsError(message: "本地服务尚未连接。") }
        var request = URLRequest(url: base.appending(path: "api/agents/delete"))
        request.httpMethod = "POST"
        request.setValue(token, forHTTPHeaderField: "x-workbench-token")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(["id": agent.id])
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else {
            let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: String]
            throw SettingsError(message: object?["error"] ?? "删除失败。")
        }
        await refresh()
    }

    func checkMobile(testing: Bool = false) async {
        guard let token else { mobileFeedback = "请等待本地服务连接。"; return }
        mobileBusy = true
        defer { mobileBusy = false }
        do {
            var request = URLRequest(url: base.appending(path: testing ? "api/mobile/test" : "api/mobile"))
            request.httpMethod = testing ? "POST" : "GET"
            request.setValue(token, forHTTPHeaderField: "x-workbench-token")
            let (data, response) = try await URLSession.shared.data(for: request)
            if testing {
                let answer = try JSONSerialization.jsonObject(with: data) as? [String: String]
                mobileFeedback = answer?["reply"] ?? answer?["error"] ?? "测试没有回执"
            } else if (response as? HTTPURLResponse)?.statusCode == 200 {
                mobile = try JSONDecoder().decode(MobileState.self, from: data)
            }
        } catch {
            mobileFeedback = "手机连接检查失败，请重试。"
        }
    }

    func mobileAction(_ endpoint: String, body: [String: Any]? = nil) async {
        guard let token else { mobileFeedback = "请等待本地服务连接。"; return }
        mobileBusy = true
        defer { mobileBusy = false }
        do {
            var request = URLRequest(url: base.appending(path: endpoint))
            request.httpMethod = "POST"
            request.setValue(token, forHTTPHeaderField: "x-workbench-token")
            if let body {
                request.setValue("application/json", forHTTPHeaderField: "Content-Type")
                request.httpBody = try JSONSerialization.data(withJSONObject: body)
            }
            let (data, _) = try await URLSession.shared.data(for: request)
            let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
            if let reply = obj?["reply"] as? String { mobileFeedback = reply }
            else if let err = obj?["error"] as? String { mobileFeedback = err }
            if obj?["hasQr"] as? Bool == true {
                var qrReq = URLRequest(url: base.appending(path: "api/mobile/qr"))
                qrReq.setValue(token, forHTTPHeaderField: "x-workbench-token")
                if let (qrData, _) = try? await URLSession.shared.data(for: qrReq),
                   let img = NSImage(data: qrData) {
                    weixinQR = img
                }
            }
            await checkMobile()
        } catch {
            mobileFeedback = "操作失败，请重试。"
        }
    }

    func cancelTask(_ id: String) async {
        guard let token else { return }
        var request = URLRequest(url: base.appending(path: "api/tasks/cancel"))
        request.httpMethod = "POST"
        request.setValue(token, forHTTPHeaderField: "x-workbench-token")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONEncoder().encode(["id": id])
        _ = try? await URLSession.shared.data(for: request)
        await refresh()
    }

    func retryTask(_ id: String) async {
        guard let token else { return }
        var request = URLRequest(url: base.appending(path: "api/tasks/retry"))
        request.httpMethod = "POST"
        request.setValue(token, forHTTPHeaderField: "x-workbench-token")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONEncoder().encode(["id": id])
        _ = try? await URLSession.shared.data(for: request)
        await refresh()
    }

    func addProject(_ name: String) async throws {
        guard let token else { throw SettingsError(message: "本地服务尚未连接。") }
        var request = URLRequest(url: base.appending(path: "api/projects"))
        request.httpMethod = "POST"
        request.setValue(token, forHTTPHeaderField: "x-workbench-token")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(["name": name, "agentId": executor])
        let (data, response) = try await URLSession.shared.data(for: request)
        let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        guard (response as? HTTPURLResponse)?.statusCode == 200 else {
            throw SettingsError(message: (object?["error"] as? String) ?? "创建工作间失败")
        }
        if let note = object?["syncNote"] as? String { message = note }
        selected = name
        await refresh()
    }

    func removeProject(_ name: String) async throws {
        guard let token else { throw SettingsError(message: "本地服务尚未连接。") }
        var request = URLRequest(url: base.appending(path: "api/projects/delete"))
        request.httpMethod = "POST"
        request.setValue(token, forHTTPHeaderField: "x-workbench-token")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONEncoder().encode(["name": name])
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else {
            let object = (try? JSONSerialization.jsonObject(with: data)) as? [String: String]
            throw SettingsError(message: object?["error"] ?? "删除工作间失败")
        }
        await refresh()
    }

    func toggleAutomation(_ id: String) async {
        guard let token else { return }
        var request = URLRequest(url: base.appending(path: "api/automations/toggle"))
        request.httpMethod = "POST"
        request.setValue(token, forHTTPHeaderField: "x-workbench-token")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONEncoder().encode(["id": id])
        _ = try? await URLSession.shared.data(for: request)
        await refresh()
    }

    func runAutomation(_ id: String) async {
        guard let token else { return }
        var request = URLRequest(url: base.appending(path: "api/automations/run"))
        request.httpMethod = "POST"
        request.setValue(token, forHTTPHeaderField: "x-workbench-token")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONEncoder().encode(["id": id])
        _ = try? await URLSession.shared.data(for: request)
        await refresh()
    }

    func addAutomation(name: String, schedule: String, prompt: String) async {
        guard let token else { return }
        var request = URLRequest(url: base.appending(path: "api/automations"))
        request.httpMethod = "POST"
        request.setValue(token, forHTTPHeaderField: "x-workbench-token")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try? JSONSerialization.data(withJSONObject: ["name": name, "schedule": schedule, "prompt": prompt, "agentId": executor])
        _ = try? await URLSession.shared.data(for: request)
        await refresh()
    }

    func submitToBrain(_ raw: String) async -> Bool {
        let prompt = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !prompt.isEmpty, let token else { return false }
        submitting = true
        defer { submitting = false }
        do {
            var request = URLRequest(url: base.appending(path: "api/tasks"))
            request.httpMethod = "POST"
            request.setValue(token, forHTTPHeaderField: "x-workbench-token")
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            let payload: [String: Any] = ["project": "总控", "prompt": prompt, "agentId": "brain", "effort": effort]
            var finalPayload = payload
            let name = model.trimmingCharacters(in: .whitespacesAndNewlines)
            if !name.isEmpty { finalPayload["model"] = name }
            request.httpBody = try JSONSerialization.data(withJSONObject: finalPayload)
            let (_, response) = try await URLSession.shared.data(for: request)
            guard (response as? HTTPURLResponse)?.statusCode == 202 else { return false }
            await refresh()
            return true
        } catch { return false }
    }

    func submit() async {
        let rawInput = input.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !rawInput.isEmpty, let token, selectedAgent?.ready == true else { return }
        let prompt: String
        if let thread = selectedThread, thread.source != "workbench", executor != "brain" {
            prompt = "【延续原生会话：\(thread.title)】\n参考上下文：\(thread.preview)\n\n用户新指令：\(rawInput)"
        } else {
            prompt = rawInput
        }
        submitting = true
        defer { submitting = false }
        do {
            var request = URLRequest(url: base.appending(path: "api/tasks"))
            request.httpMethod = "POST"
            request.setValue(token, forHTTPHeaderField: "x-workbench-token")
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            var payload = ["project": selected, "prompt": prompt, "agentId": executor, "effort": effort]
            if let path = selectedProjectPath, !path.isEmpty {
                payload["projectPath"] = path
            }
            let name = model.trimmingCharacters(in: .whitespacesAndNewlines)
            if !name.isEmpty { payload["model"] = name }
            request.httpBody = try JSONSerialization.data(withJSONObject: payload)
            let (data, response) = try await URLSession.shared.data(for: request)
            guard (response as? HTTPURLResponse)?.statusCode == 202 else {
                let error = try? JSONSerialization.jsonObject(with: data) as? [String: String]
                message = error?["error"] ?? "任务未提交"
                return
            }
            input = ""
            await refresh()
        } catch { message = "任务提交失败，请重试。" }
    }
}

struct PixelOfficeAvatar: View {
    let costume: String
    let working: Bool
    let walking: Bool
    let direction: Int
    var activity: OfficeBreak? = nil
    var carryingWater = false

    private static let sprites: [String: NSImage] = {
        let sets = ["Cast0", "Cast1", "Cast2", "Cast3", "Antigravity0", "Reserve0", "Reserve1", "Reserve2", "Reserve3"]
        var result: [String: NSImage] = [:]
        for set in sets {
            for index in 0..<32 {
                let key = set + "-" + String(index)
                if let url = Bundle.main.url(forResource: "OfficeSprite-" + key, withExtension: "png"),
                   let image = NSImage(contentsOf: url) {
                    result[key] = image
                }
            }
        }
        return result
    }()

    var body: some View {
        TimelineView(.animation(minimumInterval: 0.12, paused: !walking && activity?.firstFrame == nil)) { timeline in
            let frame = frameIndex(at: timeline.date)
            Canvas { context, size in
                let image = Self.sprites[costume + "-" + String(frame)] ?? Self.sprites[costume + "-3"]
                guard let image else { return }
                context.draw(Image(nsImage: image).interpolation(.none), in: CGRect(origin: .zero, size: size))
            }
        }
        .frame(width: 62, height: 55)
        .transaction { $0.animation = nil }
    }

    private func frameIndex(at date: Date) -> Int {
        let elapsed = date.timeIntervalSince1970
        if walking {
            if carryingWater { return 28 + Int(elapsed / 0.29) % 2 }
            let phase = elapsed.truncatingRemainder(dividingBy: 0.58) / 0.58
            let directional = 4 + direction * 4 + Int(phase * 4)
            return Self.sprites[costume + "-" + String(directional)] != nil ? directional : Int(phase * 2)
        }
        if let activity, let firstFrame = activity.firstFrame {
            let period: Double = switch activity {
            case .video: 2.2
            case .water, .coffee: 0.85
            case .exercise: 0.63
            default: 0.31
            }
            return firstFrame + Int(elapsed / period) % 2
        }
        return working || activity == .video ? 2 : activity == .stroll ? 5 + direction * 4 : 3
    }

}

private extension CGPoint {
    func distance(to other: CGPoint) -> Double {
        hypot(Double(x - other.x), Double(y - other.y) * 941 / 1672)
    }
}

enum OfficeBreak: CaseIterable {
    case coffee, game, exercise, read, stroll, wave, stretch, water, video

    var firstFrame: Int? {
        switch self {
        case .coffee: 16
        case .water: 26
        case .video: 30
        case .game: 18
        case .exercise: 20
        case .wave: 22
        case .stretch: 24
        case .read, .stroll: nil
        }
    }

    var label: String {
        switch self {
        case .coffee: "冲咖啡"
        case .game: "打游戏"
        case .exercise: "运动"
        case .read: "阅读"
        case .stroll: "散步"
        case .wave: "打招呼"
        case .stretch: "伸展"
        case .water: "接水"
        case .video: "在工位看视频"
        }
    }
}

struct PixelOfficeMap: View {
    private static let backgrounds: [String: NSImage] = {
        var images: [String: NSImage] = [:]
        for name in ["PixelOffice", "PixelOfficeStudio", "PixelOfficeGarden"] {
            if let url = Bundle.main.url(forResource: name, withExtension: "png"),
               let image = NSImage(contentsOf: url) {
                images[name] = image
            }
        }
        return images
    }()

    let mapAsset: String
    let brain: Agent?
    let staff: [Agent]
    let costumes: [String: String]
    let status: (Agent) -> String
    let taskIDs: [String: String]
    let dispatchIDs: [String: String]
    let officePet: PetTemplate?
    let pick: (Agent) -> Void

    @State private var flying: [String: Bool] = [:]
    @State private var walking: Set<String> = []
    @State private var yielding: Set<String> = []
    @State private var greeting: [String: String] = [:]
    @State private var lastGreeting: [String: Date] = [:]
    @State private var positions: [String: CGPoint] = [:]
    @State private var brainRoute: [CGPoint] = []
    @State private var facingLeft: Set<String> = []
    @State private var walkDirection: [String: Int] = [:]
    @State private var breaks: [String: OfficeBreak] = [:]
    @State private var breakSpots: [String: CGPoint] = [:]
    @State private var carryingWater: Set<String> = []
    @State private var movementRetry: [String: Int] = [:]
    @State private var passageQueue: [UUID] = []
    @State private var previousBreaks: [String: OfficeBreak] = [:]
    @State private var collecting: Set<String> = []
    @State private var collected: Set<String> = []
    @State private var petPosition = CGPoint(x: 0.151, y: 0.54)
    @State private var petWalking = false
    @State private var petFacingRight = false
    @State private var petCompanion: String?
    @State private var petReaction: UUID?
    @State private var petPauseUntil = Date.distantPast
    @State private var lastPetGreeting: [String: Date] = [:]
    private let petStops = [CGPoint(x: 0.14, y: 0.54), CGPoint(x: 0.25, y: 0.54),
                            CGPoint(x: 0.46, y: 0.54), CGPoint(x: 0.56, y: 0.54),
                            CGPoint(x: 0.66, y: 0.54), CGPoint(x: 0.72, y: 0.54)]
    private let mainAisle = CGPoint(x: 0.709, y: 0.472)
    private let desks = [CGPoint(x: 0.612, y: 0.209), CGPoint(x: 0.724, y: 0.209), CGPoint(x: 0.835, y: 0.209),
                         CGPoint(x: 0.612, y: 0.347), CGPoint(x: 0.724, y: 0.347), CGPoint(x: 0.835, y: 0.347)]

    var body: some View {
        GeometryReader { proxy in
            let width = min(proxy.size.width, proxy.size.height * 1672 / 941)
            let height = width * 941 / 1672
            ZStack {
                if let map = Self.backgrounds[mapAsset] {
                    Image(nsImage: map).resizable().interpolation(.none)
                }
                if let officePet {
                    let petSize = min(68, max(34, width * 0.053))
                    OfficeZodiacPet(pet: officePet, size: petSize, walking: petWalking,
                                    facingRight: petFacingRight, employeeReaction: petReaction,
                                    interacting: petCompanion != nil) {
                        petPauseUntil = Date().addingTimeInterval(1.15)
                    }
                    .id(officePet)
                    .position(x: width * petPosition.x, y: height * petPosition.y - petSize * 0.45)
                    .zIndex(Double(petPosition.y) + 0.1)
                    .task(id: officePet) { await roamWithPet() }
                }
                if let brain {
                    let onDuty = status(brain) != "空闲"
                    let chair = CGPoint(x: 0.272, y: 0.20)
                    let point = positions[brain.id] ?? chair
                    if point == chair {
                        avatar(brain, working: true)
                            .frame(width: 62, height: 34, alignment: .top)
                            .clipped()
                            .position(x: width * chair.x, y: height * chair.y - 17)
                    } else {
                        avatar(brain, working: false, standing: true)
                            .position(x: width * point.x, y: height * point.y - 15)
                            .zIndex(Double(point.y) + 0.1)
                    }
                    Color.clear.frame(width: 1, height: 1)
                        .allowsHitTesting(false)
                        .task(id: "\(onDuty)-\(movementRetry[brain.id, default: 0])") {
                            await runBrainRoutine(brain.id, chair: chair, onDuty: onDuty)
                        }
                }
                ForEach(Array(staff.enumerated()), id: \.element.id) { index, agent in
                    let desk = desks[index]
                    let working = status(agent) != "空闲"
                    let seat = [CGPoint(x: 0.594, y: 0.789), CGPoint(x: 0.676, y: 0.789),
                                CGPoint(x: 0.705, y: 0.936), CGPoint(x: 0.705, y: 0.888),
                                CGPoint(x: 0.635, y: 0.789), CGPoint(x: 0.550, y: 0.839)][index]
                    let loungeEdge = CGPoint(x: 0.795, y: 0.811)
                    let exit: [CGPoint] = switch index {
                    case 2: [CGPoint(x: seat.x, y: 0.981), CGPoint(x: 0.795, y: 0.981), loungeEdge]
                    case 3: [CGPoint(x: 0.751, y: seat.y), CGPoint(x: 0.795, y: seat.y), loungeEdge]
                    case 5: [CGPoint(x: 0.575, y: seat.y), CGPoint(x: 0.575, y: loungeEdge.y), loungeEdge]
                    default: [CGPoint(x: seat.x, y: loungeEdge.y), loungeEdge]
                    }
                    let point = positions[agent.id] ?? (working ? desk : seat)
                    Button { pick(agent) } label: {
                        RoundedRectangle(cornerRadius: 5)
                            .fill(Color.clear)
                            .contentShape(Rectangle())
                            .frame(width: width * 0.11, height: height * 0.13)
                    }.buttonStyle(.plain)
                        .accessibilityLabel("查看 " + agent.name + " 的工位")
                        .position(x: width * desk.x, y: height * desk.y)
                    if breaks[agent.id] == .video && point == desk {
                        TimelineView(.animation(minimumInterval: 0.6)) { timeline in
                            let colors: [Color] = [.indigo, .teal, .purple]
                            let shot = Int(timeline.date.timeIntervalSince1970 / 0.6) % colors.count
                            ZStack {
                                Rectangle().fill(colors[shot])
                                Image(systemName: "play.fill").font(.system(size: 6)).foregroundStyle(.white)
                            }
                        }
                        .frame(width: width * 0.020, height: height * 0.024)
                        .position(x: width * (desk.x - 0.002), y: height * (index < 3 ? 0.142 : 0.279))
                        .allowsHitTesting(false)
                    }
                    avatar(agent, working: status(agent) == "工作中" && point == desk,
                           standing: point != seat && point != desk)
                        .position(x: width * point.x, y: height * point.y - 15)
                        .zIndex(Double(point.y) + 0.1)
                        .task(id: "\(working)-\(movementRetry[agent.id, default: 0])") {
                            defer {
                                if !Task.isCancelled {
                                    breaks.removeValue(forKey: agent.id)
                                    breakSpots.removeValue(forKey: agent.id)
                                    carryingWater.remove(agent.id)
                                    walking.remove(agent.id)
                                    collecting.remove(agent.id)
                                }
                            }
                            if !working, movementRetry[agent.id, default: 0] > 0 {
                                do { try await Task.sleep(for: .milliseconds(Int.random(in: 200...650))) } catch { return }
                            }
                            carryingWater.remove(agent.id)
                            breaks.removeValue(forKey: agent.id)
                            breakSpots.removeValue(forKey: agent.id)
                            yielding.remove(agent.id)
                            endGreeting(agent.id)
                            let steppingY = index < 3 ? 0.245 : 0.395
                            let chairApproach = CGPoint(x: desk.x, y: steppingY)
                            let laneX = index % 3 == 2 ? 0.778 : 0.668
                            let deskRoute = [CGPoint(x: 0.795, y: mainAisle.y),
                                             CGPoint(x: laneX, y: mainAisle.y), CGPoint(x: laneX, y: steppingY), chairApproach]
                            let destination = working ? desk : seat
                            if positions[agent.id] == nil {
                                positions[agent.id] = destination
                            } else if positions[agent.id] != destination {
                                guard let ticket = await enterPassage() else { return }
                                defer { leavePassage(ticket) }
                                if working, let current = positions[agent.id], current.x > 0.755, current.y > 0.57 {
                                    guard await walk(agent.id, to: CGPoint(x: 0.795, y: current.y)) else { return }
                                }
                                // Feet use the gaps behind the chair rows. The chair itself is a seated anchor.
                                let deskAisle = CGPoint(x: laneX, y: steppingY)
                                let path = [seat] + exit + [CGPoint(x: 0.795, y: mainAisle.y),
                                                           mainAisle, CGPoint(x: laneX, y: mainAisle.y), deskAisle, chairApproach, desk]
                                let route = working ? path : Array(path.reversed())
                                let current = positions[agent.id] ?? route[0]
                                let nearest = route.indices.min {
                                    route[$0].distance(to: current) < route[$1].distance(to: current)
                                } ?? 0
                                let dispatch = dispatchIDs[agent.name]
                                let visitBoss = working && brain != nil && dispatch.map { !collected.contains($0) } == true
                                for waypoint in route.dropFirst(nearest) {
                                    if working && waypoint == desk {
                                        walking.remove(agent.id)
                                        positions[agent.id] = desk
                                        continue
                                    }
                                    if !working && (waypoint == chairApproach || waypoint == seat) {
                                        walking.remove(agent.id)
                                        positions[agent.id] = waypoint
                                        continue
                                    }
                                    guard await walk(agent.id, to: waypoint) else {
                                        collecting.remove(agent.id)
                                        return
                                    }
                                    if visitBoss, waypoint == mainAisle, let dispatch {
                                        collecting.insert(agent.id)
                                        let meeting = [CGPoint(x: 0.381, y: mainAisle.y), CGPoint(x: 0.381, y: 0.350),
                                                       CGPoint(x: 0.338, y: 0.334)]
                                        for point in meeting {
                                            guard await walk(agent.id, to: point) else {
                                                collecting.remove(agent.id)
                                                return
                                            }
                                        }
                                        walking.remove(agent.id)
                                        collected.insert(dispatch)
                                        do { try await Task.sleep(for: .milliseconds(700)) } catch {
                                            collecting.remove(agent.id)
                                            return
                                        }
                                        collecting.remove(agent.id)
                                        for point in Array(meeting.dropLast().reversed()) + [waypoint] {
                                            guard await walk(agent.id, to: point) else { return }
                                        }
                                    }
                                }
                            }
                            walking.remove(agent.id)
                            guard !working else { return }
                            var delay = Double.random(in: 0.8...12)
                            while !Task.isCancelled {
                                do { try await Task.sleep(for: .seconds(delay)) } catch { return }
                                guard !Task.isCancelled else { return }
                                let aisle = exit[0]
                                let junction = loungeEdge
                                let activities: [(OfficeBreak, [CGPoint])] = [
                                    (.coffee, [CGPoint(x: 0.868, y: 0.877), CGPoint(x: 0.928, y: 0.877)]),
                                    (.water, [CGPoint(x: 0.902, y: 0.877)]),
                                    (.game, [seat]),
                                    (.exercise, [CGPoint(x: 0.856, y: 0.943), CGPoint(x: 0.922, y: 0.951)]),
                                    (.read, [seat]),
                                    (.stroll, [
                                        CGPoint(x: 0.895, y: 0.482), CGPoint(x: 0.681, y: 0.49),
                                        CGPoint(x: 0.541, y: 0.482), CGPoint(x: 0.417, y: 0.498),
                                        CGPoint(x: 0.253, y: 0.479), CGPoint(x: 0.126, y: 0.489)
                                    ]),
                                    (.wave, [CGPoint(x: 0.754, y: 0.524), CGPoint(x: 0.651, y: 0.509),
                                             CGPoint(x: 0.553, y: 0.511)]),
                                    (.stretch, [CGPoint(x: 0.842, y: 0.907), CGPoint(x: 0.914, y: 0.910)])
                                ]
                                let free = activities.filter { $0.0 != previousBreaks[agent.id] }.compactMap { activity, points in
                                    let open = points.filter { point in
                                        !breakSpots.values.contains { $0.distance(to: point) < 0.045 }
                                    }
                                    return open.isEmpty ? nil : (activity, open)
                                }
                                guard let (activity, open) = free.randomElement(),
                                      let spot = open.randomElement() else {
                                    delay = Double.random(in: 1...3)
                                    continue
                                }
                                breakSpots[agent.id] = spot
                                previousBreaks[agent.id] = activity
                                let turn = CGPoint(x: junction.x, y: spot.y)
                                let strollStop = CGPoint(x: (junction.x + spot.x) / 2, y: spot.y)
                                let stops = activity == .stroll && Bool.random() ? [turn, strollStop, spot] : [turn, spot]
                                if spot != seat {
                                    guard await followPassage(agent.id, fromSeat: aisle,
                                                              via: Array(exit.dropFirst()) + stops) else { return }
                                    walking.remove(agent.id)
                                }
                                breaks[agent.id] = activity
                                let pause = activity == .stroll ? Double.random(in: 0.6...2) : Double.random(in: 3...11)
                                do { try await Task.sleep(for: .seconds(pause)) } catch { return }
                                breaks.removeValue(forKey: agent.id)
                                if activity == .water {
                                    carryingWater.insert(agent.id)
                                    guard await followPassage(agent.id, via: [turn, junction] + deskRoute) else { return }
                                    walking.remove(agent.id)
                                    positions[agent.id] = desk
                                    breakSpots.removeValue(forKey: agent.id)
                                    carryingWater.remove(agent.id)
                                    breaks[agent.id] = .video
                                    do { try await Task.sleep(for: .seconds(Double.random(in: 8...15))) } catch { return }
                                    breaks.removeValue(forKey: agent.id)
                                    guard await followPassage(agent.id, fromSeat: chairApproach,
                                                              via: Array(deskRoute.dropLast().reversed()) + Array(exit.reversed())) else { return }
                                    walking.remove(agent.id)
                                    positions[agent.id] = seat
                                } else if spot != seat {
                                    guard await followPassage(agent.id, via: [turn] + Array(exit.reversed())) else { return }
                                    walking.remove(agent.id)
                                    positions[agent.id] = seat
                                }
                                breakSpots.removeValue(forKey: agent.id)
                                delay = Double.random(in: 2...13)
                            }
                        }
                    if let task = taskIDs[agent.name], !collecting.contains(agent.id) {
                        let atDesk = dispatchIDs[agent.name] != task || flying[task] == true
                        Button { pick(agent) } label: {
                            Image(systemName: "envelope.fill")
                                .foregroundStyle(.white)
                                .padding(5).background(.purple, in: RoundedRectangle(cornerRadius: 3))
                        }.buttonStyle(.plain)
                            .accessibilityLabel("查看 " + agent.name + " 的当前任务")
                            .position(x: width * (atDesk ? desk.x + 0.042 : 0.32),
                                      y: height * (atDesk ? desk.y - 0.04 : 0.29))
                            .task(id: task) {
                                try? await Task.sleep(for: .milliseconds(100))
                                guard !Task.isCancelled else { return }
                                withAnimation(.easeOut(duration: 0.65)) { flying[task] = true }
                            }
                    }
                }
            }
            .frame(width: width, height: height)
            .clipped()
            .position(x: proxy.size.width / 2, y: proxy.size.height / 2)
            .task {
                while !Task.isCancelled {
                    do { try await Task.sleep(for: .milliseconds(450)) } catch { return }
                    await greetNearbyEmployees()
                }
            }
        }
    }

    @MainActor
    private func roamWithPet() async {
        defer { petWalking = false; petCompanion = nil }
        let tick = 0.048
        while !Task.isCancelled {
            guard let goal = petStops.filter({ abs($0.x - petPosition.x) > 0.09 }).randomElement() else { return }
            let step: CGFloat = goal.x > petPosition.x ? 0.004 : -0.004
            var blockedTicks = 0
            while !Task.isCancelled && abs(goal.x - petPosition.x) > abs(step) {
                if Date() < petPauseUntil {
                    petWalking = false
                    do { try await Task.sleep(for: .milliseconds(90)) } catch { return }
                    continue
                }
                if await greetPetCompanion() { continue }
                let next = CGPoint(x: petPosition.x + step, y: goal.y)
                let blocked = positions.values.contains {
                    abs($0.x - next.x) < 0.026 && abs($0.y - next.y) < 0.029
                }
                if blocked {
                    petWalking = false
                    blockedTicks += 1
                    if blockedTicks > 10 { break }
                    do { try await Task.sleep(for: .milliseconds(120)) } catch { return }
                    continue
                }
                blockedTicks = 0
                petFacingRight = step > 0
                petWalking = true
                withAnimation(.linear(duration: tick)) { petPosition = next }
                do { try await Task.sleep(for: .seconds(tick)) } catch { return }
            }
            petWalking = false
            for _ in 0..<Int.random(in: 2...7) {
                if Date() >= petPauseUntil { _ = await greetPetCompanion() }
                do { try await Task.sleep(for: .milliseconds(550)) } catch { return }
            }
        }
    }

    @MainActor
    private func greetPetCompanion() async -> Bool {
        let now = Date()
        let candidates = staff + (brain.map { [$0] } ?? [])
        guard let member = candidates.first(where: { member in
            guard status(member) == "空闲", greeting[member.id] == nil,
                  let point = positions[member.id],
                  now.timeIntervalSince(lastPetGreeting[member.id] ?? .distantPast) > 18 else { return false }
            return (0.027...0.075).contains(abs(point.x - petPosition.x))
                && abs(point.y - petPosition.y) < 0.071
        }), let point = positions[member.id] else { return false }

        petWalking = false
        petCompanion = member.id
        lastPetGreeting[member.id] = now
        petFacingRight = point.x > petPosition.x
        if petFacingRight { facingLeft.insert(member.id) }
        else { facingLeft.remove(member.id) }
        petReaction = UUID()
        defer { petCompanion = nil }
        do { try await Task.sleep(for: .milliseconds(1150)) } catch { return false }
        return true
    }

    @MainActor
    private func greetNearbyEmployees() async {
        let now = Date()
        let candidates = staff.filter { member in
            guard status(member) == "空闲", greeting[member.id] == nil, petCompanion != member.id,
                  let point = positions[member.id] else { return false }
            let inHall = point.y >= 0.425 && point.y <= 0.54
            return inHall &&
                now.timeIntervalSince(lastGreeting[member.id] ?? .distantPast) > 18
        }.shuffled()
        for (index, member) in candidates.enumerated() {
            guard let point = positions[member.id],
                  let peer = candidates.dropFirst(index + 1).first(where: { other in
                      guard let otherPoint = positions[other.id] else { return false }
                      let distance = point.distance(to: otherPoint)
                      let sameArea = (point.y < 0.56) == (otherPoint.y < 0.56)
                      return sameArea && (0.042...0.092).contains(distance) &&
                          abs(point.x - otherPoint.x) > 0.019 &&
                          (walking.contains(member.id) || walking.contains(other.id))
                  }), let peerPoint = positions[peer.id] else { continue }
            greeting[member.id] = peer.id
            greeting[peer.id] = member.id
            lastGreeting[member.id] = now
            lastGreeting[peer.id] = now
            if point.x < peerPoint.x {
                facingLeft.remove(member.id)
                facingLeft.insert(peer.id)
            } else {
                facingLeft.insert(member.id)
                facingLeft.remove(peer.id)
            }
            do { try await Task.sleep(for: .seconds(Double.random(in: 1.2...2.1))) }
            catch { endGreeting(member.id); return }
            endGreeting(member.id)
            return
        }
    }

    @MainActor
    private func endGreeting(_ id: String) {
        if let other = greeting.removeValue(forKey: id), greeting[other] == id {
            greeting.removeValue(forKey: other)
        }
    }

    @MainActor
    private func runBrainRoutine(_ id: String, chair: CGPoint, onDuty: Bool) async {
        let chairSide = CGPoint(x: 0.354, y: 0.189)
        let officeSide = CGPoint(x: 0.381, y: 0.328)
        let doorway = CGPoint(x: 0.381, y: 0.466)
        defer { walking.remove(id); breaks.removeValue(forKey: id); breakSpots.removeValue(forKey: id) }
        if let current = positions[id], current != chair {
            let route = brainRoute.isEmpty ? [chairSide, officeSide, doorway] : brainRoute
            let nearest = route.indices.min {
                route[$0].distance(to: current) < route[$1].distance(to: current)
            } ?? 0
            guard await followPassage(id, via: Array(route.prefix(nearest + 1).reversed())) else { return }
        }
        positions[id] = chair
        brainRoute = []
        guard !onDuty else { return }
        while !Task.isCancelled {
            do { try await Task.sleep(for: .seconds(Double.random(in: 5...15))) } catch { return }
            let mainHall = CGPoint(x: 0.795, y: 0.473)
            let options: [(OfficeBreak, [CGPoint])] = [
                (.stretch, [officeSide, CGPoint(x: 0.310, y: 0.343)]),
                (.stroll, [officeSide, doorway, CGPoint(x: 0.478, y: 0.468)]),
                (.coffee, [officeSide, doorway, mainHall, CGPoint(x: 0.795, y: 0.878), CGPoint(x: 0.921, y: 0.878)]),
                (.exercise, [officeSide, doorway, mainHall, CGPoint(x: 0.795, y: 0.948), CGPoint(x: 0.881, y: 0.948)])
            ]
            let available = options.filter { option in
                guard let spot = option.1.last else { return false }
                return !breakSpots.values.contains { $0.distance(to: spot) < 0.05 }
            }
            guard let (activity, outbound) = available.randomElement(), let spot = outbound.last else { continue }
            breakSpots[id] = spot
            brainRoute = [chairSide] + outbound
            guard await followPassage(id, fromSeat: chairSide, via: outbound) else { return }
            walking.remove(id)
            breaks[id] = activity
            do { try await Task.sleep(for: .seconds(Double.random(in: 3...7))) } catch { return }
            breaks.removeValue(forKey: id)
            guard await followPassage(id, via: Array(brainRoute.dropLast().reversed())) else { return }
            walking.remove(id)
            breakSpots.removeValue(forKey: id)
            positions[id] = chair
            brainRoute = []
        }
    }

    @MainActor
    private func enterPassage() async -> UUID? {
        guard !Task.isCancelled else { return nil }
        let ticket = UUID()
        passageQueue.append(ticket)
        while passageQueue.first != ticket {
            do { try await Task.sleep(for: .milliseconds(90)) }
            catch { leavePassage(ticket); return nil }
        }
        guard !Task.isCancelled else { leavePassage(ticket); return nil }
        return ticket
    }

    @MainActor
    private func leavePassage(_ ticket: UUID) {
        passageQueue.removeAll { $0 == ticket }
    }

    @MainActor
    private func followPassage(_ id: String, fromSeat: CGPoint? = nil, via points: [CGPoint]) async -> Bool {
        guard let ticket = await enterPassage() else { return false }
        defer { leavePassage(ticket) }
        if let fromSeat { positions[id] = fromSeat }
        for point in points {
            guard await walk(id, to: point) else { return false }
        }
        return true
    }

    @MainActor
    private func walk(_ id: String, to point: CGPoint) async -> Bool {
        guard let start = positions[id] else { return false }
        let distance = start.distance(to: point)
        guard distance > 0.0005 else { return true }
        let dx = point.x - start.x
        let dy = point.y - start.y
        let vertical = abs(dy) * 941 / 1672 > abs(dx)
        let direction = vertical ? (dy < 0 ? 1 : 2) : 0
        let tick = 0.04
        let steps = max(1, Int(ceil(distance / (0.085 * tick))))
        defer { yielding.remove(id) }
        for step in 1...steps {
            guard !Task.isCancelled else { return false }
            let fraction = CGFloat(step) / CGFloat(steps)
            let next = CGPoint(x: start.x + dx * fraction, y: start.y + dy * fraction)
            var waitingTicks = 0
            while !Task.isCancelled {
                guard let here = positions[id] else { return false }
                let occupied = positions.contains { other, position in
                    other != id && next.distance(to: position) < 0.034 &&
                    next.distance(to: position) <= here.distance(to: position)
                }
                if !occupied && greeting[id] == nil && petCompanion != id { break }
                if occupied && greeting[id] == nil && petCompanion != id {
                    walking.remove(id)
                    yielding.insert(id)
                    waitingTicks += 1
                    if waitingTicks >= 55 {
                        movementRetry[id, default: 0] += 1
                        return false
                    }
                }
                do { try await Task.sleep(for: .milliseconds(130)) } catch { return false }
            }
            guard !Task.isCancelled else { return false }
            // Keep the same facing and stride for the entire segment.
            walkDirection[id] = direction
            if !vertical, dx < 0 { facingLeft.insert(id) }
            else { facingLeft.remove(id) }
            yielding.remove(id)
            walking.insert(id)
            withAnimation(.linear(duration: tick)) { positions[id] = next }
            do { try await Task.sleep(for: .seconds(tick)) } catch { return false }
        }
        return true
    }

    private func avatar(_ agent: Agent, working: Bool, standing: Bool = false) -> some View {
        let activity = breaks[agent.id]
        let needsSeat = activity == .game || activity == .video || activity == .read
        let availableActivity = standing && needsSeat ? nil : activity
        let withPet = petCompanion == agent.id && status(agent) == "空闲"
        let greetingSomeone = withPet || greeting[agent.id] != nil
        return Button { pick(agent) } label: {
            PixelOfficeAvatar(costume: costumes[agent.id] ?? "Cast0", working: working, walking: walking.contains(agent.id) && !greetingSomeone, direction: walkDirection[agent.id] ?? 0, activity: greetingSomeone ? .wave : yielding.contains(agent.id) ? .stroll : availableActivity ?? (standing ? .stroll : nil), carryingWater: carryingWater.contains(agent.id))
                .scaleEffect(x: (walking.contains(agent.id) || yielding.contains(agent.id) || greetingSomeone) && facingLeft.contains(agent.id) ? -1 : 1, y: 1)
                .accessibilityHidden(true)
        }.buttonStyle(.plain)
            .accessibilityLabel(agent.name + " · " + status(agent))
            .help(agent.name + " · " + (withPet ? "和宠物玩" : greetingSomeone ? "和同事打招呼" : breaks[agent.id]?.label ?? status(agent)))
    }
}

struct Office: NSViewRepresentable {
    let rooms: [String]
    let statuses: [String]
    let dispatched: [String: String]
    let selected: String
    let reset: Int
    let select: (String) -> Void

    final class OfficeSceneView: SCNView {
        var onScroll: ((CGFloat) -> Void)?
        override func scrollWheel(with event: NSEvent) {
            onScroll?(event.scrollingDeltaY)
        }
    }

    final class Coordinator: NSObject {
        let scene = SCNScene()
        var actors: [String: SCNNode] = [:]
        var cards: [String: SCNNode] = [:]
        var shown: [String: String] = [:]
        var loaded = false
        let lounge = SCNVector3(-4.55, 0, 2.7)
        var builtRooms: [String] = []
        var stations: [String: SCNNode] = [:]
        var lamps: [String: SCNNode] = [:]
        var rings: [String: SCNNode] = [:]
        var selected: ((String) -> Void)?
        var statuses: [String: String] = [:]
        weak var view: SCNView?
        var lastReset = 0
        var initialCamera = SCNVector3Zero
        var initialScale: Double = 4.4

        @objc func pan(_ gesture: NSPanGestureRecognizer) {
            guard let view, let camera = view.pointOfView else { return }
            let delta = gesture.translation(in: view)
            gesture.setTranslation(.zero, in: view)
            let factor = 2 * (camera.camera?.orthographicScale ?? 4.4) / Double(max(view.bounds.height, 1))
            let right = camera.simdWorldRight
            let up = camera.simdWorldUp
            camera.simdPosition -= right * Float(Double(delta.x) * factor)
            camera.simdPosition -= up * Float(Double(delta.y) * factor)
        }

        @objc func click(_ recognizer: NSClickGestureRecognizer) {
            guard let view else { return }
            for result in view.hitTest(recognizer.location(in: view), options: nil) {
                var node: SCNNode? = result.node
                while let current = node {
                    if let name = current.name, stations[name] != nil { selected?(name); return }
                    node = current.parent
                }
            }
        }

        func geometry(_ geometry: SCNGeometry, color: NSColor, at position: SCNVector3, in parent: SCNNode) -> SCNNode {
            geometry.firstMaterial?.diffuse.contents = color
            let node = SCNNode(geometry: geometry)
            node.position = position
            parent.addChildNode(node)
            return node
        }

        func build(rooms: [String]) {
            builtRooms = rooms
            stations.values.forEach { $0.removeFromParentNode() }
            stations.removeAll()
            lamps.removeAll()
            actors.removeAll()
            cards.removeAll()
            shown.removeAll()
            loaded = false
            rings.removeAll()
            statuses.removeAll()
            if scene.rootNode.childNodes.isEmpty {
                scene.background.contents = NSColor(calibratedRed: 0.043, green: 0.063, blue: 0.106, alpha: 1)
                let root = scene.rootNode
                let oak = NSColor(calibratedRed: 0.65, green: 0.46, blue: 0.30, alpha: 1)
                let plaster = NSColor(calibratedWhite: 0.78, alpha: 1)
                _ = geometry(SCNBox(width: 12, height: 0.34, length: 9, chamferRadius: 0.22), color: oak, at: .init(-0.5,-0.31,0.55), in: root)
                _ = geometry(SCNBox(width: 12, height: 1.65, length: 0.18, chamferRadius: 0.04), color: plaster, at: .init(-0.5,0.68,-3.86), in: root)
                _ = geometry(SCNBox(width: 0.18, height: 1.65, length: 9, chamferRadius: 0.04), color: plaster, at: .init(-6.42,0.68,0.55), in: root)
                for x in [-4.8, -1.8, 1.2, 4.2] {
                    _ = geometry(SCNBox(width: 2.35, height: 0.72, length: 0.045, chamferRadius: 0.05), color: .systemTeal.blended(withFraction: 0.42, of: .white) ?? .white, at: .init(x,0.88,-3.75), in: root)
                }
                let sofa = NSColor(calibratedRed: 0.24, green: 0.49, blue: 0.44, alpha: 1)
                _ = geometry(SCNBox(width: 2.1, height: 0.045, length: 2.55, chamferRadius: 0.14), color: .systemBrown.blended(withFraction: 0.35, of: .white) ?? .brown, at: .init(-4.85,-0.11,2.24), in: root)
                _ = geometry(SCNBox(width: 1.65, height: 0.38, length: 0.83, chamferRadius: 0.12), color: sofa, at: .init(lounge.x,0.14,lounge.z), in: root)
                _ = geometry(SCNBox(width: 1.65, height: 0.65, length: 0.20, chamferRadius: 0.08), color: sofa, at: .init(lounge.x,0.30,lounge.z - 0.36), in: root)
                _ = geometry(SCNCylinder(radius: 0.34, height: 0.25), color: oak, at: .init(-4.75,0.04,3.32), in: root)
                for point in [SCNVector3(-5.65,0,-2.9), SCNVector3(4.9,0,-3.15)] {
                    _ = geometry(SCNCylinder(radius: 0.22, height: 0.35), color: .systemOrange, at: .init(point.x,0.05,point.z), in: root)
                    _ = geometry(SCNSphere(radius: 0.32), color: .systemGreen, at: .init(point.x,0.47,point.z), in: root)
                }
                let partition = NSColor(calibratedRed: 0.23, green: 0.24, blue: 0.34, alpha: 1)
                let carpet = NSColor(calibratedRed: 0.43, green: 0.49, blue: 0.68, alpha: 1)
                for row in 0..<23 {
                    let z = Double(row) * 0.38 - 3.69
                    _ = geometry(SCNBox(width: 11.8, height: 0.008, length: 0.012, chamferRadius: 0), color: oak.blended(withFraction: 0.15, of: .white) ?? oak, at: .init(-0.5,-0.135,z), in: root)
                }
                _ = geometry(SCNBox(width: 0.15, height: 0.78, length: 2.6, chamferRadius: 0.025), color: partition, at: .init(-3.55,0.25,3.62), in: root)
                _ = geometry(SCNBox(width: 1.58, height: 0.78, length: 0.15, chamferRadius: 0.025), color: partition, at: .init(-5.60,0.25,1.18), in: root)
                _ = geometry(SCNBox(width: 2.65, height: 0.04, length: 1.92, chamferRadius: 0.14), color: carpet, at: .init(3.56,-0.10,3.90), in: root)
                _ = geometry(SCNBox(width: 1.44, height: 0.54, length: 0.71, chamferRadius: 0.18), color: plaster, at: .init(3.56,0.22,3.90), in: root)
                for x in [3.05, 4.07] {
                    for z in [3.34, 4.46] {
                        _ = geometry(SCNBox(width: 0.37, height: 0.35, length: 0.32, chamferRadius: 0.09), color: partition, at: .init(x,0.10,z), in: root)
                    }
                }
                let camera = SCNNode()
                camera.camera = SCNCamera()
                camera.camera?.usesOrthographicProjection = true
                camera.camera?.orthographicScale = 4.4
                camera.position = .init(0, 16, 6.8)
                camera.look(at: .init(-0.45,0,0.45))
                scene.rootNode.addChildNode(camera)
                view?.pointOfView = camera
                initialCamera = camera.position
                let light = SCNNode()
                light.light = SCNLight()
                light.light?.type = .omni
                light.light?.intensity = 1000
                light.position = .init(1,8,5)
                scene.rootNode.addChildNode(light)
                let ambient = SCNNode()
                ambient.light = SCNLight()
                ambient.light?.type = .ambient
                ambient.light?.intensity = 570
                scene.rootNode.addChildNode(ambient)
            }
            for (index, room) in rooms.enumerated() {
                let station = SCNNode()
                station.name = room
                station.position = .init(Float(index % 3 - 1) * 3.25, 0, Float(index / 3) * 3.3 - 1.55)
                scene.rootNode.addChildNode(station)
                stations[room] = station
                let deskColor = NSColor(calibratedWhite: 0.84, alpha: 1)
                let metal = NSColor(calibratedWhite: 0.20, alpha: 1)
                _ = geometry(SCNBox(width: 2.38, height: 0.045, length: 1.88, chamferRadius: 0.13), color: NSColor(calibratedRed: 0.43, green: 0.49, blue: 0.68, alpha: 1), at: .init(0,-0.11,0), in: station)
                rings[room] = geometry(SCNBox(width: 1.78, height: 0.06, length: 0.08, chamferRadius: 0.02), color: .systemTeal, at: .init(0,0.01,0.93), in: station)
                for x in [-0.68, 0.68] {
                    _ = geometry(SCNBox(width: 0.10, height: 0.65, length: 0.63, chamferRadius: 0.025), color: metal, at: .init(x,0.23,-0.18), in: station)
                }
                _ = geometry(SCNBox(width: 1.68, height: 0.10, length: 0.82, chamferRadius: 0.07), color: deskColor, at: .init(0,0.55,-0.18), in: station)
                _ = geometry(SCNBox(width: 0.76, height: 0.45, length: 0.09, chamferRadius: 0.05), color: metal, at: .init(-0.23,0.87,-0.37), in: station)
                let screen = geometry(SCNBox(width: 0.67, height: 0.35, length: 0.02, chamferRadius: 0.02), color: .systemTeal, at: .init(-0.23,0.87,-0.315), in: station)
                screen.geometry?.firstMaterial?.emission.contents = NSColor.systemTeal.withAlphaComponent(0.30)
                _ = geometry(SCNBox(width: 0.4, height: 0.028, length: 0.14, chamferRadius: 0.02), color: metal, at: .init(-0.23,0.61,0.05), in: station)
                _ = geometry(SCNBox(width: 0.46, height: 0.13, length: 0.43, chamferRadius: 0.06), color: metal, at: .init(0.42,0.20,0.47), in: station)
                _ = geometry(SCNBox(width: 0.46, height: 0.40, length: 0.10, chamferRadius: 0.06), color: metal, at: .init(0.42,0.41,0.68), in: station)
                let actor = SCNNode()
                station.addChildNode(actor)
                actors[room] = actor
                _ = geometry(SCNCapsule(capRadius: 0.16, height: 0.43), color: .systemBlue, at: .init(0,0.39,0), in: actor)
                _ = geometry(SCNSphere(radius: 0.15), color: .systemBrown.blended(withFraction: 0.55, of: .white) ?? .white, at: .init(0,0.67,0), in: actor)
                lamps[room] = geometry(SCNSphere(radius: 0.065), color: .gray, at: .init(0.62,0.68,-0.09), in: station)
                let card = geometry(SCNBox(width: 0.53, height: 0.34, length: 0.06, chamferRadius: 0.04), color: .systemYellow, at: .init(0,0,0), in: station)
                card.constraints = [SCNBillboardConstraint()]
                card.isHidden = true
                cards[room] = card

                let text = SCNText(string: room, extrusionDepth: 0.04)
                text.font = .systemFont(ofSize: 3.6, weight: .semibold)
                let label = geometry(text,color:.white,at:.init(0,0.28,1.13),in:station)
                let (low, high) = label.boundingBox
                label.pivot = SCNMatrix4MakeTranslation((low.x + high.x)/2, 0, 0)
                label.scale = .init(0.045,0.045,0.045)
                label.constraints = [SCNBillboardConstraint()]
            }
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeNSView(context: Context) -> SCNView {
        let view = OfficeSceneView()
        view.scene = context.coordinator.scene
        view.antialiasingMode = .multisampling4X
        view.allowsCameraControl = false
        view.rendersContinuously = true
        context.coordinator.view = view
        context.coordinator.build(rooms: rooms)
        view.addGestureRecognizer(NSClickGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.click(_:))))
        let pan = NSPanGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.pan(_:)))
        view.addGestureRecognizer(pan)
        view.onScroll = { [weak view] amount in
            guard let camera = view?.pointOfView?.camera else { return }
            camera.orthographicScale = max(2.2, min(8.5, camera.orthographicScale * exp(-Double(amount) * 0.012)))
        }
        return view
    }

    func updateNSView(_ view: SCNView, context: Context) {
        let coordinator = context.coordinator
        coordinator.selected = select
        if coordinator.builtRooms != rooms {
            coordinator.build(rooms: rooms)
        }
        if coordinator.lastReset != reset {
            coordinator.lastReset = reset
            view.pointOfView?.position = coordinator.initialCamera
            view.pointOfView?.camera?.orthographicScale = coordinator.initialScale
        }
        for (index, pair) in zip(rooms, statuses).enumerated() {
            let (room, status) = pair
            if let station = coordinator.stations[room], let card = coordinator.cards[room] {
                let task = dispatched[room]
                if coordinator.shown[room] != task {
                    coordinator.shown[room] = task
                    card.removeAllActions()
                    card.isHidden = task == nil
                    let desk = SCNVector3(-0.28, 1.08, 0.18)
                    if task != nil, coordinator.loaded, let brain = rooms.first.flatMap({ coordinator.stations[$0] }) {
                        card.position = station.convertPosition(.init(0, 1.4, 0), from: brain)
                        let mid = SCNVector3(card.position.x / 2, 2.15, card.position.z / 2)
                        card.runAction(.sequence([.move(to: mid, duration: 0.32), .move(to: desk, duration: 0.32)]))
                    } else {
                        card.position = desk
                    }
                }
                if coordinator.statuses[room] != status, let actor = coordinator.actors[room] {
                    let rest = SCNVector3(Double(coordinator.lounge.x) + Double(index % 3 - 1) * 0.40, 0.16, Double(coordinator.lounge.z) + Double(index / 3) * 0.54)
                    let destination = status == "空闲" && index != 0 ? station.convertPosition(rest, from: coordinator.scene.rootNode) : SCNVector3(0.42, 0, 0.28)
                    actor.removeAllActions()
                    if coordinator.loaded {
                        let walk = SCNAction.move(to: destination, duration: 0.85)
                        walk.timingMode = .easeInEaseOut
                        actor.runAction(walk)
                    } else { actor.position = destination }
                }
            }
            coordinator.rings[room]?.opacity = room == selected ? 1 : 0.22
            guard coordinator.statuses[room] != status, let lamp = coordinator.lamps[room] else { continue }
            coordinator.statuses[room] = status
            let color: NSColor = status == "工作中" ? .systemGreen : status == "排队中" ? .systemOrange : .gray
            lamp.geometry?.firstMaterial?.diffuse.contents = color
            lamp.geometry?.firstMaterial?.emission.contents = status == "空闲" ? NSColor.black : color.withAlphaComponent(0.45)
            lamp.removeAllActions()
            lamp.position.y = 0.68
            if status == "工作中" {
                let up = SCNAction.moveBy(x:0,y:0.035,z:0.027,duration:0.32)
                lamp.runAction(.repeatForever(.sequence([up,up.reversed()])))
            }
        }
        coordinator.loaded = true
    }
}

struct SplashWebView: NSViewRepresentable {
    let url: URL
    let customTitle: String?
    let customButton: String?
    let onFinish: () -> Void

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        let customTitle: String?
        let customButton: String?
        let onFinish: () -> Void
        init(customTitle: String?, customButton: String?, onFinish: @escaping () -> Void) {
            self.customTitle = customTitle
            self.customButton = customButton
            self.onFinish = onFinish
        }
        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            DispatchQueue.main.async { self.onFinish() }
        }
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            if let t = customTitle, !t.isEmpty, let b = customButton, !b.isEmpty {
                let tJson = (try? String(data: JSONSerialization.data(withJSONObject: [t]), encoding: .utf8)) ?? "[]"
                let bJson = (try? String(data: JSONSerialization.data(withJSONObject: [b]), encoding: .utf8)) ?? "[]"
                let js = """
                (() => {
                  const t = (\(tJson))[0];
                  const b = (\(bJson))[0];
                  const h = document.getElementById('introTitle');
                  const btn = document.getElementById('enterLibrary');
                  if (h && t) {
                    h.setAttribute('aria-label', t);
                    h.querySelectorAll('.studio-type-texture,.studio-type-fill').forEach(el => el.textContent = t);
                    if (!h.querySelector('.studio-type-fill')) h.textContent = t;
                  }
                  if (btn && b) btn.textContent = b;
                })();
                """
                webView.evaluateJavaScript(js, completionHandler: nil)
            }
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(customTitle: customTitle, customButton: customButton, onFinish: onFinish) }

    func makeNSView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.userContentController.add(context.coordinator, name: "enterWorkbench")
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.setValue(false, forKey: "drawsBackground")
        webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        return webView
    }

    func updateNSView(_ nsView: WKWebView, context: Context) {}
}

struct SplashVideoView: NSViewRepresentable {
    let url: URL

    final class Coordinator {
        var looper: AVPlayerLooper?
        var player: AVQueuePlayer?
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeNSView(context: Context) -> AVPlayerView {
        let view = AVPlayerView()
        view.controlsStyle = .none
        view.videoGravity = .resizeAspectFill
        let item = AVPlayerItem(url: url)
        let queue = AVQueuePlayer()
        queue.isMuted = true
        context.coordinator.looper = AVPlayerLooper(player: queue, templateItem: item)
        context.coordinator.player = queue
        view.player = queue
        queue.play()
        return view
    }

    func updateNSView(_ nsView: AVPlayerView, context: Context) {}
}

struct LankouSplashView: View {
    @ObservedObject var theme: ThemeStore
    let onFinish: () -> Void
    @State private var pulse = false

    private var logoImage: NSImage? {
        Bundle.main.url(forResource: "LankouLogo", withExtension: "png").flatMap { NSImage(contentsOf: $0) }
    }

    var body: some View {
        let mode = SplashMode(rawValue: theme.splashMode) ?? .lankou
        let customURL = theme.customSplashPath.isEmpty ? nil : URL(fileURLWithPath: theme.customSplashPath)
        let ext = customURL?.pathExtension.lowercased() ?? ""

        ZStack {
            if mode == .custom, let url = customURL, FileManager.default.fileExists(atPath: url.path) {
                if ["mp4", "mov", "m4v"].contains(ext) {
                    SplashVideoView(url: url).ignoresSafeArea()
                    customOverlay(minimalButtonOnly: false)
                } else if ["html", "htm"].contains(ext) {
                    SplashWebView(url: url, customTitle: nil, customButton: nil, onFinish: onFinish).ignoresSafeArea()
                    VStack {
                        Spacer()
                        HStack {
                            Spacer()
                            enterButton(theme.splashButton).padding(24)
                        }
                    }
                } else {
                    if ext == "gif" {
                        SplashWebView(url: url, customTitle: nil, customButton: nil, onFinish: onFinish).ignoresSafeArea()
                    } else if let img = NSImage(contentsOf: url) {
                        Image(nsImage: img).resizable().scaledToFill().ignoresSafeArea()
                    }
                    customOverlay(minimalButtonOnly: false)
                }
            } else if mode == .minimal {
                RadialGradient(colors: [theme.accent.opacity(0.28), theme.bg], center: .center, startRadius: 20, endRadius: 620)
                    .ignoresSafeArea()
                VStack(spacing: 22) {
                    ZStack {
                        Circle()
                            .stroke(theme.accent.opacity(0.5), lineWidth: 2)
                            .frame(width: 146, height: 146)
                            .scaleEffect(pulse ? 1.08 : 0.96)
                        if let logoImage {
                            Image(nsImage: logoImage)
                                .resizable().scaledToFit()
                                .frame(width: 88, height: 88)
                                .clipShape(RoundedRectangle(cornerRadius: 22))
                        }
                    }
                    .onAppear {
                        withAnimation(.easeInOut(duration: 1.6).repeatForever(autoreverses: true)) { pulse = true }
                    }
                    Text(theme.splashTitle.isEmpty ? "Lankou-工作台" : theme.splashTitle)
                        .font(.system(size: 34, weight: .bold, design: .rounded))
                        .foregroundStyle(LankouTheme.ink)
                    enterButton(theme.splashButton)
                }
            } else if let url = Bundle.main.url(forResource: "intro", withExtension: "html") {
                SplashWebView(url: url, customTitle: theme.splashTitle, customButton: theme.splashButton, onFinish: onFinish)
                    .ignoresSafeArea()
            }
        }
    }

    private func customOverlay(minimalButtonOnly: Bool) -> some View {
        VStack(spacing: 16) {
            Spacer()
            if !minimalButtonOnly, !theme.splashTitle.isEmpty {
                Text(theme.splashTitle)
                    .font(.system(size: 36, weight: .bold, design: .rounded))
                    .foregroundStyle(.white)
                    .shadow(color: .black.opacity(0.65), radius: 14, y: 3)
            }
            enterButton(theme.splashButton)
                .padding(.bottom, 56)
        }
    }

    private func enterButton(_ title: String) -> some View {
        Button(action: onFinish) {
            Text(title.isEmpty ? "进入工作台" : title)
                .font(.callout.weight(.semibold))
                .foregroundStyle(.white)
                .padding(.horizontal, 26)
                .padding(.vertical, 11)
                .background(theme.accent.opacity(0.85), in: RoundedRectangle(cornerRadius: 12))
                .overlay { RoundedRectangle(cornerRadius: 12).strokeBorder(Color.white.opacity(0.45), lineWidth: 1) }
                .shadow(color: theme.accent.opacity(0.45), radius: 16)
        }
        .buttonStyle(.plain)
        .keyboardShortcut(.defaultAction)
    }
}

struct DesktopPetView: View {
    @ObservedObject var app: Workbench
    @ObservedObject var theme: ThemeStore
    @State private var reaction: UUID?
    @State private var showBubble = true
    @State private var shownNotice: PetTaskNotice?

    private func openWorkbench() {
        NSApp.activate(ignoringOtherApps: true)
        NSApp.windows.first(where: { !($0 is NSPanel) })?.makeKeyAndOrderFront(nil)
    }

    private var activeTaskText: String? {
        if let running = app.jobs.last(where: { $0.status == "运行中" }) {
            return "\(running.agent) 正在处理：\(running.project)"
        }
        return nil
    }

    var body: some View {
        let size = CGFloat(theme.petSize)
        let template = PetTemplate(rawValue: theme.petTemplate) ?? .dog
        let bubbleText = shownNotice?.text ?? activeTaskText ?? theme.petBubbleText

        VStack(spacing: 6) {
            Group {
                if theme.petShowBubble && (showBubble || shownNotice != nil) && !bubbleText.isEmpty {
                    Text(bubbleText)
                        .font(.caption2.weight(.medium))
                        .foregroundStyle(LankouTheme.ink)
                        .lineLimit(2)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(theme.panel.opacity(0.92), in: RoundedRectangle(cornerRadius: 10))
                        .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(theme.accent.opacity(0.55), lineWidth: 1) }
                        .shadow(color: .black.opacity(0.35), radius: 6, y: 2)
                        .onTapGesture {
                            if shownNotice != nil { openWorkbench(); shownNotice = nil }
                        }
                }
            }
            .frame(height: 43, alignment: .bottom)

            ZStack {
                InteractiveZodiacPet(pet: template, size: size, reaction: reaction)
                    .id(template)

                if activeTaskText != nil {
                    Circle()
                        .fill(Color.green)
                        .frame(width: 10, height: 10)
                        .overlay { Circle().strokeBorder(.white, lineWidth: 1.5) }
                        .offset(x: size * 0.36, y: -size * 0.34)
                }
            }

            Text(theme.petName.isEmpty ? "小蓝" : theme.petName)
                .font(.caption2.weight(.semibold))
                .foregroundStyle(LankouTheme.ink)
                .padding(.horizontal, 7).padding(.vertical, 2)
                .background(Color.black.opacity(0.45), in: Capsule())
        }
        .padding(8)
        .contentShape(Rectangle())
        .onTapGesture(count: 2) { openWorkbench() }
        .onTapGesture(count: 1) { reaction = UUID() }
        .task(id: app.petTaskNotice?.id) {
            shownNotice = nil
            guard theme.petEnabled, let notice = app.petTaskNotice else { return }
            shownNotice = notice
            reaction = UUID()
            do { try await Task.sleep(for: .seconds(12)) } catch { return }
            shownNotice = nil
        }
        .onChange(of: theme.petEnabled) { if !theme.petEnabled { shownNotice = nil } }
        .accessibilityAddTraits(.isButton)
        .accessibilityAction(named: Text("摸摸宠物")) { reaction = UUID() }
        .contextMenu {
            Button("唤起 Lankou-工作台") { openWorkbench() }
            if let notice = app.petTaskNotice {
                Button("查看最近任务提醒") { shownNotice = notice; reaction = UUID() }
            }
            Button("摸摸宠物") { reaction = UUID() }
            Button(showBubble ? "隐藏状态气泡" : "显示状态气泡") { showBubble.toggle() }
            Divider()
            Button("关闭宠物") { theme.petEnabled = false }
        }
    }
}

@MainActor final class DesktopPetController {
    static let shared = DesktopPetController()
    private var panel: NSPanel?

    func sync(app: Workbench, theme: ThemeStore) {
        if !theme.petEnabled {
            panel?.orderOut(nil)
            return
        }
        if panel == nil {
            let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1200, height: 800)
            let p = NSPanel(
                contentRect: NSRect(x: screen.maxX - 230, y: screen.minY + 40, width: 210, height: 210),
                styleMask: [.borderless, .nonactivatingPanel],
                backing: .buffered,
                defer: false
            )
            p.level = .floating
            p.isOpaque = false
            p.backgroundColor = .clear
            p.hasShadow = false
            p.isMovableByWindowBackground = true
            p.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
            let content = NSView(frame: NSRect(x: 0, y: 0, width: 210, height: 210))
            let petView = NSHostingView(rootView: DesktopPetView(app: app, theme: theme))
            if #available(macOS 13.0, *) {
                petView.sizingOptions = []
            }
            petView.frame = content.bounds
            petView.autoresizingMask = [.width, .height]
            content.addSubview(petView)
            p.contentView = content
            panel = p
        }
        panel?.orderFrontRegardless()
    }
}

struct MainView: View {
    @StateObject private var app = Workbench()
    @StateObject private var theme = ThemeStore.shared
    @State private var editing: Agent?
    @State private var editingFocused = false
    @State private var showingAddAgentMarket = false
    @State private var pendingDelete: Agent?
    @State private var deleteError = ""
    @State private var page: WorkbenchPage = .chat
    @State private var showSplash = ThemeStore.shared.splashMode != SplashMode.none.rawValue
    @State private var addingProject = false
    @State private var newProjectName = ""
    @State private var projectError = ""
    @State private var officeSelectedAgent: String? = nil
    @State private var officeSelectedTask: String?
    @State private var officePanelOpen = false
    @State private var officeInput = ""
    @State private var fileFilterAgent = "all"
    @State private var fileSearch = ""
    @State private var toolbarTip: String? = nil
    @State private var columnVisibility: NavigationSplitViewVisibility = .all
    @State private var collapsedProjects: Set<String> = []
    @State private var projectsSectionCollapsed = false
    @State private var addingAutomation = false
    @State private var newAutoName = ""
    @State private var newAutoSchedule = "每天 10:00"
    @State private var newAutoPrompt = ""
    @FocusState private var composing: Bool

    private var visibleJobs: [Job] {
        let base = app.agentJobs.filter { app.selected == "总控" || $0.project == app.selected }
        if app.executor == "brain" && app.selected == "总控" {
            return base.filter { $0.parent == nil }
        }
        return base
    }

    private func childJobs(of parentId: String) -> [Job] {
        app.jobs.filter { $0.parent == parentId }
    }

    private func parentStatus(_ job: Job) -> String? {
        let children = childJobs(of: job.id)
        guard !children.isEmpty else { return nil }
        let done = children.filter { $0.status == "已完成" }.count
        let failed = children.filter { ["失败", "已中断", "已取消"].contains($0.status) }.count
        let active = children.filter { ["运行中", "排队中"].contains($0.status) }.count
        if failed > 0 { return "有失败 · \(done)/\(children.count) 完成" }
        if done == children.count { return "子任务完成 · \(done)/\(children.count)" }
        if active > 0 { return "执行中 · \(done)/\(children.count) 完成" }
        return "等待子任务 · \(done)/\(children.count) 完成"
    }

    var body: some View {
        Group {
            if showSplash {
                LankouSplashView(theme: theme) {
                    withAnimation(.easeInOut(duration: 0.25)) { showSplash = false }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .ignoresSafeArea()
                .overlay(alignment: .bottomTrailing) {
                    Button("跳过开场") {
                        withAnimation(.easeInOut(duration: 0.25)) { showSplash = false }
                    }
                    .buttonStyle(.bordered)
                    .padding(24)
                }
                .toolbar(.hidden, for: .windowToolbar)
            } else {
                NavigationSplitView(columnVisibility: $columnVisibility) {
                List {
                HStack(spacing: 10) {
                    if let url = Bundle.main.url(forResource: "LankouLogo", withExtension: "png"),
                       let img = NSImage(contentsOf: url) {
                        Image(nsImage: img)
                            .resizable().scaledToFit()
                            .frame(width: 26, height: 26)
                            .clipShape(RoundedRectangle(cornerRadius: 7))
                    }
                    VStack(alignment: .leading, spacing: 1) {
                        Text("Lankou-工作台")
                            .font(.headline.weight(.bold))
                            .foregroundStyle(LankouTheme.ink)
                        Text("AI 多智能体总控")
                            .font(.caption2)
                            .foregroundStyle(LankouTheme.muted)
                    }
                    Spacer()
                }
                .padding(.vertical, 4)
                .listRowBackground(Color.clear)

                Section("工作台") {
                    ForEach([
                        (WorkbenchPage.chat, "对话中心", "bubble.left.and.bubble.right", 0),
                        (WorkbenchPage.skills, "技能中心", "puzzlepiece.extension", 0),
                        (WorkbenchPage.office, "像素办公室", "cube.transparent", 0),
                        (WorkbenchPage.automations, "定时任务", "clock.arrow.2.circlepath", app.automations.count),
                        (WorkbenchPage.mobile, "小助理", "iphone", 0)
                    ], id: \.0) { item in
                        Button {
                            if item.0 == .chat, app.executor != "brain",
                               let brain = app.agents.first(where: { $0.id == "brain" }) {
                                app.choose(brain)
                            }
                            page = item.0
                        } label: {
                            HStack(spacing: 8) {
                                Image(systemName: item.2)
                                    .foregroundStyle(page == item.0 ? LankouTheme.orbitCyan : theme.accent)
                                    .frame(width: 18)
                                Text(item.1)
                                    .fontWeight(page == item.0 ? .semibold : .regular)
                                Spacer()
                                if item.3 > 0 {
                                    Text("\(item.3)")
                                        .font(.caption2.monospacedDigit())
                                        .foregroundStyle(LankouTheme.muted)
                                        .padding(.horizontal, 6).padding(.vertical, 1)
                                        .background(theme.panel, in: Capsule())
                                }
                            }
                            .padding(.vertical, 2)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .listRowBackground(page == item.0 ? theme.tint : Color.clear)
                    }
                }

                Section("Agent 团队") {
                    ForEach(app.agents) { worker in
                        let active = app.jobs.contains { ($0.agentId ?? "codex") == worker.id && $0.status == "运行中" }
                        Button {
                            app.choose(worker)
                            page = .chat
                        } label: {
                            HStack(spacing: 8) {
                                AgentLogoView(logo: worker.logo, id: worker.id, name: worker.name, fallbackIcon: app.agentIcon(worker), size: 18)
                                                Text(worker.id == "brain" ? "大脑 · 总控" : worker.name)
                                    .fontWeight(worker.id == app.executor ? .semibold : .regular)
                                Spacer()
                                Circle()
                                    .fill(active ? LankouTheme.orbitCyan : (worker.ready ? Color.green : Color.orange))
                                    .frame(width: 7, height: 7)
                            }
                            .padding(.vertical, 2)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .listRowBackground(worker.id == app.executor && page == .chat ? theme.tint : Color.clear)
                        .contextMenu {
                            Button("设置…", systemImage: "gearshape") { edit(worker, focused: true) }
                            if worker.id != "brain" {
                                Button("删除…", systemImage: "trash", role: .destructive) { pendingDelete = worker }
                            }
                        }
                    }
                    Button { showingAddAgentMarket = true } label: { Label("添加 Agent", systemImage: "plus") }
                        .buttonStyle(.plain)
                        .foregroundStyle(LankouTheme.blue)
                }
                if app.executor != "brain" {
                    let keysWithItems = app.currentCatalog.filter { !$0.items.isEmpty }.map { app.executor + ":" + $0.name }
                    let allCollapsed = !keysWithItems.isEmpty && keysWithItems.allSatisfy { collapsedProjects.contains($0) }
                    Section {
                        if !projectsSectionCollapsed {
                            ForEach(app.currentCatalog) { proj in
                            let isProjSelected = proj.name == app.selected
                            let collapseKey = app.executor + ":" + proj.name
                            let isCollapsed = collapsedProjects.contains(collapseKey)
                            HStack(spacing: 5) {
                                if !proj.items.isEmpty {
                                    Button {
                                        withAnimation(.easeInOut(duration: 0.16)) {
                                            if isCollapsed { collapsedProjects.remove(collapseKey) }
                                            else { collapsedProjects.insert(collapseKey) }
                                        }
                                    } label: {
                                        Image(systemName: isCollapsed ? "chevron.right" : "chevron.down")
                                            .font(.caption2.weight(.semibold))
                                            .foregroundStyle(LankouTheme.muted)
                                            .frame(width: 14, height: 18)
                                            .contentShape(Rectangle())
                                    }
                                    .buttonStyle(.plain)
                                    .help(isCollapsed ? "展开任务列表" : "折叠任务列表")
                                } else {
                                    Spacer().frame(width: 14)
                                }
                                Button {
                                    app.selectRoom(proj.name, thread: nil)
                                    page = .chat
                                } label: {
                                    HStack(spacing: 7) {
                                        Image(systemName: isProjSelected ? "folder.fill" : "folder")
                                            .foregroundStyle(isProjSelected ? LankouTheme.orbitCyan : LankouTheme.blue)
                                            .frame(width: 16)
                                        Text(proj.name)
                                            .fontWeight(isProjSelected ? .semibold : .regular)
                                            .lineLimit(1)
                                        Spacer()
                                        if !proj.items.isEmpty {
                                            Text("\(proj.items.count)")
                                                .font(.caption2.monospacedDigit())
                                                .foregroundStyle(LankouTheme.muted)
                                                .padding(.horizontal, 6)
                                                .padding(.vertical, 1)
                                                .background(theme.panel, in: Capsule())
                                        }
                                    }
                                    .padding(.vertical, 2)
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                            }
                            .listRowBackground(isProjSelected && app.selectedThread == nil ? theme.tint : Color.clear)
                            .contextMenu {
                                if !proj.items.isEmpty {
                                    Button(isCollapsed ? "展开任务列表" : "折叠任务列表", systemImage: isCollapsed ? "chevron.down" : "chevron.right") {
                                        if isCollapsed { collapsedProjects.remove(collapseKey) }
                                        else { collapsedProjects.insert(collapseKey) }
                                    }
                                }
                                Button("打开本地文件夹", systemImage: "folder") { app.openProjectFolder(proj.name) }
                                if app.rooms.contains(proj.name) {
                                    Button("删除工作间", systemImage: "trash", role: .destructive) {
                                        Task {
                                            do { try await app.removeProject(proj.name) }
                                            catch { projectError = error.localizedDescription }
                                        }
                                    }
                                }
                            }

                            if !isCollapsed {
                                ForEach(proj.items) { item in
                                    let isItemSelected = app.selectedThread?.id == item.id
                                    Button {
                                        app.selectRoom(proj.name, thread: item)
                                        page = .chat
                                    } label: {
                                        HStack(spacing: 6) {
                                            Circle()
                                                .fill(item.status == "运行中" ? LankouTheme.orbitCyan : (item.source == "workbench" ? Color.green : LankouTheme.muted.opacity(0.6)))
                                                .frame(width: 5, height: 5)
                                            Text(item.title)
                                                .font(.caption)
                                                .foregroundStyle(isItemSelected ? LankouTheme.ink : LankouTheme.muted)
                                                .lineLimit(1)
                                            Spacer()
                                        }
                                        .padding(.leading, 24)
                                        .padding(.vertical, 1.5)
                                        .contentShape(Rectangle())
                                    }
                                    .buttonStyle(.plain)
                                    .listRowBackground(isItemSelected ? theme.tint.opacity(0.8) : Color.clear)
                                }
                            }
                        }
                        Button {
                            newProjectName = ""
                            addingProject = true
                        } label: { Label("新建工作间", systemImage: "folder.badge.plus") }
                            .buttonStyle(.plain)
                            .foregroundStyle(LankouTheme.blue)
                        }
                    } header: {
                        HStack(spacing: 6) {
                            Button {
                                withAnimation(.easeInOut(duration: 0.16)) { projectsSectionCollapsed.toggle() }
                            } label: {
                                HStack(spacing: 4) {
                                    Image(systemName: projectsSectionCollapsed ? "chevron.right" : "chevron.down")
                                        .font(.caption2)
                                    Text((app.selectedAgent?.name ?? "Agent") + " · 项目与任务")
                                }
                            }.buttonStyle(.plain)
                            Spacer()
                            if !keysWithItems.isEmpty {
                                Button {
                                    withAnimation(.easeInOut(duration: 0.16)) {
                                        if allCollapsed {
                                            for k in keysWithItems { collapsedProjects.remove(k) }
                                        } else {
                                            for k in keysWithItems { collapsedProjects.insert(k) }
                                        }
                                    }
                                } label: {
                                    Image(systemName: allCollapsed ? "rectangle.expand.vertical" : "rectangle.compress.vertical")
                                        .font(.caption2)
                                        .foregroundStyle(LankouTheme.muted)
                                }
                                .buttonStyle(.plain)
                                .help(allCollapsed ? "全部展开" : "全部折叠")
                            }
                        }
                    }
                }
            }.listStyle(.sidebar)
             .scrollContentBackground(.hidden)
             .background(theme.side)
             .navigationSplitViewColumnWidth(min: theme.compactLayout ? 185 : 210, ideal: theme.compactLayout ? 205 : 240, max: 290)
        } detail: {
            HStack(spacing: 0) {
                VStack(spacing: 0) {
                    switch page {
                    case .chat: chatPage
                    case .office: officePage
                    case .automations: automationsPage
                    case .mobile: mobilePage
                    case .skills: GitHubSkillCenter()
                    }
                    if page == .chat { composer }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(theme.bg)

                if theme.showRightPanel {
                    Divider().overlay(theme.line)
                    rightInspectorPanel
                }
            }
            .overlay(alignment: .topTrailing) {
                if let tip = toolbarTip {
                    Text(tip)
                        .font(.caption.weight(.medium))
                        .foregroundStyle(LankouTheme.ink)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(theme.panel.opacity(0.96), in: RoundedRectangle(cornerRadius: 8))
                        .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(theme.accent.opacity(0.6), lineWidth: 1) }
                        .shadow(color: .black.opacity(0.4), radius: 8, y: 3)
                        .padding(.top, 6)
                        .padding(.trailing, 16)
                        .allowsHitTesting(false)
                }
            }
            .navigationTitle(page == .chat ? (app.selectedAgent?.name ?? "Lankou-工作台") : (page == .office ? "像素办公室" : (page == .automations ? "定时任务" : page == .skills ? "技能中心" : "小助理")))
            .toolbarBackground(theme.bg, for: .windowToolbar)
            .toolbarBackground(.visible, for: .windowToolbar)
            .toolbar {
                ToolbarItemGroup {
                    Button { withAnimation(.easeOut(duration: 0.25)) { showSplash = true } } label: { Label("开场动画", systemImage: "sparkles") }
                        .onHover { toolbarTip = $0 ? "重播开场动画" : (toolbarTip == "重播开场动画" ? nil : toolbarTip) }
                        .help("重播开场动画")
                    Button { edit(app.selectedAgent) } label: { Label("设置", systemImage: "gearshape") }
                        .keyboardShortcut(",", modifiers: .command)
                        .onHover { toolbarTip = $0 ? "设置（Agent / 外观 / 桌宠）" : (toolbarTip == "设置（Agent / 外观 / 桌宠）" ? nil : toolbarTip) }
                        .help("工作台设置：Agent 与人格 / 外观与开场 / 桌面宠物 (⌘,)")
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) { theme.showRightPanel.toggle() }
                    } label: {
                        Label("产出文件", systemImage: "doc.text")
                    }
                    .onHover { toolbarTip = $0 ? "产出文件与 Agent 筛选" : (toolbarTip == "产出文件与 Agent 筛选" ? nil : toolbarTip) }
                    .help("查看与筛选各 Agent 产出的文件")
                    Button {
                        withAnimation(.easeInOut(duration: 0.2)) { theme.showRightPanel.toggle() }
                    } label: {
                        Label("右侧边栏", systemImage: "sidebar.right")
                    }
                    .onHover {
                        let text = theme.showRightPanel ? "收起右侧边栏" : "展开右侧边栏"
                        toolbarTip = $0 ? text : (toolbarTip == text ? nil : toolbarTip)
                    }
                    .help(theme.showRightPanel ? "收起右侧边栏" : "展开右侧边栏")
                }
            }
        }
        }
        }
        .preferredColorScheme(theme.preferredScheme)
        .tint(theme.accent)
        .frame(minWidth:820,minHeight:620)
        .sheet(item: $editing) { agent in AgentSettings(app: app, theme: theme, initial: agent, focusedAgentOnly: editingFocused) { showSplash = true } }
        .sheet(isPresented: $showingAddAgentMarket) { AddAgentMarketSheet(app: app, theme: theme) }
        .sheet(isPresented: $addingAutomation) {
            VStack(alignment: .leading, spacing: 14) {
                Text("新建定时任务").font(.title2.bold()).foregroundStyle(LankouTheme.ink)
                TextField("任务名称（如：每日 AI 早报）", text: $newAutoName)
                TextField("执行周期（如：每天 10:00）", text: $newAutoSchedule)
                Text("执行指令").font(.headline)
                TextEditor(text: $newAutoPrompt)
                    .frame(minHeight: 110)
                    .scrollContentBackground(.hidden)
                    .padding(6)
                    .background(LankouTheme.panel, in: RoundedRectangle(cornerRadius: 8))
                    .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(LankouTheme.line) }
                HStack {
                    Button("取消") { addingAutomation = false }
                    Spacer()
                    Button("创建") {
                        let n = newAutoName.trimmingCharacters(in: .whitespacesAndNewlines)
                        let p = newAutoPrompt.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !n.isEmpty, !p.isEmpty else { return }
                        addingAutomation = false
                        Task { await app.addAutomation(name: n, schedule: newAutoSchedule, prompt: p) }
                    }.buttonStyle(.borderedProminent)
                }
            }
            .padding(22)
            .frame(width: 480)
            .background(LankouTheme.bg)
            .preferredColorScheme(.dark)
            .tint(LankouTheme.accentBlue)
        }
        .alert("删除 Agent？", isPresented: Binding(get: { pendingDelete != nil }, set: { if !$0 { pendingDelete = nil } }), presenting: pendingDelete) { agent in
            Button("删除", role: .destructive) {
                pendingDelete = nil
                Task { do { try await app.remove(agent) } catch { deleteError = error.localizedDescription } }
            }
            Button("取消", role: .cancel) { pendingDelete = nil }
        } message: { agent in
            Text("将移除「" + agent.name + "」的连接设置。已有任务记录仍保留。")
        }
        .alert("无法删除", isPresented: Binding(get: { !deleteError.isEmpty }, set: { if !$0 { deleteError = "" } })) {
            Button("好") { deleteError = "" }
        } message: { Text(deleteError) }
        .alert("新建工作间", isPresented: $addingProject) {
            TextField("工作间名称", text: $newProjectName)
            Button("创建") {
                let name = newProjectName.trimmingCharacters(in: .whitespacesAndNewlines)
                guard !name.isEmpty else { return }
                Task {
                    do { try await app.addProject(name) }
                    catch { projectError = error.localizedDescription }
                }
            }
            Button("取消", role: .cancel) {}
        } message: { Text("会在本地工作目录创建对应文件夹，并同步给大脑派单。") }
        .alert("工作间操作失败", isPresented: Binding(get: { !projectError.isEmpty }, set: { if !$0 { projectError = "" } })) {
            Button("好") { projectError = "" }
        } message: { Text(projectError) }
        .task {
            DesktopPetController.shared.sync(app: app, theme: theme)
            await app.poll()
        }
        .onChange(of: theme.petEnabled) {
            DispatchQueue.main.async {
                DesktopPetController.shared.sync(app: app, theme: theme)
            }
        }
        .task(id: page) {
            if page == .mobile { await app.checkMobile() }
        }
        .onReceive(NotificationCenter.default.publisher(for:NSApplication.willTerminateNotification)) { _ in app.stopService() }
    }

    private func edit(_ agent: Agent?, focused: Bool = false) {
        editingFocused = focused
        editing = agent ?? Agent()
    }

    private var chatPage: some View {
        VStack(spacing:0) {
            HStack {
                VStack(alignment:.leading,spacing:4) {
                    Text(app.executor == "brain"
                         ? "大脑 · 总控"
                         : (app.selected == "总控" ? "直接对话（未选项目）" : app.selected))
                        .font(.title2.bold())
                        .foregroundStyle(LankouTheme.ink)
                    Text(app.message).font(.caption).foregroundStyle(LankouTheme.muted)
                }
                Spacer()
                if app.executor == "brain" {
                    Button {
                        edit(app.selectedAgent)
                    } label: {
                        Label("人格与业务流程", systemImage: "slider.horizontal.3")
                            .font(.caption.weight(.medium))
                    }
                    .buttonStyle(.bordered)
                }
                if app.selectedAgent?.kind == "agy" {
                    Button("打开 Antigravity", systemImage: "arrow.up.right.square") { app.openAntigravity(app.selected) }
                }
            }.padding(20)
            if app.executor == "brain" {
                HStack(spacing: 6) {
                    ForEach(["1. 需求接收", "2. 任务拆解", "3. 人格职责匹配", "4. 派单到工作间", "5. 汇总留痕"], id: \.self) { step in
                        Button { edit(app.selectedAgent) } label: {
                            Text(step)
                                .font(.caption2.weight(.medium))
                                .foregroundStyle(LankouTheme.blue)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .background(LankouTheme.tint.opacity(0.65), in: Capsule())
                                .overlay { Capsule().strokeBorder(LankouTheme.line, lineWidth: 1) }
                        }.buttonStyle(.plain)
                    }
                    Spacer()
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 12)
            }
            Divider().overlay(LankouTheme.line)
            ScrollViewReader { reader in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 15) {
                        if let thread = app.selectedThread, thread.source != "workbench" {
                            VStack(alignment: .leading, spacing: 6) {
                                HStack {
                                    Label("已同步原生会话上下文 · " + thread.title, systemImage: "clock.arrow.circlepath")
                                        .font(.caption.weight(.semibold))
                                        .foregroundStyle(LankouTheme.orbitCyan)
                                    Spacer()
                                    Button("清除选中") { app.selectedThread = nil }
                                        .font(.caption2)
                                        .buttonStyle(.plain)
                                        .foregroundStyle(LankouTheme.muted)
                                }
                                if !thread.preview.isEmpty {
                                    Text(thread.preview)
                                        .font(.callout)
                                        .foregroundStyle(LankouTheme.ink)
                                        .textSelection(.enabled)
                                }
                                if let path = app.selectedProjectPath, !path.isEmpty {
                                    Text("工作目录：" + path)
                                        .font(.caption2)
                                        .foregroundStyle(LankouTheme.muted)
                                }
                            }
                            .padding(12)
                            .background(LankouTheme.tint.opacity(0.45), in: RoundedRectangle(cornerRadius: 12))
                            .overlay { RoundedRectangle(cornerRadius: 12).strokeBorder(LankouTheme.orbitCyan.opacity(0.45), lineWidth: 1) }
                        }
                        if visibleJobs.isEmpty && app.selectedThread == nil {
                            ContentUnavailableView("开始对话", systemImage: "bubble.left", description: Text("给当前 Agent 发一条指令，或在左侧点选已有任务继续。"))
                                .frame(maxWidth: .infinity, minHeight: 340, alignment: .center)
                        }
                        ForEach(visibleJobs) { job in
                            conversationTurn(job, showChildren: app.executor == "brain")
                        }
                        Color.clear.frame(height: 1).id("bottom")
                    }
                    .frame(maxWidth: 760, alignment: .leading)
                    .padding(.horizontal, 24).padding(.vertical, 24)
                    .frame(maxWidth: .infinity)
                }
                .onChange(of: visibleJobs.last?.id, initial: true) { reader.scrollTo("bottom", anchor: .bottom) }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(theme.bg)
    }

    private func conversationTurn(_ job: Job, showChildren: Bool, compact: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: compact ? 7 : 14) {
            HStack {
                Spacer(minLength: 40)
                Text(job.prompt)
                    .font(compact ? .callout : .body)
                    .foregroundStyle(LankouTheme.ink)
                    .textSelection(.enabled)
                    .padding(.horizontal, 12).padding(.vertical, 8)
                    .background(theme.panel, in: RoundedRectangle(cornerRadius: 15))
            }
            jobResultCard(job)
            let children = showChildren ? childJobs(of: job.id) : []
            if !children.isEmpty {
                DisclosureGroup {
                    VStack(alignment: .leading, spacing: 12) {
                        ForEach(children) { child in
                            VStack(alignment: .leading, spacing: 4) {
                                Text(child.prompt).font(.caption)
                                    .foregroundStyle(LankouTheme.muted)
                                    .textSelection(.enabled)
                                jobResultCard(child)
                            }
                        }
                    }
                    .padding(.top, 8)
                } label: {
                    Label("派单详情 · \(children.count) 项", systemImage: "arrow.branch")
                        .font(.caption)
                        .foregroundStyle(LankouTheme.muted)
                }
            }
        }
        .padding(.bottom, compact ? 4 : 12)
    }

    private var officeConversation: some View {
        let recent = Array(app.jobs.filter { $0.agentId == "brain" && $0.parent == nil }.suffix(4))
        return VStack(alignment: .leading, spacing: 6) {
            HStack {
                Label("大脑 · 最近对话", systemImage: "bubble.left")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(LankouTheme.muted)
                Spacer()
                Button("打开对话中心", systemImage: "arrow.up.right") {
                    if let brain = app.agents.first(where: { $0.id == "brain" }) {
                        app.choose(brain)
                    }
                    page = .chat
                }
                .font(.caption)
                .buttonStyle(.plain)
                .foregroundStyle(theme.accent)
            }
            if recent.isEmpty {
                Text("发一条消息，回复会显示在这里。")
                    .font(.callout)
                    .foregroundStyle(LankouTheme.muted)
            } else {
                ScrollViewReader { reader in
                    ScrollView {
                        LazyVStack(alignment: .leading, spacing: 12) {
                            ForEach(recent) { job in
                                conversationTurn(job, showChildren: true, compact: true)
                            }
                            Color.clear.frame(height: 1).id("office-chat-bottom")
                        }
                        .frame(maxWidth: 760)
                        .frame(maxWidth: .infinity)
                        .padding(.trailing, 8)
                    }
                    .defaultScrollAnchor(.bottom)
                    .onChange(of: recent.last?.id) { reader.scrollTo("office-chat-bottom", anchor: .bottom) }
                }
                .frame(height: 148)
            }
        }
        .padding(.horizontal, 4)
    }

    @ViewBuilder
    private func jobResultCard(_ job: Job) -> some View {
        let statusColor: Color = job.status == "已完成" ? .green : (job.status == "运行中" ? LankouTheme.orbitCyan : (["失败", "已中断", "已取消"].contains(job.status) ? .orange : LankouTheme.blue))
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(job.project + " · " + job.agent)
                    .font(.caption).foregroundStyle(LankouTheme.blue)
                Text(parentStatus(job) ?? job.status)
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(parentStatus(job) != nil ? LankouTheme.orbitCyan : statusColor)
                    .padding(.horizontal, 6).padding(.vertical, 2)
                    .background((parentStatus(job) != nil ? LankouTheme.orbitCyan : statusColor).opacity(0.16), in: Capsule())
                Spacer()
                if ["运行中", "排队中"].contains(job.status) {
                    Button { Task { await app.cancelTask(job.id) } } label: {
                        Label("取消", systemImage: "stop.circle").font(.caption)
                    }.buttonStyle(.bordered)
                } else if ["失败", "已中断", "已取消"].contains(job.status) {
                    Button { Task { await app.retryTask(job.id) } } label: {
                        Label("重试", systemImage: "arrow.clockwise").font(.caption)
                    }.buttonStyle(.bordered)
                }
            }
            Text(job.result ?? job.progress).textSelection(.enabled)
                .foregroundStyle(LankouTheme.ink)
            if let session = job.nativeSession {
                HStack {
                    Text("Antigravity 会话").font(.caption).foregroundStyle(LankouTheme.muted)
                    Button("复制会话 ID") {
                        NSPasteboard.general.clearContents()
                        NSPasteboard.general.setString(session, forType: .string)
                    }
                    Button("打开项目") { app.openAntigravity(job.project) }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, 4)
    }

    @State private var showModelPopover = false
    @State private var pickingModelInPopover = false

    private func supportsEffort(_ agent: Agent?, modelOverride: String) -> Bool {
        guard let agent else { return false }
        if ["brain", "codex", "agy", "codebuddy"].contains(agent.kind) { return true }
        let m = (modelOverride.isEmpty ? agent.model : modelOverride).lowercased()
        let ep = agent.endpoint.lowercased()
        if m.contains("o1") || m.contains("o3") || m.contains("gpt-5") || m.contains("gpt-6") || m.contains("reasoner") || m.contains("thinking") { return true }
        if m.contains("gemini-2.5") || m.contains("gemini-3") || m.contains("gemini-4") || ep.contains("generativelanguage") { return true }
        if m.contains("claude") || ep.contains("anthropic") { return true }
        return false
    }

    private var modelEffortPill: some View {
        let levels: [(id: String, label: String)] = [
            ("minimal", "极简"), ("low", "轻度"), ("medium", "中等"), ("high", "深度"), ("xhigh", "极限")
        ]
        let currentModelLabel = app.model.isEmpty
            ? (app.selectedAgent?.model.isEmpty == false ? app.selectedAgent!.model : "账号默认")
            : app.model
        let currentEffortLabel = levels.first(where: { $0.id == app.effort })?.label ?? "中等"
        let modelOptions = app.agentModels[app.executor] ?? []
        let hasEffort = supportsEffort(app.selectedAgent, modelOverride: app.model)

        return Button {
            pickingModelInPopover = !hasEffort
            showModelPopover.toggle()
        } label: {
            HStack(spacing: 6) {
                if hasEffort {
                    Image(systemName: "bolt.fill")
                        .font(.caption2)
                        .foregroundStyle(LankouTheme.orbitCyan)
                }
                Text(currentModelLabel)
                    .font(.caption.weight(.medium))
                    .foregroundStyle(LankouTheme.ink)
                    .lineLimit(1)
                if hasEffort {
                    Text(currentEffortLabel)
                        .font(.caption2)
                        .foregroundStyle(LankouTheme.muted)
                }
                Image(systemName: "chevron.down")
                    .font(.caption2)
                    .foregroundStyle(LankouTheme.muted)
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 5)
            .background(theme.bg.opacity(0.72), in: Capsule())
            .overlay { Capsule().strokeBorder(theme.line, lineWidth: 1) }
        }
        .buttonStyle(.plain)
        .popover(isPresented: $showModelPopover, arrowEdge: .top) {
            VStack(alignment: .leading, spacing: 12) {
                if hasEffort && !pickingModelInPopover {
                    // Step 1: Effort Adjustment Card (click model name to switch model)
                    Button {
                        withAnimation(.easeInOut(duration: 0.15)) { pickingModelInPopover = true }
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "bolt.fill").foregroundStyle(LankouTheme.orbitCyan)
                            Text(currentModelLabel + " " + currentEffortLabel)
                                .font(.headline)
                                .foregroundStyle(LankouTheme.ink)
                                .lineLimit(1)
                            Image(systemName: "chevron.right")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(LankouTheme.muted)
                            Spacer()
                        }
                        .contentShape(Rectangle())
                    }.buttonStyle(.plain)

                    VStack(alignment: .leading, spacing: 6) {
                        GeometryReader { geo in
                            let idx = levels.firstIndex(where: { $0.id == app.effort }) ?? 2
                            let w = max(geo.size.width, 1)
                            let stepW = (w - 28) / CGFloat(max(1, levels.count - 1))
                            let fillW = 14 + CGFloat(idx) * stepW
                            ZStack(alignment: .leading) {
                                Capsule()
                                    .fill(Color.white.opacity(0.12))
                                    .frame(height: 28)
                                Capsule()
                                    .fill(theme.accent)
                                    .frame(width: min(w, fillW + 10), height: 28)
                                HStack(spacing: 0) {
                                    ForEach(Array(levels.enumerated()), id: \.offset) { i, lv in
                                        Button { app.effort = lv.id } label: {
                                            ZStack {
                                                Color.clear.frame(width: 28, height: 28)
                                                if i == idx {
                                                    Circle()
                                                        .fill(Color.white)
                                                        .frame(width: 22, height: 22)
                                                        .shadow(color: .black.opacity(0.35), radius: 4)
                                                } else {
                                                    Circle()
                                                        .fill(i < idx ? Color.white.opacity(0.65) : Color.white.opacity(0.35))
                                                        .frame(width: 5, height: 5)
                                                }
                                            }
                                        }.buttonStyle(.plain)
                                        if i < levels.count - 1 { Spacer() }
                                    }
                                }
                            }
                        }
                        .frame(height: 28)

                        HStack {
                            ForEach(levels, id: \.id) { lv in
                                Text(lv.label)
                                    .font(.caption2)
                                    .foregroundStyle(app.effort == lv.id ? LankouTheme.ink : LankouTheme.muted)
                                    .frame(maxWidth: .infinity)
                            }
                        }
                    }
                } else {
                    // Model Selector (shown directly if no effort, or after clicking model name in effort card)
                    HStack {
                        if hasEffort {
                            Button {
                                withAnimation(.easeInOut(duration: 0.15)) { pickingModelInPopover = false }
                            } label: {
                                HStack(spacing: 4) {
                                    Image(systemName: "chevron.left").font(.caption)
                                    Text("返回强度调节").font(.caption)
                                }
                                .foregroundStyle(LankouTheme.blue)
                            }.buttonStyle(.plain)
                        } else {
                            Text("选择模型（\(app.selectedAgent?.name ?? "当前")）")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(LankouTheme.muted)
                        }
                        Spacer()
                    }

                    ScrollView {
                        VStack(alignment: .leading, spacing: 4) {
                            Button {
                                app.model = ""
                                if hasEffort { pickingModelInPopover = false } else { showModelPopover = false }
                            } label: {
                                HStack {
                                    Image(systemName: app.model.isEmpty ? "checkmark.circle.fill" : "circle")
                                        .foregroundStyle(app.model.isEmpty ? theme.accent : LankouTheme.muted)
                                    Text("账号默认")
                                    Spacer()
                                }.padding(.vertical, 4).contentShape(Rectangle())
                            }.buttonStyle(.plain)

                            ForEach(modelOptions, id: \.self) { m in
                                Button {
                                    app.model = m
                                    if hasEffort { pickingModelInPopover = false } else { showModelPopover = false }
                                } label: {
                                    HStack {
                                        Image(systemName: app.model == m ? "checkmark.circle.fill" : "circle")
                                            .foregroundStyle(app.model == m ? theme.accent : LankouTheme.muted)
                                        Text(m).lineLimit(1)
                                        Spacer()
                                    }.padding(.vertical, 4).contentShape(Rectangle())
                                }.buttonStyle(.plain)
                            }
                        }
                    }.frame(height: min(260, CGFloat(modelOptions.count + 1) * 34 + 8))

                    TextField("或输入自定义模型 ID", text: $app.model)
                        .textFieldStyle(.roundedBorder)
                        .font(.caption)
                }
            }
            .padding(16)
            .frame(width: 300)
            .background(theme.panel)
            .preferredColorScheme(theme.preferredScheme)
        }
    }

    private var composerHasMarkedText: Bool {
        (NSApp.keyWindow?.firstResponder as? NSTextInputClient)?.hasMarkedText() == true
    }

    private func sendOfficeMessage() {
        let message = officeInput
        guard !app.submitting, !message.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        Task {
            if await app.submitToBrain(message), officeInput == message { officeInput = "" }
        }
    }

    private var composer: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(app.executor == "brain"
                     ? "发送给大脑 · 大脑会按职责分派到对应工作间"
                     : "直接发送给 \(app.selectedAgent?.name ?? "Agent") · 工作间：\(app.selected)")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(LankouTheme.muted)
                Spacer()
                modelEffortPill
            }
            HStack(alignment: .bottom, spacing: 12) {
                TextField(app.executor == "brain"
                          ? "告诉大脑你要完成什么…"
                          : "给 \(app.selectedAgent?.name ?? "Agent") 下达任务…", text: $app.input, axis: .vertical)
                    .textFieldStyle(.plain).lineLimit(2...5)
                    .foregroundStyle(LankouTheme.ink)
                    .focused($composing)
                    .accessibilityLabel("对话输入框")
                    .help("回车发送，Shift＋回车换行")
                    .onKeyPress(keys: [.return], phases: .down) { key in
                        guard key.modifiers.isEmpty, !composerHasMarkedText else { return .ignored }
                        if !app.submitting && app.selectedAgent?.ready == true &&
                            !app.input.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                            Task { await app.submit() }
                        }
                        return .handled
                    }
                Button { Task { await app.submit() } } label: { Label("发送", systemImage: "arrow.up") }
                    .buttonStyle(.borderedProminent)
                    .disabled(app.submitting || app.selectedAgent?.ready != true || app.input.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }
        }
        .padding(14)
        .background(theme.panel, in: RoundedRectangle(cornerRadius: 14))
        .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(theme.line, lineWidth: 1) }
        .padding(.horizontal, 20).padding(.bottom, 18).padding(.top, 8)
    }

    private var automationsPage: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Label("定时任务（已同步）", systemImage: "clock.arrow.2.circlepath")
                            .font(.title2.bold()).foregroundStyle(LankouTheme.ink)
                        Text("自动同步 Codex 自动化、cc-connect 定时任务与工作台本地定时任务。")
                            .font(.caption).foregroundStyle(LankouTheme.muted)
                    }
                    Spacer()
                    Button("刷新") { Task { await app.refresh() } }
                    Button("新建定时任务") {
                        newAutoName = ""
                        newAutoSchedule = "每天 10:00"
                        newAutoPrompt = ""
                        addingAutomation = true
                    }.buttonStyle(.borderedProminent)
                }

                if app.automations.isEmpty {
                    ContentUnavailableView("暂无定时任务", systemImage: "clock", description: Text("点击右上角「新建定时任务」，或在 Codex / cc-connect 中创建自动化任务。"))
                        .padding(.top, 40)
                } else {
                    ForEach(app.automations) { item in
                        let isActive = item.status == "ACTIVE"
                        VStack(alignment: .leading, spacing: 8) {
                            HStack(spacing: 8) {
                                Text(item.name).font(.headline).foregroundStyle(LankouTheme.ink)
                                Text(item.source)
                                    .font(.caption2.weight(.medium))
                                    .foregroundStyle(LankouTheme.blue)
                                    .padding(.horizontal, 7).padding(.vertical, 2)
                                    .background(LankouTheme.tint.opacity(0.65), in: Capsule())
                                Text(isActive ? "运行中" : "已暂停")
                                    .font(.caption2.weight(.semibold))
                                    .foregroundStyle(isActive ? Color.green : Color.orange)
                                    .padding(.horizontal, 7).padding(.vertical, 2)
                                    .background((isActive ? Color.green : Color.orange).opacity(0.16), in: Capsule())
                                Spacer()
                                Button("立即执行") {
                                    Task {
                                        await app.runAutomation(item.id)
                                        page = .chat
                                    }
                                }.buttonStyle(.bordered)
                                Button(isActive ? "暂停" : "启用") {
                                    Task { await app.toggleAutomation(item.id) }
                                }.buttonStyle(.bordered)
                            }
                            Text("周期：" + item.schedule + " · 执行 Agent：" + item.agentName)
                                .font(.caption).foregroundStyle(LankouTheme.orbitCyan)
                            Text(item.prompt)
                                .font(.callout)
                                .foregroundStyle(LankouTheme.muted)
                                .lineLimit(3)
                                .textSelection(.enabled)
                        }
                        .padding(14)
                        .background(LankouTheme.panel, in: RoundedRectangle(cornerRadius: 14))
                        .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(LankouTheme.line, lineWidth: 1) }
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(24)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(theme.bg)
    }

    private var mobilePage: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Label("小助理", systemImage: "iphone").font(.largeTitle.bold()).foregroundStyle(LankouTheme.ink)
                Text("微信消息进入总控大脑；电脑保持运行时，大脑可分派任务并把进度发回微信。")
                    .foregroundStyle(LankouTheme.muted)

                VStack(alignment: .leading, spacing: 12) {
                    Text("连接状态").font(.headline).foregroundStyle(LankouTheme.blue)
                    HStack {
                        Text("cc-connect 程序")
                        Spacer()
                        Text(app.mobile.map { $0.installed ? "已安装" : "未安装" } ?? "待检查")
                            .foregroundStyle(app.mobile?.installed == true ? Color.green : Color.orange)
                        Button(app.mobile?.installed == true ? "更新/重装" : "一键安装") {
                            app.mobileFeedback = "正在后台安装 cc-connect，请稍候…"
                            Task { await app.mobileAction("api/mobile/install") }
                        }
                        .buttonStyle(.bordered)
                        .disabled(app.mobileBusy)
                    }
                    LabeledContent("配置文件", value: app.mobile?.hasConfig == true ? "已就绪" : "待生成")
                    LabeledContent("后台服务", value: app.mobile.map { $0.running ? "运行中" : "未运行" } ?? "待检查")
                    LabeledContent("微信会话（项目：" + (app.mobile?.projectName ?? "待定") + "）", value: app.mobile.map { $0.session ? "已绑定" : "待扫码激活" } ?? "待检查")
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(theme.panel, in: RoundedRectangle(cornerRadius: 14))
                .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(theme.line, lineWidth: 1) }

                VStack(alignment: .leading, spacing: 12) {
                    Text(app.mobile?.session == true ? "微信连接" : "下一步")
                        .font(.headline).foregroundStyle(LankouTheme.blue)
                    if app.mobile?.installed != true {
                        Text("首次使用需要先安装 cc-connect 微信桥接组件，可直接点击下方按钮自动安装：")
                            .font(.callout).foregroundStyle(LankouTheme.muted)
                        HStack(spacing: 10) {
                            Button("一键安装 cc-connect") {
                                app.mobileFeedback = "正在安装 cc-connect，通常需要 10-30 秒…"
                                Task { await app.mobileAction("api/mobile/install") }
                            }
                            .buttonStyle(.borderedProminent)
                            .disabled(app.mobileBusy)

                            Button("复制终端安装命令") {
                                NSPasteboard.general.clearContents()
                                NSPasteboard.general.setString("curl -fsSL https://raw.githubusercontent.com/chenhg5/cc-connect/main/install.sh | sh", forType: .string)
                                app.mobileFeedback = "已复制安装命令，也可在终端手动运行后点刷新状态。"
                            }
                            Button("刷新状态") { Task { await app.checkMobile() } }
                                .disabled(app.mobileBusy)
                            if app.mobileBusy {
                                ProgressView().controlSize(.small)
                            }
                        }
                    } else if app.mobile?.hasConfig != true {
                        Text("当前未绑定微信。请使用自己的账号扫码。")
                            .font(.callout).foregroundStyle(LankouTheme.muted)
                        HStack {
                            Button("配置微信") { Task { await app.mobileAction("api/mobile/weixin-login") } }
                                .buttonStyle(.borderedProminent)
                            Button("刷新状态") { Task { await app.checkMobile() } }
                        }
                        .disabled(app.mobileBusy)
                    } else if app.mobile?.session != true {
                        Text("配置已就绪。用手机微信扫码完成绑定。")
                            .font(.callout).foregroundStyle(LankouTheme.muted)
                        HStack {
                            Button("微信扫码绑定") { Task { await app.mobileAction("api/mobile/weixin-login") } }
                                .buttonStyle(.borderedProminent)
                            Button("刷新状态") { Task { await app.checkMobile() } }
                        }
                        .disabled(app.mobileBusy)
                    } else {
                        Label("微信已绑定到总控大脑", systemImage: "checkmark.circle.fill")
                            .foregroundStyle(.green)
                        HStack {
                            Button("刷新连接状态") { Task { await app.checkMobile() } }
                            Button("发送测试消息") { Task { await app.checkMobile(testing: true) } }
                                .disabled(app.mobile?.running != true)
                        }
                        .disabled(app.mobileBusy)
                    }

                    Toggle("任务完成后自动推送微信通知", isOn: Binding(
                        get: { app.mobile?.notifyEnabled ?? true },
                        set: { enabled in Task { await app.mobileAction("api/mobile/notify", body: ["enabled": enabled]) } }
                    ))
                    .padding(.top, 4)

                    if !app.mobileFeedback.isEmpty {
                        Text(app.mobileFeedback).font(.callout).foregroundStyle(LankouTheme.orbitCyan).textSelection(.enabled)
                    }

                    if let qr = app.weixinQR {
                        VStack(spacing: 10) {
                            Image(nsImage: qr)
                                .resizable()
                                .interpolation(.none)
                                .scaledToFit()
                                .frame(width: 220, height: 220)
                                .padding(14)
                                .background(Color.white, in: RoundedRectangle(cornerRadius: 14))
                            Text("请用手机微信扫一扫上方二维码，扫码确认后点「刷新状态」")
                                .font(.caption)
                                .foregroundStyle(LankouTheme.muted)
                        }
                        .padding(.top, 6)
                    }
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(theme.panel, in: RoundedRectangle(cornerRadius: 14))
                .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(theme.line, lineWidth: 1) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(24)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(theme.bg)
    }

    private func officeCostumes(for agents: [Agent]) -> [String: String] {
        var result = ["brain": "Cast0", "codex": "Cast1", "antigravity": "Antigravity0", "workbuddy": "Cast2"]
        if let gemini = agents.first(where: { $0.id == "gemini" || $0.name.lowercased() == "gemini" }) {
            result[gemini.id] = "Cast3"
        }
        let saved = UserDefaults.standard.dictionary(forKey: "pixelOfficeCostumes") as? [String: String] ?? [:]
        var used = Set<String>()
        let newAgents = agents.filter { result[$0.id] == nil }
        for agent in newAgents {
            if let costume = saved[agent.id] {
                result[agent.id] = costume
                used.insert(costume)
            }
        }
        for (index, agent) in newAgents.enumerated() where result[agent.id] == nil {
            let pool = (0..<4).map { "Reserve" + String($0) }
            let costume = pool.first { !used.contains($0) } ?? pool[index % pool.count]
            result[agent.id] = costume
            used.insert(costume)
        }
        return result
    }

    private var officePage: some View {
        let staff = app.agents.filter { $0.id != "brain" }
        let costumes = officeCostumes(for: app.agents)
        let brain = app.agents.first { $0.id == "brain" }
        let selectedAgent = app.agents.first { $0.name == officeSelectedAgent }
        let officeJobs = Array(app.jobs.filter {
            guard let selectedAgent else { return false }
            return ($0.agentId ?? "codex") == selectedAgent.id
        }.reversed())
        let activeByStation = app.agents.reduce(into: [String: String]()) { result, agent in
            let jobs = app.jobs.filter { ($0.agentId ?? "codex") == agent.id }
            result[agent.name] = (jobs.first { $0.status == "运行中" } ?? jobs.first { $0.status == "排队中" })?.id
        }
        let selectedJob = officeJobs.first { $0.id == officeSelectedTask }
        return VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("像素办公室").font(.title2.bold()).foregroundStyle(LankouTheme.ink)
                Spacer()
                Label("工作中", systemImage: "circle.fill").foregroundStyle(.green)
                Label("排队中", systemImage: "circle.fill").foregroundStyle(.orange)
                Button("办公室动态", systemImage: "sidebar.right") { officePanelOpen.toggle() }
                    .help(officePanelOpen ? "收起办公室动态" : "展开办公室动态")
            }
            HStack(alignment: .top, spacing: 12) {
                PixelOfficeMap(
                    mapAsset: "PixelOffice", brain: brain, staff: Array(staff.prefix(6)),
                    costumes: costumes, status: app.globalAgentStatus, taskIDs: activeByStation,
                    dispatchIDs: activeByStation.filter { entry in
                        app.jobs.contains { $0.id == entry.value && $0.parent != nil }
                    },
                    officePet: theme.petEnabled ? PetTemplate(rawValue: theme.petTemplate) : nil
                ) { member in
                    officePanelOpen = true
                    officeSelectedAgent = member.name
                    officeSelectedTask = activeByStation[member.name]
                }
                .frame(minHeight: 300, maxHeight: .infinity)
                .layoutPriority(1)
                .background(theme.panel)
                .clipShape(RoundedRectangle(cornerRadius: 14))

                if officePanelOpen {
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Text(selectedAgent?.name ?? "办公室动态").font(.headline)
                            Spacer()
                            Button("收起", systemImage: "sidebar.right") { officePanelOpen = false }
                                .labelStyle(.iconOnly)
                        }
                        if let selectedAgent {
                            Label(app.globalAgentStatus(selectedAgent), systemImage: "person.crop.circle")
                                .font(.caption).foregroundStyle(LankouTheme.muted)
                        }
                        Picker("员工", selection: Binding(
                            get: { officeSelectedAgent ?? "" },
                            set: { name in
                                officeSelectedAgent = name.isEmpty ? nil : name
                                officeSelectedTask = activeByStation[name]
                            }
                        )) {
                            Text("选择员工").tag("")
                            ForEach(app.agents) { member in
                                Text(member.id == "brain" ? "大脑" : member.name).tag(member.name)
                            }
                        }
                        Divider()
                        ScrollView {
                            LazyVStack(alignment: .leading, spacing: 10) {
                                if let selectedJob {
                                    Text(selectedJob.prompt).font(.callout.weight(.semibold)).textSelection(.enabled)
                                    jobResultCard(selectedJob)
                                    Divider()
                                }
                                if officeJobs.isEmpty {
                                    Text(selectedAgent == nil ? "点击地图上的员工或信封查看任务" : "暂无任务记录").font(.callout).foregroundStyle(LankouTheme.muted)
                                }
                                ForEach(officeJobs.filter { $0.id != selectedJob?.id }) { job in
                                    Button {
                                        officeSelectedTask = job.id
                                    } label: {
                                        VStack(alignment: .leading, spacing: 4) {
                                            Text(job.project + " · " + job.status)
                                                .font(.caption.weight(.medium)).foregroundStyle(theme.accent)
                                            Text(job.prompt).font(.callout).lineLimit(2)
                                        }
                                        .frame(maxWidth: .infinity, alignment: .leading)
                                        .padding(8)
                                        .background(theme.bg, in: RoundedRectangle(cornerRadius: 8))
                                    }.buttonStyle(.plain)
                                }
                            }
                            .id(officeSelectedTask)
                        }
                    }
                    .padding(12)
                    .frame(width: 270)
                    .frame(maxHeight: .infinity, alignment: .topLeading)
                    .background(theme.panel, in: RoundedRectangle(cornerRadius: 14))
                }
            }
            .frame(maxHeight: .infinity)
            .onChange(of: costumes, initial: true) {
                UserDefaults.standard.set(costumes, forKey: "pixelOfficeCostumes")
            }

            Divider().overlay(theme.line)
            officeConversation

            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text("发送给大脑")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(LankouTheme.muted)
                    Spacer()
                    modelEffortPill
                }
                HStack(alignment: .bottom, spacing: 12) {
                    TextField("向大脑下达指令…", text: $officeInput, axis: .vertical)
                        .textFieldStyle(.plain).lineLimit(1...3)
                        .foregroundStyle(LankouTheme.ink)
                        .help("回车发送，Shift＋回车换行")
                        .onKeyPress(keys: [.return], phases: .down) { key in
                            guard key.modifiers.isEmpty, !composerHasMarkedText else { return .ignored }
                            sendOfficeMessage()
                            return .handled
                        }
                    Button { sendOfficeMessage() } label: { Label("命令大脑", systemImage: "arrow.up") }
                        .buttonStyle(.borderedProminent)
                        .disabled(app.submitting || officeInput.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }
            }
            .padding(12)
            .background(theme.panel, in: RoundedRectangle(cornerRadius: 14))
            .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(theme.line, lineWidth: 1) }
        }.padding(20)
         .frame(maxWidth: .infinity, maxHeight: .infinity)
         .background(theme.bg)
    }

    private var rightInspectorPanel: some View {
        let activeFilter = app.agents.contains { $0.id == fileFilterAgent && $0.id != "brain" } ? fileFilterAgent : "all"
        let filteredFiles = app.files.filter { item in
            let matchAgent = activeFilter == "all" || item.agentId == activeFilter || item.agentName == activeFilter
            let q = fileSearch.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            let matchSearch = q.isEmpty || item.name.lowercased().contains(q) || item.project.lowercased().contains(q) || item.agentName.lowercased().contains(q)
            return matchAgent && matchSearch
        }
        return VStack(alignment: .leading, spacing: 12) {
            HStack {
                Label("产出文件", systemImage: "doc.text")
                    .font(.headline.weight(.semibold))
                    .foregroundStyle(LankouTheme.ink)
                Spacer()
                Text("\(filteredFiles.count)")
                    .font(.caption2.monospacedDigit())
                    .foregroundStyle(LankouTheme.muted)
                    .padding(.horizontal, 6).padding(.vertical, 2)
                    .background(theme.panel, in: Capsule())
                Button {
                    withAnimation(.easeInOut(duration: 0.2)) { theme.showRightPanel = false }
                } label: {
                    Image(systemName: "xmark")
                        .font(.caption)
                        .foregroundStyle(LankouTheme.muted)
                }
                .buttonStyle(.plain)
                .onHover { toolbarTip = $0 ? "关闭右侧边栏" : (toolbarTip == "关闭右侧边栏" ? nil : toolbarTip) }
                .help("关闭右侧边栏")
            }

            HStack(spacing: 6) {
                Image(systemName: "magnifyingglass").font(.caption).foregroundStyle(LankouTheme.muted)
                TextField("搜索文件名、项目或 Agent…", text: $fileSearch)
                    .textFieldStyle(.plain)
                    .font(.caption)
            }
            .padding(7)
            .background(theme.panel, in: RoundedRectangle(cornerRadius: 8))
            .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(theme.line, lineWidth: 1) }

            Picker("产出员工", selection: Binding(
                get: { app.agents.contains { $0.id == fileFilterAgent && $0.id != "brain" } ? fileFilterAgent : "all" },
                set: { fileFilterAgent = $0 }
            )) {
                Text("全部").tag("all")
                ForEach(app.agents.filter { $0.id != "brain" }) { agent in
                    Label(agent.name, systemImage: app.agentIcon(agent)).tag(agent.id)
                }
            }
            .pickerStyle(.menu)
            .controlSize(.small)
            .accessibilityLabel("按员工筛选产出文件")

            ScrollView {
                LazyVStack(alignment: .leading, spacing: 8) {
                    if filteredFiles.isEmpty {
                        Text("暂无匹配的产出文件")
                            .font(.caption)
                            .foregroundStyle(LankouTheme.muted)
                            .padding(.top, 20)
                    } else {
                        ForEach(filteredFiles) { file in
                            Button {
                                NSWorkspace.shared.open(URL(fileURLWithPath: file.path))
                            } label: {
                                VStack(alignment: .leading, spacing: 5) {
                                    HStack(spacing: 6) {
                                        Image(systemName: "doc.richtext")
                                            .font(.caption)
                                            .foregroundStyle(LankouTheme.orbitCyan)
                                        Text(file.name)
                                            .font(.callout.weight(.medium))
                                            .foregroundStyle(LankouTheme.ink)
                                            .lineLimit(1)
                                        Spacer()
                                    }
                                    HStack(spacing: 6) {
                                        Text(file.agentName)
                                            .font(.caption2.weight(.semibold))
                                            .foregroundStyle(LankouTheme.orbitCyan)
                                            .padding(.horizontal, 6).padding(.vertical, 2)
                                            .background(theme.tint, in: Capsule())
                                        Text(file.project)
                                            .font(.caption2)
                                            .foregroundStyle(LankouTheme.muted)
                                            .lineLimit(1)
                                        Spacer()
                                    }
                                }
                                .padding(10)
                                .background(theme.panel, in: RoundedRectangle(cornerRadius: 10))
                                .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(theme.line, lineWidth: 1) }
                            }
                            .buttonStyle(.plain)
                            .contextMenu {
                                Button("打开文件") { NSWorkspace.shared.open(URL(fileURLWithPath: file.path)) }
                                Button("在访达中显示") { NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: file.path)]) }
                                Button("复制路径") {
                                    NSPasteboard.general.clearContents()
                                    NSPasteboard.general.setString(file.path, forType: .string)
                                }
                            }
                        }
                    }
                }
            }
        }
        .padding(14)
        .frame(width: 285)
        .frame(maxHeight: .infinity)
        .background(theme.side)
    }

}

enum SettingsTab: String, CaseIterable {
    case agents = "Agent 与人格"
    case appearance = "外观与开场"
    case pet = "桌面宠物"
}

struct SettingsError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

struct AddAgentMarketSheet: View {
    @ObservedObject var app: Workbench
    @ObservedObject var theme: ThemeStore
    @Environment(\.dismiss) var dismiss
    @State private var search = ""
    @State private var selectedTemplate: AgentTemplate? = AgentCatalog.templates.first
    @State private var draft = Agent()
    @State private var secret = ""
    @State private var busy = false
    @State private var status = ""

    private var cliKind: String {
        guard let selectedTemplate else { return "cli" }
        return AgentCatalog.connection(for: selectedTemplate, api: false)?.kind ?? "cli"
    }

    private func selectTemplate(_ tpl: AgentTemplate) {
        selectedTemplate = tpl
        draft = Agent(
            id: "",
            name: tpl.id == AgentCatalog.custom.id ? "" : tpl.name,
            kind: tpl.kind,
            model: tpl.model,
            endpoint: AgentCatalog.connection(for: tpl, api: true)?.endpoint ?? "",
            executable: AgentCatalog.connection(for: tpl, api: false)?.executable ?? "",
            duties: tpl.duties,
            delivery: tpl.delivery,
            persona: tpl.persona,
            workflow: "",
            routing: "",
            logo: tpl.logo.isEmpty ? nil : tpl.logo
        )
        secret = ""
        status = ""
    }

    var body: some View {
        let q = search.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let filtered = AgentCatalog.templates.filter { q.isEmpty || $0.name.lowercased().contains(q) || $0.subtitle.lowercased().contains(q) }
        VStack(spacing: 0) {
            HStack {
                Label("添加 Agent", systemImage: "square.grid.2x2")
                    .font(.headline.bold()).foregroundStyle(LankouTheme.ink)
                Spacer()
                Button("自定义添加", systemImage: "plus.square") { selectTemplate(AgentCatalog.custom) }
                    .disabled(busy)
                TextField("搜索 DeepSeek、Claude、Gemini、Kimi…", text: $search)
                    .textFieldStyle(.roundedBorder)
                    .frame(width: 260)
                Button("关闭") { dismiss() }.keyboardShortcut(.cancelAction)
            }
            .padding(.horizontal, 20).padding(.vertical, 12)
            .background(theme.side)

            Divider().overlay(theme.line)

            HStack(spacing: 0) {
                ScrollView {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 155), spacing: 10)], spacing: 10) {
                        ForEach(filtered) { tpl in
                            let active = selectedTemplate?.id == tpl.id
                            Button { selectTemplate(tpl) } label: {
                                VStack(alignment: .leading, spacing: 8) {
                                    HStack(spacing: 8) {
                                        AgentLogoView(logo: tpl.logo, id: tpl.id, name: tpl.name, fallbackIcon: "cpu", size: 28)
                                        VStack(alignment: .leading, spacing: 1) {
                                            Text(tpl.name)
                                                .font(.callout.weight(.semibold))
                                                .foregroundStyle(LankouTheme.ink)
                                                .lineLimit(1)
                                            Text(tpl.kind == "api" ? "推荐 API" : "推荐 CLI")
                                                .font(.caption2)
                                                .foregroundStyle(LankouTheme.orbitCyan)
                                        }
                                        Spacer()
                                    }
                                    Text(tpl.subtitle)
                                        .font(.caption2)
                                        .foregroundStyle(LankouTheme.muted)
                                        .lineLimit(2)
                                }
                                .padding(10)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(active ? theme.tint : theme.panel, in: RoundedRectangle(cornerRadius: 10))
                                .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(active ? theme.accent : theme.line, lineWidth: active ? 1.6 : 1) }
                            }.buttonStyle(.plain)
                                .disabled(busy)
                        }
                    }.padding(16)
                }
                .frame(width: 500)
                .background(theme.bg)

                Divider().overlay(theme.line)

                VStack(alignment: .leading, spacing: 12) {
                    HStack(spacing: 10) {
                        AgentLogoView(logo: draft.logo, id: draft.id, name: draft.name, fallbackIcon: "cpu", size: 28)
                        Text(selectedTemplate?.name ?? "自定义 Agent")
                            .font(.title3.bold()).foregroundStyle(LankouTheme.ink)
                        Spacer()
                    }
                    ScrollView {
                        Form {
                            Picker("接入方式", selection: $draft.kind) {
                                Text("API").tag("api")
                                Text("CLI").tag(cliKind)
                            }
                            .pickerStyle(.menu)
                            .onChange(of: draft.kind) { previous, current in
                                guard let selectedTemplate else { return }
                                let oldModel = AgentCatalog.connection(for: selectedTemplate, api: previous == "api")?.model ?? ""
                                if draft.model == oldModel {
                                    draft.model = AgentCatalog.connection(for: selectedTemplate, api: current == "api")?.model ?? ""
                                }
                            }
                            TextField("显示名称", text: $draft.name)
                            if draft.kind != "cli" { TextField("模型 ID", text: $draft.model) }
                            if draft.kind == "api" {
                                TextField("Chat Completions 完整地址", text: $draft.endpoint)
                                SecureField("API Key", text: $secret)
                                if let selectedTemplate,
                                   let api = AgentCatalog.connection(for: selectedTemplate, api: true),
                                   api.id != selectedTemplate.id {
                                    Text("使用 " + api.name + " 的 API")
                                        .font(.caption).foregroundStyle(LankouTheme.muted)
                                }
                            } else {
                                TextField("CLI 可执行文件的绝对路径", text: $draft.executable)
                                if let selectedTemplate, let cli = AgentCatalog.connection(for: selectedTemplate, api: false) {
                                    Text("使用 " + cli.name + " 对应的本机命令")
                                        .font(.caption).foregroundStyle(LankouTheme.muted)
                                }
                                if draft.kind == "cli" {
                                    Text("填写支持从标准输入读取指令、从标准输出返回文本的程序或脚本。")
                                        .font(.caption).foregroundStyle(LankouTheme.muted)
                                }
                            }
                            TextField("模型人格 / 人设", text: $draft.persona, axis: .vertical).lineLimit(2...3)
                            TextField("职责与擅长任务", text: $draft.duties, axis: .vertical).lineLimit(2...3)
                            TextField("预期交付", text: $draft.delivery, axis: .vertical).lineLimit(2...3)
                        }.disabled(busy)
                    }
                    if !status.isEmpty {
                        Text(status).font(.caption).foregroundStyle(LankouTheme.orbitCyan).textSelection(.enabled)
                    }
                    HStack {
                        Button("测试连接") {
                            busy = true
                            status = "正在测试连接…"
                            Task {
                                defer { busy = false }
                                do { status = try await app.configure(draft, key: secret, clearKey: false, testing: true) }
                                catch { status = error.localizedDescription }
                            }
                        }.disabled(busy || draft.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                        Spacer()
                        Button("添加到工作台") {
                            busy = true
                            status = "正在保存…"
                            Task {
                                defer { busy = false }
                                do {
                                    _ = try await app.configure(draft, key: secret, clearKey: false, testing: false)
                                    dismiss()
                                } catch { status = error.localizedDescription }
                            }
                        }.buttonStyle(.borderedProminent)
                         .disabled(busy || draft.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                }
                .padding(18)
                .background(theme.bg)
            }
        }
        .frame(width: 920, height: 640)
        .preferredColorScheme(theme.preferredScheme)
        .tint(theme.accent)
        .onAppear { if let first = AgentCatalog.templates.first { selectTemplate(first) } }
    }
}

struct AgentSettings: View {
    @ObservedObject var app: Workbench
    @ObservedObject var theme: ThemeStore
    let initial: Agent?
    var focusedAgentOnly: Bool = false
    let onPreviewSplash: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var tab: SettingsTab = .agents
    @State private var showingMarket = false
    @State private var draft = Agent()
    @State private var secret = ""
    @State private var clearKey = false
    @State private var busy = false
    @State private var status = ""

    private func pickCustomSplash() {
        let panel = NSOpenPanel()
        panel.title = "选择开场动画文件（图片 / GIF / 视频 / HTML）"
        panel.allowsMultipleSelection = false
        panel.canChooseDirectories = false
        panel.allowedContentTypes = [.image, .gif, .movie, .mpeg4Movie, .quickTimeMovie, .html]
        guard panel.runModal() == .OK, let src = panel.url else { return }
        let appSupport = FileManager.default.homeDirectoryForCurrentUser.appending(path: "Library/Application Support/Lankou Community")
        try? FileManager.default.createDirectory(at: appSupport, withIntermediateDirectories: true)
        let ext = src.pathExtension.isEmpty ? "dat" : src.pathExtension.lowercased()
        let dest = appSupport.appending(path: "custom_splash." + ext)
        try? FileManager.default.removeItem(at: dest)
        if (try? FileManager.default.copyItem(at: src, to: dest)) != nil {
            theme.customSplashPath = dest.path
            theme.splashMode = SplashMode.custom.rawValue
        }
    }

    private func edit(_ agent: Agent) {
        draft = agent
        secret = ""
        clearKey = false
        status = ""
    }
    private func apply(testing: Bool) {
        busy = true
        status = testing ? "正在用简单提示词测试连接…" : "正在保存…"
        Task {
            defer { busy = false }
            do {
                let message = try await app.configure(draft, key: secret, clearKey: clearKey, testing: testing)
                if !testing, let saved = app.selectedAgent { edit(saved) }
                status = message
            } catch { status = error.localizedDescription }
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 12) {
                if focusedAgentOnly {
                    Label((draft.name.isEmpty ? "Agent" : draft.name) + " · 专属设置", systemImage: app.agentIcon(draft))
                        .font(.headline.bold())
                        .foregroundStyle(LankouTheme.ink)
                } else {
                    Picker("设置分类", selection: $tab) {
                        ForEach(SettingsTab.allCases, id: \.self) { t in
                            Text(t.rawValue).tag(t)
                        }
                    }.pickerStyle(.segmented).frame(width: 360)
                }
                Spacer()
                Button("关闭") { dismiss() }.keyboardShortcut(.cancelAction)
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 12)
            .background(theme.side)

            Divider().overlay(theme.line)

            if !focusedAgentOnly && tab == .appearance {
                appearanceSettingsView
            } else if !focusedAgentOnly && tab == .pet {
                petSettingsView
            } else {
                agentSettingsView
            }
        }
        .frame(width: focusedAgentOnly ? 700 : 910, height: 700)
        .preferredColorScheme(theme.preferredScheme)
        .tint(theme.accent)
        .sheet(isPresented: $showingMarket) { AddAgentMarketSheet(app: app, theme: theme) }
        .onAppear { if let initial { edit(initial) } }
    }

    private var appearanceSettingsView: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Label("外观主题与开场动画", systemImage: "paintpalette")
                            .font(.title2.bold()).foregroundStyle(LankouTheme.ink)
                        Text("选择预设主题或自定义背景颜色，支持上传本地图片、GIF、视频或 HTML 作为开场动画。")
                            .font(.caption).foregroundStyle(LankouTheme.muted)
                    }
                    Spacer()
                    Button("恢复默认") {
                        theme.applyPreset(ThemeStore.presets[0])
                        theme.splashMode = SplashMode.lankou.rawValue
                        theme.splashTitle = "Lankou-工作台"
                        theme.splashButton = "进入工作台"
                    }
                }

                VStack(alignment: .leading, spacing: 12) {
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("主题").font(.headline).foregroundStyle(LankouTheme.blue)
                            Text("12 套桌面端精选调色板，点击即可实时切换。").font(.caption).foregroundStyle(LankouTheme.muted)
                        }
                        Spacer()
                        Picker("模式", selection: $theme.colorMode) {
                            Label("明亮", systemImage: "sun.max").tag("light")
                            Label("暗色", systemImage: "moon").tag("dark")
                            Label("跟随系统", systemImage: "desktopcomputer").tag("system")
                        }.pickerStyle(.segmented).fixedSize()
                    }
                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 14), GridItem(.flexible(), spacing: 14)], spacing: 14) {
                        ForEach(ThemeStore.presets) { preset in
                            let selected = theme.bgHex.lowercased() == preset.bgHex.lowercased() && theme.accentHex.lowercased() == preset.accentHex.lowercased()
                            let pBg = ThemeStore.color(from: preset.bgHex)
                            let pSide = ThemeStore.color(from: preset.sideHex)
                            let pPanel = ThemeStore.color(from: preset.panelHex)
                            let pAccent = ThemeStore.color(from: preset.accentHex)
                            Button { theme.applyPreset(preset) } label: {
                                VStack(alignment: .leading, spacing: 10) {
                                    HStack(spacing: 0) {
                                        Rectangle()
                                            .fill(pSide)
                                            .frame(width: 44)
                                        ZStack(alignment: .topLeading) {
                                            pBg
                                            VStack(alignment: .leading, spacing: 6) {
                                                RoundedRectangle(cornerRadius: 3)
                                                    .fill(preset.isLight ? Color.black.opacity(0.75) : Color.white.opacity(0.88))
                                                    .frame(width: 58, height: 7)
                                                RoundedRectangle(cornerRadius: 3)
                                                    .fill(preset.isLight ? Color.black.opacity(0.32) : Color.white.opacity(0.45))
                                                    .frame(width: 96, height: 6)
                                                Spacer()
                                                HStack {
                                                    Spacer()
                                                    RoundedRectangle(cornerRadius: 5)
                                                        .fill(pAccent.opacity(0.38))
                                                        .overlay { RoundedRectangle(cornerRadius: 5).strokeBorder(pAccent, lineWidth: 1) }
                                                        .frame(width: 48, height: 15)
                                                }
                                            }
                                            .padding(10)
                                        }
                                    }
                                    .frame(height: 68)
                                    .clipShape(RoundedRectangle(cornerRadius: 8))
                                    .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(Color.white.opacity(0.08), lineWidth: 1) }

                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(preset.name)
                                            .font(.callout.weight(.semibold))
                                            .foregroundStyle(preset.isLight ? Color.primary : LankouTheme.ink)
                                        Text(preset.subtitle)
                                            .font(.caption)
                                            .foregroundStyle(LankouTheme.muted)
                                            .lineLimit(1)
                                    }
                                }
                                .padding(12)
                                .background(pPanel.opacity(0.92), in: RoundedRectangle(cornerRadius: 12))
                                .overlay { RoundedRectangle(cornerRadius: 12).strokeBorder(selected ? pAccent : theme.line, lineWidth: selected ? 2 : 1) }
                            }.buttonStyle(.plain)
                        }
                    }

                    Divider().overlay(theme.line).padding(.vertical, 4)

                    Text("自定义背景与强调色").font(.headline).foregroundStyle(LankouTheme.blue)
                    HStack(spacing: 24) {
                        ColorPicker("主背景", selection: Binding(get: { theme.bg }, set: { theme.bgHex = ThemeStore.hex(from: $0) }), supportsOpacity: false)
                        ColorPicker("侧边栏", selection: Binding(get: { theme.side }, set: { theme.sideHex = ThemeStore.hex(from: $0) }), supportsOpacity: false)
                        ColorPicker("卡片面板", selection: Binding(get: { theme.panel }, set: { theme.panelHex = ThemeStore.hex(from: $0) }), supportsOpacity: false)
                        ColorPicker("强调色", selection: Binding(get: { theme.accent }, set: { theme.accentHex = ThemeStore.hex(from: $0) }), supportsOpacity: false)
                    }

                    Divider().overlay(theme.line).padding(.vertical, 4)

                    Text("窗口与布局").font(.headline).foregroundStyle(LankouTheme.blue)
                    HStack(spacing: 24) {
                        Toggle("显示右侧产出文件边栏", isOn: $theme.showRightPanel)
                        Toggle("紧凑侧边栏布局", isOn: $theme.compactLayout)
                    }
                }
                .padding(16)
                .background(theme.panel, in: RoundedRectangle(cornerRadius: 14))
                .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(theme.line, lineWidth: 1) }

                VStack(alignment: .leading, spacing: 14) {
                    HStack {
                        Text("开场动画设置").font(.headline).foregroundStyle(LankouTheme.blue)
                        Spacer()
                        Button("立即预览开场") {
                            dismiss()
                            onPreviewSplash()
                        }.buttonStyle(.borderedProminent)
                    }

                    Picker("动画样式", selection: $theme.splashMode) {
                        ForEach(SplashMode.allCases, id: \.rawValue) { mode in
                            Text(mode.label).tag(mode.rawValue)
                        }
                    }.pickerStyle(.radioGroup)

                    HStack(spacing: 12) {
                        TextField("开场标题", text: $theme.splashTitle)
                        TextField("按钮文字", text: $theme.splashButton)
                    }

                    HStack(spacing: 12) {
                        Button("上传本地开场动画（图片 / GIF / 视频 / HTML）") { pickCustomSplash() }
                            .buttonStyle(.bordered)
                        if !theme.customSplashPath.isEmpty {
                            Text("已上传：" + URL(fileURLWithPath: theme.customSplashPath).lastPathComponent)
                                .font(.caption)
                                .foregroundStyle(LankouTheme.orbitCyan)
                            Button("清除") {
                                theme.customSplashPath = ""
                                if theme.splashMode == SplashMode.custom.rawValue {
                                    theme.splashMode = SplashMode.lankou.rawValue
                                }
                            }.font(.caption)
                        }
                    }
                }
                .padding(16)
                .background(theme.panel, in: RoundedRectangle(cornerRadius: 14))
                .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(theme.line, lineWidth: 1) }
            }.padding(24)
        }.background(theme.bg)
    }

    private var petSettingsView: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Label("生肖宠物", systemImage: "pawprint.fill")
                            .font(.title2.bold()).foregroundStyle(LankouTheme.ink)
                        Text("启用后，所选生肖会同时出现在桌面和像素办公室。点击可以互动。")
                            .font(.caption).foregroundStyle(LankouTheme.muted)
                    }
                    Spacer()
                    Toggle("启用宠物", isOn: $theme.petEnabled)
                        .toggleStyle(.switch)
                }

                VStack(alignment: .leading, spacing: 14) {
                    Text("选择生肖").font(.headline).foregroundStyle(LankouTheme.blue)
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 100), spacing: 12)], spacing: 12) {
                        ForEach(PetTemplate.allCases, id: \.rawValue) { tpl in
                            let selected = theme.petTemplate == tpl.rawValue
                            Button { theme.petTemplate = tpl.rawValue } label: {
                                VStack(spacing: 6) {
                                    ZodiacPetSprite(pet: tpl, size: 62)
                                    Text(tpl.label)
                                        .font(.caption.weight(.medium))
                                        .foregroundStyle(LankouTheme.ink)
                                        .lineLimit(1)
                                }
                                .frame(maxWidth: .infinity)
                                .padding(12)
                                .background(selected ? theme.tint : theme.bg.opacity(0.6), in: RoundedRectangle(cornerRadius: 10))
                                .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(selected ? theme.accent : theme.line, lineWidth: selected ? 1.5 : 1) }
                            }.buttonStyle(.plain)
                        }
                    }


                }
                .padding(16)
                .background(theme.panel, in: RoundedRectangle(cornerRadius: 14))
                .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(theme.line, lineWidth: 1) }

                VStack(alignment: .leading, spacing: 14) {
                    Text("外观与气泡自定义").font(.headline).foregroundStyle(LankouTheme.blue)
                    HStack(spacing: 12) {
                        TextField("桌宠昵称", text: $theme.petName)
                        TextField("待机气泡文案", text: $theme.petBubbleText)
                    }
                    HStack {
                        Text("桌宠大小：\(Int(theme.petSize)) px").font(.callout)
                        Slider(value: $theme.petSize, in: 56...136, step: 4)
                    }
                    Toggle("显示状态和任务完成提醒", isOn: $theme.petShowBubble)
                }
                .padding(16)
                .background(theme.panel, in: RoundedRectangle(cornerRadius: 14))
                .overlay { RoundedRectangle(cornerRadius: 14).strokeBorder(theme.line, lineWidth: 1) }
            }.padding(24)
        }.background(theme.bg)
    }

    private var agentSettingsView: some View {
        HStack(spacing: 0) {
            if !focusedAgentOnly {
                VStack(alignment: .leading, spacing: 8) {
                    Text("Agent 与模型").font(.headline).padding(.bottom, 6)
                    ForEach(app.agents) { agent in
                        Button { edit(agent) } label: {
                            HStack(spacing: 8) {
                                AgentLogoView(logo: agent.logo, id: agent.id, name: agent.name, fallbackIcon: app.agentIcon(agent), size: 17)
                                Text(agent.name)
                                    .fontWeight(draft.id == agent.id ? .semibold : .regular)
                                Spacer()
                            }
                            .padding(.vertical, 2)
                            .contentShape(Rectangle())
                        }.buttonStyle(.plain).disabled(busy)
                    }
                    Button { showingMarket = true } label: { Label("添加模型 / Agent", systemImage: "plus") }
                        .disabled(busy)
                    Spacer()
                }.padding(20).frame(width: 210).background(theme.side)
                Divider().overlay(theme.line)
            }
            VStack(alignment: .leading, spacing: 13) {
                HStack {
                    Text(draft.id.isEmpty ? "添加 Agent" : (draft.name + " · 连接与人格设置")).font(.title2.bold()).foregroundStyle(LankouTheme.ink)
                    Spacer()
                }
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        Form {
                            if draft.id == "brain" {
                                Picker("接入方式", selection: $draft.kind) {
                                    Text("使用本机 Codex 登录").tag("brain")
                                    Text("兼容 Chat Completions 的 API").tag("api")
                                }
                            } else {
                                Picker("接入方式", selection: $draft.kind) {
                                    Text("兼容 Chat Completions 的 API").tag("api")
                                    Text("Codex CLI").tag("codex")
                                    Text("Antigravity CLI").tag("agy")
                                    Text("WorkBuddy Code CLI").tag("codebuddy")
                                    Text("Claude Code").tag("claude-cli")
                                    Text("Gemini CLI").tag("gemini-cli")
                                    Text("自定义 CLI").tag("cli")
                                }
                            }
                            TextField("显示名称", text: $draft.name)
                            HStack(spacing: 8) {
                                TextField("模型 ID", text: $draft.model, prompt: Text(draft.kind == "api" ? "模型或推理接入点 ID" : "留空使用客户端默认模型"))
                                let modelChoices = app.agentModels[draft.id] ?? []
                                if !modelChoices.isEmpty {
                                    Menu("选择模型") {
                                        Button("账号默认") { draft.model = "" }
                                        Divider()
                                        ForEach(modelChoices, id: \.self) { m in
                                            Button(m) { draft.model = m }
                                        }
                                    }.fixedSize()
                                }
                            }
                            if draft.kind == "api" {
                                TextField("Chat Completions 完整地址", text: $draft.endpoint)
                                SecureField(draft.hasKey ? "API Key（留空保留）" : "API Key", text: $secret)
                                if draft.hasKey { Toggle("清除已保存的密钥", isOn: $clearKey) }
                            } else if draft.kind == "brain" {
                                Text("使用本机 Codex 账号额度，负责拆解与派单。").foregroundStyle(LankouTheme.muted)
                            } else {
                                TextField("CLI 路径", text: $draft.executable)
                                Text(draft.kind == "cli" ? "命令通过标准输入接收指令，通过标准输出返回结果。" : "使用对应 CLI 已有的登录状态。")
                                    .foregroundStyle(LankouTheme.muted)
                            }
                            VStack(alignment: .leading, spacing: 6) {
                                Text("模型人格 / 人设").font(.headline)
                                TextField("输入该模型的性格、专长边界与输出要求", text: $draft.persona, axis: .vertical)
                                    .lineLimit(2...4)
                                ScrollView(.horizontal, showsIndicators: false) {
                                    HStack(spacing: 6) {
                                        Text("参考人设：").font(.caption2).foregroundStyle(LankouTheme.muted)
                                        ForEach([
                                            ("Codex 严谨工程", "全栈工程与精确执行专家（Codex）：擅长严密代码实现、命令行排查与边界测试，先查证再动手，结论附带可运行证据。"),
                                            ("Antigravity 架构", "全局架构与系统审阅者（Antigravity）：擅长多文件工程分析、复杂系统排错与架构演进，给出清晰可落地的方案。"),
                                            ("Gemini 长文调研", "超长上下文与多模态研究顾问（Gemini）：视野开阔、擅长整合庞杂资料与技术文档，逻辑清晰地输出对比与洞察。"),
                                            ("Claude 精细编码", "细致克制、注重代码品味与长文质感的协作者（Claude）：注重边界严谨性、可维护性与优雅表达。"),
                                            ("DeepSeek 推理", "高密度逻辑推理与算法攻坚专家（DeepSeek）：直击核心逻辑，擅长复杂推理拆解与高效算法/脚本编写。"),
                                            ("豆包 中文爆款", "中文网感与短视频爆款文案顾问（豆包）：贴近抖音/小红书语境，表达自然有钩子，避免空话套话。"),
                                            ("WorkBuddy 办公", "企业办公与业务流程助理（WorkBuddy）：条理清晰、格式规范，交付物可直接用于汇报、SOP 或跨部门协作。"),
                                            ("Kimi 长文档", "超长文档研读与信息提炼专家（Kimi）：擅长长篇报告、合同/资料精准抽取与对比总结。")
                                        ], id: \.0) { preset in
                                            Button(preset.0) { draft.persona = preset.1 }
                                                .font(.caption2)
                                                .buttonStyle(.bordered)
                                        }
                                    }
                                }
                                Text("该模型接单或回应时，会严格遵循此人格与沟通风格。").font(.caption).foregroundStyle(LankouTheme.muted)
                            }
                            if draft.kind != "brain" {
                                VStack(alignment: .leading, spacing: 6) {
                                    Text("职责与擅长任务").font(.headline)
                                    TextField("例如：负责视频脚本审阅，交付问题清单和修改建议。", text: $draft.duties, axis: .vertical)
                                        .lineLimit(3...5)
                                    Text("大脑会参考这段描述和近期分工选择员工。").font(.caption).foregroundStyle(LankouTheme.muted)
                                    TextField("预期交付", text: $draft.delivery, prompt: Text("例如：问题清单和验证命令"), axis: .vertical)
                                        .lineLimit(2...3)
                                }
                            }
                        }.disabled(busy)
                        if draft.kind == "brain" {
                            VStack(alignment: .leading, spacing: 6) {
                                Text("工作台业务流程（总控运作流程）").font(.headline)
                                TextEditor(text: $draft.workflow).font(.body)
                                    .frame(minHeight: 110, maxHeight: 155)
                                    .scrollContentBackground(.hidden)
                                    .padding(6)
                                    .background(LankouTheme.panel, in: RoundedRectangle(cornerRadius: 8))
                                    .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(LankouTheme.line) }
                                    .accessibilityLabel("工作台业务流程")
                            }
                            Text("模型分工表").font(.headline)
                            Grid(alignment: .leading, horizontalSpacing: 13, verticalSpacing: 10) {
                                GridRow {
                                    Text("Agent／模型")
                                    Text("人格与负责任务")
                                    Text("预期交付")
                                }.font(.caption.weight(.semibold)).foregroundStyle(LankouTheme.muted)
                                ForEach(app.agents.filter { $0.kind != "brain" }) { agent in
                                    GridRow(alignment: .top) {
                                        Button { edit(agent) } label: {
                                            VStack(alignment: .leading, spacing: 2) {
                                                Text(agent.name).foregroundStyle(LankouTheme.blue)
                                                Text(agent.model.isEmpty ? (agent.kind == "api" ? "模型未填写" : "账号默认") : agent.model)
                                                    .font(.caption).foregroundStyle(LankouTheme.muted)
                                            }.frame(width: 122, alignment: .leading)
                                        }.buttonStyle(.plain)
                                        VStack(alignment: .leading, spacing: 3) {
                                            if !agent.persona.isEmpty {
                                                Text("人设：" + agent.persona).font(.caption).foregroundStyle(LankouTheme.orbitCyan)
                                            }
                                            Text(agent.duties.isEmpty ? "待填写" : agent.duties)
                                        }.frame(minWidth: 150, maxWidth: .infinity, alignment: .leading)
                                        Text(agent.delivery.isEmpty ? "待填写" : agent.delivery)
                                            .frame(minWidth: 130, maxWidth: .infinity, alignment: .leading)
                                    }.font(.callout)
                                }
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(10)
                            .background(LankouTheme.panel, in: RoundedRectangle(cornerRadius: 8))
                            .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(LankouTheme.line) }

                            Text("大脑派单规则").font(.headline)
                            TextEditor(text: $draft.routing).font(.body)
                                .frame(minHeight: 110, maxHeight: 160)
                                .scrollContentBackground(.hidden)
                                .padding(6)
                                .background(LankouTheme.panel, in: RoundedRectangle(cornerRadius: 8))
                                .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(LankouTheme.line) }
                                .accessibilityLabel("大脑派单规则")
                        }
                    }
                }
                if !status.isEmpty {
                    Text(status).font(.callout).foregroundStyle(LankouTheme.blue).textSelection(.enabled)
                }
                HStack {
                    Button("测试连接") { apply(testing: true) }
                    Spacer()
                    Button("保存设置") { apply(testing: false) }.buttonStyle(.borderedProminent)
                }.disabled(busy || draft.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }.padding(22).background(theme.bg)
        }
    }
}

@main struct PersonalWorkbench: App {
    var body: some Scene {
        WindowGroup { CommunityLaunch() }.defaultSize(width:1120,height:850)
    }
}

private struct CommunityLaunch: View {
    private static let folder = FileManager.default.homeDirectoryForCurrentUser.appending(path: "Library/Application Support/Lankou Community")
    private static let marker = folder.appending(path: "setup.json")
    @State private var complete = FileManager.default.fileExists(atPath: CommunityLaunch.marker.path)
    @State private var step = 0
    @State private var project = ""
    @State private var cli = false
    @State private var team = false
    @State private var history = false
    @State private var problem = ""
    private var name: String { project.trimmingCharacters(in: .whitespacesAndNewlines) }
    private let titles = ["创建工作间","连接大脑","组建团队","开始使用"]

    var body: some View {
        if complete { MainView() }
        else {
            VStack(alignment: .leading, spacing: 20) {
                Text("LANKOU    /    初始设置     \(step + 1) / 4").font(.headline).foregroundStyle(.blue)
                ProgressView(value: Double(step+1), total: 4)
                Text(titles[step]).font(.largeTitle.bold())
                switch step {
                case 0:
                    Text("工作间保存在本机。请填写新项目名称，已有工作台的配置不会被覆盖。")
                    TextField("例如：我的第一个项目", text: $project).textFieldStyle(.roundedBorder)
                case 1:
                    Text("如已安装并登录 Codex CLI，可以使用本机账号。也可以稍后右键大脑，在设置中配置 API。")
                    Toggle("使用本机 Codex 和员工 CLI", isOn: $cli)
                case 2:
                    Text("默认只创建大脑。可在侧栏单独添加员工，API 密钥需要自己填写。")
                    Toggle("加入五个标准员工模板", isOn: $team)
                    Toggle("同步本机 Agent 项目、会话摘要和外部定时任务", isOn: $history)
                default:
                    Text("工作间 · " + name)
                    Text("请先右键大脑打开设置，检查模型连接。需要手机通知时，打开「小助理」，按提示安装组件并扫码。未绑定前不会发送消息。")
                }
                Text(problem).foregroundStyle(.red)
                HStack {
                    if step > 0 { Button("上一步") { step -= 1; problem = "" } }
                    Spacer()
                    Button(step == 3 ? "进入工作台" : "下一步") {
                        guard !name.isEmpty, name != "总控", name.count <= 40, !name.hasSuffix("."),
                            name.rangeOfCharacter(from: CharacterSet(charactersIn: #"/\:*?"<>|"#).union(.controlCharacters)) == nil
                        else { problem = "请填写有效的工作间名称"; return }
                        problem = ""
                        if step < 3 { step += 1; return }
                        do {
                            try FileManager.default.createDirectory(at: Self.folder.appending(path: "Workspaces").appending(path: name), withIntermediateDirectories: true)
                            let options: [String:Any] = ["name":name,"cli":cli,"history":history,"team":team]
                            try JSONSerialization.data(withJSONObject: options).write(to: Self.marker, options:.atomic)
                            complete = true
                        } catch { problem = error.localizedDescription }
                    }.buttonStyle(.borderedProminent).keyboardShortcut(.defaultAction)
                }
            }.frame(width:460).padding(40).frame(minWidth:680,minHeight:480).controlSize(.large)
        }
    }
}
