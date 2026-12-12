import SwiftUI
import AppKit

struct GitHubSkillCenter: View {
    @ObservedObject private var account = SkillGitHubAccount.shared
    @State private var loginSheet = false
    @State private var query = ""
    @State private var repositories: [Repository] = []
    @State private var skills: [Skill] = []
    @State private var busy = false
    @State private var message = ""
    @State private var review: PendingInstall?
    @State private var searching = false
    @State private var selectedDetail: SkillDetail?
    @State private var installed: [String] = []
    @State private var showAllInstalled = false
    @State private var category = "全部"

    private struct Repository: Decodable, Identifiable {
        let full_name: String
        let description: String?
        let default_branch: String
        var id: String { full_name }
    }

    private struct SearchResponse: Decodable { let items: [Repository] }
    private struct TreeResponse: Decodable {
        struct Entry: Decodable { let path: String; let type: String }
        let tree: [Entry]
        let truncated: Bool
    }

    private struct Skill: Identifiable {
        let repo: Repository
        let path: String
        var name: String { path == "." ? repo.full_name.components(separatedBy: "/").last! : (path as NSString).lastPathComponent }
        var id: String { repo.full_name + ":" + path }
        var source: URL {
            var url = URL(string: "https://github.com")!
            for part in repo.full_name.split(separator: "/") { url.appendPathComponent(String(part)) }
            url.appendPathComponent("blob")
            url.appendPathComponent(repo.default_branch)
            if path != "." { url.appendPathComponent(path) }
            url.appendPathComponent("SKILL.md")
            return url
        }
    }

    private struct SkillDetail: Identifiable {
        let title: String
        let subtitle: String
        let source: URL
        let remote: Skill?
        var id: String { source.absoluteString }
    }

    private struct GitHubFile: Decodable {
        let content: String?
        let encoding: String?
    }

    private struct Featured: Identifiable {
        let id: String
        let title: String
        let detail: String
        let category: String
        let icon: String
        var skill: Skill {
            Skill(repo: Repository(full_name: "openai/skills", description: nil, default_branch: "main"),
                  path: "skills/.curated/" + id)
        }
    }

    private static let featured = [
        Featured(id: "pdf", title: "PDF 文档", detail: "阅读、生成和检查 PDF 页面。", category: "文档", icon: "doc.richtext"),
        Featured(id: "jupyter-notebook", title: "Jupyter Notebook", detail: "创建数据分析和实验笔记。", category: "文档", icon: "book.closed"),
        Featured(id: "playwright", title: "浏览器自动化", detail: "操作网页、填写表单和截图。", category: "开发", icon: "macwindow"),
        Featured(id: "gh-fix-ci", title: "排查 GitHub CI", detail: "查看检查日志并定位失败原因。", category: "开发", icon: "checkmark.seal"),
        Featured(id: "figma-implement-design", title: "还原 Figma 设计", detail: "把设计稿转成界面代码。", category: "设计", icon: "square.on.square"),
        Featured(id: "screenshot", title: "桌面截屏", detail: "截取应用窗口或指定区域。", category: "设计", icon: "camera.viewfinder")
    ]

    private struct PendingInstall {
        let skill: Skill
        let root: URL
        let output: String
    }

