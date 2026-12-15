const { app, BrowserWindow, ipcMain, shell, dialog, powerSaveBlocker } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
} catch (err) {
  console.warn('electron-updater unavailable:', err.message);
}

const isDev = !app.isPackaged;
let mainWindow = null;
let isClosingAfterBackup = false;
let closeBackupTimer = null;

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', payload);
  }
}

function wireAutoUpdater() {
  if (!autoUpdater) return;
  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ state: 'checking', message: 'Checking for updates...' });
  });
  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({
      state: 'available',
      version: info.version,
      releaseNotes: typeof info.releaseNotes === 'string' ? info.releaseNotes : '',
      message: `Version ${info.version} is available!`,
    });
  });
  autoUpdater.on('update-not-available', (info) => {
    sendUpdateStatus({
      state: 'up-to-date',
      version: info?.version || app.getVersion(),
      message: `You are on the latest version (v${app.getVersion()}).`,
    });
  });
  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({
      state: 'downloading',
      percent: Math.round(progress.percent || 0),
      message: `Downloading update (${Math.round(progress.percent || 0)}%)...`,
    });
  });
  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({
      state: 'downloaded',
      version: info.version,
      message: `Version ${info.version} downloaded. Restart to install.`,
    });
  });
  autoUpdater.on('error', (err) => {
    sendUpdateStatus({
      state: 'error',
      message: err?.message || 'Update check failed.',
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0B0D12',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Auto-backup interceptor on window close (runs full backup before exiting)
  mainWindow.on('close', (e) => {
    if (isClosingAfterBackup || !mainWindow || mainWindow.isDestroyed()) return;
    e.preventDefault();
    isClosingAfterBackup = true;
    try {
      mainWindow.webContents.send('app:before-close-backup');
    } catch {
      mainWindow.destroy();
      return;
    }
    closeBackupTimer = setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.destroy();
      }
    }, 8000);
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    wireAutoUpdater();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Window controls IPC
ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('window:close', () => mainWindow?.close());
ipcMain.on('app:close-backup-done', () => {
  if (closeBackupTimer) {
    clearTimeout(closeBackupTimer);
    closeBackupTimer = null;
  }
  isClosingAfterBackup = true;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.destroy();
  }
});
ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized() ?? false);
ipcMain.handle('app:version', () => app.getVersion());

// Auto-Updater IPC
ipcMain.handle('updater:check', async (_event, { feedUrl } = {}) => {
  if (!autoUpdater) {
    return { state: 'error', message: 'Auto-updater is not initialized.' };
  }
  if (isDev) {
    return {
      state: 'up-to-date',
      version: app.getVersion(),
      message: `Running in Dev Mode (v${app.getVersion()}). Package the Windows installer to test live updates.`,
    };
  }
  const hasCustomFeed = Boolean(feedUrl && feedUrl.trim());
  const defaultConfigPath = path.join(process.resourcesPath, 'app-update.yml');
  if (!hasCustomFeed && !fs.existsSync(defaultConfigPath)) {
    const msg = `Orbit Hub v${app.getVersion()} is installed. Enter an Update Feed URL below (or click "Install Local .exe") to update without reinstalling.`;
    sendUpdateStatus({ state: 'up-to-date', version: app.getVersion(), message: msg });
    return { state: 'up-to-date', version: app.getVersion(), message: msg };
  }
  try {
    if (hasCustomFeed) {
      autoUpdater.setFeedURL({ provider: 'generic', url: feedUrl.trim() });
    }
    const result = await autoUpdater.checkForUpdates();
    return {
      state: result?.updateInfo?.version && result.updateInfo.version !== app.getVersion() ? 'available' : 'up-to-date',
      version: result?.updateInfo?.version || app.getVersion(),
    };
  } catch (err) {
    const msg = err?.message || 'Unable to reach update server. Check your Update Feed URL.';
    sendUpdateStatus({ state: 'error', message: msg });
    return { state: 'error', message: msg };
  }
});

ipcMain.handle('updater:installLocal', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Orbit Hub Update Installer (.exe)',
    filters: [{ name: 'Windows Installer', extensions: ['exe'] }],
    properties: ['openFile'],
  });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  await shell.openPath(result.filePaths[0]);
  setTimeout(() => app.quit(), 800);
  return { canceled: false, path: result.filePaths[0] };
});

ipcMain.handle('updater:download', async () => {
  if (!autoUpdater) return false;
  await autoUpdater.downloadUpdate();
  return true;
});

