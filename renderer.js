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
  custom: { label:'自定义' },
  openai: { label:'OpenAI / Codex', endpoint:'https://api.openai.com/v1/chat/completions', cli:'codex' },
  anthropic: { label:'Claude Code', cli:'claude-cli' },
  gemini: { label:'Google Gemini', endpoint:'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', cli:'gemini-cli' },
  antigravity: { label:'Google Antigravity', cli:'agy' },
  doubao: { label:'豆包', endpoint:'https://ark.cn-beijing.volces.com/api/v3/chat/completions', cli:'doubao-cli' },
  workbuddy: { label:'WorkBuddy Code', cli:'codebuddy' },
  deepseek: { label:'DeepSeek', endpoint:'https://api.deepseek.com/v1/chat/completions' },
  qwen: { label:'通义千问', endpoint:'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions' }
};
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
let petEnabled = localStorage.getItem('petEnabled') !== 'false';
let alertsEnabled = localStorage.getItem('alertsEnabled') === 'true';
let appearance = localStorage.getItem('theme') || 'dark';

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
  for (const item of document.querySelectorAll('[data-page]')) {
    item.classList.toggle('active', item.dataset.page === page && (page !== 'chat' || project === '总控'));
  }
  const rooms = data.catalogs?.[agentId] || [];
  const schedule = $('#schedule-count');
  schedule.textContent = data.automations.length;
  schedule.hidden = !data.automations.length;
  const ordered = data.agents.slice().sort((a,b) => a.id === 'brain' ? -1 : b.id === 'brain' ? 1 : 0);
  const agentSignature = JSON.stringify([ordered,agentId,page]);
  if ($('#agents-nav').dataset.signature !== agentSignature) {
    $('#agents-nav').dataset.signature = agentSignature;
    $('#agents-nav').replaceChildren(...ordered.map(agent => {
      const item = button('', () => navigate('chat','总控',agent.id),
        page === 'chat' && agentId === agent.id ? 'active' : '');
      const icon = element('img');
      const known = { brain:'LankouLogo.png',chatgpt:'logos/chatgpt.png',gemini:'logos/gemini.png',workbuddy:'logos/workbuddy.png',doubao:'logos/doubao.png' };
      icon.src = 'assets/' + (known[agent.id === 'brain' ? 'brain' : agent.logo] || 'LankouLogo.png');
      icon.alt = '';
      icon.className = 'agent-logo';
      const name = element('span',agent.id === 'brain' ? '大脑 · 总控' : agent.name,'agent-name');
      item.append(icon,name,element('span',null,'agent-dot'+(agent.ready ? ' ready' : '')));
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
  const form = element('form');
  const agent = data.agents.find(item => item.id === agentId);
  const room = currentProject();
  const header = element('div',null,'row task-status composer-head');
  header.append(element('strong', agentId === 'brain' ? '发送给大脑' : '发送给 ' + (agent?.name || 'Agent')));
  const model = input('model','');
  model.placeholder = agent?.model || '账号默认';
  const effort = select([['','中等'],['minimal','最低'],['low','低'],['medium','中等'],['high','高'],['xhigh','最高']],'');
  const settings = element('details',null,'composer-model');
  settings.append(element('summary','ϟ  ' + (agent?.model || '账号默认') + '　中等'),element('label','本次使用的模型 ID'),model,element('label','推理强度'),effort);
  header.append(settings);
  form.append(header);
  const prompt = multiline();
  prompt.required = true;
  prompt.setAttribute('aria-label','任务指令');
  prompt.placeholder = agentId === 'brain' ? '告诉大脑你要完成什么…' : '给当前 Agent 发一条指令…';
  const controls = element('div', null, 'row composer-entry');
  const send = element('button','↑ 发送','primary');
  send.type = 'submit';
  send.disabled = Boolean(room && !room.path);
  controls.append(prompt,send);
  form.append(controls);
  form.onsubmit = async event => {
    event.preventDefault();
    if (!prompt.value.trim()) return;
    send.disabled = true;
    try {
      const task = await api('/api/tasks', { prompt:prompt.value, project, projectId:projectId || undefined, threadId:selectedThread || undefined, agentId, model:model.value.trim() || undefined, effort:effort.value || undefined });
      prompt.value = '';
      if (selectedThread) selectedThread = task.id;
      notice('任务已提交');
      await refresh();
    } catch (error) { notice(error.message); }
    finally { send.disabled = false; }
  };
  prompt.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !send.disabled) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  layout.append(steps,element('div',null,'tasks'),form);
  view.replaceChildren(layout);
  renderTasks();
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
  const atBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 70;
  list.replaceChildren(...filtered.map(task => {
    const heading = element('div', null, 'row');
    heading.append(element('strong', task.project + ' · ' + task.agent), element('span', task.status, 'tag'),
      button('查看详情', () => focusTask(task)));
    const item = element('article',null,'dialogue');
    if (!task.parent) item.append(element('p',task.prompt,'prompt'));
    item.append(heading,element('p',task.result || task.progress || task.prompt,'answer'));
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
    officePanel.append(element('p', selected.prompt), element('span', selected.status,'tag'),
      element('p', selected.result || selected.progress,'answer'), button('查看完整记录', () => focusTask(selected)));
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
  const recent = data.tasks.filter(task => task.agentId === 'brain').slice(-3);
  const previousScroll = officeRecent.scrollTop;
  officeRecent.replaceChildren(...recent.map(task => {
    const entry = element('div', null, 'office-recent-entry');
    entry.append(element('p',task.prompt,'prompt'),element('p',task.result || task.progress || task.status,'answer'));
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
  const form = element('form');
  const prompt = multiline();
  prompt.placeholder = '向大脑下达指令…';
  const send = element('button','发送','primary');
  send.type = 'submit';
  field(form,'发送给大脑',prompt);
  form.append(send);
  form.onsubmit = async event => {
    event.preventDefault();
    if (!prompt.value.trim() || send.disabled) return;
    send.disabled = true;
    try {
      await api('/api/tasks',{agentId:'brain',project:'总控',prompt:prompt.value});
      prompt.value = '';
      await refresh();
    } catch (error) { notice(error.message); }
    finally { send.disabled = false; }
  };
  prompt.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  };
  wrap.append(heading,officeRecent,form);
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
  const grid=element('div',null,'grid agent-market');
  const vendorCards=[
    ['openai','OpenAI / Codex','chatgpt'],['antigravity','Google Antigravity','gemini'],
    ['workbuddy','WorkBuddy Code','workbuddy'],['gemini','Gemini','gemini'],
    ['doubao','豆包','doubao'],['anthropic','Anthropic / Claude Code',null],
    ['deepseek','DeepSeek',null],['qwen','通义千问',null],['custom','自定义添加',null]
  ];
  for (const [id,title,logo] of vendorCards) {
    const item=button('',()=>editor(undefined,id),'vendor');
    const icon=element('img');
    icon.src=logo ? 'assets/logos/'+logo+'.png' : 'assets/LankouLogo.png';
    icon.alt='';
    item.append(icon,element('strong',title));
    grid.append(item);
  }
  modal('添加 Agent',grid);
}

function editor(existing, chosenProvider) {
  const form = element('form');
  const defaultProvider = chosenProvider || Object.entries(providers).find(([,p]) =>
    (p.endpoint && p.endpoint === existing?.endpoint) || (p.cli && p.cli === existing?.kind)
  )?.[0] || 'custom';
  const provider = field(form,'厂商',select(Object.entries(providers).map(([id,p])=>[id,p.label]),defaultProvider));
  const kind = field(form, '接入方式', select([['api','API'],['cli','本机 CLI']],
    (existing && existing.kind !== 'api') || (chosenProvider && !providers[defaultProvider].endpoint && providers[defaultProvider].cli) ? 'cli' : 'api'));
  const name = field(form,'显示名称',input('name',existing?.name || (chosenProvider && chosenProvider !== 'custom' ? providers[defaultProvider].label : '')));
  const model = field(form,'模型 ID',input('model',existing?.model));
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
  const persona = field(form,'人格',multiline(existing?.persona));
  const duties = field(form,'职责',multiline(existing?.duties));
  const delivery = field(form,'交付要求',multiline(existing?.delivery));
  const workflow = existing?.id === 'brain' ? field(form,'业务流程',multiline(existing.workflow)) : null;
  const routing = existing?.id === 'brain' ? field(form,'派单规则',multiline(existing.routing)) : null;
  const reply = element('p',null,'muted');
  reply.setAttribute('role','status');
  const payload = () => ({
    id:existing?.id, kind:kind.value === 'api' ? 'api' :
      existing?.id === 'brain' ? 'brain' : (providers[provider.value].cli || (provider.value === defaultProvider && existing?.kind !== 'api' ? existing?.kind : null) || 'cli'),
    endpoint:endpoint.value, executable:cliPath.value, name:name.value, model:model.value,
    apiKey:key.value, persona:persona.value, duties:duties.value, delivery:delivery.value,
    workflow:workflow?.value, routing:routing?.value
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
  const submit = element('button','保存','primary');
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
  form.append(reply,actions);
  modal(existing ? existing.name + ' · 连接与人格设置' : (chosenProvider ? providers[chosenProvider].label + ' · 添加 Agent' : '添加 Agent'),form);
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
  const panel = element('div',null,'row full');
  panel.append(button('＋ 新建定时任务',() => {
    const form = element('form');
    const name = field(form,'名称',input('name'));
    const time = field(form,'每天运行时间',input('time','09:00','time'));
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
  view.replaceChildren(panel,...data.automations.map(item => card(
    element('h2', item.name),
    element('p', item.schedule + ' · ' + (item.status === 'ACTIVE' ? '已启用' : '已暂停'),'muted'),
    button(item.status === 'ACTIVE' ? '暂停' : '启用', async()=>{await api('/api/automations/toggle',{id:item.id}); await refresh();}),
    button('立即执行', async()=>{await api('/api/automations/run',{id:item.id}); notice('已提交定时任务'); await refresh();})
  )));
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
  view.replaceChildren(form,feedback,results,installed);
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
    finally { submit.disabled=false; }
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
  view.replaceChildren(card(...contents));
}

function renderSettings() {
  const form = element('div',null,'card');
  const theme = field(form,'主题',select([['dark','深色'],['light','浅色']],appearance));
  theme.onchange = () => {
    appearance = theme.value;
    localStorage.setItem('theme',appearance);
    document.documentElement.dataset.theme = appearance;
  };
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
      renderSettings();
    }, id === pet ? 'primary' : '');
    const image = element('img');
    image.src = 'assets/ZodiacPet-'+id+'-idle.png';
    image.alt = '';
    item.prepend(image);
    list.append(item);
  }
  modal('外观与宠物',form,list);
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
$('#settings').onclick = () => modal('工作台设置',button('Agent 与人格',()=>editor(data.agents.find(agent=>agent.id===agentId))),
  button('外观与开场',renderSettings),button('桌面宠物',renderSettings));
$('#toggle-right').onclick = () => $('#open-files').click();
$('#context-settings').onclick = () => {
  const agent = data.agents.find(member => member.id === agentId);
  if (agent) editor(agent);
};
$('#toggle-sidebar').onclick = () => document.body.classList.toggle('sidebar-hidden');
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
document.documentElement.dataset.theme = appearance;
syncDesktopPet();
if (navigator.windowControlsOverlay?.visible) document.body.classList.add('native-window-overlay');
navigator.windowControlsOverlay?.addEventListener('geometrychange', event => {
  document.body.classList.toggle('native-window-overlay',event.visible);
});
for (const item of document.querySelectorAll('[data-page]')) item.onclick = () => navigate(item.dataset.page);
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
navigate('chat');
refresh();
setInterval(refresh,2400);
