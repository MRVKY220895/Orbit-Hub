const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('orbitDesktop', {
  isElectron: true,
  platform: process.platform,
  minimize: () => ipcRenderer.send('window:minimize'),
  maximize: () => ipcRenderer.send('window:maximize'),
  close: () => ipcRenderer.send('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  getVersion: () => ipcRenderer.invoke('app:version'),
  notify: (payload) => ipcRenderer.send('orbit:notify', payload),
  googleOAuth: (clientId, scope) => ipcRenderer.invoke('oauth:google', { clientId, scope }),
  checkForUpdates: (feedUrl) => ipcRenderer.invoke('updater:check', { feedUrl }),
  checkGitUpdates: (opts) => ipcRenderer.invoke('updater:checkGit', opts),
  pullAndReinstallGit: (opts) => ipcRenderer.invoke('updater:pullAndReinstallGit', opts),
  cancelGitUpdate: () => ipcRenderer.invoke('updater:cancelGit'),
  pickGitRepoFolder: (defaultPath) => ipcRenderer.invoke('updater:pickGitRepoFolder', defaultPath),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  installUpdate: () => ipcRenderer.send('updater:install'),
  installLocalUpdate: () => ipcRenderer.invoke('updater:installLocal'),
  pickSyncFolder: (defaultPath) => ipcRenderer.invoke('sync:pickFolder', defaultPath),
  detectCloudFolders: () => ipcRenderer.invoke('sync:detectCloudFolders'),
  readSyncFile: (folderPath, fileName) => ipcRenderer.invoke('sync:readFile', { folderPath, fileName }),
  writeSyncFile: (folderPath, fileName, content) =>
    ipcRenderer.invoke('sync:writeFile', { folderPath, fileName, content }),
  openSyncFolder: (folderPath) => ipcRenderer.invoke('sync:openFolder', folderPath),
  runFullBackup: (payload) => ipcRenderer.invoke('backup:runFullBackup', payload),
  readFullBackup: (folderPath) => ipcRenderer.invoke('backup:readFullBackup', { folderPath }),
  exportHtmlToPdf: (html, defaultFileName) =>
    ipcRenderer.invoke('export:pdf', { html, defaultFileName }),
  wigglerStart: (opts) => ipcRenderer.invoke('wiggler:start', opts),
  wigglerStop: () => ipcRenderer.invoke('wiggler:stop'),
  wigglerStatus: () => ipcRenderer.invoke('wiggler:status'),
  onBeforeCloseBackup: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('app:before-close-backup', listener);
    return () => ipcRenderer.removeListener('app:before-close-backup', listener);
  },
  notifyCloseBackupDone: () => ipcRenderer.send('app:close-backup-done'),
  onUpdateStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('updater:status', listener);
    return () => ipcRenderer.removeListener('updater:status', listener);
  },
});
