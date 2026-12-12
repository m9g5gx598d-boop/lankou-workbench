import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { setTimeout as sleep } from 'node:timers/promises';

test('desktop API can configure agents, dispatch tasks, and list workspace files', { timeout: 20000 }, async t => {
  const root = await mkdtemp(join(tmpdir(), 'lankou-workbench-test-'));
  const key = 'local-test-token-with-at-least-32-characters';
  let workerId;
  const mock = createServer(async (req, res) => {
    assert.equal(req.headers.authorization, 'Bearer example-key');
    let body = '';
    for await (const chunk of req) body += chunk;
    const { model, messages } = JSON.parse(body);
    const content = messages[0].content.includes('这是连接测试') ? '连接正常' : JSON.stringify(model === 'supervisor'
      ? { reply:'已分派', jobs:[{ project:'演示', agentId:workerId, prompt:'整理摘要' }] }
      : { reply:'摘要已完成', jobs:[] });
    res.end(JSON.stringify({ choices:[{ message:{ content } }] }));
  });
  mock.listen(0,'127.0.0.1');
  await once(mock,'listening');
  const workspaces = join(root,'workspaces');
  await mkdir(workspaces);
  const nativeHome = join(root,'native-home');
  const codexDir = join(nativeHome,'.codex');
  const agyDir = join(nativeHome,'.gemini','antigravity');
  const buddyDir = join(nativeHome,'.codebuddy','projects','buddy');
  const nativeFolder = join(root,'编程项目');
  await Promise.all([codexDir,agyDir,buddyDir,nativeFolder].map(path=>mkdir(path,{recursive:true})));
  const codexDb = new DatabaseSync(join(codexDir,'state_5.sqlite'));
  codexDb.exec('CREATE TABLE threads (id TEXT, cwd TEXT, title TEXT, updated_at INTEGER)');
  codexDb.prepare('INSERT INTO threads VALUES (?,?,?,?)').run('c-one',nativeFolder,'Codex 项目历史',1700000000);
  codexDb.close();
  const agyDb = new DatabaseSync(join(agyDir,'conversation_summaries.db'));
  agyDb.exec('CREATE TABLE conversation_summaries (conversation_id TEXT, title TEXT, preview TEXT, workspace_uris TEXT, last_modified_time TEXT, killed INTEGER)');
  agyDb.prepare('INSERT INTO conversation_summaries VALUES (?,?,?,?,?,?)').run('a-one','反重力项目历史','原生摘要',
    JSON.stringify([pathToFileURL(nativeFolder).href]),'2025-01-01T00:00:00Z',0);
  agyDb.close();
  await writeFile(join(buddyDir,'conversation.jsonl'),JSON.stringify({
    cwd:nativeFolder,message:{content:[{type:'text',text:'WorkBuddy 项目历史'}]}
  }));
  const scheduled = join(codexDir,'automations','native-fixture');
  const bridgeCrons = join(nativeHome,'.cc-connect','crons');
  await mkdir(scheduled,{recursive:true});
  await mkdir(bridgeCrons,{recursive:true});
  await writeFile(join(scheduled,'automation.toml'),
    'name = "原生定时任务"\nprompt = "生成摘要"\nstatus = "ACTIVE"\nrrule = "FREQ=DAILY;BYHOUR=9;BYMINUTE=5"\n');
  await writeFile(join(bridgeCrons,'example.json'),JSON.stringify({name:'桥接定时任务',cron:'5 9 * * *',prompt:'生成晨报'}));
  const child = spawn(process.execPath, ['server.mjs'], {
    stdio:['ignore','pipe','inherit'],env:{...process.env,WORKBENCH_DATA:root,WORKBENCH_NATIVE_HOME:nativeHome,WORKBENCH_PROJECTS:workspaces,WORKBENCH_PORT:'0',WORKBENCH_ACCESS_TOKEN:key}
  });
  t.after(async () => {
    child.kill();
    if (child.exitCode == null && child.signalCode == null) await once(child,'exit');
    await new Promise(resolve=>mock.close(resolve));
    await rm(root,{recursive:true,force:true});
  });
  const reader = createInterface({input:child.stdout});
  const [base] = await once(reader,'line');
  const request = async (path, value, headers = {}) => fetch(base+path,{
    method: value === undefined ? 'GET' : 'POST', headers:{'x-workbench-token':key,'content-type':'application/json',...headers},
    body:value === undefined ? undefined : JSON.stringify(value)
  });
  const call = async (path,value) => {
    const response = await request(path,value);
    const body = await response.json();
    assert.ok(response.ok, JSON.stringify(body));
    return body;
  };
  assert.equal((await fetch(base+'/api/state')).status,403);
  assert.equal((await request('/api/state',undefined,{origin:'https://example.com'})).status,403);
  assert.equal((await request('/')).status,200);
  assert.equal((await request('/renderer.js')).status,200);
  assert.ok((await call('/api/skills')).featured.some(item=>item.name==='pdf'));
  assert.match((await request('/office-motion.mjs')).headers.get('content-type'), /javascript/);
  assert.equal((await request('/assets/OfficeSprite-Reserve0-3.png')).status,200);
  assert.equal((await fetch(base+'/api/mobile/qr?attempt=test')).status,403);
  assert.equal((await request('/api/mobile/qr?attempt=test')).status,404);
  assert.equal((await request('/api/projects',{name:'..'})).status,400);
  assert.equal((await request('/api/projects',{name:'NUL'})).status,400);
  const clean=await call('/api/state');
  assert.deepEqual(clean.projects,[]);
  assert.deepEqual(clean.automations,[]);
  assert.deepEqual(clean.agents.map(a=>[a.id,a.ready]),[['brain',false]]);
  assert.equal((await request('/api/setup',{name:'..'})).status,400);
  await call('/api/setup',{name:'演示',history:true,team:true});
  assert.equal((await request('/api/setup',{name:'覆盖'})).status,409);
  await call('/api/projects',{name:'演示'});
  const catalog = (await call('/api/state')).catalogs;
  assert.equal(catalog.codex.find(room=>!room.local).items[0].title,'Codex 项目历史');
  assert.equal(catalog.antigravity.find(room=>!room.local).items[0].preview,'原生摘要');
  assert.equal(catalog.workbuddy.find(room=>!room.local).items[0].title,'WorkBuddy 项目历史');
  assert.ok(catalog.gemini.every(room=>room.local));
  const schedules = (await call('/api/state')).automations;
  const nativeSchedule = schedules.find(item=>item.id==='codex:native-fixture');
  assert.equal(nativeSchedule.schedule,'每天 09:05');
  assert.equal(nativeSchedule.filePath,undefined);
  assert.equal(schedules.find(item=>item.id==='cc:example.json').source,'cc-connect');
  const toggled = await call('/api/automations/toggle',{id:'codex:native-fixture'});
  assert.equal(toggled.automations.find(item=>item.id==='codex:native-fixture').status,'PAUSED');
  assert.equal(catalog.brain,undefined);
  assert.equal((await request('/api/projects/open',{agentId:'gemini',projectId:'native:' + nativeFolder})).status,404);
  const endpoint = 'http://127.0.0.1:' + mock.address().port + '/chat/completions';
  const settings = {kind:'api',endpoint,apiKey:'example-key'};
  await call('/api/agents',{...settings,id:'brain',name:'大脑',model:'supervisor'});
  const worker = await call('/api/agents',{...settings,name:'员工',model:'worker'});
  workerId = worker.id;
  assert.equal((await call('/api/agents/test',{...settings,id:workerId,name:'员工',model:'worker'})).reply,'连接正常');
  const parent = await call('/api/tasks',{agentId:'brain',project:'总控',prompt:'派发摘要任务'});
  let snapshot;
  for (let i=0;i<40;i++) {
    snapshot = await call('/api/state');
    if (snapshot.tasks.find(task=>task.parent===parent.id && task.status==='已完成')) break;
    await sleep(90);
  }
  assert.equal(snapshot.tasks.find(task=>task.id===parent.id).status,'已派单');
  assert.equal(snapshot.tasks.find(task=>task.parent===parent.id).result,'摘要已完成');
  assert.ok(snapshot.agents.every(agent=>!('apiKey' in agent)));
  await writeFile(join(workspaces,'演示','摘要.md'),'# 已验收');
  assert.equal((await call('/api/files'))[0].name,'摘要.md');
  const schedule = await call('/api/automations',{name:'每日摘要',schedule:'每天 09:00',agentId:workerId,prompt:'整理摘要'});
  assert.equal(schedule.automations[0].status,'ACTIVE');
});

