const { BrowserWindow, ipcMain, screen } = require('electron');
const { join } = require('node:path');

const animals = new Set(['rat','ox','tiger','rabbit','dragon','snake','horse','goat','monkey','rooster','dog','pig']);
const clipped = (value, limit) => typeof value === 'string' ? value.slice(0,limit) : '';

function connectDesktopPet({ mainWindow, origin, session, preload }) {
  let panel;
  let loaded = false;
  let state = { enabled:false, animal:'dog', name:'小蓝', size:88, bubble:true, bubbleText:'', notice:null };
  const sync = () => { if (loaded && !panel?.isDestroyed()) panel.webContents.send('pet:state',state); };
  const mainSender = event => event.sender === mainWindow.webContents && event.senderFrame?.url === origin + '/';
  const petSender = event => panel && !panel.isDestroyed() && event.sender === panel.webContents &&
    event.senderFrame?.url === origin + '/pet.html';

  function getPanel() {
    if (panel && !panel.isDestroyed()) return panel;
    const {x,y,width,height} = screen.getPrimaryDisplay().workArea;
    panel = new BrowserWindow({
      x:x + width - 220, y:y + height - 232, width:210, height:210, show:false,
      frame:false, alwaysOnTop:true, transparent:true, hasShadow:false, resizable:false,
      skipTaskbar:true, fullscreenable:false, minimizable:false,
      webPreferences:{session,preload,contextIsolation:true,nodeIntegration:false,sandbox:true}
    });
    panel.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    panel.webContents.on('will-navigate',event=>event.preventDefault());
    panel.webContents.once('did-finish-load',()=>{ loaded=true; if (state.enabled) panel.showInactive(); sync(); });
    panel.on('closed',()=>{ loaded=false; panel=undefined; });
    void panel.loadURL(origin+'/pet.html');
    return panel;
  }

  function configure(event,input) {
    if (!mainSender(event) || !animals.has(input?.animal)) return;
    const size = Number(input.size);
    state = {...state, enabled:input.enabled === true, animal:input.animal, name:clipped(input.name,22) || '小蓝',
      size:Number.isFinite(size) ? Math.min(122,Math.max(50,size)) : 88,
      bubble:input.bubble === true, bubbleText:clipped(input.bubbleText,65)};
    if (state.enabled) { const window = getPanel(); if (loaded) window.showInactive(); }
    else if (panel) panel.hide();
    sync();
  }

  function notify(event,input) {
    if (!mainSender(event)) return;
    state.notice = { id:clipped(input?.id,64), title:clipped(input?.title,64), summary:clipped(input?.summary,130) };
    sync();
  }

  function act(event,action) {
    if (!petSender(event)) return;
    if (action === 'wake') {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
    if (action === 'hide') {
      state.enabled=false;
      panel.hide();
      mainWindow.webContents.send('pet:enabled',false);
    }
  }

  ipcMain.on('pet:configure',configure);
  ipcMain.on('pet:task',notify);
  ipcMain.on('pet:act',act);
  mainWindow.on('closed',()=>{
    ipcMain.off('pet:configure',configure);
    ipcMain.off('pet:task',notify);
    ipcMain.off('pet:act',act);
    if (panel && !panel.isDestroyed()) panel.destroy();
  });
}
module.exports = { connectDesktopPet, petPreload:join(__dirname,'preload.cjs') };
