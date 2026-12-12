const { connectDesktopPet, petPreload } = require('./desktop-pet.cjs');
const { app, BrowserWindow, session, shell } = require('electron');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { join } = require('node:path');
const { createInterface } = require('node:readline');

let service;
let quitting = false;
if (!app.requestSingleInstanceLock()) app.quit();

function launchService(key) {
  const data = join(app.getPath('userData'), 'community-v1');
  const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', WORKBENCH_ACCESS_TOKEN: key, WORKBENCH_PORT: '0', WORKBENCH_DATA: data };
  if (process.platform === 'win32') env.WORKBENCH_BUNDLED_CC_CONNECT = join(process.resourcesPath, 'cc-connect', 'cc-connect.exe');
  service = spawn(process.execPath, [join(app.getAppPath(), 'server.mjs')], {
    stdio: ['ignore', 'pipe', 'inherit', 'ipc'], windowsHide: true, env
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('本地工作台服务未能启动。')), 15000);
    const lines = createInterface({ input: service.stdout });
    service.once('error', reject);
    service.once('exit', () => reject(new Error('本地工作台服务已退出。')));
    lines.on('line', line => {
      if (/^http:\/\/127\.0\.0\.1:\d+$/.test(line)) {
        clearTimeout(timer);
        resolve(line);
      }
    });
  });
}

app.whenReady().then(async () => {
  if (!app.hasSingleInstanceLock()) return;
  const key = randomBytes(32).toString('hex');
  const origin = await launchService(key);
  const isolated = session.fromPartition('persist:lankou-community');
  isolated.webRequest.onBeforeSendHeaders({ urls: ['http://127.0.0.1/*'] }, (details, callback) => {
    const headers = { ...details.requestHeaders };
    if (new URL(details.url).origin === origin) headers['X-Workbench-Token'] = key;
    callback({ requestHeaders: headers });
  });
  isolated.setPermissionRequestHandler((_contents, permission, callback, details) => {
    callback(permission === 'notifications' && new URL(details.requestingUrl).origin === origin);
  });
  let mainWindow;
  function createWindow() {
    const windowsTitleBar = process.platform === 'win32' ? {
      titleBarStyle:'hidden',
      titleBarOverlay:{ color:'#0d111c', symbolColor:'#edf3ff', height:48 },
      autoHideMenuBar:true
    } : {};
    const win = new BrowserWindow({
      ...windowsTitleBar,
      width: 1200, height: 840, minWidth: 850, minHeight: 640, backgroundColor: '#0b1020',
      icon: join(app.getAppPath(), 'assets', 'LankouLogo.png'),
      webPreferences: { session: isolated, contextIsolation: true, nodeIntegration: false, sandbox: true, preload:petPreload, backgroundThrottling: false }
    });
    win.webContents.on('will-navigate', (event, url) => {
      if (new URL(url).origin !== origin) event.preventDefault();
    });
    win.webContents.setWindowOpenHandler(({ url }) => {
      const target = new URL(url);
      if (target.href === 'https://github.com/settings/personal-access-tokens/new' || target.origin === 'https://github.com' && (target.pathname === '/search' || /^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/blob\/.+)?$/.test(target.pathname))) {
        void shell.openExternal(target.href);
      }
      return { action: 'deny' };
    });
    mainWindow = win;
    connectDesktopPet({mainWindow,origin,session:isolated,preload:petPreload});
    win.on('closed',()=>{mainWindow=undefined;});
    void win.loadURL(origin);
  }
  createWindow();
  app.on('activate', () => { if (!mainWindow) createWindow(); });
  app.on('second-instance', () => {
    const win = mainWindow;
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
}).catch(error => {
  require('electron').dialog.showErrorBox('Lankou-工作台', error.message);
  app.quit();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('before-quit', event => {
  if (quitting || !service?.connected) return;
  event.preventDefault();
  quitting = true;
  const timer = setTimeout(() => { service.kill(); app.quit(); }, 2500);
  service.once('exit', () => { clearTimeout(timer); app.quit(); });
  service.send('stop');
});