    private enum SkillError: LocalizedError {
        case failure(String)
        var errorDescription: String? { if case .failure(let message) = self { return message }; return nil }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                Text("技能中心").font(.title2.bold())
                Spacer()
                if account.login.isEmpty {
                    Text("游客模式").foregroundStyle(.secondary)
                    Button("登录 GitHub") { loginSheet = true }
                } else {
                    Text("GitHub · @" + account.login)
                    Button("断开") { account.disconnect(); query = ""; searching = false; skills = []; repositories = [] }
                }
            }.sheet(isPresented:$loginSheet) { SkillAccountSheet(account:account) }
            Text("搜索公开 GitHub 仓库，选择含 SKILL.md 的技能安装到 Codex。")
                .font(.callout).foregroundStyle(.secondary)
            HStack {
                TextField("技能关键词、owner/repo 或 GitHub 仓库链接", text: $query)
                    .textFieldStyle(.roundedBorder)
                    .onSubmit { search() }
                Button("搜索", systemImage: "magnifyingglass") { search() }
                    .buttonStyle(.borderedProminent).disabled(busy || query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                if busy { ProgressView().controlSize(.small) }
                if !query.isEmpty {
                    Button("清空搜索", systemImage: "xmark.circle") {
                        query = ""
                        searching = false
                    }
                    .labelStyle(.iconOnly)
                }
            }
            if !message.isEmpty && (searching || !busy) {
                Text(message).font(.callout).foregroundStyle(.secondary).textSelection(.enabled)
            }
            if !searching {
                home
            } else {
                List {
                if !skills.isEmpty {
                    Section("可安装技能") {
                        ForEach(skills) { skill in
                            HStack {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(skill.name).fontWeight(.semibold)
                                    Text(skill.repo.full_name + " · " + skill.path)
                                        .font(.caption).foregroundStyle(.secondary)
                                }
                                Spacer()
                                Button("查看详情") { showDetail(skill) }
                                    .buttonStyle(.borderless)
                                installButton(skill)
                            }
                        }
                    }
                }
                if !repositories.isEmpty {
                    Section("GitHub 仓库") {
                        ForEach(repositories) { repo in
                            Button {
                                run { try await openRepository(repo) }
                            } label: {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(repo.full_name).fontWeight(.semibold)
                                    if let description = repo.description {
                                        Text(description).lineLimit(2).font(.caption).foregroundStyle(.secondary)
                                    }
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain).disabled(busy)
                        }
                    }
                }
            }
            .scrollContentBackground(.hidden)
            }
        }
        .onAppear { reloadInstalled() }
        .onChange(of: query) {
            if query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                searching = false
                message = ""
            }
        }
        .padding(24)
        .frame(maxWidth: 880, maxHeight: .infinity, alignment: .topLeading)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .sheet(item: $selectedDetail) { detail in
            SkillDetailView(detail: detail, installed: installed.contains(detail.remote?.name ?? detail.title)) {
                guard let skill = detail.remote else { return }
                selectedDetail = nil
                install(skill)
            }
        }
        .alert("扫描发现需要确认的风险", isPresented: Binding(
            get: { review != nil },
            set: { if !$0, let review { try? FileManager.default.removeItem(at: review.root); self.review = nil } }
        ), presenting: review) { pending in
            Button("仍然安装") {
                review = nil
                finish(pending)
            }
            Button("取消", role: .cancel) {
                try? FileManager.default.removeItem(at: pending.root)
                review = nil
            }
        } message: { pending in
            Text(String(pending.output.suffix(900)))
        }
    }

    private var home: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Text("已安装 · \(installed.count)").font(.headline)
                        Spacer()
                        if installed.count > 4 {
                            Button(showAllInstalled ? "收起" : "查看全部") { showAllInstalled.toggle() }
                                .buttonStyle(.plain)
                        }
                    }
                    if installed.isEmpty {
                        Text("还没有安装技能。可以从下方精选开始。")
                            .font(.callout).foregroundStyle(.secondary)
                    } else {
                        ForEach(Array(showAllInstalled ? installed : Array(installed.prefix(4))), id: \.self) { name in
                            Button {
                                let file = Self.installedDirectory.appending(path: name).appending(path: "SKILL.md")
                                selectedDetail = SkillDetail(title: name, subtitle: "本机已安装", source: file, remote: nil)
                            } label: {
                                HStack {
                                    Label(name, systemImage: "checkmark.circle.fill")
                                    Spacer()
                                    Image(systemName: "chevron.right").foregroundStyle(.secondary)
                                }
                                .font(.callout)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                Divider()
                VStack(alignment: .leading, spacing: 12) {
                    Text("官方精选").font(.headline)
                    Picker("用途", selection: $category) {
                        ForEach(["全部", "文档", "开发", "设计"], id: \.self) { Text($0).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    .frame(maxWidth: 320)
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 210), spacing: 12)], spacing: 12) {
                        ForEach(Self.featured.filter { category == "全部" || $0.category == category }) { item in
                            VStack(alignment: .leading, spacing: 8) {
                                Button { showDetail(item.skill, title: item.title) } label: {
                                    Label(item.title, systemImage: item.icon).font(.headline)
                                        .frame(maxWidth: .infinity, alignment: .leading)
                                        .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                Text(item.detail).font(.callout).foregroundStyle(.secondary)
                                Spacer(minLength: 0)
                                HStack {
                                    Button("查看详情") { showDetail(item.skill, title: item.title) }
                                        .font(.caption).buttonStyle(.plain)
                                    Spacer()
                                    installButton(item.skill)
                                }
                            }
                            .padding(12)
                            .frame(maxWidth: .infinity, minHeight: 112, alignment: .leading)
                            .background(.quaternary.opacity(0.4), in: RoundedRectangle(cornerRadius: 12))
                        }
                    }
                }
            }
            .padding(.vertical, 4)
        }
    }

    private func showDetail(_ skill: Skill, title: String? = nil) {
        selectedDetail = SkillDetail(title: title ?? skill.name, subtitle: skill.repo.full_name,
                                     source: skill.source, remote: skill)
    }

    private struct SkillDetailView: View {
        let detail: SkillDetail
        let installed: Bool
        let onInstall: () -> Void
        @Environment(\.dismiss) private var dismiss
        @State private var document: String?
        @State private var error: String?

        var body: some View {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(detail.title).font(.title2.bold())
                        Text(detail.subtitle).foregroundStyle(.secondary)
                    }
                    Spacer()
                    if let remote = detail.remote {
                        Link("GitHub 源文件", destination: remote.source)
                        if !installed {
                            Button("安装到 Codex", action: onInstall)
                                .buttonStyle(.borderedProminent)
                                .disabled(document == nil)
                        }
                    }
                    Button("关闭") { dismiss() }
                        .keyboardShortcut(.cancelAction)
                }
                Divider()
                if let document {
                    let section = Self.sections(document)
                    ScrollView {
                        VStack(alignment: .leading, spacing: 14) {
                            if let description = section.summary {
                                Text("这个技能能做什么").font(.headline)
                                Text(description).font(.body).textSelection(.enabled)
                                Divider()
                            }
                            Text("SKILL.md").font(.caption.monospaced()).foregroundStyle(.secondary)
                            ForEach(Array(section.body.components(separatedBy: "\n\n").enumerated()), id: \.offset) { _, part in
                                let markdown = try? AttributedString(markdown: part, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))
                                Text(markdown ?? AttributedString(part)).textSelection(.enabled)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.bottom, 10)
                    }
                } else if let error {
                    ContentUnavailableView("无法读取技能详情", systemImage: "doc.questionmark", description: Text(error))
                } else {
                    ProgressView("正在读取技能说明…")
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .padding(24)
            .frame(width: 680, height: 520)
            .task(id: detail.id) {
                do {
                    if let remote = detail.remote {
                        var path = ["repos"] + remote.repo.full_name.split(separator: "/").map(String.init) + ["contents"]
                        if remote.path != "." { path += remote.path.split(separator: "/").map(String.init) }
                        path.append("SKILL.md")
                        let file: GitHubFile = try await GitHubSkillCenter.fetch(path, query: [
                            URLQueryItem(name: "ref", value: remote.repo.default_branch)
                        ])
                        guard file.encoding == "base64", let content = file.content,
                              let bytes = Data(base64Encoded: content, options: .ignoreUnknownCharacters),
                              let text = String(data: bytes, encoding: .utf8) else {
                            throw SkillError.failure("GitHub 没有返回可查看的说明文件。")
                        }
                        document = text
                    } else {
                        document = try String(contentsOf: detail.source, encoding: .utf8)
                    }
                } catch {
                    if !Task.isCancelled { self.error = error.localizedDescription }
                }
            }
        }

        private static func sections(_ document: String) -> (summary: String?, body: String) {
            let lines = document.split(separator: "\n", omittingEmptySubsequences: false).map(String.init)
            guard lines.first == "---",
                  let end = lines.dropFirst().firstIndex(where: { $0 == "---" }) else { return (nil, document) }
            let body = lines.dropFirst(end + 1).joined(separator: "\n").trimmingCharacters(in: .whitespacesAndNewlines)
            guard let index = lines[..<end].firstIndex(where: { $0.hasPrefix("description:") }) else { return (nil, body) }
            let value = lines[index].dropFirst("description:".count).trimmingCharacters(in: .whitespaces)
            let block = lines[(index + 1)..<end].prefix { $0.isEmpty || $0.first?.isWhitespace == true }
            let summary = value.isEmpty || value.hasPrefix(">") || value.hasPrefix("|")
                ? block.map { $0.trimmingCharacters(in: .whitespaces) }.joined(separator: " ")
                : value.trimmingCharacters(in: CharacterSet(charactersIn: "\"'"))
            return (summary.isEmpty ? nil : summary, body)
        }
    }

    @ViewBuilder private func installButton(_ skill: Skill) -> some View {
        if installed.contains(skill.name) {
            Label("已安装", systemImage: "checkmark").font(.caption).foregroundStyle(.secondary)
        } else {
            Button("安装到 Codex") { install(skill) }.disabled(busy)
        }
    }

    private static var installedDirectory: URL {
        let home = FileManager.default.homeDirectoryForCurrentUser
        let codex = ProcessInfo.processInfo.environment["CODEX_HOME"].map {
            URL(fileURLWithPath: $0, isDirectory: true)
        } ?? home.appending(path: ".codex")
        return codex.appending(path: "skills")
    }

    private func reloadInstalled() {
        let manager = FileManager.default
        let modified = URLResourceKey.contentModificationDateKey
        let items = (try? manager.contentsOfDirectory(at: Self.installedDirectory,
                    includingPropertiesForKeys: [modified], options: .skipsHiddenFiles)) ?? []
        installed = items.filter { manager.isReadableFile(atPath: $0.appending(path: "SKILL.md").path) }
            .sorted {
                let first = (try? $0.resourceValues(forKeys: [modified]).contentModificationDate) ?? .distantPast
                let second = (try? $1.resourceValues(forKeys: [modified]).contentModificationDate) ?? .distantPast
                if first != second { return first > second }
                return $0.lastPathComponent < $1.lastPathComponent
            }.map(\.lastPathComponent)
    }

    private func run(_ operation: @escaping @MainActor () async throws -> Void) {
        guard !busy else { return }
        busy = true
        message = ""
        Task {
            defer { busy = false }
            do { try await operation() }
            catch { message = error.localizedDescription }
        }
    }

    private func search() {
        let keyword = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !keyword.isEmpty, !busy else { return }
        searching = true
        run {
            skills = []
            repositories = []
            if let slug = Self.repositorySlug(keyword) {
                let repo: Repository = try await Self.fetch(["repos"] + slug)
                try await openRepository(repo)
            } else {
                let curated: [Skill]
                if let official: Repository = try? await Self.fetch(["repos", "openai", "skills"]),
                   let catalog = try? await Self.listSkills(official) {
                    curated = catalog.skills.filter {
                        $0.path.hasPrefix("skills/.curated/") && $0.name.localizedCaseInsensitiveContains(keyword)
                    }
                } else { curated = [] }
                skills = curated
                let result: SearchResponse = try await Self.fetch(["search", "repositories"], query: [
                    URLQueryItem(name: "q", value: keyword + " skill is:public"),
                    URLQueryItem(name: "per_page", value: "15")
                ])
                repositories = result.items
                if curated.isEmpty && repositories.isEmpty { message = "没有匹配结果。试试其他关键词，或粘贴仓库链接。" }
                else { message = "点开仓库可查看其中的技能。" }
            }
        }
    }

    private func openRepository(_ repo: Repository) async throws {
        let result = try await Self.listSkills(repo)
        skills = result.skills
        if result.truncated {
            message = "GitHub 只返回了部分目录，以下是已找到的技能。"
        } else if skills.isEmpty {
            message = repo.full_name + " 中没有找到 SKILL.md。"
        }
    }

    private static func repositorySlug(_ value: String) -> [String]? {
        let parts: [String]
        if let url = URL(string: value), url.scheme == "https", url.host?.lowercased() == "github.com" {
            parts = Array(url.path.split(separator: "/").prefix(2)).map(String.init)
        } else {
            parts = value.split(separator: "/", omittingEmptySubsequences: false).map(String.init)
        }
        guard parts.count == 2, parts.allSatisfy({
            $0.range(of: #"^[A-Za-z0-9_.-]+$"#, options: .regularExpression) != nil && $0 != "." && $0 != ".."
        }) else { return nil }
        return parts
    }

    private static func fetch<T: Decodable>(_ components: [String], query: [URLQueryItem] = []) async throws -> T {
        var base = URL(string: "https://api.github.com")!
        for component in components { base.appendPathComponent(component) }
        var url = URLComponents(url: base, resolvingAgainstBaseURL: false)!
        if !query.isEmpty { url.queryItems = query }
        var request = URLRequest(url: url.url!, timeoutInterval: 20)
        request.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        request.setValue("Lankou-Workbench", forHTTPHeaderField: "User-Agent")
        let (body, response) = try await SkillGitHubAccount.shared.load(request)
        switch (response as? HTTPURLResponse)?.statusCode {
        case 200: return try JSONDecoder().decode(T.self, from: body)
        case 403, 429: throw SkillError.failure("GitHub 限制了当前请求，请稍后再试。")
        case 404: throw SkillError.failure("找不到公开仓库或目录。")
        default: throw SkillError.failure("GitHub 请求失败，请重试。")
        }
    }

    private static func listSkills(_ repo: Repository) async throws -> (skills: [Skill], truncated: Bool) {
        let tree: TreeResponse = try await fetch(["repos"] + repo.full_name.split(separator: "/").map(String.init) +
            ["git", "trees", repo.default_branch], query: [URLQueryItem(name: "recursive", value: "1")])
        let skills = tree.tree.compactMap { entry -> Skill? in
            guard entry.type == "blob", (entry.path as NSString).lastPathComponent == "SKILL.md" else { return nil }
            let directory = (entry.path as NSString).deletingLastPathComponent
            let parts = directory.split(separator: "/")
            guard !parts.contains(".."), !parts.contains(".system") else { return nil }
            return Skill(repo: repo, path: directory.isEmpty ? "." : directory)
        }
        return (skills, tree.truncated)
    }

    private func install(_ skill: Skill) {
        run {
            let pending = try await Task.detached(priority: .userInitiated) { try Self.prepare(skill) }.value
            if pending.output.isEmpty { finish(pending) }
            else { review = pending }
        }
    }

    private func finish(_ pending: PendingInstall) {
        defer { try? FileManager.default.removeItem(at: pending.root) }
        do {
            let manager = FileManager.default
            let skills = Self.installedDirectory
            let target = skills.appending(path: pending.skill.name)
            guard !manager.fileExists(atPath: target.path) else { throw SkillError.failure("已安装同名技能，保留现有目录。") }
            try manager.createDirectory(at: skills, withIntermediateDirectories: true)
            try manager.moveItem(at: pending.root.appending(path: pending.skill.name), to: target)
            reloadInstalled()
            message = "已安装「" + pending.skill.name + "」。在 Codex 的下一轮对话可使用。"
        } catch { message = error.localizedDescription }
    }

    nonisolated private static func prepare(_ skill: Skill) throws -> PendingInstall {
        let manager = FileManager.default
        let home = manager.homeDirectoryForCurrentUser
        let script = home.appending(path: ".codex/skills/.system/skill-installer/scripts/install-skill-from-github.py")
        let scanner = home.appending(path: ".agents/skills/skillscan/scripts/scanner.py")
        guard manager.isReadableFile(atPath: script.path), manager.isReadableFile(atPath: scanner.path) else {
            throw SkillError.failure("找不到本机的 Codex 安装器或 SkillScan。")
        }
        let root = manager.temporaryDirectory.appending(path: "lankou-skill-" + UUID().uuidString)
        try manager.createDirectory(at: root, withIntermediateDirectories: false)
        var preserve = false
        defer { if !preserve { try? manager.removeItem(at: root) } }
        let downloaded = try python([script.path, "--repo", skill.repo.full_name, "--path", skill.path,
                                     "--ref", skill.repo.default_branch, "--dest", root.path,
                                     "--name", skill.name, "--method", "download"])
        guard downloaded.code == 0 else { throw SkillError.failure("下载失败。 " + String(downloaded.output.suffix(500))) }
        let scanned = try python([scanner.path, "scan", root.appending(path: skill.name).path])
        switch scanned.code {
        case 0, 1:
            preserve = true
            return PendingInstall(skill: skill, root: root, output: scanned.code == 0 ? "" : scanned.output.isEmpty ? "SkillScan 报告低或中等级风险。" : scanned.output)
        case 2: throw SkillError.failure("SkillScan 检出高风险，已阻止安装。 " + String(scanned.output.suffix(500)))
        default: throw SkillError.failure("SkillScan 未完成，技能未安装。 " + String(scanned.output.suffix(500)))
        }
    }

    nonisolated private static func python(_ arguments: [String]) throws -> (code: Int32, output: String) {
        let process = Process()
        process.executableURL = URL(fileURLWithPath: "/usr/bin/python3")
        process.arguments = arguments
        let pipe = Pipe()
        process.standardOutput = pipe
        process.standardError = pipe
        try process.run()
        let output = pipe.fileHandleForReading.readDataToEndOfFile()
        process.waitUntilExit()
        return (process.terminationStatus, String(decoding: output, as: UTF8.self))
    }
}

