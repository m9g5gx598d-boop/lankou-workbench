import { createReadStream, existsSync } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { createInterface } from 'node:readline';
import { basename, isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

function query(dbPath, sql) {
  let db;
  try {
    const walReady = existsSync(dbPath + '-wal') && existsSync(dbPath + '-shm');
    const filename = walReady ? dbPath : pathToFileURL(dbPath).href + '?mode=ro&immutable=1';
    db = new DatabaseSync(filename, { readOnly: true });
    return db.prepare(sql).all();
  } catch { return []; }
  finally { db?.close(); }
}

function folderFromUri(value) {
  try { return fileURLToPath(value); } catch { return ''; }
}

async function codeBuddySessions(home) {
  const root = join(home, '.codebuddy', 'projects');
  const folders = await readdir(root,{ withFileTypes:true }).catch(() => []);
  const results = [];
  for (const folder of folders.filter(item => item.isDirectory()).slice(-50)) {
    const directory = join(root,folder.name);
    const files = await readdir(directory).catch(() => []);
    for (const filename of files.filter(name => name.endsWith('.jsonl')).slice(-10)) {
      const file = join(directory,filename);
      const stream = createReadStream(file,{encoding:'utf8'});
      stream.on('error',()=>{});
      const lines = createInterface({input:stream});
      let cwd = '';
      let title = '';
      try {
        let count = 0;
        for await (const line of lines) {
          if (++count > 32) break;
          let record;
          try { record = JSON.parse(line); } catch { continue; }
          cwd ||= typeof record.cwd === 'string' ? record.cwd : '';
          const content = record.message?.content ?? record.prompt ?? record.content;
          const text = Array.isArray(content) ? content.find(item => item?.type === 'text')?.text : content;
          if (!title && typeof text === 'string' && text.trim() && !text.includes('连接测试')) {
            title = text.trim().split('\n')[0];
          }
          if (cwd && title) break;
        }
      } catch {} finally { lines.close(); stream.destroy(); }
      const modified = await stat(file).catch(() => null);
      if (!modified) continue;
      results.push({
        id:'codebuddy:' + folder.name + '/' + filename, title:title || basename(filename,'.jsonl'),
        path:cwd, group:folder.name, updated:modified.mtime.toISOString(), source:'workbuddy'
      });
    }
  }
  return results;
}

export async function readNativeProjects(home) {
  const codex = query(join(home,'.codex','state_5.sqlite'),
    "SELECT id,cwd,title,updated_at FROM threads WHERE title <> '' AND title NOT LIKE 'Guardian review%' AND title NOT LIKE '你是大脑%' AND cwd NOT LIKE '/private/var/folders%' ORDER BY updated_at DESC LIMIT 80").map(row => ({
    id:'codex:' + row.id, title:row.title, path:row.cwd, source:'codex',
    updated:new Date((Number(row.updated_at) || 0) * 1000).toISOString()
  }));
  const agyRooms = new Map();
  for (const profile of ['antigravity','antigravity-cli']) {
    const entries = query(join(home,'.gemini',profile,'conversation_summaries.db'),
      'SELECT conversation_id,title,preview,workspace_uris,last_modified_time FROM conversation_summaries WHERE killed = 0 ORDER BY last_modified_time DESC LIMIT 80');
    for (const row of entries) {
      const id = 'agy:' + row.conversation_id;
      if (agyRooms.has(id)) continue;
      let path = '';
      try { path = folderFromUri(JSON.parse(row.workspace_uris)[0]); } catch {}
      agyRooms.set(id,{
        id, title:row.title || row.preview || row.conversation_id,
        preview:row.preview || '', path, updated:row.last_modified_time, source:'antigravity'
      });
    }
  }
  const agy = [...agyRooms.values()];
  const codebuddy = await codeBuddySessions(home);
  return { codex, agy, codebuddy };
}

export function projectCatalogs(agents, projects, tasks, workspaceRoot, native) {
  const result = {};
  for (const agent of agents) {
    if (agent.id === 'brain') continue;
    const rooms = new Map();
    const ensure = (name, path, group, local) => {
      const id = local ? 'workbench:' + name : 'native:' + (path || group || name);
      if (!rooms.has(id)) rooms.set(id,{ id, name, path, local, items:[] });
      return rooms.get(id);
    };
    for (const name of projects) ensure(name,join(workspaceRoot,name),'',true);
    for (const thread of native[agent.kind] || []) {
      const path = typeof thread.path === 'string' && isAbsolute(thread.path) ? thread.path : '';
      const name = path ? basename(path) || path : thread.group || '全局对话';
      ensure(name,path,thread.group,false).items.push({
        id:thread.id,title:String(thread.title).split('\n')[0].slice(0,62),
        preview:String(thread.preview || thread.title).slice(0,260),status:'原生会话',
        updated:String(thread.updated || ''),source:thread.source
      });
    }
    for (const task of tasks.slice().reverse()) {
      if ((task.agentId || 'codex') !== agent.id) continue;
      const local = !task.projectPath && projects.includes(task.project);
      const path = task.projectPath || (local ? join(workspaceRoot,task.project) : '');
      ensure(task.project,path,task.project,local).items.push({
        id:task.id,title:task.prompt.split('\n')[0].slice(0,62),preview:(task.result || task.progress || '').slice(0,260),
        status:task.status,updated:task.updated || task.at,source:'workbench'
      });
    }
    result[agent.id] = [...rooms.values()].map(room => ({...room,items:room.items.slice(0,60)}));
  }
  return result;
}
