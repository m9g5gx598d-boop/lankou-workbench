import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, open, readdir, rename, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const slug = /^[A-Za-z0-9_.-]+$/;
const validPart = value => slug.test(value) && value !== '.' && value !== '..';
const allowedRepo = repo => typeof repo === 'string' && repo.split('/').length === 2 && repo.split('/').every(validPart);
const featured = [
  ['pdf','PDF 文档','阅读、生成和检查 PDF 页面。'],
  ['jupyter-notebook','Jupyter Notebook','创建数据分析和实验笔记。'],
  ['playwright','浏览器自动化','操作网页、填写表单和截图。'],
  ['gh-fix-ci','排查 GitHub CI','查看检查日志并定位失败原因。'],
  ['figma-implement-design','还原 Figma 设计','把设计稿转成界面代码。'],
  ['screenshot','桌面截屏','截取应用窗口或指定区域。']
].map(([name,title,description])=>({repo:'openai/skills',ref:'main',path:'skills/.curated/'+name,name,title,description}));

function skillLocation(input) {
  const {repo,ref,path}=input || {};
  if (!allowedRepo(repo) || typeof ref !== 'string' || ref.length > 160 || !ref.split('/').every(validPart) ||
      typeof path !== 'string' || path.length > 350 ||
      (path !== '.' && !path.split('/').every(part=>validPart(part)&&part!=='.system'))) {
    throw Error('请输入有效的 GitHub 技能路径。');
  }
  return {repo,ref,path,name:path==='.' ? repo.split('/')[1] : path.split('/').at(-1)};
}

// Credentials are scoped to one service process and never included in snapshots.
export function createGitHubSession(cli, request=fetch) {
  let token='', login='', revision=0;
  function disconnect() { revision++; token=''; login=''; return {login}; }
  async function connect(source, value) {
    const current=++revision;
    let candidate='';
    if (source==='cli') {
      if(!cli) throw Error('未找到 GitHub CLI，请改用只读令牌。');
      try {
        const result=await exec(cli,['auth','token','--hostname','github.com'],{timeout:10000,windowsHide:true});
        candidate=result.stdout.trim();
      } catch {throw Error('本机 GitHub CLI 未登录，请使用只读令牌。');}
    } else if(source==='token' && typeof value==='string') candidate=value.trim();
    if(!/^[a-zA-Z0-9_-]{20,512}$/.test(candidate)) throw Error('请输入有效的 GitHub 令牌。');
    const profile=await github(['user'],{},candidate);
    if (revision!==current || !profile?.login) throw Error('连接已取消或账号验证失败。');
    token=candidate;
    login=profile.login;
    return {login};
  }
  async function github(parts, parameters, access=token) {
    const current=revision;
    const url=new URL('/'+parts.map(encodeURIComponent).join('/'),'https://api.github.com');
    for(const [key,value] of Object.entries(parameters || {})) url.searchParams.set(key,value);
    if (url.origin!=='https://api.github.com') throw Error('无效的 GitHub 地址。');
    const response=await request(url,{
      redirect:'error',
      headers:{...(access ? {Authorization:'Bearer '+access}:{}),Accept:'application/vnd.github+json','User-Agent':'Lankou-Workbench'},
      signal:AbortSignal.timeout(20000)
    });
    if (current!==revision) throw Error('GitHub 连接已改变，请重新搜索。');
    if (response.status===401) {
      if(access===token) disconnect();
      throw Error('GitHub 授权无效或已过期，请重新登录。');
    }
    if (response.status===403 || response.status===429) throw Error('GitHub 限制了当前请求，请稍后重试。');
    if (response.status===404) throw Error('没有找到公开仓库或技能文件。');
    if (!response.ok) throw Error('GitHub 请求失败，请稍后重试。');
    const result=await response.json();
    if(current!==revision) throw Error('登录状态已变更。');
    return result;
  }
  return {connect,disconnect,status:()=>({login}),github:(parts,params)=>github(parts,params)};
}

async function readRepository(repo,github) {
  if (!allowedRepo(repo)) throw Error('请输入公开仓库地址。');
  const parts=['repos',...repo.split('/')];
  const metadata=await github(parts);
  const ref=metadata.default_branch;
  const tree=await github([...parts,'git','trees',ref],{recursive:'1'});
  const skills=[];
  for (const entry of tree.tree || []) {
    if (entry.type!=='blob' || basename(entry.path)!=='SKILL.md') continue;
    try { skills.push(skillLocation({repo,ref,path:entry.path.split('/').slice(0,-1).join('/') || '.'})); }
    catch {}
    if (skills.length>=100) break;
  }
  return {skills,truncated:tree.truncated};
}

function repoFrom(value) {
  if (allowedRepo(value)) return value;
  try {
    const url=new URL(value);
    if (url.origin==='https://github.com') {
      const repo=url.pathname.split('/').filter(Boolean).slice(0,2).join('/');
      if (allowedRepo(repo)) return repo;
    }
  } catch {}
}