test('office dispatch visits the brain before seating using consistent directional frames', async () => {
  const { atSeat, collectFromDesk, desks, employeeRoute, routeSteps, walkFrame } = await import('./office-motion.mjs');
  for (const [index, desk] of desks.entries()) {
    const path = employeeRoute(index, 'desk', true);
    const collect = path.findIndex(point => point[2] === 'collect');
    assert.deepEqual(path[0], atSeat(index));
    assert.deepEqual(path[collect], [.338,.334,'collect']);
    assert.deepEqual(path.at(-1), desk);
    const trace = routeSteps(path);
    assert.equal(trace.find(step => step.to[2] === 'collect').hold,700);
    assert.equal(trace.at(-1).duration,1);
    const deskDispatch = collectFromDesk(index);
    assert.deepEqual(deskDispatch.at(0),desk);
    assert.deepEqual(deskDispatch.at(-1),desk);
    assert.equal(deskDispatch.filter(point => point[2] === 'collect').length,1);
  }
  assert.deepEqual(walkFrame([.3,.4],[.2,.4],145),{frame:5,flip:true});
  assert.deepEqual(walkFrame([.3,.4],[.3,.3],290),{frame:10,flip:false});
  assert.deepEqual(walkFrame([.3,.4],[.3,.5],435),{frame:15,flip:false});
});

test('GitHub connection is optional, memory only, and cleared on disconnect or expiry', async()=>{
  const {createGitHubSession}=await import('./skills.mjs');
  const seen=[];
  let expired=false;
  const session=createGitHubSession('',async(url,options)=>{
    assert.equal(url.origin,'https://api.github.com');
    assert.equal(options.redirect,'error');
    seen.push(options.headers.Authorization);
    return Response.json(url.pathname==='/user'?{login:'demo',extra:'not exposed'}:{items:[]},{status:expired?401:200});
  });
  const mock='x'.repeat(35);
  assert.deepEqual(session.status(),{login:''});
  await session.github(['search','repositories']);
  assert.equal(seen.at(-1),undefined);
  await assert.rejects(session.connect('cli'));
  await assert.rejects(session.connect('token','invalid'));
  assert.deepEqual(await session.connect('token',mock),{login:'demo'});
  await session.github(['search','repositories']);
  assert.equal(seen.at(-1),'Bearer '+mock);
  session.disconnect();
  await session.github(['search','repositories']);
  assert.equal(seen.at(-1),undefined);
  await session.connect('token',mock);
  expired=true;
  await assert.rejects(session.github(['search','repositories']));
  assert.deepEqual(session.status(),{login:''});
});
