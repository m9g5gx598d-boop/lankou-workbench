import { readNativeSchedules, toggleCodexSchedule } from './native-schedules.mjs';
import { createGitHubSession, createSkills } from './skills.mjs';
import { projectCatalogs, readNativeProjects } from './native-projects.mjs';
import { createMobileBridge } from './mobile-bridge.mjs';
import { createServer } from 'node:http';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { dirname, join, delimiter, isAbsolute } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const data = process.env.WORKBENCH_DATA || join(homedir(), '.lankou-community');
const workspaceRoot = process.env.WORKBENCH_PROJECTS || join(data, 'workspaces');
let nativeCatalog = {};
let catalogRefresh;
let nextCatalogCheck = 0;
const port = Number(process.env.WORKBENCH_PORT || 0);
const key = process.env.WORKBENCH_ACCESS_TOKEN;
if (!key || key.length < 32) throw Error('工作台需要有效的本地访问凭据。');
mkdirSync(workspaceRoot, { recursive: true, mode: 0o700 });
const projectsPath = join(data, 'projects.json');
let projects = existsSync(projectsPath) ? JSON.parse(readFileSync(projectsPath, 'utf8')) : [];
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
function findCommand(name) {
  const directories = (process.env.PATH || '').split(delimiter).filter(Boolean);
  if (process.platform !== 'win32') directories.unshift(join(homedir(), '.local', 'bin'), '/opt/homebrew/bin', '/usr/local/bin');
  const filename = process.platform === 'win32' ? name + '.exe' : name;
  return directories.map(dir => join(dir, filename)).find(path => existsSync(path)) || '';
}

const codex = process.env.WORKBENCH_CODEX || findCommand('codex');
const pythonLauncher = process.platform === 'win32' ? findCommand('py') : '';
const githubAccount = createGitHubSession(findCommand('gh'));
const skills = createSkills(pythonLauncher || findCommand(process.platform === 'win32' ? 'python' : 'python3'),Boolean(pythonLauncher),githubAccount);
const settingsPath = join(data, 'agents.json');
const setupPath = join(data,'setup.json');
let setup = existsSync(setupPath) ? JSON.parse(readFileSync(setupPath,'utf8')) : null;
const brain = { id: 'brain', name: '大脑', kind: 'brain', model: '', endpoint: '', executable: setup?.cli ? codex : '' };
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
  { id: 'antigravity', name: 'Google Antigravity', kind: 'agy', model: '', endpoint: '', executable: findCommand('agy'), logo: 'gemini' },
  { id: 'gemini', name: 'Gemini', kind: 'api', model: 'gemini-2.5-pro', endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', executable: '', logo: 'gemini' },
  { id: 'doubao', name: '豆包', kind: 'api', model: '', endpoint: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions', executable: '', logo: 'doubao' },
  { id: 'workbuddy', name: 'WorkBuddy Code', kind: 'codebuddy', model: '', endpoint: '', executable: findCommand('codebuddy'), logo: 'workbuddy' }
];
let agents = existsSync(settingsPath) ? JSON.parse(readFileSync(settingsPath, 'utf8')) : initialAgents(setup);
function initialAgents(options) {
  return (options?.team ? defaults : [brain]).map(agent=>({...agent,executable:options?.cli ? (['brain','codex'].includes(agent.id)?codex:agent.executable) : ''}));
}
if (!agents.some(agent => agent.id === 'brain')) agents.unshift(brain);
// 已有 agents.json 时只尊重用户的增删与编辑，不再自动补回任何默认员工（仅全新安装使用 defaults）。
function personalize(list) { return list.map(agent => ({
  ...agent,
  duties: agent.duties ?? duties[agent.id] ?? '',
  delivery: agent.delivery ?? deliveries[agent.id] ?? '',
  persona: agent.persona ?? personas[agent.id] ?? '',
  workflow: agent.workflow ?? (agent.id === 'brain' ? defaultWorkflow : ''),
  routing: agent.routing ?? (agent.id === 'brain' ? defaultRouting : '')
})); }
agents = personalize(agents);
const agentById = id => agents.find(agent => agent.id === id);
const ready = agent => agent?.kind === 'api'
  ? Boolean(agent.endpoint && agent.model && agent.apiKey)
  : Boolean(agent?.executable && isAbsolute(agent.executable) && existsSync(agent.executable));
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
  if (!['api', 'codex', 'agy', 'codebuddy', 'brain', 'cli', 'claude-cli', 'gemini-cli', 'doubao-cli'].includes(kind)) throw Error('请选择有效接入方式。');
  const name = String(body.name || '').trim();
  const model = String(body.model || '').trim();
  const executable = String(body.executable || (kind === 'brain' ? codex : '')).trim();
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
  if (kind !== 'api' && executable && !isAbsolute(executable)) throw Error('请填写 CLI 的绝对路径。');
  if (kind === 'api' && endpoint) {
    const url = new URL(endpoint);
    if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) || url.username || url.password) throw Error('接口须使用 HTTPS 或本机 HTTP。');
  }
  return { id, kind, name, model, executable, endpoint, duties: description, delivery, persona, workflow, routing, logo,
    apiKey: body.clearKey ? '' : String(body.apiKey || '').trim() || old?.apiKey || '' };
}
async function getCatalogs() {
  if (setup?.history && Date.now() >= nextCatalogCheck && !catalogRefresh) {
    catalogRefresh = readNativeProjects(process.env.WORKBENCH_NATIVE_HOME || homedir())
      .then(value => { nativeCatalog = value; })
      .catch(() => {})
      .finally(() => { nextCatalogCheck = Date.now() + 5000; catalogRefresh = undefined; });
  }
  if (catalogRefresh) await catalogRefresh;
  return projectCatalogs(agents,projects,tasks,workspaceRoot,nativeCatalog);
}