ipcMain.on('updater:install', () => {
  if (autoUpdater) {
    autoUpdater.quitAndInstall(false, true);
  }
});

// Google OAuth 2.0 Loopback flow for Windows Desktop
ipcMain.handle('oauth:google', async (_event, { clientId, scope }) => {
  const PORT = 42813;
  const redirectUri = `http://127.0.0.1:${PORT}/oauth/callback`;

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.url && req.url.startsWith('/oauth/callback')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`
          <!doctype html>
          <html>
            <head><title>Orbit — Google Drive Connected</title></head>
            <body style="background:#0B0D12;color:#E2E8F0;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
              <div style="text-align:center;max-width:420px;padding:32px;border:1px solid #1E293B;border-radius:16px;background:#12151E;">
                <h2 style="margin:0 0 8px;color:#34D399;">Connecting Orbit to Google Drive...</h2>
                <p id="msg" style="color:#94A3B8;font-size:14px;">Completing sign-in. You can close this tab shortly.</p>
              </div>
              <script>
                const hash = new URLSearchParams(window.location.hash.slice(1));
                const token = hash.get('access_token');
                const expiresIn = hash.get('expires_in');
                const error = hash.get('error') || new URLSearchParams(window.location.search).get('error');
                fetch('/oauth/token', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ access_token: token, expires_in: expiresIn, error })
                }).then(() => {
                  document.getElementById('msg').textContent = token
                    ? 'Connected! You can close this tab and return to Orbit.'
                    : 'Sign-in failed: ' + (error || 'No token received');
                });
              </script>
            </body>
          </html>
        `);
        return;
      }

      if (req.url === '/oauth/token' && req.method === 'POST') {
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', () => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
          server.close();
          try {
            const parsed = JSON.parse(body);
            if (parsed.access_token) {
              resolve({
                accessToken: parsed.access_token,
                expiresIn: Number(parsed.expires_in || 3600),
              });
            } else {
              reject(new Error(parsed.error || 'OAuth did not return an access token'));
            }
          } catch (e) {
            reject(e);
          }
        });
        return;
      }

      res.writeHead(404);
      res.end();
    });

    const timeout = setTimeout(() => {
      try { server.close(); } catch {}
      reject(new Error('Google sign-in timed out after 3 minutes'));
    }, 180000);

    server.on('close', () => clearTimeout(timeout));
    server.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });

    server.listen(PORT, '127.0.0.1', () => {
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', clientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'token');
      authUrl.searchParams.set('scope', scope);
      authUrl.searchParams.set('include_granted_scopes', 'true');
      authUrl.searchParams.set('prompt', 'consent');
      shell.openExternal(authUrl.toString());
    });
  });
});

// ============================================================================
// OFFLINE FOLDER SYNC IPC (Works with Google Drive for Desktop, OneDrive, Local, Syncthing)
// ============================================================================
ipcMain.handle('sync:pickFolder', async (_event, defaultPath) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose Offline Sync Folder (Local, Google Drive for Desktop, OneDrive, Syncthing)',
    defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : undefined,
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { canceled: true };
  }
  return { canceled: false, folderPath: result.filePaths[0] };
});

ipcMain.handle('sync:detectCloudFolders', async () => {
  const os = require('os');
  const home = os.homedir();
  const candidates = [
    { label: 'Google Drive (G:\\My Drive)', path: 'G:\\My Drive' },
    { label: 'Google Drive (H:\\My Drive)', path: 'H:\\My Drive' },
    { label: 'Google Drive (D:\\My Drive)', path: 'D:\\My Drive' },
    { label: 'Google Drive (Home)', path: path.join(home, 'Google Drive') },
    { label: 'OneDrive', path: path.join(home, 'OneDrive') },
    { label: 'Documents\\Orbit Hub', path: path.join(home, 'Documents', 'Orbit Hub') },
  ];
  return candidates.filter((c) => c.label.startsWith('Documents') || fs.existsSync(c.path));
});

ipcMain.handle('sync:readFile', async (_event, { folderPath, fileName }) => {
  try {
    if (!folderPath || !fileName) return { exists: false };
    const fullPath = path.join(folderPath, fileName);
    if (!fs.existsSync(fullPath)) return { exists: false, fullPath };
    const content = fs.readFileSync(fullPath, 'utf-8');
    const stat = fs.statSync(fullPath);
    return { exists: true, fullPath, content, mtimeMs: stat.mtimeMs };
  } catch (err) {
    return { exists: false, error: err instanceof Error ? err.message : String(err) };
  }
});

