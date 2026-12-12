import { spawn } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { setTimeout as schedule, clearTimeout } from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';

const check = async (fn, description, timeout=10000) => {
  const until = Date.now()+timeout;
  while(Date.now()<until) {
    const value=await fn();
    if(value) return value;
    await sleep(140);
  }
  throw Error('Timed out: ' + description);
};
const root=await mkdtemp(join(tmpdir(),'lankou-parity-ui-'));
const codexProfile=join(root,'.codex');
const nativeFolder=join(root,'验收原生项目');
await mkdir(codexProfile);
await mkdir(nativeFolder);
const history=new DatabaseSync(join(codexProfile,'state_5.sqlite'));
history.exec('CREATE TABLE threads (id TEXT, cwd TEXT, title TEXT, updated_at INTEGER)');
history.prepare('INSERT INTO threads VALUES (?,?,?,?)').run('local-test',nativeFolder,'验收原生会话',1700000000);
history.close();
let workerId;
const workerTimers = new Set();
const mock=createServer(async (req,res)=>{
  let body='';
  for await (const chunk of req) body+=chunk;
  const {model}=JSON.parse(body);
  if(model==='worker') await new Promise(resolve => {
    const timer = schedule(() => { workerTimers.delete(timer); resolve(); }, 90000);
    workerTimers.add(timer);
  });
  res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(model==='brain'
    ?{reply:'已派单',jobs:[{project:'演示',agentId:workerId,prompt:'验收办公室派单'}]}
    :{reply:'验收结束',jobs:[]})}}]}));
});
mock.listen(0,'127.0.0.1');
await once(mock,'listening');
const executable = process.env.WORKBENCH_TEST_EXE || './node_modules/.bin/electron';
const args = [
  '--user-data-dir='+root, '--remote-debugging-port=0', '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'
];
if (!process.env.WORKBENCH_TEST_EXE) args.unshift('.');
const env = { ...process.env, WORKBENCH_WEIXIN_PROJECT:'', WORKBENCH_NATIVE_HOME:root };
if (process.platform !== 'win32' && !env.WORKBENCH_CC_CONNECT) env.WORKBENCH_CC_CONNECT=join(homedir(),'.local/bin/cc-connect');
const electron=spawn(executable,args,{ stdio:['ignore','ignore','pipe'],env });
let ws;
try {
  let port;
  electron.stderr.on('data',bytes=>{port ||= String(bytes).match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1];});
  port = await check(async () => port ||
    (await readFile(join(root,'DevToolsActivePort'),'utf8').catch(() => '')).split(/\r?\n/)[0], 'DevTools port',25000);
  const tab=await check(async()=>{
    const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    return tabs.find(t=>t.type==='page' && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(t.url));
  },'workbench window',25000);
  ws=new WebSocket(tab.webSocketDebuggerUrl);
  await once(ws,'open');
  let id=0;
  const pending=new Map();
  ws.onmessage=({data})=>{
    const result=JSON.parse(data);
    pending.get(result.id)?.(result);
    pending.delete(result.id);
  };
  const command=(method,params)=>new Promise((resolve,reject)=>{
    const request=++id;
    pending.set(request,result=>{
      if (result.error || result.result?.exceptionDetails) reject(Error(JSON.stringify(result)));
      else resolve(result.result);
    });
    ws.send(JSON.stringify({id:request,method,params}));
  });
  const evaluate=async expression => (await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true}))
    .result.value;
  async function rightClick(expression) {
    const rect = await evaluate(`(() => { const {x,y,width,height} = (${expression}).getBoundingClientRect();
      return { x:x + width/2,y:y + height/2 }; })()`);
    await command('Input.dispatchMouseEvent',{type:'mousePressed',...rect,button:'right',buttons:2,clickCount:1});
    await command('Input.dispatchMouseEvent',{type:'mouseReleased',...rect,button:'right',buttons:0,clickCount:1});
  }
  async function screenshot(name) {
    const dir = process.env.WORKBENCH_UI_EVIDENCE;
    if (!dir) return;
    await mkdir(dir,{recursive:true});
    const result=await command('Page.captureScreenshot',{format:'png'});
    await writeFile(join(dir,name+'.png'),Buffer.from(result.data,'base64'));
  }
  const defaultMotion = await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches");
  console.log('System reduced-motion preference:',defaultMotion);
  await command('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  assert.equal(await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"),false);
  const api=async (path, value) => evaluate(`fetch(${JSON.stringify(path)}, {method:'POST',headers:{'Content-Type':'application/json'},body:${JSON.stringify(JSON.stringify(value))}}).then(r=>r.json())`);
  await check(()=>evaluate("Boolean(document.querySelector('#enter')?.onclick)"),'renderer boot');
  await check(()=>evaluate("Boolean(document.querySelector('#setup[open] input'))"),'first launch');
  await evaluate("document.querySelector('#setup input').value='演示'; document.querySelector('#setup .primary').click();true");
  await check(()=>evaluate("Boolean(document.querySelector('#setup [name=cli]'))"),'account consent');
  assert.equal(await evaluate("document.querySelector('#setup [name=cli]').checked"),false);
  await evaluate("document.querySelector('#setup .primary').click();true");
  await check(()=>evaluate("Boolean(document.querySelector('#setup [name=team]'))"),'team consent');
  assert.equal(await evaluate("document.querySelector('#setup [name=history]').checked"),false);
  await evaluate("document.querySelectorAll('#setup input').forEach(item=>item.click());document.querySelector('#setup .primary').click();true");
  await check(()=>evaluate("document.querySelector('#setup .primary')?.textContent==='进入工作台'"),'summary');
  await evaluate("document.querySelector('#setup .primary').click();true");
  await check(()=>evaluate("!document.querySelector('#setup')"),'wizard finished');
  await evaluate("window.workbenchPet.configure({enabled:true,animal:'dog'});true");
  await check(async()=> (await (await fetch('http://127.0.0.1:'+port+'/json/list')).json())
    .some(tab=>tab.url.endsWith('/pet.html')), 'desktop pet appears');
  await evaluate("window.workbenchPet.configure({enabled:false,animal:'dog'}); true");
  console.log('Desktop zodiac pet opened in its own window.');
  await evaluate("document.querySelector('#enter').click(); document.querySelector('[data-page=mobile]').click(); true");
  await check(()=>evaluate("document.querySelector('#page .primary')?.textContent==='配置微信'"),'WeChat configuration button');
  await evaluate("document.querySelector('#page .primary').click(); true");
  await check(()=>evaluate("document.querySelector('dialog').open"),'QR dialog opens');
  await check(()=>evaluate("Boolean(document.querySelector('.weixin-qr:not([hidden])')?.naturalWidth)"),'real QR in dialog',60000);
  await evaluate("document.querySelector('#dialog-close').click(); true");
  console.log('Desktop UI shows official WeChat QR under 配置微信.');
  await evaluate("document.querySelector('[data-page=skills]').click(); true");
  await check(()=>evaluate("document.querySelector('.skill-results')?.textContent.includes('PDF 文档')"),'skills default recommendations');
  assert.equal(await evaluate("document.querySelector('.github-account button').textContent"),'登录 GitHub');
  await evaluate("document.querySelector('.github-account button').click();true");
  await check(()=>evaluate("Boolean(document.querySelector('dialog[open] input[name=github-token][type=password]'))"),'optional GitHub login');
  await evaluate("document.querySelector('#dialog-content input').value='invalid';document.querySelector('#dialog-content .primary').click();true");
  await check(()=>evaluate("document.querySelector('#dialog-content').textContent.includes('有效的 GitHub 令牌')"),'invalid token feedback');
  await evaluate("document.querySelector('#dialog-close').click(); true");
  assert.equal(await evaluate("document.querySelector('.github-account').textContent.includes('游客模式')"),true);
  await evaluate("document.querySelector('.skill-card').click(); true");
  await check(()=>evaluate("document.querySelector('.skill-detail')?.textContent.match(/^---/m)?.[0]"),'real GitHub SKILL.md is shown in the app',25000);
  await evaluate("document.querySelector('#dialog-close').click(); true");
  console.log('Skill center lists recommendations and previews a real GitHub SKILL.md.');
  await evaluate("document.querySelector('#quick-add-agent').click(); true");
  await check(()=>evaluate("document.querySelector('.market-bar')?.textContent.includes('自定义添加')"),'vendor market and custom agent entry');
  await evaluate("[...document.querySelectorAll('.vendor')].find(item=>item.querySelector('strong')?.textContent==='豆包').click(); true");
  await check(()=>evaluate("document.querySelector('.market-config h2').textContent==='豆包'"),'vendor-specific setup');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('#dialog-content select').parentElement).display==='none'"),true);
  assert.deepEqual(await evaluate("[...document.querySelectorAll('#dialog-content select')[1].options].map(item=>item.textContent)"),['API','本机 CLI']);
  await check(()=>evaluate("document.querySelectorAll('.vendor').length===16"),'all native vendor presets are present');
  await evaluate("(() => {const search=document.querySelector('[name=vendor-search]'); search.value='DeepSeek'; search.dispatchEvent(new Event('input')); return true;})()");
  await check(()=>evaluate("document.querySelectorAll('.vendor').length===1 && document.querySelector('.vendor strong').textContent==='DeepSeek'"),'vendor search filters the left pane');
  await evaluate("(() => {const search=document.querySelector('[name=vendor-search]'); search.value=''; search.dispatchEvent(new Event('input')); return true;})()");
  await check(()=>evaluate("getComputedStyle(document.querySelector('.market-config [name=path]').parentElement).display==='none'"),'API setup hides CLI path');
  await evaluate("(() => {const kind=document.querySelectorAll('.market-config select')[1]; kind.value='cli'; kind.dispatchEvent(new Event('change')); return true;})()");
  await check(()=>evaluate("getComputedStyle(document.querySelector('.market-config [name=endpoint]').parentElement).display==='none' && getComputedStyle(document.querySelector('.market-config [name=path]').parentElement).display!=='none'"),'CLI setup hides API inputs');
  await evaluate("(() => {const kind=document.querySelectorAll('.market-config select')[1]; kind.value='api'; kind.dispatchEvent(new Event('change')); return true;})()");
  await screenshot('agent-market');
  await evaluate("document.querySelector('#dialog-close').click(); true");
  await evaluate("document.querySelector('#settings').click(); true");
  await check(()=>evaluate("document.querySelector('.settings-tabs')?.textContent.includes('Agent 与人格外观与开场桌面宠物')"),'native-style settings tabs');
  await evaluate("[...document.querySelectorAll('.settings-tabs button')].find(item=>item.textContent==='外观与开场').click(); true");
  await check(()=>evaluate("document.querySelectorAll('.theme-preset').length===12"),'appearance pane and original presets');
  await evaluate("document.querySelector('[data-preset=everforest]').click(); true");
  await check(()=>evaluate("document.documentElement.style.getPropertyValue('--bg')==='#272e33'"),'theme changes on selection');
  await evaluate("[...document.querySelectorAll('.appearance-settings button')].find(item=>item.textContent==='恢复默认').click(); true");
  await evaluate("document.querySelector('#dialog-close').click(); true");
  await evaluate("document.querySelector('[data-page=chat]').click(); true");
  await check(()=>evaluate("!document.querySelector('#workflow').hidden && Boolean(document.querySelector('.chat-layout .native-composer'))"),'brain workflow and chat composer');
  await evaluate("document.querySelector('.composer-model summary').click(); true");
  await check(()=>evaluate("document.querySelectorAll('.effort-option').length===5"),'native-style five-stage reasoning picker');
  await evaluate("document.querySelector('.model-switch').click(); true");
  await check(()=>evaluate("Boolean(document.querySelector('.model-options button'))"),'model switch opens within the same popover');
  await evaluate("document.querySelector('.composer-model').open=false; true");
  await screenshot('brain-chat');
  const endpoint='http://127.0.0.1:'+mock.address().port+'/chat/completions';
  await api('/api/projects',{name:'演示'});
  await api('/api/agents',{id:'brain',name:'大脑',kind:'api',endpoint,apiKey:'test-key',model:'brain'});
  const worker=await api('/api/agents',{name:'验收员工',kind:'api',endpoint,apiKey:'test-key',model:'worker'});
  workerId=worker.id;
  assert.ok(workerId);
  const selector=JSON.stringify('.actor[data-agent="'+workerId+'"]');
  await check(()=>evaluate("document.querySelector('#agents-nav').textContent.includes('验收员工')"),'employee is visible');
  const employee = "[...document.querySelectorAll('#agents-nav button')].find(item=>item.textContent.includes('验收员工'))";
  await rightClick(employee);
  await check(()=>evaluate("document.querySelector('.context-menu')?.textContent.includes('设置…删除…')"),'agent right-click commands');
  await evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})); [...document.querySelectorAll('#agents-nav button')].find(item=>item.textContent.trim()==='Codex').click(); true");
  await check(()=>evaluate("document.querySelector('#projects').textContent.includes('验收原生项目') && document.querySelector('#projects').textContent.includes('验收原生会话')"),'automatic native Codex projects and sessions');
  await evaluate(`[...document.querySelectorAll('#agents-nav button')].find(item=>item.textContent.includes('验收员工')).click(); true`);
  await check(()=>evaluate("document.querySelector('#projects-heading').textContent.includes('验收员工 · 项目与任务')"),'projects follow selected agent');
  assert.equal(await evaluate("document.querySelector('#projects').textContent.includes('验收原生会话')"),false);
  await evaluate("document.querySelector('.project-row').scrollIntoView({block:'center'}); true");
  await rightClick("document.querySelector('.project-row > button:last-child')");
  await check(()=>evaluate("document.querySelector('.context-menu')?.textContent.includes('打开本地文件夹删除工作间')"),'project right-click commands');
  await screenshot('project-context-menu');
  await evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})); document.querySelector('[data-page=chat]').click(); true");
  assert.equal(await evaluate("document.querySelector('#project-section').hidden"),true);
  console.log('Desktop UI verified agent and project right-click menus and agent-scoped project navigation.');
  await evaluate("document.querySelector('[data-page=office]').click(); true");
  const pose=()=>evaluate(`document.querySelector(${selector})?.dataset.pose`);
  await check(async()=>await pose()==='seated-lounge','employee starts seated in lounge');
  await evaluate(`(() => {
    window.testActor=document.querySelector(${selector});
    window.routeTrace=[];
    const report = () => {
      const item = [window.testActor.dataset.pose,window.testActor.style.left,window.testActor.style.top];
      if (window.routeTrace.at(-1)?.[0] !== item[0]) window.routeTrace.push(item);
    };
    new MutationObserver(report).observe(window.testActor,{attributes:true,attributeFilter:['data-pose']});
    return true;
  })()`);
  await evaluate(`(() => {const input=document.querySelector('.office-conversation textarea'); input.value='执行办公室验收'; input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})); return true; })()`);
  await check(()=>evaluate("window.testActor.getAttribute('aria-label').includes('运行中')"),'brain dispatched an active task');
  await check(()=>evaluate("window.routeTrace.some(entry=>entry[0]==='walking')"),'employee walks after dispatch',20000);
  const frames=new Set();
  for(let i=0;i<14;i++) {
    const sample=await evaluate(`[window.testActor===document.querySelector(${selector}), window.testActor.querySelectorAll('img').length, window.testActor.querySelector('img').getAttribute('src')]`);
    assert.equal(sample[0],true);
    assert.equal(sample[1],1);
    frames.add(sample[2]);
    await sleep(90);
  }
  assert.ok(frames.size>1);
  const handoff = await check(()=>evaluate("window.routeTrace.find(entry=>entry[0]==='collecting')"),'employee collects task at boss office',45000);
  assert.deepEqual(handoff.slice(1),['33.8%','33.4%']);
  await check(async()=>await pose()==='seated-desk','employee returns and sits at desk',30000);
  await evaluate("document.querySelector('.task-envelope:not([hidden])').click(); true");
  await check(()=>evaluate("!document.querySelector('.office-panel').hidden && document.querySelector('.office-panel').textContent.includes('验收办公室派单')"),'envelope opens assigned task');
  await screenshot('office-task-progress');
  await evaluate("document.querySelector('[data-page=chat]').click(); true");
  await check(()=>evaluate("Boolean(document.querySelector('.dispatch-details'))"),'supervisor groups delegated tasks');
  await evaluate("document.querySelector('.dispatch-details summary').click(); true");
  await check(()=>evaluate("document.querySelector('.dispatch-details[open]')?.textContent.includes('验收办公室派单')"),'delegation disclosure opens');
  await evaluate("document.querySelector('.dispatch-details .job-action').click(); true");
  await check(()=>evaluate("document.querySelector('.dispatch-details[open] .job-action')?.textContent==='重试'"),'cancel updates status and exposes retry inline');
  await screenshot('chat-dispatch');
  console.log('Desktop UI verified lounge, stable sprite frames, boss handoff, desk seating, and task envelope.');
} finally {
  ws?.close();
  if (process.platform === 'win32') {
    const terminate=spawn('taskkill.exe',['/PID',String(electron.pid),'/T','/F'], {stdio:'ignore',windowsHide:true});
    await once(terminate,'exit');
  } else electron.kill();
  if(electron.exitCode===null && electron.signalCode===null) await once(electron,'exit');
  for (const timer of workerTimers) clearTimeout(timer);
  mock.closeAllConnections();
  await new Promise(resolve=>mock.close(resolve));
  await rm(root,{recursive:true,force:true,maxRetries:3});
}
