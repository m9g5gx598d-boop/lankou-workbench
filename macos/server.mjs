import { createServer } from 'node:http';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync, renameSync, existsSync, statSync } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const defaultProjects = [];
const workspaceRoot = process.env.WORKBENCH_PROJECTS || dirname(dirname(root));
const port = Number(process.env.WORKBENCH_PORT || 4317);
const data = process.env.WORKBENCH_DATA || join(root, '.local');
mkdirSync(data, { recursive: true, mode: 0o700 });
mkdirSync(workspaceRoot, { recursive: true, mode: 0o700 });
const projectsPath = join(data, 'projects.json');
let projects = existsSync(projectsPath) ? JSON.parse(readFileSync(projectsPath, 'utf8')) : defaultProjects;
function persistProjects() {
  writeFileSync(projectsPath + '.tmp', JSON.stringify(projects, null, 2), { mode: 0o600 });
  renameSync(projectsPath + '.tmp', projectsPath);
}
const localAutosPath = join(data, 'automations.json');
let localAutos = existsSync(localAutosPath) ? JSON.parse(readFileSync(localAutosPath, 'utf8')) : [];
function persistLocalAutos() {
  writeFileSync(localAutosPath + '.tmp', JSON.stringify(localAutos, null, 2), { mode: 0o600 });
  renameSync(localAutosPath + '.tmp', localAutosPath);
}
const ledger = join(data, 'tasks.json');
const tasks = existsSync(ledger) ? JSON.parse(readFileSync(ledger, 'utf8')) : [];
const bundledCodex = join(process.env.HOME || '', 'Desktop/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex');
const codex = process.env.WORKBENCH_CODEX || (existsSync(bundledCodex) ? bundledCodex : 'codex');
const settingsPath = join(data, 'agents.json');
const brain = { id: 'brain', name: '大脑', kind: 'brain', model: '', endpoint: '', executable: codex };
const duties = {
  codex: '本机代码、脚本、数据处理、文件检查和技术方案。',
  antigravity: '软件项目分析、代码审阅、开发方案、工程排错。',
  gemini: '多模态理解、超长上下文资料综合与技术调研。',
  doubao: '中文选题、文案、内容提炼和文字改写。',
  workbuddy: '办公材料整理、业务文档、工作流程和文字交付。'
};
const deliveries = {
  codex: '脚本、改动摘要、运行或验证结果。',
  antigravity: '工程方案、审阅清单、问题定位和建议。',
  gemini: '调研报告、多维对比分析或代码方案。',
  doubao: '中文选题、可用的文案、摘要或改写稿。',
  workbuddy: '办公文档、流程清单、业务简报或交付物路径。'
};
const personas = {
  brain: '你是 Lankou-工作台 的总控大脑：冷静、结构化、善于全局统筹。不亲自越权干员工的细活，而是精准拆解目标、明确边界与验收标准。',
  codex: '全栈工程与精确执行专家（Codex）：擅长严密代码实现、命令行排查与边界测试，先查证再动手，结论附带可运行证据。',
  antigravity: '全局架构与系统审阅者（Antigravity）：擅长多文件工程分析、复杂系统排错与架构演进，给出清晰可落地的方案。',
  gemini: '超长上下文与多模态研究顾问（Gemini）：视野开阔、擅长整合庞杂资料与技术文档，逻辑清晰地输出对比与洞察。',
  doubao: '中文网感与短视频爆款文案顾问（豆包）：贴近抖音/小红书语境，表达自然有钩子，避免空话套话。',
  workbuddy: '企业办公与业务流程助理（WorkBuddy）：条理清晰、格式规范，交付物可直接用于汇报、SOP 或跨部门协作。'
};
const defaultWorkflow = [
  '1. 需求接收：识别用户意图、目标工作间、涉及员工与最终交付标准。',
  '2. 任务拆解：复杂需求拆分为相互独立的子任务；简单问答由大脑直接回应。',
  '3. 员工匹配：结合各 Agent 的人格设定、职责范围与近期分工，为每个子任务指定唯一负责人。',
  '4. 派单下发：将子任务下发至对应工作间执行，写清目标、已知材料、交付格式与验收条件。',
  '5. 汇总留痕：追踪子任务状态，核验可验证交付物后向用户统一反馈。'
].join('\n');
const defaultRouting = [
  '先识别用户目标和任务类型，结合所需工具、项目与交付物判断。',
  '用户点名员工时优先使用该员工。其他情况按职责和相关历史分工选择，历史不相关就重新拆解。',
  '简单问答由大脑直接回应。执行工作交给已配置、职责匹配的员工。',
  '独立子任务可并行。每个子任务只指定一个负责人，并写清目标、已提供材料、交付格式和验收条件。',
  '员工的文字回执只代表其报告的结果。缺少文件或其他可核验证据时，说明待验收。'
].join('\n');
const defaults = [
  brain,
  { id: 'codex', name: 'Codex', kind: 'codex', model: '', endpoint: '', executable: codex, logo: 'chatgpt' },
  { id: 'antigravity', name: 'Google Antigravity', kind: 'agy', model: '', endpoint: '', executable: join(process.env.HOME, '.local/bin/agy'), logo: 'gemini' },
  { id: 'gemini', name: 'Gemini', kind: 'api', model: 'gemini-2.5-pro', endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', executable: '', logo: 'gemini' },
  { id: 'doubao', name: '豆包', kind: 'api', model: '', endpoint: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions', executable: '', logo: 'doubao' },
  { id: 'workbuddy', name: 'WorkBuddy Code', kind: 'codebuddy', model: '', endpoint: '', executable: join(process.env.HOME, '.local/bin/codebuddy'), logo: 'workbuddy' }
];
let agents = existsSync(settingsPath) ? JSON.parse(readFileSync(settingsPath, 'utf8')) : defaults;
if (!agents.some(agent => agent.id === 'brain')) agents.unshift(brain);
// 已有 agents.json 时只尊重用户的增删与编辑，不再自动补回任何默认员工（仅全新安装使用 defaults）。
agents = agents.map(agent => ({
  ...agent,
  duties: agent.duties ?? duties[agent.id] ?? '',
  delivery: agent.delivery ?? deliveries[agent.id] ?? '',
  persona: agent.persona ?? personas[agent.id] ?? '',
  workflow: agent.workflow ?? (agent.id === 'brain' ? defaultWorkflow : ''),
  routing: agent.routing ?? (agent.id === 'brain' ? defaultRouting : '')
}));
const agentById = id => agents.find(agent => agent.id === id);
const ready = agent => agent?.kind === 'api'
  ? Boolean(agent.endpoint && agent.model && agent.apiKey)
  : Boolean(agent?.executable);
function publicAgents() {
  return agents.map(({ apiKey, ...agent }) => ({ ...agent, ready: ready(agentById(agent.id)), hasKey: Boolean(apiKey) }));
}
function persistAgents() {
  writeFileSync(settingsPath + '.tmp', JSON.stringify(agents, null, 2), { mode: 0o600 });
  renameSync(settingsPath + '.tmp', settingsPath);
}
function checkedAgent(body) {
  const old = agentById(body.id);
  const id = old?.id || randomUUID();
  const kind = id === 'brain' ? (body.kind === 'api' ? 'api' : 'brain') : (body.kind || old?.kind || 'api');
  if (!['api', 'codex', 'agy', 'codebuddy', 'brain', 'cli', 'claude-cli', 'gemini-cli'].includes(kind)) throw Error('请选择有效接入方式。');
  const name = String(body.name || '').trim();
  const model = String(body.model || '').trim();
  const executable = kind === 'brain' ? codex : String(body.executable || '').trim();
  const description = String(body.duties || '').trim();
  const delivery = String(body.delivery ?? old?.delivery ?? '').trim();
  const persona = String(body.persona ?? old?.persona ?? '').trim();
  const workflow = String(body.workflow ?? old?.workflow ?? '').trim();
  const routing = String(body.routing ?? old?.routing ?? '').trim();
  const logo = String(body.logo ?? old?.logo ?? '').trim();
  if (delivery.length > 1500 || persona.length > 3000 || workflow.length > 5000 || routing.length > 5000) throw Error('人格、业务流程、交付说明或派单规则过长。');
  if (description.length > 4000) throw Error('职责说明最多 4000 字。');
  const endpoint = String(body.endpoint || '').trim();
  if (!name || name.length > 80 || (model && !/^[a-zA-Z0-9._:/-]{1,120}$/.test(model))) throw Error('请检查名称和模型 ID。');
  if (kind !== 'api' && !executable.startsWith('/') && (kind === 'cli' || executable !== 'codex')) throw Error('请填写 CLI 的绝对路径。');
  if (kind === 'api' && endpoint) {
    const url = new URL(endpoint);
    if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) || url.username || url.password) throw Error('接口须使用 HTTPS 或本机 HTTP。');
  }
  return { id, kind, name, model, executable, endpoint, duties: description, delivery, persona, workflow, routing, logo,
    apiKey: body.clearKey ? '' : String(body.apiKey || '').trim() || old?.apiKey || '' };
}
function taskDirectory(project, projectPath) {
  if (projectPath && typeof projectPath === 'string' && projectPath.startsWith('/') && existsSync(projectPath)) return projectPath;
  return project === '总控' ? root : join(workspaceRoot, project);
}
async function apiRun(agent, input, model, effort) {
  const body = { model: model || agent.model, messages: [{ role: 'user', content: input }] };
  if (effort) body.reasoning_effort = effort === 'xhigh' ? 'high' : effort;
  const response = await fetch(agent.endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(120000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + agent.apiKey },
    body: JSON.stringify(body)
  });
  if (!response.ok) throw Error('模型接口返回 HTTP ' + response.status + '，请核对密钥、模型和额度。');
  const result = await response.json();
  const content = result.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw Error('模型没有返回文本。');
  return content;
}
function cliRun(agent, task, input) {
  const usesStdin = agent.kind === 'cli';
  const args = [];
  if (agent.kind === 'agy') args.push('--mode', 'plan', '--sandbox', '--output-format', 'json', '-p', input);
  if (['codebuddy', 'claude-cli'].includes(agent.kind)) args.push('--print', '--permission-mode', 'plan', input);
  if (agent.kind === 'gemini-cli') args.push('--approval-mode', 'plan', '--output-format', 'text', '--prompt', input);
  if (['agy', 'codebuddy'].includes(agent.kind) && task.effort) {
    const eff = agent.kind === 'agy' && task.effort === 'minimal' ? 'low' : task.effort;
    args.unshift('--effort', eff);
  }
  if (!usesStdin && (task.model || agent.model)) args.unshift('--model', task.model || agent.model);
  return new Promise((resolve, reject) => {
    const child = spawn(agent.executable, args, {
      cwd: taskDirectory(task.project, task.projectPath),
      stdio: [usesStdin ? 'pipe' : 'ignore', 'pipe', 'ignore']
    });
    if (usesStdin) {
      child.stdin.on('error', () => {}); // The exit handler reports early termination.
      child.stdin.end(input + '\n', 'utf8');
    }
    if (task.id) runningChildren.set(task.id, child);
    let output = '';
    const timer = setTimeout(() => child.kill('SIGTERM'), 120000);
    child.stdout.setEncoding('utf8').on('data', part => { output = (output + part).slice(-100000); });
    child.on('error', () => { if (task.id) runningChildren.delete(task.id); clearTimeout(timer); reject(Error('无法启动 CLI，请核对路径。')); });
    child.on('close', code => {
      if (task.id) runningChildren.delete(task.id);
      clearTimeout(timer);
      if (task.status === '已取消') return reject(Error('任务已取消'));
      if (agent.kind === 'agy') {
        let result;
        try { result = JSON.parse(output); } catch {}
        if (task.id && typeof result?.conversation_id === 'string' && result.conversation_id) {
          update(task, { nativeSession: result.conversation_id });
        }
        if (code === 0 && result?.status === 'SUCCESS' && result.response?.trim()) {
          return resolve(result.response.trim());
        }
        return reject(Error('Antigravity 未完成任务，请检查客户端登录和模型设置。'));
      }
      if (code === 0 && output.trim()) resolve(output.trim());
      else if (/401|Authentication required|login/i.test(output)) reject(Error('该 CLI 尚未登录，请先在终端完成登录授权。'));
      else reject(Error('CLI 没有返回结果，请确认客户端已登录及所选模型可用。'));
    });
  });
}
function execute(agent, task, prompt) {
  if (!ready(agent)) throw Error('请先在设置中完成 Agent 配置。');
  if (agent.kind === 'api') return apiRun(agent, prompt, task.model, task.effort);
  if (agent.kind === 'codex' || agent.kind === 'brain') return codexExec(task, prompt, agent.kind === 'brain' ? codex : agent.executable);
  return cliRun(agent, task, prompt);
}
const queue = [];
let active = 0;
const runningChildren = new Map();
const stamp = () => new Date().toISOString();
function save() {
  writeFileSync(ledger + '.tmp', JSON.stringify(tasks, null, 2), { mode: 0o600 });
  renameSync(ledger + '.tmp', ledger);
}
for (const task of tasks) {
  if (['排队中', '运行中'].includes(task.status)) {
    task.status = '已中断';
    task.progress = '服务重启';
  }
}
save();