ipcMain.handle('sync:writeFile', async (_event, { folderPath, fileName, content }) => {
  try {
    if (!folderPath || !fileName) throw new Error('Sync folder or file name missing');
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }
    const fullPath = path.join(folderPath, fileName);
    const tmpPath = `${fullPath}.tmp`;
    fs.writeFileSync(tmpPath, content, 'utf-8');
    fs.renameSync(tmpPath, fullPath);
    return { ok: true, fullPath };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});

ipcMain.handle('sync:openFolder', async (_event, folderPath) => {
  if (!folderPath) return false;
  if (!fs.existsSync(folderPath)) {
    try { fs.mkdirSync(folderPath, { recursive: true }); } catch {}
  }
  await shell.openPath(folderPath);
  return true;
});

// ============================================================================
// FULL PORTABLE BACKUP IPC (Overwrites Data Every Time, Copies App Only on Version Change)
// ============================================================================
function copyDirSyncOverwrite(src, dest) {
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSyncOverwrite(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

ipcMain.handle('backup:runFullBackup', async (_event, { folderPath, snapshotJson }) => {
  try {
    if (!folderPath || !snapshotJson) {
      return { ok: false, error: 'Backup folder or snapshot missing' };
    }
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }

    // 1. Always overwrite the complete database snapshot atomically
    const dataPath = path.join(folderPath, 'orbit-hub-full-backup.json');
    const tmpDataPath = `${dataPath}.tmp`;
    fs.writeFileSync(tmpDataPath, snapshotJson, 'utf-8');
    fs.renameSync(tmpDataPath, dataPath);

    // 2. Check backed-up app version — skip app copy if version is unchanged!
    const currentVersion = app.getVersion();
    const versionFile = path.join(folderPath, 'orbit-app-version.txt');
    const appDirDest = path.join(folderPath, 'Orbit-Hub-App');
    const setupExeDest = path.join(folderPath, 'Orbit-Hub-Setup.exe');

    const prevVersion = fs.existsSync(versionFile)
      ? fs.readFileSync(versionFile, 'utf-8').trim()
      : '';
    const hasExistingAppBackup = fs.existsSync(setupExeDest) || fs.existsSync(path.join(appDirDest, 'Orbit Hub.exe'));

    let appCopied = false;
    let appSkippedSameVersion = false;
    let appBackupMode = 'none';

    if (prevVersion === currentVersion && hasExistingAppBackup) {
      appSkippedSameVersion = true;
      appBackupMode = fs.existsSync(setupExeDest) ? 'installer' : 'portable-app';
    } else if (app.isPackaged) {
      // Check if an installer .exe for this version exists nearby, otherwise copy the portable installed app directory
      const execDir = path.dirname(process.execPath);
      const os = require('os');
      const setupCandidates = [
        path.join(execDir, `Orbit Hub Setup ${currentVersion}.exe`),
        path.join(os.homedir(), 'Downloads', `Orbit Hub Setup ${currentVersion}.exe`),
        path.join(os.homedir(), 'Downloads', 'Desktop App', 'release', `Orbit Hub Setup ${currentVersion}.exe`),
      ];
      const foundSetup = setupCandidates.find((p) => fs.existsSync(p));

      if (foundSetup) {
        fs.copyFileSync(foundSetup, setupExeDest);
        appCopied = true;
        appBackupMode = 'installer';
      } else if (fs.existsSync(execDir)) {
        copyDirSyncOverwrite(execDir, appDirDest);
        appCopied = true;
        appBackupMode = 'portable-app';
      }

      if (appCopied) {
        fs.writeFileSync(versionFile, currentVersion, 'utf-8');
      }
    }

    // 3. Always keep a crisp 2-step restore guide in the backup folder
    const guidePath = path.join(folderPath, 'RESTORE-ON-NEW-PC.txt');
    const guideText = [
      `Orbit Hub Full Backup (v${currentVersion})`,
      `Last Backed Up: ${new Date().toLocaleString()}`,
      '',
      'How to restore on a different Windows PC:',
      '1. Run Orbit-Hub-Setup.exe (or open Orbit-Hub-App\\Orbit Hub.exe).',
      '2. Click "Setup Sync" in the top bar -> "Full System Backup" -> "Restore Full Backup"',
      '   and select "orbit-hub-full-backup.json" from this folder.',
      'All profiles, accounts, transactions, buckets, bills, splits, and settings will be restored.',
    ].join('\r\n');
    fs.writeFileSync(guidePath, guideText, 'utf-8');

    return {
      ok: true,
      dataPath,
      appCopied,
      appSkippedSameVersion,
      appBackupMode,
      version: currentVersion,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});

ipcMain.handle('backup:readFullBackup', async (_event, { folderPath }) => {
  try {
    if (!folderPath) return { exists: false };
    const fullPath = path.join(folderPath, 'orbit-hub-full-backup.json');
    if (!fs.existsSync(fullPath)) return { exists: false, fullPath };
    const content = fs.readFileSync(fullPath, 'utf-8');
    return { exists: true, fullPath, content };
  } catch (err) {
    return { exists: false, error: err instanceof Error ? err.message : String(err) };
  }
});

// Native PDF Export via hidden BrowserWindow + printToPDF (no about:blank popup!)
ipcMain.handle('export:pdf', async (_event, { html, defaultFileName }) => {
  let pdfWin = null;
  try {
    const saveRes = await dialog.showSaveDialog(mainWindow || undefined, {
      title: 'Save Travel Plan as PDF',
      defaultPath: defaultFileName || 'Orbit_Travel_Plan.pdf',
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) {
      return { ok: false, canceled: true };
    }

    pdfWin = new BrowserWindow({
      show: false,
      width: 960,
      height: 1200,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
      },
    });

    await pdfWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    const pdfBuffer = await pdfWin.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
    });
    fs.writeFileSync(saveRes.filePath, pdfBuffer);
    shell.showItemInFolder(saveRes.filePath);
    return { ok: true, filePath: saveRes.filePath };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    if (pdfWin && !pdfWin.isDestroyed()) {
      pdfWin.destroy();
    }
  }
});

// ================= MOUSE WIGGLER / KEEP-AWAKE =================
let wigglerBlockerId = null;
let wigglerInterval = null;
let wigglerStopTimeout = null;
let wigglerNudges = 0;
let wigglerActive = false;

function nudgeCursorOnce() {
  wigglerNudges += 1;
  if (process.platform === 'win32') {
    const ps = [
      'Add-Type -TypeDefinition @"',
      'using System; using System.Runtime.InteropServices;',
      'public class OrbitCursor {',
      '  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }',
      '  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);',
      '  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);',
      '}',
      '"@;',
      '$p = New-Object OrbitCursor+POINT;',
      '[OrbitCursor]::GetCursorPos([ref]$p) | Out-Null;',
      '[OrbitCursor]::SetCursorPos($p.X + 1, $p.Y) | Out-Null;',
      'Start-Sleep -Milliseconds 60;',
      '[OrbitCursor]::SetCursorPos($p.X, $p.Y) | Out-Null;',
    ].join(' ');
    execFile('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps], () => {});
  }
}

function stopWigglerInternal() {
  wigglerActive = false;
  if (wigglerInterval) {
    clearInterval(wigglerInterval);
    wigglerInterval = null;
  }
  if (wigglerStopTimeout) {
    clearTimeout(wigglerStopTimeout);
    wigglerStopTimeout = null;
  }
  if (wigglerBlockerId !== null && powerSaveBlocker.isStarted(wigglerBlockerId)) {
    powerSaveBlocker.stop(wigglerBlockerId);
  }
  wigglerBlockerId = null;
}

ipcMain.handle('wiggler:start', (_event, { intervalSec = 60, nudgeMouse = true, durationMin = 0 }) => {
  stopWigglerInternal();
  wigglerActive = true;
  wigglerNudges = 0;
  wigglerBlockerId = powerSaveBlocker.start('prevent-display-sleep');
  if (nudgeMouse) {
    const ms = Math.max(15, Number(intervalSec) || 60) * 1000;
    wigglerInterval = setInterval(nudgeCursorOnce, ms);
  }
  if (durationMin && Number(durationMin) > 0) {
    wigglerStopTimeout = setTimeout(() => {
      stopWigglerInternal();
    }, Number(durationMin) * 60 * 1000);
  }
  return { active: true, nudges: wigglerNudges };
});

ipcMain.handle('wiggler:stop', () => {
  stopWigglerInternal();
  return { active: false, nudges: wigglerNudges };
});

ipcMain.handle('wiggler:status', () => {
  return { active: wigglerActive, nudges: wigglerNudges };
});

app.on('before-quit', () => {
  stopWigglerInternal();
});
