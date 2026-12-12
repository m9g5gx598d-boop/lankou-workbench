import { randomUUID } from 'node:crypto';
import { readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const active = value => value === 'PAUSED' ? 'PAUSED' : 'ACTIVE';
function quoted(text, key) {
  const match = text.match(new RegExp('^'+key+'\\s*=\\s*"((?:\\\\.|[^"\\\\])*)"', 'm'));
  if (!match) return '';
  try { return JSON.parse('"'+match[1]+'"'); } catch { return match[1]; }
}

function scheduleLabel(rule) {
  const hour=rule.match(/BYHOUR=(\d{1,2})(?:;|$)/)?.[1];
  const minute=rule.match(/BYMINUTE=(\d{1,2})(?:;|$)/)?.[1];
  return rule.startsWith('FREQ=DAILY') && hour && minute
    ? '每天 '+hour.padStart(2,'0')+':'+minute.padStart(2,'0')
    : rule || '手动运行';
}

export async function readNativeSchedules(home, codexHome) {
  const list=[];
  const codex=join(codexHome || join(home,'.codex'),'automations');
  for(const folder of (await readdir(codex,{withFileTypes:true}).catch(()=>[])).filter(entry=>entry.isDirectory()).slice(0,100)) {
    const path=join(codex,folder.name,'automation.toml');
    const text=await readFile(path,'utf8').catch(()=>null);
    if (text==null) continue;
    const rule=quoted(text,'rrule');
    list.push({id:'codex:'+folder.name,name:quoted(text,'name') || folder.name,prompt:quoted(text,'prompt'),
      schedule:scheduleLabel(rule),status:active(quoted(text,'status')),agentId:'codex',agentName:'Codex',
      source:'Codex 自动化',filePath:path,editable:true});
  }
  const crons=join(home,'.cc-connect','crons');
  for(const file of (await readdir(crons,{withFileTypes:true}).catch(()=>[])).filter(entry=>entry.isFile() && entry.name.endsWith('.json')).slice(0,100)) {
    try {
      const item=JSON.parse(await readFile(join(crons,file.name),'utf8'));
      list.push({id:'cc:'+file.name,name:item.name || item.prompt?.slice(0,24) || file.name,
        prompt:item.prompt || '',schedule:item.cron || item.expr || 'cc-connect cron',
        status:item.enabled===false ? 'PAUSED' : 'ACTIVE',agentId:'brain',agentName:'微信桥接',
        source:'cc-connect',editable:false});
    } catch {}
  }
  return list;
}

export async function toggleCodexSchedule(item) {
  const text=await readFile(item.filePath,'utf8');
  const next=active(quoted(text,'status'))==='ACTIVE' ? 'PAUSED' : 'ACTIVE';
  const entry='status = "'+next+'"';
  const match=/^status\s*=\s*"[^"\r\n]*"/m;
  const body=match.test(text) ? text.replace(match,entry) : entry+'\n'+text;
  const pending=item.filePath+'.'+randomUUID()+'.tmp';
  try {
    await writeFile(pending,body,{mode:0o600});
    await rename(pending,item.filePath);
  } finally {
    await rm(pending,{force:true});
  }
}