function createTask({ prompt, project, projectPath = null, parent = null, depth = 0, model = null, effort = null, agentId = 'codex' }) {
  const task = { id: randomUUID(), parent, depth, prompt, project, projectPath, agent: agentById(agentId)?.name || 'Codex', agentId, model: model || agentById(agentId)?.model || null, effort: effort || null,
    status: '排队中', progress: '等待执行', at: stamp(), updated: stamp() };
  tasks.push(task);
  queue.push(task);
  save();
  drain();
  return task;
}
function drain() {
  while (active < 3) {
    const index = queue.findIndex(item => !tasks.some(other =>
      other.project === item.project && other.status === '运行中'));
    if (index < 0) break;
    const [task] = queue.splice(index, 1);
    active++;
    run(task).finally(() => { active--; drain(); });
  }
}
function update(task, fields) {
  Object.assign(task, fields, { updated: stamp() });
  save();
}
function codexExec(task, input, executable) {
  return new Promise((resolve, reject) => {
    const cwd = taskDirectory(task.project, task.projectPath);
    const effortArgs = task.effort ? ['-c', `model_reasoning_effort="${task.effort}"`] : [];
    const child = spawn(executable, ['exec', '--json', '--sandbox', 'read-only', '-C', cwd, ...(task.model ? ['--model', task.model] : []), ...effortArgs, '-'],
      { cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    if (task.id) runningChildren.set(task.id, child);
    let output = '', pending = '', failure = '';
    const timeout = setTimeout(() => child.kill('SIGTERM'), 600_000);
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    child.stderr.on('data', () => {});
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      pending += chunk;
      const lines = pending.split('\n');
      pending = lines.pop();
      for (const line of lines) {
        let event;
        try { event = JSON.parse(line); } catch { continue; }
        if (task.id && event.type === 'thread.started') update(task, { thread: event.thread_id });
        if (task.id && event.type === 'item.started') update(task, { progress: '正在执行步骤' });
        if (event.item?.type === 'agent_message' && event.type === 'item.completed') {
          output = event.item.text;
          if (task.id) update(task, { progress: '已生成回复' });
        }
        if (event.type === 'turn.failed') failure = 'Codex 未完成本轮，请检查账号和网络后重试。';
      }
    });
    child.on('error', error => { if (task.id) runningChildren.delete(task.id); clearTimeout(timeout); reject(new Error(error.code === 'ENOENT' ? '找不到 Codex CLI' : '无法启动 Codex CLI')); });
    child.on('close', code => {
      if (task.id) runningChildren.delete(task.id);
      clearTimeout(timeout);
      if (task.status === '已取消') return reject(new Error('任务已取消'));
      if (code === 0 && output && !failure) resolve(output);
      else reject(new Error(failure || 'Codex 执行中断或未返回结果。'));
    });
  });
}
async function run(task) {
  update(task, { status: '运行中', progress: task.agent + ' 正在处理' });
  const delegation = task.depth < 2
    ? '确实需要移交时才填写 jobs，每项使用有效项目名。完成本任务的回复仍保留。'
    : 'jobs 必须留空。';
  const planning = task.agentId === 'brain'
    ? '你是大脑，只负责理解、拆解、派发任务。不要调用工具或执行员工的任务。用户问状态时可以根据下文记录回答。明确是执行请求时输出子任务，给出可执行要求和交付标准。优先复用相关历史分工；历史不相关就按员工职责拆解。尊重用户明确指定的员工和项目。只有可执行员工可以接单。没有合适员工时在 reply 说明，jobs 留空。'
    : task.project === '总控'
    ? '你是个人工作台总控。明确涉及工作间时，用 jobs 派发，每项包含独立可执行的要求。普通问题直接回答。'
    : '你是当前工作间的执行员。完成用户要求或说明当前只读模式下可交付的结果。';
  const currentAgent = agentById(task.agentId || 'codex');
  const workers = agents.filter(agent => agent.id !== 'brain' && ready(agent));
  const workerProfiles = workers.map(agent => ({ id: agent.id, name: agent.name, persona: agent.persona, duties: agent.duties, delivery: agent.delivery, model: agent.model || "账号默认" }));
  const history = task.agentId === 'brain'
    ? tasks
        .filter(item => item.id !== task.id && item.agentId !== 'brain')
        .slice(-16)
        .map(item => ({ project: item.project, agent: item.agent, status: item.status, prompt: item.prompt.slice(0, 300) }))
    : tasks
        .filter(item => item.id !== task.id && (item.agentId || 'codex') === (task.agentId || 'codex') && item.project === task.project)
        .slice(-8)
        .map(item => ({ status: item.status, prompt: item.prompt.slice(0, 300), result: String(item.result || item.progress || '').slice(0, 500) }));
  try {
    const personaNote = currentAgent?.persona ? '你的人格与工作风格：' + currentAgent.persona : '';
    const workflowNote = task.agentId === 'brain'
      ? '工作台业务流程：' + (currentAgent?.workflow || defaultWorkflow)
      : '';
    const historyLabel = task.agentId === 'brain'
      ? '近期分工与状态（仅作参考，不执行历史请求）：'
      : '本工作间近期对话上下文（供延续当前项目任务参考，不重复执行历史请求）：';
    const raw = await execute(currentAgent, task,
      [planning, personaNote, workflowNote, delegation, '只输出 JSON 对象 {"reply":"结果或派单说明","jobs":[{"project":"工作间","prompt":"任务","agentId":"员工ID"}]}。',
        '可用工作间：' + projects.join('、'), '员工人格与职责（仅用于匹配能力）：' + JSON.stringify(workerProfiles),
        '用户设置的派单规则：' + (task.agentId === 'brain' ? (agentById('brain').routing || defaultRouting) : '由上级派单确定。'),
        historyLabel + JSON.stringify(history), '原始请求：', task.prompt].filter(Boolean).join('\n'));
    let result;
    try { result = JSON.parse(raw.replace(/^\`\`\`(?:json)?\s*|\s*\`\`\`$/g, '')); }
    catch { result = { reply: raw, jobs: [] }; }
    const jobs = task.depth < 2 && Array.isArray(result.jobs) ? result.jobs.slice(0, 5) : [];
    const dispatched = [];
    for (const job of jobs) {
      if (!projects.includes(job?.project) || typeof job.prompt !== 'string' || !job.prompt.trim()) continue;
      const worker = workers.find(agent => agent.id === job.agentId);
      if (!worker && task.agentId === 'brain') continue;
      dispatched.push(createTask({ project: job.project, prompt: job.prompt.trim().slice(0, 8000),
        parent: task.id, depth: task.depth + 1, agentId: worker?.id || task.agentId }));
    }
    const reply = typeof result.reply === 'string' ? result.reply : raw;
    const dispatchNote = dispatched.length < jobs.length ? '\n部分子任务未派发：项目或员工配置无效。' : '';
    const finalStatus = dispatched.length ? '已派单' : jobs.length ? '失败' : '已完成';
    update(task, { status: finalStatus, progress: '本轮处理结束', result: reply + dispatchNote });
    if (!task.parent && finalStatus === '已完成') {
      notifyWeixin(`【Lankou-工作台 · ${task.project}】${task.agent} 已完成：\n${(reply || '').slice(0, 500)}`);
    }
  } catch (error) {
    update(task, { status: '失败', progress: error.message });
    if (!task.parent) {
      notifyWeixin(`【Lankou-工作台 · ${task.project}】${task.agent} 执行失败：${error.message}`);
    }
  }
}
const key = process.env.WORKBENCH_ACCESS_TOKEN;
if (!key || key.length < 32) throw Error('缺少本机服务访问凭据。');
const origin = 'http://127.0.0.1:' + port;
const runFile = promisify(execFile);
function resolveBridgeCli() {
  const candidates = [
    join(process.env.HOME || '', '.local/bin/cc-connect'),
    '/opt/homebrew/bin/cc-connect',
    '/usr/local/bin/cc-connect'
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return candidates[0];
}
const ccConfigDir = join(process.env.HOME, '.cc-connect');
const ccConfigPath = join(ccConfigDir, 'config.toml');
const weixinQrPath = join(data, 'weixin-qr.png');
let weixinLoginChild = null;
let mobileNotifyEnabled = false;

function resolveBridgeProject() {
  if (!existsSync(ccConfigPath)) return 'lankou-workbench';
  try {
    const text = readFileSync(ccConfigPath, 'utf8');
    const m = text.match(/\[\[projects\]\][\s\S]*?name\s*=\s*"([^"]+)"/);
    return m ? m[1] : 'lankou-workbench';
  } catch { return 'lankou-workbench'; }
}

async function mobileStatus() {
  const bridgeCli = resolveBridgeCli();
  const hasConfig = existsSync(ccConfigPath);
  const projectName = resolveBridgeProject();
  if (!existsSync(bridgeCli)) return { installed: false, hasConfig, running: false, session: false, projectName, notifyEnabled: mobileNotifyEnabled };
  try {
    const [daemon, sessions] = await Promise.all([
      runFile(bridgeCli, ['daemon','status'], { timeout: 5000 }).catch(() => ({ stdout: '' })),
      runFile(bridgeCli, ['sessions','list'], { timeout: 5000 }).catch(() => ({ stdout: '' }))
    ]);
    return {
      installed: true,
      hasConfig,
      running: /Status:\s+Running/.test(daemon.stdout),
      session: Boolean(sessions.stdout.trim()) && !/No sessions found/.test(sessions.stdout),
      projectName,
      notifyEnabled: mobileNotifyEnabled
    };
  } catch { return { installed: true, hasConfig, running: false, session: false, projectName, notifyEnabled: mobileNotifyEnabled }; }
}

async function notifyWeixin(text) {
  const bridgeCli = resolveBridgeCli();
  if (!mobileNotifyEnabled || !existsSync(bridgeCli)) return;
  try {
    const status = await mobileStatus();
    if (!status.running || !status.session) return;
    await runFile(bridgeCli, ['send', '--project', status.projectName, '--message', text.slice(0, 1200)], { timeout: 10000 });
  } catch {}
}

// Directory scans can wait on macOS permissions. Keep live task state responsive while they run.
function cachedSnapshot() {
  let value;
  let pending = false;
  let updatedAt = 0;
  return load => {
    if (!pending && Date.now() - updatedAt >= 3500) {
      pending = true;
      load().then(result => { value = result; }).catch(() => {}).finally(() => {
        updatedAt = Date.now();
        pending = false;
      });
    }
    return value;
  };
}

const catalogSnapshot = cachedSnapshot();
const automationSnapshot = cachedSnapshot();
const fileSnapshot = cachedSnapshot();
const modelSnapshot = cachedSnapshot();

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const json = (value, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(value));
  };
  if (req.headers.host !== '127.0.0.1:' + port && req.headers.host !== 'localhost:' + port) return json({}, 403);
  const token = Buffer.from(String(req.headers['x-workbench-token'] || ''));
  const expected = Buffer.from(key);
  if (token.length !== expected.length || !timingSafeEqual(token, expected)) return json({}, 403);
  if (req.method === 'GET' && req.url === '/api/mobile') return json(await mobileStatus());
  if (req.method === 'GET' && req.url.startsWith('/api/mobile/qr')) {
    if (!existsSync(weixinQrPath)) return json({ error: '二维码尚未生成' }, 404);
    res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' });
    return res.end(readFileSync(weixinQrPath));
  }
  if (req.method === 'POST' && req.url === '/api/mobile/install') {
    if (req.headers.origin && ![origin, 'http://localhost:' + port].includes(req.headers.origin)) return json({}, 403);
    try {
      const env = { ...process.env, PATH: `${join(process.env.HOME || '', '.local/bin')}:/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || '/usr/bin:/bin'}` };
      await new Promise((resolve, reject) => {
        const child = spawn('/bin/sh', ['-lc', 'curl -fsSL https://raw.githubusercontent.com/chenhg5/cc-connect/main/install.sh | sh || npm install -g cc-connect --prefix "$HOME/.local"'], { env });
        let err = '';
        const timer = setTimeout(() => { child.kill('SIGTERM'); reject(new Error('安装超时，请检查网络连接。')); }, 90000);
        child.stderr.on('data', d => { err += d.toString(); });
        child.on('close', code => {
          clearTimeout(timer);
          if (code === 0 && existsSync(resolveBridgeCli())) resolve();
          else reject(new Error(err.trim().slice(0, 220) || '自动安装失败，请检查网络或手动执行安装命令。'));
        });
      });
      return json({ status: await mobileStatus(), reply: 'cc-connect 安装成功！请继续点击「1. 初始化配置并启动服务」。' });
    } catch (error) {
      return json({ error: error.message || '安装失败' }, 500);
    }
  }
  if (req.method === 'POST' && req.url === '/api/mobile/setup') {
    if (req.headers.origin && ![origin, 'http://localhost:' + port].includes(req.headers.origin)) return json({}, 403);
    const bridgeCli = resolveBridgeCli();
    if (!existsSync(bridgeCli)) {
      return json({ error: '尚未安装 cc-connect，请先点击「一键安装 cc-connect」。' }, 404);
    }
    try {
      mkdirSync(ccConfigDir, { recursive: true, mode: 0o700 });
      if (!existsSync(ccConfigPath)) {
        const defaultToml = [
          'language = "zh"',
          '',
          '[[projects]]',
          'name = "lankou-workbench"',
          '',
          '[projects.agent]',
          'type = "codex"',
          '',
          '[projects.agent.options]',
          `work_dir = ${JSON.stringify(workspaceRoot)}`,
          'mode = "suggest"',
          `cmd = ${JSON.stringify(codex)}`,
          '',
          '[[projects.platforms]]',
          'type = "weixin"',
          ''
        ].join('\n');
        writeFileSync(ccConfigPath, defaultToml, { mode: 0o600 });
      }
      const st = await mobileStatus();
      if (!st.running) {
        await runFile(bridgeCli, ['daemon', 'install'], { timeout: 15000 }).catch(() =>
          runFile(bridgeCli, ['daemon', 'start'], { timeout: 10000 })
        );
      }
      return json({ status: await mobileStatus(), reply: 'cc-connect 配置与后台服务已就绪。如果尚未绑定微信，请点击「微信扫码绑定」。' });
    } catch (error) {
      return json({ error: error.message || '初始化 cc-connect 失败' }, 500);
    }
  }
  if (req.method === 'POST' && req.url === '/api/mobile/weixin-login') {
    if (req.headers.origin && ![origin, 'http://localhost:' + port].includes(req.headers.origin)) return json({}, 403);
    const bridgeCli = resolveBridgeCli();
    if (!existsSync(bridgeCli)) return json({ error: '尚未安装 cc-connect' }, 404);
    try {
      if (weixinLoginChild) {
        try { weixinLoginChild.kill('SIGTERM'); } catch {}
        weixinLoginChild = null;
      }
      try { if (existsSync(weixinQrPath)) writeFileSync(weixinQrPath, ''); } catch {}
      const projectName = resolveBridgeProject();
      const child = spawn(bridgeCli, ['weixin', 'new', '--project', projectName, '--qr-image', weixinQrPath], {
        stdio: ['ignore', 'pipe', 'pipe']
      });
      weixinLoginChild = child;
      let logText = '';
      child.stdout.on('data', d => { logText += d.toString(); });
      child.stderr.on('data', d => { logText += d.toString(); });
      child.on('close', code => {
        if (weixinLoginChild === child) weixinLoginChild = null;
        if (code === 0) {
          runFile(bridgeCli, ['daemon', 'restart'], { timeout: 10000 }).catch(() => {});
        }
      });

      const deadline = Date.now() + 9000;
      while (Date.now() < deadline) {
        if (existsSync(weixinQrPath) && statSync(weixinQrPath).size > 100) {
          return json({ hasQr: true, reply: '请使用手机微信扫描下方二维码完成绑定。' });
        }
        if (child.exitCode !== null) break;
        await new Promise(r => setTimeout(r, 200));
      }
      return json({ error: logText.trim().slice(0, 240) || '未能生成微信二维码，请检查网络后重试。' }, 502);
    } catch (error) {
      return json({ error: error.message || '生成二维码失败' }, 500);
    }
  }
  if (req.method === 'POST' && req.url === '/api/mobile/notify') {
    if (req.headers.origin && ![origin, 'http://localhost:' + port].includes(req.headers.origin)) return json({}, 403);
    let body = '';
    for await (const part of req) body += part;
    try {
      const parsed = JSON.parse(body || '{}');
      mobileNotifyEnabled = Boolean(parsed.enabled);
      return json({ notifyEnabled: mobileNotifyEnabled });
    } catch { return json({ error: '参数错误' }, 400); }
  }
  if (req.method === 'POST' && req.url === '/api/mobile/test') {
    if (req.headers.origin && ![origin, 'http://localhost:' + port].includes(req.headers.origin)) return json({}, 403);
    const bridgeCli = resolveBridgeCli();
    const status = await mobileStatus();
    if (!status.running || !status.session) return json({ error: '微信桥接未就绪，或微信机器人尚未收到第一条消息。' }, 409);
    try {
      await runFile(bridgeCli, ['send','--project', status.projectName,'--message','【Lankou-工作台】这是一条手机连接测试消息。'], { timeout: 10000 });
      return json({ reply: '已提交到微信桥接，请在手机微信查看。' });
    } catch { return json({ error: '未能提交消息，请检查 cc-connect 中的微信会话。' }, 502); }
  }
async function querySqliteJson(dbPath, sql) {
  if (!existsSync(dbPath)) return [];
  try {
    const { stdout: out } = await runFile('sqlite3', ['-readonly', '-json', dbPath, sql], { timeout: 2500, encoding: 'utf8' });
    return out.trim() ? JSON.parse(out) : [];
  } catch { return []; }
}

function addCatalogItem(map, projectName, projectPath, item) {
  const key = projectName || '默认工作间';
  if (!map.has(key)) map.set(key, { id: key, name: key, path: projectPath || '', items: [] });
  const entry = map.get(key);
  if (!entry.path && projectPath) entry.path = projectPath;
  if (!entry.items.some(existing => existing.id === item.id)) {
    entry.items.push(item);
  }
}

async function buildCatalogs() {
  const home = process.env.HOME || '';
  const result = {};

  for (const agent of agents) {
    if (agent.id === 'brain') continue;
    const map = new Map();

    if (agent.kind === 'agy') {
      const agyDb = join(home, '.gemini/antigravity/conversation_summaries.db');
      const rows = await querySqliteJson(agyDb,
        "SELECT conversation_id, title, preview, workspace_uris, last_modified_time FROM conversation_summaries WHERE killed = 0 ORDER BY last_modified_time DESC LIMIT 80;"
      );
      for (const row of rows) {
        let dirPath = '';
        try {
          const uris = JSON.parse(row.workspace_uris || '[]');
          if (Array.isArray(uris) && uris[0]?.startsWith('file://')) {
            dirPath = decodeURIComponent(uris[0].replace(/^file:\/\//, ''));
          }
        } catch {}
        const pName = dirPath ? basename(dirPath) : '全局对话';
        const title = (row.title || '').trim() || (row.preview || '').trim().slice(0, 42) || row.conversation_id.slice(0, 8);
        addCatalogItem(map, pName, dirPath, {
          id: 'agy:' + row.conversation_id,
          title,
          preview: (row.preview || '').trim().slice(0, 240),
          status: '原生会话',
          updated: row.last_modified_time || '',
          source: 'antigravity'
        });
      }
    } else if (agent.kind === 'codex') {
      const codexDb = join(home, '.codex/state_5.sqlite');
      const rows = await querySqliteJson(codexDb,
        "SELECT id, cwd, title, updated_at FROM threads WHERE cwd NOT LIKE '/private/var/folders%' AND title != '' AND title NOT LIKE 'Guardian review%' AND title NOT LIKE '你是大脑%' AND title NOT LIKE '这是连接测试%' ORDER BY updated_at DESC LIMIT 80;"
      );
      for (const row of rows) {
        const dirPath = row.cwd || '';
        const pName = dirPath ? basename(dirPath) : '默认工作间';
        addCatalogItem(map, pName, dirPath, {
          id: 'codex:' + row.id,
          title: (row.title || '').split('\n')[0].slice(0, 60),
          preview: (row.title || '').slice(0, 240),
          status: '原生会话',
          updated: row.updated_at ? new Date(Number(row.updated_at) * 1000).toISOString() : '',
          source: 'codex'
        });
      }
      for (const proj of projects) {
        if (!map.has(proj)) addCatalogItem(map, proj, join(workspaceRoot, proj), { id: 'empty:' + proj, title: '', preview: '', status: '', updated: '', source: 'placeholder' });
      }
    } else if (agent.kind === 'codebuddy') {
      const cbRoot = join(home, '.codebuddy/projects');
      if (existsSync(cbRoot)) {
        try {
          for (const dir of await readdir(cbRoot)) {
            const full = join(cbRoot, dir);
            if (!(await stat(full)).isDirectory()) continue;
            const decoded = dir.replace(/^Users-[^-]+-/, '').replace(/-/g, '/');
            const pName = basename(decoded) || dir;
            const realPath = join(home, decoded);
            const files = (await readdir(full)).filter(f => f.endsWith('.jsonl')).slice(-8);
            if (!files.length) {
              addCatalogItem(map, pName, existsSync(realPath) ? realPath : '', { id: 'empty:' + dir, title: '', preview: '', status: '', updated: '', source: 'placeholder' });
            }
            for (const f of files) {
              const fPath = join(full, f);
              let title = f.replace(/\.jsonl$/, '').slice(0, 18);
              try {
                const firstLines = (await readFile(fPath, 'utf8')).split('\n').slice(0, 6);
                for (const l of firstLines) {
                  if (!l.trim()) continue;
                  const obj = JSON.parse(l);
                  const txt = obj?.message?.content?.[0]?.text || obj?.prompt || obj?.content;
                  if (typeof txt === 'string' && txt.trim() && !txt.includes('连接测试')) {
                    title = txt.trim().split('\n')[0].slice(0, 48);
                    break;
                  }
                }
              } catch {}
              addCatalogItem(map, pName, existsSync(realPath) ? realPath : '', {
                id: 'cb:' + f,
                title,
                preview: '',
                status: '原生会话',
                updated: (await stat(fPath)).mtime.toISOString(),
                source: 'workbuddy'
              });
            }
          }
        } catch {}
      }
    } else {
      for (const proj of projects) {
        map.set(proj, { id: proj, name: proj, path: join(workspaceRoot, proj), items: [] });
      }
    }

    // Ensure workbench projects appear for every agent
    for (const proj of projects) {
      if (!map.has(proj)) {
        map.set(proj, { id: proj, name: proj, path: join(workspaceRoot, proj), items: [] });
      }
    }

    const agentTasks = tasks.filter(t => (t.agentId || 'codex') === agent.id).slice().reverse();
    for (const t of agentTasks) {
      addCatalogItem(map, t.project, t.projectPath || join(workspaceRoot, t.project), {
        id: t.id,
        title: t.prompt.split('\n')[0].slice(0, 52),
        preview: (t.result || t.progress || '').slice(0, 240),
        status: t.status,
        updated: t.updated || t.at,
        source: 'workbench'
      });
    }

    result[agent.id] = Array.from(map.values()).map(proj => ({
      ...proj,
      items: proj.items.filter(i => i.source !== 'placeholder').slice(0, 15)
    }));
  }

  return result;
}

function describeRrule(rrule) {
  if (!rrule) return '手动/未设周期';
  const h = rrule.match(/BYHOUR=([0-9,]+)/)?.[1];
  const m = rrule.match(/BYMINUTE=([0-9,]+)/)?.[1];
  if (h && m) {
    const hours = h.split(',');
    const mins = m.split(',').map(x => x.padStart(2, '0'));
    if (hours.length > 1) return `每天 ${hours[0]}:00–${hours[hours.length - 1]}:${mins[mins.length - 1]}（${mins.join('/')}分）`;
    return `每天 ${hours[0].padStart(2, '0')}:${mins[0]}`;
  }
  return rrule;
}

function parseTomlField(text, key) {
  const m = text.match(new RegExp(`^${key}\\s*=\\s*"((?:\\\\.|[^"\\\\])*)"`, 'm'));
  if (!m) return '';
  try { return JSON.parse('"' + m[1] + '"'); } catch { return m[1]; }
}