@MainActor private final class SkillGitHubAccount: ObservableObject {
    static let shared = SkillGitHubAccount()
    @Published private(set) var login = ""
    private var access = ""
    private var attempt = UUID()
    private struct Profile: Decodable { let login: String }
    private static let session = URLSession(configuration: .ephemeral)
    enum Failure: LocalizedError {
        case cli, invalid, unavailable
        var errorDescription: String? {
            switch self {
            case .cli: return "没有找到已登录的 GitHub CLI。可使用下方的只读令牌登录。"
            case .invalid: return "GitHub 授权无效或已过期，请重新登录。"
            case .unavailable: return "暂时无法验证 GitHub 账号，请稍后重试。"
            }
        }
    }
    private nonisolated static func localCredential() throws -> String {
        let home = FileManager.default.homeDirectoryForCurrentUser.path
        let paths = [home + "/.local/bin/gh", "/opt/homebrew/bin/gh", "/usr/local/bin/gh",
                     Bundle.main.bundleURL.appending(path:"Contents/Helpers/gh").path]
        guard let path = paths.first(where: FileManager.default.isExecutableFile(atPath:)) else { throw Failure.cli }
        let command = Process(), output = Pipe()
        command.executableURL = URL(fileURLWithPath:path)
        command.arguments = ["auth","token","--hostname","github.com"]
        command.standardOutput = output
        command.standardError = FileHandle.nullDevice
        command.standardInput = FileHandle.nullDevice
        try command.run()
        let data = output.fileHandleForReading.readDataToEndOfFile()
        command.waitUntilExit()
        guard command.terminationStatus == 0 else { throw Failure.cli }
        return String(decoding:data,as:UTF8.self).trimmingCharacters(in:.whitespacesAndNewlines)
    }
    func disconnect() { attempt = UUID(); access = ""; login = "" }
    func connect(_ supplied: String?) async throws {
        let ticket = UUID()
        attempt = ticket
        let candidate: String
        if let supplied { candidate = supplied.trimmingCharacters(in:.whitespacesAndNewlines) }
        else { candidate = try await Task.detached { try Self.localCredential() }.value }
        guard candidate.range(of: #"^[A-Za-z0-9_\-]{20,512}$"#,options:.regularExpression) != nil else { throw Failure.invalid }
        var request = URLRequest(url:URL(string:"https://api.github.com/user")!,timeoutInterval:15)
        request.setValue("Bearer " + candidate,forHTTPHeaderField:"Authorization")
        request.setValue("Lankou-Workbench",forHTTPHeaderField:"User-Agent")
        let (data,response) = try await Self.session.data(for:request)
        guard ticket == attempt else { throw CancellationError() }
        guard (response as? HTTPURLResponse)?.statusCode != 401 else { throw Failure.invalid }
        guard (response as? HTTPURLResponse)?.statusCode == 200,
              let profile = try? JSONDecoder().decode(Profile.self,from:data), !profile.login.isEmpty else { throw Failure.unavailable }
        access = candidate
        login = profile.login
    }
    func load(_ input:URLRequest) async throws -> (Data,URLResponse) {
        var request = input
        let ticket = attempt
        guard input.url?.scheme == "https", input.url?.host == "api.github.com" else { throw Failure.invalid }
        if !access.isEmpty { request.setValue("Bearer " + access,forHTTPHeaderField:"Authorization") }
        let result = try await Self.session.data(for:request)
        guard ticket == attempt else { throw CancellationError() }
        if (result.1 as? HTTPURLResponse)?.statusCode == 401 { disconnect(); throw Failure.invalid }
        return result
    }
}

private struct SkillAccountSheet: View {
    @ObservedObject var account: SkillGitHubAccount
    @Environment(\.dismiss) private var dismiss
    @State private var token = ""
    @State private var waiting = false
    @State private var error = ""
    var body: some View {
        VStack(alignment:.leading,spacing:16) {
            Text("登录 GitHub").font(.title.bold())
            Text("可选 · 游客也能搜索和查看公开技能。连接只在本次运行期间有效，工作台不会保存令牌到磁盘。").foregroundStyle(.secondary)
            Button("连接本机已登录的 GitHub CLI") { connect(nil) }.disabled(waiting)
            Divider()
            Text("也可以使用个人访问令牌").font(.headline)
            Link("前往 GitHub 创建只读令牌 ↗",destination:URL(string:"https://github.com/settings/personal-access-tokens/new")!)
            Text("仅选择公开仓库，不需要写入权限。请勿输入账号密码。").font(.callout).foregroundStyle(.secondary)
            SecureField("粘贴 GitHub 令牌",text:$token).textFieldStyle(.roundedBorder).disabled(waiting)
            if !error.isEmpty { Text(error).foregroundStyle(.red) }
            HStack {
                Button("继续使用游客模式") { account.disconnect(); dismiss() }.keyboardShortcut(.cancelAction)
                Spacer()
                if waiting { ProgressView().controlSize(.small) }
                Button("验证并登录") { connect(token) }.buttonStyle(.borderedProminent).disabled(waiting || token.isEmpty)
            }
        }.padding(28).frame(width:470).interactiveDismissDisabled(waiting)
    }
    private func connect(_ value:String?) {
        waiting = true; error = ""; token = ""
        Task {
            defer { waiting = false }
            do { try await account.connect(value); dismiss() }
            catch { self.error = error.localizedDescription }
        }
    }
}