export function createSkills(python, pythonLauncher = false, account=createGitHubSession()) {
  const github=account.github;
  const repository=repo=>readRepository(repo,github);
  const home=homedir();
  const shelf=join(process.env.CODEX_HOME || join(home,'.codex'),'skills');
  const installer=join(shelf,'.system','skill-installer','scripts','install-skill-from-github.py');
  const scanner=join(home,'.agents','skills','skillscan','scripts','scanner.py');
  const inspectionEnabled=Boolean(python && existsSync(installer) && existsSync(scanner));
  const pending=new Map();

  async function status() {
    const entries=await readdir(shelf,{withFileTypes:true}).catch(()=>[]);
    const installed=[];
    for (const entry of entries.filter(item=>item.isDirectory() && !item.name.startsWith('.')).slice(0,240)) {
      if (existsSync(join(shelf,entry.name,'SKILL.md'))) installed.push(entry.name);
    }
    return {featured,installed,inspectionEnabled};
  }

  async function search(q) {
    const term=typeof q==='string' ? q.trim().slice(0,180) : '';
    if (!term) return {skills:[],repositories:[]};
    const repo=repoFrom(term);
    if (repo) return repository(repo);
    const match=featured.filter(item=>(item.name+' '+item.title+' '+item.description).toLowerCase().includes(term.toLowerCase()));
    const result=await github(['search','repositories'],{q:term+' skill is:public',per_page:'15'});
    return {skills:match,repositories:result.items.map(item=>({repo:item.full_name,description:item.description}))};
  }

  async function detail(input) {
    const {repo,ref,path}=skillLocation(input);
    const file=await github(['repos',...repo.split('/'),'contents',...(path==='.' ? [] : path.split('/')),'SKILL.md'],{ref});
    if (file.encoding!=='base64' || typeof file.content!=='string') throw Error('无法预览该技能文件。');
    return {content:Buffer.from(file.content,'base64').toString('utf8').slice(0,65000)};
  }

  async function installedDetail(name) {
    if (typeof name!=='string' || !validPart(name) || name.startsWith('.')) throw Error('无效的本机技能名称。');
    const file=await open(join(shelf,name,'SKILL.md'),'r').catch(()=>null);
    if (!file) throw Error('找不到本机的 SKILL.md。');
    try {
      const buffer=Buffer.alloc(65000);
      const {bytesRead}=await file.read(buffer,0,buffer.length,0);
      return {content:buffer.toString('utf8',0,bytesRead)};
    } finally { await file.close(); }
  }

  const run = (script,args) => exec(python,[...(pythonLauncher ? ['-3'] : []),script,...args],
    {timeout:75000,windowsHide:true,maxBuffer:512000,env:{...process.env,PYTHONIOENCODING:'utf-8'}});

  async function confirm(id) {
    const draft=pending.get(id);
    if (!draft) throw Error('安装检查已过期，请重新检查。');
    pending.delete(id);
    clearTimeout(draft.timer);
    try {
      const target=join(shelf,draft.name);
      if (existsSync(target)) throw Error('已安装同名技能，保留现有版本。');
      await mkdir(shelf,{recursive:true});
      // Use the installer's supported local destination without modifying existing skills.
      await rename(join(draft.staging,draft.name),target);
      return {installed:true};
    } finally { await rm(draft.staging,{recursive:true,force:true}); }
  }

  async function prepare(input) {
    if (!inspectionEnabled) throw Error('本机需要 Codex 技能安装器、Python 和 SkillScan 才能执行安装。');
    const skill=skillLocation(input);
    if (existsSync(join(shelf,skill.name))) throw Error('已安装同名技能，保留现有版本。');
    await mkdir(shelf,{recursive:true});
    const staging=await mkdtemp(join(shelf,'.lankou-skill-'));
    let retained=false;
    try {
      try {
        await run(installer,['--repo',skill.repo,'--path',skill.path,'--ref',skill.ref,'--dest',staging,'--name',skill.name,'--method','download']);
      } catch { throw Error('技能文件未能下载，请检查网络和仓库权限。'); }
      const installedDoc=await stat(join(staging,skill.name,'SKILL.md')).catch(()=>null);
      if (!installedDoc?.isFile()) throw Error('下载的目录缺少 SKILL.md。');
      let warning='';
      try { await run(scanner,['scan',join(staging,skill.name)]); }
      catch(error) {
        if (error.code !== 1) throw Error('SkillScan 未通过，该技能没有安装。');
        warning=String(error.stdout || error.stderr || 'SkillScan 提示需要复核。').slice(0,6000);
      }
      const id=basename(staging);
      const timer=setTimeout(()=>{
        pending.delete(id);
        void rm(staging,{recursive:true,force:true}).catch(()=>{});
      },180000);
      timer.unref();
      pending.set(id,{name:skill.name,staging,timer});
      retained=true;
      return warning ? {id,warning} : confirm(id);
    } finally { if (!retained) await rm(staging,{recursive:true,force:true}); }
  }

  return {status,search,repository,detail,installedDetail,prepare,confirm};
}
