import { atSeat, brainChair, collectFromDesk, costumes, desks, employeeRoute, leisureRoute, reserveCostumes, routeSteps, walkFrame } from './office-motion.mjs';

const $ = selector => document.querySelector(selector);
const view = $('#page');
const dialog = $('#dialog');
const dialogContent = $('#dialog-content');
const titles = {
  chat: ['对话中心', '给大脑派任务，或直接选择一位员工'],
  office: ['像素办公室', '点击工位查看员工和任务状态'],
  agents: ['Agent 团队', '配置模型、职责和交付要求'],
  schedule: ['定时任务', '工作台运行期间，按本机时间执行每日任务'],
  files: ['产出文件', '查看各工作间目录中的文件'],
  skills: ['技能中心', '在 GitHub 查找技能和使用说明'],
  mobile: ['小助理', '绑定个人微信，在手机接收任务提醒']
};
const animals = Object.entries({ rat:'鼠',ox:'牛',tiger:'虎',rabbit:'兔',dragon:'龙',snake:'蛇',horse:'马',goat:'羊',monkey:'猴',rooster:'鸡',dog:'狗',pig:'猪' });
const states = new Set(['已完成','失败','已中断']);
const providers = {
  "deepseek": {"label": "DeepSeek", "description": "深度求索 · 高性价比推理与代码", "kind": "api", "logo": "deepseek", "model": "deepseek-chat", "endpoint": "https://api.deepseek.com/v1/chat/completions", "persona": "逻辑严密、直击要害的中文技术与分析专家。", "duties": "复杂推理、代码生成、长文分析与技术方案。", "delivery": "结构化方案、代码或分析结论。"},
  "openai": {"label": "ChatGPT / OpenAI", "description": "OpenAI GPT 系列通用智能体", "kind": "api", "logo": "chatgpt", "model": "gpt-4o", "endpoint": "https://api.openai.com/v1/chat/completions", "persona": "全能、高效、结构化表达的通用助手。", "duties": "方案策划、跨领域问答、代码与文档撰写。", "delivery": "清晰的方案、文档或代码。", "cli": "codex"},
  "anthropic": {"label": "Claude", "description": "Anthropic · 长文本与精细写作/编程", "kind": "api", "logo": "claude", "model": "claude-sonnet-4-20250514", "endpoint": "", "persona": "细致克制、注重代码品味与文字质感的协作者。", "duties": "长文档审阅、高质量代码重构、细腻文案。", "delivery": "高质量代码改动或审校文本。", "cli": "claude-cli"},
  "gemini": {"label": "Gemini", "description": "Google · 多模态与长上下文分析", "kind": "api", "logo": "gemini", "model": "gemini-2.5-pro", "endpoint": "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "persona": "视野开阔、擅长整合庞杂资料的研究型顾问。", "duties": "资料综合分析、多角度对比与技术调研。", "delivery": "调研摘要与结构化对比表。", "cli": "gemini-cli"},
  "doubao": {"label": "豆包", "description": "字节火山方舟 · 中文网感与短视频", "kind": "api", "logo": "doubao", "model": "", "endpoint": "https://ark.cn-beijing.volces.com/api/v3/chat/completions", "persona": "懂中文传播与内容节奏的创意文案顾问。", "duties": "中文选题、短视频口播稿、内容提炼与改写。", "delivery": "可直接使用的口播稿或文案。", "cli": "doubao-cli"},
  "kimi": {"label": "Kimi", "description": "月之暗面 · 超长上下文文档处理", "kind": "api", "logo": "kimi", "model": "moonshot-v1-32k", "endpoint": "https://api.moonshot.cn/v1/chat/completions", "persona": "耐心细致的长文档阅读与提炼专家。", "duties": "长报告总结、合同/资料梳理、信息抽取。", "delivery": "要点提炼清单与结构化纪要。"},
  "qwen": {"label": "通义千问 Qwen", "description": "阿里云百炼 · 中文与工程均衡模型", "kind": "api", "logo": "qwen", "model": "qwen-plus", "endpoint": "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions", "persona": "稳健高效的中文业务与研发助手。", "duties": "中文业务分析、表格数据处理与文案生成。", "delivery": "业务分析结论或处理脚本。"},
  "yuanbao": {"label": "腾讯元宝", "description": "腾讯混元 · 中文办公与内容生态", "kind": "api", "logo": "yuanbao", "model": "hunyuan-turbo", "endpoint": "https://api.hunyuan.cloud.tencent.com/v1/chat/completions", "persona": "熟悉微信与企业办公场景的助理。", "duties": "公众号/微信文案、会议纪要与办公文档。", "delivery": "公众号成稿或办公简报。", "cli": "codebuddy"},
  "grok": {"label": "Grok", "description": "xAI · 实时热点与锐利观点", "kind": "api", "logo": "grok", "model": "grok-3", "endpoint": "https://api.x.ai/v1/chat/completions", "persona": "直接犀利、紧跟前沿趋势的科技观察者。", "duties": "热点点评、趋势洞察与创意头脑风暴。", "delivery": "犀利观点清单与选题方向。"},
  "perplexity": {"label": "Perplexity", "description": "联网检索增强与事实核查", "kind": "api", "logo": "perplexity", "model": "sonar-pro", "endpoint": "https://api.perplexity.ai/chat/completions", "persona": "严谨求证、每条结论附带出处的调研员。", "duties": "行业信息检索、竞品调研与事实核验。", "delivery": "带来源依据的调研报告。"},
  "manus": {"label": "Manus", "description": "自主任务规划与交付型 Agent", "kind": "api", "logo": "manus", "model": "", "endpoint": "", "persona": "目标导向、自动拆解执行步骤的交付助手。", "duties": "综合调研、多步任务编排与报告交付。", "delivery": "完整执行成果与交付物。"},
  "cursor": {"label": "Cursor", "description": "AI 编程智能体接入", "kind": "api", "logo": "cursor", "model": "", "endpoint": "", "persona": "专注代码库理解与工程修改的编程搭档。", "duties": "代码编写、Bug 修复与项目重构。", "delivery": "代码补丁与测试说明。"},
  "copilot": {"label": "Copilot", "description": "GitHub / 微软协同开发助手", "kind": "api", "logo": "copilot", "model": "gpt-4o", "endpoint": "https://models.inference.ai.azure.com/chat/completions", "persona": "规范严谨的软件工程协作者。", "duties": "代码审查、单元测试与 PR 摘要。", "delivery": "审查意见与测试代码。"},
  "codex-cli": {"label": "Codex CLI", "description": "本机 OpenAI Codex 命令行", "kind": "codex", "logo": "chatgpt", "model": "", "endpoint": "https://api.openai.com/v1/chat/completions", "persona": "务实严谨的本地工程师。", "duties": "本机代码、脚本、数据处理与验证。", "delivery": "脚本、改动摘要与运行结果。", "cli": "codex"},
  "antigravity": {"label": "Google Antigravity", "description": "本机 Antigravity CLI 智能体", "kind": "agy", "logo": "gemini", "model": "", "endpoint": "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "persona": "架构师与质量审阅者。", "duties": "软件项目分析、代码审阅与工程排错。", "delivery": "工程方案与问题定位清单。", "cli": "agy"},
  "workbuddy": {"label": "WorkBuddy Code", "description": "本机 WorkBuddy CLI 办公助理", "kind": "codebuddy", "logo": "workbuddy", "model": "", "endpoint": "https://api.hunyuan.cloud.tencent.com/v1/chat/completions", "persona": "高效可靠的办公与业务助理。", "duties": "办公材料整理、业务文档与流程清单。", "delivery": "办公文档或业务简报。", "cli": "codebuddy"},
  "custom": {"label": "自定义"},
};
const agentLogos = new Set(Object.values(providers).map(provider=>provider.logo).filter(Boolean));
function agentLogo(logo) {
  return agentLogos.has(logo) ? 'assets/logos/'+logo+'.png' : 'assets/LankouLogo.png';
}
let data = { agents: [], tasks: [], projects: [], catalogs: {}, automations: [] };
let page = 'chat';
let project = '总控';
let projectId = '';
let selectedThread = '';
const collapsedProjects = new Set();
let projectsCollapsed = false;
let contextMenu;
let previousStates;
let previousView;
let agentId = 'brain';
let pet = localStorage.getItem('pet') || 'dog';
let petEnabled = localStorage.getItem('petEnabled') === 'true';
let alertsEnabled = localStorage.getItem('alertsEnabled') === 'true';
let appearance = localStorage.getItem('theme') || 'dark';
const themePresets = [
  ["lankou", "Lankou Studio", "深空蓝量子工作台默认配色", "#0b101b", "#0d1626", "#111a2b", "#497bff", false],
  ["everforest", "Everforest", "Warm, low-contrast forest greens", "#272e33", "#1e2326", "#2e383c", "#a7c080", false],
  ["nous", "Nous", "GitHub chrome, Nous blue accent", "#0d1117", "#010409", "#161b22", "#388bfd", false],
  ["github-dark", "GitHub Dark", "GitHub Dark Default", "#0d1117", "#090c10", "#161b22", "#2ea043", false],
  ["catppuccin", "Catppuccin", "Soothing pastels — Mocha", "#1e1e2e", "#181825", "#27273a", "#cba6f7", false],
  ["solarized", "Solarized", "Fixed-contrast deep cyan & slate", "#002b36", "#00212b", "#073642", "#2aa198", false],
  ["nous-alt", "Nous Alt", "Glass neutrals, cream on mission-blue", "#0a2463", "#071a4a", "#11307a", "#6ea8fe", false],
  ["tokyo-night", "Tokyo Night", "Deep indigo with neon cyan", "#1a1b26", "#16161e", "#24283b", "#7aa2f7", false],
  ["dracula", "Dracula", "Vibrant violet on obsidian", "#282a36", "#21222c", "#343746", "#bd93f9", false],
  ["nord", "Nord", "Arctic, north-bluish clean palette", "#2e3440", "#242933", "#3b4252", "#88c0d0", false],
  ["gruvbox", "Gruvbox", "Retro warm amber & espresso", "#1d2021", "#161819", "#282828", "#d79921", false],
  ["github-light", "GitHub Light", "Clean daylight paper & blue accent", "#f6f8fa", "#ffffff", "#ffffff", "#0969da", true],
];
const paletteFields = [['--bg','主背景'],['--sidebar','侧边栏'],['--panel','卡片面板'],['--accent','强调色']];
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
let palette = (localStorage.getItem('themePalette') || '').split(',')
  .filter(value=>/^#[0-9a-f]{6}$/i.test(value));
function applyAppearance() {
  const root=document.documentElement;
  root.dataset.theme=appearance==='system' ? (systemTheme.matches ? 'dark' : 'light') : appearance;
  refreshDesktopGlyphs();
  for (const [index,[variable]] of paletteFields.entries()) {
    if (palette[index] && appearance!=='system') root.style.setProperty(variable,palette[index]);
    else root.style.removeProperty(variable);
  }
}
systemTheme.addEventListener('change',applyAppearance);


const desktopGlyphs = {
  'toggle-sidebar':'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 4v16M5.3 8h1.3m-1.3 3h1.3',
  'toggle-right':'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM15 4v16m2.2-12h1.4m-1.4 3h1.4',
  'replay-intro':'M11 4c0 5.2 2.2 7.4 7.4 7.4-5.2 0-7.4 2.2-7.4 7.4 0-5.2-2.2-7.4-7.4-7.4C8.8 11.4 11 9.2 11 4Zm7 0v5m-2.5-2.5h5M5 16v5m-2.5-2.5h5',
  settings:'M10 3h4l.5 2.6 1.6.9 2.5-.8 2 3.4-2 1.7v2l2 1.7-2 3.4-2.5-.8-1.6.9L14 21h-4l-.5-2.6-1.6-.9-2.5.8-2-3.4 2-1.7v-2l-2-1.7 2-3.4 2.5.8 1.6-.9L10 3Zm2 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  'open-files':'M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm8 0v6h5M8 13h8m-8 4h8',
  chat:'M3 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 4v-4H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm13 4h4a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-1v3l-4-3h-4',
  skills:'M4 3h5c-1 3 1 4 3 4s4-1 3-4h5a1 1 0 0 1 1 1v5c-3-1-4 1-4 3s1 4 4 3v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5c3 1 4-1 4-3S6 8 3 9V4a1 1 0 0 1 1-1Z',
  office:'M12 2l9 5v10l-9 5-9-5V7l9-5Zm0 10v10m-9-15 9 5 9-5m-14-2 9 5m-9 5 5-3 5 3',
  schedule:'M21 10a9 9 0 0 0-16-4L3 9m0-5v5h5m-5 5a9 9 0 0 0 16 4l2-3m0 5v-5h-5m-4-7v5l3 2',
  mobile:'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm3 3h4m-3 14h2'
};

function refreshDesktopGlyphs() {
  const light=document.documentElement.dataset.theme==='light';
  for (const [name,path] of Object.entries(desktopGlyphs)) {
    const bar=$('#'+name);
    const placeholder=bar || $('[data-page="'+name+'"] i');
    if (!placeholder) continue;
    let icon=placeholder.querySelector('canvas');
    if (!icon) {
      icon=document.createElement('canvas');
      icon.className='desktop-glyph';
      icon.width=64;
      icon.height=64;
      icon.setAttribute('aria-hidden','true');
      placeholder.replaceChildren(icon);
    }
    const paint=icon.getContext('2d');
    paint.setTransform(1,0,0,1,0,0);
    paint.clearRect(0,0,64,64);
    paint.scale(64/24,64/24);
    paint.strokeStyle=bar ? (light?'#24324b':'#edf3ff') : (light?'#3159b8':'#77a1ff');
    paint.lineWidth=1.55;
    paint.lineCap='round';
    paint.lineJoin='round';
    paint.stroke(new Path2D(path));
  }
}

function syncDesktopPet() {
  window.workbenchPet?.configure({
    enabled:petEnabled, animal:pet, name:localStorage.getItem('petName') || '小蓝',
    size:Number(localStorage.getItem('petSize') || 88),
    bubble:localStorage.getItem('petBubble') !== 'false',
    bubbleText:localStorage.getItem('petBubbleText') || ''
  });
}
window.workbenchPet?.changed(enabled=>{
  petEnabled=enabled;
  localStorage.setItem('petEnabled',String(enabled));
  if (page==='office') {officeScene=undefined;renderOffice();}
});

function element(tag, value, className) {
  const item = document.createElement(tag);
  if (value != null) item.textContent = value;
  if (className) item.className = className;
  return item;
}
function button(title, action, className) {
  const item = element('button', title, className);
  item.type = 'button';
  item.addEventListener('click', () => Promise.resolve().then(action).catch(error => notice(error.message)));
  return item;
}
function card(...children) {
  const article = element('article', null, 'card');
  article.append(...children);
  return article;
}
function field(scope, name, control) {
  const label = element('label', name);
  label.append(control);
  scope.append(label);
  return control;
}
function input(name, value = '', type = 'text') {
  const item = element('input');
  Object.assign(item, { name, value, type });
  return item;
}
function select(options, selected) {
  const item = element('select');
  for (const [value, name] of options) {
    const option = element('option', name);
    option.value = value;
    item.append(option);
  }
  if (options.some(([value]) => value === selected)) item.value = selected;
  return item;
}
function multiline(value = '') {
  const item = element('textarea');
  item.value = value;
  item.maxLength = 8000;
  return item;
}
function notice(message) { $('#notice').textContent = message || ''; }
function modal(title, ...contents) {
  dialog.classList.remove('wide-dialog','market-dialog');
  $('#dialog-close').hidden=false;
  dialogContent.replaceChildren(element('h2', title), ...contents);
  if (!dialog.open) dialog.showModal();
}
async function api(path, body) {
  const response = await fetch(path, body === undefined ? {} : {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || '工作台请求失败。');
  return result;
}
function closeContextMenu(restoreFocus = false) {
  const menu = contextMenu;
  contextMenu = undefined;
  if (!menu) return;
  if (restoreFocus && menu.anchor.isConnected) menu.anchor.focus();
  menu.remove();
}

function withContextMenu(anchor, options) {
  anchor.oncontextmenu = event => {
    event.preventDefault();
    closeContextMenu();
    const menu = element('div',null,'context-menu');
    menu.anchor = anchor;
    menu.setAttribute('role','menu');
    for (const [label,action,destructive] of options()) {
      const item = button(label, () => { closeContextMenu(true); return action(); }, destructive ? 'destructive' : '');
      item.setAttribute('role','menuitem');
      menu.append(item);
    }
    document.body.append(menu);
    const rect = anchor.getBoundingClientRect();
    menu.style.left = Math.max(4,Math.min(event.clientX || rect.left,innerWidth-menu.offsetWidth-4)) + 'px';
    menu.style.top = Math.max(4,Math.min(event.clientY || rect.bottom,innerHeight-menu.offsetHeight-4)) + 'px';
    contextMenu = menu;
    menu.firstElementChild?.focus();
  };
}
document.addEventListener('pointerdown',event => {
  if (contextMenu && !contextMenu.contains(event.target)) closeContextMenu();
});
document.addEventListener('keydown',event => {
  if (!contextMenu) return;
  if (event.key === 'Escape') { event.preventDefault(); closeContextMenu(true); }
  else if (['ArrowDown','ArrowUp'].includes(event.key)) {
    event.preventDefault();
    const items = [...contextMenu.children];
    const after = (items.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[after].focus();
  }
});

function deleteAgent(agent) {
  modal('删除 ' + agent.name, element('p','该员工将从团队移除，历史任务继续保留。'),
    button('确认删除',async () => {
      await api('/api/agents/delete',{id:agent.id});
      dialog.close();
      if (agentId === agent.id) navigate('chat');
      await refresh();
    }));
}

function deleteProject(room) {
  modal('删除工作间',element('p','从工作台移除「' + room.name + '」，文件夹和历史任务继续保留。'),
    button('确认删除',async () => {
      await api('/api/projects/delete',{name:room.name});
      dialog.close();
      if (projectId === room.id) navigate('chat','总控',agentId);
      await refresh();
    }));
}

function currentProject() {
  return data.catalogs?.[agentId]?.find(room => room.id === projectId);
}

function refreshNavigation() {
  for (const item of document.querySelectorAll('nav [data-page]')) {
    item.classList.toggle('active', item.dataset.page === page && (page !== 'chat' || project === '总控'));
  }
  const rooms = data.catalogs?.[agentId] || [];
  const schedule = $('#schedule-count');
  schedule.textContent = data.automations.length;
  schedule.hidden = !data.automations.length;
  const ordered = data.agents.slice().sort((a,b) => a.id === 'brain' ? -1 : b.id === 'brain' ? 1 : 0);
  const activeIds=new Set(data.tasks.filter(task=>task.status==='运行中').map(task=>task.agentId));
  const agentSignature = JSON.stringify([ordered,agentId,page,[...activeIds]]);
  if ($('#agents-nav').dataset.signature !== agentSignature) {
    $('#agents-nav').dataset.signature = agentSignature;
    $('#agents-nav').replaceChildren(...ordered.map(agent => {
      const item = button('', () => navigate('chat','总控',agent.id),
        page === 'chat' && agentId === agent.id ? 'active' : '');
      const icon = element('img');
      icon.src = agentLogo(agent.id==='brain' ? '' : agent.logo);
      icon.alt = '';
      icon.className = 'agent-logo';
      const name = element('span',agent.id === 'brain' ? '大脑 · 总控' : agent.name,'agent-name');
      item.append(icon,name,element('span',null,'agent-dot'+(activeIds.has(agent.id) ? ' working' : agent.ready ? ' ready' : '')));
      withContextMenu(item,() => [
        ['设置…',() => editor(agent)],
        ...(agent.id === 'brain' ? [] : [['删除…',() => deleteAgent(agent),true]])
      ]);
      return item;
    }));
  }
  const section = $('#project-section');
  section.hidden = agentId === 'brain';
  if (section.hidden) return;
  const signature = JSON.stringify([agentId,rooms,page,projectId,selectedThread,projectsCollapsed,[...collapsedProjects]]);
  if ($('#projects').dataset.signature === signature) return;
  $('#projects').dataset.signature = signature;
  const heading = $('#projects-heading');
  const label = data.agents.find(agent => agent.id === agentId)?.name || 'Agent';
  const toggle = button((projectsCollapsed ? '› ' : '⌄ ') + label + ' · 项目与任务',()=>{
    projectsCollapsed = !projectsCollapsed;
    refreshNavigation();
  });
  toggle.setAttribute('aria-expanded',String(!projectsCollapsed));
  heading.replaceChildren(toggle);
  const keys = rooms.filter(room => room.items.length).map(room => agentId + ':' + room.id);
  const allClosed = keys.length > 0 && keys.every(key => collapsedProjects.has(key));
  if (keys.length) {
    const toggleAll = button(allClosed ? '⊞' : '⊟',()=>{
      for (const key of keys) allClosed ? collapsedProjects.delete(key) : collapsedProjects.add(key);
      refreshNavigation();
    },'collapse-all');
    toggleAll.setAttribute('aria-label',allClosed ? '全部展开' : '全部折叠');
    heading.append(toggleAll);
  }
  const list = $('#projects');
  list.hidden = $('#add-project').hidden = projectsCollapsed;
  list.replaceChildren();
  if (projectsCollapsed) return;
  for (const room of rooms) {
    const key = agentId + ':' + room.id;
    const isClosed = collapsedProjects.has(key);
    const toggleRoom = () => {
      isClosed ? collapsedProjects.delete(key) : collapsedProjects.add(key);
      refreshNavigation();
    };
    const row = element('div',null,'project-row');
    const disclosure = room.items.length ? button(isClosed ? '›' : '⌄',toggleRoom,'project-disclosure')
      : element('span',null,'project-disclosure');
    if (room.items.length) disclosure.setAttribute('aria-label',isClosed ? '展开任务列表' : '折叠任务列表');
    const folder = button('',() => navigate('chat',room.name,agentId,room.id),
      page === 'chat' && room.id === projectId && !selectedThread ? 'active' : '');
    folder.append(element('i','▱'),element('span',room.name,'project-name'));
    if (room.items.length) folder.append(element('small',room.items.length,'project-count'));
    row.append(disclosure,folder);
    withContextMenu(row,() => [
      ...(room.items.length ? [[isClosed ? '展开任务列表' : '折叠任务列表',toggleRoom]] : []),
      ['打开本地文件夹',() => api('/api/projects/open',{agentId,projectId:room.id})],
      ...(room.local ? [['删除工作间',() => deleteProject(room),true]] : [])
    ]);
    list.append(row);
    if (isClosed) continue;
    for (const thread of room.items) {
      const item = button('',() => navigate('chat',room.name,agentId,room.id,thread.id),
        'project-thread' + (selectedThread === thread.id ? ' active' : ''));
      item.append(element('i','●','thread-dot ' + (thread.source === 'workbench' ? 'workbench-thread' : '')),
        element('span',thread.title,'project-name'));
      if (thread.status === '运行中') item.classList.add('running-thread');
      item.title = thread.title;
      list.append(item);
    }
  }
}
function focusTask(task) {
  const parts = [
    element('p', task.agent + ' · ' + task.status, 'tag'),
    element('p', task.prompt, 'task-body'),
    element('p', task.result || task.progress || '', 'task-body')
  ];
  if (['运行中','排队中'].includes(task.status)) {
    parts.push(button('取消任务', async () => { await api('/api/tasks/cancel',{id:task.id}); dialog.close(); await refresh(); }));
  } else if (['失败','已中断','已取消'].includes(task.status)) {
    parts.push(button('重试', async () => { await api('/api/tasks/retry',{id:task.id}); dialog.close(); await refresh(); }));
  }
  modal('任务详情', card(...parts));
}
function renderChat() {
  const layout = element('section',null,'chat-layout');
  const steps = element('div',null,'steps');
  if (agentId === 'brain') {
    for (const item of ['1. 需求接收','2. 任务拆解','3. 人格职责匹配','4. 派单到工作间','5. 汇总留痕']) {
      steps.append(button(item,()=>editor(data.agents.find(agent=>agent.id==='brain')),'tag'));
    }
  }
  layout.append(element('div',null,'tasks'),buildComposer(false));
  $('#workflow').replaceChildren(steps);
  $('#workflow').hidden = agentId !== 'brain';
  view.replaceChildren(layout);
  renderTasks();
}

const modelDraft = new Map();
function buildComposer(inOffice) {
  const id=inOffice ? 'brain' : agentId;
  const target=data.agents.find(item=>item.id===id);
  const room=inOffice ? null : currentProject();
  const current=modelDraft.get(id) || {model:'',effort:''};
  const form=element('form',null,'native-composer');
  const header=element('div',null,'row task-status composer-head');
  header.append(element('strong',id==='brain'
    ? (inOffice ? '发送给大脑' : '发送给大脑 · 大脑会按职责分派到对应工作间')
    : '直接发送给 '+(target?.name || 'Agent')+' · 工作间：'+project));
  const settings=element('details',null,'composer-model');
  const pill=element('summary');
  const menu=element('div',null,'composer-menu');
  const levels=[['minimal','极简'],['low','轻度'],['medium','中等'],['high','深度'],['xhigh','极限']];
  const model= input('model',current.model);
  model.placeholder='或输入自定义模型 ID';
  model.setAttribute('aria-label','本次使用的模型 ID');
  const modelsByKind={
    brain:['gpt-6.2-sol','gpt-6.2-astra','gpt-6.1-terra','gpt-6.1-sol'],
    codex:['gpt-6.2-sol','gpt-6.2-astra','gpt-6.1-terra','gpt-6.1-sol'],
    agy:['gemini-4-hydrogen-medium','gemini-4-hydrogen-high','claude-opus-5-5-medium'],
    codebuddy:['hy4std','hy4flash-free','hy4flash','minimax-m4','deepseek-v4.1-flash']
  };
  const preset=Object.values(providers).find(item=>item.endpoint && item.endpoint===target?.endpoint);
  const options=[...new Set([target?.model,preset?.model,...(modelsByKind[target?.kind] || [])].filter(Boolean))];
  const supportsEffort=()=>Boolean(modelsByKind[target?.kind] || /(?:gpt-[56]|o[13]|gemini-[234]|sonnet|opus|reasoner|thinking)/i
    .test(model.value || target?.model || ''));
  let effort=current.effort;
  const modelLabel=()=>model.value.trim() || target?.model || '账号默认';
  const effortLabel=()=>levels.find(([value])=>value===effort)?.[1] || '中等';
  function updateModel() {
    modelDraft.set(id,{model:model.value.trim(),effort});
    pill.textContent=(supportsEffort()?'ϟ  ':'')+modelLabel()+(supportsEffort()?'　'+effortLabel():'')+'  ⌄';
  }
  function strength() {
    const choice=button(modelLabel()+' '+effortLabel()+'　›',chooseModel,'model-switch');
    const line=element('div',null,'effort-line');
    for (const [value,label] of levels) {
      const item=button(label,()=>{effort=value;updateModel();strength();},'effort-option');
      item.setAttribute('aria-pressed',String((effort || 'medium')===value));
      line.append(item);
    }
    menu.replaceChildren(choice,line);
  }
  function chooseModel() {
    const title=supportsEffort() ? button('‹ 返回强度调节',strength,'quiet-button') : element('strong','选择模型');
    const list=element('div',null,'model-options');
    for (const value of ['',...options]) {
      const item=button((model.value===value ? '●  ' : '○  ')+(value || '账号默认'),()=>{
        model.value=value;
        updateModel();
        if (supportsEffort()) strength();
        else settings.open=false;
      },'model-option');
      list.append(item);
    }
    menu.replaceChildren(title,list,model);
  }
  model.oninput=updateModel;
  updateModel();
  settings.append(pill,menu);
  settings.ontoggle=()=>{if(settings.open) (supportsEffort()?strength:chooseModel)();};
  settings.addEventListener('focusout',event=>{
    if (event.relatedTarget && !settings.contains(event.relatedTarget)) settings.open=false;
  });
  settings.onkeydown=event=>{
    if (event.key==='Escape') {settings.open=false;pill.focus();}
  };
  header.append(settings);
  const controls=element('div',null,'row composer-entry');
  const prompt=multiline();
  prompt.rows=inOffice ? 1 : 2;
  prompt.setAttribute('aria-label','对话输入框');
  prompt.placeholder=inOffice ? '向大脑下达指令…' : id==='brain' ? '告诉大脑你要完成什么…' : '给 '+(target?.name || 'Agent')+' 下达任务…';
  const send=element('button',inOffice ? '↑ 命令大脑' : '↑ 发送','primary');
  send.type='submit';
  let sending=false;
  const ready=()=>data.agents.find(item=>item.id===id)?.ready===true;
  function updateSend() {
    send.disabled=sending || !ready() || !prompt.value.trim() || Boolean(room && !room.path);
  }
  prompt.oninput=updateSend;
  form.addEventListener('composer-refresh',updateSend);
  updateSend();
  controls.append(prompt,send);
  form.append(header,controls);
  form.onsubmit=async event=>{
    event.preventDefault();
    updateSend();
    if (send.disabled) return;
    sending=true;
    updateSend();
    try {
      const task=await api('/api/tasks',{prompt:prompt.value,agentId:id,project:inOffice ? '总控' : project,
        projectId:inOffice ? undefined : projectId || undefined,threadId:inOffice ? undefined : selectedThread || undefined,
        model:model.value.trim() || undefined,effort:supportsEffort() ? effort || undefined : undefined});
      prompt.value='';
      if (!inOffice && selectedThread) selectedThread=task.id;
      await refresh();
    } catch(error) {notice(error.message);}
    finally {sending=false;updateSend();}
  };
  prompt.onkeydown=event=>{
    if (event.key==='Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey && !event.isComposing && event.keyCode!==229) {
      event.preventDefault();
      updateSend();
      if (!send.disabled) form.requestSubmit();
    }
  };
  return form;
}

function renderJobResult(task) {
  const box=element('section',null,'job-result');
  const header=element('header',null,'row job-result-head');
  const status=element('span',task.status,'tag job-state');
  status.dataset.status=task.status;
  header.append(element('span',task.project+' · '+task.agent,'job-label'),status);
  if (['运行中','排队中'].includes(task.status)) {
    header.append(button('取消',async()=>{
      await api('/api/tasks/cancel',{id:task.id});
      await refresh();
    },'job-action'));
  } else if (['失败','已中断','已取消'].includes(task.status)) {
    header.append(button('重试',async()=>{
      await api('/api/tasks/retry',{id:task.id});
      await refresh();
    },'job-action'));
  }
  box.append(header,element('p',task.result || task.progress || task.prompt,'answer'));
  return box;
}

function renderTasks() {
  const list = $('.tasks');
  if (!list) return;
  const room = currentProject();
  const thread = room?.items.find(item => item.id === selectedThread);
  if (thread && thread.source !== 'workbench') {
    const heading = element('div',null,'row task-status');
    heading.append(element('strong','已同步原生会话上下文 · '+thread.title),
      button('清除选中',()=>navigate('chat',room.name,agentId,room.id)));
    list.replaceChildren(heading,element('p',thread.preview || '暂无对话预览。','answer'));
    return;
  }
  const visible = new Set();
  const filtered = data.tasks.filter(task => {
    if (selectedThread && task.id !== selectedThread && !visible.has(task.parent)) return false;
    if (project !== '总控' && (task.project !== project || (room &&
        (room.local ? Boolean(task.projectPath) : task.projectPath !== room.path)))) return false;
    if (task.agentId !== agentId && !(agentId === 'brain' && visible.has(task.parent))) return false;
    visible.add(task.id);
    return true;
  }).slice(-80);
  const opened = new Set([...list.querySelectorAll('details[open][data-task]')].map(item=>item.dataset.task));
  const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 70;
  const roots=filtered.filter(task=>!task.parent || agentId!=='brain' || !visible.has(task.parent));
  list.replaceChildren(...roots.map(task=>{
    const item=element('article',null,'dialogue');
    item.append(element('p',task.prompt,'prompt'),renderJobResult(task));
    const children=filtered.filter(part=>part.parent===task.id);
    if (children.length) {
      const details=element('details',null,'dispatch-details');
      details.dataset.task=task.id;
      details.open=opened.has(task.id);
      details.append(element('summary','派单详情 · '+children.length+' 项'));
      for (const child of children) {
        const part=element('section');
        part.append(element('p',child.prompt,'muted'),renderJobResult(child));
        details.append(part);
      }
      item.append(details);
    }
    return item;
  }));
  if (!filtered.length) {
    const empty = element('div',null,'chat-empty');
    const icon = element('span',null,'chat-empty-icon');
    icon.setAttribute('aria-hidden','true');
    empty.append(icon,element('h2','开始对话'),
      element('p','给当前 Agent 发一条指令，或在左侧点选已有任务继续。','muted'));
    list.append(empty);
  }
  if (atBottom) list.scrollTop = list.scrollHeight;

}
const officePeople = new Map();
const officeFrames = new Map();
let officeScene;
let officeAnimation;
let previousOfficeFrame;
let officeTime = 0;
let passage;
let officePanel;
let officeRecent;
let officePanelOpen = false;
let officeSelectedAgent = '';
let officeSelectedTask = '';

function spriteSource(costume, frame) {
  return 'assets/OfficeSprite-' + costume + '-' + frame + '.png';
}

function showPose(person, frame, flip = false) {
  const source = spriteSource(person.costume, frame);
  if (person.source !== source && officeFrames.get(source)?.complete) {
    person.pic.src = source;
    person.source = source;
  }
  person.pic.style.scale = flip ? '-1 1' : '1 1';
}

function positionActor(person, [x, y]) {
  person.actor.style.left = x * 100 + '%';
  person.actor.style.top = y * 100 + '%';
  person.actor.style.zIndex = String(Math.round(y * 1000));
}

function animateOffice(frameTime) {
  officeAnimation = undefined;
  if (page !== 'office' || !officeScene?.isConnected) {
    previousOfficeFrame = undefined;
    return;
  }
  officeTime += Math.min(100,frameTime - (previousOfficeFrame ?? frameTime));
  previousOfficeFrame = frameTime;
  const now = officeTime;
  const anyTask = [...officePeople.values()].some(member => member.task);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const person of officePeople.values()) {
    if (person.steps && person.stepStart == null) person.stepStart = now;
    if (person.steps) {
      let step = person.steps[person.stepIndex];
      let elapsed = now - person.stepStart;
      const hold = item => item.to[2]?.activity && anyTask ? 0 : item.hold;
      while (step && elapsed >= step.duration + hold(step)) {
        person.stepStart += step.duration + hold(step);
        step = person.steps[++person.stepIndex];
        elapsed = now - person.stepStart;
      }
      if (step) {
        const fraction = Math.min(1, elapsed / step.duration);
        const [x, y] = step.from;
        positionActor(person, [x + (step.to[0] - x) * fraction, y + (step.to[1] - y) * fraction]);
        const pose = walkFrame(step.from, step.to, elapsed);
        const action = elapsed >= step.duration ? step.to[2] : undefined;
        const phase = action?.period ? Math.floor((elapsed - step.duration) / action.period) % 2 : 0;
        person.actor.classList.remove('office-brain');
        showPose(person, action ? (action.frame || 5) + phase : pose.frame, action ? false : pose.flip);
        person.actor.dataset.pose = action === 'collect' ? 'collecting' : action?.activity || 'walking';
        continue;
      }
      person.location = person.destination;
      person.steps = undefined;
      person.stepStart = undefined;
      passage = undefined;
      person.nextBreak = now + 6000 + Math.random() * 11000;
    }
    if (person.index < 0) {
      if (!passage && !anyTask && !reduceMotion && now >= person.nextBreak) {
        const leisure = leisureRoute(person.index, person.lastBreak);
        person.lastBreak = leisure.activity;
        startOfficeRoute(person, leisure.path, 'desk');
      }
      positionActor(person, brainChair);
      person.actor.classList.add('office-brain');
      showPose(person, 2);
      person.actor.dataset.pose = 'seated-desk';
      continue;
    }
    const next = person.task ? 'desk' : person.location === 'desk' && now >= person.nextBreak ? 'lounge' : person.location;
    const collect = person.task?.parent && person.task.id !== person.collected;
    if ((next !== person.location || collect) && !passage) {
      const path = collect && person.location === 'desk'
        ? collectFromDesk(person.index)
        : employeeRoute(person.index, next, Boolean(collect));
      if (collect) person.collected = person.task.id;
      if (reduceMotion) {
        person.location = next;
        person.nextBreak = now + 12000 + Math.random() * 18000;
      } else {
        startOfficeRoute(person,path,next);
      }
    } else if (!passage && !anyTask && !reduceMotion && person.location === 'lounge' && now >= person.nextBreak) {
      const leisure = leisureRoute(person.index, person.lastBreak);
      person.lastBreak = leisure.activity;
      startOfficeRoute(person,leisure.path,'lounge');
    }
    positionActor(person, person.location === 'desk' ? desks[person.index] : atSeat(person.index));
    showPose(person, person.location === 'desk' ? 2 : 3);
    person.actor.dataset.pose = person.location === 'desk' ? 'seated-desk' : 'seated-lounge';
  }
  officeAnimation = requestAnimationFrame(animateOffice);
}

function startOfficeRoute(person,path,destination) {
  passage = person.actor;
  person.destination = destination;
  person.steps = routeSteps(path);
  person.stepIndex = 0;
}

function updateOfficePeople() {
  const visible = data.agents.filter(agent => agent.id !== 'brain').slice(0, desks.length);
  const boss = data.agents.find(agent => agent.id === 'brain');
  const workers = boss ? [boss, ...visible] : visible;
  for (const [id, person] of officePeople) {
    if (workers.some(worker => worker.id === id)) continue;
    if (passage === person.actor) passage = undefined;
    person.actor.remove();
    person.envelope.remove();
    officePeople.delete(id);
  }
  for (const worker of workers) {
    const index = worker.id === 'brain' ? -1 : visible.indexOf(worker);
    let person = officePeople.get(worker.id);
    if (person && person.index !== index) {
      if (passage === person.actor) passage = undefined;
      person.actor.remove();
      person.envelope.remove();
      officePeople.delete(worker.id);
      person = undefined;
    }
    if (!person) {
      const costume = costumes[worker.id] || (worker.kind === 'agy' ? 'Antigravity0' : reserveCostumes[index % reserveCostumes.length]);
      const source = spriteSource(costume, index < 0 ? 2 : 3);
      for (let frame = 2; frame < 32; frame++) {
        const url = spriteSource(costume, frame);
        if (officeFrames.has(url)) continue;
        const preload = new Image();
        preload.src = url;
        officeFrames.set(url, preload);
      }
      const actor = button('', () => selectOfficeAgent(worker.id, person.task?.id), 'actor');
      const envelope = button('✉', () => selectOfficeAgent(worker.id, person.task?.id), 'task-envelope');
      const pic = element('img');
      pic.alt = '';
      pic.src = source;
      Object.assign(actor.dataset, { agent: worker.id });
      actor.append(pic);
      officeScene.append(actor, envelope);
      person = { actor, envelope, pic, costume, source, index, location: 'lounge',
        nextBreak: officeTime + (index < 0 ? 11000 : 6500 + index * 2200) + Math.random() * 4000 };
      officePeople.set(worker.id, person);
      if (index < 0) {
        actor.classList.add('office-brain');
        positionActor(person, brainChair);
      } else {
        const [x,y] = desks[index];
        envelope.style.left = (x + .042) * 100 + '%';
        envelope.style.top = (y - .04) * 100 + '%';
      }
    }
    person.task = data.tasks.findLast(item => item.agentId === worker.id && ['运行中','排队中'].includes(item.status));
    person.actor.setAttribute('aria-label', worker.name + ' · ' + (person.task?.status || '空闲'));
    person.envelope.setAttribute('aria-label', '查看 ' + worker.name + ' 的任务进度');
    person.envelope.hidden = index < 0 || !person.task;
  }
}

function selectOfficeAgent(id, taskId) {
  officeSelectedAgent = id;
  officeSelectedTask = taskId || '';
  officePanelOpen = true;
  updateOfficePanel();
}

function updateOfficePanel() {
  officePanel.hidden = !officePanelOpen;
  if (!officePanelOpen) return;
  const agent = data.agents.find(worker => worker.id === officeSelectedAgent);
  const recent = data.tasks.filter(task => task.agentId === agent?.id).slice(-15).reverse();
  const selected = recent.find(task => task.id === officeSelectedTask);
  const previousScroll = officePanel.scrollTop;
  const heading = element('div', null, 'row task-status');
  heading.append(element('strong', agent?.name || '办公室动态'), button('收起', () => {
    officePanelOpen = false;
    updateOfficePanel();
  }));
  const members = select([['','选择员工'],...data.agents.map(worker => [worker.id, worker.name])], officeSelectedAgent);
  members.setAttribute('aria-label','选择员工');
  members.onchange = () => {
    const active = officePeople.get(members.value)?.task;
    selectOfficeAgent(members.value, active?.id);
  };
  officePanel.replaceChildren(heading,members);
  if (selected) {
    officePanel.append(element('p',selected.prompt,'office-task-title'),renderJobResult(selected),
      button('查看完整记录',()=>focusTask(selected),'quiet-button'));
  }
  if (!recent.length) {
    officePanel.append(element('p', agent ? '暂无任务记录' : '点击地图上的员工或信封查看任务','muted'));
  }
  for (const task of recent) {
    if (task.id === selected?.id) continue;
    const entry = button('', () => selectOfficeAgent(task.agentId,task.id), 'office-task-entry');
    entry.append(element('small', task.project + ' · ' + task.status), element('span', task.prompt));
    officePanel.append(entry);
  }
  officePanel.scrollTop = previousScroll;
}

function updateOfficeRecent() {
  const recent = data.tasks.filter(task => task.agentId === 'brain' && !task.parent).slice(-4);
  const previousScroll = officeRecent.scrollTop;
  officeRecent.replaceChildren(...recent.map(task => {
    const entry = element('div', null, 'office-recent-entry');
    entry.append(element('p',task.prompt,'prompt'),renderJobResult(task));
    return entry;
  }));
  if (!recent.length) officeRecent.append(element('p','暂无对话','muted'));
  officeRecent.scrollTop = previousScroll || officeRecent.scrollHeight;
}

function officeConversation() {
  const wrap = element('section', null, 'office-conversation');
  const heading = element('div', null, 'row task-status');
  heading.append(element('strong','大脑 · 最近对话'),button('打开对话中心',()=>navigate('chat')));
  officeRecent = element('div',null,'office-recent');
  wrap.append(heading,officeRecent,buildComposer(true));
  updateOfficeRecent();
  return wrap;
}

function renderOffice() {
  if (officeScene?.isConnected) {
    updateOfficePeople();
    updateOfficePanel();
    updateOfficeRecent();
    return;
  }
  officePeople.clear();
  passage = undefined;
  const scene = element('div', null, 'office');
  officeScene = scene;
  const map = element('img');
  Object.assign(map,{ src:'assets/PixelOffice.png', alt:'像素办公室', className:'map'});
  scene.append(map);
  updateOfficePeople();
  if (petEnabled && animals.some(([id]) => id === pet)) {
    const pic = element('img');
    const idle = 'assets/ZodiacPet-' + pet + '-idle.png';
    pic.src = idle;
    pic.alt = '';
    const sidekick = button('', () => {
      pic.src = idle.replace('-idle','-happy');
      setTimeout(() => { pic.src = idle; }, 900);
    }, 'pet');
    sidekick.setAttribute('aria-label','摸摸生肖宠物');
    sidekick.append(pic);
    scene.append(sidekick);
  }
  const header = element('div',null,'row office-header');
  const legend = element('div',null,'row');
  legend.append(element('span','● 工作中','office-working'),element('span','● 排队中','office-queued'),
    button('办公室动态',()=>{
      officePanelOpen = !officePanelOpen;
      updateOfficePanel();
    }));
  header.append(element('h2','像素办公室'),legend);
  const floor = element('div',null,'office-floor');
  const mapCard = element('div',null,'office-card');
  mapCard.append(scene);
  officePanel = element('aside',null,'office-panel');
  floor.append(mapCard,officePanel);
  view.replaceChildren(header,floor,officeConversation());
  updateOfficePanel();
  if (officeAnimation === undefined) officeAnimation = requestAnimationFrame(animateOffice);
  if (data.agents.length > desks.length + 1) view.append(element('p','其余员工的进度可在对话中心查看。','muted'));
}
function openAgentMarket() {
  const panel=element('div',null,'market-shell');
  const bar=element('header',null,'market-bar');
  const search=input('vendor-search');
  search.placeholder='搜索 DeepSeek、Claude、Gemini…';
  search.setAttribute('aria-label','搜索厂商');
  const custom=button('＋ 自定义添加',()=>choose('custom'),'quiet-button');
  bar.append(element('h2','添加 Agent'),custom,search,button('关闭',()=>dialog.close(),'quiet-button'));
  const columns=element('div',null,'market-columns');
  const grid=element('div',null,'grid agent-market');
  const config=element('section',null,'market-config');
  const vendors=Object.entries(providers).filter(([id])=>id!=='custom')
    .map(([id,item])=>[id,item.label,item.logo,item.description]);
  let selected='custom';
  const choose=id=>{
    selected=id;
    const title=vendors.find(([key])=>key===id)?.[1] || '自定义 Agent';
    const form=agentForm(undefined,id);
    config.replaceChildren(element('h2',title),form);
    draw();
  };
  function draw() {
    const query=search.value.trim().toLowerCase();
    grid.replaceChildren(...vendors.filter(([,title,,description])=>
      (title+' '+description).toLowerCase().includes(query)).map(([id,title,logo,description])=>{
      const item=button('',()=>choose(id),'vendor');
      item.setAttribute('aria-pressed',String(id===selected));
      const icon=element('img');
      icon.src=agentLogo(logo);
      icon.alt='';
      const label=element('span');
      label.append(element('strong',title),element('small',providers[id].kind==='api' ? '推荐 API' : '推荐 CLI'));
      item.append(icon,label,element('small',description,'vendor-description'));
      return item;
    }));
  }
  search.oninput=draw;
  columns.append(grid,config);
  panel.append(bar,columns);
  modal('添加 Agent',panel);
  dialog.classList.add('wide-dialog','market-dialog');
  $('#dialog-close').hidden=true;
  choose('custom');
}

function editor(existing, chosenProvider) {
  modal(existing ? existing.name+' · 连接与人格设置' : '添加 Agent',agentForm(existing,chosenProvider));
}

function agentForm(existing, chosenProvider) {
  const form = element('form');
  const defaultProvider = chosenProvider || Object.entries(providers).find(([,p]) =>
    (p.endpoint && p.endpoint === existing?.endpoint) || (p.cli && p.cli === existing?.kind)
  )?.[0] || 'custom';
  const provider = field(form,'厂商',select(Object.entries(providers).map(([id,p])=>[id,p.label]),defaultProvider));
  const kind = field(form, '接入方式', select([['api','API'],['cli','本机 CLI']],
    (existing && existing.kind!=='api') || (chosenProvider && providers[defaultProvider].kind && providers[defaultProvider].kind!=='api') ? 'cli' : 'api'));
  const name = field(form,'显示名称',input('name',existing?.name || (chosenProvider && chosenProvider !== 'custom' ? providers[defaultProvider].label : '')));
  const model = field(form,'模型 ID',input('model',existing?.model || (chosenProvider && kind.value==='api' ? providers[defaultProvider].model : '')));
  const presets = element('datalist');
  presets.id='vendor-models';
  model.setAttribute('list',presets.id);
  model.parentElement.append(presets);
  const modelChoices = {
    openai:['gpt-6.2-sol','gpt-6.2-astra','gpt-6.1-terra','gpt-6.1-sol'],
    antigravity:['gemini-4-hydrogen-medium','gemini-4-hydrogen-high','claude-opus-5-5-medium'],
    workbuddy:['hy4std','hy4flash-free','hy4flash','minimax-m4','deepseek-v4.1-flash'],
    gemini:['gemini-2.5-pro','gemini-2.5-flash','gemini-2.5-flash-lite'],
    doubao:['doubao-1-5-pro-32k','doubao-1-5-thinking-pro'],
    deepseek:['deepseek-chat','deepseek-reasoner'],
    qwen:['qwen-plus','qwen-max','qwen-turbo']
  };
  function updatePresets() {
    presets.replaceChildren(...(modelChoices[provider.value] || []).map(id=>{
      const option=element('option');
      option.value=id;
      return option;
    }));
  }
  if (chosenProvider && chosenProvider !== 'custom') provider.parentElement.hidden = true;
  updatePresets();
  const endpoint = field(form,'Chat Completions 接口地址',input('endpoint',existing?.endpoint || providers[defaultProvider].endpoint || '','url'));
  const key = field(form,'API Key' + (existing?.hasKey ? '（留空保留）' : ''),input('key','','password'));
  key.autocomplete = 'off';
  const cliPath = field(form,'可执行文件绝对路径',input('path',existing?.executable));
  const persona = field(form,'人格',multiline(existing?.persona ?? providers[defaultProvider].persona));
  const duties = field(form,'职责',multiline(existing?.duties ?? providers[defaultProvider].duties));
  const delivery = field(form,'交付要求',multiline(existing?.delivery ?? providers[defaultProvider].delivery));
  const workflow = existing?.id === 'brain' ? field(form,'业务流程',multiline(existing.workflow)) : null;
  const routing = existing?.id === 'brain' ? field(form,'派单规则',multiline(existing.routing)) : null;
  const reply = element('p',null,'muted');
  reply.setAttribute('role','status');
  const payload = () => ({
    id:existing?.id, kind:kind.value === 'api' ? 'api' :
      existing?.id === 'brain' ? 'brain' : (providers[provider.value].cli || (provider.value === defaultProvider && existing?.kind !== 'api' ? existing?.kind : null) || 'cli'),
    endpoint:endpoint.value, executable:cliPath.value, name:name.value, model:model.value,
    apiKey:key.value, persona:persona.value, duties:duties.value, delivery:delivery.value,
    workflow:workflow?.value, routing:routing?.value, logo:providers[provider.value].logo || existing?.logo
  });
  function fields() {
    endpoint.parentElement.hidden = kind.value !== 'api';
    key.parentElement.hidden = kind.value !== 'api';
    cliPath.parentElement.hidden = kind.value !== 'cli';
  }
  provider.onchange = () => {
    if (!existing && !name.value) name.value = provider.value === 'custom' ? '' : providers[provider.value].label;
    endpoint.value = providers[provider.value].endpoint || '';
    updatePresets();
  };
  kind.onchange = fields;
  fields();
  const submit = element('button',existing ? '保存' : '添加到工作台','primary');
  submit.type = 'submit';
  name.required = true;
  const test = button('测试连接', async () => {
    reply.textContent = '正在测试…';
    test.disabled = submit.disabled = true;
    try { reply.textContent = (await api('/api/agents/test',payload())).reply; }
    catch (error) { reply.textContent = error.message; }
    finally { test.disabled = submit.disabled = false; }
  });
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    try { await api('/api/agents',payload()); key.value = ''; dialog.close(); await refresh(); }
    catch (error) { reply.textContent = error.message; }
    finally { submit.disabled = false; }
  };
  const actions = element('div',null,'row');
  actions.append(test,submit);
  const pane=element('div',null,'agent-fields');
  pane.append(...form.children);
  form.append(pane,reply,actions);
  form.classList.add('agent-form');
  return form;
}
function renderAgents() {
  const grid = element('div', null, 'grid');
  for (const agent of data.agents) {
    grid.append(card(element('h2',agent.name),element('p',agent.ready ? '已填写接入配置' : '待配置','tag'),
      element('p',agent.duties || '尚未填写职责。','muted'),button('编辑接入与职责',()=>editor(agent))));
  }
  view.replaceChildren(button('＋ 添加 Agent',openAgentMarket, 'primary full'),grid);
}
function renderSchedule() {
  const panel = element('div',null,'row task-status full');
  panel.append(element('h2','定时任务'),button('刷新',refresh,'quiet-button'));
  panel.append(button('新建定时任务',() => {
    const form = element('form');
    const name = field(form,'名称',input('name'));
    const time = field(form,'每天运行时间',input('time','10:00','time'));
    const agent = field(form,'员工',select(data.agents.map(item=>[item.id,item.name]),'brain'));
    const prompt = field(form,'任务指令',multiline());
    const save = element('button','保存','primary');
    save.type = 'submit';
    form.append(save);
    form.onsubmit = event => {
      event.preventDefault();
      api('/api/automations',{name:name.value,schedule:'每天 '+time.value,agentId:agent.value,prompt:prompt.value})
        .then(()=>{dialog.close(); return refresh();}).catch(error=>notice(error.message));
    };
    modal('新建定时任务',form);
  },'primary'));
  view.replaceChildren(panel,...data.automations.map(item=>{
    const header=element('div',null,'row task-status');
    const actions=element('div',null,'row');
    actions.append(button('立即执行',async()=>{
      const task=await api('/api/automations/run',{id:item.id});
      navigate('chat',task.project,task.agentId);
      await refresh();
    },'quiet-button'));
    if (item.editable!==false) actions.append(button(item.status==='ACTIVE' ? '暂停' : '启用',async()=>{
      await api('/api/automations/toggle',{id:item.id});
      await refresh();
    },'quiet-button'));
    const title=element('div',null,'row');
    title.append(element('strong',item.name),element('span',item.source || '工作台定时','tag'),
      element('span',item.status==='ACTIVE' ? '运行中' : '已暂停','tag'));
    header.append(title,actions);
    return card(header,element('p','周期：'+item.schedule+' · 执行 Agent：'+item.agentName,'muted'),element('p',item.prompt));
  }));
  if (!data.automations.length) view.append(element('p','暂无定时任务','muted'));
}
async function renderFiles() {
  const picker = select([['','全部项目'],...data.projects.map(name=>[name,name])],'');
  const files = await api('/api/files');
  if (page !== 'files') return;
  const list = element('section');
  function draw() {
    const selected = files.filter(file=>!picker.value || file.project===picker.value);
    list.replaceChildren(...selected.map(file=>card(element('h3',file.name),element('p',file.project,'tag'),element('p',file.path,'muted'))));
    if (!selected.length) list.append(element('p','工作间目录暂无文件。','muted'));
  }
  picker.onchange = draw;
  view.replaceChildren(picker,list);
  draw();
}
async function renderSkills() {
  const form=element('form',null,'skill-search');
  const query=field(form,'GitHub 技能搜索',input('search'));
  query.placeholder='输入技能关键词、仓库名或 GitHub 链接';
  const submit=element('button','搜索','primary');
  submit.type='submit';
  form.append(submit);
  const feedback=element('p','','muted');
  feedback.setAttribute('role','status');
  const results=element('section',null,'skill-results');
  const installed=element('section',null,'installed-skills');
  const account=element('div',null,'github-account');
  view.replaceChildren(account,form,feedback,results,installed);
  function showAccount({login}) {
    const action=login ? button('断开',async()=>{
      await api('/api/github/disconnect',{});
      if (account.isConnected) await renderSkills();
    }) : button('登录 GitHub',loginDialog);
    account.replaceChildren(element('span',login?'GitHub · @'+login:'游客模式 · 可直接搜索公开技能','muted'),action);
  }
  function loginDialog() {
    const token=input('github-token','','password');
    token.autocomplete='off';
    token.placeholder='粘贴 GitHub 令牌';
    const link=element('a','前往 GitHub 创建只读令牌 ↗');
    link.href='https://github.com/settings/personal-access-tokens/new';
    link.target='_blank';
    link.rel='noopener noreferrer';
    const status=element('p','','muted');
    let pending=false;
    const cli=button('连接本机已登录的 GitHub CLI',()=>connect('cli'));
    const verify=button('验证并登录',()=>connect('token'),'primary');
    const cancel=button('继续使用游客模式',()=>dialog.close());
    async function connect(source) {
      if(pending) return;
      pending=cli.disabled=verify.disabled=true;
      status.textContent='正在验证 GitHub 账号…';
      const value=source==='token'?token.value:'';
      token.value='';
      try {
        const profile=await api('/api/github/connect',{source,token:value});
        pending=false;
        if(status.isConnected && dialog.open) {showAccount(profile); dialog.close();}
      } catch(e) {status.textContent=e.message;}
      finally {pending=cli.disabled=verify.disabled=false;}
    }
    modal('登录 GitHub',element('p','可选 · 仅本次运行有效，工作台不会将令牌保存到磁盘。'),cli,
      element('p','也可以使用个人访问令牌。仅选择公开仓库，不需要写入权限。请勿输入账号密码。'),link,token,status,verify,cancel);
    dialog.addEventListener('close',()=>{
      token.value='';
      if(pending) api('/api/github/disconnect',{}).then(showAccount).catch(()=>{});
    },{once:true});
  }
  showAccount(await api('/api/github'));
  feedback.addEventListener('github-refresh',()=>api('/api/github').then(showAccount).catch(()=>{}));
  let status=await api('/api/skills');
  if (!form.isConnected) return;

  async function openSkill(skill) {
    const body=element('pre','正在从 GitHub 读取技能说明…','skill-detail');
    const guide=element('a','在 GitHub 查看原文');
    const directory=skill.path==='.' ? [] : skill.path.split('/');
    guide.href='https://github.com/'+skill.repo+'/blob/'+[skill.ref,...directory,'SKILL.md'].map(encodeURIComponent).join('/');
    guide.target='_blank';
    guide.rel='noopener';
    const actions=element('div',null,'row');
    const install=button('安装技能',async()=>{
      install.disabled=true;
      try {
        const result=await api('/api/skills/prepare',skill);
        if (result.warning) {
          modal('检查安装提示',element('pre',result.warning,'skill-detail'),button('确认安装',async()=>{
            await api('/api/skills/confirm',{id:result.id});
            dialog.close();
            status=await api('/api/skills');
            renderInstalled();
          },'primary'));
        } else {
          dialog.close();
          status=await api('/api/skills');
          renderInstalled();
          feedback.textContent='已安装「'+skill.name+'」。Codex 下次可使用该技能。';
        }
      } finally { install.disabled=false; }
    },'primary');
    install.disabled=status.installed.includes(skill.name);
    if (install.disabled) install.textContent='已安装';
    actions.append(guide,install);
    modal(skill.title || skill.name,body,actions);
    try { body.textContent=(await api('/api/skills/detail',skill)).content; }
    catch(error) { body.textContent=error.message; }
  }

  function renderInstalled() {
    installed.replaceChildren(element('h2','已安装'));
    const list=element('div',null,'row');
    if (!status.installed.length) list.append(element('p','暂无已安装技能','muted'));
    for (const name of status.installed) list.append(button(name,async()=>{
      const content=element('pre','正在读取本机技能说明…','skill-detail');
      modal(name,content);
      try { content.textContent=(await api('/api/skills/installed-detail',{name})).content; }
      catch(error) { content.textContent=error.message; }
    },'tag'));
    installed.append(list);
  }

  function show(title,skills,repos=[]) {
    const grid=element('div',null,'grid');
    for (const skill of skills) {
      const item=button('',()=>openSkill(skill),'skill-card');
      item.append(element('strong',skill.title || skill.name),element('small',skill.description || skill.repo,'muted'));
      grid.append(item);
    }
    for (const repo of repos) {
      const entry=button('',async()=>{
        feedback.textContent='正在读取仓库…';
        try {
          const response=await api('/api/skills/repository',repo);
          show(repo.repo,response.skills);
          feedback.textContent=response.truncated ? 'GitHub 只返回了部分目录。' : '';
        } catch(error) { feedback.textContent=error.message; }
      },'skill-card');
      entry.append(element('strong',repo.repo),element('small',repo.description || '查看仓库中的技能','muted'));
      grid.append(entry);
    }
    results.replaceChildren(element('h2',title),grid);
    if (!grid.childElementCount) results.append(element('p','没有找到匹配的 SKILL.md','muted'));
  }

  form.onsubmit=async event=>{
    event.preventDefault();
    if (!query.value.trim()) {show('推荐技能',status.featured);feedback.textContent='';return;}
    feedback.textContent='正在搜索 GitHub…';
    submit.disabled=true;
    try {
      const result=await api('/api/skills/search',{q:query.value});
      show('搜索结果',result.skills,result.repositories);
      feedback.textContent=result.truncated ? 'GitHub 只返回了部分目录。' : '';
    } catch(error) {feedback.textContent=error.message;}
    finally { submit.disabled=false; feedback.dispatchEvent(new Event('github-refresh')); }
  };
  show('推荐技能',status.featured);
  renderInstalled();
}
async function openWeixinBinding() {
  const status = element('p','正在生成二维码…','muted');
  status.setAttribute('role','status');
  const qr = element('img',null,'weixin-qr');
  qr.alt = '微信小助理绑定二维码';
  qr.hidden = true;
  const retry = button('重新生成',openWeixinBinding);
  retry.hidden = true;
  let timer;
  modal('微信扫码绑定', status, qr, retry);
  const stillOpen = () => dialog.open && status.isConnected;
  const closed = () => {
    clearTimeout(timer);
    api('/api/mobile/cancel',{}).catch(() => {});
    if (page === 'mobile') renderMobile().catch(error => notice(error.message));
  };
  dialog.addEventListener('close',closed,{once:true});

  function fail(message) {
    dialog.removeEventListener('close',closed);
    if (!stillOpen()) return;
    status.textContent = message;
    qr.hidden = true;
    retry.hidden = false;
  }

  async function update(state) {
    if (!stillOpen()) return;
    if (state.problem) return fail(state.problem);
    if (state.linking) {
      if (state.downloading) status.textContent = '正在下载并校验微信扫码组件…';
      else if (!state.hasQr) status.textContent = '正在生成二维码…';
      if (state.hasQr && qr.hidden) {
        qr.src = '/api/mobile/qr?attempt=' + Date.now();
        qr.hidden = false;
        status.textContent = '用手机微信扫一扫，在手机上确认绑定。';
      }
      timer = setTimeout(async () => {
        try { await update(await api('/api/mobile')); }
        catch (error) { fail(error.message); }
      }, 650);
      return;
    }
    dialog.removeEventListener('close',closed);
    qr.hidden = true;
    status.textContent = state.bound
      ? '微信已绑定。先给小助理发一条消息，再发送测试提醒。'
      : '扫码尚未完成。';
    retry.hidden = state.bound;
    if (page === 'mobile') await renderMobile();
  }

  try { await update(await api('/api/mobile/bind',{})); }
  catch (error) { fail(error.message); }
}

async function renderMobile() {
  const state = await api('/api/mobile');
  if (page !== 'mobile') return;
  const contents = [
    element('h2',state.bound ? '已绑定微信' : '绑定个人微信'),
    element('p',state.bound && !state.running && !state.codexInstalled
      ? '微信已绑定。安装并登录 Codex CLI 后，重新打开工作台即可启动桥接。'
      : '微信绑定后，可在手机接收任务提醒。','muted')
  ];
  if (!state.legacy) contents.push(button(state.bound ? '重新扫码绑定' : '配置微信',openWeixinBinding,'primary'));
  if (state.bound) {
    contents.push(button(state.notifyEnabled ? '关闭微信提醒' : '启用微信提醒',async()=>{
      await api('/api/mobile/' + (state.notifyEnabled ? 'disable' : 'enable'),{}); await renderMobile();
    }));
    contents.push(button('发送测试提醒',async () => notice((await api('/api/mobile/test',{})).reply)));
  }
  const summary=element('article',null,'card');
  summary.append(element('h2','连接状态'));
  for (const [label,value] of [
    ['cc-connect 程序',state.available ? '已安装' : '未安装'],
    ['后台服务',state.running ? '运行中' : '未运行'],
    ['微信会话（项目：'+state.projectName+'）',state.bound ? '已绑定' : '待扫码激活']
  ]) {
    const row=element('div',null,'row status-row');
    row.append(element('span',label),element('span',value,'muted'));
    summary.append(row);
  }
  summary.append(button('刷新状态', renderMobile, 'quiet-button'));
  view.replaceChildren(summary,card(...contents));
}

function openSettings(tab='agent') {
  const nav=element('div',null,'settings-tabs');
  nav.setAttribute('role','tablist');
  for (const [id,name] of [['agent','Agent 与人格'],['appearance','外观与开场'],['pet','桌面宠物']]) {
    const item=button(name,()=>openSettings(id),'quiet-button');
    item.setAttribute('role','tab');
    item.setAttribute('aria-selected',String(id===tab));
    nav.append(item);
  }
  let content;
  if (tab==='pet') content=renderPetSettings();
  else if (tab==='appearance') content=renderAppearanceSettings();
  else content=agentForm(data.agents.find(agent=>agent.id===agentId));
  modal('工作台设置',nav,content);
  dialog.classList.add('wide-dialog');
}

function renderAppearanceSettings() {
  const form=element('div',null,'appearance-settings');
  const theme=field(form,'主题模式',select([['dark','暗色'],['light','明亮'],['system','跟随系统']],appearance));
  function update(mode,colors) {
    appearance=mode;
    palette=colors;
    localStorage.setItem('theme',appearance);
    localStorage.setItem('themePalette',palette.join(','));
    applyAppearance();
  }
  theme.onchange=()=>{update(theme.value,[]);openSettings('appearance');};
  const choices=element('div',null,'grid theme-presets');
  for (const [id,name,subtitle,bg,side,panel,accent,isLight] of themePresets) {
    const colors=[bg,side,panel,accent];
    const choice=button('',()=>{
      update(isLight?'light':'dark',colors);
      openSettings('appearance');
    },'theme-preset');
    choice.setAttribute('aria-pressed',String(palette.join(',')===colors.join(',')));
    const sample=element('div',null,'theme-sample');
    for (const color of colors) {
      const patch=element('span');
      patch.style.backgroundColor=color;
      sample.append(patch);
    }
    choice.dataset.preset=id;
    choice.append(sample,element('strong',name),element('small',subtitle));
    choices.append(choice);
  }
  form.append(choices,element('h3','自定义背景与强调色'));
  const colors=element('div',null,'row theme-colors');
  const values=paletteFields.map(([variable,label],index)=>{
    const color=field(colors,label,input('theme-color-'+index,
      palette[index] || getComputedStyle(document.documentElement).getPropertyValue(variable).trim(),'color'));
    color.oninput=()=>update(appearance==='system' ? document.documentElement.dataset.theme : appearance,values.map(item=>item.value));
    return color;
  });
  form.append(colors,button('恢复默认',()=>{update('dark',[]);openSettings('appearance');},'quiet-button'));
  const start=field(form,'启动时播放开场动画',input('play-opening','','checkbox'));
  start.checked=localStorage.getItem('skipOpening')!=='true';
  start.onchange=()=>localStorage.setItem('skipOpening',String(!start.checked));
  form.append(button('重播开场动画',()=>{dialog.close();$('#replay-intro').click();},'quiet-button'));
  return form;
}

function renderPetSettings() {
  const form=element('section',null,'pet-settings');
  const enabled = field(form,'启用宠物',input('pet-enabled','','checkbox'));
  enabled.checked = petEnabled;
  enabled.onchange = () => {
    petEnabled = enabled.checked;
    localStorage.setItem('petEnabled',String(petEnabled));
    syncDesktopPet();
    if (page === 'office') { officeScene = undefined; renderOffice(); }
  };
  const petName = field(form,'宠物昵称',input('pet-name',localStorage.getItem('petName') || '小蓝'));
  const petSize = field(form,'宠物大小',input('pet-size',localStorage.getItem('petSize') || '88','range'));
  petSize.min = '50';
  petSize.max = '122';
  const petBubble = field(form,'显示状态气泡',input('pet-bubble','','checkbox'));
  petBubble.checked = localStorage.getItem('petBubble') !== 'false';
  const petText = field(form,'状态气泡文字',input('pet-text',localStorage.getItem('petBubbleText') || ''));
  petName.maxLength = 22;
  petText.maxLength = 65;
  for (const [control,key] of [[petName,'petName'],[petSize,'petSize'],[petBubble,'petBubble'],[petText,'petBubbleText']]) {
    control.onchange = () => {
      localStorage.setItem(key,control.type==='checkbox' ? String(control.checked) : control.value);
      syncDesktopPet();
    };
  }
  const alerts = field(form,'桌面任务通知',input('alerts','','checkbox'));
  alerts.checked = alertsEnabled;
  alerts.onchange = async () => {
    if (alerts.checked && typeof Notification !== 'undefined' && Notification.permission === 'default') await Notification.requestPermission();
    alertsEnabled = alerts.checked;
    localStorage.setItem('alertsEnabled',String(alertsEnabled));
  };
  const list = element('div',null,'row pet-grid');
  for (const [id,label] of animals) {
    const item = button(label,()=>{
      pet = id;
      localStorage.setItem('pet',id);
      syncDesktopPet();
      if (page === 'office') { officeScene = undefined; renderOffice(); }
      openSettings('pet');
    }, id === pet ? 'primary' : '');
    const image = element('img');
    image.src = 'assets/ZodiacPet-'+id+'-idle.png';
    image.alt = '';
    item.prepend(image);
    list.append(item);
  }
  form.append(list);
  return form;
}
const renderers = { chat:renderChat,office:renderOffice,agents:renderAgents,schedule:renderSchedule,files:renderFiles,skills:renderSkills,mobile:renderMobile };
function navigate(next, room = '总控', targetAgent = 'brain', roomId = '', threadId = '') {
  page = next;
  project = room;
  projectId = roomId;
  selectedThread = threadId;
  closeContextMenu();
  if (next === 'chat') agentId = targetAgent;
  const member = data.agents.find(agent => agent.id === agentId);
  $('#window-title').textContent = page === 'chat' ? member?.name || 'Lankou-工作台' : titles[page][0];
  $('#page-title').textContent = page === 'chat' ? project !== '总控' ? project : agentId === 'brain' ? '大脑 · 总控' : '直接对话（未选项目）' : titles[page][0];
  $('#page-title').parentElement.hidden = page === 'office';
  view.parentElement.classList.toggle('office-page', page === 'office');
  $('#page-subtitle').textContent = page === 'chat' ? data.agents.length ? '本地服务已连接' : '正在连接本地服务…' : titles[page][1];
  $('#context-settings').hidden = page !== 'chat' || agentId !== 'brain';
  $('#workflow').hidden = page !== 'chat' || agentId !== 'brain';
  view.parentElement.dataset.page = page;

  view.replaceChildren();
  notice('');
  refreshNavigation();
  Promise.resolve(renderers[page]()).catch(error=>notice(error.message));
}
async function refresh() {
  try {
    const snapshot = await api('/api/state');
    if (page === 'chat') $('#page-subtitle').textContent = '本地服务已连接';
    const changes = previousStates && snapshot.tasks.filter(t => states.has(t.status) && previousStates.get(t.id) !== t.status);
    previousStates = new Map(snapshot.tasks.map(t => [t.id,t.status]));
    if (changes?.length) {
      const last = changes.at(-1);
      window.workbenchPet?.task({id:last.id,title:last.agent+' · '+last.status,summary:last.project});
    }
    if (alertsEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted' && changes?.length) {
      const last = changes.at(-1);
      new Notification(last.agent + ' · ' + last.status,{body:last.project});
    }
    data = snapshot;
    for (const composer of document.querySelectorAll('.native-composer')) composer.dispatchEvent(new Event('composer-refresh'));
    if (!data.agents.some(agent => agent.id === agentId)) agentId = 'brain';
    refreshNavigation();
    if (page === 'chat' && !$('.tasks')) renderChat();
    const signature = JSON.stringify([data.agents,data.tasks,data.automations,data.catalogs]);
    if (signature !== previousView) {
      previousView = signature;
      if (page === 'chat') renderTasks();
      if (['office','agents','schedule'].includes(page)) renderers[page]();
    }
  } catch (error) { $('#page-subtitle').textContent = '本地服务连接中断'; notice(error.message); }
}
$('#dialog-close').onclick = () => dialog.close();
$('#settings').onclick = () => openSettings();
document.addEventListener('keydown',event=>{
  if ((event.ctrlKey || event.metaKey) && event.key===',') {
    event.preventDefault();
    openSettings();
  }
});
$('#toggle-right').onclick = () => $('#open-files').click();
$('#context-settings').onclick = () => {
  const agent = data.agents.find(member => member.id === agentId);
  if (agent) editor(agent);
};
$('#toggle-sidebar').onclick = () => {
  document.body.classList.toggle('sidebar-hidden');
  $('#toggle-sidebar').setAttribute('aria-expanded',String(!document.body.classList.contains('sidebar-hidden')));
};
$('#quick-add-agent').onclick = openAgentMarket;
$('#replay-intro').onclick = () => {
  $('#intro-film').src = 'assets/intro.html';
  $('#intro').hidden = false;
};
$('#open-files').onclick = async () => {
  const panel = $('#file-panel');
  if (!panel.hidden) { $('#close-files').click(); return; }
  panel.hidden = false;
  document.body.classList.add('show-files');
  try {
    const files = await api('/api/files');
    const inputSearch = input('search');
    inputSearch.placeholder = '搜索文件名、项目或 Agent…';
    const filter = select([['all','全部'],...data.agents.filter(agent=>agent.id!=='brain').map(agent=>[agent.id,agent.name])],'all');
    filter.setAttribute('aria-label','按员工筛选产出文件');
    const list = element('div',null,'file-list');
    function draw() {
      const query = inputSearch.value.toLowerCase().trim();
      const matches = files.filter(file => (filter.value === 'all' || file.agentId === filter.value) &&
        (file.name+' '+file.project+' '+file.agentName).toLowerCase().includes(query));
      $('#file-count').textContent = matches.length;
      list.replaceChildren(...matches.slice(0,60).map(file => {
        const open = reveal => api('/api/files/open',{path:file.path,reveal});
        const entry = button('',()=>open(false),'file-row');
        const desc = element('span',null,'row');
        desc.append(element('small',file.agentName,'tag'),element('small',file.project,'muted'));
        entry.append(element('strong',file.name),desc);
        entry.title = file.name;
        withContextMenu(entry,()=>[
          ['打开文件',()=>open(false)],
          ['在文件夹中显示',()=>open(true)],
          ['复制路径',()=>navigator.clipboard.writeText(file.path)]
        ]);
        return entry;
      }));
      if (!matches.length) list.append(element('p','暂无匹配的产出文件','muted'));
    }
    inputSearch.oninput = filter.onchange = draw;
    $('#file-content').replaceChildren(inputSearch,filter,list);
    draw();
  } catch(error) { notice(error.message); }
};
$('#close-files').onclick = () => {
  $('#file-panel').hidden = true;
  document.body.classList.remove('show-files');
};
window.addEventListener('message',event => {
  if (event.source === $('#intro-film').contentWindow && event.data === 'enter') $('#intro').hidden = true;
});
$('#enter').onclick = () => { $('#intro').hidden = true; };
applyAppearance();
syncDesktopPet();
if (localStorage.getItem('skipOpening')==='true') $('#intro').hidden=true;
if (navigator.windowControlsOverlay?.visible) document.body.classList.add('native-window-overlay');
navigator.windowControlsOverlay?.addEventListener('geometrychange', event => {
  document.body.classList.toggle('native-window-overlay',event.visible);
});
for (const item of document.querySelectorAll('nav [data-page]')) item.onclick = () => navigate(item.dataset.page);
$('#add-project').onclick = () => {
  const form = element('form');
  const name = field(form, '工作间名称',input('name'));
  name.required = true;
  const save = element('button','创建','primary');
  save.type = 'submit';
  form.append(save);
  form.onsubmit = async event => {
    event.preventDefault();
    try {
      await api('/api/projects',{name:name.value});
      dialog.close();
      await refresh();
      navigate('chat',name.value.trim(),agentId,'workbench:' + name.value.trim());
    } catch (error) { notice(error.message); }
  };
  modal('新建工作间',form);
};
async function firstRun() {
  const config=await api('/api/setup');
  if(!config.complete) {
    const panel=element('dialog',null,'first-run');
    panel.id='setup';
    panel.oncancel=e=>e.preventDefault();
    document.body.append(panel);
    const room=input('workspace','');
    room.placeholder='例如：我的第一个项目';
    room.maxLength=40;
    const cli=input('cli','','checkbox'), team=input('team','','checkbox'), history=input('history','','checkbox');
    const option=(control,text)=>{const label=element('label');label.append(control,document.createTextNode(text));return label;};
    const steps=[
      ['创建工作间','工作间保存在本机。请填写一个新项目名称，已有工作台的配置不会被覆盖。',room],
      ['连接大脑',config.cliAvailable?'已找到 Codex CLI。勾选后使用本机已登录的账号。也可以稍后右键大脑，在设置中配置 API。':'未找到 Codex CLI。进入后右键大脑配置 API，或安装并登录 CLI 后在设置中连接。',option(cli,'使用本机 Codex 和员工 CLI')],
      ['组建团队','默认只创建大脑。员工可在侧栏单独添加，API 密钥需要自己填写。',option(team,'加入五个标准员工模板'),option(history,'同步本机 Agent 项目、会话摘要和外部定时任务')],
      ['开始使用','请先右键大脑打开设置，检查模型连接。需要手机通知时，打开「小助理」→「配置微信」并扫码。未绑定前不会发送消息。']
    ];
    cli.disabled=!config.cliAvailable;
    await new Promise(resolve=>{
      let i=0;
      function draw(){
        const [title,help,...fields]=steps[i];
        const error=element('p','','setup-error');
        const actions=element('footer');
        const next=button(i===3?'进入工作台':'下一步',async()=>{
          if(!room.value.trim()){error.textContent='请先填写工作间名称';room.focus();return;}
          if(i<3){i++;draw();return;}
          next.disabled=true;
          try{
            await api('/api/setup',{name:room.value,cli:cli.checked,history:history.checked,team:team.checked});
            panel.close();panel.remove();resolve();
          }catch(e){error.textContent=e.message;next.disabled=false;}
        },'primary');
        if(i) actions.append(button('上一步',()=>{i--;draw();}));
        actions.append(next);
        panel.replaceChildren(element('small','LANKOU  /  初始设置     '+(i+1)+' / 4'),element('h1',title),element('p',help),...fields,error,actions);
        if(!panel.open)panel.showModal();
        if(!i)room.focus();
      }
      draw();
    });
  }
  navigate('chat');
  await refresh();
  setInterval(refresh,2400);
}
firstRun().catch(e=>notice(e.message));
