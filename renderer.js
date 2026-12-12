'use strict';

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
  mobile: ['微信小助理', '通过已绑定的 cc-connect 项目接收任务提醒']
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
let data = { agents: [], tasks: [], projects: [], automations: [] };
let page = 'chat';
let project = '总控';
let previousStates;
let previousView;
let agentId = 'brain';
let pet = localStorage.getItem('pet') || 'dog';
let petEnabled = localStorage.getItem('petEnabled') !== 'false';
let alertsEnabled = localStorage.getItem('alertsEnabled') === 'true';
let appearance = localStorage.getItem('theme') || 'dark';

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
function refreshNavigation() {
  for (const item of document.querySelectorAll('[data-page]')) {
    item.classList.toggle('active', item.dataset.page === page && (page !== 'chat' || project === '总控'));
  }
  const names = data.projects;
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
      item.oncontextmenu = event => { event.preventDefault(); editor(agent); };
      return item;
    }));
  }
  const signature = JSON.stringify([names, page, project]);
  if ($('#projects').dataset.signature === signature) return;
  $('#projects').dataset.signature = signature;
  $('#projects').replaceChildren(...names.map(name =>
    button('▱  ' + name, () => navigate('chat', name, agentId), name === project && page === 'chat' ? 'active' : '')
  ));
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
      steps.append(element('span',item,'tag'));
    }
  }
  const form = element('form');
  const picker = field(form, '发送给', select(data.agents.map(a => [a.id, a.name + (a.ready ? '' : '（待配置）')]), agentId));
  picker.onchange = () => { agentId = picker.value; };
  const prompt = field(form, '任务指令', multiline());
  prompt.required = true;
  prompt.placeholder = '告诉大脑你要完成什么…';
  const controls = element('div', null, 'row');
  const send = element('button','发送','primary');
  send.type = 'submit';
  controls.append(send);
  if (project !== '总控') controls.append(button('移出工作台', () => modal('移出工作间', element('p','此操作会从导航移除项目，文件夹和历史任务仍会保留。'), button('移出工作间', async () => {
    await api('/api/projects/delete', {name:project});
    dialog.close();
    await refresh();
    navigate('chat');
  }))));
  form.append(controls);
  form.onsubmit = async event => {
    event.preventDefault();
    if (!prompt.value.trim()) return;
    send.disabled = true;
    try {
      await api('/api/tasks', { prompt:prompt.value, project, agentId:picker.value });
      prompt.value = '';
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
  const visible = new Set();
  const filtered = data.tasks.filter(task => {
    if (project !== '总控' && task.project !== project) return false;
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
  if (!filtered.length) list.append(element('p','开始对话','muted'));
  if (atBottom) list.scrollTop = list.scrollHeight;

}
function renderOffice() {
  const scene = element('div', null, 'office');
  const map = element('img');
  Object.assign(map,{ src:'assets/PixelOffice.png', alt:'带有办公室、工位、会议室和休息区的像素场景', className:'map'});
  scene.append(map);
  const coords = [[27,19],[61,18],[72,18],[84,18],[61,32],[72,32],[84,32]];
  const styles = ['Cast0','Cast1','Cast2','Cast3'];
  for (const [index, worker] of data.agents.slice(0,coords.length).entries()) {
    const task = data.tasks.slice().reverse().find(item => item.agentId === worker.id);
    const busy = task && ['运行中','排队中'].includes(task.status);
    const actor = button('', () => task ? focusTask(task) : modal(worker.name, element('p', '暂无任务。')), 'actor' + (busy ? ' busy' : ''));
    if (!busy && index > 0) {
      actor.classList.add('roamer');
      actor.style.animationDelay = '-' + (index * 7) + 's';
      actor.style.setProperty('--station-x',coords[index][0] + '%');
      actor.style.setProperty('--station-y',coords[index][1] + '%');
    }
    actor.style.left = coords[index][0] + '%';
    actor.style.top = coords[index][1] + '%';
    actor.setAttribute('aria-label', worker.name + ' ' + (busy ? task.status : '空闲'));
    const pic = element('img');
    pic.src = 'assets/OfficeSprite-' + styles[index % styles.length] + '-0.png';
    pic.alt = '';
    actor.append(pic);
    if (busy) actor.append(element('small','✉ ' + worker.name));
    if (!busy && index > 0) {
      for (let step = 1; step < 4; step++) {
        const frame = element('img');
        frame.className = 'walk-frame walk-' + step;
        frame.alt = '';
        frame.src = 'assets/OfficeSprite-' + styles[index % styles.length] + '-' + step + '.png';
        actor.append(frame);
      }
    }
    scene.append(actor);
  }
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
  const header = element('div',null,'row task-status');
  const legend = element('span','● 工作中　● 排队中','muted');
  const activity = button('办公室动态',()=>modal('办公室动态',...data.tasks.slice(-8).reverse().map(item =>
    card(element('h3',item.agent + ' · ' + item.status),element('p',item.prompt),button('查看任务',()=>focusTask(item)))
  )));
  header.append(legend, activity);
  const mapCard=card(scene);
  mapCard.classList.add('office-card');
  view.replaceChildren(header,mapCard);
  if (data.agents.length > coords.length) view.append(element('p','其余员工的进度可在对话中心查看。','muted'));
}
function editor(existing) {
  const form = element('form');
  const defaultProvider = Object.entries(providers).find(([,p]) =>
    (p.endpoint && p.endpoint === existing?.endpoint) || (p.cli && p.cli === existing?.kind)
  )?.[0] || 'custom';
  const provider = field(form,'厂商',select(Object.entries(providers).map(([id,p])=>[id,p.label]),defaultProvider));
  const kind = field(form, '接入方式', select([['api','API'],['cli','本机 CLI']],existing && existing.kind !== 'api' ? 'cli' : 'api'));
  const name = field(form,'显示名称',input('name',existing?.name));
  const model = field(form,'模型 ID',input('model',existing?.model));
  const endpoint = field(form,'Chat Completions 接口地址',input('endpoint',existing?.endpoint,'url'));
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
  if (existing && existing.id !== 'brain') actions.append(button('移除 Agent', () => modal('移除 ' + existing.name, element('p','历史任务会保留。'), button('确认移除',async () => {
    await api('/api/agents/delete',{id:existing.id}); dialog.close(); await refresh();
  }))));
  form.append(reply,actions);
  modal(existing ? '编辑 ' + existing.name : '添加 Agent',form);
}
function renderAgents() {
  const grid = element('div', null, 'grid');
  for (const agent of data.agents) {
    grid.append(card(element('h2',agent.name),element('p',agent.ready ? '已填写接入配置' : '待配置','tag'),
      element('p',agent.duties || '尚未填写职责。','muted'),button('编辑接入与职责',()=>editor(agent))));
  }
  view.replaceChildren(button('＋ 添加 Agent',()=>editor(), 'primary full'),grid);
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
function renderSkills() {
  const form = element('form');
  const query = field(form,'搜索主题',input('search'));
  query.placeholder = '例如：设计审查、项目复盘';
  const submit = element('button','在 GitHub 搜索','primary');
  submit.type = 'submit';
  form.append(submit);
  form.onsubmit = event => {
    event.preventDefault();
    const url = new URL('https://github.com/search');
    url.searchParams.set('q','filename:SKILL.md ' + query.value.trim());
    url.searchParams.set('type','code');
    window.open(url.href,'_blank','noopener');
  };
  view.replaceChildren(form,card(element('p','可在 GitHub 打开技能说明。若要启用，请按所用 Agent 的技能安装方式配置。','muted')));
}
async function renderMobile() {
  const state = await api('/api/mobile');
  if (page !== 'mobile') return;
  const guide = element('a','cc-connect 配置说明');
  guide.href = 'https://github.com/chenhg5/cc-connect';
  guide.target = '_blank';
  guide.rel = 'noopener';
  const status = state.configured ? (state.session ? '找到桥接会话' : '桥接会话未就绪') : '尚未配置桥接程序';
  const contents = [element('h2',status),element('p',state.projectName || '可由使用者配置已绑定的 cc-connect 项目。','muted'),guide];
  if (state.configured) contents.push(button(state.notifyEnabled ? '关闭微信提醒' : '启用微信提醒',async()=>{
    await api('/api/mobile/' + (state.notifyEnabled ? 'disable' : 'enable'),{}); await renderMobile();
  }));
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
  const enabled = field(form,'显示办公室宠物',input('pet-enabled','','checkbox'));
  enabled.checked = petEnabled;
  enabled.onchange = () => {
    petEnabled = enabled.checked;
    localStorage.setItem('petEnabled',String(petEnabled));
    if (page === 'office') renderOffice();
  };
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
      if (page === 'office') renderOffice();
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
function navigate(next, room = '总控', targetAgent = 'brain') {
  page = next;
  project = room;
  if (next === 'chat') agentId = targetAgent;
  const member = data.agents.find(agent => agent.id === agentId);
  $('#window-title').textContent = page === 'chat' ? member?.name || 'Lankou-工作台' : titles[page][0];
  $('#page-title').textContent = page === 'chat' ? project !== '总控' ? project : agentId === 'brain' ? '大脑 · 总控' : '直接对话' : titles[page][0];
  $('#page-subtitle').textContent = page === 'chat' ? data.agents.length ? '本地服务已连接' : '正在连接本地服务…' : titles[page][1];
  $('#context-settings').hidden = page !== 'chat';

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
    if (alertsEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted' && changes?.length) {
      const last = changes.at(-1);
      new Notification(last.agent + ' · ' + last.status,{body:last.project});
    }
    data = snapshot;
    if (!data.agents.some(agent => agent.id === agentId)) agentId = 'brain';
    refreshNavigation();
    if (page === 'chat') {
      if (!$('.tasks') || !$('form select')?.options.length) renderChat();
      else {
        const picker = $('form select');
        const choices = data.agents.map(a => [a.id,a.name+(a.ready ? '' : '（待配置）')]);
        const signature = JSON.stringify(choices);
        if (picker.dataset.signature !== signature) {
          const replacement = select(choices, agentId);
          const selection = replacement.value;
          picker.replaceChildren(...replacement.options);
          picker.value = selection;
          picker.dataset.signature = signature;
        }
      }
    }
    const signature = JSON.stringify([data.agents,data.tasks,data.automations]);
    if (signature !== previousView) {
      previousView = signature;
      if (page === 'chat') renderTasks();
      if (['office','agents','schedule'].includes(page)) renderers[page]();
    }
  } catch (error) { $('#page-subtitle').textContent = '本地服务连接中断'; notice(error.message); }
}
$('#dialog-close').onclick = () => dialog.close();
$('#settings').onclick = () => modal('设置',button('Agent 与人格',()=>navigate('agents')),button('桌面宠物与主题',renderSettings));
$('#context-settings').onclick = () => {
  const agent = data.agents.find(member => member.id === agentId);
  if (agent) editor(agent);
};
$('#toggle-sidebar').onclick = () => document.body.classList.toggle('sidebar-hidden');
$('#quick-add-agent').onclick = () => editor();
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
    inputSearch.placeholder = '搜索文件名或项目';
    const list = element('div');
    function draw() {
      const matches = files.filter(file => (file.name + ' ' + file.project).toLowerCase().includes(inputSearch.value.toLowerCase()));
      list.replaceChildren(...matches.slice(0,30).map(file => card(element('strong',file.name),element('p',file.project,'muted'))));
      if (!matches.length) list.append(element('p','暂无产出文件。','muted'));
    }
    inputSearch.oninput = draw;
    $('#file-content').replaceChildren(inputSearch,list);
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
      navigate('chat',name.value.trim());
    } catch (error) { notice(error.message); }
  };
  modal('新建工作间',form);
};
navigate('chat');
refresh();
setInterval(refresh,2400);
