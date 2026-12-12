import { prepareWindowsBridge } from './bridge-runtime.mjs';
import { randomUUID } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

const runFile = promisify(execFile);

export function createMobileBridge({ cli, legacyProject, bundledCli, data, workspaceRoot, codex }) {
  const projectName = legacyProject || 'lankou-workbench';
  const home = join(data, 'weixin');
  const config = join(home, 'config.toml');
  const boundFile = join(home, 'bound');
  const notifyFile = join(home, 'notifications');
  const downloaded = join(home, 'cc-connect.exe');
  let preparing;
  let login;
  let daemon;
  let stopped = false;
  let problem = '';
  const bridge = () => legacyProject ? cli : bundledCli && existsSync(bundledCli) ? bundledCli :
    process.platform === 'win32' && existsSync(downloaded) ? downloaded : cli;
  const bound = () => Boolean(legacyProject || existsSync(boundFile));

  function start() {
    if (stopped || legacyProject || daemon || !bound() || !codex || !bridge()) return;
    daemon = spawn(bridge(), ['--config', config], { stdio: 'ignore', windowsHide: true, cwd: home });
    const running = daemon;
    const after = () => { if (daemon === running) daemon = undefined; };
    running.on('error', after);
    running.on('close', after);
  }

  function qr() {
    if (!login) return null;
    try {
      const image = readFileSync(login.qrPath);
      return image.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) &&
        image.subarray(-8,-4).toString() === 'IEND' ? image : null;
    } catch { return null; }
  }

  function status() {
    return {
      available: Boolean(bridge()), bound: bound(), running: Boolean(legacyProject || daemon),
      linking: Boolean(login || preparing), downloading: Boolean(preparing), hasQr: Boolean(qr()), projectName, legacy: Boolean(legacyProject),
      codexInstalled: Boolean(codex), notifyEnabled: existsSync(notifyFile), problem
    };
  }

  function begin() {
    if (login || preparing || legacyProject) return status();
    if (!bridge() && process.platform === 'win32' && process.arch === 'x64') {
      mkdirSync(home, { recursive: true, mode: 0o700 });
      const controller = new AbortController();
      preparing = controller;
      problem = '';
      prepareWindowsBridge(downloaded, controller.signal).then(() => {
        if (preparing !== controller) return;
        preparing = undefined;
        begin();
      }).catch(() => {
        if (preparing && preparing !== controller) return;
        if (controller.signal.aborted) return;
        preparing = undefined;
        problem = '微信组件未能下载或校验。请检查到 GitHub 的连接后重试。';
      });
      return status();
    }
    if (!bridge()) return { ...status(), problem: '找不到 cc-connect。请安装支持个人微信的版本后重新打开工作台。' };
    mkdirSync(home, { recursive: true, mode: 0o700 });
    const attemptId = randomUUID();
    const qrPath = join(home, 'login-' + attemptId + '.png');
    const pendingConfig = join(home, 'login-' + attemptId + '.toml');
    const lines = ['language = "zh"', 'data_dir = ' + JSON.stringify(home),
      '', '[[projects]]', 'name = ' + JSON.stringify(projectName), '',
      '[projects.agent]', 'type = "codex"', '', '[projects.agent.options]',
      'work_dir = ' + JSON.stringify(workspaceRoot),
      ...(codex ? ['cmd = ' + JSON.stringify(codex)] : []), 'sandbox_mode = "read-only"', '',
      '[[projects.platforms]]', 'type = "weixin"'];
    writeFileSync(pendingConfig, lines.join('\n') + '\n', { mode: 0o600 });
    problem = '';
    const child = spawn(bridge(), ['weixin', 'new', '--config', pendingConfig, '--project', projectName,
      '--qr-image', qrPath, '--timeout', '180', '--set-allow-from-empty'],
      { stdio: 'ignore', cwd: home, windowsHide: true });
    login = { child, qrPath };
    const finish = (okay) => {
      rmSync(qrPath, { force: true });
      if (login?.child !== child) {
        rmSync(pendingConfig, { force: true });
        return;
      }
      login = undefined;
      try {
        if (!okay) {
          problem = '扫码未完成或二维码已过期。请检查网络后重试。';
          return;
        }
        // Only start a bridge that explicitly restricts messages to the paired account.
        const allow = readFileSync(pendingConfig, 'utf8').match(/^\s*allow_from\s*=\s*"([^"\r\n]+)"/m)?.[1];
        if (!allow || allow.includes('*')) throw Error('未获得绑定账号');
        renameSync(pendingConfig, config);
        writeFileSync(boundFile, '', { mode: 0o600 });
        if (daemon) {
          daemon.once('close', start);
          daemon.kill();
        } else start();
      } catch {
        problem = '未能保存可验证的微信绑定，请重新扫码。';
      } finally {
        rmSync(pendingConfig, { force: true });
      }
    };
    child.on('error', () => finish(false));
    child.on('close', code => finish(code === 0));
    return status();
  }

  function cancel() {
    preparing?.abort();
    preparing = undefined;
    const attempt = login;
    login = undefined;
    attempt?.child.kill();
    problem = '';
    return status();
  }

  function setNotifications(enabled) {
    if (enabled && bound()) {
      mkdirSync(home, { recursive: true, mode: 0o700 });
      writeFileSync(notifyFile, '', { mode: 0o600 });
      start();
    } else if (!enabled && existsSync(notifyFile)) {
      rmSync(notifyFile, { force: true });
    }
    return status();
  }

  async function send(text) {
    if (!bridge() || !bound() || !(legacyProject || daemon)) throw Error('微信桥接尚未连接。');
    return runFile(bridge(), ['send', '--project', projectName,
      ...(!legacyProject ? ['--data-dir', home] : []), '--message', text.slice(0, 1000)],
      { timeout: 10000, windowsHide: true });
  }

  start();
  return {
    begin, cancel, qr, status, setNotifications, send,
    notify: async text => { if (existsSync(notifyFile)) await send(text).catch(() => {}); },
    stop: () => { stopped = true; cancel(); daemon?.kill(); }
  };
}