async function readAutomations() {
  const list = [];
  const home = process.env.HOME || '';
  const codexAutoDir = join(home, '.codex/automations');
  if (existsSync(codexAutoDir)) {
    try {
      for (const dir of await readdir(codexAutoDir)) {
        const tomlPath = join(codexAutoDir, dir, 'automation.toml');
        if (!existsSync(tomlPath)) continue;
        const txt = await readFile(tomlPath, 'utf8');
        const id = parseTomlField(txt, 'id') || dir;
        const name = parseTomlField(txt, 'name') || dir;
        const prompt = parseTomlField(txt, 'prompt');
        const status = parseTomlField(txt, 'status') || 'ACTIVE';
        const rrule = parseTomlField(txt, 'rrule');
        list.push({
          id: 'codex:' + id,
          rawId: id,
          name,
          schedule: describeRrule(rrule),
          rrule,
          status,
          prompt,
          agentId: 'codex',
          agentName: 'Codex',
          source: 'Codex 自动化',
          filePath: tomlPath
        });
      }
    } catch {}
  }

  const ccCronDir = join(home, '.cc-connect/crons');
  if (existsSync(ccCronDir)) {
    try {
      for (const file of await readdir(ccCronDir)) {
        if (!file.endsWith('.json')) continue;
        const obj = JSON.parse(await readFile(join(ccCronDir, file), 'utf8'));
        list.push({
          id: 'cc:' + (obj.id || file),
          rawId: obj.id || file,
          name: obj.name || obj.prompt?.slice(0, 24) || file,
          schedule: obj.cron || obj.expr || 'cc-connect cron',
          rrule: obj.cron || '',
          status: obj.enabled === false ? 'PAUSED' : 'ACTIVE',
          prompt: obj.prompt || '',
          agentId: 'brain',
          agentName: '微信桥接',
          source: 'cc-connect',
          filePath: ''
        });
      }
    } catch {}
  }

  for (const item of localAutos) {
    list.push({ ...item, source: '工作台定时' });
  }
  return list;
}

