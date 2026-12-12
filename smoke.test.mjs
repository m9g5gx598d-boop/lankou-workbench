import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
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
  const child = spawn(process.execPath, ['server.mjs'], {
    stdio:['ignore','pipe','inherit'],env:{...process.env,WORKBENCH_DATA:root,WORKBENCH_PROJECTS:workspaces,WORKBENCH_PORT:'0',WORKBENCH_ACCESS_TOKEN:key}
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
  assert.equal((await request('/api/projects',{name:'..'})).status,400);
  assert.equal((await request('/api/projects',{name:'NUL'})).status,400);
  await call('/api/projects',{name:'演示'});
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