let schedulesCache;
let schedulesTTL = 0;
function nativeSchedules(force=false) {
  if (!setup?.history) return [];
  if (force || !schedulesCache || Date.now()>=schedulesTTL) {
    const home=process.env.WORKBENCH_NATIVE_HOME || homedir();
    const codexHome=process.env.WORKBENCH_NATIVE_HOME ? undefined : process.env.CODEX_HOME;
    schedulesCache=readNativeSchedules(home,codexHome);
    schedulesTTL=Date.now()+5000;
  }
  return schedulesCache;
}
async function visibleSchedules() {
  const external=await nativeSchedules();
  return [...external.map(({filePath,...item})=>item),...localAutos.map(item=>({...item,source:'工作台定时',editable:true}))];
}

function taskDirectory(project, projectPath) {
  return projectPath || (project === '总控' ? workspaceRoot : join(workspaceRoot, project));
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
  const usesStdin = ['cli', 'doubao-cli'].includes(agent.kind);
  const args = [];
  if (agent.kind === 'agy') args.push('--mode', 'plan', '--sandbox', '--output-format', 'json', '-p', input);
  if (['codebuddy', 'claude-cli'].includes(agent.kind)) args.push('--print', '--permission-mode', 'plan', input);
  if (agent.kind === 'doubao-cli') args.push('-p', '-', '--permission-mode', 'ask_always', '--output-format', 'text');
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
  if (agent.kind === 'codex' || agent.kind === 'brain') return codexExec(task, prompt, agent.executable);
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
    const child = spawn(executable, ['exec', '--json', '--skip-git-repo-check', '--sandbox', 'read-only', '-C', cwd, ...(task.model ? ['--model', task.model] : []), ...effortArgs, '-'],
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
  const delegation = task.agentId === 'brain' && task.depth === 0
    ? '确实需要移交时才填写 jobs，每项使用有效项目名。完成本任务的回复仍保留。'
    : 'jobs 必须留空。';
  const planning = task.agentId === 'brain'
    ? '你是大脑，只负责理解、拆解、派发任务。不要调用工具或执行员工的任务。用户问状态时可以根据下文记录回答。明确是执行请求时输出子任务，给出可执行要求和交付标准。优先复用相关历史分工；历史不相关就按员工职责拆解。尊重用户明确指定的员工和项目。只有可执行员工可以接单。没有合适员工时在 reply 说明，jobs 留空。'
    : task.project === '总控'
    ? '你是个人工作台总控。明确涉及工作间时，用 jobs 派发，每项包含独立可执行的要求。普通问题直接回答。'
    : '你是当前工作间的执行员。完成用户要求或说明当前只读模式下可交付的结果。';
  const currentAgent = agentById(task.agentId || 'codex');
  const workers = agents.filter(agent => agent.id !== 'brain' && ready(agent));
  const catalogs = task.agentId === 'brain' ? await getCatalogs() : {};
  const workerProfiles = workers.map(agent => ({
    id: agent.id, name: agent.name, persona: agent.persona, duties: agent.duties,
    delivery: agent.delivery, model: agent.model || '账号默认',
    projects: (catalogs[agent.id] || []).filter(room => room.path && !room.local)
      .map(room => ({name:room.name, id:room.id}))
  }));
  const history = task.agentId === 'brain'
    ? tasks
        .filter(item => item.id !== task.id && item.agentId !== 'brain')
        .slice(-16)
        .map(item => ({ project: item.project, agent: item.agent, status: item.status, prompt: item.prompt.slice(0, 300) }))
    : tasks
        .filter(item => item.id !== task.id && (item.agentId || 'codex') === (task.agentId || 'codex') && item.project === task.project && item.projectPath === task.projectPath)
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
      [planning, personaNote, workflowNote, delegation, '只输出 JSON 对象 {"reply":"结果或派单说明","jobs":[{"project":"工作间","projectId":"存在明确原生工作间时填写项目ID","prompt":"任务","agentId":"员工ID"}]}。',
        '可用工作间：' + projects.join('、'), '员工人格与职责（仅用于匹配能力）：' + JSON.stringify(workerProfiles),
        '用户设置的派单规则：' + (task.agentId === 'brain' ? (agentById('brain').routing || defaultRouting) : '由上级派单确定。'),
        historyLabel + JSON.stringify(history), '原始请求：', task.prompt].filter(Boolean).join('\n'));
    if (task.status === '已取消') return;
    let result;
    try { result = JSON.parse(raw.replace(/^\`\`\`(?:json)?\s*|\s*\`\`\`$/g, '')); }
    catch { result = { reply: raw, jobs: [] }; }
    const jobs = task.agentId === 'brain' && task.depth === 0 && result && Array.isArray(result.jobs) ? result.jobs.slice(0, 5) : [];
    const dispatched = [];
    for (const job of jobs) {
      if (typeof job?.prompt !== 'string' || !job.prompt.trim()) continue;
      const worker = workers.find(agent => agent.id === job.agentId);
      if (!worker) continue;
      const matches = (catalogs[worker.id] || []).filter(room => room.name === job.project && room.path);
      const room = job.projectId ? matches.find(item => item.id === job.projectId) :
        matches.find(item => item.local) || (matches.length === 1 ? matches[0] : undefined);
      if (!room || !(await stat(room.path).catch(() => null))?.isDirectory()) continue;
      dispatched.push(createTask({ project:room.name, projectPath:room.local ? null : room.path,
        prompt:job.prompt.trim().slice(0,8000), parent:task.id, depth:task.depth + 1, agentId:worker.id }));
    }
    const reply = typeof result?.reply === 'string' ? result.reply : raw;
    const dispatchNote = dispatched.length < jobs.length ? '\n部分子任务未派发：项目或员工配置无效。' : '';
    const finalStatus = dispatched.length ? '已派单' : jobs.length ? '失败' : '已完成';
    update(task, { status: finalStatus, progress: '本轮处理结束', result: reply + dispatchNote });
    if (!task.parent && finalStatus === '已完成') {
      notifyWeixin(`【Lankou-工作台 · ${task.project}】${task.agent} 已完成：\n${(reply || '').slice(0, 500)}`);
    }
  } catch (error) {
    if (task.status === '已取消') return;
    update(task, { status: '失败', progress: error.message });
    if (!task.parent) {
      notifyWeixin(`【Lankou-工作台 · ${task.project}】${task.agent} 执行失败：${error.message}`);
    }
  }
}
let origin = '';
const runFile = promisify(execFile);
const mobile = createMobileBridge({
  cli: process.env.WORKBENCH_CC_CONNECT || findCommand('cc-connect'),
  legacyProject: undefined,
  bundledCli: process.env.WORKBENCH_BUNDLED_CC_CONNECT,
  data, workspaceRoot, codex
});
const notifyWeixin = message => mobile.notify(message);

async function projectFiles() {
  const files = [];
  for (const project of projects) {
    const dir = join(workspaceRoot, project);
    for (const entry of (await readdir(dir, { withFileTypes: true }).catch(() => [])).slice(0, 100)) {
      if (!entry.isFile() || entry.name.startsWith('.')) continue;
      const updated = await stat(join(dir, entry.name)).catch(() => null);
      if (updated) {
        const owner = tasks.findLast(item => item.agentId !== 'brain' && item.project === project && !item.projectPath);
        files.push({ project, name:entry.name, path:join(dir,entry.name), updated:updated.mtime.toISOString(),
          agentId:owner?.agentId || 'codex', agentName:owner?.agent || 'Codex' });
      }
    }
  }
  return files.sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 100);
}

async function openLocalPath(target, reveal = false) {
  const windows = process.platform === 'win32';
  const mac = process.platform === 'darwin';
  const opener = windows ? 'explorer.exe' : mac ? 'open' : 'xdg-open';
  const args = reveal && windows ? ['/select,' + target] : reveal && mac ? ['-R',target] :
    [reveal ? dirname(target) : target];
  const window = spawn(opener,args,{detached:true,stdio:'ignore',windowsHide:false});
  await new Promise((resolve,reject) => { window.once('spawn',resolve); window.once('error',reject); });
  window.unref();
}

function validRoom(name) {
  return typeof name === 'string' && name.length <= 40 && !/[\x00-\x1f\\/:*?"<>|]/.test(name)
    && !/[. ]$/.test(name) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name);
}

const contentTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const json = (value, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(value));
  };
  if (req.headers.host !== origin.slice(7)) return json({}, 403);
  const token = Buffer.from(String(req.headers['x-workbench-token'] || ''));
  const expected = Buffer.from(key);
  if (token.length !== expected.length || !timingSafeEqual(token, expected)) return json({}, 403);
  if (req.headers.origin && req.headers.origin !== origin) return json({}, 403);
  if (req.method === 'GET' && req.url === '/api/setup') return json({complete:Boolean(setup),cliAvailable:Boolean(codex)});
  if (req.method === 'POST' && req.url === '/api/setup') {
    try {
      let raw='';
      for await (const part of req) { raw+=part; if(raw.length>2048) return json({},413); }
      if(setup) return json({error:'已完成初始化'},409);
      const options=JSON.parse(raw);
      const name=String(options.name||'').trim();
      if(!name || name==='总控' || !validRoom(name)) throw Error('请填写有效的工作间名称');
      const choices={history:options.history===true,team:options.team===true,cli:options.cli===true};
      mkdirSync(join(workspaceRoot,name),{recursive:true,mode:0o700});
      const next=personalize(initialAgents(choices));
      for(const [path,value] of [[projectsPath,[name]],[settingsPath,next],[setupPath,choices]]) {
        writeFileSync(path+'.tmp',JSON.stringify(value),{mode:0o600});
        renameSync(path+'.tmp',path);
      }
      setup=choices; agents=next; projects=[name];
      return json({complete:true});
    } catch(error) {return json({error:error.message},400);}
  }
  if (req.method === 'GET' && req.url === '/api/state') return json({ projects, tasks, agents: publicAgents(), catalogs: await getCatalogs(), automations: await visibleSchedules() });
  if (req.method === 'GET' && req.url === '/api/github') return json(githubAccount.status());
  if (req.method === 'GET' && req.url === '/api/skills') return json(await skills.status());
  if (req.method === 'GET' && req.url === '/api/files') return json(await projectFiles());
  if (req.method === 'GET' && req.url === '/api/mobile') return json(mobile.status());
  if (req.method === 'GET' && req.url.startsWith('/api/mobile/qr?')) {
    const image = mobile.qr();
    if (!image) return json({}, 404);
    res.writeHead(200, { 'Content-Type': 'image/png' });
    return res.end(image);
  }
  if (req.method === 'POST' && req.url.startsWith('/api/mobile/')) {
    try {
      if (req.url === '/api/mobile/bind') return json(mobile.begin());
      if (req.url === '/api/mobile/cancel') return json(mobile.cancel());
      if (req.url === '/api/mobile/enable') return json(mobile.setNotifications(true));
      if (req.url === '/api/mobile/disable') return json(mobile.setNotifications(false));
      if (req.url === '/api/mobile/test') {
        await mobile.send('【Lankou-工作台】微信连接测试');
        return json({ reply: '测试消息已提交，请在手机微信查看。' });
      }
    } catch (error) {
      return json({ error: req.url === '/api/mobile/test'
        ? '测试消息未发出。请先在微信给已绑定的小助理发一条消息，再试一次。'
        : '微信配置暂时无法完成，请重试。' }, 502);
    }
  }
  if (req.method === 'GET' && /^(?:\/|\/(?:renderer\.js|office-motion\.mjs|style\.css|pet\.(?:html|js|css))|\/assets\/(?:(?:logos\/)?[A-Za-z0-9-]+\.png|intro\.html))$/.test(req.url)) {
    const name = req.url === '/' ? '/index.html' : req.url;
    const path = /^\/assets\/OfficeSprite-Reserve[0-3]-\d+\.png$/.test(name)
      ? join(root,'macos','Brand',name.slice('/assets/'.length)) : join(root,name.slice(1));
    let content = await readFile(path).catch(() => null);
    if (!content && /^\/assets\/logos\/[a-z]+\.png$/.test(name)) {
      content = await readFile(join(root,'macos','Brand','Logos',name.slice('/assets/logos/'.length))).catch(()=>null);
    }
    if (!content) return json({}, 404);
    res.writeHead(200, {
      'Content-Type': contentTypes[name.slice(name.lastIndexOf('.'))],
      'Content-Security-Policy': name === '/assets/intro.html'
        ? "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self'"
        : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    });
    return res.end(content);
  }
  if (req.method === 'POST' && ['/api/github/connect','/api/github/disconnect','/api/tasks','/api/tasks/cancel','/api/tasks/retry','/api/projects','/api/projects/delete','/api/projects/open','/api/files/open','/api/automations','/api/automations/toggle','/api/automations/run','/api/agents','/api/agents/test','/api/agents/delete','/api/skills/search','/api/skills/repository','/api/skills/detail','/api/skills/installed-detail','/api/skills/prepare','/api/skills/confirm'].includes(req.url)) {
    const allowedOrigins = [origin, 'http://localhost:' + port];
    if (req.headers.origin && !allowedOrigins.includes(req.headers.origin)) return json({}, 403);
    try {
      let body = '';
      for await (const part of req) {
        body += part;
        if (body.length > 40000) return json({ error: '内容过长' }, 413);
      }
      const parsed = JSON.parse(body);
      if (req.url === '/api/github/connect') return json(await githubAccount.connect(parsed.source,parsed.token));
      if (req.url === '/api/github/disconnect') return json(githubAccount.disconnect());
      if (req.url === '/api/skills/search') return json(await skills.search(parsed.q));
      if (req.url === '/api/skills/repository') return json(await skills.repository(parsed.repo));
      if (req.url === '/api/skills/installed-detail') return json(await skills.installedDetail(parsed.name));
      if (req.url === '/api/skills/detail') return json(await skills.detail(parsed));
      if (req.url === '/api/skills/prepare') return json(await skills.prepare(parsed));
      if (req.url === '/api/skills/confirm') return json(await skills.confirm(parsed.id));
      if (req.url === '/api/projects') {
        const name = String(parsed.name || '').trim();
        if (!name || name === '总控' || !validRoom(name)) return json({ error: '请输入有效的工作间名称。' }, 400);
        mkdirSync(join(workspaceRoot, name), { recursive: true, mode: 0o700 });
        if (!projects.includes(name)) {
          projects.push(name);
          persistProjects();
        }
        const syncNote = '已创建本机工作间。';
        return json({ projects, syncNote });
      }
      if (req.url === '/api/projects/open') {
        const catalog = await getCatalogs();
        const folder = catalog[parsed.agentId]?.find(item => item.id === parsed.projectId)?.path;
        if (!folder || !(await stat(folder).catch(() => null))?.isDirectory()) {
          return json({ error: '本机找不到此工作间文件夹。' },404);
        }
        await openLocalPath(folder);
        return json({ ok:true });
      }
      if (req.url === '/api/files/open') {
        const file = (await projectFiles()).find(item => item.path === parsed.path);
        if (!file) return json({ error:'本机找不到此产出文件。' },404);
        await openLocalPath(file.path, parsed.reveal === true);
        return json({ok:true});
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
        const created = createTask({ prompt: task.prompt, project: task.project, projectPath: task.projectPath, parent: task.parent, depth: task.depth, model: task.model, agentId: task.agentId || 'codex' });
        return json(created, 202);
      }
      if (req.url === '/api/automations') {
        const name = String(parsed.name || '').trim();
        const prompt = String(parsed.prompt || '').trim();
        const schedule = String(parsed.schedule || '每天 10:00').trim();
        const agentId = String(parsed.agentId || 'brain');
        if (!name || !prompt || !/^每天 (?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(schedule)) return json({ error: '请填写名称、指令和每日执行时间。' }, 400);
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
        return json({ automations: localAutos });
      }
      if (req.url === '/api/automations/toggle') {
        const item=localAutos.find(task=>task.id===parsed.id);
        if (item) {
          item.status=item.status==='ACTIVE' ? 'PAUSED' : 'ACTIVE';
          persistLocalAutos();
        } else {
          const external=(await nativeSchedules(true)).find(task=>task.id===parsed.id);
          if (!external) return json({error:'定时任务不存在'},404);
          if (!external.editable) return json({error:'请在 cc-connect 中修改这条定时任务的状态。'},409);
          await toggleCodexSchedule(external);
          await nativeSchedules(true);
        }
        return json({automations:await visibleSchedules()});
      }
      if (req.url === '/api/automations/run') {
        const item=localAutos.find(task=>task.id===parsed.id) ||
          (await nativeSchedules(true)).find(task=>task.id===parsed.id);
        if (!item || !item.prompt?.trim()) return json({error:'定时任务不存在或缺少执行指令。'},404);
        const target=ready(agentById(item.agentId)) ? item.agentId : 'brain';
        if (!ready(agentById(target))) return json({error:'请先配置定时任务的执行员工。'},409);
        return json(createTask({prompt:item.prompt,project:'总控',agentId:target}),202);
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
      const { prompt, project = '总控', projectId, threadId, model, effort = null, agentId = 'brain' } = parsed;
      const validEffort = effort == null || ['minimal', 'low', 'medium', 'high', 'xhigh'].includes(effort);
      if (!validEffort || (model != null && (typeof model !== 'string' || !/^[a-zA-Z0-9._:/-]{1,120}$/.test(model))) || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 8000) return json({ error: '请输入任务并选择有效工作间' }, 400);
      const selected = projectId && (await getCatalogs())[agentId]?.find(item => item.id === projectId);
      if (projectId && (!selected || selected.name !== project || !selected.path)) {
        return json({ error: '该工作间在本机没有可用目录。' },400);
      }
      const projectPath = selected && !selected.local ? selected.path : null;
      if (projectPath && !(await stat(projectPath).catch(() => null))?.isDirectory()) {
        return json({ error: '本机找不到此工作间文件夹。' },404);
      }
      if (!projectPath && project !== '总控' && !projects.includes(project)) {
        return json({ error: '请选择有效工作间。' },400);
      }
      if (!ready(agentById(agentId))) return json({ error: '该 Agent 尚未配置' }, 400);
      const thread = selected?.items.find(item => item.id === threadId && item.source !== 'workbench');
      const taskPrompt = thread
        ? '【延续原生会话：' + thread.title + '】\n参考上下文：' + thread.preview + '\n\n用户新指令：' + prompt.trim()
        : prompt.trim();
      return json(createTask({ prompt:taskPrompt, project, projectPath, model, effort, agentId }),202);
    } catch (error) {
      return json({ error: error.message || '操作失败' }, 400);
    }
  }
  return json({}, 404);
});
server.listen(port, '127.0.0.1', () => {
  origin = 'http://127.0.0.1:' + server.address().port;
  console.log(origin);
});

const scheduledTasks = setInterval(() => {
  const now = new Date();
  const pad = value => String(value).padStart(2, '0');
  const date = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  const time = pad(now.getHours()) + ':' + pad(now.getMinutes());
  for (const item of localAutos) {
    if (item.status === 'ACTIVE' && item.schedule === '每天 ' + time && item.lastRunDate !== date && ready(agentById(item.agentId))) {
      item.lastRunDate = date;
      persistLocalAutos();
      createTask({ prompt: item.prompt, project: '总控', agentId: item.agentId });
    }
  }
}, 10000);
scheduledTasks.unref();

function stop() {
  clearInterval(scheduledTasks);
  mobile.stop();
  for (const child of runningChildren.values()) child.kill('SIGTERM');
  server.close(() => process.disconnect?.());
}
process.on('SIGTERM', stop);
if (process.connected) process.on('message', message => { if (message === 'stop') stop(); });