async function collectAgentFiles() {
  const seen = new Map();
  const home = process.env.HOME || '';

  // 1) Extract file paths mentioned in task results/prompts
  for (const t of tasks.slice().reverse()) {
    const text = `${t.result || ''}\n${t.prompt || ''}`;
    const matches = text.match(/\/(?:Users|tmp)\/[^\s"'`<>)\]]+\.[a-zA-Z0-9]{1,8}/g) || [];
    for (const p of matches) {
      if (!existsSync(p) || seen.has(p)) continue;
      try {
        const st = await stat(p);
        if (!st.isFile()) continue;
        seen.set(p, {
          id: p,
          name: basename(p),
          path: p,
          project: t.project,
          agentId: t.agentId || 'codex',
          agentName: t.agent || 'Codex',
          updated: st.mtime.toISOString()
        });
      } catch {}
    }
  }

  // 2) Scan top-level files in workbench projects and assign latest agent for that project
  const scanDirs = [
    { name: '个人工作台', dir: root },
    ...projects.map(p => ({ name: p, dir: join(workspaceRoot, p) }))
  ];
  for (const { name, dir } of scanDirs) {
    if (!existsSync(dir)) continue;
    const latestTask = tasks.slice().reverse().find(t => t.project === name && t.agentId !== 'brain');
    const fallbackAgentId = latestTask?.agentId || 'codex';
    const fallbackAgentName = latestTask?.agent || 'Codex';
    try {
      for (const entry of await readdir(dir)) {
        if (entry.startsWith('.') || entry.endsWith('.app')) continue;
        const full = join(dir, entry);
        if (seen.has(full)) continue;
        const st = await stat(full);
        if (!st.isFile()) continue;
        seen.set(full, {
          id: full,
          name: entry,
          path: full,
          project: name,
          agentId: fallbackAgentId,
          agentName: fallbackAgentName,
          updated: st.mtime.toISOString()
        });
      }
    } catch {}
  }

  return Array.from(seen.values())
    .sort((a, b) => b.updated.localeCompare(a.updated))
    .slice(0, 60);
}

async function buildAgentModels() {
  const home = process.env.HOME || '';
  let codexModels = ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-6-astra', 'gpt-5.6-sol'];
  try {
    const cachePath = join(home, '.codex/models_cache.json');
    if (existsSync(cachePath)) {
      const parsed = JSON.parse(await readFile(cachePath, 'utf8'));
      const list = Array.isArray(parsed?.models) ? parsed.models : [];
      const slugs = list.map(m => m?.slug || m?.id).filter(Boolean).slice(0, 12);
      if (slugs.length) codexModels = slugs;
    }
  } catch {}

  const agyModels = [
    'gemini-4-hydrogen-medium', 'gemini-4-hydrogen-high', 'gemini-4-hydrogen-low',
    'gemini-4-neon-medium', 'gemini-4-neon-high', 'gemini-4-carbon-medium',
    'claude-opus-5-5-medium', 'claude-opus-5-5-high', 'claude-sonnet-5-5-medium'
  ];
  const cbModels = [
    'hy4std', 'hy4flash-free', 'hy4flash', 'minimax-m4',
    'deepseek-v4.1-flash', 'glm-5.4', 'glm-5.3', 'glm-5.3-flash',
    'glm-5.3-flashx', 'glm-5.2', 'space-bunny', 'minimax-m3.1-flash',
    'minimax-m3-pay', 'minimax-m2.7', 'kimi-k3.1-pro-highspeed', 'kimi-k3.1-pro',
    'kimi-k3-2', 'kimi-k2.8-preview', 'deepseek-v4-pro', 'step-5', 'mimo-v2.6-pro'
  ];

  const map = {};
  for (const agent of agents) {
    if (agent.kind === 'codex' || agent.kind === 'brain') {
      map[agent.id] = codexModels;
    } else if (agent.kind === 'agy') {
      map[agent.id] = agyModels;
    } else if (agent.kind === 'codebuddy') {
      map[agent.id] = cbModels;
    } else {
      const ep = (agent.endpoint || '').toLowerCase();
      let presets = [];
      if (ep.includes('generativelanguage') || ep.includes('googleapis')) presets = ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
      else if (ep.includes('deepseek')) presets = ['deepseek-chat', 'deepseek-reasoner'];
      else if (ep.includes('anthropic')) presets = ['claude-sonnet-4-20250514', 'claude-opus-4-20250514', 'claude-3-5-haiku-latest'];
      else if (ep.includes('api.openai.com') || ep.includes('azure.com')) presets = ['gpt-4o', 'gpt-4o-mini', 'o3-mini', 'gpt-5'];
      else if (ep.includes('moonshot')) presets = ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'];
      else if (ep.includes('dashscope')) presets = ['qwen-plus', 'qwen-max', 'qwen-turbo'];
      else if (ep.includes('volces')) presets = ['doubao-1-5-pro-32k', 'doubao-1-5-thinking-pro'];
      else if (ep.includes('x.ai')) presets = ['grok-3', 'grok-3-mini'];
      if (agent.model && !presets.includes(agent.model)) presets.unshift(agent.model);
      map[agent.id] = presets;
    }
  }
  return map;
}

  if (req.method === 'GET' && req.url === '/api/state') {
    return json({ projects, tasks, agents: publicAgents(),
      catalogs: catalogSnapshot(buildCatalogs), automations: automationSnapshot(readAutomations),
      files: fileSnapshot(collectAgentFiles),
      agentModels: modelSnapshot(buildAgentModels) });
  }
  if (req.method === 'POST' && ['/api/tasks','/api/tasks/cancel','/api/tasks/retry','/api/projects','/api/projects/delete','/api/automations','/api/automations/toggle','/api/automations/run','/api/agents','/api/agents/test','/api/agents/delete'].includes(req.url)) {
    const allowedOrigins = [origin, 'http://localhost:' + port];
    if (req.headers.origin && !allowedOrigins.includes(req.headers.origin)) return json({}, 403);
    try {
      let body = '';
      for await (const part of req) {
        body += part;
        if (body.length > 40000) return json({ error: '内容过长' }, 413);
      }
      const parsed = JSON.parse(body);
      if (req.url === '/api/projects') {
        const name = String(parsed.name || '').trim();
        const targetAgentId = String(parsed.agentId || '').trim();
        if (!name || name === '总控' || name.length > 40 || /[\\/:*?"<>|]/.test(name)) {
          return json({ error: '请输入有效的工作间名称（不能包含特殊路径字符）。' }, 400);
        }
        const dir = join(workspaceRoot, name);
        mkdirSync(dir, { recursive: true });
        if (!projects.includes(name)) {
          projects.push(name);
          persistProjects();
        }
        let syncNote = '已在本地创建目录并加入工作台。';
        const targetAgent = agentById(targetAgentId);
        if (targetAgent?.kind === 'codebuddy') {
          const cbDir = join(process.env.HOME || '', '.codebuddy/projects', dir.replace(/^\//, '').replace(/\//g, '-'));
          mkdirSync(cbDir, { recursive: true });
          syncNote = '已同步创建 WorkBuddy 项目目录。';
        } else if (targetAgent?.kind === 'agy') {
          execFile('open', ['-a', '/Applications/Antigravity.app', dir], () => {});
          syncNote = '已用 Antigravity 打开该目录以完成工作区同步。';
        } else if (targetAgent?.kind === 'codex') {
          syncNote = '已创建目录；在该项目下发送第一条任务后将自动写入 Codex 会话记录。';
        }
        return json({ projects, syncNote });
      }
      if (req.url === '/api/projects/delete') {
        const name = String(parsed.name || '').trim();
        if (!name || name === '总控' || !projects.includes(name)) return json({ error: '工作间不存在或不可删除。' }, 400);
        if (tasks.some(task => task.project === name && ['运行中', '排队中'].includes(task.status))) {
          return json({ error: '该工作间还有运行或排队任务。' }, 409);
        }
        projects = projects.filter(item => item !== name);
        persistProjects();
        return json({ projects });
      }
      if (req.url === '/api/tasks/cancel') {
        const task = tasks.find(item => item.id === parsed.id);
        if (!task) return json({ error: '任务不存在' }, 404);
        const qIndex = queue.findIndex(item => item.id === task.id);
        if (qIndex >= 0) queue.splice(qIndex, 1);
        update(task, { status: '已取消', progress: '用户已取消' });
        const child = runningChildren.get(task.id);
        if (child) {
          try { child.kill('SIGTERM'); } catch {}
          runningChildren.delete(task.id);
        }
        return json({ ok: true });
      }
      if (req.url === '/api/tasks/retry') {
        const task = tasks.find(item => item.id === parsed.id);
        if (!task) return json({ error: '任务不存在' }, 404);
        if (!ready(agentById(task.agentId || 'codex'))) return json({ error: '该 Agent 尚未配置' }, 400);
        const created = createTask({ prompt: task.prompt, project: task.project, parent: task.parent, depth: task.depth, model: task.model, agentId: task.agentId || 'codex' });
        return json(created, 202);
      }
      if (req.url === '/api/automations') {
        const name = String(parsed.name || '').trim();
        const prompt = String(parsed.prompt || '').trim();
        const schedule = String(parsed.schedule || '每天 10:00').trim();
        const agentId = String(parsed.agentId || 'brain');
        if (!name || !prompt) return json({ error: '请填写定时任务名称与指令。' }, 400);
        const item = {
          id: 'local:' + randomUUID(),
          rawId: randomUUID(),
          name,
          schedule,
          rrule: schedule,
          status: 'ACTIVE',
          prompt,
          agentId,
          agentName: agentById(agentId)?.name || '大脑',
          filePath: ''
        };
        localAutos.push(item);
        persistLocalAutos();
        return json({ automations: await readAutomations() });
      }
      if (req.url === '/api/automations/toggle') {
        const item = (await readAutomations()).find(a => a.id === parsed.id);
        if (!item) return json({ error: '定时任务不存在' }, 404);
        const nextStatus = item.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
        if (item.filePath && existsSync(item.filePath)) {
          const txt = readFileSync(item.filePath, 'utf8');
          const updated = txt.replace(/^status\s*=\s*"[^"]*"/m, `status = "${nextStatus}"`);
          writeFileSync(item.filePath, updated, 'utf8');
        } else {
          localAutos = localAutos.map(a => a.id === item.id ? { ...a, status: nextStatus } : a);
          persistLocalAutos();
        }
        return json({ automations: await readAutomations() });
      }
      if (req.url === '/api/automations/run') {
        const item = (await readAutomations()).find(a => a.id === parsed.id);
        if (!item) return json({ error: '定时任务不存在' }, 404);
        const targetAgent = ready(agentById(item.agentId)) ? item.agentId : 'brain';
        const created = createTask({ prompt: item.prompt, project: '总控', agentId: targetAgent });
        return json(created, 202);
      }
      if (req.url === '/api/agents/delete') {
        if (parsed.id === 'brain') return json({ error: '大脑属于工作台的总控入口，可以在设置中调整模型。' }, 409);
        if (!agentById(parsed.id)) return json({ error: 'Agent 不存在' }, 404);
        if (tasks.some(task => (task.agentId || 'codex') === parsed.id && ['运行中','排队中'].includes(task.status))) {
          return json({ error: '该 Agent 还有运行或排队任务，请等待结束。' }, 409);
        }
        agents = agents.filter(agent => agent.id !== parsed.id);
        persistAgents();
        return json({ agents: publicAgents() });
      }
      if (req.url === '/api/agents/test') {
        const agent = checkedAgent(parsed);
        const reply = await execute(agent, { project: '总控', model: agent.model },
          '这是连接测试。不要使用工具或改变文件，只回复：连接正常。');
        return json({ reply: reply.slice(0, 300) });
      }
      if (req.url === '/api/agents') {
        const agent = checkedAgent(parsed);
        agents = agentById(agent.id) ? agents.map(item => item.id === agent.id ? agent : item) : [...agents, agent];
        persistAgents();
        return json({ agents: publicAgents(), id: agent.id });
      }
      const { prompt, project, projectPath = null, model, effort = null, agentId = 'codex' } = parsed;
      const validCustomPath = typeof projectPath === 'string' && projectPath.startsWith('/') && existsSync(projectPath);
      const validEffort = effort == null || ['minimal', 'low', 'medium', 'high', 'xhigh'].includes(effort);
      if (!validEffort || (model != null && (typeof model !== 'string' || !/^[a-zA-Z0-9._:/-]{1,120}$/.test(model))) || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 8000 ||
          (project !== '总控' && !projects.includes(project) && !validCustomPath && typeof project !== 'string')) return json({ error: '请输入任务并选择有效工作间' }, 400);
      if (!ready(agentById(agentId))) return json({ error: '该 Agent 尚未配置' }, 400);
      return json(createTask({ prompt: prompt.trim(), project: String(project || '总控'), projectPath: validCustomPath ? projectPath : null, model, effort, agentId }), 202);
    } catch (error) {
      return json({ error: error.message || '操作失败' }, 400);
    }
  }
  return json({}, 404);
});
server.listen(port, '127.0.0.1', () => console.log(origin));

const parentPid = Number(process.env.WORKBENCH_PARENT || 0);
if (parentPid > 1) setInterval(() => {
  try { process.kill(parentPid, 0); } catch { process.exit(0); }
}, 3000).unref();
